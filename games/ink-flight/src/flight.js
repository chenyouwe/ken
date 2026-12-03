// Three.js paper-plane mesh and chase camera.
import * as THREE from 'three/webgpu';
import { clamp } from './draw/rng.js';
import { planeMaterial } from './materials.js';

export function buildPlane() {
  // a classic dart, nose toward -z
  const Nn = [0, 0, -2.2], T = [0, -0.02, 0.86], K = [0, -0.46, 0.8];
  const WL = [-0.84, 0.2, 1.42], WR = [0.84, 0.2, 1.42], IL = [-0.27, 0.05, 1.04], IR = [0.27, 0.05, 1.04];
  const CL = [-0.06, 0.0, 0.9], CR = [0.06, 0.0, 0.9];
  // each face carries its own tones so the folds read: darker into the
  // centre crease, a second layer of paper where the wing is doubled
  const tris = [
    [Nn, WL, IL, [0.97, 1.0, 0.9]], [Nn, IL, T, [0.86, 0.9, 0.74]],
    [Nn, IR, WR, [0.97, 0.9, 1.0]], [Nn, T, IR, [0.86, 0.74, 0.9]],
    [Nn, T, K, [0.82, 0.7, 0.78]],
    [Nn, CL, T, [0.7, 0.56, 0.5]], [Nn, T, CR, [0.7, 0.5, 0.56]],     // the shadow down the centre fold
  ];
  const p = [], tone = [];
  for (const [a, b, c, t] of tris) { p.push(...a, ...b, ...c); tone.push(...t); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aTone', new THREE.Float32BufferAttribute(tone, 1));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, planeMaterial());

  // creases and edges as a pencil line
  const E = [[Nn, WL], [WL, IL], [IL, T], [T, IR], [IR, WR], [WR, Nn], [Nn, IL], [Nn, IR], [Nn, T], [Nn, K], [K, T]];
  const lp = [];
  for (const [a, b] of E) lp.push(...a, ...b);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicNodeMaterial({ color: 0x55504a, transparent: true, opacity: 0.6 }));
  const group = new THREE.Group();
  group.add(mesh, lines);
  group.scale.setScalar(1.2);
  group.rotation.order = 'YXZ';
  return group;
}

// Chase camera: lags behind, leans a little with the bank, eases back the
// longer the glide and the faster the air.
export class Chase {
  constructor(camera) {
    this.cam = camera;
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.roll = 0; this.fov = camera.fov; this.dist = 10;
    this.tmp = new THREE.Vector3(); this.up = new THREE.Vector3();
  }
  target(f, out, look) {
    const fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw);
    const ease = Math.min(1, f.air / 25);
    const dist = 8.4 + f.speed * 0.12 + ease * 2.4;
    const up = 4.9 + ease * 0.7 - f.pitch * 3.4;
    out.set(f.pos.x - fx * dist, Math.max(1.4, f.pos.y + up), f.pos.z - fz * dist);
    look.set(f.pos.x + fx * 16, f.pos.y + 2.2 + f.fwd.y * 9, f.pos.z + fz * 16);
  }
  snap(f) {
    this.target(f, this.pos, this.look);
    this.roll = f.roll * 0.36; this.fov = 58;
    this.apply();
  }
  update(f, dt) {
    const t = this.tmp, l = this.up;
    this.target(f, t, l);
    this.pos.lerp(t, 1 - Math.exp(-dt * 4.2));
    this.look.lerp(l, 1 - Math.exp(-dt * 6));
    this.roll += (f.roll * 0.36 - this.roll) * (1 - Math.exp(-dt * 3));
    const fov = 58 + clamp((f.speed - 18) * 0.42, -2, 11) + f.gust * 2.5;
    this.fov += (fov - this.fov) * (1 - Math.exp(-dt * 2.2));
    this.apply();
  }
  apply() {
    const c = this.cam;
    c.position.copy(this.pos);
    // lean the horizon with the bank
    this.up.set(0, 1, 0);
    this.tmp.copy(this.look).sub(this.pos).normalize();
    this.up.applyAxisAngle(this.tmp, -this.roll);
    c.up.copy(this.up);
    c.lookAt(this.look);
    if (Math.abs(c.fov - this.fov) > 0.01) { c.fov = this.fov; c.updateProjectionMatrix(); }
  }
}
