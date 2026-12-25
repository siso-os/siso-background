// strike: up in space, an enemy wing holds station over the planet and a SISO rocket comes up through it. Its
// warheads split off and take the ships one by one (a white flash, a fireball, a spray of fragments, the wreck
// tumbling away); the rocket itself goes into the command ship last, and the biggest blast of the loop lights the sky.
// The story plays it where the rocket it follows up comes out (src/story/script.js), and there the rocket itself
// splits: its warheads come off it together up among the wing, spread out round it, and light one by one (the launch
// hides the rocket from its split). The random director may also pick it on the space track, rarely; its warheads come
// up from below the frame.

import { lerp, smooth, missile, blast, flush, bez3 } from './_war.js';
import { LEVELS, D, VIEW_H, HORIZON } from '../engine/view.js';
import { rocketAt } from './launch.js';

const N = 6;                       // ships in the wing, the last one the command ship
const SY = LEVELS[2];              // the space view's camera y
const yAt = (f, z) => SY + ((f - HORIZON) * VIEW_H - D(z)) / z;   // world y that sits at screen fraction f there

export default {
  id: 'strike',
  title: 'Space strike',
  about: 'An enemy wing holds over the planet; a SISO rocket comes up through it, its warheads take the ships one by one and the rocket hits the command ship.',
  track: 'space',
  dur: 18,
  weight: 1,
  war: false,          // the space track has no war slots (src/engine/director.js TRACKS); it plays as a calm pick there
  plan(r, { t0, autoX, story, event }) {
    if (!story && r() < 0.8) return null;   // rare in the open world: about one space slot in sixteen
    const cx = autoX(t0 + 6);
    // the rocket it splits off, when the story has one: the bus at its nose at the split, and the rocket's heading
    const L = event ? event('launch') : null;
    let bus = null;
    if (L && L.split != null) {
      const R = rocketAt(L, L.t0 + L.split), hx = Math.sin(R.rot), hy = -Math.cos(R.rot);
      bus = { t: L.t0 + L.split - t0, p: [R.nx - hx * 40, R.ny - hy * 40, R.z], hx, hy };
    }
    const late = bus ? Math.max(0, bus.t + 1.3) : 0;   // the first warhead lights 1.2 s or more after the split
    const ships = [];
    for (let k = 0; k < N; k++) {
      const boss = k === N - 1;
      const z = boss ? 0.78 : [0.7, 0.82, 0.66, 0.74, 0.86][k];
      const f = boss ? 0.42 : r.range(0.22, 0.6);
      const x = cx + (boss ? 120 : (k - 2) * r.range(260, 360) + r.range(-60, 60)) / z;
      // when it is hit: the escorts 2.4 to 8 s in, the command ship last
      const hit = late + (boss ? 10.5 : 2.4 + k * 1.3 + r.range(-0.3, 0.3));
      const sh = { x, y: yAt(f, z), z, s: boss ? 1.5 : r.range(0.62, 0.8), hit, flip: r() < 0.3, vx: r.range(-14, 14), spin: r.range(-0.9, 0.9), seed: k, boss };
      sh.fl = boss ? 4.2 : 2.2;
      // off the bus: each warhead drifts out on its own line, fanned round the rocket's heading, to where it lights
      if (bus) {
        const a = Math.atan2(bus.hy, bus.hx) + (boss ? 0 : (k - 2) * 0.55 + r.range(-0.15, 0.15)), d = boss ? 160 : r.range(180, 260);
        sh.off = [bus.p[0] + Math.cos(a) * d, bus.p[1] + Math.sin(a) * d, bus.p[2]];
      }
      ships.push(sh);
    }
    // where the warheads come up from: below the frame, left of the middle (the rocket's own path)
    const from = [cx - 700, SY + 900, 0.9];
    return { cx, ships, from, bus, seed: r.int(0, 99) };
  },
  states() { return []; },
  items(ev, t, L, view) {
    const u = t - ev.t0, out = [], lights = [], flashes = [];
    const bus = ev.bus;
    if (bus) {
      // the split: a flash at the rocket's nose and its light
      const db = u - bus.t;
      if (db >= 0 && db < 0.8) out.push({ id: 'fx.flash', x: bus.p[0], y: bus.p[1] + 120 * 0.9, z: bus.p[2] + 0.002, s: 1, state: 'flash', p: db / 0.8, seed: 1, kind: 'fx', extra: { size: 0.9 } });
      if (db >= 0 && db < 1.8) lights.push({ x: bus.p[0], y: bus.p[1], z: bus.p[2], r: 420, c: [190, 215, 255], a: 1.4 * Math.exp(-db * 2.2), water: false });
    }
    for (const sh of ev.ships) {
      const du = u - sh.hit;
      const bob = Math.sin(u * 0.7 + sh.seed) * 6;
      const x = sh.x + sh.vx * u, y = sh.y + bob;
      if (du < 0) {
        // holding station; the escorts open up on the incoming rocket in the last seconds before they are hit
        const firing = u > 0.8 && du > -1.6 && !sh.boss;
        out.push({ id: 'space.attack-ship', x, y, z: sh.z, s: sh.s, state: firing ? 'fire' : 'idle', flip: sh.flip, seed: sh.seed, kind: 'space', rot: 0.04 * Math.sin(u * 0.5 + sh.seed) });
        lights.push({ x, y, z: sh.z, r: 60 * sh.s, c: [255, 120, 80], a: 0.35, water: false });
        // its warhead coming in: lit where it drifted to off the bus (or from below the frame), curving into it
        // the warheads big enough to read against the ships (a 0.9 warhead was a few pixels at the laptop's size)
        const tl = sh.hit - sh.fl, to = [x, y - 20 * sh.s, sh.z + 0.002], s = sh.boss ? 3 : 2;
        if (bus && u >= bus.t && u < tl) {
          // pushed out from the bus on a puff of gas, slowing as it goes, its running light on
          const p0 = bus.p, p1 = sh.off;
          missile(out, { path: (f) => [lerp(p0[0], p1[0], f), lerp(p0[1], p1[1], f), p0[2]], ease: (f) => 1 - (1 - f) ** 2, t0: ev.t0 + bus.t, t1: ev.t0 + Math.min(tl, bus.t + 2.2), stop: ev.t0 + tl, t, state: 'siso', s, view, back: 0.5, len: 160, trail: 'siso', seed: sh.seed, lights, glow: 0.8 });
        }
        if (u >= tl) {
          const from = bus ? sh.off : ev.from;
          const c1 = bus ? [from[0] + bus.hx * 260, from[1] + bus.hy * 260, from[2]] : [ev.from[0] + (sh.x - ev.from[0]) * 0.2, ev.from[1] - 500, ev.from[2]];
          const c2 = bus ? [lerp(from[0], to[0], 0.55), to[1] + 260, sh.z] : [to[0] - 260, to[1] + 420, sh.z];
          missile(out, { path: (f) => bez3(from, c1, c2, to, f), t0: ev.t0 + tl, t1: ev.t0 + sh.hit, t, state: 'siso', s, view, back: 1.4, len: 520, ts: 1.6, seed: sh.seed, lights, glow: 1.6 });
        }
        continue;
      }
      // hit: a flash, a fireball, fragments; the wreck tumbles away and fades
      const size = sh.boss ? 1.5 : 0.62;
      blast(out, lights, flashes, { x, y, z: sh.z + 0.002, th: ev.t0 + sh.hit, t, size, state: 'air', seed: sh.seed, sky: sh.boss ? 1 : 0.25, light: sh.boss ? 2 : 1, colour: [255, 190, 130] });
      if (du < 3) out.push({ id: 'fx.debris', x, y: y + 20, z: sh.z + 0.003, s: sh.boss ? 1.2 : 0.6, state: 'burst', p: du / 3, seed: sh.seed, kind: 'fx', extra: { size: sh.boss ? 1.6 : 0.8 } });
      if (sh.boss && du < 2.2) out.push({ id: 'fx.fireball', x, y: y + 60, z: sh.z + 0.004, s: 2.4, state: 'burst', p: du / 2.2, seed: 3, kind: 'fx' });
      const fade = 1 - smooth(1.2, 6, du);
      if (!sh.boss && fade > 0.02) {
        // the wreck: the ship turning over and falling away, dimmer as it goes
        out.push({ id: 'space.attack-ship', x: x + sh.vx * du * 3, y: y + 22 * du * du, z: sh.z - 0.001, s: sh.s * (1 - 0.15 * smooth(0, 6, du)), state: 'idle', flip: sh.flip, seed: sh.seed, kind: 'space', rot: sh.spin * du, alpha: fade });
      }
      if (du < 1.4) lights.push({ x, y, z: sh.z, r: sh.boss ? 900 : 300, c: [255, 210, 170], a: (sh.boss ? 1.6 : 0.9) * Math.exp(-du * 2.2), water: false });
    }
    // the command ship's shockwave ring: a thin bright ring growing and fading
    const boss = ev.ships[N - 1], db = u - boss.hit;
    if (db >= 0 && db < 2.4) {
      const bx = boss.x + boss.vx * u, by = boss.y;
      out.push({
        overlay: true, z: boss.z + 0.01,
        draw(ctx, v) {
          const X = v.sx(bx, boss.z), Y = v.sy(by, boss.z), R = v.k * boss.z * (60 + 900 * smooth(0, 2.4, db) ** 0.6);
          const a = 0.55 * (1 - smooth(0.2, 2.4, db));
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineWidth = Math.max(1, v.k * 10 * (1 - db / 2.4));
          ctx.strokeStyle = `rgba(255, 220, 180, ${a})`;
          ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.32, -0.08, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        },
      });
    }
    return flush(out, lights, flashes);
  },
};
