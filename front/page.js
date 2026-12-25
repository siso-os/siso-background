/* page.js: puts the hand on the world.
   sunDial()    the ring that turns the day       places()   the five cities
   builder()    shelf, dragging, the chosen piece address()  the scene kept in the link
   lookAt()     one piece, close                  reel()     scenes that open live     collection() every piece */
import { createWorld, PLACES, depthFromY } from "./world.js";
import { SHELF, specFor, pictureFor, sizeOf, loadCatalog, loadImage, lifted, nameFromFile } from "./catalog.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== "list" ? (e[k] = v) : e.setAttribute(k, v); e.append(...kids.filter(Boolean)); return e; };
const icon = (n) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("class", "i"); s.setAttribute("aria-hidden", "true"); s.innerHTML = `<use href="#i-${n}"/>`; return s; };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, phone = matchMedia("(max-width: 860px)");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LIVE = "https://background.sisolabs.space";

/* ---------- the opening scene: no war in it ---------- */
const OPENING = phone.matches
  ? [["b01-isle-garden", 0.1, 0.3, 0.19], ["b01-isle-lake", -0.17, 0.1, 0.0], ["b01-isle-skydock", 0.17, 0.52, 0.0], ["b07-boat-sailboat", -0.1, 0, 0.5], ["b07-boat-ferry", 0.16, 0, 0.3], ["b07-boat-yacht", 0.5, 0, 0.6]]
  : [["b01-isle-garden", 0.36, 0.37, 0.66], ["b01-isle-lake", -0.55, 0.16, 0.3], ["b01-tower", -0.245, 0, 0.02], ["b01-isle-skydock", -0.08, 0.34, 0.03], ["b07-boat-sailboat", -0.34, 0, 0.62], ["b07-boat-ferry", 0.14, 0, 0.36], ["b07-boat-yacht", 0.62, 0, 0.66], ["b07-boat-cruise", -0.62, 0, 0.2]];

const root = $("#world"), canvas = $(".w-canvas"), S0 = readAddress();
const world = createWorld(canvas, { place: S0?.place || "harbor", hour: S0?.hour ?? 1.9, still: calm, flat: location.search === "?flat", onframe, onarrive });
const S = world.state;
let hourTo = S.hour, touched = !!S0, dirty = !!S0, spin = 0, building = false, catalog = null;
layout(); S.horizon = S.horizonTo; S.floor = S.floorTo;
for (const p of S0?.pieces || OPENING.map(([key, x, y, z]) => ({ key, x, y, z }))) world.add(p);

function layout() {
  const h = root.clientHeight || innerHeight, tall = innerWidth < 861;
  S.open = tall ? 0.6 : 0.69;
  S.horizonTo = building ? (tall ? 0.46 : 0.58) : tall ? 0.6 : 0.69;
  S.floorTo = building ? (tall ? 210 : 230) / h : tall ? 0.16 : 0.12;
  S.titleTo = building ? 0 : 1;
}
addEventListener("resize", layout);
addEventListener("scroll", () => { S.scroll = calm ? 0 : clamp(scrollY, 0, innerHeight); }, { passive: true });

/* every frame the world draws: ease the day along, keep the dial and the toolbar with it */
function onframe() {
  if (!canvas.dataset.on) canvas.dataset.on = "";
  if (!touched && !calm && hourTo < 2.08) hourTo += 0.00012;
  if (!dial.held && Math.abs(spin) > 0.0004) { hourTo += spin; spin *= 0.93; }
  const only = PLACES.find((p) => p.id === (S.next || S.place)).hours.length === 1;
  if (only) { const c = Math.round((hourTo - 3) / 4) * 4 + 3; const t = clamp(hourTo, c - 0.42, c + 0.42); if (!dial.held) hourTo += (t - hourTo) * 0.16; else hourTo = clamp(hourTo, c - 0.5, c + 0.5); }
  const gap = hourTo - live.hour;
  if (Math.abs(gap) > 0.0002) { live.hour += calm ? gap : gap * (dial.held ? 0.3 : 0.075); world.turn(live.hour); }
  dial.draw(); picked.follow();
}
const live = { hour: S.hour };
function onarrive() { places.arrived(); address.write(); }

/* ---------- the sun control ---------- */
const HOUR_NAMES = ["Dawn", "Day", "Dusk", "Night"];
const dial = (() => {
  const box = $("[data-dial]"), sun = $("[data-sun]"), light = $("#dial-light"), names = $$("[data-hour]", box);
  const me = { held: false, draw, to };
  let shown = "";
  function draw() {
    const T = S.hour, a = (T * Math.PI) / 2, x = -Math.cos(a), y = -Math.sin(a), key = x.toFixed(3) + y.toFixed(3);
    if (key === shown) return; shown = key;
    const day = clamp((T > 3.3 ? 1 : T < 2.2 ? 1 : 1 - (T - 2.2) / 0.25) * (T > 3.3 ? (T - 3.45) / 0.25 : 1), 0, 1);
    sun.style.setProperty("--x", x.toFixed(4)); sun.style.setProperty("--y", y.toFixed(4)); sun.style.setProperty("--day", day.toFixed(3));
    light.setAttribute("cx", 150 + x * 126); light.setAttribute("cy", 50 + y * 32);
    light.children[1].setAttribute("stop-color", day > 0.5 ? "#ffb765" : "#b9cdf8");
    const h = Math.round(T) % 4, clock = (6 + T * 6) % 24, only = PLACES.find((p) => p.id === (S.next || S.place)).hours.length === 1;
    for (const b of names) { b.setAttribute("aria-pressed", String(+b.dataset.hour === h)); b.setAttribute("aria-disabled", String(only && b.dataset.hour !== "3")); }
    sun.setAttribute("aria-valuenow", clock.toFixed(1)); sun.setAttribute("aria-valuetext", HOUR_NAMES[h]);
  }
  /** go to an hour, always forwards: time does not run back */
  function to(h) { use(); let n = Math.floor(live.hour / 4) * 4 + h; while (n < live.hour - 0.12) n += 4; hourTo = n; spin = 0; address.write(); }
  names.forEach((b) => b.addEventListener("click", () => { if (b.getAttribute("aria-disabled") !== "true" && !me.moved) to(+b.dataset.hour); }));
  const angle = (e) => { const r = $(".dial-ring", box).getBoundingClientRect(); return Math.atan2(-(e.clientY - r.top - r.height / 2) / (r.height * 0.32), -(e.clientX - r.left - r.width / 2) / (r.width * 0.42)) / (Math.PI / 2); };   // 0 at dawn, 1 at noon
  let was = 0, sum = 0;
  box.addEventListener("pointerdown", (e) => { if (e.button) return; use(); me.held = true; me.moved = false; sum = 0; was = angle(e); spin = 0; root.dataset.turning = ""; });
  addEventListener("pointermove", (e) => {
    if (!me.held || me.sky) return;
    let d = angle(e) - was; if (d > 2) d -= 4; if (d < -2) d += 4; was += d; if (was > 4) was -= 4; if (was < 0) was += 4;
    d = clamp(d, -0.5, 0.5); sum += Math.abs(d); if (sum > 0.05) { if (!me.moved) { me.moved = true; hourTo = live.hour; } hourTo += d; spin = d * 0.4; }
  });
  addEventListener("pointerup", () => { if (me.held) { me.held = false; delete root.dataset.turning; address.write(); setTimeout(() => (me.moved = false), 0); } });
  addEventListener("pointercancel", () => { me.held = false; });
  sun.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 0.125, ArrowUp: 0.125, ArrowLeft: -0.125, ArrowDown: -0.125, PageUp: 1, PageDown: -1 }[e.key];
    if (d) { e.preventDefault(); use(); hourTo += d; address.write(); }
  });
  return me;
})();
function use() { if (!touched) { touched = true; world.warm(); } else if (!use.warm) { world.warm(); } use.warm = true; }
$("[data-dial]").addEventListener("pointerenter", () => world.warm(), { once: true });

/* ---------- places ---------- */
const places = (() => {
  const box = $("[data-places]"); let going = false, wish = null;   // one journey at a time; a place pressed on the way is where it goes next
  for (const id of ["harbor", "desert", "arctic", "marina", "neon"]) { const p = PLACES.find((q) => q.id === id); box.append(el("button", { type: "button", textContent: p.name, "data-place": id, onclick: () => go(id) })); }
  async function go(id) {
    if (going || S.next) { wish = id; return mark(id); } if (id === S.place) return;
    going = true; use(); mark(id);
    if (PLACES.find((p) => p.id === id).hours.length === 1) { const n = Math.round((live.hour - 3) / 4) * 4 + 3; hourTo = Math.abs(live.hour - n) < 0.42 ? live.hour : n < live.hour ? n + 4 : n; say(`${PLACES.find((p) => p.id === id).name} only comes out at night`); }
    try { await world.go(id); } catch { going = false; say("That place would not load. Try again."); return arrived(); }
    going = false; world.warm();
  }
  function mark(id = S.place) { for (const b of $$("button", box)) b.setAttribute("aria-pressed", String(b.dataset.place === id)); }
  function arrived() { const id = wish; wish = null; if (id && id !== S.place) go(id); else mark(); }
  mark();
  return { go, arrived };
})();

/* ---------- words that come and go ---------- */
let sayT; const sayBox = $("[data-say]");
function say(t) { sayBox.textContent = t; clearTimeout(sayT); requestAnimationFrame(() => (sayBox.dataset.on = "")); sayT = setTimeout(() => delete sayBox.dataset.on, 2600); }
async function copy(text, done) { try { await navigator.clipboard.writeText(text); } catch { const t = el("textarea", { value: text }); (($("dialog[open]")) || document.body).append(t); t.select(); document.execCommand("copy"); t.remove(); } done?.(); }
const flash = (b, words) => { const was = [...b.childNodes]; if (b.dataset.busy) return; b.dataset.busy = "1"; b.replaceChildren(icon("check"), words); setTimeout(() => { b.replaceChildren(...was); delete b.dataset.busy; }, 1600); };

/* ---------- the scene kept in the address: #w=harbor,210_b01-isle-garden,36,37,66,0_... ---------- */
function readAddress() {
  const m = location.hash.match(/^#w=(.+)/); if (!m) return null;
  const [head, ...rest] = decodeURIComponent(m[1]).split("_"), [place, hour] = head.split(",");
  if (!PLACES.some((p) => p.id === place)) return null;
  const n = (v, lo, hi) => clamp((parseInt(v, 10) || 0) / 100, lo, hi);
  return { place, hour: n(hour, 0, 4), pieces: rest.slice(0, 60).map((r) => r.split(",")).filter((r) => specFor(r[0])).map(([key, x, y, z, f]) => ({ key, x: n(x, -2, 2), y: n(y, -1, 1), z: n(z, 0, 1), flip: f === "1" })) };
}
const address = { t: 0, text() { const i = (v) => Math.round(v * 100); return `#w=${S.next || S.place},${i(((hourTo % 4) + 4) % 4)}` + S.pieces.map((p) => `_${p.key},${i(p.x)},${i(p.y)},${i(p.z)},${p.flip}`).join(""); },
  write() { if (!dirty && !building) return; dirty = true; clearTimeout(this.t); this.t = setTimeout(() => history.replaceState(null, "", this.text()), 250); } };

/* ---------- the chosen piece and its toolbar ---------- */
const picked = (() => {
  const bar = $("[data-pick]"), keys = $("[data-keys]");
  function choose(p) { S.chosen = p; bar.hidden = !p; world.wake(); if (p) follow(); }
  function follow() {
    const p = S.chosen; if (!p || bar.hidden) return;
    const q = world.box(p), w = bar.offsetWidth, top = 72, floor = (phone.matches ? $("[data-dial]") : $("[data-places]")).getBoundingClientRect().top - root.getBoundingClientRect().top - (phone.matches ? 78 : 56);
    let y = q.y + q.h / 2 + 14; if (y > floor) y = q.y - q.h / 2 - 60 > top ? q.y - q.h / 2 - 60 : floor;
    bar.style.transform = `translate(${clamp(q.x - w / 2, 8, S.w - w - 8).toFixed(1)}px, ${clamp(y, top, Math.max(top, floor)).toFixed(1)}px)`;
  }
  function deeper(p, d) { p.z = clamp(p.z + d, p.spec.kind === "ship" ? 0.05 : 0, 1); changed(); }
  const acts = {
    look: (p) => lookAt.key(p.key), back: (p) => deeper(p, -0.12), forward: (p) => deeper(p, 0.12),
    flip: (p) => { p.flip = p.flip ? 0 : 1; changed(); }, remove: (p) => { world.remove(p); choose(null); list(); changed(); },
  };
  bar.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && S.chosen) acts[b.dataset.do](S.chosen); });
  const nameOf = (p) => catalog?.entries.find((e) => e.key === p.key)?.name || p.spec.name || nameFromFile(p.key);
  function list() {
    keys.replaceChildren(...S.pieces.map((p) => { const b = el("button", { type: "button", textContent: nameOf(p) }); b.onfocus = () => choose(p); b.onclick = () => acts.look(p);
      b.onkeydown = (e) => { const m = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[e.key];
        if (m) { e.preventDefault(); p.x += m[0]; if (p.spec.kind === "ship" || p.spec.kind === "tower") deeper(p, -m[1] * 2); else p.y = clamp(p.y + m[1], 0.02, 0.7); changed(); }
        else if (e.key === "+" || e.key === "=") deeper(p, 0.05); else if (e.key === "-") deeper(p, -0.05); else if (e.key === "f") acts.flip(p);
        else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); const next = b.parentElement.nextElementSibling || b.parentElement.previousElementSibling; const i = [...keys.children].indexOf(next); acts.remove(p); ($$("button", keys)[Math.max(0, Math.min(i, S.pieces.length - 1))] || $("[data-build]")).focus(); } };
      return el("li", {}, b); }));
  }
  function changed() { dirty = true; world.wake(); address.write(); }
  return { choose, follow, list, changed };
})();

/* ---------- the hand on the world: hold a piece, the sky, or the water ---------- */
const hand = (() => {
  let held = null;
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function take(p, e, fresh) { const [x, y] = at(e), q = world.box(p); held = { what: "piece", p, dx: fresh ? 0 : q.x - x, dy: fresh ? 0 : (p.spec.kind === "ship" || p.spec.kind === "tower" ? q.foot : q.y) - y, x0: x, y0: y, moved: false }; S.held = p; canvas.dataset.held = ""; }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return; const [x, y] = at(e), p = world.hit(x, y); try { canvas.setPointerCapture(e.pointerId); } catch {}
    if (p && !(world.overSun(x, y) && S.chosen !== p && p.z < 0.3)) { picked.choose(p); take(p, e); }
    else if (y < world.view().hy) { use(); held = { what: "sky", x, y, x0: x, y0: y, vx: 0 }; dial.held = dial.sky = true; canvas.dataset.held = ""; }
    else { held = { what: "water", x, x0: x, y0: y, pan: S.pan }; canvas.dataset.held = ""; }
  });
  const move = (e) => {
    const [x, y] = at(e);
    if (!held) { if (e.pointerType === "mouse" && e.target === canvas) { const p = world.hit(x, y); if (S.hover !== p) { S.hover = p; canvas.dataset.over = p ? "piece" : ""; world.wake(); } } return; }
    if (!held.moved && Math.hypot(x - held.x0, y - held.y0) > 5) held.moved = true;
    if (!held.moved) return;
    if (held.what === "piece") {
      const p = held.p, k = p.spec.kind, [, wy] = world.toWorld(x, y + held.dy, p);
      if (k === "ship" || k === "tower") p.z = depthFromY(k, wy); else p.y = clamp(wy, 0.03, 0.72);
      const [wx] = world.toWorld(x + held.dx, y, p); p.x = clamp(wx, -1.1, 1.1); p.far = Math.abs(p.x) + 0.05; world.wake();
    } else if (held.what === "sky") { const d = ((x - held.x) / S.w) * 2.35; hourTo += d; spin = d * 0.35; held.x = x; world.wake(); }
    else { const s = world.view().s, room = Math.max(0.05, 0.78 - S.w / s / 2); S.pan = clamp(held.pan - (x - held.x0) / s, -room, room); world.wake(); }
  };
  const drop = () => {
    if (!held) return; const h = held; held = null; S.held = null; dial.held = dial.sky = false; delete canvas.dataset.held;
    if (h.what === "piece") { if (h.moved) picked.changed(); } else if (!h.moved) { picked.choose(null); spin = 0; } else address.write();
  };
  addEventListener("pointermove", move); addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
  if (!calm) root.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; use.warm || (use.warm = true, setTimeout(world.warm, 600)); S.lookTo = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; });
  root.addEventListener("pointerleave", () => { S.lookTo = [0, 0]; S.hover = null; });
  return { take };
})();

/* ---------- build your own ---------- */
const builder = (() => {
  const shelf = $("[data-shelf]"), tabs = $("[data-shelf-tabs]"), row = $("[data-shelf-row]"), tools = $("[data-tools]"), begin = $("[data-build]");
  const HOME = { isle: [0.32, 0.42], tower: [0, 0.3], ship: [0, 0.5], air: [0.44, 0.45], space: [0.52, 0.4], cloud: [0.42, 0.35] };
  function open(on) {
    building = on; root.toggleAttribute("data-building", on); shelf.inert = !on; tools.hidden = !on; layout(); world.wake();
    if (on) { use(); if (!row.children.length) show("Islands"); scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); $("button", tabs).focus({ preventScroll: true }); address.write(); }
    else { picked.choose(null); begin.focus({ preventScroll: true }); }
  }
  /** a spot with room in it */
  function spot(kind) { const half = S.w / world.view().s / 2 * 0.72; let best = 0, far = -1; for (let i = 0; i < 9; i++) { const x = -half + (i / 8) * half * 2, d = Math.min(9, ...S.pieces.filter((p) => p.spec.kind === kind || kind === "isle").map((p) => Math.abs(p.x - x - S.pan))) - Math.abs(x) * 0.15; if (d > far) { far = d; best = x; } } return best + S.pan; }
  function put(key, e) {
    const spec = specFor(key), [y, z] = HOME[spec.kind], p = world.add({ key, x: spot(spec.kind), y: y + ((S.pieces.length * 0.37) % 0.1), z }, !e && !calm);
    if (e) { const r = canvas.getBoundingClientRect(), [x, wy] = world.toWorld(e.clientX - r.left, e.clientY - r.top, p); p.x = x; if (spec.kind === "ship" || spec.kind === "tower") p.z = depthFromY(spec.kind, wy); else p.y = clamp(wy, 0.03, 0.72); }
    else pictureFor(spec).then(() => requestAnimationFrame(() => { const q = world.box(p), over = q ? 88 - (q.y - q.h / 2) : 0; if (over > 0) { p.y = Math.max(0.03, p.y - over / world.view().s); picked.changed(); } })).catch(() => {});   // a tall piece comes down until its top is in sight
    picked.list(); picked.choose(p); picked.changed(); return p;
  }
  for (const g of Object.keys(SHELF)) tabs.append(el("button", { type: "button", textContent: g, onclick: () => show(g) }));
  function show(group) {
    for (const b of $$("button", tabs)) b.setAttribute("aria-pressed", String(b.textContent === group));
    row.scrollLeft = 0;
    row.replaceChildren(...SHELF[group].map((key) => {
      const spec = specFor(key), wait = el("i", { className: "shelf-wait" }), b = el("button", { type: "button", className: "shelf-item" }, wait, el("span", { textContent: nameOfKey(key) }));
      pictureFor(spec).then((p) => { const [w, h] = sizeOf(p), k = Math.min((spec.kind === "tower" ? 116 : 100) / h, 200 / w), f = copyOf(p, w * k, h * k); f.style.setProperty("--w", `${Math.round(w * k)}px`); f.style.setProperty("--h", `${Math.round(h * k)}px`); wait.replaceWith(f); }).catch(() => b.remove());
      let from = null;
      b.addEventListener("pointerdown", (e) => { if (!e.button) from = [e.clientX, e.clientY, e.pointerId]; });
      b.addEventListener("pointermove", (e) => {
        if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1];
        if (e.pointerType === "mouse" ? Math.hypot(dx, dy) > 7 : dy < -10 && -dy > Math.abs(dx)) { from = null; b.dataset.dragged = "1"; try { b.releasePointerCapture(e.pointerId); } catch {} hand.take(put(key, e), e, true); }
      });
      b.addEventListener("pointerup", () => { from = null; }); b.addEventListener("pointercancel", () => { from = null; });
      b.addEventListener("click", () => { if (b.dataset.dragged) { delete b.dataset.dragged; return; } put(key); });
      return b;
    }));
  }
  row.addEventListener("wheel", (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { row.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  begin.addEventListener("click", () => open(true));
  $("[data-done]").addEventListener("click", () => open(false));
  $("[data-empty]").addEventListener("click", () => { const was = S.pieces.slice(), b = $("[data-empty]"); if (!was.length && b.was) { S.pieces = b.was; b.was = null; b.textContent = "Clear"; } else if (was.length) { b.was = was; world.clear(); picked.choose(null); b.textContent = "Undo"; } picked.list(); picked.changed(); });
  $("[data-link]").addEventListener("click", (e) => { dirty = true; history.replaceState(null, "", address.text()); const b = e.currentTarget; copy(location.href, () => flash(b, "Copied")); });
  $("[data-save]").addEventListener("click", async (e) => {
    const b = e.currentTarget; b.setAttribute("aria-busy", "true");
    const blob = await world.photo(2560, 1440); b.removeAttribute("aria-busy"); if (!blob) return say("The picture could not be made. Try again.");
    const a = el("a", { href: URL.createObjectURL(blob), download: `siso-background-${S.place}-${HOUR_NAMES[Math.round(S.hour) % 4].toLowerCase()}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say("Saved, 2560 by 1440");
  });
  return { open, put };
})();
addEventListener("keydown", (e) => { if (e.key !== "Escape" || $("dialog[open]")) return; if (S.chosen) picked.choose(null); else if (building) builder.open(false); });

function nameOfKey(key) { return catalog?.entries.find((e) => e.key === key)?.name || specFor(key).name || ({ "code-air.airliner": "Airliner", "code-air.helicopter": "Helicopter", "b06-heli": "SISO helicopter", "b06-jet-side": "SISO jet", "b06-quad-drone": "Drone", "b01-tower": "SISO tower", "b08-moon-gibbous": "The moon", "b01-isle-home": "SISO home island", "code-aliens.portal": "Portal", "code-aliens.drifter": "Drifter", "code-aliens.craft": "Alien craft", "b08-palace": "Space palace", "b08-station": "Orbital station", "b08-sat-comms": "Satellite", "pic-art-fx-city-dust": "City dust" })[key] || nameFromFile(key); }
/** the same picture again, for a second place on the page */
function copyOf(p, w, h) { if (p instanceof HTMLImageElement) return el("img", { src: p.src, alt: "", draggable: false }); const c = el("canvas"), k = Math.min(1, (w * 2) / p.width); c.width = p.width * k; c.height = p.height * k; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(p, 0, 0, c.width, c.height); return c; }

/* ---------- one piece, close ---------- */
const lookAt = (() => {
  const box = $("[data-look]"), stage = $("[data-look-stage]"); let now = null, among = [], turnBack = null;
  const licence = (e) => (/MIT/.test(e.group) ? "MIT" : e.kind === "code" ? (e.painted ? "Code is MIT. The painting has none stated." : "MIT") : "None stated for this picture");
  const how = { isle: "Floats and sways", ship: "Sails, and rocks as it goes", tower: "Stands still. Its windows light at night", air: "Flies across", space: "Drifts, high up", cloud: "Drifts on the wind" };
  function faces(e) {
    if (e.hours) return e.hourNames.map((h) => ({ name: h[0].toUpperCase() + h.slice(1), ...e.hours[h] }));
    const f = []; if (e.painted) f.push({ name: "Painted", ...e.painted }); if (e.face) f.push({ name: e.kind === "code" ? "Drawn in code" : "Picture", ...e.face, dark: e.kind === "code" }); return f;
  }
  async function face(e, f, i) {
    const spec = e.spec, img = await loadImage(f.src); if (now !== e) return;
    const r = stage.getBoundingClientRect(), tall = innerWidth < 861, mw = r.width - (tall ? 32 : 110), mh = r.height - (tall ? 84 : 170);
    let p = img, w = img.naturalWidth, h = img.naturalHeight;
    if (f.dark && !e.wide) { p = lifted(img, e.soft); w = p.width; h = p.height; } else p = el("img", { src: f.src, alt: `${e.name}${f.name === "Picture" ? "" : ", " + f.name.toLowerCase()}` });
    const k = Math.min(mw / w, mh / h, 1.6);                 // large, never past the point where it goes soft
    p.className = "look-pic"; p.style.setProperty("--w", `${Math.round(w * k)}px`); p.style.setProperty("--h", `${Math.round(h * k)}px`);
    if (f.dark && !e.wide) p.dataset.dark = ""; if (e.wide || (e.kind === "picture" && !spec)) p.dataset.round = "";
    const air = $(".look-air", stage); air ? (air.src = f.src) : stage.prepend(el("img", { className: "look-air", src: f.src, alt: "" }));
    const holder = $(".look-move", stage) || stage.appendChild(el("div", { className: "look-move" })); holder.dataset.kind = e.wide ? "" : spec?.kind || "";
    p.dataset.off = ""; const old = $$(".look-pic", holder); holder.append(p); p.getBoundingClientRect(); delete p.dataset.off; old.forEach((o) => { o.dataset.off = ""; setTimeout(() => o.remove(), 320); });
    $$("[data-look-hours] button").forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    actions(e, f);
    if (turnBack && !calm) { const a = turnBack, b = p.getBoundingClientRect(); turnBack = null; p.animate([{ transform: `translate(${a.x + a.width / 2 - b.x - b.width / 2}px, ${a.y + a.height / 2 - b.y - b.height / 2}px) scale(${clamp(a.width / b.width, 0.1, 1.4)})` }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" }); }
  }
  function actions(e, f) {
    const file = f.src.split("/").pop(), painted = e.painted && f.src === e.painted.src, box = $("[data-look-do]"), code = $("[data-look-code]");
    const tag = painted ? `<img src="${f.live}" alt="${e.name}">` : null;
    box.replaceChildren(
      e.spec && el("button", { type: "button", className: "k-btn", "data-kind": "primary", textContent: "Put it in the world", onclick: () => { close(); builder.open(true); builder.put(e.hours ? f.src.replace("pic/", "").replace(".webp", "") : e.key); } }),
      !f.dark && el("a", { className: "k-btn", href: f.src, download: file, textContent: "Save the picture" }),
      tag && el("button", { type: "button", className: "k-btn", textContent: "Copy the tag", onclick: (ev) => { const b = ev.currentTarget; copy(tag, () => flash(b, "Copied")); } }),
      el("a", { className: "k-btn", href: f.live || e.live, target: "_blank", rel: "noopener" }, f.dark ? "Play it live" : "Open its address", icon("arrow-up-right")));
    code.hidden = !(tag || (e.id === "aliens.drifter")); code.replaceChildren(...(e.id === "aliens.drifter" ? [el("pre", { tabIndex: 0, textContent: DRIFTER }), el("p", { textContent: "Copy these seven files, keep their paths, and it draws itself on any canvas." })] : tag ? [el("pre", { tabIndex: 0, textContent: tag, "data-wrap": "" }), el("p", { textContent: "This works from any page. Nothing to copy or host." })] : []));
  }
  function show(e) {
    now = e; stage.replaceChildren(); const fs = faces(e), hours = $("[data-look-hours]");
    $("[data-look-name]").textContent = e.name; $("[data-look-line]").textContent = e.line;
    hours.hidden = fs.length < 2; hours.replaceChildren(...fs.map((f, i) => el("button", { type: "button", textContent: f.name, onclick: () => face(e, f, i) })));
    const facts = [["Moves", e.spec ? how[e.spec.kind] : e.moves ? "Yes, drawn live" : "No, a still picture"], e.states?.length > 1 && ["States", e.states.join(", ")], ["Licence", licence(e)]].filter(Boolean);
    $("[data-look-facts]").replaceChildren(...facts.flatMap(([a, b]) => [el("dt", { textContent: a }), el("dd", { textContent: b })]));
    const start = Math.max(0, fs.findIndex((f) => f.src === e.src)); face(e, fs[start], start).catch(() => stage.replaceChildren(el("p", { className: "k-empty", textContent: "This picture would not load." })));
    box.scrollTop = 0;
  }
  function open(e, list, from) { if (!e) return; among = list?.length ? list : catalog.entries; turnBack = from?.getBoundingClientRect ? from.getBoundingClientRect() : from; if (!box.open) { box.showModal(); world.stop(); } show(e); $("[data-look-name]").focus({ preventScroll: true }); }
  const step = (d) => { const i = among.indexOf(now); turnBack = null; show(among[(i + d + among.length) % among.length]); };
  const close = () => box.close();
  box.addEventListener("close", () => { now = null; stage.replaceChildren(); world.start(); });
  $("[data-prev]").onclick = () => step(-1); $("[data-next]").onclick = () => step(1); $("[data-close-look]").onclick = close;
  box.addEventListener("keydown", (e) => { if (e.target.closest("pre")) return; if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); });
  return { open, async key(key) { await ready; const spec = specFor(key), q = S.chosen && world.box(S.chosen), r = canvas.getBoundingClientRect(); const e = catalog?.entries.find((x) => x.key === key || (x.hours && x.hourNames.some((h) => x.hours[h].src === spec.src))) || catalog?.entries.find((x) => x.src === spec.src || x.face?.src === spec.src); open(e, null, q && { x: q.x - q.w / 2 + r.x, y: q.y - q.h / 2 + r.y, width: q.w, height: q.h }); } };
})();
const DRIFTER = `src/assets/aliens/drifter.js
src/assets/aliens/_lib.js
src/core/rng.js
src/core/paint.js
src/assets/space/_lib.js
src/assets/fx/_lib.js
src/core/light.js

<canvas id="c" width="960" height="600"></canvas>
<script type="module">
import drifter from './src/assets/aliens/drifter.js';
import { lightAt } from './src/core/light.js';
const c = document.getElementById('c'), ctx = c.getContext('2d');
const L = lightAt(21.5), s = c.height * 0.8 / drifter.h;
requestAnimationFrame(function frame(ms) {
  ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,c.width,c.height);
  ctx.setTransform(s,0,0,s,c.width/2,c.height*0.9);
  drifter.draw(ctx, { t: ms/1000, p: 0, state: drifter.states[0], seed: 0, L, lit: L.side, scale: s });
  requestAnimationFrame(frame);
});
<\/script>`;

/* ---------- scenes that open live ---------- */
function reel(scenes) {
  const seen = new IntersectionObserver((es) => es.forEach((e) => e.target.toggleAttribute("data-seen", e.isIntersecting)), { threshold: 0.2 });
  $("[data-reel]").replaceChildren(...scenes.map((s) => { const a = el("a", { className: "reel-one", href: s.live, target: "_blank", rel: "noopener" }, el("span", { className: "reel-pic" }, el("img", { src: s.picture, alt: "", loading: "lazy", width: 1600, height: 900 }), el("span", { className: "reel-play" }, icon("play"), "Play live")), el("b", { textContent: s.what })); seen.observe(a); return a; }));
}
$("[data-embed]").addEventListener("click", (e) => { const b = e.currentTarget; copy(`<iframe src="${LIVE}/scene?embed=1" title="SISO Background" style="width:100%;height:100vh;border:0"></iframe>`, () => flash(b, "Copied")); });

/* ---------- every piece ---------- */
const FAMILIES = { Islands: ["Floating islands"], City: ["City"], Boats: ["Boats"], Space: ["Space", "Aliens"], Skies: ["Photo art: City plates", "Sky and sea", "Mountains and clouds"], Aircraft: ["Aircraft and missiles"], Effects: ["Effects"], "Photo art": ["Photo art: Cut-outs", "Photo art: Marina (MIT)", "Photo art: Dust (MIT)"], References: ["References: Elements", "References: Whole scene", "References: Sea to space", "References: Brand"], Defence: ["Defence"] };
function collection() {
  const box = $("[data-groups]"), fams = $("[data-fams]"), search = $("[data-search]"); let family = "Islands";
  $("[data-count]").textContent = `${catalog.counts.pieces} pieces, and ${catalog.counts.extras} paintings from the live scene. Press one to see it large and take it.`;
  const lazy = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { lazy.unobserve(e.target); e.target.fill(); } }), { rootMargin: "500px" });
  for (const f of Object.keys(FAMILIES)) fams.append(el("button", { type: "button", className: "k-chip", textContent: f, onclick: () => { family = f; search.value = ""; draw(); } }));
  search.addEventListener("input", draw);

  /** a cut-out, standing on the page's floor; one with a night picture turns to night under the pointer */
  function cut(e, list) {
    const pic = el("span", { className: "cut-pic" }), b = el("button", { type: "button", className: "cut", onclick: () => lookAt.open(e, list, pic.lastElementChild) }, pic, el("span", { textContent: e.name }));
    pic.fill = () => {
      if (e.onBlack) return loadImage(e.src).then((i) => pic.append(lifted(i, e.soft)));
      pic.append(el("img", { className: "cut-day", src: e.src, alt: "", decoding: "async", draggable: false }));
      if (e.hours?.night) b.addEventListener("pointerenter", () => { const n = el("img", { className: "cut-night", src: e.hours.night.src, alt: "", onload: () => (n.dataset.ready = "") }); pic.prepend(n); }, { once: true });
    };
    lazy.observe(pic); return b;
  }
  /** a whole picture; one with several hours runs through them as the pointer crosses it */
  function pane(e, list) {
    const pic = el("span", { className: "pane-pic" }), hour = el("span"), b = el("button", { type: "button", className: "pane", onclick: () => lookAt.open(e, list, pic) }, pic, el("span", { className: "pane-foot" }, e.name, hour));
    pic.fill = () => pic.append(el("img", { src: e.src, alt: "", decoding: "async" }));
    if (e.hourNames.length > 1) {
      hour.textContent = e.hourNames.join(", ");
      b.addEventListener("pointerenter", () => { for (const h of e.hourNames) if (e.hours[h].src !== e.src) pic.append(el("img", { src: e.hours[h].src, alt: "", "data-off": "" })); }, { once: true });
      b.addEventListener("pointermove", (ev) => { const r = b.getBoundingClientRect(), i = clamp(Math.floor(((ev.clientX - r.left) / r.width) * e.hourNames.length), 0, e.hourNames.length - 1), h = e.hourNames[i]; hour.textContent = h; for (const im of pic.children) im.toggleAttribute("data-off", im.getAttribute("src") !== e.hours[h].src); });
      b.addEventListener("pointerleave", () => { hour.textContent = e.hourNames.join(", "); });
    }
    lazy.observe(pic); return b;
  }
  const shapeOf = (es) => { const k = es.filter((e) => e.spec).map((e) => e.spec.kind), most = (n) => k.filter((x) => x === n).length > es.length / 2; return most("isle") ? "isle" : most("tower") ? "tower" : ""; };
  function draw() {
    const q = search.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
    for (const b of fams.children) b.setAttribute("aria-pressed", String(!q && b.textContent === family));
    const groups = catalog.groups.filter((g) => q || FAMILIES[family].includes(g.name)).map((g) => ({ name: g.name, entries: q ? g.entries.filter((e) => words.every((w) => e.find.includes(w))) : g.entries })).filter((g) => g.entries.length);
    groups.sort((a, b) => (q ? 0 : FAMILIES[family].indexOf(a.name) - FAMILIES[family].indexOf(b.name)));
    if (q && groups.length) { const found = groups.splice(0).flatMap((g) => g.entries); groups.push({ name: `${found.length} found`, entries: found }); }
    const all = groups.flatMap((g) => [...g.entries.filter((e) => !e.wide), ...g.entries.filter((e) => e.wide)]);
    box.replaceChildren(...groups.map((g) => {
      const cuts = g.entries.filter((e) => !e.wide), wides = g.entries.filter((e) => e.wide);
      return el("section", { className: "grp" }, el("h3", { textContent: g.name.replace(/^(Photo art|References): /, (_, a) => (a === "References" ? "Reference paintings, " : "Photo art, ")).replace(/, ([A-Z])/, (_, c) => ", " + c.toLowerCase()) }),
        cuts.length ? el("div", { className: "line", "data-shape": q ? "" : /^Mountains/.test(g.name) ? "low" : shapeOf(cuts) }, ...cuts.map((e) => cut(e, all))) : null, wides.length ? el("div", { className: "wide", ...(wides.length % 3 && wides.length < 9 ? { "data-two": "" } : {}) }, ...wides.map((e) => pane(e, all))) : null);
    }));
    if (!groups.length) box.replaceChildren(el("p", { className: "k-empty" }, `Nothing here is called “${search.value.trim()}”.`, el("button", { type: "button", className: "k-btn", "data-size": "s", textContent: "Clear the search", onclick: () => { search.value = ""; draw(); search.focus(); } })));
  }
  draw();
}

const ready = loadCatalog().then((c) => { catalog = c; reel(c.scenes); collection(); picked.list(); }).catch((e) => { console.warn(e); $("[data-groups]").replaceChildren(el("p", { className: "k-empty", textContent: "The list of pieces would not load. Reload the page to try again." })); });
picked.list();
if (S0) { dirty = true; }
addEventListener("hashchange", () => { if (/^#w=/.test(location.hash)) location.reload(); });   // a scene pasted into an open page
window.__world = world;
