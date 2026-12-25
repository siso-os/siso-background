// flyby: two to four jets cross high in formation, laying contrails that hang, widen and fade behind them. A SISO
// wing on the hunt (the story's, and some of the random director's) meets a line of enemy drones coming the other way:
// each jet puts a missile off its rail into one, which bursts and falls burning, so the pass reads as an action.

import { smooth, bez2, missile, blast, flush } from './_war.js';

const JS = 2.4;          // the jets' scale (they were 1: a 40-unit fighter was a speck at the laptop's size)
const DS = 2.2;          // the drones'
const FIRE = 1.4;        // the jet's own fire animation: the missile drops off the rail and lights
const FLY = 1.6;         // then its flight to the drone
const LEAD = 1.0;        // the hit comes this long before the jet would reach the drone, so the jet flies on through it

export default {
  id: 'flyby',
  title: 'Jet flyby',
  about: 'Two to four jets cross high in formation with contrails; a SISO wing on the hunt shoots down a line of enemy drones coming the other way.',
  dur: 18,
  weight: 2,
  where: null,
  plan(r, { x0 }) {
    const dir = r() < 0.5 ? 1 : -1;
    const n = r.int(2, 4);
    const enemy = r() < 0.3;
    return {
      dir, n, enemy,
      z: r.range(0.82, 0.95),
      y: -r.range(430, 600),             // high, but inside the frame at the 1.25 zoom (760 to 940 went off the top)
      v: r.range(480, 560),
      start: x0 - dir * 2600,
      climb: r.range(-12, 12),          // u/s, a gentle climb or descent
      seeds: Array.from({ length: n }, () => r.int(0, 9)),
      hunt: !enemy && r() < 0.7,
      meet: r.range(4.6, 6),              // s: when the lead meets its drone (the jets cross the middle at about 5)
      // the drones: each a little above or below its jet's line, met a little after the one before, at its own speed
      prey: Array.from({ length: 4 }, (_, k) => ({ dy: r.range(-60, 40), gap: k * r.range(0.7, 1), vd: r.range(70, 110), seed: r.int(0, 3) })),
    };
  },
  items(ev, t) {
    const u = t - ev.t0;
    const out = [], lights = [], flashes = [];
    const id = ev.enemy ? 'air.jet-enemy' : 'air.jet-siso';
    const jet = (j, uu) => {
      // an echelon: each wingman a little behind and below the one before
      const back = j * 46 * JS * 0.8, down = j * 14 * JS * 0.8 * (j % 2 ? 1 : -0.6);
      return { x: ev.start + ev.dir * (ev.v * uu - back), y: ev.y + down + ev.climb * uu, back };
    };
    // the hunt: drone j flies the other way along its jet's line and the two would pass at tm; the jet fires first and
    // the missile meets the drone LEAD seconds short of that. Solved here from the event's own start, speed and
    // direction (the story sets those after the plan).
    const hunt = ev.hunt && !ev.enemy ? ev.prey.slice(0, ev.n) : [];
    const kills = hunt.map((d, j) => {
      const tm = ev.meet + d.gap, xm = jet(j, tm).x;
      const dx = (uu) => xm - ev.dir * d.vd * (uu - tm);
      const th = tm - LEAD, ts = th - FLY, tf = ts - FIRE * 0.55;
      return { d, j, dx, tf, ts, th, y: jet(j, tm).y + d.dy };
    });
    for (let j = 0; j < ev.n; j++) {
      const { x, y } = jet(j, u);
      const lag = (j * 46 * JS * 0.8) / ev.v;
      const tail = Math.min(7, u - lag);
      if (tail > 0) {
        // the contrail, in the jet's frame: older points behind, sagging and drifting a little
        const pts = [];
        for (let k = 12; k >= 0; k--) {
          const tau = (k / 12) * tail;
          pts.push([-ev.v * tau, -ev.climb * tau + tau * tau * 0.35]);
        }
        out.push({ id: 'fx.trail', x: x - ev.dir * 14 * JS, y, z: ev.z - 0.002, s: 1, flip: ev.dir < 0, kind: 'fx', extra: { points: pts, kind: 'contrail', width: 2.2 * JS * 0.6 } });
      }
      const k = kills[j];
      const firing = k && u >= k.tf && u < k.tf + FIRE;
      out.push({ id, x, y, z: ev.z, s: JS, flip: ev.dir < 0, seed: ev.seeds[j], state: firing ? 'fire' : 'idle', p: firing ? (u - k.tf) / FIRE : 0, kind: 'air' });
      lights.push({ x: x - ev.dir * 20 * JS, y, z: ev.z, r: 30 * JS, c: [150, 190, 255], a: 0.35, water: false });
    }
    for (const k of kills) {
      const { d, j } = k;
      const du = u - k.th;
      // the drone: on its line until the hit, then a burning wreck dropping away and fading
      if (du < 0) {
        const x = k.dx(u), y = k.y + Math.sin(u * 2.1 + j) * 4;
        out.push({ id: 'air.drone', x, y, z: ev.z + 0.004, s: DS, flip: ev.dir > 0, seed: d.seed, state: 'idle', kind: 'air' });
        lights.push({ x, y, z: ev.z, r: 24 * DS, c: [255, 90, 60], a: 0.3, water: false });
      } else if (du < 3.5) {
        const x = k.dx(k.th) - ev.dir * d.vd * 0.5 * du, y = k.y + 40 * du * du;
        out.push({ id: 'air.drone', x, y, z: ev.z + 0.004, s: DS, flip: ev.dir > 0, seed: d.seed, state: 'idle', kind: 'air', rot: (ev.dir > 0 ? -1 : 1) * 1.4 * du, alpha: 1 - smooth(1.5, 3.5, du) });
        if (du > 0.25) out.push({ id: 'fx.fire', x, y, z: ev.z + 0.005, s: 0.5 * (1 - smooth(2, 3.5, du)), state: 'burn', seed: d.seed, kind: 'fx', extra: { w: 18, wind: 0.8 } });
      }
      // the missile: off the rail at the end of the jet's fire animation, curving onto where the drone will be
      const ts = k.ts;
      if (u >= ts && u < k.th + 1.2) {
        const a = jet(j, ts), end = [k.dx(k.th), k.y, ev.z + 0.003];
        const from = [a.x + ev.dir * 6 * JS, a.y + 4 * JS, ev.z + 0.003];
        const mid = [from[0] + ev.dir * Math.abs(end[0] - from[0]) * 0.55, from[1] + 30 + (end[1] - from[1]) * 0.2, ev.z + 0.003];
        missile(out, { path: (f) => bez2(from, mid, end, f), t0: ev.t0 + ts, t1: ev.t0 + k.th, linger: 1.2, t, state: 'siso', s: 0.9, back: 0.8, len: 360, wind: 3, seed: d.seed, lights });
      }
      blast(out, lights, flashes, { x: k.dx(k.th), y: k.y + 170 * 0.42, z: ev.z + 0.006, th: ev.t0 + k.th, t, size: 0.42, state: 'air', seed: d.seed + j, sky: 0.12, light: 0.8 });
    }
    return hunt.length ? flush(out, lights, flashes) : out.filter((it) => !it.water);
  },
};
