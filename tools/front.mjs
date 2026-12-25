#!/usr/bin/env node
// node tools/front.mjs [site dir]
// Puts the front page into a built site: front/ at the root, the kit from packages/ui, and pic/, the pictures it shows,
// made from what the site already holds (img/, stills/, art/, refs/) no larger than the page draws them. Fails when a
// picture the page's lists name has no source, or when a coded piece is not in the lists. Needs ImageMagick 7 (magick).
// Last line: PASS or FAIL.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT } from './chrome.mjs';

const SITE = path.resolve(process.argv[2] || path.join(ROOT, 'site')), FRONT = path.join(ROOT, 'front'), KIT = path.resolve(ROOT, '../../packages/ui/kit');
const LONGEST = 1600, problems = [], read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const pieces = read(path.join(FRONT, 'data/pieces.json')), more = read(path.join(FRONT, 'data/more.json')), stills = read(path.join(SITE, 'stills/index.json'));
const made = new Map(stills.assets.map((a) => [a.id, a]));

const still = (id) => { const a = made.get(id), f = a && a.files[a.states[0]]; return f && `stills/${f.day || f.night}.webp`; };
const painted = (pic) => `img/${path.basename(pic, '.webp').replace(/^painted-/, '')}.webp`;
const from = new Map();                                            // the page's picture -> the site's file
for (const p of pieces) {
  from.set(p.picture, p.kind === 'code' ? still(p.id) : p.id);
  if (p.paintedPicture) from.set(p.paintedPicture, painted(p.paintedPicture));
}
for (const x of more.paintedExtras) from.set(x.picture, painted(x.picture));
for (const s of more.sceneShots) from.set(s.picture, path.join(FRONT, 'scenes', path.basename(s.picture).replace('scene-', '')));

const listed = new Set(pieces.map((p) => p.id));
for (const id of made.keys()) if (!listed.has(id)) problems.push(`${id} is painted but not in front/data/pieces.json`);

fs.cpSync(FRONT, SITE, { recursive: true, filter: (f) => path.basename(f) !== 'scenes' });
fs.mkdirSync(path.join(SITE, 'kit'), { recursive: true });
for (const f of ['siso.css', 'siso.js']) fs.copyFileSync(path.join(KIT, f), path.join(SITE, 'kit', f));
fs.mkdirSync(path.join(SITE, 'pic'), { recursive: true });

const run = promisify(execFile), todo = [...from];
await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, async () => {
  for (let job; (job = todo.shift());) {
    const [pic, src] = job, file = src && path.resolve(SITE, src);
    if (!file || !fs.existsSync(file)) { problems.push(`${pic}: no ${src || 'source'}`); continue; }
    await run('magick', [file, '-resize', `${LONGEST}x${LONGEST}>`, '-quality', '80', '-define', 'webp:alpha-quality=90', path.join(SITE, pic)]).catch((e) => problems.push(`${pic}: ${e.message}`));
  }
}));

const size = fs.readdirSync(path.join(SITE, 'pic')).reduce((n, f) => n + fs.statSync(path.join(SITE, 'pic', f)).size, 0);
for (const p of problems) console.log(p);
console.log(`${from.size} pictures, ${(size / 1e6).toFixed(1)} MB -> ${path.relative(process.cwd(), path.join(SITE, 'pic'))}`);
console.log(problems.length ? `FAIL (${problems.length})` : 'PASS');
process.exit(problems.length ? 1 : 0);
