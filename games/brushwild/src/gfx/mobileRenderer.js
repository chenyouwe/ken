import { WORLD } from '../config.js';
import { Program } from './gl.js';
import './glsl/common.js';
import { EntityPass } from './passes/entities.js';
import './archetypes/humanoid.js';
import './archetypes/critters.js';
import './archetypes/cyborg.js';
import { Minimap } from './passes/minimap.js';
import { FX_FLOATS } from './passes/fx.js';
import { actorModel, disc, ground, propModel, rectangle } from './mobileMesh.js';

const CHUNK = WORLD.CHUNK;
const IDENTITY = new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const PAPER = [.89, .85, .73];
const MAP_DOTS = [[.66,.42,.26],[.38,.46,.54],[.34,.53,.43],[.98,.93,.74],[.74,.31,.23],[.72,.57,.31]];
const VERTEX = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aColor;
uniform mat4 uView;
uniform vec3 uFocus;
out vec3 vColor;
out vec2 vLand;
out float vDistance;
void main() {
  gl_Position = uView * vec4(aPos, 1.0);
  vColor = aColor;
  vLand = aPos.xz;
  vDistance = distance(aPos.xz, uFocus.xz);
}
`;
const FRAGMENT = `
in vec3 vColor;
in vec2 vLand;
in float vDistance;
out vec4 outColor;
uniform vec3 uFog;
uniform float uNight;
uniform float uMap;
void main() {
  float hatch = 0.96 + 0.04 * step(1.0, mod(gl_FragCoord.x + 2.0 * gl_FragCoord.y, 3.0));
  vec3 color = vColor * hatch * mix(1.0, 0.58, uNight);
  if (uMap < .5) {
    float redClay = (1.0 - smoothstep(9.0, 23.0, distance(vLand, vec2(44.0, -4.0))));
    float nightRoad = (1.0 - smoothstep(8.0, 23.0, distance(vLand, vec2(10.0, 40.0))));
    float dune = (1.0 - smoothstep(9.0, 24.0, distance(vLand, vec2(-43.0, -5.0))));
    float ruin = (1.0 - smoothstep(5.0, 15.0, distance(vLand, vec2(-24.0, -22.0))));
    float wash = .94 + .06 * sin(vLand.y * 7.0 + sin(vLand.x * 1.3));
    color = mix(color, vec3(.63,.31,.21) * wash, .38 * redClay);
    color = mix(color, vec3(.36,.43,.66) * hatch, .39 * nightRoad);
    color = mix(color, vec3(.82,.65,.40) * wash, .46 * dune);
    color = mix(color, vec3(.38,.36,.42) * hatch, .44 * ruin);
  }
  outColor = vec4(mix(color, uFog, smoothstep(42.0, 88.0, vDistance) * (1.0 - uMap)), 1.0);
}
`;

export class MobileRenderer {
  constructor(canvas, world) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'low-power',
    });
    if (!gl) throw new Error('当前浏览器无法启动 WebGL 2 的轻量 3D 画面。');
    this.gl = gl;
    this.program = new Program(gl, 'Brushwild mobile', VERTEX, FRAGMENT);
    this.vao = gl.createVertexArray();
    this.dynamic = gl.createBuffer();
    this.figures = new EntityPass(gl, true);
    this.steady = false;
    this.tiles = new Map();
    this.overworld = world;
    this.world = world;
    this.minimap = new Minimap(null);
    this.size = { cssW: 1, cssH: 1 };
    this.scale = 1;
  }

  resize(cssW, cssH) {
    this.size = { cssW, cssH };
    this.scale = Math.min(.9, Math.sqrt(430000 / (cssW * cssH)));
    const width = Math.max(1, Math.round(cssW * this.scale));
    const height = Math.max(1, Math.round(cssH * this.scale));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  setWorld(world) {
    for (const tile of this.tiles.values()) this.gl.deleteBuffer(tile.buffer);
    this.tiles.clear();
    this.world = world;
  }

  refreshTerrain(cx, cz) {
    const key = cx + ',' + cz;
    const entry = this.tiles.get(key);
    if (!entry) return;
    this.gl.deleteBuffer(entry.buffer);
    this.tiles.delete(key);
  }

  bake(cx, cz) {
    const world = this.world, chunk = world.chunk(cx, cz);
    const out = [], startX = cx * CHUNK, startZ = cz * CHUNK;
    const step = world === this.overworld ? 2 : 1;
    // Sample the actual neighboring chunks at shared edges so elevations meet.
    const points = [];
    for (let z = 0; z <= CHUNK; z += step) {
      for (let x = 0; x <= CHUNK; x += step) {
        const y = x < CHUNK && z < CHUNK ? chunk.height[(z * CHUNK + x) * 4] : world.texel(startX + x, startZ + z);
        points.push([startX + x, y, startZ + z]);
      }
    }
    const pitch = CHUNK / step + 1;
    for (let z = 0; z < CHUNK; z += step) {
      for (let x = 0; x < CHUNK; x += step) {
        const i = (x + z * CHUNK) * 4, p = x / step + z / step * pitch;
        const corners = [points[p], points[p+1], points[p+pitch], points[p+pitch+1]];
        const wet = corners.every(point => point[1] < WORLD.SEA);
        const color = [0,1,2].map(c => chunk.color[i+c] * .73 / 255 + .23);
        ground(out, corners.map(([x,y,z])=>[x,Math.max(WORLD.SEA,y),z]), color, wet);
      }
    }
    for (const prop of chunk.props) propModel(out, prop);
    const gl = this.gl, buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    return { buffer, count: out.length / 6 };
  }

  draw(buffer, count) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  drawDynamic(data) {
    if (!data.length) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynamic);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    this.draw(this.dynamic, data.length / 6);
  }

  render(frame, actors) {
    const gl = this.gl, { camera, env } = frame;
    const fog = PAPER.map(c => c * (1 - env.night * .42));
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(...fog, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.vao);
    this.program.use().set('uView', camera.viewProj).set('uFocus', camera.target)
      .set('uFog', fog).set('uNight', env.night).set('uMap', 0);

    const [x, , z] = camera.target;
    const floorX = Math.floor(x / CHUNK), floorZ = Math.floor(z / CHUNK);
    const chunks = [];
    for (let cz = floorZ - 2; cz <= floorZ + 2; cz += 1) {
      for (let cx = floorX - 2; cx <= floorX + 2; cx += 1) {
        chunks.push({ cx, cz, d: Math.hypot((cx + .5) * CHUNK - x, (cz + .5) * CHUNK - z) });
      }
    }
    chunks.sort((a,b) => a.d - b.d);
    let budget = 2;
    for (const { cx, cz } of chunks) {
      const key = cx + ',' + cz;
      let tile = this.tiles.get(key);
      if (!tile) {
        if (!budget) continue;
        budget -= 1;
        tile = this.bake(cx, cz);
        this.tiles.set(key, tile);
      }
      this.draw(tile.buffer, tile.count);
    }
    if (this.tiles.size > 36) {
      const visible = new Set(chunks.map(t => t.cx+','+t.cz));
      for (const [key, tile] of this.tiles) {
        if (visible.has(key)) continue;
        gl.deleteBuffer(tile.buffer);
        this.tiles.delete(key);
      }
    }

    const dynamic = [];
    for (const actor of actors) {
      if ((actor.ride || actor.kind === 'drop' || actor.kind === 'missile') && Math.hypot(actor.x-x,actor.z-z) < 58) {
        actorModel(dynamic, actor);
      }
    }
    const { data, count } = frame.fx;
    for (let i = Math.max(0,count-90); i < count; i += 1) {
      const o = i * FX_FLOATS;
      const radius = Math.min(5, data[o+3] * (.9 + data[o+5] * .2));
      if (data[o+5] < .8 && radius > .02) {
        disc(dynamic, data[o], data[o+1]+.06, data[o+2],radius,[data[o+8],data[o+9],data[o+10]]);
      }
    }
    this.drawDynamic(dynamic);
    this.figures.draw(frame, frame.batches, program => {
      program.set('uCamPos', camera.pos).set('uCamRight', camera.right)
        .set('uCamUp', camera.up).set('uCamFwd', camera.fwd)
        .set('uNight', env.night).set('uLightCount', 0);
      const stroke = this.steady ? 0 : Math.floor(frame.time * 6);
      program.set('uPencil', [2 * camera.tan[1] / this.canvas.height, 4.6, stroke, 1]);
    }, this.canvas.height);
    gl.bindVertexArray(this.vao);
    this.program.use();
    this.drawMinimap(camera);
  }

  drawMinimap(camera) {
    const map = this.minimap, [mx,my,r,step] = map.rect;
    if (r < 1) return;
    const { cssW:w, cssH:h } = this.size, gl = this.gl;
    const out = [];
    const dot = (x,y,size,color) => disc(out, x/w*2-1, 1-y/h*2, 0, 2*size/h, color, true, w/h);
    dot(mx,my,r,[.82,.80,.67]);
    for (let i = 0; i < map.count; i += 1) {
      const o = i*4, dx = map.blips[o]-map.player[0], dz = map.blips[o+1]-map.player[1];
      const x = (dx*camera.right[0]+dz*camera.right[2])/step, y = (dx*camera.fwd[0]+dz*camera.fwd[2])/step;
      if (Math.hypot(x,y)+map.blips[o+3] < r) dot(mx+x,my+y,map.blips[o+3],MAP_DOTS[map.blips[o+2]]);
    }
    // A squared center marker stays crisp at a small mobile resolution.
    rectangle(out,mx/w*2-1-6/w,1-my/h*2-6/h,0,12/w,12/h,MAP_DOTS[4]);
    gl.disable(gl.DEPTH_TEST);
    this.program.set('uView', IDENTITY).set('uNight', 0).set('uMap', 1);
    this.drawDynamic(out);
  }
}
