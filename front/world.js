/* world.js: the living world. One canvas, no DOM of its own.
   const world = createWorld(canvas, { place: "harbor", hour: 2, still: reducedMotion })
   world.add({ key, x, y, z, flip })   put a piece in: x across, y up from the horizon, z nearness 0..1 (one unit is about a window height)
   world.turn(hour)                    0 dawn, 1 day, 2 dusk, 3 night, 4 dawn again; anything between is between
   world.go(place)                     travel along the coast to another city
   world.hit(px, py)                   the piece under a point
   world.photo(w, h)                   a PNG blob of what is there, at any size
   Drawn with WebGL2: one full-screen shader (sky, city plate, sun, clouds, water), then a few quads for each piece.
   Without WebGL2 the same scene is drawn with Canvas 2D: no ripples, the same pictures.                        */

import { specFor, pictureFor, loadImage, sizeOf, SKY_PICTURE } from "./catalog.js";

/* ---------- inputs ---------- */
export const PLACES = [
  { id: "arctic", name: "Arctic", hours: ["dawn", "day", "dusk", "night"], skyline: 0.2 },
  { id: "harbor", name: "Harbour", hours: ["dawn", "day", "dusk", "night"], skyline: 0.22 },
  { id: "desert", name: "Desert", hours: ["dawn", "day", "dusk", "night"], skyline: 0.24 },
  { id: "marina", name: "Marina", hours: ["night"], skyline: 0.46 },
  { id: "neon", name: "Neon", hours: ["night"], skyline: 0.26 },
];
const HOURS = ["dawn", "day", "dusk", "night"];
const plateSrc = (place, h) => { const p = PLACES.find((q) => q.id === place), hour = p.hours.includes(HOURS[h]) ? HOURS[h] : p.hours[0]; return place === "marina" ? "pic/pic-art-marina-plates-marina-night.webp" : `pic/pic-art-plates-${place}-${hour}.webp`; };
const MOON = "pic/painted-b08-moon-gibbous.webp";
const HORIZON = 0.7465;          // where the water starts in every plate, from the top
const LEAP = 2.3;                // how far it is from one city to the next, in world units

// the light at dawn, day, dusk, night
const LIGHT = {
  amb:   [[0.8, 0.74, 0.92], [1.06, 1.04, 1.0], [0.84, 0.63, 0.7], [0.38, 0.43, 0.56]],
  rim:   [[1.0, 0.62, 0.45], [0.5, 0.47, 0.4], [1.25, 0.56, 0.28], [0.22, 0.3, 0.46]],
  sun:   [[1.0, 0.7, 0.46], [1.0, 0.95, 0.84], [1.0, 0.52, 0.24], [0.62, 0.74, 1.0]],
  cloud: [[1.0, 0.72, 0.74], [1.0, 1.0, 1.0], [0.98, 0.5, 0.46], [0.2, 0.25, 0.42]],
  veil:  [[0.55], [0.8], [0.6], [0.32]],
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

/* ---------- where things are ---------- */

const waterline = (kind, z) => (kind === "tower" ? -(0.004 + z * 0.09) : -(0.012 + z * z * 0.27));
const grow = (kind, z) => (kind === "tower" ? 0.5 + z * 0.7 : kind === "ship" ? (0.032 + z * z * 0.27) / 0.2 : 0.25 + z * 1.1);
const near = (kind, z) => (kind === "ship" ? z * z : kind === "space" ? z * 0.3 : kind === "tower" ? 0.1 + z * 0.3 : 0.12 + z * 0.8);
export const depthFromY = (kind, y) => (kind === "tower" ? clamp((-y - 0.004) / 0.09, 0, 1) : clamp(Math.sqrt(Math.max(0, (-y - 0.012) / 0.27)), 0.05, 1));

const FLOATS = (k) => k === "ship" || k === "tower";
const SPEED = { ship: 0.011, air: 0.034, cloud: 0.0045, space: 0.0012, isle: 0, tower: 0 };

export function createWorld(canvas, opts = {}) {
  const S = {
    place: opts.place || "harbor", next: null, trip: 0, tripDir: 1, hour: opts.hour ?? 2, pieces: [], t: 40, still: !!opts.still,
    pan: 0, look: [0, 0], lookTo: [0, 0], horizon: 0.69, horizonTo: 0.69, open: 0.69, floor: 0.1, floorTo: 0.1, title: 1, titleTo: 1,
    scroll: 0, chosen: null, hover: null, w: 1, h: 1, dpr: 1, quality: 1, seq: 1,
  };
  const draw = (!opts.flat && glPainter(canvas)) || flatPainter(canvas);
  const tex = new Map();       // plates and pieces by address
  const wake = () => { dirty = true; };
  let dirty = true, running = false, visible = true, last = 0, slow = 0;

  function picture(id, get, extra = {}) {
    if (tex.has(id)) return tex.get(id).ready ? tex.get(id) : null;
    const slot = { ready: false, ...extra };
    tex.set(id, slot);
    get().then((p) => {
      [slot.w, slot.h] = sizeOf(p);
      slot.src = p; slot.gl = draw.upload(p, extra.plate); slot.born = performance.now(); slot.ready = true;
      const c = document.createElement("canvas"), m = extra.plate ? [16, 10] : [64, Math.max(8, Math.round((64 * slot.h) / slot.w))];
      [c.width, c.height] = m; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(p, 0, 0, ...m);
      const d = g.getImageData(0, 0, ...m).data;
      if (extra.plate) { const s = [0, 0, 0]; for (let x = 0; x < 16; x++) for (let k = 0; k < 3; k++) s[k] += d[(6 * 16 + x) * 4 + k] / 16 / 255; slot.haze = s; }
      else slot.mask = { d, w: m[0], h: m[1] };
      opts.onload?.(id); wake();
    }).catch(() => { slot.failed = true; });
    return null;
  }
  const plate = (place, h) => picture(plateSrc(place, h), () => loadImage(plateSrc(place, h)), { plate: true });
  const art = (p) => picture(p.key, () => pictureFor(p.spec));
  const anyPlate = () => [...tex.values()].find((s) => s.plate && s.ready) || null;

  /* what the light is now */
  function light() {
    const T = ((S.hour % 4) + 4) % 4, i = Math.floor(T), j = (i + 1) % 4, f = ease((T - i - 0.1) / 0.8);
    const out = { T, i, j, f };
    for (const k in LIGHT) out[k] = mixv(LIGHT[k][i], LIGHT[k][j], f);
    out.night = i === 2 ? f : i === 3 ? 1 - f : 0;
    const wide = Math.min(0.66, halfView() * 0.84);
    const D = T > 3.3 ? T - 4 : T, a = (D + 0.3) / 2.6, b = (T - 2.38) / 1.24;
    out.isMoon = !(a > 0 && a < 1);
    const u = out.isMoon ? clamp(b, 0, 1) : a;
    const tall = S.h > S.w, up = Math.sin(Math.PI * u);           // on a phone it passes to the right of the words, not behind them
    out.x = lerp(-wide, wide, u) + (tall ? 0.085 * up : 0) + S.pan * 0.9;
    out.y = (Math.pow(up, 1.25) * (tall ? 0.44 : 0.5) - 0.02) * squash();
    out.power = out.isMoon ? ease(b * 6) * ease((1 - b) * 6) : ease(a * 14) * ease((1 - a) * 14);
    return out;
  }

  const scale = (w = S.w, h = S.h) => Math.max((w / 1.6) * 1.06, h * 0.92);
  const halfView = () => S.w / scale() / 2;
  const squash = () => S.horizon / S.open;       // when the horizon is raised for the shelf, the sky is lower: everything in it comes down too

  /* world to screen, in css px */
  function place(p, v = view()) {
    const k = p.spec.kind, g = grow(k, p.z), pic = tex.get(p.key), ar = pic?.ready ? pic.w / pic.h : 1.6;
    let w = p.spec.size * g, h = w / ar;
    if (k === "tower") { h = p.spec.size * g; w = h * ar; }
    const n = near(k, p.z), t = S.still ? 0 : S.t, s = p.seed;
    let x = p.x, y = p.y, r = 0;
    if (k === "isle") { x += Math.sin(t * 0.17 + s) * 0.01; y += Math.sin(t * 0.52 + s * 2) * 0.009 * (0.5 + p.z); r = Math.sin(t * 0.31 + s) * 0.006; }
    if (k === "ship") { y = waterline(k, p.z); r = Math.sin(t * 0.9 + s) * 0.011; y += Math.sin(t * 1.15 + s) * 0.003 * g; }
    if (k === "tower") y = waterline(k, p.z);
    if (k === "air") { y += Math.sin(t * 0.7 + s) * 0.006; r = Math.sin(t * 0.45 + s) * 0.02; }
    if (k === "space") { y += Math.sin(t * 0.2 + s) * 0.008; r = p.key.includes("sat-") ? Math.sin(t * 0.09 + s) * 0.22 : Math.sin(t * 0.12 + s) * 0.03; }
    if (p.drop) { const e = 1 - ease(p.drop); w *= 0.7 + 0.3 * e; h *= 0.7 + 0.3 * e; y += (1 - e) * 0.05; }
    if (!FLOATS(k)) y *= squash();
    const px = v.cx + (x - S.pan * (1 + n * 0.5) - S.look[0] * 0.05 * n - v.rush * n) * v.s;
    const py = v.hy - (y + (S.look[1] * 0.03 + v.lift) * n * (y > 0 ? 1 : 0.4)) * v.s;
    const W = w * v.s, H = h * v.s;
    return { x: px, y: FLOATS(k) ? py - H / 2 : py, w: W, h: H, r, foot: v.hy - waterline(k === "tower" ? k : "ship", p.z) * v.s, kind: k };
  }
  function view(w = S.w, h = S.h) {
    const trip = S.next ? Math.sin(Math.PI * ease(S.trip)) : 0;
    const s = scale(w, h) * (1 + trip * 0.05), dir = S.tripDir;
    return { w, h, s, cx: w / 2, hy: h * S.horizon + S.scroll * 0.3 + S.look[1] * 6, rush: S.next ? trip * dir * 0.5 : 0, lift: S.scroll / h * 0.12 };
  }

  /* one frame */
  function frame(w, h, dpr, clean) {
    const L = light(), v = view(w, h), s = v.s;
    const main = L.f > 0.5 ? L.j : L.i;
    const fallback = plate(S.place, main) || anyPlate();
    if (!fallback) return false;
    const pair = (pl) => {
      let a = plate(pl, L.i), b = L.f > 0.001 ? plate(pl, L.j) : a, f = L.f;
      if (!a && !b) return { a: fallback, b: fallback, f: 0 };
      if (!b) return { a, b: a, f: 0 };
      if (!a) return { a: b, b, f: 0 };
      f *= S.still ? 1 : ease((performance.now() - b.born) / 500);
      return { a, b, f };
    };
    const A = pair(S.place), B = S.next ? pair(S.next) : A, go = S.next ? ease(S.trip) : 0;
    const P0 = PLACES.find((p) => p.id === S.place), P1 = PLACES.find((p) => p.id === (S.next || S.place));
    const haze = mixv(mixv(A.a.haze, A.b.haze, A.f), mixv(B.a.haze, B.b.haze, B.f), go);
    const amb = L.amb.map((c, i) => c * lerp(1, 0.55 + haze[i] / (0.12 + (haze[0] + haze[1] + haze[2]) / 3) * 0.45, 0.6));
    const sky = picture("sky", () => loadImage(SKY_PICTURE), { cloud: true });
    draw.begin(w, h, dpr);
    draw.sky({ v, t: S.still ? 40 : S.t, A, B, go, trip: S.next ? S.trip : 0, dir: S.tripDir, L, pan: S.pan + S.look[0] * 0.012, sky, water: (h - v.hy) / s + S.scroll * 0.3 / s, floor: clean ? 0 : S.floor * h, title: clean ? 0 : S.title, skyline: lerp(P0.skyline, P1.skyline, go), leap: LEAP, horizon: HORIZON });
    if (L.isMoon || L.night > 0.1) {
      const m = picture("moon", () => loadImage(MOON));
      if (m && L.isMoon && L.power > 0.01) { const d = 0.088 * s; draw.piece({ m, x: v.cx + (L.x - S.pan) * s, y: v.hy - L.y * s, w: d, h: d, r: 0.3, flip: 0, mode: 0, amb: [0.95, 0.98, 1.08], rim: [0, 0, 0], dir: [0, 0], haze, fog: 0, night: 0, glow: 1, alpha: L.power, lamps: 0, t: S.t }); }
    }
    const order = S.pieces.slice().sort((a, b) => rank(a) - rank(b));
    for (const p of order) {
      const m = art(p); if (!m) continue;
      const q = place(p, v), k = q.kind;
      if (q.x + q.w < -60 || q.x - q.w > w + 60) continue;
      const age = S.still ? 1 : ease((performance.now() - m.born) / 700);
      const sx = v.cx + (L.x - S.pan) * s - q.x, sy = v.hy - L.y * s - q.y, sl = Math.hypot(sx, sy) || 1;
      const dir = [(sx / sl) * (p.flip ? -1 : 1), sy / sl];
      const fog = k === "space" ? lerp(0.3, 0.0, L.night) : (1 - near(k, p.z)) * (k === "isle" ? 0.34 : k === "tower" ? 0.2 : 0.3) * (1 - L.night * 0.5);
      const base = { m, x: q.x, y: q.y, w: q.w, h: q.h, r: q.r, flip: p.flip, amb, rim: L.rim.map((c) => c * L.power), dir, haze, fog, night: L.night, glow: p.spec.glow ? 1 : 0, alpha: age, lamps: k === "tower" ? 1 : /yacht|ferry|cruise|catamaran|hovercraft|police/.test(p.key) ? 0.5 : 0, t: S.t + p.seed * 9, cloud: k === "cloud" ? 1 : 0, tint: L.cloud };
      if (FLOATS(k)) draw.piece({ ...base, mode: 1, y: q.foot + q.h * 0.36, h: q.h * 0.72, r: -q.r, alpha: age * 0.6 });
      if (k === "isle") draw.piece({ ...base, mode: 3, y: q.foot, w: q.w * 0.9, h: q.w * 0.09, r: 0, alpha: age * 0.3 * (0.3 + p.z) });
      if (!clean && (S.chosen === p || S.hover === p)) draw.piece({ ...base, mode: 4, alpha: S.chosen === p ? 1 : 0.4, w: q.w, h: q.h });
      draw.piece({ ...base, mode: k === "ship" ? 5 : 0 });
      if (k === "ship") draw.piece({ ...base, mode: 2, x: q.x - q.w * 0.16 * (p.flip ? -1 : 1), y: q.foot + q.w * 0.012, w: q.w * 1.4, h: q.w * 0.07, r: 0, alpha: age * 0.8 });
    }
    draw.end();
    return true;
  }
  const rank = (p) => (p.spec.kind === "space" ? -10 : p.spec.kind === "tower" ? -2 : 0) + p.z + (p === S.chosen && S.held ? 0.001 : 0);

  /* time */
  function tick(now) {
    if (!running) return;
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016), gap = now - last; last = now;
    step(dt);
    if (S.still && !dirty) return;
    dirty = false;
    if (frame(S.w, S.h, S.dpr * S.quality)) opts.onframe?.(S);
    // too slow for this machine: draw fewer pixels, never fewer than one for each css pixel
    if (gap < 200 && !S.still) { slow = slow * 0.96 + (gap > 21 ? 0.04 : 0); if (slow > 0.6 && S.dpr * S.quality > 1) { S.quality = Math.max(1 / S.dpr, S.quality - 0.2); slow = 0; } }
  }
  function step(dt) {
    const e = S.still ? 1 : 1 - Math.exp(-dt * 4);
    for (const k of ["horizon", "floor", "title"]) { if (Math.abs(S[k] - S[k + "To"]) > 0.0004) dirty = true; S[k] = lerp(S[k], S[k + "To"], e); }
    for (const i of [0, 1]) S.look[i] = S.still ? 0 : lerp(S.look[i], S.lookTo[i], 1 - Math.exp(-dt * 2.2));
    if (S.next) { S.trip += dt / (S.still ? 0.001 : 3.2); dirty = true; if (S.trip >= 1) { S.place = S.next; S.next = null; S.trip = 0; opts.onarrive?.(S.place); } }
    if (S.still) return;
    S.t += dt;
    const H = halfView();
    for (const p of S.pieces) {
      if (p.drop) p.drop = Math.max(0, p.drop - dt * 2.2);
      if (p === S.held || p === S.chosen) continue;
      const k = p.spec.kind, d = p.flip ? -1 : 1, pace = SPEED[k] * (k === "ship" ? 0.3 + p.z : k === "air" ? (/heli|drone/.test(p.key) ? 0.3 : 0.5 + p.z) : 1);
      p.x += d * pace * dt;
      const edge = Math.max(H + 0.3 + p.spec.size * grow(k, p.z) * 0.5, p.far);
      if (pace && d * p.x > edge) { p.x = -d * edge; }
    }
  }

  function size() {
    const r = canvas.getBoundingClientRect();
    S.w = Math.max(1, r.width); S.h = Math.max(1, r.height); S.dpr = Math.min(2, window.devicePixelRatio || 1); wake();
  }
  const start = () => { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(tick); } };
  const stop = () => { running = false; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(canvas);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  new ResizeObserver(size).observe(canvas);
  size();

  return {
    state: S, light, view, wake, flat: draw.flat, places: PLACES,
    add({ key, x = 0, y = 0.3, z = 0.5, flip = 0 }, drop) {
      const spec = specFor(key); if (!spec) return null;
      const p = { key, spec, x, y, z: clamp(z, 0, 1), flip: flip ? 1 : 0, seed: (S.seq * 2.399) % 6.283, uid: S.seq++, far: Math.abs(x) + 0.05, drop: drop ? 1 : 0 };
      S.pieces.push(p); art(p); wake(); return p;
    },
    remove(p) { S.pieces = S.pieces.filter((q) => q !== p); if (S.chosen === p) S.chosen = null; if (S.hover === p) S.hover = null; wake(); },
    clear() { S.pieces = []; S.chosen = S.hover = null; wake(); },
    turn(h) { S.hour = ((h % 4) + 4) % 4; wake(); },
    warm() { const p = S.next || S.place; for (const h of [0, 1, 2, 3]) plate(p, h); picture("moon", () => loadImage(MOON)); },
    go(id) {
      if (S.next || id === S.place) return false;
      const at = (q) => PLACES.findIndex((p) => p.id === q); S.tripDir = at(id) > at(S.place) ? 1 : -1;
      const L = light(), want = [plateSrc(id, L.i), plateSrc(id, L.f > 0.5 ? L.j : L.i)];
      plate(id, L.i); if (L.f > 0) plate(id, L.j);
      return Promise.all(want.map(loadImage)).then(() => { S.next = id; S.trip = 0; wake(); });
    },
    box: (p) => place(p),
    toWorld(px, py, p) { const v = view(), n = near(p.spec.kind, p.z); return [(px - v.cx) / v.s + S.pan * (1 + n * 0.5) + S.look[0] * 0.05 * n, ((v.hy - py) / v.s - (S.look[1] * 0.03 + v.lift) * n) / (FLOATS(p.spec.kind) ? 1 : squash())]; },
    hit(px, py) {
      for (const p of S.pieces.slice().sort((a, b) => rank(b) - rank(a))) {
        const m = tex.get(p.key); if (!m?.ready) continue;
        const q = place(p), pad = 10;
        if (Math.abs(px - q.x) > q.w / 2 + pad || Math.abs(py - q.y) > q.h / 2 + pad) continue;
        if (q.w < 60 || q.h < 40) return p;
        const u = clamp((px - q.x) / q.w + 0.5, 0, 0.999), w = clamp((py - q.y) / q.h + 0.5, 0, 0.999);
        const X = Math.floor((p.flip ? 0.999 - u : u) * m.mask.w), Y = Math.floor(w * m.mask.h);
        if (m.mask.d[(Y * m.mask.w + X) * 4 + 3] > 24) return p;
      }
      return null;
    },
    overSun(px, py) { const L = light(), v = view(); return L.power > 0.1 && Math.hypot(px - (v.cx + (L.x - S.pan) * v.s), py - (v.hy - L.y * v.s)) < 56; },
    async photo(w = 2560, h = 1440) {
      const keep = [S.w, S.h, S.horizon, S.scroll, S.open]; [S.w, S.h] = [w, h]; S.horizon = S.open = 0.69; S.scroll = 0;
      let made; try { frame(w, h, 1, true); made = new Promise((ok) => canvas.toBlob(ok, "image/png")); } finally { [S.w, S.h, S.horizon, S.scroll, S.open] = keep; }
      frame(S.w, S.h, S.dpr * S.quality); return made;
    },
    start, stop,
  };
}

/* ---------- WebGL2 ---------- */

const VS = `#version 300 es
in vec2 a; uniform vec2 uRes, uC, uSz; uniform float uRot, uPad; out vec2 q;
void main(){ vec2 k = a * (1. + uPad * 2.); q = k + .5; vec2 p = k * uSz; float c = cos(uRot), s = sin(uRot);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + uC; gl_Position = vec4(p / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;

const SKY = `#version 300 es
precision highp float; in vec2 q; out vec4 o;
uniform sampler2D uA0, uA1, uB0, uB1, uCloud, uNoise;
uniform vec2 uRes; uniform vec4 uV;        // scale, centre x, horizon y, water depth
uniform float uT, uFA, uFB, uGo, uTrip, uDir, uPan, uFloor, uTitle, uSkyline, uLeap, uHz, uSweep, uStars, uHasCloud, uMoon;
uniform vec4 uSun; uniform vec3 uSunC; uniform vec4 uVeil;
float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
vec3 crisp(sampler2D s, vec2 uv){ vec3 c = textureLod(s, uv, 0.).rgb; if (abs(uv.y - uHz + .12) > .14 + uSkyline * .5) return c; vec3 b = textureLod(s, uv, 1.6).rgb; return max(c + (c - b) * .55, 0.); }
void main(){
  vec2 px = vec2(q.x, q.y) * uRes; float y = (uV.z - px.y) / uV.x, x = (px.x - uV.y) / uV.x + uPan;
  float X = x + uGo * uLeap * uDir, sea = step(y, 0.), d = max(-y, 0.), vw = clamp(d / uV.w, 0., 1.);
  vec4 n1 = vec4(.5), n2 = vec4(.5); vec2 wob = vec2(0.);
  if (sea > .5) {
    float z = 1. / (d + .035);
    n1 = texture(uNoise, vec2((x + uGo * uDir * 1.2) * z * .085 + uT * .008, z * .42 + uT * .022), 1.6);
    n2 = texture(uNoise, vec2((x + uGo * uDir * 1.2) * z * .21 - uT * .012, z * .93 - uT * .034), 1.3);
    float w = n1.r + n2.r - 1.; wob = vec2(w * .020, w * .034) * min(1., .30 / uV.w) * (.10 + vw * .8);
  } else { float up = smoothstep(uSkyline, uSkyline + .24, y); wob = vec2(sin(y * 9. + uT * .23) * .006, sin(X * 7. - uT * .19) * .007) * up; }
  float v = y > 0. ? uHz - y : uHz + (1. - uHz) * (vw * .97 + .004);
  v = clamp(v + wob.y * (sea > .5 ? .5 : 1.), .003, .997); if (sea > .5) v = max(v, uHz + .002);
  float side = uSweep > 0. ? clamp(.5 - x * .62, 0., 1.) : clamp(.5 + x * .62, 0., 1.);
  float fa = smoothstep(0., 1., clamp(uFA * 1.6 - side * .6, 0., 1.)), fb = smoothstep(0., 1., clamp(uFB * 1.6 - side * .6, 0., 1.));
  vec2 ua = vec2(X / 1.6 + .5 + wob.x, v); vec3 c = crisp(uA0, ua);
  if (uFA > .001) c = mix(c, crisp(uA1, ua), fa);
  if (uGo > .0) {
    float XB = X - uLeap * uDir; vec2 ub = vec2(XB / 1.6 + .5 + wob.x, v); vec3 b = crisp(uB0, ub);
    if (uFB > .001) b = mix(b, crisp(uB1, ub), fb);
    float seam = smoothstep(uLeap * .5 - .42, uLeap * .5 + .42, X * uDir); c = mix(c, b, seam);
  }
  float lum = dot(c, vec3(.3, .5, .2));
  // photographed cloud, drifting, in this hour's light
  float cl = 0.;
  if (sea < .5 && uHasCloud > .5) {
    vec2 cu = vec2((X - uPan * .7) * .5 + .5 + .1 * sin(uT * .011), .93 - y * 1.22); vec4 k = texture(uCloud, cu);
    float base = .12 + .42 * cu.y; cl = smoothstep(base + .05, base + .5, k.r) * smoothstep(uSkyline, uSkyline + .2, y) * uVeil.a;
    float lit = .62 + .5 * k.r + .5 * exp(-length(vec2(x, y) - uSun.xy) * 3.2);
    c = mix(c, uVeil.rgb * lit, cl * .82);
  }
  // stars
  if (sea < .5 && uStars > .01) { vec2 g = px / (uRes.y / 210.), id = floor(g); float h = hash(id); if (h > .972) { vec2 at = vec2(hash(id + 3.1), hash(id + 7.7)) * .7 + .15; float s = smoothstep(.16, .0, length(fract(g) - at)); c += s * (.35 + .65 * hash(id + 1.3)) * (.65 + .35 * sin(uT * (1. + h * 2.) + h * 900.)) * uStars * smoothstep(uSkyline, uSkyline + .16, y) * (1. - cl) * smoothstep(.5, .15, lum); } }
  // a quiet corner for the words
  float up = px.y / uRes.y; vec2 cq = vec2((px.x / uRes.x - .18) * 1.5, (up - .3) * 2.3); c *= (1. - .30 * exp(-up * 9.)) * (1. - uTitle * .34 * exp(-dot(cq, cq) * 3.));
  // the sun, or the glow round the moon
  vec2 ds = vec2(x, y) - uSun.xy; float r = length(ds);
  if (sea < .5) {
    float open = mix(smoothstep(.13, .3, lum), 1., smoothstep(uSkyline * .7, uSkyline, y));
    float disc = (1. - uMoon) * smoothstep(uSun.z * 1.06, uSun.z * .8, r), e = max(r - uSun.z, 0.), sunGlow = exp(-r * 4.2) * .34 + exp(-e * 15.) * .34 + exp(-e * 60.) * .5;
    sunGlow *= mix(1., .24, uMoon); vec3 g = mix(uSunC, vec3(1., .9, .74), exp(-e * 40.) * .75 * (1. - uMoon)) * sunGlow * uSun.w * mix(.35, 1., open);
    c = 1. - (1. - min(c, 1.)) * (1. - min(g, 1.));
    vec3 face = mix(vec3(1., .995, .97), mix(vec3(1.), vec3(1., .93, .78), 1. - uSunC.b), smoothstep(0., uSun.z, r)); c = mix(c, face, disc * uSun.w * open);
  } else {
    c *= 1. + (n1.r + n2.r - 1.) * (.25 + .5 * vw);
    float w = .035 + d * .55 + max(uSun.y, 0.) * .22, dx = x - uSun.x, col = exp(-dx * dx / (w * w));
    float sp = smoothstep(.52, .70, n1.g * .5 + n2.b * .5) * (.35 + .65 * smoothstep(0., .02, d));
    c += uSunC * col * uSun.w * (sp * mix(1.05, .5, uMoon) + .09) * (1. - vw * .45);
  }
  // mist on the way to another place
  float go = sin(3.14159 * clamp(uTrip, 0., 1.));
  if (uGo > 0.) { float m = texture(uNoise, vec2(X * .30, y * .8 + .3)).r * .6 + texture(uNoise, vec2(X * .11 + .4, y * 2.2)).g * .6; m = smoothstep(.42, .85, m) * go * exp(-abs(y - .08) * 3.4); vec3 far = textureLod(uB0, vec2(.5, uHz - .1), 6.).rgb; c = mix(c, far * 1.25 + .05, m * .8); }
  // the floor the page stands on
  c = mix(c, vec3(1., 1., 2.) / 255., smoothstep(uRes.y - uFloor, uRes.y, px.y) * step(1., uFloor));
  c += (hash(px + fract(uT)) - .5) / 255.;
  o = vec4(c, 1.);
}`;

const PIECE = `#version 300 es
precision highp float; in vec2 q; out vec4 o;
uniform sampler2D uTex, uNoise; uniform vec2 uSz, uDir2, uTexel; uniform int uMode;
uniform vec3 uAmb, uRim, uHaze, uTint; uniform float uFog, uNight, uGlow, uAlpha, uLamps, uFlip, uT, uCloudy;
float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
// read first, then cut: a texture read after an early return has no slope at the picture's edge, so it takes the smallest copy and draws a line there
vec4 at(vec2 u){ vec4 t = texture(uTex, vec2(mix(u.x, 1. - u.x, uFlip), u.y), -.4); return u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ? vec4(0.) : t; }
vec3 relit(vec2 u, vec4 t, float rimmed){
  vec3 c = t.rgb / max(t.a, .004); float l = dot(c, vec3(.3, .55, .15));
  if (uCloudy > .5) { float side = dot((u - .5), uDir2 * vec2(mix(1., -1., uFlip), 1.)); return uTint * (c * 1.02 + side * .4) * mix(1., .75, uNight); }
  if (uGlow > .5) return c * 1.12;
  vec3 e = vec3(0.);
  float cy = clamp((min(c.g, c.b) - c.r * 1.25) * 3.2, 0., 1.) * smoothstep(.45, .8, c.g);           // engines and neon
  float fire = smoothstep(.75, .95, c.r) * smoothstep(.3, .55, c.g) * smoothstep(.62, .35, c.b);       // flames and lamps
  float pink = smoothstep(.16, .36, min(c.r, c.b) - c.g); e += c * max(cy, pink) * 1.5 + c * fire * 1.2;
  if (uLamps > 0. && uNight > .02) {                                                                    // windows come on one by one
    if (uLamps > .9) {                                                                                    // a tower: its glass, floor by floor, in the picture's own detail
      float glass = smoothstep(.03, .15, c.b - c.r) * smoothstep(.02, .10, l) * (1. - max(cy, pink)), lampy = smoothstep(.12, .32, c.r - c.b) * smoothstep(.45, .8, l);
      vec2 k = u / uTexel; float a = texture(uNoise, vec2(k.x * .0021 + 3.1, floor(k.y / 27.) * .171)).r, b = texture(uNoise, vec2(k.x * .0051, floor(k.y / 27.) * .377 + .5)).g;
      float h = a * .55 + b * .45, on = smoothstep(1. - h, 1.22 - h, uNight * .74); vec3 lamp = mix(vec3(1., .58, .22), vec3(1., .82, .56), b);
      e += lamp * on * (glass * (.16 + 1.3 * l * l + .7 * l) + lampy * .8);
    } else e += vec3(1., .66, .32) * smoothstep(.30, .10, l) * smoothstep(.16, .06, abs(c.b - c.r)) * smoothstep(.70, .60, u.y) * smoothstep(.2, .7, uNight) * .72;   // a ship: its dark windows
  }
  vec3 k = c * uAmb; vec2 dir = uDir2; float side = dot(u - .5, dir * vec2(mix(1., -1., uFlip), 1.)); k *= 1. + side * .7 * length(uRim) * .5;
  if (rimmed > .5) { float a2 = texture(uTex, vec2(mix(u.x, 1. - u.x, uFlip), u.y) + dir * uTexel * 5.).a, a3 = texture(uTex, vec2(mix(u.x, 1. - u.x, uFlip), u.y) + dir * uTexel * 11.).a; k += uRim * (1. - (a2 * .6 + a3 * .4)) * t.a * (.35 + l); }
  k = mix(k, uHaze, uFog * (1. - .6 * clamp(e.r + e.g, 0., 1.)));
  return k + e * mix(.25, 1., uNight) * (1. - uFog * .4);
}
void main(){
  vec2 u = q; vec4 t;
  if (uMode == 0 || uMode == 5) {
    t = at(u); vec3 c = relit(u, t, 1.); float a = t.a * uAlpha;
    if (uMode == 5) { float n = texture(uNoise, vec2(u.x * .5 + uT * .02, uT * .035)).r; a *= smoothstep(1., .985 - .02 * n, u.y); c *= mix(1., .72, smoothstep(.86, 1., u.y)); }
    o = vec4(c * a, a);
  } else if (uMode == 1) {              // the same thing in the water
    float k = u.y; vec2 n = texture(uNoise, vec2(u.x * uSz.x / 900. , k * uSz.y / 90. - uT * .11)).rg;
    vec2 r = vec2(u.x + (n.x - .5) * (.03 + .13 * k) * min(1., 240. / uSz.x), 1. - k); t = at(r); vec3 c = relit(r, t, 0.) * .72;
    float a = t.a * uAlpha * pow(1. - k, 1.35) * (.55 + .75 * smoothstep(.38, .62, n.y)) * smoothstep(0., .1, u.x) * smoothstep(1., .9, u.x); o = vec4(c * a, a);
  } else if (uMode == 2) {              // foam along the hull
    float back = mix(u.x, 1. - u.x, uFlip); float n = texture(uNoise, vec2(back * uSz.x / 380. + uT * .10, u.y * .35 + uT * .015)).g, m = texture(uNoise, vec2(back * uSz.x / 150. + uT * .17, u.y * .8)).r;
    float spread = .10 + .36 * (1. - back), band = smoothstep(spread, spread * .15, abs(u.y - .4 - .12 * (1. - back))), a = band * smoothstep(.43, .66, n * .6 + m * .4) * smoothstep(0., .5, back) * smoothstep(.99, .90, back) * uAlpha;
    vec3 c = mix(uAmb, uHaze, .25) * 1.05; o = vec4(c * a * .8, a * .8);
  } else if (uMode == 3) {              // shade under an island
    float r = length((u - .5) * 2.); float a = smoothstep(1., .1, r) * uAlpha; o = vec4(vec3(0.), a);
  } else {                              // the slow light round the one you chose
    float inside = at(u).a, s = 0., f = 0.; vec2 e = 1. / uSz;
    for (int i = 0; i < 12; i++) { float g = float(i) * .5236; vec2 dd = vec2(cos(g), sin(g)); s = max(s, at(u + dd * e * 3.2).a); f += at(u + dd * e * 11.).a + at(u + dd * e * 20.).a * .6; }
    float turn = .5 + .5 * cos(atan((u.y - .5) * uSz.y, (u.x - .5) * uSz.x) - uT * 1.1); vec3 c = mix(vec3(1., .34, .13), vec3(1., .72, .28), turn);
    float a = (s * (.35 + .65 * turn) + f / 19. * (.15 + .75 * turn * turn)) * (1. - inside * .9) * uAlpha; a = clamp(a, 0., 1.); o = vec4(c * a, a * .7);
  }
}`;

function glPainter(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
  if (!gl) return null;
  const make = (fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  let sky, piece; try { sky = make(SKY); piece = make(PIECE); } catch (e) { console.error(e); return null; }
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const upload = (src, isPlate, w, h) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !w && !isPlate);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const wrap = w ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w ? wrap : isPlate || src.naturalWidth === 1536 ? gl.MIRRORED_REPEAT : wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };
  const noise = upload(noisePixels(256), false, 256, 256);
  const bind = (loc, t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, i); };
  let W = 1, H = 1, D = 1;
  return {
    upload,
    begin(w, h, dpr) { W = w; H = h; D = dpr; const cw = Math.round(w * dpr), ch = Math.round(h * dpr); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; } gl.viewport(0, 0, cw, ch); },
    sky(o) {
      const { u } = sky, { v, L } = o; gl.useProgram(sky.p); gl.disable(gl.BLEND);
      gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uC, W / 2, H / 2); gl.uniform2f(u.uSz, W, H); gl.uniform1f(u.uRot, 0); gl.uniform1f(u.uPad, 0);
      bind(u.uA0, o.A.a.gl, 0); bind(u.uA1, o.A.b.gl, 1); bind(u.uB0, o.B.a.gl, 2); bind(u.uB1, o.B.b.gl, 3); bind(u.uCloud, o.sky ? o.sky.gl : noise, 4); bind(u.uNoise, noise, 5);
      gl.uniform4f(u.uV, v.s, v.cx, v.hy, Math.max(0.05, o.water)); gl.uniform4f(u.uSun, L.x, L.y, 0.03, L.power); gl.uniform3fv(u.uSunC, L.sun); gl.uniform4f(u.uVeil, ...L.cloud, L.veil[0]);
      const f = { uT: o.t, uFA: o.A.f, uFB: o.B.f, uGo: o.go, uTrip: o.trip, uDir: o.dir, uPan: o.pan, uFloor: o.floor, uTitle: o.title, uSkyline: o.skyline, uLeap: o.leap, uHz: o.horizon, uSweep: L.i === 1 ? 1 : -1, uStars: L.night, uHasCloud: o.sky ? 1 : 0, uMoon: L.isMoon ? 1 : 0 };
      for (const k in f) gl.uniform1f(u[k], f[k]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(piece.p); bind(piece.u.uNoise, noise, 5); gl.uniform2f(piece.u.uRes, W, H);
    },
    piece(o) {
      const { u } = piece; bind(u.uTex, o.m.gl, 0);
      gl.uniform2f(u.uC, o.x, o.y); gl.uniform2f(u.uSz, o.w, o.h); gl.uniform1f(u.uRot, o.r); gl.uniform1f(u.uPad, o.mode === 4 ? 26 / Math.min(o.w, o.h) : 0);
      gl.uniform1i(u.uMode, o.mode); gl.uniform2f(u.uDir2, ...o.dir); gl.uniform2f(u.uTexel, 1 / o.m.w, 1 / o.m.h);
      gl.uniform3fv(u.uAmb, o.amb); gl.uniform3fv(u.uRim, o.rim); gl.uniform3fv(u.uHaze, o.haze); gl.uniform3fv(u.uTint, o.tint || [1, 1, 1]);
      const f = { uFog: o.fog, uNight: o.night, uGlow: o.glow, uAlpha: o.alpha, uLamps: o.lamps, uFlip: o.flip, uT: o.t, uCloudy: o.cloud || 0 }; for (const k in f) gl.uniform1f(u[k], f[k]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    end() {},
  };
}

/** four sheets of soft noise that tile, for water and mist */
function noisePixels(n) {
  const out = new Uint8Array(n * n * 4); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 4; k++) {
    const sum = new Float32Array(n * n); let amp = 1;
    for (let cells = 8; cells <= 128; cells *= 2, amp *= 0.55) {
      const g = Float32Array.from({ length: cells * cells }, rnd), st = n / cells;
      for (let y = 0; y < n; y++) { const gy = y / st, y0 = Math.floor(gy), fy = ease(gy - y0), y1 = (y0 + 1) % cells; for (let x = 0; x < n; x++) { const gx = x / st, x0 = Math.floor(gx), fx = ease(gx - x0), x1 = (x0 + 1) % cells; sum[y * n + x] += amp * lerp(lerp(g[y0 * cells + x0], g[y0 * cells + x1], fx), lerp(g[y1 * cells + x0], g[y1 * cells + x1], fx), fy); } }
    }
    let lo = 1e9, hi = -1e9; for (const v of sum) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < n * n; i++) out[i * 4 + k] = ((sum[i] - lo) / (hi - lo)) * 255;
  }
  return out;
}

/* ---------- Canvas 2D: the same scene without WebGL ---------- */
function flatPainter(canvas) {
  const g = canvas.getContext("2d"); let W, H;
  return {
    flat: true, upload: () => null,
    begin(w, h, dpr) { W = w; H = h; canvas.width = w * dpr; canvas.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingQuality = "high"; },
    sky({ v, A, B, go, L, floor }) {
      const put = (m, a) => { if (a <= 0) return; g.globalAlpha = a; const w = 1.6 * v.s, hh = H - v.hy; g.drawImage(m.src, 0, 0, m.w, m.h * HORIZON, v.cx - w / 2, v.hy - HORIZON * v.s, w, HORIZON * v.s); g.drawImage(m.src, 0, m.h * HORIZON, m.w, m.h * (1 - HORIZON), v.cx - w / 2, v.hy, w, hh); };
      put(A.a, 1); put(A.b, A.f); if (go) { put(B.a, go); put(B.b, B.f * go); } g.globalAlpha = 1;
      const x = v.cx + L.x * v.s, y = v.hy - L.y * v.s, c = L.sun.map((n) => Math.round(n * 255)).join(","), s = g.createRadialGradient(x, y, 0, x, y, v.s * 0.4);
      const m = L.isMoon ? 0.2 : 1; s.addColorStop(0, `rgba(255,250,236,${m * L.power})`); s.addColorStop(0.07, `rgba(255,246,222,${m * L.power})`); s.addColorStop(0.09, `rgba(${c},${0.55 * m * L.power})`); s.addColorStop(1, `rgba(${c},0)`); g.save(); g.beginPath(); g.rect(0, 0, W, v.hy); g.clip(); g.globalCompositeOperation = "screen"; g.fillStyle = s; g.fillRect(0, 0, W, v.hy); g.restore();
      if (floor > 1) { const f = g.createLinearGradient(0, H - floor, 0, H); f.addColorStop(0, "rgba(1,1,2,0)"); f.addColorStop(1, "rgba(1,1,2,1)"); g.fillStyle = f; g.fillRect(0, H - floor, W, floor); }
    },
    piece(o) {
      if (o.mode === 2 || o.mode === 3) return;
      g.save(); g.translate(o.x, o.y); g.rotate(o.r); g.scale(o.flip ? -1 : 1, o.mode === 1 ? -1 : 1); g.globalAlpha = o.alpha * (o.mode === 1 ? 0.3 : 1);
      const l = Math.round((o.amb[0] + o.amb[1] + o.amb[2]) / 3 * 100); if (!o.glow) g.filter = `brightness(${Math.max(30, l)}%)`;
      if (o.mode === 4) g.filter = "drop-shadow(0 0 10px rgb(255,167,38)) drop-shadow(0 0 2px rgb(255,167,38))";
      g.drawImage(o.m.src, -o.w / 2, -o.h / 2, o.w, o.h); g.restore();
    },
    end() {},
  };
}
