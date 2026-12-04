import { WORLD } from '../config.js';
import { Minimap } from './passes/minimap.js';
import { FX_FLOATS } from './passes/fx.js';

const CHUNK = WORLD.CHUNK;
const INK = '#5c4834';
const MAP_DOTS = ['#b07c48', '#798695', '#729581', '#fcf1d3', '#b25942', '#c9a464'];
const tint = (channels) => 'rgb(' + channels.map(c => Math.round(c * 255)).join(',') + ')';

export class PaperRenderer {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d', { alpha: false });
    if (!this.context) throw new Error('无法初始化轻量画面。');
    this.world = world;
    this.tiles = new Map();
    this.minimap = new Minimap(null);
    this.size = { cssW: 1, cssH: 1 };
    this.scale = 1;
  }

  setWorld(world) {
    this.world = world;
    this.tiles.clear();
  }

  refreshTerrain(cx, cz) {
    this.tiles.delete(cx + ',' + cz);
  }

  resize(cssW, cssH) {
    this.size = { cssW, cssH };
    this.scale = Math.min(1, Math.sqrt(430000 / (cssW * cssH)));
    const w = Math.max(1, Math.round(cssW * this.scale));
    const h = Math.max(1, Math.round(cssH * this.scale));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  }

  tile(cx, cz) {
    const chunk = this.world.chunk(cx, cz);
    const tile = document.createElement('canvas');
    tile.width = tile.height = CHUNK;
    const ctx = tile.getContext('2d');
    const image = ctx.createImageData(CHUNK, CHUNK);
    for (let i = 0; i < chunk.color.length; i += 4) {
      const water = chunk.height[i] < -.05;
      const shade = ((i / 4 % CHUNK + Math.floor(i / (4 * CHUNK))) % 3 - 1) * 4;
      image.data[i] = (water ? 138 : chunk.color[i] * .73 + 64) + shade;
      image.data[i + 1] = (water ? 171 : chunk.color[i + 1] * .73 + 58) + shade;
      image.data[i + 2] = (water ? 182 : chunk.color[i + 2] * .73 + 48) + shade;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    return { tile, props: chunk.props };
  }

  render(frame, entities) {
    const ctx = this.context, camera = frame.camera;
    const { cssW: w, cssH: h } = this.size;
    const ppu = w / camera.spanX;
    const [x, y, z] = camera.target;
    const bound = Math.hypot(w, h) / (2 * ppu) + 3;
    const sprites = [];
    const chunks = [];
    ctx.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
    ctx.fillStyle = '#e8dfbd';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(ppu, ppu);
    ctx.rotate(camera.yaw);
    ctx.translate(-x, -z);
    for (let cz = Math.floor((z - bound) / CHUNK); cz <= Math.floor((z + bound) / CHUNK); cz += 1) {
      for (let cx = Math.floor((x - bound) / CHUNK); cx <= Math.floor((x + bound) / CHUNK); cx += 1) {
        chunks.push({ cx, cz, d: Math.hypot((cx + .5) * CHUNK - x, (cz + .5) * CHUNK - z) });
      }
    }
    chunks.sort((a, b) => a.d - b.d);
    let budget = 2;
    for (const { cx, cz } of chunks) {
      const key = cx + ',' + cz;
      let entry = this.tiles.get(key);
      if (!entry) {
        if (!budget) continue;
        budget -= 1;
        entry = this.tile(cx, cz);
        this.tiles.set(key, entry);
      }
      ctx.drawImage(entry.tile, cx * CHUNK, cz * CHUNK, CHUNK, CHUNK);
      for (const prop of entry.props) {
        const point = camera.project(prop.x, y, prop.z);
        if (point.x > -.12 && point.x < 1.12 && point.y > -.12 && point.y < 1.12) sprites.push({ point, depth: point.y, prop });
      }
    }
    if (this.tiles.size > 32) {
      const visible = new Set(chunks.map(chunk => chunk.cx + ',' + chunk.cz));
      for (const key of this.tiles.keys()) if (!visible.has(key)) this.tiles.delete(key);
    }
    ctx.restore();

    for (const entity of entities) {
      if (entity.grow < .01 || entity.gone) continue;
      const point = camera.project(entity.x, y, entity.z);
      if (point.x < -.08 || point.x > 1.08 || point.y < -.08 || point.y > 1.08) continue;
      sprites.push({ point, depth: point.y, entity });
    }
    sprites.sort((a, b) => a.depth - b.depth);

    for (const { point, prop, entity } of sprites) {
      if (prop) this.drawProp(point.x * w, point.y * h, prop, ppu);
      else this.drawEntity(point.x * w, point.y * h, entity, ppu);
    }

    const fx = frame.fx;
    for (let i = Math.max(0, fx.count - 90); i < fx.count; i += 1) {
      const o = i * FX_FLOATS, d = fx.data;
      const point = camera.project(d[o], y, d[o + 2]);
      if (point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) continue;
      ctx.globalAlpha = Math.max(0, Math.min(.8, d[o + 11] * (1 - d[o + 5])));
      const radius = Math.max(2, Math.min(80, d[o + 3] * ppu * .45));
      ctx.beginPath();
      ctx.ellipse(point.x * w, point.y * h - (d[o + 12] ? 0 : ppu * .45), radius, radius * .62, 0, 0, 2 * Math.PI);
      ctx.fillStyle = ctx.strokeStyle = tint([d[o + 8], d[o + 9], d[o + 10]]);
      if (d[o + 12]) { ctx.lineWidth = 2; ctx.stroke(); }
      else ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (frame.env.night > .05 || frame.look.hurt > .05) {
      ctx.fillStyle = 'rgba(45,53,78,' + frame.env.night * .27 + ')';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(174,68,59,' + Math.min(.7, frame.look.hurt * .45) + ')';
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }
    this.drawMinimap(camera);
  }

  drawProp(x, y, prop, ppu) {
    const ctx = this.context;
    const id = prop.def.id;
    const r = Math.min(54, Math.max(3, (prop.def.reach || .5) * ppu * prop.scale * .74));
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#5b58312c';
    ctx.beginPath();
    ctx.ellipse(r * .08, r * .12, r, r * .46, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;

    if (id === 'house') {
      ctx.fillStyle = '#e2c79c';
      ctx.fillRect(-r * .8, -r * .85, r * 1.6, r);
      ctx.strokeRect(-r * .8, -r * .85, r * 1.6, r);
      ctx.fillStyle = ['#a37a50', '#ac6854', '#72878b'][Math.min(2, Math.floor(prop.seed * 3))];
      ctx.beginPath();
      ctx.moveTo(-r, -r * .64);
      ctx.lineTo(0, -r * 1.42);
      ctx.lineTo(r, -r * .64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#745b42';
      ctx.fillRect(-r * .16, -r * .39, r * .32, r * .54);
    } else if (id === 'tent') {
      ctx.fillStyle = '#ba8b59';
      ctx.beginPath();
      ctx.moveTo(-r, 0); ctx.lineTo(0, -r * 1.38); ctx.lineTo(r, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (/tree|pine|birch|oak|fir|willow|palm|cedar/i.test(id) || prop.def.height > 5) {
      ctx.fillStyle = '#8c6642';
      ctx.fillRect(-r * .12, -r * 1.05, r * .24, r * 1.12);
      ctx.fillStyle = prop.seed > .5 ? '#839568' : '#99a678';
      ctx.beginPath();
      ctx.ellipse(0, -r * .84, r * .86, r * .71, 0, 0, 2 * Math.PI);
      ctx.fill(); ctx.stroke();
    } else if (id === 'signpost' || id === 'lamp') {
      ctx.fillStyle = '#8f6847';
      ctx.fillRect(-r * .11, -r * 1.85, r * .22, r * 1.9);
      ctx.fillStyle = '#d5b77e';
      ctx.fillRect(-r * .85, -r * 1.8, r * 1.7, r * .67);
      ctx.strokeRect(-r * .85, -r * 1.8, r * 1.7, r * .67);
    } else {
      ctx.fillStyle = id === 'waystone' ? '#8da6a5' : '#a5977e';
      ctx.beginPath();
      ctx.ellipse(0, -r * .28, r * .67, r * (id === 'waystone' ? .91 : .53), 0, 0, 2 * Math.PI);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  drawEntity(x, y, entity, ppu) {
    const ctx = this.context;
    const r = Math.max(3, Math.min(27, ppu * entity.radius * entity.scale * entity.grow));
    ctx.save();
    ctx.translate(x, y - entity.lift * ppu * .4);
    ctx.fillStyle = '#34271538';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.2, r * .6, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = entity.hover ? '#a57443' : INK;
    ctx.lineWidth = entity.hover ? 2 : 1.3;
    ctx.fillStyle = entity.flash > .25 ? '#f4e6ca' : tint(entity.colors[0]);
    if (entity.kind === 'player' || entity.kind === 'npc') {
      if (entity.move > .02) ctx.translate(Math.sin(entity.walk) * 1.1, 0);
      ctx.beginPath();
      ctx.ellipse(0, -r, r, r * 1.15, 0, 0, 2 * Math.PI);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = tint(entity.colors[2]);
      ctx.beginPath();
      ctx.arc(0, -r * 2.15, r * .61, 0, 2 * Math.PI);
      ctx.fill(); ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, -r * .65, r, r * .86, 0, 0, 2 * Math.PI);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  drawMinimap(camera) {
    const ctx = this.context, map = this.minimap;
    const [x, y, r, step] = map.rect;
    if (r < 1) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = '#e5debf';
    ctx.fill();
    ctx.clip();
    for (let i = 0; i < map.count; i += 1) {
      const o = i * 4, dx = map.blips[o] - map.player[0], dz = map.blips[o + 1] - map.player[1];
      ctx.beginPath();
      ctx.arc(x + (dx * camera.right[0] + dz * camera.right[2]) / step,
        y - (dx * camera.fwd[0] + dz * camera.fwd[2]) / step, map.blips[o + 3], 0, 2 * Math.PI);
      ctx.fillStyle = MAP_DOTS[map.blips[o + 2]];
      ctx.fill();
    }
    ctx.fillStyle = '#a95540';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, 2 * Math.PI); ctx.fill();
    ctx.restore();
  }
}
