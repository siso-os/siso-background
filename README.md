<a href="https://background.sisolabs.space/scene"><img src="media/hero.webp" alt="SISO Background: a SISO rocket climbs out of the burning bay, the camera rides it to orbit, an enemy wing is torn apart and an island comes down on the city" width="100%"></a>

<h1 align="center">SISO Background</h1>

<p align="center"><b>A living sky war, painted and played live in the browser.</b><br>
Floating islands, a city under siege, rockets to orbit and alien palaces: one endless scene that tells its own story,
and hands you the camera whenever you want it.</p>

<p align="center">
  <a href="https://background.sisolabs.space/scene"><b>Play the scene</b></a> ·
  <a href="https://background.sisolabs.space">Build your own</a> ·
  <a href="https://background.sisolabs.space/pieces">Every asset, broken down</a> ·
  <a href="#run-it">Run it</a> ·
  MIT
</p>

No video: every frame is drawn live by Canvas 2D and a WebGL2 sky, from a seeded world. About 80 assets are written
in code, and 108 paintings (most graded for day, dusk and night, 209 images) draw over them in black and ember, with
the SISO lion crest on the home island. Time is the only state, so any second of the scene looks the same on every
machine.

<!-- siso-bigger:start siso-background. Written by bigger.py from bigger.json in SISO's platform repo. Edit it there, not here. -->
## Quick start

| | Background |
|---|---|
| **Try it** | [Play the live scene](https://background.sisolabs.space/scene) · [Every asset](https://background.sisolabs.space/) |
| **Today** | A living sky war drawn in code: 15 scenes that run by themselves, and about 80 pieces you can take apart. |
| **Where it fits** | An experiment. Nothing else we make depends on it. See it at work in [Agency OS](https://agency-os.sisolabs.space/) ([sample agency](https://business-os-kit.siso-show.pages.dev/workspace?as=agency)). |
| **The main repos** | [Bedrock](https://github.com/siso-os/siso-ecosystem) · [Bedrock Machine](https://github.com/siso-os/siso-disk-os) · [Agency OS](https://agency-os.sisolabs.space/) · [Agent OS](https://github.com/siso-os/agent-os) · [Great Library](https://github.com/siso-os/great-library) |

### The bigger picture

<a href="https://www.sisolabs.space/ecosystem/zoom/#siso-background"><picture><source media="(max-width: 600px)" srcset="https://www.sisolabs.space/ecosystem/zoom/siso-background-phone.svg"><img src="https://www.sisolabs.space/ecosystem/zoom/siso-background.svg" width="820" alt="A slow zoom out from Background, to the part of SISO it belongs to, to the whole of SISO, to every kind of business."></picture></a>

Agents are going to run a lot of the world's businesses. They'll need software that's right, tools they can trust, and somewhere to look things up. We build those parts, in the open where we can, and each one makes the others better. The aim: any business says how it works, and gets a system of its own.

| Direction | Background |
|---|---|
| **At 100 times the size** | Whole worlds made by agents, with every island, ship and sky free to take. |
| **The impossible job** | If you can picture a place, an agent can build it, and you can fly around inside. |

The two rows above are where we're heading, not what it does yet. [Agency OS](https://agency-os.sisolabs.space/) · [See how all the parts fit together](https://www.sisolabs.space/ecosystem/).
<!-- siso-bigger:end -->

## The story

Left alone, the scene plays a 5½-minute loop: 15 beats, one after another. The camera flies itself and the hour
turns from golden hour to night. The bar along the bottom shows where you are, and you can jump to any beat.

<table>
<tr>
<td width="50%"><img src="media/beats/03-raid.webp" alt="Raid: missiles from the enemy island land in the city"><br><b>3. Raid.</b> The enemy island fires two ripples of missiles into the city.</td>
<td width="50%"><img src="media/beats/05-hellfire.webp" alt="Hellfire: a sheet of missiles over the city"><br><b>5. Hellfire.</b> A sheet of a hundred missiles rolls across the city.</td>
</tr>
<tr>
<td><img src="media/beats/06-launch.webp" alt="Launch: the camera rides a SISO rocket up out of the atmosphere"><br><b>6. Launch.</b> A rocket lifts off from the quay, and the camera rides it all the way up.</td>
<td><img src="media/beats/07-strike.webp" alt="Strike: warheads tear an enemy wing apart over the planet"><br><b>7. Strike.</b> In orbit, its warheads take an enemy wing apart.</td>
</tr>
<tr>
<td><img src="media/beats/10-island-fall.webp" alt="Island fall: a burning enemy island comes down on the city"><br><b>10. Island fall.</b> SISO jets knock out the island's engines, and it comes down on the city.</td>
<td><img src="media/beats/15-tower-hellfire.webp" alt="Tower hellfire: the SISO tower's swarm hits the new island"><br><b>15. Tower hellfire.</b> The tower hits the new island with everything it has. Then it all starts again.</td>
</tr>
</table>

<details><summary>All 15 beats</summary>

| # | Beat | What happens |
|---|---|---|
| 1 | Across the cities | The neon district, the desert town, then the SISO home bay |
| 2 | The tower | A quiet minute at the SISO tower; a police boat runs down a smuggler |
| 3 | Raid | The enemy island fires two ripples of missiles into the city |
| 4 | Rebuild | Cranes come up out of the rubble and the blocks go back up |
| 5 | Hellfire | A sheet of a hundred missiles rolls across the city |
| 6 | Launch | A rocket lifts off from the quay; the camera rides it up |
| 7 | Strike | In orbit, its warheads take an enemy wing apart |
| 8 | Back down | The enemy opens up on the tower; the shield takes it |
| 9 | Tower barrage | The tower answers with a swarm from its ports |
| 10 | Island fall | SISO jets knock out the island's engines; it comes down on the city |
| 11 | On the floor | Smoke over the flattened blocks |
| 12 | Respawn | The city builds itself back; a new island is lowered in |
| 13 | Jets | A SISO wing sweeps the bay |
| 14 | Across to the tower | Back along the city to the tower |
| 15 | Tower hellfire | The tower hits the new island with everything; then round again |

The script is [`src/story/script.js`](src/story/script.js): when each event fires, where the camera goes and what
it follows. `?story=0` turns the story off and gives you the open world instead, with random events along an endless
coast.
</details>

## Take the camera

| Key | Does |
|---|---|
| <kbd>Shift</kbd>+<kbd>A</kbd> / <kbd>Shift</kbd>+<kbd>D</kbd> (or the arrows) | Fly left and right; hold to go faster |
| <kbd>Shift</kbd>+<kbd>W</kbd> / <kbd>Shift</kbd>+<kbd>S</kbd> | Climb above the clouds and on to space, then come back down |
| <kbd>[</kbd> / <kbd>]</kbd> | Previous or next beat of the story |
| Drag, swipe | The same on a phone |

Let go, and 15 seconds later the camera eases back onto the story.

## Every asset, broken down

<a href="https://background.sisolabs.space/pieces"><img src="media/breakdown.webp" alt="The breakdown page: every asset as a still on black, by family" width="100%"></a>

[background.sisolabs.space](https://background.sisolabs.space) shows every piece on black, by family: skies,
mountains, islands, cities, boats, aircraft, defences, effects, space and aliens. Click one to flip through them
all, in every state and at day or night.

## As a desktop background

The story is also cut into six chapters, published beside the scene at
[background.sisolabs.space/chapters/](https://background.sisolabs.space/chapters/index.json): each an animated WebP
of about a minute that plays once and holds its last frame, with an `index.json` that lists them in order with their
sha256. We play one as our [T3 Code](https://github.com/pingdotgg/t3code) background every 20 minutes, between other
scenes; anything that can show an image can play them.

## How it's built

- `front/` is the site's front page: one living world to turn the sun in and build in, then every piece. `tools/front.mjs`
  makes its pictures from the stills and the painted art; a new asset gets a row in `front/data/pieces.json`.
- `index.html` is the scene, `breakdown.html` is every asset as stills on black (`node tools/stills.mjs` paints
  them; they aren't committed), and `assets.html` is the older live gallery.
- `CONTRACT.md` says how every piece is made; read it before you add one. `ASSETS.md` lists every asset, its states
  and its file.
- `src/core/`: light, paint and seeded randomness, shared by every asset.
- `src/assets/<family>/`: one file per asset. `src/assets/registry.js` lists them all.
- `src/engine/`: the camera, the world, the director that schedules the random events, and the WebGL sky and sea.
- `src/events/`: one file per event (patrols, flybys, the wars). `src/events/README.md` says how to add one.
- `src/story/`: the story loop: the script and the director that plays it.
- `art/map.json`: which painted image draws which asset, in which state and light. `tools/art.py` builds them into
  `img/` from the art releases, and `src/core/sprites.js` draws them. `img/` isn't in git: without it, or with
  `?art=0`, every asset draws its coded art.
- `refs/`: the reference paintings the assets are matched to. The rest of `art/` is the earlier photo art, kept as
  references.
- `media/`: the pictures in this README, filmed from the scene with `tools/film.mjs` and cut with `tools/cut.py`.
- `rounds/<name>/`: each build round's reasoning and before/after shots.

## Run it

`python3 tools/serve.py 8765`, then open http://127.0.0.1:8765/.

Query options:

| Option | Does |
|---|---|
| `?beat=10` | Start at a beat |
| `?story=0` | The open world |
| `?h=21` | Start at 9 pm (the open world) |
| `?zoom=1` | Show the whole width (1.25 by default) |
| `?stats=1` | Show frame times |
| `?art=0` | Only the coded art, no painted images |
| `?grade=blue` | The earlier blue night instead of black and ember |
| `&freeze=1&t=30` | Hold one moment |
| `&events=hellfire` | Play only that event |
| `&y=-6900` | Start in space |
| `?embed=1` | A live background in another app's frame, such as T3 Code's theme `backgroundPage`: every pixel the screen has, no controls; it posts `ready` to its parent and pauses when told |

Check it. Each check prints PASS or FAIL last, and they need Chromium and ImageMagick:

- `node tools/story-check.mjs`: the story's events plan and land on screen, and every beat draws.
- `node tools/check.mjs`: every asset.
- `node tools/engine-check.mjs`, `node tools/events-check.mjs` and `node tools/gallery-check.mjs`.
- `node tools/perf.mjs`: frame times; FAIL on a stall.
- `node tools/embed-check.mjs`: `?embed=1` in a sandboxed frame from another origin says ready, draws at the window's
  size times devicePixelRatio, shows no controls, and stops while its parent says paused.
- `node tools/clean-check.mjs`: fails if any file names a path on someone's own machine, because this folder is
  published as it is.

Film it: `node tools/film.mjs FILM/a --from 0 --to 330 --fps 8 --size 960x540` writes the frames of any stretch of
the story (split the loop into parts and run them side by side; a rerun picks up where it stopped). Then
`python3 tools/cut.py FILM` cuts them into this README's media and the desktop chapters.

Film it as a video, for a background that plays where the live scene is too heavy (on an M1 the scene took T3 to
28 fps and held each keystroke about 50 ms; a VP9 film plays on the chip's video decoder instead):
`node tools/film.mjs FILM/a --from 0 --to 110 --fps 30 --size 1280x800 --scale 2 --q "story=1&dpr=2&sky=1e9" --gpu
--video FILM/a.mkv --enc "-c:v libx264 -preset veryfast -crf 14"` films a third of the loop at a laptop's 2560x1600
straight into a near-lossless master, with no frames on disk. Film the other two thirds side by side, then encode the
three into one VP9 WebM, limited-range BT.709 as the default `--video` encode does.

Publish the site: `tools/site.sh` builds it into `site/` (the front page at `/`, the breakdown at `/pieces`, the scene at `/scene`), then
`npx wrangler deploy` from this folder puts it on background.sisolabs.space.
Git holds neither the painted art nor the chapters, so a fresh checkout takes both from the live site first
(`node tools/keep.mjs`).

Made by [SISO](https://www.sisolabs.space). Code: MIT. The photo art under `art/isles/marina` and `art/isles/fx` is
MIT, from an earlier SISO project.

<!-- siso-os:ask -->
---

Want this set up for your business? [Talk to us](https://www.sisolabs.space/book-demo/?for=software&from=siso-background)
<!-- /siso-os:ask -->
