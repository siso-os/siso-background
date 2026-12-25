/* catalog.js: what exists, and how each piece behaves when it is put in the world.
   - specFor(key)      a piece's picture, kind and size, from its key alone (so the first screen needs no data file)
   - SHELF             the builder's groups, by key
   - loadCatalog()     every entry in data/pieces.json and data/more.json, day / dusk / night cut-outs folded into one
   - cutout(img, o)    a picture on black, or a cloud on blue, turned into a clean cut-out canvas
   - trimBox(img)      where the thing is inside a big black picture                                             */

const ART = "pic/";

/* ---------- a piece in the world ---------- */

// kind: how it moves. size: its width in world units when near (a tower: its height). One unit is about the height of the window.
const SIZES = {
  "b01-isle-home": 0.8, "b01-isle-hangar": 0.46, "b01-isle-garden": 0.62, "b01-isle-lake": 0.6,
  "b01-tower": 0.62, "b03-supertall": 0.6, "b03-twist-tower": 0.54, "b03-helix": 0.48, "b03-glass-tower": 0.44, "b03-deco-tower": 0.46,
  "b03-pagoda-tower": 0.44, "b03-siso-annex": 0.4, "b03-hotel": 0.4, "b03-neon-block": 0.36, "b03-residential": 0.34, "b03-screen-block": 0.32,
  "b03-modern-office": 0.24, "b03-townhouses": 0.15, "b03-arena": 0.15,
  "b07-boat-sailboat": 0.2, "b07-boat-catamaran": 0.2, "b07-boat-yacht": 0.28, "b07-boat-ferry": 0.34, "b07-boat-cruise": 0.62, "b07-boat-cargo": 0.62,
  "b07-boat-speedboat": 0.17, "b07-boat-hovercraft": 0.26, "b07-boat-police": 0.19, "b07-boat-smuggler": 0.18, "b06-carrier": 0.7, "b06-frigate": 0.5,
  "code-air.airliner": 0.3, "b06-heli": 0.2, "b06-quad-drone": 0.18, "b06-jet-side": 0.22, "code-air.helicopter": 0.18,
  "b08-moon-gibbous": 0.2, "b08-palace": 0.46, "b08-station": 0.4, "b08-moon-city": 0.42, "code-aliens.drifter": 0.2, "code-aliens.portal": 0.34,
  "code-city.lion-ring": 0.24, "code-aliens.craft": 0.3, "code-aliens.flyer": 0.3,
  "cloud-heap": 0.6, "cloud-puff": 0.5, "cloud-wisp": 0.8, "pic-art-fx-city-dust": 0.6,
};
const KIND_SIZE = { isle: 0.56, tower: 0.4, ship: 0.28, air: 0.22, space: 0.26, cloud: 0.55 };

// clouds cut out of the photographed sky (Sky by day), as fractions of the picture: x, y, w, h
const CLOUDS = {
  "cloud-heap": { name: "Heaped cloud", crop: [0.515, 0.335, 0.31, 0.24] },
  "cloud-puff": { name: "Low clouds", crop: [0.385, 0.585, 0.39, 0.23] },
  "cloud-wisp": { name: "High wisps", crop: [0.0, 0.17, 0.39, 0.37] },
};
export const SKY_PICTURE = ART + "pic-refs-elements-sky-day.webp";

const kindOf = (k) =>
  /^b01-isle|^b02|cutouts-isle/.test(k) ? "isle"
  : /^b01-tower|^b03|cutouts-bld|cutouts-tower|marina-cutouts/.test(k) ? "tower"
  : /boat-|carrier|frigate|code-sea\./.test(k) ? "ship"
  : /^b06|^b07-brute|code-air\.(airliner|drone|helicopter|jet)/.test(k) ? "air"
  : /^b08|code-aliens|code-space|lion-ring/.test(k) ? "space"
  : /^cloud-|city-dust|nature\.cloud/.test(k) ? "cloud" : null;

export function specFor(key) {
  const kind = kindOf(key);
  if (!kind) return null;
  const size = SIZES[key] || KIND_SIZE[kind];
  if (CLOUDS[key]) return { key, kind, size, src: SKY_PICTURE, crop: CLOUDS[key].crop, matte: "cloud", name: CLOUDS[key].name };
  if (key === "code-aliens.portal") return { key, kind, size, src: `${ART}${key}.webp`, matte: "glow", glow: true, crop: [0.2, 0, 0.6, 0.845] };   // the ring, without its patch of water
  if (key.startsWith("code-")) return { key, kind, size, src: `${ART}${key}.webp`, matte: /aliens\.(drifter|portal)|lion-ring/.test(key) ? "glow" : "solid", glow: /drifter|portal|lion-ring/.test(key) };
  if (key.startsWith("pic-")) return { key, kind, size, src: `${ART}${key}.webp` };
  return { key, kind, size, src: `${ART}painted-${key}${key.endsWith("gibbous") ? "" : "-day"}.webp` };
}
export const keyOf = (src) => { const f = src.replace(ART, "").replace(".webp", ""); return f.startsWith("painted-") ? f.slice(8).replace(/-day$/, "") : f; };

export const SHELF = {
  Islands: ["b01-isle-garden", "b01-isle-lake", "b01-isle-home", "b01-isle-observatory", "b01-isle-skydock", "b01-isle-launchpad", "b01-isle-villas", "b01-isle-farm", "b01-isle-shipyard", "b01-isle-academy", "b01-isle-power", "b01-isle-hangar", "b02-fort-volcano", "b02-fort-citadel", "b02-rock-red-a"],
  Towers: ["b01-tower", "b03-twist-tower", "b03-glass-tower", "b03-deco-tower", "b03-helix", "b03-supertall", "b03-neon-block", "b03-pagoda-tower", "b03-screen-block", "b03-siso-annex", "b03-hotel", "b03-residential", "b03-modern-office", "b03-townhouses", "b03-arena"],
  Ships: ["b07-boat-sailboat", "b07-boat-yacht", "b07-boat-ferry", "b07-boat-catamaran", "b07-boat-cruise", "b07-boat-cargo", "b07-boat-hovercraft", "b07-boat-speedboat", "b07-boat-police", "b07-boat-smuggler"],
  Aircraft: ["code-air.airliner", "b06-quad-drone", "code-air.helicopter", "b06-heli", "b06-jet-side"],
  Space: ["b08-moon-gibbous", "b08-palace", "b08-station", "code-aliens.portal", "code-aliens.drifter", "b08-sat-scope", "b08-sat-power", "b08-sat-comms", "b08-sat-siso", "code-aliens.craft"],
  Weather: ["cloud-heap", "cloud-puff", "cloud-wisp", "pic-art-fx-city-dust"],
};

/* ---------- pictures ---------- */

const images = new Map();
export function loadImage(src) {
  if (!images.has(src)) images.set(src, new Promise((ok, no) => { const i = new Image(); i.decoding = "async"; i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = () => { images.delete(src); no(new Error("No picture at " + src)); }; i.src = src; }));
  return images.get(src);
}

const canvasOf = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function cutout(img, { matte, crop }) {
  const [cx, cy, cw, ch] = crop || [0, 0, 1, 1];
  const w = Math.round(img.naturalWidth * cw), h = Math.round(img.naturalHeight * ch), n = w * h;
  const c = canvasOf(w, h), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, img.naturalWidth * cx, img.naturalHeight * cy, w, h, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h), d = data.data;
  const peak = (i) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  if (matte === "solid") {               // flood in from the edges: black outside goes, black inside stays
    const out = new Uint8Array(n), todo = [];
    const visit = (i) => { if (!out[i] && peak(i) < 20) { out[i] = 1; todo.push(i); } };
    for (let x = 0; x < w; x++) { visit(x); visit(n - 1 - x); }
    for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
    while (todo.length) { const i = todo.pop(), x = i % w; if (x) visit(i - 1); if (x < w - 1) visit(i + 1); if (i >= w) visit(i - w); if (i < n - w) visit(i + w); }
    for (let i = 0; i < n; i++) if (out[i]) d[i * 4 + 3] = peak(i) > 9 ? (peak(i) - 9) * 10 : 0;
  } else if (matte === "glow") {         // light on black: how bright it is, is how solid it is
    for (let i = 0; i < n; i++) { const p = peak(i), a = p < 12 ? 0 : Math.min(255, (p - 11) * 1.7); d[i * 4 + 3] = a; if (a) for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, (d[i * 4 + k] * 255) / a); }
  } else if (matte === "cloud") {        // white on blue: how red it is, is how much cloud there is
    for (let i = 0; i < n; i++) {
      const x = (i % w) / w, y = Math.floor(i / w) / h, base = 0.12 + 0.42 * (cy + y * ch), r = d[i * 4] / 255;
      const edge = step(0, 0.12, x) * step(1, 0.88, x) * step(0, 0.14, y) * step(1, 0.86, y);
      const v = 150 + 105 * step(0.45, 0.95, r);
      d[i * 4] = v; d[i * 4 + 1] = v + 2; d[i * 4 + 2] = Math.min(255, v + 8);
      d[i * 4 + 3] = 255 * step(base + 0.06, base + 0.42, r) * edge;
    }
  }
  g.putImageData(data, 0, 0);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < n; i += 1) if (d[i * 4 + 3] > 14) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) return c;
  const t = canvasOf(x1 - x0 + 1, y1 - y0 + 1);
  t.getContext("2d").drawImage(c, -x0, -y0);
  return t;
}

const cuts = new Map();
/** the finished cut-out for a spec: the picture itself when it already has clear edges, else a canvas */
export function pictureFor(spec) {
  if (!cuts.has(spec.key)) cuts.set(spec.key, loadImage(spec.src).then((img) => (spec.matte ? cutout(img, spec) : img)).catch((e) => { cuts.delete(spec.key); throw e; }));
  return cuts.get(spec.key);
}
export const sizeOf = (p) => [p.naturalWidth || p.width, p.naturalHeight || p.height];

export function trimBox(img, soft) {
  const W = 256, H = Math.round((W * img.naturalHeight) / img.naturalWidth), c = canvasOf(W, H), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  let top = 0;
  for (let i = 0; i < d.length; i += 4) top = Math.max(top, d[i], d[i + 1], d[i + 2]);
  const cut = Math.max(8, Math.min(26, top * 0.16));
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] > 20 && Math.max(d[i], d[i + 1], d[i + 2]) > cut) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  if (x1 < x0) return [0, 0, 1, 1, top];
  const p = 3 + Math.round((soft ? 0.14 : 0) * Math.max(x1 - x0, y1 - y0)); x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(W, x1 + p + 1); y1 = Math.min(H, y1 + p + 1);
  return [x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H, top];
}
/** the thing alone, on a canvas, from a picture on black; a very dim one is lifted so it can be seen */
export function lifted(img, soft) {
  const [x, y, w, h, top] = trimBox(img, soft), c = canvasOf(Math.round(w * img.naturalWidth), Math.round(h * img.naturalHeight)), g = c.getContext("2d");
  if (top < 150) g.filter = `brightness(${Math.min(4, 210 / Math.max(top, 1)).toFixed(2)})`;
  g.drawImage(img, -x * img.naturalWidth, -y * img.naturalHeight);
  if (soft) c.dataset.soft = "";
  return c;
}

/* ---------- the whole collection ---------- */

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** "b01-isle-garden-day" reads "Garden island" */
export function nameFromFile(file) {
  const s = file.replace(/^painted-/, "").replace(/-day$/, "").replace(/^b\d+-/, "");
  const words = { "rock-red-a": "Red rock", "rock-red-b": "Red rock outpost", "sat-power": "Power satellite", "sat-scope": "Telescope satellite", "sat-siso": "SISO satellite", "siso-annex": "SISO annex", "enemy-cruiser": "Enemy cruiser" };
  if (words[s]) return words[s];
  if (s.startsWith("isle-")) return cap(s.slice(5)) + " island";
  if (s.startsWith("fort-")) return cap(s.slice(5)) + " fort";
  if (s.startsWith("boat-")) return cap(s.slice(5).replace(/-/g, " "));
  return cap(s.replace(/-/g, " "));
}
const extraGroup = (n) => (/^b0[12]/.test(n) ? "Floating islands" : /^b03/.test(n) ? "City" : /^b0[67]/.test(n) ? "Boats" : "Space");
const ORDER = ["Floating islands", "City", "Boats", "Space", "Aliens", "Photo art: City plates", "Sky and sea", "Mountains and clouds", "Aircraft and missiles", "Effects", "Photo art: Cut-outs", "Photo art: Marina (MIT)", "Photo art: Dust (MIT)", "References: Elements", "References: Whole scene", "References: Sea to space", "References: Brand", "Defence"];
const HOURS = ["dawn", "day", "dusk", "night"];

export async function loadCatalog() {
  const [pieces, more] = await Promise.all(["data/pieces.json", "data/more.json"].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); })));
  const entries = [], folded = new Map();
  for (const p of pieces) {
    const m = p.kind === "picture" && p.name.match(/^(.*), (dawn|day|dusk|night)$/);
    const face = { src: p.picture, live: p.live, w: p.w, h: p.h, id: p.id, line: p.line };
    if (m) {
      const k = p.group + m[1];
      if (!folded.has(k)) { const e = { ...p, name: m[1], hours: {} }; folded.set(k, e); entries.push(e); }
      folded.get(k).hours[m[2]] = face;
      continue;
    }
    entries.push({ ...p, face, painted: p.paintedPicture ? { src: p.paintedPicture, live: p.paintedLive } : null });
  }
  for (const x of more.paintedExtras) entries.push({ id: x.name, name: nameFromFile(x.name), group: extraGroup(x.name), kind: "painted", line: "Painted for the live scene.", moves: true, live: x.live, painted: { src: x.picture, live: x.live } });
  for (const e of entries) {
    e.hourNames = e.hours ? HOURS.filter((h) => e.hours[h]) : [];
    e.src = e.painted?.src || (e.hours ? e.hours[e.hourNames.includes("dusk") && e.group.includes("plates") ? "dusk" : e.hourNames[0]].src : e.picture);
    e.line = e.hours ? e.line.replace(/ (in|at) (dawn|day|dusk|night)( light)?/, "") : e.line;
    e.key = keyOf(e.src);
    e.wide = /plates|Sky and sea|References: (Elements|Whole|Sea)/.test(e.group) || e.name === "Marina";
    e.soft = /^(Effects|Aliens)$/.test(e.group);          // light and smoke: no hard edge anywhere
    e.onBlack = e.kind === "code" && !e.painted && !e.wide;
    e.spec = e.wide || /missile|rocket-ship/.test(e.key) ? null : specFor(e.key);
    e.find = `${e.name} ${e.group} ${e.line} ${e.id} ${e.hourNames.join(" ")}`.toLowerCase();
  }
  const groups = [...new Set(pieces.map((p) => p.group))].sort((a, b) => (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99)
    .map((name) => ({ name, entries: entries.filter((e) => e.group === name) }));
  // the best pictures of a group first: painted ones, then what is only drawn in code
  const lead = (e) => (/isle-garden|b08-palace|sailboat|glass-tower/.test(e.key) ? 1 : 0);
  for (const g of groups) g.entries.sort((a, b) => lead(b) - lead(a) || (b.painted ? 1 : 0) - (a.painted ? 1 : 0) || (/^b02|fort|enemy/i.test(a.key) ? 1 : 0) - (/^b02|fort|enemy/i.test(b.key) ? 1 : 0));
  return { groups, entries, scenes: more.sceneShots, counts: { pieces: pieces.length, extras: more.paintedExtras.length } };
}
