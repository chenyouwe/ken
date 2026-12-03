import { makeRng } from './draw/rng.js';
import { BRIDGE, COAST, FALLS, FIELDS, HILLS, LIGHT, MILL, RIVER, RIVER_WIDTH, ROADS, TOWN, WORLD, isWater } from './layout.js';
import manifest from './texture-manifest.json';

const MAP_SIZE = 512;
const VIEW_RADIUS = 1180;
const MAP_SCALE = MAP_SIZE / (VIEW_RADIUS * 2);
const LAND = '#d9cc9d';
const WATER = '#93afab';
const textureIds = ['ground', 'ridge-103', 'cliff-falls', 'hill-201', 'tree-0', 'town-row-0', 'lighthouse', 'mill', 'church'];
const terrain = [
  ['ridge-103', -425, -1140, 1440, 435],
  ['ridge-103', 750, -1150, 1670, 375],
  ['ridge-103', -1100, 360, 1350, 330],
  ['ridge-103', 350, 1140, 1450, 345],
  ['ridge-103', 1190, 340, 1150, 270],
  ['cliff-falls', FALLS.x, FALLS.z, 350, 138],
  ...HILLS.slice(0, 12).map(([x, z, w, h]) => ['hill-201', x, z, w, h]),
  ['lighthouse', LIGHT.x, LIGHT.z, 32, 65],
  ['mill', MILL.x, MILL.z, 28, 44],
  ['church', TOWN.x - 44, TOWN.z - 58, 42, 51],
  ['bridge', BRIDGE.x, BRIDGE.z, BRIDGE.len, BRIDGE.height],
];

const random = makeRng(4242);
for (let i = 0; i < 18; i++) {
  const x = TOWN.x + random.range(-178, 178);
  const z = TOWN.z + random.range(-120, 120);
  if (!isWater(x, z)) terrain.push(['town-row-0', x, z, 43, 19]);
}
for (let i = 0; i < 74; i++) {
  const x = random.range(-700, 650), z = random.range(-695, 700);
  const h = random.range(12, 27);
  if (!isWater(x, z)) terrain.push(['tree-0', x, z, h * 0.78, h]);
}

function squareCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = MAP_SIZE;
  return canvas;
}

function trace(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
}

function groundSketch(ctx) {
  const half = WORLD.half;
  const scale = MAP_SIZE / (2 * half);
  ctx.setTransform(scale, 0, 0, scale, MAP_SIZE / 2, MAP_SIZE / 2);
  ctx.fillStyle = LAND;
  ctx.fillRect(-half, -half, 2 * half, 2 * half);
  for (const [index, [x, z, w, h, angle]] of FIELDS.entries()) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(angle);
    ctx.fillStyle = ['#c2c195', '#cebe91', '#b4b58d'][index % 3];
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.fillStyle = WATER;
  trace(ctx, [...COAST, [half, half], [half, -half]]);
  ctx.fill();
  ctx.strokeStyle = WATER;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (let i = 1; i < RIVER.length; i++) {
    trace(ctx, [RIVER[i - 1], RIVER[i]]);
    ctx.lineWidth = (RIVER_WIDTH[i - 1] + RIVER_WIDTH[i]) / 2;
    ctx.stroke();
  }
  ctx.strokeStyle = '#ebdcb9';
  ctx.lineWidth = 6;
  for (const road of ROADS) { trace(ctx, road); ctx.stroke(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function sketchObject(ctx, id) {
  if (id === 'ridge-103' || id === 'hill-201' || id === 'cliff-falls') {
    ctx.fillStyle = id === 'hill-201' ? '#9ca986' : '#b5b6a8';
    trace(ctx, [[0, 0], [0.2, -0.43], [0.34, -0.51], [0.55, -0.98], [0.76, -0.55], [1, 0]]);
    ctx.fill();
  } else if (id === 'tree-0') {
    ctx.fillStyle = '#7d6548';
    ctx.fillRect(0.46, -0.54, 0.09, 0.54);
    ctx.fillStyle = '#79906c';
    ctx.beginPath();
    ctx.ellipse(0.5, -0.65, 0.34, 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'bridge') {
    ctx.fillStyle = '#9e8b6f';
    ctx.fillRect(0, -0.74, 1, 0.16);
    for (const x of [0.01, 0.31, 0.64, 0.93]) ctx.fillRect(x, -0.62, 0.06, 0.62);
  } else {
    ctx.fillStyle = '#eee0c1';
    ctx.fillRect(0.16, -0.62, 0.68, 0.62);
    ctx.fillStyle = '#ad755d';
    trace(ctx, [[0.04, -0.60], [0.49, -0.99], [0.96, -0.60]]);
    ctx.fill();
  }
}

export function createCanvasWorld(canvas, onArtReady) {
  const view = canvas.getContext('2d', { alpha: false });
  if (!view) throw new Error('Canvas 2D is unavailable');
  const map = squareCanvas();
  const mapContext = map.getContext('2d');
  const rotated = squareCanvas();
  const rotatedContext = rotated.getContext('2d', { alpha: false });
  groundSketch(mapContext);

  const images = new Map();
  // Load the decorative art after the first frame, one image at a time.
  function loadArt(index = 0) {
    const id = textureIds[index];
    if (!id) return;
    const image = new Image();
    const next = () => setTimeout(() => loadArt(index + 1), 0);
    image.onload = () => {
      if (id === 'ground') mapContext.drawImage(image, 0, 0, MAP_SIZE, MAP_SIZE);
      else images.set(id, image);
      onArtReady();
      next();
    };
    image.onerror = next;
    image.src = new URL(`${import.meta.env.BASE_URL}textures/${manifest.compact[id].file}`, document.baseURI).href;
  }
  return { render, loadArt };

  function render(flight) {
    const w = canvas.width, h = canvas.height;
    const sin = Math.sin(flight.yaw), cos = Math.cos(flight.yaw);
    const cx = flight.pos.x + sin * 11, cz = flight.pos.z + cos * 11;
    const altitude = flight.pos.y + 6;
    const focal = h * 0.8;
    const horizon = h * (0.40 + flight.pitch * 0.36);
    const sky = view.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#9ab7bd');
    sky.addColorStop(1, '#ebdfbd');
    view.fillStyle = sky;
    view.fillRect(0, 0, w, h);
    view.fillStyle = LAND;
    view.fillRect(0, horizon, w, h - horizon);

    // Rotating the map once allows all the perspective bands to reuse the same surface.
    rotatedContext.fillStyle = LAND;
    rotatedContext.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
    rotatedContext.save();
    rotatedContext.translate(MAP_SIZE / 2, MAP_SIZE / 2);
    rotatedContext.scale(MAP_SCALE, MAP_SCALE);
    rotatedContext.rotate(flight.yaw);
    rotatedContext.translate(-cx, -cz);
    const size = WORLD.half * 2;
    rotatedContext.drawImage(map, -WORLD.half, -WORLD.half, size, size);
    rotatedContext.restore();

    const band = Math.max(3, Math.ceil(h / 100));
    for (let y = Math.ceil(horizon); y < h; y += band) {
      const depth = altitude * focal / (y + band / 2 - horizon);
      if (depth > VIEW_RADIUS) continue;
      const row = MAP_SIZE / 2 - depth * MAP_SCALE;
      const width = w * depth / focal * MAP_SCALE;
      view.drawImage(rotated, (MAP_SIZE - width) / 2, row, width, 1, 0, y, w, Math.min(band, h - y));
    }

    const visible = [];
    for (const item of terrain) {
      const [id, x, z, worldWidth, worldHeight] = item;
      const dx = x - cx, dz = z - cz;
      const depth = -dx * sin - dz * cos;
      if (depth < 9 || depth > 1850) continue;
      const scale = focal / depth;
      const left = w / 2 + (dx * cos - dz * sin - worldWidth / 2) * scale;
      const width = worldWidth * scale, height = worldHeight * scale;
      const bottom = horizon + altitude * scale;
      if (left >= w || left + width <= 0 || bottom - height >= h) continue;
      visible.push({ id, depth, left, width, height, bottom });
    }
    visible.sort((a, b) => b.depth - a.depth);
    for (const { id, left, width, height, bottom } of visible) {
      const image = images.get(id);
      if (image) view.drawImage(image, left, bottom - height, width, height);
      else {
        view.save();
        view.translate(left, bottom);
        view.scale(width, height);
        sketchObject(view, id);
        view.restore();
      }
    }

    const planeScale = Math.min(w, h) * 0.15;
    view.save();
    view.translate(w * 0.5, h * 0.72);
    view.rotate(flight.roll * 0.55);
    view.scale(planeScale, planeScale);
    view.fillStyle = '#f8f3e4';
    view.strokeStyle = '#706759';
    view.lineWidth = 0.021;
    trace(view, [[0, -0.64], [-1, 0.38], [0, 0.15], [1, 0.38], [0, -0.64]]);
    view.fill();
    view.stroke();
    view.fillStyle = '#d0c7b8';
    trace(view, [[0, -0.64], [0, 0.15], [1, 0.38]]);
    view.fill();
    view.restore();
  }
}
