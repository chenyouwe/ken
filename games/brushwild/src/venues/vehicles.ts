import { dampAngle } from '../core/math.js';
import type { Game } from '../game/game';
import { baseEntity } from '../game/entities';
import type { EntityBase } from '../game/types';
import type { Ride } from '../game/state/expedition';

type Point = [number, number];
export const rides: Record<string, Ride> = {
  'red-clay-chase': 'chase', 'night-run': 'race', 'worm-rider': 'worm',
  'ink-flight': 'flight', 'fly-in-kit': 'courier',
};
const routes: Record<Ride, Point[]> = {
  chase: [[39, 0], [50, 0], [47, -12], [36, -14], [31, -8]],
  race: [[0, 39], [9, 46], [18, 41], [17, 31], [7, 29]],
  worm: [[-39, 0], [-51, -4], [-49, -17], [-36, -21], [-31, -11]],
  flight: [[34, -29], [53, -44], [61, -16], [43, -19], [26, -24]],
  courier: [[21, -25], [42, -18], [44, 12], [21, 28], [-11, 22]],
};
const config = {
  chase: { time: 38, speed: 11, action: '冲刺' },
  race: { time: 34, speed: 10, action: '挂高挡' },
  worm: { time: 42, speed: 11, action: '下潜' },
  flight: { time: 55, speed: 13, action: '爬升' },
  courier: { time: 62, speed: 13, action: '爬升' },
};
export const rideButton = (ride: Ride) => config[ride].action;

export class ExpeditionRide {
  readonly route: Point[];
  readonly air: boolean;
  index = 0;
  time: number;
  boost = 0;
  altitude = 0;
  speed = 0;
  rival: EntityBase | null = null;
  private rivalIndex = 1;

  constructor(readonly kind: Ride) {
    this.route = routes[kind];
    this.time = config[kind].time;
    this.air = kind === 'flight' || kind === 'courier';
    if (kind === 'chase') {
      const [x,z] = this.route[0];
      this.rival = { ...baseEntity('npc','humanoid'), ride:'race', x, z };
    }
  }

  push(): void { this.boost = 1.7; }

  get needsBoost(): boolean {
    return this.kind === 'worm' ? this.index === 1 || this.index === 3
      : this.air && this.index % 2 === 1;
  }

  private advanceRival(game: Game, dt: number): void {
    const opponent = this.rival, point = this.route[this.rivalIndex];
    if (!opponent) return;
    if (point) {
      const x = point[0]-opponent.x, z = point[1]-opponent.z, d = Math.hypot(x,z);
      const step = Math.min(d,6.6*dt);
      if (d > .001) {
        opponent.x += x/d*step;
        opponent.z += z/d*step;
        opponent.yaw = Math.atan2(-x,z);
      }
      if (d < .5) this.rivalIndex += 1;
    }
    opponent.y = game.world.surface(opponent.x,opponent.z);
  }

  move(game: Game, dt: number): boolean {
    const p = game.player;
    const target = this.route[this.index];
    if (!target) return true;
    this.time -= dt;
    this.advanceRival(game,dt);
    this.boost = Math.max(0, this.boost - dt);
    const steering = p.moveTo ? { x: p.moveTo.x - p.x, z: p.moveTo.z - p.z } : { x: 0, z: 0 };
    if (p.intent.moveX || p.intent.moveZ) {
      p.moveTo = null;
      steering.x = p.intent.moveX;
      steering.z = p.intent.moveZ;
    } else if (Math.hypot(steering.x, steering.z) < .3) {
      p.moveTo = null;
      steering.x = steering.z = 0;
    }

    const input = Math.hypot(steering.x, steering.z);
    const desired = input > .05 ? Math.atan2(-steering.x, steering.z) : p.yaw;
    if (input > .05) {
      const turnRate = this.kind === 'race' ? 6 : 9;
      p.yaw = dampAngle(p.yaw, desired, turnRate, dt);
    }
    this.speed += ((input > .05 ? config[this.kind].speed : 0) * (this.boost ? 1.35 : 1) - this.speed)
      * Math.min(1, dt * (this.kind === 'race' ? 3 : 7));
    const grip = .38 + .62 * Math.max(0, Math.cos(p.yaw - desired));
    const dx = -Math.sin(p.yaw) * this.speed * grip * dt, dz = Math.cos(p.yaw) * this.speed * grip * dt;
    if (this.air || this.kind === 'worm' && this.boost > 0) {
      p.x += dx; p.z += dz;
    } else {
      const next = { x: p.x, z: p.z };
      game.world.moveCircle(p.x, p.z, dx, dz, this.kind === 'worm' ? .44 : .64, next);
      p.x = next.x; p.z = next.z;
    }
    const lift = this.air ? (this.boost > 0 ? 5 : 2.4) : this.kind === 'worm' && this.boost ? -.55 : 0;
    this.altitude += (lift - this.altitude) * Math.min(1, dt * 5);
    p.y = game.world.surface(p.x, p.z);
    p.lift = this.altitude;
    p.move = this.speed / 12;
    p.ride = this.kind;
    const caught = !this.rival || this.index < this.route.length-1
      || Math.hypot(p.x-this.rival.x,p.z-this.rival.z) < 5;
    const heightOkay = !this.needsBoost || (this.air ? this.altitude > 3.7 : this.boost > 0);
    if (caught && heightOkay && Math.hypot(p.x-target[0],p.z-target[1]) < (this.air ? 5 : 3.6)) this.index += 1;
    return true;
  }
}
