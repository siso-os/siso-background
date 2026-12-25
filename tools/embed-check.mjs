#!/usr/bin/env node
// The finish line for ?embed=1, the scene as a live background in another app's frame (T3 Code's theme backgroundPage):
//   node tools/embed-check.mjs
// In headless Chromium at devicePixelRatio 2, tools/embed-host.html loads the scene in two sandboxed frames, one from
// its own origin and one from another, the way T3 Code does. Both must post { type: 't3-background-page', state:
// 'ready' }; every canvas must be the window's size times devicePixelRatio; the hint, story bar and asset link must not
// show; it must draw while running, stop while the parent says paused (and only the parent may say so), and draw
// again after running. The last line is PASS or FAIL.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { withServer, ROOT } from './chrome.mjs';

const W = 800, H = 500, DPR = 2;
const problems = [];
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

// Real time, not --virtual-time-budget: the frame counts are about time passing. Chromium's DevTools socket waits for
// the host page's result.
async function hostResult(url) {
  const dir = path.join(ROOT, '.chrome-' + process.pid);
  const proc = spawn(process.env.CHROME || 'chromium', ['--headless=new', '--hide-scrollbars', '--no-first-run',
    '--no-default-browser-check', '--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--disable-extensions', `--user-data-dir=${dir}`, '--remote-debugging-port=0',
    `--window-size=${W},${H}`, `--force-device-scale-factor=${DPR}`, url], { stdio: 'ignore' });
  try {
    let port = null;
    for (let i = 0; i < 100 && !port; i++) {
      await wait(100);
      try { port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {}
    }
    if (!port) throw new Error('Chromium did not open its DevTools port');
    let target = null;
    for (let i = 0; i < 50 && !target; i++) {
      target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page' && t.url.includes('embed-host'));
      if (!target) await wait(100);
    }
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    // The page may still be loading when it is found: evaluate again while its context is replaced.
    let id = 0;
    const evaluate = (expression) => new Promise((res) => {
      const my = ++id;
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === my) res(d); };
      ws.send(JSON.stringify({ id: my, method: 'Runtime.evaluate', params: { awaitPromise: true, returnByValue: true, expression } }));
    });
    const result = async () => {
      for (let i = 0; i < 50; i++) {
        const d = await evaluate(`new Promise((res) => { const t = setInterval(() => { const r = document.getElementById('result'); if (r && r.textContent) { clearInterval(t); res(r.textContent); } }, 100); })`);
        if (!d.error || !/context/i.test(d.error.message)) return d;
        await wait(200);
      }
      return null;
    };
    const reply = result();
    const d = await Promise.race([reply, wait(170000).then(() => null)]);
    ws.close();
    if (!(d && d.result && d.result.result && typeof d.result.result.value === 'string')) console.log('devtools: ' + JSON.stringify(d).slice(0, 400));
    return d && d.result && d.result.result ? d.result.result.value : null;
  } finally {
    proc.kill('SIGTERM');
    await wait(300);
    execFileSync('rm', ['-rf', dir]);
  }
}

const text = await withServer((base) => hostResult(`${base}/tools/embed-host.html`));
let r = null;
try { r = JSON.parse(text); } catch {}
if (!r || typeof r !== 'object') problems.push('embed-host.html did not finish: ' + String(text).slice(0, 200));

if (r) {
  problems.push(...r.problems);
  for (const k of ['same', 'cross']) if (!r.ready[k]) problems.push(`the ${k}-origin frame never posted ready`);
  if (r.size) {
    const [w, h] = r.size.inner, want = [Math.round(w * r.size.dpr), Math.round(h * r.size.dpr)];
    if (r.size.dpr !== DPR) problems.push(`devicePixelRatio is ${r.size.dpr}, not ${DPR}`);
    for (const [id, got] of Object.entries(r.size.canvases)) {
      if (got[0] !== want[0] || got[1] !== want[1]) problems.push(`#${id} is ${got.join('x')}, not ${want.join('x')} (window x devicePixelRatio)`);
    }
    if (Object.keys(r.size.canvases).length !== 5) problems.push(`${Object.keys(r.size.canvases).length} canvases, not 5`);
  }
  if (r.hidden && r.hidden.length !== 3) problems.push(`shown in a host's frame: ${['hint', 'story', 'assets'].filter((x) => !r.hidden.includes(x)).join(', ')}`);
  if (r.errors && r.errors.length) problems.push('errors: ' + r.errors.join(' | '));
  if (r.frames) {
    if (!r.frames.running) problems.push('drew no frames while running');
    if (!r.frames.ignored) problems.push('stopped drawing when a page other than its parent said paused');
    if (r.frames.paused !== 0) problems.push(`drew ${r.frames.paused} frames in 3 s while paused`);
    if (!r.frames.resumed) problems.push('drew no frames after running again');
  } else if (r.ready.same) problems.push('no frame counts');
  console.log(JSON.stringify({ ready: r.ready, size: r.size, frames: r.frames }));
}
for (const p of problems) console.log('  ' + p);
console.log(problems.length ? 'FAIL' : 'PASS');
process.exit(problems.length ? 1 : 0);
