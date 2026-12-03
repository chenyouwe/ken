import { makeRng } from './draw/rng.js';
import { BRIDGE, COAST, FALLS, FIELDS, HILLS, LIGHT, MILL, RIVER, RIVER_WIDTH, ROADS, TOWN, WORLD, isWater } from './layout.js';
import manifest from './texture-manifest.json';

const MAP_SIZE = 1024;
const VIEW_RADIUS = 1180;
const LAND = '#d9cc9d';
const WATER = '#93afab';
const textureIds = [
  'ground', 'ridge-103', 'cliff-falls', 'sky', 'bridge', 'cloud', 'hill-201', 'ridge-106',
  'town-row-0', 'tree-0', 'hill-204', 'ridge-110', 'town-row-2', 'tree-4', 'lighthouse', 'mill', 'church',
];
const terrain = [
  ['ridge-103', -425, -1140, 1440, 435],
  ['ridge-106', 750, -1150, 1670, 375],
  ['ridge-110', -1100, 360, 1350, 330],
  ['ridge-106', 350, 1140, 1450, 345],
  ['ridge-110', 1190, 340, 1150, 270],
  ['cliff-falls', FALLS.x, FALLS.z, 350, 138],
  ...HILLS.slice(0, 12).map(([x, z, w, h], index) => [index % 2 ? 'hill-204' : 'hill-201', x, z, w, h]),
  ['lighthouse', LIGHT.x, LIGHT.z, 32, 65],
  ['mill', MILL.x, MILL.z, 28, 44],
  ['church', TOWN.x - 44, TOWN.z - 58, 42, 51],
  ['bridge', BRIDGE.x, BRIDGE.z, BRIDGE.len, BRIDGE.height],
];

const random = makeRng(4242);
for (let i = 0; i < 18; i++) {
  const x = TOWN.x + random.range(-178, 178);
  const z = TOWN.z + random.range(-120, 120);
  if (!isWater(x, z)) terrain.push([i % 2 ? 'town-row-2' : 'town-row-0', x, z, 43, 19]);
}
for (let i = 0; i < 74; i++) {
  const x = random.range(-700, 650), z = random.range(-695, 700);
  const h = random.range(12, 27);
  if (!isWater(x, z)) terrain.push([i % 3 ? 'tree-0' : 'tree-4', x, z, h * 0.78, h]);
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
  if (id.startsWith('ridge-') || id.startsWith('hill-') || id === 'cliff-falls') {
    ctx.fillStyle = id.startsWith('hill-') ? '#9ca986' : '#b5b6a8';
    trace(ctx, [[0, 0], [0.2, -0.43], [0.34, -0.51], [0.55, -0.98], [0.76, -0.55], [1, 0]]);
    ctx.fill();
  } else if (id.startsWith('tree-')) {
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
    const next = () => setTimeout(() => loadArt(index + 2), 0);
    image.onload = () => {
      if (id === 'ground') mapContext.drawImage(image, 0, 0, MAP_SIZE, MAP_SIZE);
      else images.set(id, image);
      onArtReady();
      next();
    };
    image.onerror = next;
    const file = manifest.compact[id];
    const path = file ? `textures/${file.file}` : `canvas-art/${id}.webp`;
    image.src = new URL(import.meta.env.BASE_URL + path, document.baseURI).href;
  }
  return { render, loadArt() { loadArt(0); loadArt(1); } };

  function render(flight) {
    const w = canvas.width, h = canvas.height;
    const pixels = w * h;
    const bufferSide = pixels > 250000 ? MAP_SIZE : pixels > 175000 ? 768 : 512;
    if (rotated.width !== bufferSide) rotated.width = rotated.height = bufferSide;
    const mapScale = bufferSide / (VIEW_RADIUS * 2);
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
    const backdrop = images.get('sky');
    if (backdrop) {
      const tile = w * 4;
      const phase = ((flight.yaw / (2 * Math.PI)) % 1 + 1) % 1;
      const x = -phase * tile;
      view.drawImage(backdrop, x, -horizon * 0.12, tile, horizon * 1.36);
      view.drawImage(backdrop, x + tile, -horizon * 0.12, tile, horizon * 1.36);
    }
    const cloud = images.get('cloud');
    if (cloud) {
      const width = Math.min(w * 0.62, h * 0.52);
      const x = w * (0.63 - 0.36 * Math.sin(flight.yaw + flight.t * 0.025));
      view.globalAlpha = 0.80;
      view.drawImage(cloud, x - width / 2, horizon * 0.27, width, width * 0.5);
      view.globalAlpha = 1;
    }
    view.fillStyle = LAND;
    view.fillRect(0, horizon, w, h - horizon);

    // Rotating the map once allows all the perspective bands to reuse the same surface.
    rotatedContext.fillStyle = LAND;
    rotatedContext.fillRect(0, 0, bufferSide, bufferSide);
    rotatedContext.save();
    rotatedContext.translate(bufferSide / 2, bufferSide / 2);
    rotatedContext.scale(mapScale, mapScale);
    rotatedContext.rotate(flight.yaw);
    rotatedContext.translate(-cx, -cz);
    const size = WORLD.half * 2;
    rotatedContext.drawImage(map, -WORLD.half, -WORLD.half, size, size);
    rotatedContext.restore();

    const band = Math.max(2, Math.ceil(h / 190));
    const distanceScale = altitude * focal;
    for (let y = Math.ceil(horizon); y < h; y += band) {
      const height = Math.min(band, h - y);
      const near = distanceScale / (y + height - horizon);
      if (near >= VIEW_RADIUS) continue;
      const far = Math.min(VIEW_RADIUS, distanceScale / Math.max(0.01, y - horizon));
      const row = bufferSide / 2 - far * mapScale;
      const width = w * (near + far) / (2 * focal) * mapScale;
      view.drawImage(rotated, (bufferSide - width) / 2, row, width, Math.max(0.5, (far - near) * mapScale), 0, y, w, height);
    }
    const haze = view.createLinearGradient(0, horizon, 0, horizon + h * 0.24);
    haze.addColorStop(0, '#e7dcca');
    haze.addColorStop(0.29, '#e7dcca42');
    haze.addColorStop(1, '#e7dcca00');
    view.fillStyle = haze;
    view.fillRect(0, horizon, w, h * 0.24);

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
    for (const { id, depth, left, width, height, bottom } of visible) {
      if (depth < 440 && id.startsWith('tree-')) {
        view.fillStyle = '#594c332d';
        view.beginPath();
        view.ellipse(left + width * 0.76, bottom, width * 0.44, width * 0.095, 0, 0, Math.PI * 2);
        view.fill();
      }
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

    const planeScale = Math.min(w, h) * 0.127;
    view.save();
    view.translate(w * 0.5, h * 0.72);
    view.rotate(flight.roll * 0.55);
    view.scale(planeScale, planeScale);
    const paper = view.createLinearGradient(-0.7, -0.45, 0.7, 0.4);
    paper.addColorStop(0, '#fff9e9');
    paper.addColorStop(1, '#e5d6ba');
    view.fillStyle = paper;
    view.strokeStyle = '#706759';
    view.lineWidth = 0.021;
    trace(view, [[0, -0.64], [-1, 0.38], [0, 0.15], [1, 0.38], [0, -0.64]]);
    view.fill();
    view.stroke();
    view.fillStyle = '#d0c7b8';
    trace(view, [[0, -0.64], [0, 0.15], [1, 0.38]]);
    view.fill();
    view.strokeStyle = '#80746180';
    view.lineWidth = 0.014;
    trace(view, [[-0.82, 0.29], [0, -0.64], [0.33, 0.18]]);
    view.stroke();
    view.restore();
  }
}
