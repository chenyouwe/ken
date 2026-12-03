// Fly-in: a real neighbourhood as a pixel flight toy. No 3D engine, no polygons:
// the city is a height map drawn column by column, the plane is a handful of voxels.
'use strict';
(async () => {
const $ = s => document.querySelector(s);
const qs = new URLSearchParams(location.search);
const clamp = (v, a = -1, b = 1) => v < a ? a : v > b ? b : v;
const rgba = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const hex = s => { const n = parseInt(s.slice(1), 16); return rgba(n >> 16, (n >> 8) & 255, n & 255); };
const cr = c => c & 255, cg = c => (c >> 8) & 255, cb = c => (c >> 16) & 255;
const mix = (a, b, t) => rgba((cr(a) + (cr(b) - cr(a)) * t) | 0, (cg(a) + (cg(b) - cg(a)) * t) | 0, (cb(a) + (cb(b) - cb(a)) * t) | 0);
const dark = c => c - ((c >>> 2) & 0x3F3F3F);
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const angd = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// ------------------------------------------------------------------ config and brand (the map loads behind the start page)
const CFG = await (await fetch('config.json')).json();
const base = `maps/${CFG.map.slug}/`;
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const pixels = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
const mapP = Promise.all([fetch(base + 'meta.json').then(r => r.json()), loadImg(base + 'color.png'), loadImg(base + 'height.png')]);
mapP.catch(() => {});

const B = CFG.brand, rootStyle = document.documentElement.style;
rootStyle.setProperty('--wine', B.color); rootStyle.setProperty('--blue', B.stripe); rootStyle.setProperty('--cream', B.paper);
{ // every tint the page uses comes from the three brand colours
  const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mixHex = (x, y, t) => '#' + rgbOf(x).map((v, i) => Math.round(v + (rgbOf(y)[i] - v) * t).toString(16).padStart(2, '0')).join('');
  const set = (k, v) => rootStyle.setProperty(k, v);
  set('--wine-rgb', rgbOf(B.color).join(', ')); set('--cream-rgb', rgbOf(B.paper).join(', ')); set('--blue-rgb', rgbOf(B.stripe).join(', '));
  set('--wine-d', mixHex(B.color, '#000000', 0.35)); set('--wine-h', mixHex(B.color, '#ffffff', 0.1));
  set('--key', mixHex(B.stripe, B.paper, 0.62)); set('--key-edge', mixHex(B.stripe, '#000000', 0.15));
}
const BRAND = hex(B.color), STRIPE = hex(B.stripe), PAPER = hex(B.paper);
const WHITE = rgba(255, 255, 255), INK = rgba(23, 27, 51), CREAM = PAPER;
const BRAND_L = mix(BRAND, rgba(255, 150, 130), 0.36), BRAND_D = mix(BRAND, rgba(40, 10, 50), 0.42);
const STRIPE_D = mix(STRIPE, rgba(70, 96, 140), 0.45);
// tone ramps for the voxel sprites: lit, mid, shaded
const RAMP = [
  [BRAND_L, BRAND, BRAND_D],
  [rgba(255, 253, 246), mix(PAPER, rgba(226, 214, 190), 0.5), rgba(190, 176, 166)],
  [rgba(98, 106, 134), rgba(62, 68, 94), rgba(36, 40, 62)],
  [rgba(214, 236, 250), rgba(128, 176, 214), rgba(62, 104, 152)],
  [rgba(78, 84, 106), rgba(46, 50, 70), rgba(27, 29, 44)],
  [BRAND, mix(BRAND, BRAND_D, 0.6), mix(BRAND_D, INK, 0.3)],
];
const RAMP_TOW = [RAMP[1], [mix(STRIPE, WHITE, 0.35), STRIPE, STRIPE_D], RAMP[2], RAMP[3], RAMP[4], [mix(PAPER, rgba(226, 214, 190), 0.5), rgba(206, 196, 184), rgba(160, 148, 146)]];
const CUP_RAMP = [RAMP[0], RAMP[1], [mix(STRIPE, WHITE, 0.3), STRIPE, STRIPE_D], [WHITE, rgba(234, 231, 226), rgba(178, 174, 178)], [rgba(66, 44, 52), rgba(66, 44, 52), rgba(66, 44, 52)], RAMP[1]];
const HERO_RAMP = [RAMP[0], [WHITE, rgba(240, 235, 226), rgba(196, 186, 178)], [STRIPE, mix(STRIPE, STRIPE_D, 0.55), STRIPE_D], CUP_RAMP[3], CUP_RAMP[4], RAMP[1]];
const WINE_D = mix(BRAND, rgba(0, 0, 0), 0.35), CSS =c => `rgb(${cr(c)},${cg(c)},${cb(c)})`;

// one type family everywhere: Geist Pixel. Square for text, Circle for *accents*; 26.316 px = one font pixel per screen pixel
const PXF = '"Geist Pixel"', DOTF = '"Geist Pixel Circle"', GP = 26.316;
const fontsP = Promise.race([Promise.all([document.fonts.load(`${GP}px ${PXF}`), document.fonts.load(`${GP}px ${DOTF}`)]).catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
const segs = s => String(s).split(/(\*[^*]+\*)/).filter(Boolean).map(t => t[0] === '*' ? [t.slice(1, -1), DOTF] : [t, PXF]);
// text as a 1-bit bitmap, cropped left and right, with a fixed band above and below the baseline
const gCache = new Map();
function gtext(str, size = GP) {
  const key = str + '|' + size; let bm = gCache.get(key); if (bm) return bm;
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  const parts = segs(str); let w = 4;
  for (const [t, f] of parts) { g.font = `${size}px ${f}`; w += g.measureText(t).width; }
  const asc = Math.round(size * 0.8), desc = Math.round(size * 0.26), h = asc + desc;
  c.width = Math.ceil(w) + 4; c.height = h;
  let x = 2; g.fillStyle = '#000';
  for (const [t, f] of parts) { g.font = `${size}px ${f}`; g.fillText(t, x, asc); x += g.measureText(t).width; }
  const a = g.getImageData(0, 0, c.width, h).data;
  let x0 = c.width, x1 = -1;
  for (let y = 0; y < h; y++) for (let q = 0; q < c.width; q++) if (a[(y * c.width + q) * 4 + 3] >= 128) { if (q < x0) x0 = q; if (q > x1) x1 = q; }
  if (x1 < 0) { x0 = 0; x1 = 0; }
  const bw = x1 - x0 + 1, d = new Uint8Array(bw * h);
  for (let y = 0; y < h; y++) for (let q = 0; q < bw; q++) d[y * bw + q] = a[(y * c.width + q + x0) * 4 + 3] >= 128 ? 1 : 0;
  bm = { w: bw, h, d, asc, cap: Math.round(size * 0.722) }; gCache.set(key, bm); return bm;
}

// the retro badge: a long hexagon with rounded corners, an outer rule and an inner rule, drawn in pixels
function offsetPoly(v, r) {
  const n = v.length, cx = v.reduce((s, p) => s + p[0], 0) / n, cy = v.reduce((s, p) => s + p[1], 0) / n, L = [], out = [];
  for (let i = 0; i < n; i++) {
    const a = v[i], b = v[(i + 1) % n]; let nx = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
    if ((cx - a[0]) * nx + (cy - a[1]) * ny < 0) { nx = -nx; ny = -ny; }
    L.push([nx, ny, nx * a[0] + ny * a[1] + r]);
  }
  for (let i = 0; i < n; i++) { const p = L[(i + n - 1) % n], q = L[i], det = p[0] * q[1] - p[1] * q[0]; out.push([(p[2] * q[1] - p[1] * q[2]) / det, (p[0] * q[2] - p[2] * q[0]) / det]); }
  return out;
}
function sdPoly(px, py, v) {                     // signed distance, negative inside
  let d = (px - v[0][0]) ** 2 + (py - v[0][1]) ** 2, s = 1;
  for (let i = 0, j = v.length - 1; i < v.length; j = i, i++) {
    const ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1], wx = px - v[i][0], wy = py - v[i][1];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t;
    d = Math.min(d, bx * bx + by * by);
    const c1 = py >= v[i][1], c2 = py < v[j][1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
function badgeSprite(pw, ph, o = {}) {
  const side = o.side ?? 0.34, r = o.r ?? 3, ins = o.inset ?? 3, shd = o.sh ?? 0, fill = o.fill ?? PAPER, ink = o.ink ?? BRAND;
  const sh = ph / 2 * side, v = [[0.5, ph / 2 - sh], [pw / 2, 0.5], [pw - 0.5, ph / 2 - sh], [pw - 0.5, ph / 2 + sh], [pw / 2, ph - 0.5], [0.5, ph / 2 + sh]];
  const vi = offsetPoly(v, r), H = ph + shd, d = new Uint32Array(pw * H), sd = (x, y) => sdPoly(x, y, vi) - r;
  for (let y = 0; y < H; y++) for (let x = 0; x < pw; x++) {
    const s = sd(x + 0.5, y + 0.5);
    if (s <= 0) d[y * pw + x] = s > -1 || (s <= -ins && s > -ins - 1) ? ink : fill;
    else if (shd && sd(x + 0.5, y + 0.5 - shd) <= 0) d[y * pw + x] = WINE_D;
  }
  return { w: pw, h: H, d };
}
function paintBadge(el, u, slope) {            // a DOM block gets the badge as its pixel background; slope = depth of the pointed ends, css px
  let cv = el.querySelector(':scope > .b-bg');
  if (!cv) { cv = document.createElement('canvas'); cv.className = 'b-bg'; el.prepend(cv); }
  const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return;
  const pw = Math.max(12, Math.round(w / u)), ph = Math.max(12, Math.round(h / u)), key = `${pw}x${ph}:${slope}`;
  cv.style.height = `calc(100% + ${u * 2}px)`;
  if (cv.dataset.k === key) return; cv.dataset.k = key;
  const sp = badgeSprite(pw, ph, { side: clamp(1 - 2 * (slope / u) / ph, 0.05, 0.95), sh: 2 });
  cv.width = pw; cv.height = sp.h; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(sp.d.buffer), pw, sp.h), 0, 0);
}

// ------------------------------------------------------------------ sprites made in code
function makeCloud(seed) {
  const w = 72, h = 40, d = new Uint32Array(w * h), rnd = mulberry(seed), cs = [], n = 5 + (rnd() * 3 | 0);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; cs.push([10 + t * 52 + (rnd() - 0.5) * 6, 24 - Math.sin(t * Math.PI) * 8 + (rnd() - 0.5) * 4, 7 + Math.sin(t * Math.PI) * 6 + rnd() * 3]); }
  const inside = (x, y) => { if (y > 31) return false; for (const c of cs) { const dx = x - c[0], dy = y - c[1]; if (dx * dx + dy * dy <= c[2] * c[2]) return true; } return false; };
  const c1 = rgba(228, 237, 246), c2 = rgba(164, 188, 214);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(x, y)) d[y * w + x] = !inside(x, y + 1) ? c2 : !inside(x, y + 4) ? c1 : WHITE;
  return { w, h, d };
}
const CLOUDS = [1, 2, 3, 4, 5].map(i => makeCloud(i * 977));
function makeBean(wf) {                       // a roasted coffee bean, turning: wf is how much of its face we see
  const w = 13, h = 17, cx = 6, cy = 8, d = new Uint32Array(w * h);
  const body = mix(BRAND, rgba(92, 46, 34), 0.45), lit = mix(body, PAPER, 0.34), shade = mix(body, INK, 0.38), crease = mix(body, INK, 0.62);
  const inside = (x, y) => { const dx = (x - cx) / (5.4 * wf + 0.5), dy = (y - cy) / 7.6; return dx * dx + dy * dy <= 1; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) { d[y * w + x] = INK; continue; }
    const dx = (x - cx) / (5.4 * wf + 0.5), dy = (y - cy) / 7.6;
    let c = dx + dy * 0.8 < -0.62 ? lit : dx + dy * 0.8 > 0.7 ? shade : body;
    if (wf > 0.5 && Math.abs(dy) < 0.8 && Math.abs(x - (cx + Math.sin(dy * Math.PI) * 1.3 * wf)) < 0.55) c = crease;   // the S-shaped cut
    d[y * w + x] = c;
  }
  return { w, h, d };
}
const COIN = [1, 0.72, 0.36, 0.72].map(makeBean);
function sblit(T, sp, cx, cy, sc) {            // a sprite into any buffer, nearest neighbour
  const w = Math.max(1, Math.round(sp.w * sc)), h = Math.max(1, Math.round(sp.h * sc)), x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2), ix = sp.w / w, iy = sp.h / h;
  for (let y = Math.max(y0, T.y0), ye = Math.min(y0 + h, T.y1); y < ye; y++) {
    const row = ((y - y0) * iy | 0) * sp.w, o = y * T.s;
    for (let x = Math.max(x0, T.x0), xe = Math.min(x0 + w, T.x1); x < xe; x++) { const c = sp.d[row + ((x - x0) * ix | 0)]; if (c >>> 24) T.fb[o + x] = c; }
  }
}
// one cup everywhere: the fine model with the print (built once the font is in), seen from a little above
const HERO_E = 0.36, HERO_B = [[1, 0, 0], [0, Math.sin(HERO_E), Math.cos(HERO_E)], [0, Math.cos(HERO_E), -Math.sin(HERO_E)]], HK = 3;
let HERO = null;
const CUP_LABEL = (w => w.length <= 4 ? w : w.slice(0, 3))(String(B.cupLabel || B.short || 'CAFE').replace(/[^\p{L}\p{N}&]/gu, '').toUpperCase());   // printed on the cup's band
fontsP.then(() => { HERO = Vox.makeCup(HK, gtext(CUP_LABEL)); });
// sc = screen pixels per unit of the small cup (the fine one has three cubes per unit); returns the centre y
function drawHeroCup(T, cx, baseY, sc, t, yaw, minY = 0) {
  const s = sc / HK, cE = Math.cos(HERO_E), sE = Math.sin(HERO_E), cy = baseY - (13 * HK * cE + 5.6 * HK * sE) * s;
  if (HERO) Vox.draw(T, HERO, HERO_RAMP, cx, cy, s, yaw, 0, 0, HERO_B, { edge: 3.2 * HK * 1.6, fat: s > 0.5 ? 1 : 0 });
  else Vox.draw(T, Vox.cup, CUP_RAMP, cx, cy, sc, yaw, 0, 0, HERO_B);
  // steam: three thin wisps that sway and break up as they rise
  const top = cy - 12 * HK * cE * s - 2, n = Math.round(clamp(sc * 6.5, 9, 24)), step = clamp(sc * 0.42, 1, 1.6);
  for (let i = 0; i < 3; i++) for (let k = 0; k < n; k++) {
    if (k > n * 0.6 && ((k + i) % 3 === 0)) continue;
    const x = Math.round(cx + (i - 1) * 3.2 * sc + Math.sin(k * 0.3 + t * 1.4 + i * 2.1) * (1 + k * 0.22 * step)), y = Math.round(top - k * step - (i & 1) * 3 * step);
    if (x < T.x0 || x + 1 >= T.x1 || y < Math.max(T.y0, minY) || y >= T.y1) continue;
    T.fb[y * T.s + x] = WHITE; T.fb[y * T.s + x + 1] = STRIPE_D;
  }
  return cy;
}

// ------------------------------------------------------------------ the start page: a striped poster, pixel things flying over it
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rich = v => (Array.isArray(v) ? v : [v]).map(s => esc(s).replace(/\*([^*]+)\*/g, '<i>$1</i>')).join('<br>');
const CONTROLS = isTouch
  ? [['转向', '滑动屏幕'], ['翻滚', '双击屏幕'], ['加速', '按住加速键'], ['视角', '点按视角键']]
  : [['转向', '移动鼠标'], ['翻滚', '单击鼠标'], ['加速', '长按鼠标'], ['视角', '空格键']];
for (const el of document.querySelectorAll('.ctl')) el.innerHTML = CONTROLS.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
for (const el of document.querySelectorAll('.note')) el.textContent = isTouch ? '三个视角：尾随、驾驶舱和地图' : '三个视角：尾随、驾驶舱和地图。也可使用方向键、Shift 和 R。';
const MARK = B.mark || B.short;
for (const el of document.querySelectorAll('.plate')) el.innerHTML = rich(MARK);
$('#lHead').innerHTML = rich(CFG.landing.headline);
$('#lKick').textContent = `${CFG.place.label} · ${CFG.landing.kicker}`;
$('#lSub').textContent = CFG.landing.sub;
document.title = `${B.name}`;
const PLAY_ICON = '<svg viewBox="0 0 7 8" aria-hidden="true"><path d="M0 0h2v1h2v1h2v1h1v2h-1v1h-2v1h-2v1h-2z"/></svg>';

const land = $('#land'), stripesEl = $('#stripes'), art = $('#art'), actx = art.getContext('2d'), art2 = $('#art2'), actx2 = art2.getContext('2d'), playBtn = $('#play');
let aimg2 = null; const AT2 = { fb: null, s: 0, x0: 0, x1: 0, y0: 0, y1: 0, zb: null };   // the cup has its own layer, above the badge
let AW = 0, AH = 0, ASC = 3, aimg = null, landOn = true, landT = 0, ready = false, playing = false;
const AT = { fb: null, s: 0, x0: 0, x1: 0, y0: 0, y1: 0, zb: null }, LL = { ok: false };
function layoutLand() {
  const vw = innerWidth || 800, vh = innerHeight || 600;
  const n = Math.max(6, 2 * Math.round(vw / clamp(vw * 0.07, 46, 104) / 2)), sw = vw / n;
  rootStyle.setProperty('--sw', sw + 'px');
  if (stripesEl.children.length !== n) stripesEl.innerHTML = Array.from({ length: n }, (_, i) => `<i style="transition-delay:${Math.round(Math.abs(i - (n - 1) / 2) * 46)}ms"></i>`).join('');
  const leftBlue = (n / 2 - 1) % 2 === 0;         // the wordmark plate swaps the colours of the two stripes under it
  rootStyle.setProperty('--pl', leftBlue ? B.paper : B.stripe); rootStyle.setProperty('--pr', leftBlue ? B.stripe : B.paper);
  ASC = Math.max(2, Math.round(Math.max(vw, vh) / (vw >= vh ? 400 : 300)));
  rootStyle.setProperty('--u', ASC + 'px');
  // the headline in whole font pixels: 2 to 5 screen pixels per font pixel
  const hn = clamp(Math.floor(Math.min(vw * (vw < vh ? 0.19 : 0.15), vh * (vw < vh ? 0.125 : 0.1)) / GP * 2) / 2, 1.5, 5);
  rootStyle.setProperty('--h1', (hn * GP).toFixed(3) + 'px');
  AW = Math.ceil(vw / ASC); AH = Math.ceil(vh / ASC);
  art.width = AW; art.height = AH; aimg = new ImageData(AW, AH);
  Object.assign(AT, { fb: new Uint32Array(aimg.data.buffer), s: AW, x1: AW, y1: AH });
  art2.width = AW; art2.height = AH; aimg2 = new ImageData(AW, AH);
  Object.assign(AT2, { fb: new Uint32Array(aimg2.data.buffer), s: AW, x1: AW, y1: AH });
  LL.ok = false;
  LL.slope = (vw < 700 ? 30 : 44) / ASC;
  paintBadge($('#lCard'), ASC, vw < 700 ? 30 : 44);
}
function measureLand() {
  const k = 1 / ASC, R = s => $(s).getBoundingClientRect(), h = R('#lHead'), c = R('#lCard'), p = R('#lPlate'), b = R('#play');
  Object.assign(LL, { ok: h.width > 0 && c.width > 0, hx0: h.left * k, hx1: h.right * k, hy0: h.top * k, hy1: h.bottom * k,
    cx0: c.left * k, cx1: c.right * k, cy0: c.top * k, py1: p.bottom * k, bx1: b.right * k, by0: b.top * k, by1: b.bottom * k });
}
const LAND_E = 0.5, LAND_B = [[1, 0, 0], [0, Math.sin(LAND_E), Math.cos(LAND_E)], [0, Math.cos(LAND_E), -Math.sin(LAND_E)]];
// Catmull-Rom through anchor points: the path goes exactly where we put it, so it never crosses the type
function spline(P, per = 16) {
  const out = [], marks = [0];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    for (let k = i ? 1 : 0; k <= per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3)));
    }
    marks.push(out.length - 1);
  }
  let len = 0; const lut = out.map((q, i) => { if (i) len += Math.hypot(q[0] - out[i - 1][0], q[1] - out[i - 1][1]); return [q[0], q[1], len]; });
  return { lut, len, marks: marks.map(i => lut[i][2] / len) };
}
function drawLand(dt) {
  landT += dt;
  const fb = AT.fb; fb.fill(0);
  if (!LL.ok) { measureLand(); if (!LL.ok) return; }
  const portrait = AW < AH * 0.8, u = Math.max(0.8, AW / 360);
  // clouds keep to the sides, away from the headline, and drift a little
  const CL = portrait
    ? [[AW * 0.08, LL.py1 - 4, 0.5], [AW * 0.96, LL.py1 + 6, 0.45], [AW * 0.06, (LL.by0 + LL.by1) / 2, 0.42]]
    : [[LL.hx0 * 0.3, LL.py1 + 4, 1.1 * u], [LL.hx0 * 0.5, (LL.hy1 + LL.cy0) / 2 + 2, 0.75 * u], [LL.hx1 + (AW - LL.hx1) * 0.74, LL.py1 + 10, 1.15 * u], [AW - 6, LL.hy1 - 4, 0.7 * u]];
  CL.forEach(([x, y, sc], i) => sblit(AT, CLOUDS[i % CLOUDS.length], x + Math.sin(landT * 0.18 + i * 1.9) * 7 * u, y, sc));
  // the plane on the left, the cup on the badge, a dotted flight between them with beans on it
  const ps = portrait ? clamp((LL.hy0 - LL.py1 - 6) / 30, 0.8, 1.5) : clamp(1.7 * u, 1.3, 2.4);
  const px = portrait ? AW * 0.36 : Math.max(27 * ps, LL.hx0 * 0.5);
  const py = (portrait ? (LL.py1 + LL.hy0) / 2 + 1 : LL.hy0 + (LL.hy1 - LL.hy0) * 0.3) + Math.sin(landT * 1.1) * 1.4 * ps;
  // the cup stands on the badge's upper edge, near its right corner; the flight path ends at the cup
  const cs = portrait ? 1.2 : clamp(1.9 * u, 1.4, 2.6);
  const bw = LL.cx1 - LL.cx0, bcx = (LL.cx0 + LL.cx1) / 2;
  const cupX = Math.min(AW - 12 * cs, LL.cx1 - bw * (portrait ? 0.11 : 0.14));
  const cupBase = LL.cy0 + (LL.slope || 10) * Math.abs(cupX - bcx) / (bw / 2) + 2;
  const p0 = [px + 17 * ps, py - 5 * ps], p3 = [cupX - 2 * cs, cupBase - 27 * cs];     // the path runs all the way into the cup's lid
  const apex = LL.py1 + (LL.hy0 - LL.py1) * 0.5;
  const P = portrait
    ? [p0, [AW * 0.66, py - 4], [AW * 0.955, (LL.hy0 + LL.hy1) / 2], p3]
    : [p0, [LL.hx0 - 10 * u, apex + 5], [(LL.hx0 + LL.hx1) / 2, apex], [LL.hx1 + 10 * u, apex + 5], p3];
  const { lut, len, marks } = spline(P);
  const at = f => { const d = f * len; let i = 1; while (i < lut.length - 1 && lut[i][2] < d) i++; const a = lut[i - 1], b = lut[i], t = (d - a[2]) / ((b[2] - a[2]) || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const nd = Math.max(4, Math.round(len / 5)), ph = (landT * 0.8) % 1;
  for (let i = 0; i < nd; i++) {
    const [x, y] = at((i + ph) / nd), xi = Math.round(x), yi = Math.round(y);
    if (xi >= 0 && xi + 1 < AW && yi >= 0 && yi < AH) { fb[yi * AW + xi] = BRAND; fb[yi * AW + xi + 1] = BRAND; }
  }
  const beans = portrait ? [marks[1], marks[2], (marks[2] + marks[3]) / 2] : [marks[1], marks[2], marks[3]];
  beans.forEach((t, i) => { const [x, y] = at(t); sblit(AT, COIN[((landT * 6 + i * 1.7) | 0) & 3], x, y + Math.sin(landT * 2 + i * 2) * 1.5, portrait ? 1 : Math.min(2, 1.35 * u)); });
  Vox.draw(AT, Vox.plane, RAMP, px, py, ps, 0.42 + Math.sin(landT * 0.5) * 0.06, 0.12 + Math.sin(landT * 0.6 + 1) * 0.04, 0.24 + Math.sin(landT * 0.8) * 0.13, LAND_B, { prop: landT * 31 });
  AT2.fb.fill(0); drawHeroCup(AT2, cupX, cupBase, cs, landT, Math.sin(landT * 0.5) * 0.45);
}
let lastA = performance.now();
function landLoop(now) {
  if (!landOn) return;
  const dt = Math.min(0.05, (now - lastA) / 1000); lastA = now;
  drawLand(dt); actx.putImageData(aimg, 0, 0); actx2.putImageData(aimg2, 0, 0);
  requestAnimationFrame(landLoop);
}
layoutLand(); requestAnimationFrame(landLoop);
addEventListener('resize', layoutLand);
fontsP.then(layoutLand);

// ------------------------------------------------------------------ the map
const [META, imC, imH] = await mapP;
await fontsP;

const N = META.px, SH = Math.round(Math.log2(N)), MASK = N - 1, MPP = META.mpp, INV = 1 / MPP, WORLD = N * MPP, BIAS = N * 64;
const WATER = 0, BUILDING = 3, TREE = 4, BRIDGE = 5, PARK = 2;
const Cl = [], Hl = [], Kl = [];
{
  const dc = pixels(imC), dh = pixels(imH);
  const C = new Uint32Array(N * N), H = new Float32Array(N * N), K = new Uint8Array(N * N);
  C.set(new Uint32Array(dc.buffer, 0, N * N));
  for (let i = 0, j = 0; i < N * N; i++, j += 4) { H[i] = (dh[j] | (dh[j + 1] << 8)) / 10; K[i] = dh[j + 2]; }
  Cl.push(C); Hl.push(H); Kl.push(K);
  for (let l = 1; l < 4; l++) {            // coarser copies for the distance: the tallest cell of each 2x2 wins
    const n = N >> l, pn = n * 2, pc = Cl[l - 1], ph = Hl[l - 1], pk = Kl[l - 1];
    const c = new Uint32Array(n * n), h = new Float32Array(n * n), k = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let b = y * 2 * pn + x * 2, bi = b;
      if (ph[b + 1] > ph[bi]) bi = b + 1;
      if (ph[b + pn] > ph[bi]) bi = b + pn;
      if (ph[b + pn + 1] > ph[bi]) bi = b + pn + 1;
      c[y * n + x] = pc[bi]; h[y * n + x] = ph[bi]; k[y * n + x] = pk[bi];
    }
    Cl.push(c); Hl.push(h); Kl.push(k);
  }
}
const C0 = Cl[0], H0 = Hl[0], K0 = Kl[0];
const hAt = (x, y) => H0[((((y * INV + BIAS) | 0) & MASK) << SH) | (((x * INV + BIAS) | 0) & MASK)];
const wrapd = d => { d = (d + WORLD / 2) % WORLD; if (d < 0) d += WORLD; return d - WORLD / 2; };

// ------------------------------------------------------------------ palette
const SKY = ['#F3F1EA', '#E9EEEE', '#DFE9EF', '#D3E2EC', '#C8DBE9', '#BED4E5', '#B4CDE1', '#AAC6DC', '#A0BFD7'].map(hex);
const FOG = hex('#EEF0EC'), FOGR = cr(FOG), FOGG = cg(FOG), FOGB = cb(FOG);
const FOGT = [0, 28, 58, 90, 122, 154, 186, 214, 236];
const fogc = (c, q) => q ? mix(c, FOG, FOGT[q] / 256) : c;
// wall colours per building style: lit wall, shaded wall, window (same order as ROOFS in bake.py)
const STYLE = [
  ['#E6D6B6', '#AF987F', '#6E7FA3'], ['#EBDCC2', '#B5A187', '#8A6F4E'], ['#C4674D', '#8A4037', '#F2DDAE'],
  ['#A3B3C7', '#68789A', '#33425F'], ['#9CC0DC', '#5E86B0', '#E6F2F8'], ['#B4BCC8', '#778092', '#3C4862'],
  ['#EAE5DA', '#B0ABA6', '#5A6C8E'], ['#E9E0C9', '#AFA28C', '#4E8F7C'], [null, null, '#FFF1D2'],
].map(s => s.map(v => v && hex(v)));
STYLE[8][0] = BRAND_L; STYLE[8][1] = BRAND_D;
const tones = (lit, shade) => [lit, mix(lit, shade, 0.4), mix(lit, shade, 0.8), mix(shade, INK, 0.16)];
const fogged = arr => arr.map(c => FOGT.map((_, q) => fogc(c, q)));
const WALL = STYLE.map(s => fogged(tones(s[0], s[1])));
const WIN = STYLE.map(s => fogged(tones(s[2], mix(s[2], INK, 0.3))));
const WALLFAR = STYLE.map(s => fogged(tones(mix(s[0], s[2], 0.26), mix(s[1], s[2], 0.22))));
const CLSWALL = [null,
  fogged(tones(hex('#C6BCA8'), hex('#8C8480'))),   // quay, kerb
  fogged(tones(hex('#6FA860'), hex('#4E8650'))),   // lawn edge
  null,
  fogged(tones(hex('#7DB46C'), hex('#467E4C'))),   // tree
  fogged(tones(hex('#D9D2C2'), hex('#8F8A8C'))),   // bridge
];
const GLINT = rgba(226, 242, 255);

// ------------------------------------------------------------------ canvas and buffers
const cv = $('#game'), ctx = cv.getContext('2d', { alpha: false });
let VW = 0, VH = 0, S = 0, SC = 0, focal = 200, TZ = 1;
let FB, ZB, fimg, bcv, bctx, UI, UIS, uimg, ucv, uctx, skyRow;
const STEPS = 330, ZS = new Float32Array(STEPS), ZL = new Uint8Array(STEPS), FQ = new Uint8Array(STEPS), IZ = new Float32Array(STEPS);
{
  let z = 2.5, dz = 0.9;
  for (let k = 0; k < STEPS; k++) {
    ZS[k] = z; ZL[k] = z < 260 ? 0 : z < 620 ? 1 : z < 1250 ? 2 : 3;
    FQ[k] = Math.round(Math.pow(clamp((z - 420) / 1500, 0, 1), 1.15) * 8);
    z += dz; dz *= 1.0095;
  }
}
const SHB = SH - 1, SHN = N >> 1, SHM = new Uint8Array(SHN * SHN);   // cloud shadows, half map resolution
let wx0 = 0, wx1 = 0, wy0 = 0, wy1 = 0;                               // the part of the buffer that ends up on screen
// the HUD's words live on their own canvas at screen resolution, so the type keeps its own pixel grid
const hud = $('#hud'), hx = hud.getContext('2d');
let D = 4, DPR = 1, F1 = 13.158, F2 = 19.737, LW = 1;
function hudResize() {
  DPR = devicePixelRatio || 1;
  hud.width = Math.round((innerWidth || 800) * DPR); hud.height = Math.round((innerHeight || 600) * DPR);
  D = hud.width / VW; LW = Math.max(1, Math.round(DPR));
  const crisp = css => Number.isInteger(DPR) ? Math.max(1, Math.round(css * DPR / (GP / 2))) * GP / 2 : css * DPR;
  const small = Math.min(innerWidth || 800, innerHeight || 600) < 520;
  F1 = crisp(13.158); F2 = crisp(small ? 15.789 : 19.737);
  if ((innerWidth || 800) >= 1500 && (innerHeight || 600) >= 900) { F1 = 15.789 * DPR; F2 = 26.316 * DPR; }   // big monitors: one step up, like the DOM type
}

function resize() {
  const vw = innerWidth || 800, vh = innerHeight || 600;       // a tab opened in the background reports 0 x 0
  const sc = Math.max(2, Math.round(Math.max(vw, vh) / (vw >= vh ? 400 : 300)));
  VW = Math.ceil(vw / sc); VH = Math.ceil(vh / sc);
  S = (Math.ceil(Math.hypot(VW, VH)) + 6) & ~1; SC = S >> 1;
  focal = Math.max(VW * 0.72, VH * 0.45);
  TZ = VW < 220 ? 1.5 : 1;
  cv.width = VW; cv.height = VH;
  fimg = new ImageData(S, S); FB = new Uint32Array(fimg.data.buffer); ZB = new Float32Array(S * S);
  bcv = document.createElement('canvas'); bcv.width = bcv.height = S; bctx = bcv.getContext('2d');
  uimg = new ImageData(VW, VH); UI = new Uint32Array(uimg.data.buffer); UIS = null;
  ucv = document.createElement('canvas'); ucv.width = VW; ucv.height = VH; uctx = ucv.getContext('2d');
  skyRow = new Uint32Array(S);
  for (let k = 0; k < STEPS; k++) IZ[k] = focal / ZS[k];
  hudResize();
}
addEventListener('resize', resize); resize();

// ------------------------------------------------------------------ the world, in perspective (voxel space)
const cam = { x: 0, y: 0, h: 100, yaw: 0, hor: 0, roll: 0, fx: 1, fy: 0, rx: 0, ry: 1 };
let time = 0;

function renderPersp() {
  const fx = cam.fx, fy = cam.fy, rx = cam.rx, ry = cam.ry, f = focal;
  const cxp = cam.x * INV + BIAS, cyp = cam.y * INV + BIAS, ch = cam.h, hor = cam.hor;
  const band = Math.max(6, VH / 9);
  for (let y = wy0; y < wy1; y++) skyRow[y] = SKY[clamp(((hor - y) / band) | 0, 0, SKY.length - 1)];
  const tick = (time * 2) | 0;
  for (let i = wx0; i < wx1; i++) {
    const s = (i - SC) / f, ddx = fx + rx * s, ddy = fy + ry * s, dx = ddx * INV, dy = ddy * INV;
    const ndl = (ddx * 0.8 + ddy * 0.6) / Math.hypot(ddx, ddy);
    let ybot = wy1, prevH = hAt(cam.x + ddx * ZS[0], cam.y + ddy * ZS[0]);
    for (let k = 0; k < STEPS; k++) {
      const z = ZS[k], l = ZL[k];
      const mx = (cxp + dx * z) | 0, my = (cyp + dy * z) | 0;
      const idx = (((my & MASK) >> l) << (SH - l)) | ((mx & MASK) >> l);
      const h = Hl[l][idx];
      let y = hor + (ch - h) * IZ[k];
      y = y < wy0 ? wy0 : y | 0;
      const wall = h - prevH > 1.4 && (Kl[l][idx] & 7) !== 0;
      if (wall || y < ybot) {
        const km = Kl[l][idx], cls = km & 7, q = FQ[k];
        if (wall) {
          // a wall: find where it really starts between the last two samples, then light it by which way it faces
          let zw = z, wmx = mx, wmy = my;
          if (k) {
            let lo = ZS[k - 1], hi = z;
            const hl = Hl[l];
            for (let it = 0; it < 4; it++) {
              const mid = (lo + hi) * 0.5, ax = (cxp + dx * mid) | 0, ay = (cyp + dy * mid) | 0;
              if (hl[(((ay & MASK) >> l) << (SH - l)) | ((ax & MASK) >> l)] - prevH > 1.4) { hi = mid; wmx = ax; wmy = ay; } else lo = mid;
            }
            zw = hi;
            y = hor + (ch - h) * f / zw; y = y < wy0 ? wy0 : y | 0;
          }
          if (y < ybot) {
          const r = 2 + l * 2, row = (wmy & MASK) << SH, colx = wmx & MASK;
          const gx = H0[row | ((wmx + r) & MASK)] - H0[row | ((wmx - r) & MASK)];
          const gy = H0[(((wmy + r) & MASK) << SH) | colx] - H0[(((wmy - r) & MASK) << SH) | colx];
          const ag = Math.abs(gx) + Math.abs(gy);
          const v = ag > 1 ? (gx * 0.8 + gy * 0.6) / ag : ndl;
          const tone = v > 0.7 ? 0 : v > 0.2 ? 1 : v > -0.65 ? 2 : 3;
          if (cls === BUILDING) {
            const st = km >> 3;
            if (zw < 380 && ybot - y > 4) {
              const wc = WALL[st][tone][q], wn = WIN[st][tone][q], zf = zw / f;
              const pier = st === 4 || ((wmx + wmy) & MASK) % 3 !== 0;
              for (let yy = y; yy < ybot; yy++) {
                const o = yy * S + i, wh = ch - (yy - hor) * zf;
                FB[o] = (pier && (((wh * 0.3) | 0) & 1)) ? wn : wc; ZB[o] = zw;
              }
            } else {
              const c = WALLFAR[st][tone][q];
              for (let yy = y; yy < ybot; yy++) { const o = yy * S + i; FB[o] = c; ZB[o] = zw; }
            }
          } else {
            const c = CLSWALL[cls][tone][q];
            for (let yy = y; yy < ybot; yy++) { const o = yy * S + i; FB[o] = c; ZB[o] = zw; }
          }
          }
        } else {
          let c = Cl[l][idx];
          if (cls === WATER && z < 800 && ((mx * 13 + my * 7 + ((mx >> 3) ^ (my >> 2)) * 31 + tick * 37) & 511) < 3) c = GLINT;
          if (SHM[(((my & MASK) >> 1) << SHB) | ((mx & MASK) >> 1)]) c = dark(c);
          if (q) {
            const t = FOGT[q]; let r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
            r += ((FOGR - r) * t) >> 8; g += ((FOGG - g) * t) >> 8; b += ((FOGB - b) * t) >> 8;
            c = 0xFF000000 | (b << 16) | (g << 8) | r;
          }
          for (let yy = y; yy < ybot; yy++) { const o = yy * S + i; FB[o] = c; ZB[o] = z; }
        }
        if (y < ybot) ybot = y;
        if (ybot <= wy0) break;
      }
      prevH = h;
    }
    for (let yy = wy0; yy < ybot; yy++) { const o = yy * S + i; FB[o] = skyRow[yy]; ZB[o] = 1e9; }
  }
}

// ------------------------------------------------------------------ the world from straight above
function renderTop() {
  const k = TZ, ox = cam.x * INV + BIAS - (SC * k), oy = cam.y * INV + BIAS - (SC * k);
  const tick = (time * 2) | 0;
  for (let y = wy0; y < wy1; y++) {
    const my = ((oy + y * k) | 0) & MASK, row = my << SH, srow = (my >> 1) << SHB, o = y * S;
    for (let x = wx0; x < wx1; x++) {
      const mx = ((ox + x * k) | 0) & MASK;
      let c = C0[row | mx];
      if (!(K0[row | mx] & 7) && ((mx * 13 + my * 7 + ((mx >> 3) ^ (my >> 2)) * 31 + tick * 37) & 511) < 2) c = GLINT;
      if (SHM[srow | (mx >> 1)]) c = dark(c);
      FB[o + x] = c;
    }
  }
  ZB.fill(1e9);
}

// ------------------------------------------------------------------ small drawing tools on the world buffer
let PX = 0, PY = 0, PZ = 0, view = 0;       // view: 0 chase, 1 cockpit, 2 top
function proj(wx, wy, alt) {
  const dx = wrapd(wx - cam.x), dy = wrapd(wy - cam.y);
  if (view === 2) { const k = (1 + alt / 1400) / (MPP * TZ); PX = SC + dx * k; PY = SC + dy * k; PZ = 1; return true; }
  const z = dx * cam.fx + dy * cam.fy; PZ = z;
  if (z < 4) return false;
  const k = focal / z;
  PX = SC + (dx * cam.rx + dy * cam.ry) * k; PY = cam.hor + (cam.h - alt) * k;
  return true;
}
function blit(sp, cx, cy, sc, z) {
  const w = Math.max(1, Math.round(sp.w * sc)), h = Math.max(1, Math.round(sp.h * sc));
  const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2), ix = sp.w / w, iy = sp.h / h;
  for (let y = Math.max(y0, wy0), ye = Math.min(y0 + h, wy1); y < ye; y++) {
    const row = ((y - y0) * iy | 0) * sp.w, o = y * S;
    for (let x = Math.max(x0, wx0), xe = Math.min(x0 + w, wx1); x < xe; x++) {
      const c = sp.d[row + ((x - x0) * ix | 0)];
      if (c >>> 24 && (!z || ZB[o + x] > z)) FB[o + x] = c;
    }
  }
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function beam(x, yTop, yBot, w, c, z, phase, dens = 0.55) {     // a light column that thins out as it rises
  x = Math.round(x - w / 2);
  const xa = Math.max(wx0, x), xb = Math.min(wx1, x + w), hh = Math.max(1, yBot - yTop);
  for (let y = Math.max(wy0, yTop | 0), ye = Math.min(wy1, yBot | 0); y < ye; y++) {
    const o = y * S, dn = dens * Math.pow(clamp((y - yTop) / hh, 0, 1), 1.4) * 16, row = (y & 3) * 4;
    for (let xx = xa; xx < xb; xx++) if (BAYER[row + ((xx + phase) & 3)] < dn && ZB[o + xx] > z) FB[o + xx] = c;
  }
}
function puff(cx, cy, r, c, z, dith) {
  cx = Math.round(cx); cy = Math.round(cy);
  const r2 = r * r + r * 0.6, ri = Math.ceil(r);
  for (let y = Math.max(wy0, cy - ri), ye = Math.min(wy1 - 1, cy + ri); y <= ye; y++) {
    const o = y * S;
    for (let x = Math.max(wx0, cx - ri), xe = Math.min(wx1 - 1, cx + ri); x <= xe; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2 && (!dith || ((x + y) & 1)) && (!z || ZB[o + x] > z)) FB[o + x] = c;
    }
  }
}
function line(x0, y0, x1, y1, c, z, dith) {
  if (Math.abs(x0) > 4 * S || Math.abs(y0) > 4 * S || Math.abs(x1) > 4 * S || Math.abs(y1) > 4 * S) return;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, n = 0;
  for (;;) {
    if (x0 >= wx0 && x0 < wx1 && y0 >= wy0 && y0 < wy1 && (!dith || (n & 1)) && (!z || ZB[y0 * S + x0] > z)) FB[y0 * S + x0] = c;
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err; if (e2 > -dy) { err -= dy; x0 += sx; } if (e2 < dx) { err += dx; y0 += sy; }
    if (++n > 2000) break;
  }
}

// ------------------------------------------------------------------ voxel sprites in the world (see vox.js)
const VOX = 0.25;                                                   // metres per voxel
let propA = 0;
const TG = { fb: null, s: 0, x0: 0, x1: 0, y0: 0, y1: 0, zb: null };
function drawPlane(cx, cy, scale, yaw, pitch, roll, basis, shadow, ramp, zt) {
  TG.fb = FB; TG.s = S; TG.zb = ZB; TG.x0 = wx0; TG.x1 = wx1; TG.y0 = wy0; TG.y1 = wy1;
  Vox.draw(TG, Vox.plane, ramp || RAMP, cx, cy, scale, yaw, pitch, roll, basis, { shadow, prop: propA, zt });
}

// ------------------------------------------------------------------ pixel buffer helpers for the HUD's shapes: arrows, stamps, the cockpit
const upx = (x, y, c) => { if (x >= 0 && x < VW && y >= 0 && y < VH) UI[y * VW + x] = c; };
function urect(x, y, w, h, c) { x |= 0; y |= 0; const x1 = Math.min(VW, x + w), y1 = Math.min(VH, y + h); for (let yy = Math.max(0, y); yy < y1; yy++) for (let xx = Math.max(0, x); xx < x1; xx++) UI[yy * VW + xx] = c; }
function udisc(cx, cy, r, c) { const r2 = r * r + r * 0.7; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r2) upx(cx + x, cy + y, c); }

// ------------------------------------------------------------------ brand lore in the world: rooftop signs and a banner plane
const LORE = CFG.lore || {}, ORIGINS = LORE.origins || [];
const SIGN_M = 0.4, BAN_M = 0.42, ROPE = 26;                      // metres per sprite pixel; tow rope length
function half(sp) {                       // a smaller copy for the distance: a pixel stays where most of its four were; the lettering always survives
  const w = Math.max(1, sp.w >> 1), h = Math.max(1, sp.h >> 1), d = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0, r = 0, g = 0, b = 0, ink = false;
    for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) { const c = sp.d[(y * 2 + v) * sp.w + x * 2 + u]; if (c === BRAND) ink = true; if (c >>> 24) { n++; r += cr(c); g += cg(c); b += cb(c); } }
    if (ink) d[y * w + x] = BRAND; else if (n >= 2) d[y * w + x] = rgba(r / n | 0, g / n | 0, b / n | 0);
  }
  return { w, h, d };
}
const withMips = sp => { sp.m = [sp]; for (let i = 1; i < 3; i++) sp.m.push(half(sp.m[i - 1])); return sp; };
function stamp(d, w, bm, x, y, c) { const h = d.length / w; for (let v = 0; v < bm.h; v++) for (let q = 0; q < bm.w; q++) if (bm.d[v * bm.w + q]) { const xx = x + q, yy = y + v; if (xx >= 0 && xx < w && yy >= 0 && yy < h) d[yy * w + xx] = c; } }
function posts(d, w, y0, y1, xs) {        // steel legs and a cross brace under a sign
  const steel = rgba(74, 78, 100);
  for (let y = y0; y < y1; y++) for (const x of xs) { d[y * w + x] = steel; d[y * w + x + 1] = steel; d[y * w + x + 2] = INK; }
  const yb = y0 + ((y1 - y0) >> 1);
  for (let x = xs[0]; x < xs[xs.length - 1]; x++) if ((x >> 2) & 1) d[yb * w + x] = steel;
}
function makeSign(text) {
  const leg = 22;
  if (text == null) {                     // the brand's own sign is the badge with the wordmark
    const bm = gtext(MARK), pw = bm.w + 60, ph = bm.h + 38, h = ph + leg, d = new Uint32Array(pw * h);
    d.set(badgeSprite(pw, ph, { side: 0.4, r: 4, inset: 4 }).d);
    stamp(d, pw, bm, (pw - bm.w) >> 1, ((ph - bm.h) >> 1) + 2, BRAND);
    posts(d, pw, ph - 4, h, [Math.round(pw * 0.3), Math.round(pw * 0.68)]);
    return withMips({ w: pw, h, d });
  }
  const rows = String(text).toUpperCase().split('/').map(s => gtext(s.trim())), lh = 26;
  const w = Math.max(...rows.map(r => r.w)) + 40, top = 12, bh = top + 12 + rows.length * lh, h = bh + leg, d = new Uint32Array(w * h);
  for (let y = 0; y < bh; y++) for (let x = 0; x < w; x++) {
    const edge = x < 2 || y < 2 || x >= w - 2 || y >= bh - 2;
    d[y * w + x] = edge ? BRAND_D : y < top ? ((((x - 2) >> 3) & 1) ? PAPER : STRIPE) : y < top + 2 ? BRAND : PAPER;
  }
  rows.forEach((r, i) => stamp(d, w, r, (w - r.w) >> 1, top + 6 + i * lh, BRAND));
  posts(d, w, bh, h, [6, (w >> 1) - 1, w - 9]);
  return withMips({ w, h, d });
}
function makeBanner(text) {
  const bm = gtext(String(text).toUpperCase()), w = bm.w + 60, h = bm.h + 8, d = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = (y < 2 || y >= h - 2) ? BRAND : (x < 18 || x >= w - 18) ? (((x >> 2) & 1) ? STRIPE : PAPER) : PAPER;
  stamp(d, w, bm, 30, 4, BRAND);
  return { w, h, d };
}

// ------------------------------------------------------------------ the run: plane, pickups, shop
const SHOP = { x: META.shop.x * MPP, y: META.shop.y * MPP, h: META.shop.h };
const COUNT = CFG.run.count, ITEM = CFG.run.item.toUpperCase(), ITEMS = CFG.run.items.toUpperCase(), SHORT = B.short.toUpperCase();
const P = { x: 0, y: 0, alt: 150, yaw: 0, roll: 0, pitch: 0, spd: 64, trick: 0, trickDir: 1 };
let winOn = false, camYaw = 0, doneK = 0, smokeT = 0, auto = false, state = 'run', tokens = [], got = 0, runT = 0, doneT = 0, shake = 0, toast = null, SHX = 0, paused = false;
const clouds = [], smoke = [], trail = [], sparks = [], blend = [];
const inp = { mx: 0, my: 0, kx: 0, ky: 0, boost: false };
const today = new Date(), dayKey = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
let runSeed = dayKey;

// signs go on wide flat roofs: the tallest ones around the shop first, then the skyline
const signs = [];
{
  const cand = [];
  for (let y = 12; y < N - 12; y += 6) for (let x = 12; x < N - 12; x += 6) {
    const i = (y << SH) | x, h = H0[i];
    if ((K0[i] & 7) !== BUILDING || h < 26 || h > 330) continue;
    let flat = true;
    for (const [a, b] of [[-7, 0], [7, 0], [0, -7], [0, 7], [-5, -5], [5, 5]]) if (Math.abs(H0[((y + b) << SH) | (x + a)] - h) > 1.5) { flat = false; break; }
    const wx = x * MPP, wy = y * MPP, d = Math.hypot(wx - SHOP.x, wy - SHOP.y);
    if (flat && d > 140) cand.push({ x: wx, y: wy, h, d });
  }
  const texts = [null, ...(LORE.signs || [])];
  const take = (list, n, gap) => { for (const c of list) { if (signs.length >= n) break; if (signs.every(s => Math.hypot(s.x - c.x, s.y - c.y) > gap)) signs.push(c); } };
  take(cand.filter(c => c.d < 640).sort((a, b) => b.h - a.h), Math.min(texts.length, 5), 200);
  take(cand.slice().sort((a, b) => b.h - a.h), texts.length, 320);
  signs.forEach((s, i) => { s.sp = makeSign(texts[i]); });
}
const TOW = { r: 640, alt: 215, w: -0.062, a: 1.2, x: 0, y: 0, yaw: 0 };
const BANNER = makeBanner(LORE.banner || B.tagline || B.name);
const towAt = s => { const a = TOW.a - s / TOW.r * Math.sign(TOW.w); return [SHOP.x + Math.cos(a) * TOW.r, SHOP.y + Math.sin(a) * TOW.r]; };

function newRun() {
  const rnd = mulberry(runSeed * 7 + 3), pool = META.pickups.map(p => ({ x: p.x * MPP, y: p.y * MPP }));
  for (let i = pool.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
  tokens = [];
  for (let gap = 420; tokens.length < COUNT && gap > 60; gap -= 80)
    for (const p of pool) { if (tokens.length >= COUNT) break; if (tokens.includes(p)) continue; if (tokens.every(q => Math.hypot(q.x - p.x, q.y - p.y) > gap)) tokens.push(p); }
  for (const t of tokens) {
    let m = 0;
    for (let a = -8; a <= 8; a += 4) for (let b = -8; b <= 8; b += 4) m = Math.max(m, hAt(t.x + a * MPP, t.y + b * MPP));
    t.alt = clamp(m + 26, 55, 165); t.got = false; t.ph = rnd() * 6;
  }
  got = 0; runT = 0; state = 'run'; toast = null; blend.length = 0;
  $('#win').classList.remove('on', 'in'); winOn = false; document.body.classList.remove('won');
}
function reset() {
  const a = 2.4;
  P.x = SHOP.x + Math.cos(a) * 520; P.y = SHOP.y + Math.sin(a) * 520; P.alt = 150; P.yaw = a + Math.PI / 2 + 0.3; P.roll = 0; P.pitch = 0; P.spd = 64;
  camYaw = P.yaw; trail.length = 0; smoke.length = 0;
}
{
  const rnd = mulberry(4242);
  for (let i = 0; i < 30; i++) clouds.push({ x: rnd() * WORLD, y: rnd() * WORLD, alt: 235 + rnd() * 110, w: 95 + rnd() * 105, sp: CLOUDS[(rnd() * CLOUDS.length) | 0] });
}
newRun(); reset();

function target() {                         // what the player is heading for right now
  if (state !== 'run') return null;
  if (got >= COUNT) return { x: SHOP.x, y: SHOP.y, alt: SHOP.h + 60, shop: true };
  let best = null, bd = 1e9;
  for (const t of tokens) if (!t.got) { const d = Math.hypot(wrapd(t.x - P.x), wrapd(t.y - P.y)); if (d < bd) { bd = d; best = t; } }
  return best;
}
function orbit(tx, ty, radius, alt) {
  const dx = wrapd(P.x - tx), dy = wrapd(P.y - ty), d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const want = a + Math.PI / 2 + clamp((d - radius) / radius) * 1.35;
  return [clamp(angd(want, P.yaw) * 1.5), clamp((P.alt - alt) / 60)];
}
function roll() { if (!P.trick) { P.trick = 0.0001; P.trickDir = P.roll < 0 ? -1 : 1; } }

function update(dt) {
  time += dt; propA += dt * 31;
  let sx, sy, boost = inp.boost;
  if (state === 'done') { [sx, sy] = orbit(SHOP.x, SHOP.y, 190, SHOP.h + 85); boost = false; }
  else if (auto) { [sx, sy] = orbit(SHOP.x, SHOP.y, 560, 150); boost = false; }
  else {
    sx = inp.kx || inp.mx; sy = inp.ky || inp.my;
    sx = Math.sign(sx) * Math.pow(Math.abs(sx), 1.35); sy = Math.sign(sy) * Math.pow(Math.abs(sy), 1.35);
    runT += dt;
  }
  P.roll += (sx * 1.02 - P.roll) * Math.min(1, dt * 4.2);
  P.pitch += (-sy * 0.4 - P.pitch) * Math.min(1, dt * 3.2);
  P.yaw += Math.sin(P.roll) * 1.22 * dt;
  P.spd += ((boost ? 118 : 64) - P.spd) * Math.min(1, dt * 1.6);
  const fx = Math.cos(P.yaw), fy = Math.sin(P.yaw);
  P.x += fx * P.spd * Math.cos(P.pitch) * dt; P.y += fy * P.spd * Math.cos(P.pitch) * dt;
  P.alt += Math.sin(P.pitch) * P.spd * dt;
  if (P.trick) { P.trick += dt / 0.8; if (P.trick >= 1) P.trick = 0; }

  // gentle help: line up with the next pickup, and never let the plane into a roof
  const tg = target();
  if (tg && !auto) {
    const dx = wrapd(tg.x - P.x), dy = wrapd(tg.y - P.y), d = Math.hypot(dx, dy);
    if (d < 340 && Math.abs(angd(Math.atan2(dy, dx), P.yaw)) < 0.6 && Math.abs(sy) < 0.5) P.alt += clamp(tg.alt - P.alt, -20 * dt, 20 * dt);
  }
  let floor = 12;
  for (let i = 0; i <= 8; i++) {
    const t = i * 0.3, d = P.spd * t;
    const h = Math.max(hAt(P.x + fx * d, P.y + fy * d), hAt(P.x + fx * d - fy * 7, P.y + fy * d + fx * 7), hAt(P.x + fx * d + fy * 7, P.y + fy * d - fx * 7));
    floor = Math.max(floor, h + 11 - 50 * t);
  }
  if (P.alt < floor) { const lift = (floor - P.alt) * Math.min(1, dt * 6); P.alt += lift; if (lift > 1.2 && !auto) shake = Math.min(1, shake + 0.25); P.pitch = Math.max(P.pitch, 0.12); }
  if (P.alt > 430) P.alt += (430 - P.alt) * Math.min(1, dt * 2);
  shake *= Math.pow(0.02, dt);
  P.x = (P.x % WORLD + WORLD) % WORLD; P.y = (P.y % WORLD + WORLD) % WORLD;

  // pickups and delivery: every bean has an origin, five of them make today's blend
  if (state === 'run') {
    for (const t of tokens) if (!t.got && Math.hypot(wrapd(t.x - P.x), wrapd(t.y - P.y)) < 30 && Math.abs(t.alt - P.alt) < 36) {
      t.got = true; got++;
      const origin = ORIGINS.length ? ORIGINS[(got - 1 + runSeed) % ORIGINS.length] : '';
      if (origin) blend.push(origin);
      toast = { t: time, a: `${ITEM} ${got}/${COUNT}`, b: origin };
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; sparks.push({ x: t.x, y: t.y, alt: t.alt, vx: Math.cos(a) * 22 + fx * P.spd * 0.6, vy: Math.sin(a) * 22 + fy * P.spd * 0.6, vz: 10 + (i % 3) * 9, age: 0 }); }
    }
    if (got >= COUNT && Math.hypot(wrapd(SHOP.x - P.x), wrapd(SHOP.y - P.y)) < 62) { state = 'done'; doneT = time; toast = null; showWin(); }
  }
  if (toast && time - toast.t > 3.4) toast = null;

  // wingtip trail, boost smoke, sparks, drifting clouds, the banner plane on its round
  const rcos = Math.cos(P.roll);
  trail.push({ x: P.x, y: P.y, alt: P.alt, rx: -fy * rcos, ry: fx * rcos, rz: -Math.sin(P.roll) });
  if (trail.length > 54) trail.shift();
  smokeT -= dt;
  if (boost && P.spd > 80 && smokeT <= 0) { smokeT = 0.045; smoke.push({ x: P.x - fx * 5, y: P.y - fy * 5, alt: P.alt - 0.5, age: 0 }); }
  for (const s of smoke) s.age += dt;
  while (smoke.length && (smoke[0].age > 4.5 || smoke.length > 110)) smoke.shift();
  for (const s of sparks) { s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.alt += s.vz * dt; s.vz -= 40 * dt; }
  while (sparks.length && sparks[0].age > 0.9) sparks.shift();
  for (const c of clouds) { c.x = (c.x + 5 * dt) % WORLD; c.y = (c.y + 1.4 * dt + WORLD) % WORLD; }
  TOW.a += TOW.w * dt; [TOW.x, TOW.y] = towAt(0); TOW.yaw = TOW.a + Math.sign(TOW.w) * Math.PI / 2;

  // camera
  camYaw += angd(P.yaw, camYaw) * Math.min(1, dt * 3.4);
  const tr = P.trick ? (0.5 - Math.cos(P.trick * Math.PI) / 2) * Math.PI * 2 * P.trickDir : 0;
  P.vroll = P.roll + tr;
  doneK += ((state === 'done' ? 1 : 0) - doneK) * Math.min(1, dt * 2);
  SHX = 0;                                    // the packshot now takes the whole screen
  if (view === 0) {
    cam.yaw = camYaw; cam.fx = Math.cos(camYaw); cam.fy = Math.sin(camYaw);
    cam.x = P.x - cam.fx * 46; cam.y = P.y - cam.fy * 46;
    cam.h = Math.max(P.alt + 11, hAt(cam.x, cam.y) + 5);
    cam.hor = SC - VH * 0.17 + P.pitch * focal * 0.55; cam.roll = P.roll * 0.3;
  } else if (view === 1) {
    cam.yaw = P.yaw; cam.fx = fx; cam.fy = fy; cam.x = P.x + fx * 2; cam.y = P.y + fy * 2; cam.h = P.alt + 1.4;
    cam.hor = SC - VH * 0.1 + P.pitch * focal * 0.9; cam.roll = P.vroll * 0.92;
  } else { cam.x = P.x; cam.y = P.y; cam.roll = 0; cam.fx = 1; cam.fy = 0; }
  cam.rx = -cam.fy; cam.ry = cam.fx;
  if (shake > 0.02) cam.hor += Math.sin(time * 70) * shake * 3;
}

// ------------------------------------------------------------------ one frame of the world
function stampShadows() {
  SHM.fill(0);
  for (const c of clouds) {
    const m = c.w / c.sp.w * INV * 0.5, ox = (c.x + c.alt * 0.25) * INV * 0.5 - c.sp.w * m / 2, oy = (c.y + c.alt * 0.25) * INV * 0.5 - c.sp.h * m / 2;
    const w = Math.ceil(c.sp.w * m), h = Math.ceil(c.sp.h * m);
    for (let v = 0; v < h; v++) {
      const row = ((v / m) | 0) * c.sp.w, yy = (((oy + v) | 0) & (SHN - 1)) << SHB;
      for (let u = 0; u < w; u++) if (c.sp.d[row + ((u / m) | 0)]) SHM[yy | (((ox + u) | 0) & (SHN - 1))] = 1;
    }
  }
}
// the banner follows the plane's own path, so it bends through the turn; each slice is drawn where it hangs
function drawBanner(top) {
  const sp = BANNER, n = 26, seg = sp.w * BAN_M / n, pts = [];
  for (let i = 0; i <= n; i++) {
    const s = ROPE + i * seg, [x, y] = towAt(s);
    pts.push(proj(x, y, TOW.alt - 3 - Math.min(5, s * 0.04) + Math.sin(s * 0.07 - time * 2.2) * 1.5 * Math.min(1, i / 5)) ? [PX, PY, PZ] : null);
  }
  const a = pts[0], b = pts[n];
  if (top) {
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[i + 1]; const c = i < 2 || i >= n - 2 ? BRAND : PAPER; line(p[0], p[1], q[0], q[1], c, 0, false); line(p[0] + 1, p[1] + 1, q[0] + 1, q[1] + 1, c, 0, false); }
  } else {
    const flip = a && b ? a[0] > b[0] : false;       // keep the words readable from either side
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[i + 1]; if (!p || !q) continue;
      const xa = Math.round(p[0]), xb = Math.round(q[0]), dx = xb - xa, steps = Math.abs(dx) || 1;
      if (steps > S) continue;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, x = dx >= 0 ? xa + k : xa - k; if (x < wx0 || x >= wx1) continue;
        const cy = p[1] + (q[1] - p[1]) * t, zz = p[2] + (q[2] - p[2]) * t, hh = sp.h * BAN_M * focal / zz;
        let u = ((i + t) / n * sp.w) | 0; if (u >= sp.w) u = sp.w - 1; if (flip) u = sp.w - 1 - u;
        const y0 = Math.round(cy - hh / 2), y1 = Math.max(y0 + 1, Math.round(cy + hh / 2)), ih = sp.h / (y1 - y0);
        for (let y = Math.max(y0, wy0), ye = Math.min(y1, wy1); y < ye; y++) { const o = y * S + x; if (ZB[o] > zz) FB[o] = sp.d[(((y - y0) * ih) | 0) * sp.w + u]; }
      }
    }
  }
  const [rx, ry] = towAt(3);
  if (a && proj(rx, ry, TOW.alt - 1)) line(PX, PY, a[0], a[1], INK, top ? 0 : Math.min(PZ, a[2]), false);
}
const drawList = [];
function renderWorld() {
  const r = cam.roll, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  const hw = Math.ceil((VW * c + VH * s) / 2 + Math.abs(SHX)) + 2, hh = Math.ceil((VW * s + VH * c) / 2) + 2;
  wx0 = Math.max(0, SC - hw); wx1 = Math.min(S, SC + hw); wy0 = Math.max(0, SC - hh); wy1 = Math.min(S, SC + hh);
  stampShadows();
  if (view === 2) renderTop(); else renderPersp();
  const top = view === 2, tick = (time * 10) | 0, all = got >= COUNT;

  // shop beacon
  if (top) {
    proj(SHOP.x, SHOP.y, SHOP.h);
    const rr = 15 + ((time * 14) % 14);
    for (let a = 0; a < 6.283; a += 0.05) { const x = Math.round(PX + Math.cos(a) * rr), y = Math.round(PY + Math.sin(a) * rr); if (x >= wx0 && x < wx1 && y >= wy0 && y < wy1 && ((x + y) & 1)) FB[y * S + x] = BRAND; }
  } else if (proj(SHOP.x, SHOP.y, SHOP.h)) {
    const yb = PY, z = PZ, x = PX; proj(SHOP.x, SHOP.y, SHOP.h + 300);
    beam(x, PY, yb, Math.max(2, Math.round(4.5 * focal / z)), all && (tick & 4) ? PAPER : BRAND, z - 3, tick, all ? 0.75 : 0.55);
  }

  // clouds, pickups, signs and the banner plane, far to near
  drawList.length = 0;
  for (const c of clouds) if (proj(c.x, c.y, c.alt)) drawList.push({ z: top ? -c.alt : PZ, x: PX, y: PY, c });
  for (const t of tokens) if (!t.got && proj(t.x, t.y, t.alt + Math.sin(time * 2.4 + t.ph) * 2.5)) drawList.push({ z: top ? -t.alt : PZ, x: PX, y: PY, t });
  if (!top) for (const g of signs) if (proj(g.x, g.y, g.h + g.sp.h * SIGN_M / 2)) drawList.push({ z: PZ, x: PX, y: PY, g });
  { const on = proj(TOW.x, TOW.y, TOW.alt); drawList.push({ z: top ? -TOW.alt : Math.max(PZ, 5), x: PX, y: PY, tow: on }); }
  drawList.sort((a, b) => b.z - a.z);
  const planeZ = top ? -P.alt : 46;
  let planeDone = view === 1;
  const topBasis = [[1, 0, 0], [0, -1, 0], [0, 0, -1]];
  const chaseBasis = () => { const e = 0.3, a = cam.yaw; return [[-Math.sin(a), Math.cos(a), 0], [Math.cos(a) * Math.sin(e), Math.sin(a) * Math.sin(e), Math.cos(e)], [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), -Math.sin(e)]]; };
  const drawPlaneNow = () => {
    planeDone = true;
    // trail
    const half = top ? 23 * 0.75 * MPP * TZ : 23 * VOX;
    for (let side = -1; side <= 1; side += 2) {
      let px = 0, py = 0, ok = false;
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i], o = proj(p.x + p.rx * half * side, p.y + p.ry * half * side, p.alt + p.rz * half * side * (top ? 0 : 1));
        if (ok && o) line(px, py, PX, PY, WHITE, top ? 0 : PZ, i < trail.length * 0.45);
        px = PX; py = PY; ok = o;
      }
    }
    if (top) {
      const sc = 0.75 / TZ * (1 + P.alt / 1400), off = P.alt * 0.25 / (MPP * TZ);
      drawPlane(SC + off, SC + off, sc, P.yaw, P.pitch, P.vroll, topBasis, true);
      drawPlane(SC, SC, sc, P.yaw, P.pitch, P.vroll, topBasis, false);
    } else {
      // shadow on the ground under the plane
      const gx = P.x + P.alt * 0.25, gy = P.y + P.alt * 0.25;
      if (proj(gx, gy, hAt(gx, gy))) {
        const rw = Math.max(2, 5.5 * focal / PZ), rh = Math.max(1, rw * 0.32), cx = Math.round(PX), cy = Math.round(PY), z = PZ * 0.93;
        for (let y = Math.max(wy0, Math.floor(cy - rh)); y <= Math.min(wy1 - 1, cy + rh); y++) for (let x = Math.max(wx0, Math.floor(cx - rw)); x <= Math.min(wx1 - 1, cx + rw); x++) {
          const dx = (x - cx) / rw, dy = (y - cy) / rh; if (dx * dx + dy * dy <= 1 && ZB[y * S + x] > z && ZB[y * S + x] < 1e8) FB[y * S + x] = dark(FB[y * S + x]);
        }
      }
      proj(P.x, P.y, P.alt);
      drawPlane(PX, PY, focal / PZ * VOX, P.yaw, P.pitch * 1.3, P.vroll, chaseBasis(), false);
    }
  };
  // smoke sits in the world, so it goes in before the sprites that may cover it
  for (const s of smoke) if (proj(s.x, s.y, s.alt)) {
    if (!top && PZ < 14) continue;
    const r = (1.4 + s.age * 1.2) * (top ? 1 / (MPP * TZ) * 1.6 : focal / PZ);
    puff(PX, PY, Math.min(r, 11), s.age < 2.4 ? CREAM : WHITE, top ? 0 : PZ, s.age > 3);
  }
  for (const d of drawList) {
    if (!planeDone && d.z < planeZ) drawPlaneNow();
    if (d.c) {
      const sc = top ? d.c.w / d.c.sp.w / (MPP * TZ) * (1 + d.c.alt / 1400) : d.c.w / d.c.sp.w * focal / d.z;
      if (sc < 9) blit(d.c.sp, d.x, d.y, sc, top ? 0 : d.z);
    } else if (d.g) {
      const sc = SIGN_M * focal / d.z, lv = sc < 0.36 ? 2 : sc < 0.72 ? 1 : 0;
      if (sc > 0.05 && sc < 1.7) blit(d.g.sp.m[lv], d.x, d.y, sc * (1 << lv), d.z);     // too close to read: let it go
    } else if (d.tow !== undefined) {
      drawBanner(top);
      if (top) {
        const sc = 1.15 / TZ;
        drawPlane(d.x + 14, d.y + 14, sc, TOW.yaw, 0, 0, topBasis, true, RAMP_TOW);
        drawPlane(d.x, d.y, sc, TOW.yaw, 0, 0, topBasis, false, RAMP_TOW);
      } else if (d.tow) {
        const sc = focal / d.z * VOX * 2.1;
        if (sc < 3.4) drawPlane(d.x, d.y, sc, TOW.yaw, 0, -0.3 * Math.sign(TOW.w), chaseBasis(), false, RAMP_TOW, d.z);
      }
    } else {
      const t = d.t;
      if (!top) { const yT = d.y, x = d.x, z = d.z; proj(t.x, t.y, hAt(t.x, t.y)); beam(x, yT, PY, Math.max(1, Math.round(2.2 * focal / z)), BRAND_L, z, tick); }
      const sc = top ? 1 / TZ : Math.max(0.5, 15 * focal / d.z / 15);
      blit(COIN[((time * 6 + t.ph) | 0) & 3], d.x, d.y, sc, top ? 0 : d.z - 2);
    }
  }
  if (!planeDone) drawPlaneNow();
  for (const s of sparks) if (proj(s.x, s.y, s.alt)) puff(PX, PY, top ? 1 : Math.max(1, 1.2 * focal / PZ), s.age < 0.4 ? WHITE : BRAND_L, 0, false);
}

// ------------------------------------------------------------------ the HUD in the brand's hand: paper chips with a wine rule, the striped plate
const PAPER_A = ((PAPER & 0xFFFFFF) | (238 << 24)) >>> 0;
const C_WINE = CSS(BRAND), C_WINED = CSS(WINE_D), C_CREAM = CSS(PAPER), C_INK = CSS(INK), C_PAPER = 'rgba(248,244,236,.96)', C_STRIPE = CSS(STRIPE), C_PARK = 'rgb(52,104,66)';
function toScreen(bx, by) { const a = -cam.roll, dx = bx - SC, dy = by - SC; return [Math.round(dx * Math.cos(a) - dy * Math.sin(a) + (VW >> 1) + SHX), Math.round(dx * Math.sin(a) + dy * Math.cos(a) + (VH >> 1))]; }
function hmeasure(text, f) { let w = 0; for (const [t, fam] of segs(text)) { hx.font = `${f}px ${fam}`; w += hx.measureText(t).width; } return w; }
function hdraw(text, x, yb, f, color) { hx.fillStyle = color; for (const [t, fam] of segs(text)) { hx.font = `${f}px ${fam}`; hx.fillText(t, x, yb); x += hx.measureText(t).width; } }
function hframe(x, y, w, h, fill, line, t = LW * 2) {
  hx.fillStyle = fill; hx.fillRect(x, y, w, h);
  if (line) { hx.fillStyle = line; hx.fillRect(x, y, w, t); hx.fillRect(x, y + h - t, w, t); hx.fillRect(x, y, t, h); hx.fillRect(x + w - t, y, t, h); }
}
// the bean as a little pixel icon on the HUD; p = device pixels per bean pixel
function hbean(x, y, p, on) {
  const sp = COIN[0]; hx.globalAlpha = on ? 1 : 0.22;
  for (let v = 0; v < sp.h; v++) for (let q = 0; q < sp.w; q++) { const c = sp.d[v * sp.w + q]; if (c >>> 24) { hx.fillStyle = CSS(c); hx.fillRect(x + q * p, y + v * p, p, p); } }
  hx.globalAlpha = 1;
}
const caps = t => !/[a-z]/.test(t), track = (t, f) => { hx.letterSpacing = caps(t) ? Math.round(f * 0.08) + 'px' : '0px'; };
function chipDims(text, big) {
  const f = big ? F2 : F1; track(text, f);
  const tw = hmeasure(text, f), px = Math.round(f * 0.55), h = Math.round(f * 1.62);
  hx.letterSpacing = '0px';
  return { f, tw, px, w: Math.ceil(tw) + px * 2, h };
}
const chipW = (t, big) => chipDims(String(t), big).w / D, chipH = big => Math.round((big ? F2 : F1) * 1.62) / D;
function chip(text, gx, gy, ink, align, big, inv) {     // a paper label (inv: a wine one, for events); align: 0 centred on x, 1 starts at x
  text = String(text); const m = chipDims(text, big), e = Math.round(2 * D);
  const x = clamp(Math.round(align ? gx * D : gx * D - m.w / 2), e, Math.max(e, hud.width - m.w - e)), y = Math.round(gy * D);
  if (inv) { hx.fillStyle = C_WINED; hx.fillRect(x, y + LW * 3, m.w, m.h); hframe(x, y, m.w, m.h, C_WINE, C_WINED); }
  else hframe(x, y, m.w, m.h, C_PAPER, C_WINE);
  track(text, m.f); hdraw(text, x + m.px, y + Math.round(m.h / 2 + m.f * 0.36), m.f, inv ? C_CREAM : ink || C_WINE); hx.letterSpacing = '0px';
  return [m.w / D, m.h / D];
}
function wmDims(big) { const f = big ? F2 : F1, tw = hmeasure(MARK, f), pad = Math.round(f * 0.95); return { f, tw, w: (Math.ceil(tw) + pad * 2 + 1) & ~1, h: Math.round(f * 2.1) }; }
const wmSize = big => { const m = wmDims(big); return [m.w / D, (m.h + LW * 3) / D]; };
function wordmark(gx, gy, big) {                       // the name on its plate: cream, a double wine rule, a hard shadow, as on the start page
  const m = wmDims(big), x = Math.round(gx * D), y = Math.round(gy * D), sh = LW * 3;
  hx.fillStyle = C_WINED; hx.fillRect(x, y + sh, m.w, m.h);
  hframe(x, y, m.w, m.h, C_CREAM, C_WINE); hframe(x + LW * 4, y + LW * 4, m.w - LW * 8, m.h - LW * 8, C_CREAM, C_WINE, LW);
  hdraw(MARK, x + Math.round((m.w - m.tw) / 2), y + Math.round(m.h / 2 + m.f * 0.36), m.f, C_WINE);
  return [m.w / D, (m.h + sh) / D];
}

function drawMarkers() {
  const tg = target(), ch = chipH();
  // the shop always carries its name
  const sOn = proj(SHOP.x, SHOP.y, SHOP.h + (view === 2 ? 0 : 120)), ss = toScreen(PX, PY);
  const dShop = Math.round(Math.hypot(wrapd(SHOP.x - P.x), wrapd(SHOP.y - P.y)) / 10) * 10;
  if (sOn && ss[0] > 4 && ss[0] < VW - 4 && ss[1] > 8 && ss[1] < VH - 12) {
    const [w, h] = wmSize(false), sub = state === 'run' && got >= COUNT ? dShop + ' 米' : null;
    const x = clamp(ss[0] - w / 2, 2, VW - w - 2), y = clamp(ss[1] - (view === 2 ? 22 : 0) - h - (sub ? ch + 3 : 3), 2, VH - h - ch - 14);
    wordmark(x, y, false); if (sub) chip(sub, x + w / 2, y + h + 1);
  }
  if (!tg) return;
  const dist = Math.round(Math.hypot(wrapd(tg.x - P.x), wrapd(tg.y - P.y)) / 10) * 10;
  const on = proj(tg.x, tg.y, tg.alt), sc = toScreen(PX, PY);
  const inside = on && sc[0] > 6 && sc[0] < VW - 6 && sc[1] > 8 && sc[1] < VH - 14;
  if (inside) {
    if (!tg.shop) { const x = sc[0], y = sc[1] - 13; for (let i = 0; i < 3; i++) urect(x - 2 + i, y + i, 5 - i * 2, 1, BRAND); chip(dist + ' 米', x, y - 2 - ch); }
    return;
  }
  // off screen: an arrow on the edge that points the way
  let dirx, diry;
  if (view === 2) { const dx = wrapd(tg.x - P.x), dy = wrapd(tg.y - P.y), l = Math.hypot(dx, dy) || 1; dirx = dx / l; diry = dy / l; }
  else { const b = angd(Math.atan2(wrapd(tg.y - P.y), wrapd(tg.x - P.x)), cam.yaw); dirx = b > 0 ? 1 : -1; diry = Math.abs(b) > 2.2 ? 0.6 : -0.15; const l = Math.hypot(dirx, diry); dirx /= l; diry /= l; }
  const floorY = view === 1 && CK ? CK.y0 - 8 : VH, cyA = floorY >> 1;        // in the cockpit the arrow stays above the panel
  const mxr = (VW >> 1) - 12, myr = cyA - 20, k = Math.min(mxr / (Math.abs(dirx) + 1e-6), myr / (Math.abs(diry) + 1e-6));
  const ax = Math.round((VW >> 1) + dirx * k), ay = Math.round(cyA + diry * k);
  for (let pass = 0; pass < 2; pass++) for (let v = -9; v <= 9; v++) for (let u = -9; u <= 9; u++) {
    const al = -(u * dirx + v * diry), ac = Math.abs(-u * diry + v * dirx);
    if (pass ? (al >= 0 && al <= 6 && ac <= al * 0.62) : (al >= -1.2 && al <= 7.2 && ac <= al * 0.62 + 1.3)) upx(ax + u, ay + v, pass ? BRAND : PAPER);
  }
  const label = dist + ' 米', lw = chipW(label);
  chip(label, clamp(Math.round(ax - dirx * (lw / 2 + 12)), 2 + lw / 2, VW - 2 - lw / 2), clamp(Math.round(ay - diry * 16 - ch / 2), 2, floorY - ch - 8));
}
function drawLabels() {
  for (const l of META.labels) {
    proj(l.x * MPP, l.y * MPP, 0);
    const [x, y] = toScreen(PX, PY), w = chipW(l.t);
    if (x - w / 2 < 2 || x + w / 2 > VW - 2 || y < 26 || y > VH - 18) continue;
    chip(l.t, x, y, l.k ? C_PARK : C_INK);
  }
}
function drawToast(y) {
  if (!toast) return;
  const one = toast.b ? `${toast.a} · ${toast.b}` : toast.a;
  if (chipW(one, true) <= VW - 12) chip(one, VW / 2, y, 0, 0, true, true);
  else { const [, h] = chip(toast.a, VW / 2, y, 0, 0, true, true); if (toast.b) chip(toast.b, VW / 2, y + h + 1, 0, 0, true, true); }
}
function drawHud() {
  const narrow = VW < 200, M = Math.max(6, Math.round(Math.min(VW, VH) * 0.05)), fit = list => list.find(t => chipW(t) <= VW - M * 2) || list[list.length - 1];
  const [, ph] = wordmark(M, M, true);
  const line2 = state === 'done' ? '已送达' : got >= COUNT ? fit(['现在飞往' + SHORT, '前往' + SHORT])
    : got ? `${ITEMS} ${got}/${COUNT}` : fit([`收集 ${COUNT} 颗${ITEMS}，飞往${SHORT}`, `${COUNT} 颗${ITEMS}，再飞往${SHORT}`, `收集 ${COUNT} 颗${ITEMS}`]);
  const [, ch] = chip(line2, M, M + ph + 3, got >= COUNT ? C_WINE : C_INK, 1);
  // the bean count: a chip with one bean per pickup, as tall as the wordmark plate
  const wm = wmDims(true), bp = Math.max(1, Math.floor(wm.h * 0.62 / 17)), gap = bp * 4, pad = Math.round(wm.h * 0.3);
  const bwid = COUNT * 13 * bp + (COUNT - 1) * gap + pad * 2, bx = narrow ? Math.round(M * D) : Math.round((VW - M) * D) - bwid;
  const by = narrow ? Math.round((M + ph + ch + 6) * D) : Math.round(M * D);
  hx.fillStyle = C_WINED; hx.fillRect(bx, by + LW * 3, bwid, wm.h);
  hframe(bx, by, bwid, wm.h, C_CREAM, C_WINE);
  for (let i = 0; i < COUNT; i++) hbean(bx + pad + i * (13 * bp + gap), by + Math.round((wm.h - 17 * bp) / 2), bp, i < got);
  drawToast(narrow ? (by + wm.h) / D + 6 : M + ph + ch + 10);
}

// the cockpit: a dark panel, brass trim, paper-faced instruments; drawn once, then only the faces change
let CK = null;
const BRASS = rgba(198, 170, 122), BRASS_D = rgba(120, 98, 74), PANEL = rgba(36, 31, 42), PANEL_L = rgba(58, 50, 64), PANEL_D = rgba(20, 17, 26), FACE = rgba(240, 233, 216);
function buildCockpit() {
  UI.fill(0);
  const mW = Math.floor((VW - 28) / 3) - 6, sill = isTouch ? Math.ceil(96 / (innerHeight / VH)) : 0;   // room for the touch buttons
  const ph = Math.round(clamp(mW + 22, 34, VH * 0.34)) + sill, y0 = VH - ph;
  const rx = VW * 0.62, ry = Math.min(VH * 0.72, y0 * 1.08), cy = Math.round(ry + VH * 0.03);
  for (let x = 0; x < VW; x++) {            // canopy bow
    const u = (x - VW / 2) / rx; if (Math.abs(u) >= 1) continue;
    const ya = Math.round(cy - ry * Math.sqrt(1 - u * u)), accent = Math.abs(u) > 0.3 && Math.abs(u) < 0.46;
    for (let t = 0; t < 6; t++) upx(x, ya + t, t === 0 ? BRASS : t === 5 ? PANEL_D : accent && t > 1 && t < 4 ? (((x >> 2) & 1) ? STRIPE : PAPER) : PANEL_L);
  }
  for (let x = 0; x < VW; x++) {            // panel with a low coaming
    const top = y0 - Math.round(5 * Math.cos((x - VW / 2) / VW * Math.PI));
    for (let y = top; y < VH; y++) upx(x, y, y === top ? BRASS : y < top + 3 ? PANEL_L : PANEL);
  }
  const m = Math.max(24, Math.min(ph - sill - 16, mW)) | 1, gap = Math.max(6, Math.min(26, Math.floor((VW - 3 * m) / 4)));
  const cyI = y0 + Math.round((ph - sill - m) / 2) + 1, xa = (VW >> 1), xl = xa - m - gap, xr = xa + m + gap, half = m >> 1;
  for (const x of [xl, xr]) { urect(x - half - 2, cyI - 2, m + 4, m + 4, BRASS); urect(x - half - 1, cyI - 1, m + 3, m + 3, BRASS_D); urect(x - half, cyI, m, m, FACE); }
  udisc(xa, cyI + half, half + 2, BRASS); udisc(xa + 1, cyI + half + 1, half + 1, BRASS_D);
  for (const [x, y] of [[4, y0 + 5], [VW - 5, y0 + 5], [4, VH - 5], [VW - 5, VH - 5]]) { upx(x, y, BRASS); upx(x + 1, y, BRASS_D); }
  CK = { m, half, cyI, xa, xl, xr, y0 };
  rootStyle.setProperty('--ckh', Math.round((VH - y0 + 8) * (innerHeight || 600) / VH + 8) + 'px');
  UIS = UI.slice();
}
function drawCockpit() {
  if (!UIS) buildCockpit();
  UI.set(UIS);
  const { m, half, cyI, xa, xl, xr } = CK;
  // artificial horizon
  const sr = Math.sin(-P.vroll), crr = Math.cos(-P.vroll), pz = P.pitch * half * 1.6, r2 = half * half + half * 0.5;
  const skyC = rgba(170, 200, 224), gndC = rgba(172, 118, 92);
  for (let v = -half; v <= half; v++) for (let u = -half; u <= half; u++) {
    if (u * u + v * v > r2) continue;
    const d = u * sr + v * crr - pz;
    upx(xa + u, cyI + half + v, Math.abs(d) < 0.6 ? PAPER : d < 0 ? skyC : gndC);
  }
  urect(xa - 7, cyI + half, 5, 1, INK); urect(xa + 3, cyI + half, 5, 1, INK); upx(xa, cyI + half, BRAND); upx(xa, cyI + half - 1, BRAND);
  // map scope, heading up: a paper chart
  const sc = 11, x0 = xl - half, fx = Math.cos(P.yaw), fy = Math.sin(P.yaw);
  const G = [rgba(150, 186, 214), FACE, rgba(160, 196, 146), rgba(204, 184, 160), rgba(132, 176, 126), rgba(226, 220, 206)];
  const n2 = N >> 2, K2 = Kl[2], H2 = Hl[2], tall = rgba(158, 124, 110);
  for (let v = 1; v < m - 1; v++) for (let u = 1; u < m - 1; u++) {
    const a = (u - half) * sc, b = (half - v) * sc;
    const wx = P.x + (-fy) * a + fx * b, wy = P.y + fx * a + fy * b;
    const idx = ((((wy * INV + BIAS) | 0) & MASK) >> 2) * n2 + ((((wx * INV + BIAS) | 0) & MASK) >> 2);
    const k = K2[idx] & 7;
    upx(x0 + u, cyI + v, k === BUILDING && H2[idx] > 60 ? tall : G[k]);
  }
  const dot = (wx, wy, c, big) => {
    const dx = wrapd(wx - P.x), dy = wrapd(wy - P.y), a = (dx * (-fy) + dy * fx) / sc, b = (dx * fx + dy * fy) / sc;
    const u = clamp(Math.round(half + a), 2, m - 3), v = clamp(Math.round(half - b), 2, m - 3);
    urect(x0 + u - (big ? 1 : 0), cyI + v - (big ? 1 : 0), big ? 3 : 2, big ? 3 : 2, c);
  };
  for (const t of tokens) if (!t.got) dot(t.x, t.y, BRAND, false);
  if ((time * 3 | 0) & 1 || got < COUNT) { dot(SHOP.x, SHOP.y, BRAND, true); }
  upx(x0 + half, cyI + half - 1, INK); urect(x0 + half - 1, cyI + half, 3, 1, INK);
  // run read-out
  const tg = target(), xr0 = xr - half + 3;
  const dist = tg ? Math.round(Math.hypot(wrapd(tg.x - P.x), wrapd(tg.y - P.y)) / 10) * 10 : 0;
  const f = F1, fx0 = Math.round(xr0 * D), fw = (m - 6) * D;
  hx.letterSpacing = Math.round(f * 0.08) + 'px';
  const t1 = tg && tg.shop ? ['前往' + SHORT, '去店里', '店'].find(s => hmeasure(s, f) <= fw) || '店' : tg ? '目标' : '送达';
  hdraw(t1, fx0, Math.round((cyI + 3) * D + f * 0.8), f, C_WINE);
  if (tg) hdraw(dist + ' 米', fx0, Math.round((cyI + 3) * D + f * 2.1), f, C_INK);
  if (m > 34) hdraw('高度 ' + Math.round(P.alt), fx0, Math.round((cyI + m - 3) * D), f, C_WINE);
  hx.letterSpacing = '0px';
  const sp = Math.min(7, Math.floor((m - 7) / COUNT)), dr = sp >= 6 ? 2 : 1, sy = Math.round(cyI + 3 + f * 2.5 / D + dr + 1);
  for (let i = 0; i < COUNT; i++) { const x = xr0 + dr + i * sp; udisc(x, sy, dr, BRAND); if (i >= got && dr > 1) udisc(x, sy, 1, FACE); else if (i >= got) upx(x, sy, FACE); }
  drawToast(Math.max(4, Math.round(VH * 0.05)));
}

function renderUI() {
  hx.setTransform(1, 0, 0, 1, 0, 0); hx.clearRect(0, 0, hud.width, hud.height); hx.textBaseline = 'alphabetic';
  if (state === 'done') { UI.fill(0); return; }          // the packshot is on its way: a clean frame of the world
  if (view === 1) drawCockpit(); else UI.fill(0);
  if (view === 2) drawLabels();
  drawMarkers();
  if (view !== 1) drawHud();
}

function frame() {
  renderWorld();
  bctx.putImageData(fimg, 0, 0, wx0, wy0, wx1 - wx0, wy1 - wy0);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.translate((VW >> 1) + Math.round(SHX), VH >> 1); ctx.rotate(-cam.roll); ctx.drawImage(bcv, -SC, -SC); ctx.setTransform(1, 0, 0, 1, 0, 0);
  renderUI();
  uctx.putImageData(uimg, 0, 0); ctx.drawImage(ucv, 0, 0);
}

// ------------------------------------------------------------------ the reward: a packshot. the cup is the hero, under sunburst rays and our own awning
const win = $('#win'), wArt = $('#wArt'), wctx = wArt.getContext('2d');
let WSC = 3, WW = 0, WH = 0, wimg = null, WT = null, winT = 0;
const WL = { ok: false };
const easeBack = t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function layoutWin() {
  const vw = innerWidth || 800, vh = innerHeight || 600, narrow = vw < 700;
  WSC = Math.max(2, Math.round(Math.max(vw, vh) / (vw < vh ? 330 : 440)));
  WW = Math.ceil(vw / WSC); WH = Math.ceil(vh / WSC);
  wArt.width = WW; wArt.height = WH; wimg = new ImageData(WW, WH);
  WT = { fb: new Uint32Array(wimg.data.buffer), s: WW, x0: 0, x1: WW, y0: 0, y1: WH, zb: null };
  WL.awn = Math.round(clamp(vh * 0.06, 30, 56) / WSC);
  WL.sw = Math.max(6, Math.round(clamp(vw * 0.065, 36, 90) / WSC / 2) * 2);
  const st = win.style;
  st.setProperty('--u', WSC + 'px'); st.setProperty('--awb', WL.awn * WSC + 'px'); st.setProperty('--awn', (WL.awn + WL.sw * 0.4 + 2) * WSC + 'px');
  st.setProperty('--wh', ((narrow || vh < 760 ? 1.5 : 2) * GP).toFixed(3) + 'px');
  st.setProperty('--wc', ((narrow ? 1 : 1.5) * GP).toFixed(3) + 'px');
  const head = rich(CFG.reward.headline); $('#wHead').innerHTML = vw >= 900 ? head.replace(/<br>/g, ' ') : head;
  const slope = narrow ? 30 : 46;
  WL.slope = slope / WSC; WL.narrow = narrow; WL.ok = false;
  paintBadge($('#wBadge'), WSC, slope);
}
// a ribbon hangs behind the cup: a flat band that carries the words, its ends folded back and fluttering
function drawRibbon(fb, W, Hh, R, t) {
  const th = Math.max(8, Math.round(R.th)), half = th >> 1, yc = Math.round(R.y), drop = Math.round(th * 0.42), L = Math.round(th * (R.short ? 1.2 : 2.3)), fold = Math.round(th * 0.55), nl = Math.round(th * 0.6);
  const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < Hh) fb[y * W + x] = c; };
  for (const side of [-1, 1]) {
    const end = Math.round(side < 0 ? R.xa : R.xb);
    for (let i = -fold; i <= L; i++) {
      const x = end + side * i, u = Math.max(0, i) / L;
      const wave = Math.sin(u * 4.4 - t * 3.3 + (side > 0 ? 1.7 : 0)) * Math.pow(u, 1.3) * th * 0.3;
      const ya = yc + drop + wave, slope = Math.cos(u * 4.4 - t * 3.3 + (side > 0 ? 1.7 : 0)) * side;
      const notch = i > L - nl ? (i - (L - nl)) / nl * half : -1;
      for (let y = Math.round(ya - half); y < Math.round(ya + half); y++) {
        const d = Math.abs(y + 0.5 - ya); if (d < notch) continue;
        const edge = y === Math.round(ya - half), low = y === Math.round(ya + half) - 1;
        put(x, y, i < 2 ? WINE_D : low ? WINE_D : edge ? BRAND : slope > 0.35 ? mix(BRAND_D, WINE_D, 0.5) : BRAND_D);
      }
    }
  }
  for (let x = Math.round(R.xa); x <= Math.round(R.xb); x++) for (let y = yc - half; y < yc - half + th; y++)
    put(x, y, y === yc - half ? mix(BRAND, WHITE, 0.22) : y === yc - half + th - 1 ? WINE_D : BRAND);
}
function drawWin(dt) {
  winT += dt;
  const fb = WT.fb, W = WW, Hh = WH, k3 = HK, k = 1 / WSC, cE = Math.cos(HERO_E), sE = Math.sin(HERO_E);
  if (winT < 1.6) WL.ok = false;                  // follow the badge while it slides into place
  if (!HERO) HERO = Vox.makeCup(k3, gtext(CUP_LABEL));
  const wmax = (WL.narrow ? 0.36 : 0.3) * W / (2 * 9.4 * k3);  // leave room for the ribbon's words on both sides
  const cupScale = h => clamp(Math.min(h * 0.9 / (26 * k3 * cE + 9.4 * k3 * sE + 8), wmax), 0.4, 2.6);
  const centreOf = (base, s) => base - (13 * k3 * cE + 5.6 * k3 * sE) * s;
  if (!WL.ok) {
    const r = $('#wCup').getBoundingClientRect(), bb = $('#wBadge').getBoundingClientRect();
    WL.ok = r.width > 0; WL.cx = (r.left + r.width / 2) * k; WL.top = r.top * k;
    WL.bot = bb.top * k + WL.slope * 0.85 + 3;                 // the foot of the cup stands behind the badge
    WL.h = WL.bot - WL.top;
    const s = cupScale(WL.h), ry = centreOf(WL.bot, s) - 5 * k3 * cE * s;
    win.style.setProperty('--cupw', Math.round(2 * 9.4 * k3 * s * WSC) + 'px');
    win.style.setProperty('--ry', Math.round((ry - r.top * k) * WSC) + 'px');
    // the ribbon is symmetric about the cup: both halves as long as the longer one
    const a = $('#rL').getBoundingClientRect(), b = $('#rR').getBoundingClientRect(), pad = (WL.narrow ? 9 : 14) * k;
    const half = Math.max(WL.cx - a.left * k, b.right * k - WL.cx) + pad;
    WL.rib = { y: ry, th: Math.max(a.height, b.height) * k + 20 * k, xa: WL.cx - half, xb: WL.cx + half, short: WL.narrow };
  }
  // the cup: sized to its slot, it drops in and settles
  const sc = cupScale(WL.h);
  const t0 = clamp(winT / 0.85, 0, 1), drop = (1 - easeBack(t0)) * -(WL.bot * 0.9);
  const cx = Math.round(WL.cx);
  // sunburst rays from the cup, turning slowly, kept soft so the cup and the words lead
  const N = 28, rot = winT * 0.05, rcy = centreOf(WL.bot, sc), RAY = mix(STRIPE, PAPER, 0.3);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const a = Math.atan2(y - rcy, x - cx) / (Math.PI * 2) + 1 + rot;
    fb[y * W + x] = (Math.floor(a * N) & 1) ? RAY : PAPER;
  }
  // our awning across the top, scalloped, with its shadow
  const sw = WL.sw, ah = WL.awn, rr = sw / 2;
  for (let x = 0; x < W; x++) {
    const i = Math.floor(x / sw), dx = (x - i * sw - rr + 0.5) / rr, end = ah + Math.round(Math.sqrt(Math.max(0, 1 - dx * dx)) * rr * 0.8);
    for (let y = 0; y < end && y < Hh; y++) fb[y * W + x] = y === ah - 3 ? BRAND_D : (i & 1) ? PAPER : BRAND;
    for (let y = end; y < end + 2 && y < Hh; y++) fb[y * W + x] = dark(fb[y * W + x]);
  }
  if (WL.rib) drawRibbon(fb, W, Hh, WL.rib, winT);
  drawHeroCup(WT, cx, WL.bot - 5 * sc + drop, sc * k3, winT, Math.sin(winT * 0.55) * 0.42, ah + rr * 0.8 + 4);
  wctx.putImageData(wimg, 0, 0);
}
function winLoop() { if (!winOn) return; drawWin(1 / 60); requestAnimationFrame(winLoop); }
function showWin() {
  const mm = String(today.getMonth() + 1).padStart(2, '0'), dd = String(today.getDate()).padStart(2, '0');
  const r = mulberry(dayKey * 13 + 5), L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', s = Math.round(runT);
  const time = `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`, names = blend.length ? blend.map(o => o.split(',')[0]).join(' · ') : CFG.place.label;
  $('#wHead').innerHTML = rich(CFG.reward.headline);
  $('#wLine').textContent = CFG.reward.line;
  // one code per day for everyone; ?src=w on a QR adds the channel, so the counter can tally where guests came from
  const src = (qs.get('src') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2);
  $('#wCode').textContent = `${CFG.reward.codePrefix}-${mm}${dd}-${L[(r() * 24) | 0]}${L[(r() * 24) | 0]}${src ? '-' + src : ''}`;
  $('#wItemsL').textContent = CFG.run.items;
  $('#wItems').textContent = `${COUNT}/${COUNT}`;
  $('#wTime').textContent = time;
  $('#wBlend').textContent = names;
  $('#wActs').innerHTML = CFG.reward.actions.map((a, i) => `<a class="btn${i ? ' alt' : ''}" href="${esc(a.href)}" target="_blank" rel="noopener">${esc(a.label)}</a>`).join('');
  document.body.classList.add('won');
  setTimeout(() => {
    if (state !== 'done') return;
    win.classList.add('on'); layoutWin(); winT = 0; winOn = true; requestAnimationFrame(winLoop);
    requestAnimationFrame(() => requestAnimationFrame(() => win.classList.add('in')));
  }, 900);
}
$('#wAgain').onclick = () => { winOn = false; runSeed++; newRun(); auto = false; };
addEventListener('resize', () => { if (winOn) layoutWin(); });

// ------------------------------------------------------------------ input
const VIEWS = ['尾随', '驾驶舱', '地图'];
const setView = v => { view = ((v % 3) + 3) % 3; $('#vName').textContent = VIEWS[view]; document.body.dataset.view = view; };
const engage = () => { if (auto && state === 'run') auto = false; };
const nextView = () => setView(view + 1);
let downAt = 0, holdT = 0, stick = null, lastTap = 0, last = performance.now();
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { const r = Math.min(innerWidth, innerHeight) * 0.42; inp.mx = clamp((e.clientX - innerWidth / 2) / r); inp.my = clamp((e.clientY - innerHeight / 2) / r); if (Math.abs(inp.mx) + Math.abs(inp.my) > 0.08) engage(); }
  else if (stick && stick.id === e.pointerId) { inp.mx = clamp((e.clientX - stick.x) / 70); inp.my = clamp((e.clientY - stick.y) / 70); }
});
cv.addEventListener('pointerdown', e => {
  engage();
  if (e.pointerType === 'mouse') { downAt = performance.now(); holdT = setTimeout(() => { inp.boost = true; }, 190); }
  else if (!stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const now = performance.now(); if (now - lastTap < 300) roll(); lastTap = now; }
  else inp.boost = true;
  cv.setPointerCapture(e.pointerId);
});
const up = e => {
  if (e.pointerType === 'mouse') { clearTimeout(holdT); if (performance.now() - downAt < 190) roll(); inp.boost = false; }
  else if (stick && stick.id === e.pointerId) { stick = null; inp.mx = inp.my = 0; }
  else inp.boost = false;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
const keys = new Set();
const keySteer = () => {
  inp.kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  inp.ky = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
  inp.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
};
const help = on => {
  paused = on; $('#help').classList.toggle('on', on); last = performance.now();
  if (on) { const u = Math.max(2, Math.round((innerWidth || 800) / VW)); $('#help').style.setProperty('--u', u + 'px'); paintBadge($('#hBadge'), u, innerWidth < 700 ? 30 : 42); }
};
addEventListener('keydown', e => {
  if (e.repeat) return;
  if (!playing) { if (e.code === 'Enter' || e.code === '空格键') { startGame(); e.preventDefault(); } return; }
  if (e.code === 'Escape') { help(!paused); return; }
  if (paused) { if (e.code === 'Enter' || e.code === '空格键') { help(false); e.preventDefault(); } return; }
  if (e.code === '空格键') { nextView(); e.preventDefault(); return; }
  if (e.code === 'KeyR') roll();
  keys.add(e.code); keySteer(); if (inp.kx || inp.ky) engage();
});
addEventListener('keyup', e => { keys.delete(e.code); keySteer(); });
$('#bView').onclick = nextView;
$('#bHelp').onclick = () => help(true);
$('#hClose').onclick = () => help(false);
const bb = $('#bBoost');
bb.addEventListener('pointerdown', e => { inp.boost = true; bb.classList.add('on'); engage(); bb.setPointerCapture(e.pointerId); });
for (const ev of ['pointerup', 'pointercancel']) bb.addEventListener(ev, () => { inp.boost = false; bb.classList.remove('on'); });

// ------------------------------------------------------------------ go
function startGame(attract) {
  if (!ready || playing) return;
  playing = true; auto = !!attract; document.body.classList.add('playing');
  inp.mx = inp.my = 0; newRun(); reset(); last = performance.now();
  update(0); frame();                         // the world is already there when the stripes lift
  land.classList.add('go');
  setTimeout(() => { landOn = false; land.classList.add('gone'); }, attract ? 0 : 1500);
}
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (playing && !paused) { update(dt); frame(); }
  requestAnimationFrame(loop);
}
if (qs.get('view')) setView(+qs.get('view') | 0);
ready = true; playBtn.disabled = false; playBtn.innerHTML = PLAY_ICON + '开始飞行';
playBtn.onclick = () => startGame();
if (qs.has('attract')) startGame(true);        // for a screen in the shop: no start page, the plane circles until someone touches it
requestAnimationFrame(loop);
window.fly = { P, cam, inp, get tokens() { return tokens; }, signs, TOW, SHOP, META, get view() { return view; }, set view(v) { setView(v); }, get state() { return state; }, get got() { return got; },
  set auto(v) { auto = v; }, start: startGame, resize, help, gtext,
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); frame(); },
  landStep(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) drawLand(dt); actx.putImageData(aimg, 0, 0); actx2.putImageData(aimg2, 0, 0); },
  winStep(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) drawWin(dt); } };
})().catch(e => { console.error(e); const b = document.querySelector('#play'); if (b) b.textContent = '街区加载失败，请刷新重试'; });
