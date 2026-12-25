#!/usr/bin/env node
// node tools/keep.mjs [img] [chapters]
// Git doesn't hold the painted art (img/, built by tools/art.py from the art releases) or the T3 chapters (chapters/,
// cut by tools/cut.py from a film). This fetches the ones the live site has, so a fresh checkout publishes them again.
// Every file its index names must arrive as a picture, and a chapter must match its checksum. Last line: PASS or FAIL.
import { createHash } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const LIVE = 'https://background.sisolabs.space/';
const FILES = {
  img: (index) => Object.keys(index.img).map((name) => ({ file: `${name}.webp` })),
  chapters: (index) => index.chapters.map((c) => ({ file: c.image, sha256: c.sha256 })),
};

async function get(file, type) {
  for (let go = 1; ; go++) {
    const r = await fetch(LIVE + file).catch((cause) => ({ ok: false, status: cause.message }));
    if (r.ok && r.headers.get('content-type')?.startsWith(type)) return Buffer.from(await r.arrayBuffer());
    if (go === 5) throw new Error(`${file} answered ${r.status}`);
    await new Promise((done) => setTimeout(done, go * 1000));
  }
}

async function keep(dir) {
  const tmp = path.join(ROOT, `${dir}.part`), index = await get(`${dir}/index.json`, 'application/json');
  await rm(tmp, { recursive: true, force: true });
  await mkdir(tmp, { recursive: true });
  const todo = FILES[dir](JSON.parse(index)), count = todo.length;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let f; (f = todo.pop()); ) {
      const body = await get(`${dir}/${f.file}`, 'image/');
      if (f.sha256 && createHash('sha256').update(body).digest('hex') !== f.sha256) throw new Error(`${dir}/${f.file} isn't the file its index names`);
      await writeFile(path.join(tmp, path.basename(f.file)), body);
    }
  }));
  await writeFile(path.join(tmp, 'index.json'), index);
  await rm(path.join(ROOT, dir), { recursive: true, force: true });
  await rename(tmp, path.join(ROOT, dir));
  console.log(`${dir}/: ${count} pictures, as they are on ${LIVE}`);
}

const asked = process.argv.slice(2), dirs = asked.length ? asked : Object.keys(FILES);
try {
  for (const dir of dirs) {
    if (!FILES[dir]) throw new Error(`${dir}: only ${Object.keys(FILES).join(' and ')} are kept`);
    await keep(dir);
  }
  console.log('PASS');
} catch (e) {
  console.error(e.message);
  console.log('FAIL');
  process.exit(1);
}
