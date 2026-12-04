import { Camera } from './camera.js';
import { damp, dampAngle } from '../core/math.js';

export class PaperCamera extends Camera {
  constructor() {
    super();
    this.spanX = this.spanZ = this.distance * 2.6;
  }

  update(dt, target, aspect) {
    this.aspect = aspect;
    this.yaw = dampAngle(this.yaw, this.goal.yaw, 12, dt);
    this.distance = damp(this.distance, this.goal.distance, 8, dt);
    for (let i = 0; i < 3; i += 1) this.target[i] = damp(this.target[i], target[i], 12, dt);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.right = [c, 0, -s];
    this.fwd = [-s, 0, -c];
    this.pos = [this.target[0], this.target[1] + 85, this.target[2]];
    const zoom = Math.max(28, this.distance * 2.6);
    this.spanX = zoom * Math.max(1, aspect);
    this.spanZ = zoom * Math.max(1, 1 / aspect);
  }

  project(x, y, z) {
    const dx = x - this.target[0], dz = z - this.target[2];
    return {
      x: .5 + (dx * this.right[0] + dz * this.right[2]) / this.spanX,
      y: .5 - (dx * this.fwd[0] + dz * this.fwd[2] + (y - this.target[1]) * .36) / this.spanZ,
      w: 1,
    };
  }

  ray(nx, ny) {
    const right = nx * this.spanX / 2, forward = ny * this.spanZ / 2;
    const x = this.target[0] + right * this.right[0] + forward * this.fwd[0];
    const z = this.target[2] + right * this.right[2] + forward * this.fwd[2];
    return { origin: [x, this.pos[1], z], dir: [0, -1, 0] };
  }
}
