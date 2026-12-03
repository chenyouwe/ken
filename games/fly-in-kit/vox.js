// Fly-in voxel sprites: small models made of cubes, lit and outlined every frame,
// drawn into any pixel buffer (the game world, the start page, the reward card).
'use strict';
window.Vox = (() => {
  const rgba = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const cr = c => c & 255, cg = c => (c >> 8) & 255, cb = c => (c >> 16) & 255;
  const mix = (a, b, t) => rgba((cr(a) + (cr(b) - cr(a)) * t) | 0, (cg(a) + (cg(b) - cg(a)) * t) | 0, (cb(a) + (cb(b) - cb(a)) * t) | 0);
  const dark = c => c - ((c >>> 2) & 0x3F3F3F);
  const INK = rgba(23, 27, 51);
  const lerpKeys = (keys, x) => {
    if (x <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (x <= keys[i][0]) { const [x0, v0] = keys[i - 1], [x1, v1] = keys[i]; return v0 + (v1 - v0) * (x - x0) / (x1 - x0); }
    return keys[keys.length - 1][1];
  };

  // a model is built by putting cubes on a grid; only the surface is kept, with a normal per cube
  function builder() {
    const G = new Map(), key = (x, y, z) => (x + 64) * 16384 + (y + 64) * 128 + (z + 64);
    const put = (x, y, z, m) => G.set(key(Math.round(x), Math.round(y), Math.round(z)), m);
    const has = (x, y, z) => G.has(key(x, y, z));
    const done = () => {
      const out = [];
      for (const [k, m] of G) {
        const x = Math.floor(k / 16384) - 64, y = Math.floor(k % 16384 / 128) - 64, z = k % 128 - 64;
        if (has(x + 1, y, z) && has(x - 1, y, z) && has(x, y + 1, z) && has(x, y - 1, z) && has(x, y, z + 1) && has(x, y, z - 1)) continue;
        let nx = 0, ny = 0, nz = 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if ((a || b || c) && has(x + a, y + b, z + c)) { nx -= a; ny -= b; nz -= c; }
        const len = Math.hypot(nx, ny, nz);
        out.push(len > 0.01 ? [x, y, z, m, nx / len, ny / len, nz / len] : [x, y, z, m, 0, 0, 0]);
      }
      const n = out.length, P = new Float32Array(n * 3), NR = new Float32Array(n * 3), M = new Uint8Array(n);
      out.forEach((v, i) => { P.set(v.slice(0, 3), i * 3); NR.set(v.slice(4), i * 3); M[i] = v[3]; });
      return { n, P, NR, M };
    };
    return { put, done };
  }

  // high-wing prop plane. materials: 0 livery, 1 cream, 2 dark metal, 3 glass, 4 tyre, 5 livery belly
  const plane = (() => {
    const { put, done } = builder();
    const wK = [[-17, 0.7], [-9, 1.9], [-1, 3.0], [7, 3.0], [10, 2.7], [12, 2.2]];
    const hK = [[-17, 1.0], [-9, 2.1], [-1, 3.2], [6, 3.2], [10, 2.9], [12, 2.4]];
    const cK = [[-17, 1.8], [-9, 0.9], [-1, 0], [12, 0]];
    for (let x = -17; x <= 12; x++) {
      const w = lerpKeys(wK, x), h = lerpKeys(hK, x), c = lerpKeys(cK, x);
      for (let y = -4; y <= 4; y++) for (let z = -5; z <= 6; z++) {
        if (Math.pow(Math.abs(y) / w, 2.4) + Math.pow(Math.abs(z - c) / h, 2.4) > 1) continue;
        const zr = z - c; let m = 0;
        if (x >= 10) m = (x === 12 && Math.abs(y) <= 1 && Math.abs(zr) <= 1) ? 2 : 1;
        else if (x >= 5 && x <= 8 && zr >= 1) m = 3;
        else if (x >= 0 && x <= 4 && zr >= 1.2 && zr <= 2.4 && Math.abs(y) >= w - 1.2) m = 3;
        else if (Math.abs(zr) <= 0.6) m = 1;
        else if (zr < -1.6) m = 5;
        put(x, y, z, m);
      }
    }
    for (let y = -23; y <= 23; y++) {            // wing: awning stripes across the span, cream tips
      const a = Math.abs(y), dih = Math.round(a * 0.05);
      let x1 = 8 - Math.round(a * 0.07), x0 = 1 + Math.round(a * 0.05);
      if (a > 20) { x1 -= Math.round((a - 20) * 0.9); x0 += Math.round((a - 20) * 0.6); }
      const stripe = a >= 6 && a < 19 && (((a - 6) / 3) | 0) % 2 === 0;
      for (let x = x0; x <= x1; x++) {
        put(x, y, 4 + dih, a >= 19 ? 1 : 5);
        put(x, y, 5 + dih, a >= 19 || stripe ? 1 : 0);
      }
    }
    for (const sg of [-1, 1]) for (const xs of [2, 6]) for (let i = 0; i <= 22; i++) { const t = i / 22; put(xs + (4.5 - xs) * t * 0.3, sg * (2.6 + 8.4 * t), -2.2 + 6.2 * t, 2); }
    for (let y = -8; y <= 8; y++) { const a = Math.abs(y), x1 = -12 - Math.round(a * 0.35); for (let x = -18; x <= x1; x++) { if (a === 8 && (x === -18 || x === x1)) continue; put(x, y, 3, a >= 7 ? 1 : 0); } }
    for (let z = 3; z <= 10; z++) { const x1 = -12 - Math.round((z - 3) * 0.7), x0 = -19 + (z >= 9 ? z - 8 : 0); for (let x = x0; x <= x1; x++) put(x, 0, z, z >= 9 || z === 6 ? 1 : 0); }
    for (const sg of [-1, 1]) {
      for (let i = 0; i <= 8; i++) { const t = i / 8; put(5 + t, sg * (2 + 4 * t), -3 - 3.5 * t, 2); }
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const r = Math.hypot(dx, dz); if (r <= 2.2) for (const yy of [6, 7]) put(6 + dx, sg * yy, -7.5 + dz, r < 0.9 ? 1 : 4); }
    }
    put(-15, 0, -1, 2); put(-15, 0, -2, 4); put(-16, 0, -2, 4);
    for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) put(13, y, z, 1);
    put(14, 0, 0, 1);
    return done();
  })();

  // paper cup to go. materials: 0 brand band, 1 paper, 2 stripe, 3 lid, 4 sip hole, 5 print on the band
  // k = cubes per unit (2 for the hero shot); label = a 1-bit bitmap { w, h, d } wrapped round the band
  function makeCup(k = 1, label = null) {
    const { put, done } = builder();
    const z0 = Math.round(-13 * k), z1 = Math.round(9 * k), b0 = Math.round(-5 * k), b1 = Math.round(2 * k), R = Math.ceil(10 * k);
    const rb = (5.6 + 3.0 * ((b0 + b1) / 2 - z0) / (z1 - z0) + 0.55) * k;      // band radius, for the print
    const lv = label ? Math.round((b0 + b1) / 2 + label.asc - label.cap / 2) : 0;
    for (let z = z0; z <= z1; z++) {
      const t = (z - z0) / (z1 - z0), band = z >= b0 && z <= b1, r = (5.6 + t * 3.0 + (band ? 0.55 : 0)) * k;
      for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) {
        if (x * x + y * y > r * r) continue;
        const a = Math.atan2(y, x), st = Math.floor((a + Math.PI) / (Math.PI * 2) * 8 + 0.5) % 2;
        let m = band ? (z === b0 || z === b1 ? 1 : 0) : st ? 2 : 1;
        if (label && m === 0) {                    // the word faces the camera (-y) at yaw 0 and reads left to right
          const col = Math.round((a + Math.PI / 2) * rb + label.w / 2), row = lv - z;
          if (col >= 0 && col < label.w && row >= 0 && row < label.h && label.d[row * label.w + col]) m = 5;
        }
        put(x, y, z, m);
      }
    }
    for (let z = z1 + 1; z <= z1 + Math.round(3 * k); z++) {
      const lvl = Math.min(2, Math.floor((z - z1 - 1) / k)), r = [9.4, 9.1, 7.9][lvl] * k;
      for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) if (x * x + y * y <= r * r) put(x, y, z, k > 1 && lvl === 1 && x * x + y * y > (r - 1.2) * (r - 1.2) ? 1 : 3);
    }
    const zt = z1 + Math.round(3 * k);
    for (let x = Math.round(3 * k); x <= Math.round(5 * k); x++) for (let y = -Math.round(k); y <= Math.round(k); y++) put(x, y, zt, 4);
    return done();
  }
  const cup = makeCup(1);

  const SPN = 192, SPH = 96, spC = new Uint32Array(SPN * SPN), spD = new Float32Array(SPN * SPN);
  const SUN = (() => { const v = [-0.55, -0.42, 0.72], l = Math.hypot(...v); return v.map(a => a / l); })();
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // T is the buffer to draw into: { fb, s (row length), x0, x1, y0, y1, zb }
  // basis = the camera's right / up / depth axes in the world; o = { shadow, prop, zt }
  function draw(T, model, ramp, cx, cy, scale, yaw, pitch, roll, basis, o = {}) {
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cR = Math.cos(roll), sR = Math.sin(roll);
    const F = [cyw * cp, syw * cp, sp], r0 = [-syw, cyw, 0], u0 = [-cyw * sp, -syw * sp, cp];
    const Rt = [r0[0] * cR - u0[0] * sR, r0[1] * cR - u0[1] * sR, r0[2] * cR - u0[2] * sR];
    const U = [u0[0] * cR + r0[0] * sR, u0[1] * cR + r0[1] * sR, u0[2] * cR + r0[2] * sR];
    const [bx, by, bz] = basis;
    const a00 = dot(bx, F), a01 = dot(bx, Rt), a02 = dot(bx, U), a10 = dot(by, F), a11 = dot(by, Rt), a12 = dot(by, U), a20 = dot(bz, F), a21 = dot(bz, Rt), a22 = dot(bz, U);
    const l0 = dot(SUN, F), l1 = dot(SUN, Rt), l2 = dot(SUN, U);
    spC.fill(0); spD.fill(1e9);
    const { n, P, NR, M } = model, ss = (scale > 1.05 ? Math.ceil(scale) : 1) + (o.fat || 0);   // fat: overlap the cubes so no gaps show the far side
    let u0m = SPN, u1m = 0, v0m = SPN, v1m = 0;
    const splat = (x, y, z, c) => {
      const u = (SPH + (a00 * x + a01 * y + a02 * z) * scale) | 0, v = (SPH - (a10 * x + a11 * y + a12 * z) * scale) | 0, d = a20 * x + a21 * y + a22 * z;
      if (u < 2 || v < 2 || u > SPN - ss - 3 || v > SPN - ss - 3) return;
      if (u < u0m) u0m = u; if (u > u1m) u1m = u; if (v < v0m) v0m = v; if (v > v1m) v1m = v;
      for (let b = 0; b < ss; b++) for (let a = 0; a < ss; a++) { const q = (v + b) * SPN + u + a; if (d < spD[q]) { spD[q] = d; spC[q] = c; } }
    };
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const nx = NR[j], ny = NR[j + 1], nz = NR[j + 2];
      const l = nx * l0 + ny * l1 + nz * l2;
      const tone = (nx || ny || nz) ? (l > 0.42 ? 0 : l > -0.08 ? 1 : 2) : 1;
      splat(P[j], P[j + 1], P[j + 2], ramp[M[i]][tone]);
    }
    if (o.prop != null && !o.shadow) {                                // two strobing blades
      const pc = rgba(52, 58, 84), a0 = o.prop;
      for (let b = 0; b < 2; b++) { const a = a0 + b * Math.PI; for (let r = 1.5; r <= 8.5; r += 0.5) splat(14, Math.cos(a) * r, Math.sin(a) * r, pc); }
    }
    if (u1m < u0m) return;
    u0m = Math.max(1, u0m - 1); v0m = Math.max(1, v0m - 1); u1m = Math.min(SPN - 2, u1m + ss + 1); v1m = Math.min(SPN - 2, v1m + ss + 1);
    const ox = Math.round(cx) - SPH, oy = Math.round(cy) - SPH, { fb, s, zb } = T, zt = o.zt || 0, ink = o.ink || INK, ed = o.edge || 3.2;
    for (let v = v0m; v <= v1m; v++) {
      const y = oy + v; if (y < T.y0 || y >= T.y1) continue;
      for (let u = u0m; u <= u1m; u++) {
        const x = ox + u; if (x < T.x0 || x >= T.x1) continue;
        const q = v * SPN + u, c = spC[q], w = y * s + x;
        if (zt && zb[w] < zt) continue;
        if (o.shadow) { if (c) fb[w] = dark(fb[w]); continue; }
        if (c) {
          const d = spD[q];
          fb[w] = ((spC[q + 1] && spD[q + 1] < d - ed) || (spC[q + SPN] && spD[q + SPN] < d - ed) || (spC[q - 1] && spD[q - 1] < d - ed)) ? mix(c, ink, 0.5) : c;
        } else if (spC[q + 1] || spC[q - 1] || spC[q + SPN] || spC[q - SPN]) fb[w] = ink;
      }
    }
  }

  return { plane, cup, makeCup, draw, rgba, mix, dark, INK };
})();
