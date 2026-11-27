# SKYRING RUN — Measurements (Variant A)

Game: 3D chase-view flight game (Three.js, vendored locally). Folder:
`~/workspace/make-fun-flight-game-20261127/variant-a/`
Measured 2026-11-27 ~22:00 WIB, Node v24.22.1, headless Chromium 1148
(SwiftShader WebGL).

## Determinism

- `main.ts` run twice with different `MAKEFUN_OUTPUT_DIR` (`/tmp/out1`,
  `/tmp/out2`): `dossier.json` sha256 identical in both runs —
  `c5b28a9ddcc5e9fbada8998dec77695531fd144a2fa1e7dda8c4e2fb9e9696ee`
  (`diff -r` on the two output trees: no differences). **Deterministic: YES.**
- Screenshot determinism: `?shot=play&seed=1` rendered twice; cropped
  1280x720 pixel buffers have identical MD5
  (`e330fb470221bc73bbf7368cf87c4c2f` both runs). **Deterministic: YES.**

## Sizes

- `game/` total: 675,278 bytes, 12 files (well under the 48 MiB / 993-file caps).
  - `game/vendor/three.min.js` (Three.js 0.149.0 UMD, from unpkg): 608,081 bytes.
  - Own source (`game/index.html` + `game/src/*.js`): ~67 KB.
- `dossier.json`: 386,734 bytes (under the 1.5 MiB cap; text cap 160 KiB applied
  by `buildDossier`).
- Screenshots (all 1280x720 JPEG, quality 85):
  - `1-start.jpg`: 76,559 bytes — title menu over the lagoon, plane right of panel.
  - `2-play.jpg`: 105,311 bytes — chase view, plane framed by a gold ring,
    HUD + instruments lit, islands/sea/clouds.
  - `3-end.jpg`: 55,397 bytes — MISSION COMPLETE (smooth landing, dead centre,
    +450 pts, 02:30, under par), plane on the runway.
  - All three ≤ 256 KiB. **Screenshots OK.**

## Network / console

- Grep over own files (`game/index.html`, `game/src/*.js`): zero `http://` /
  `https://` references, zero `fetch(`/`XMLHttpRequest`/`Worker`/`WebSocket`,
  zero `eval`/`new Function`/cookies/service workers. Only local references:
  `./vendor/three.min.js` and `./src/*.js`. **Offline: YES.**
- Console: no JS errors in any shot mode (page title stays
  "SKYRING RUN — a flight game"; an injected error trap during debugging
  reported no errors before it was removed).
- Best score is kept in `localStorage` (try/catch, degrades silently in
  private mode); no cookies, no wallet/password prompts, no service worker.

## Code size (own code, lines)

| file | lines | job |
|---|---|---|
| `game/src/game.js` | 434 | state machine, loop, scoring, crash/landing |
| `game/src/world.js` | 212 | archipelago, runway, clouds, rings |
| `game/src/plane.js` | 188 | plane model, flight model, chase camera |
| `game/src/shots.js` | 181 | deterministic `?shot=` staging |
| `game/src/hud.js` | 145 | HUD chips + cockpit instrument canvas |
| `game/src/audio.js` | 104 | WebAudio synth (engine, chime, thud, crash) |
| `game/src/missions.js` | 92 | 3 missions, ring scoring, landing judge |
| `game/src/input.js` | 77 | keyboard + mouse-drag look |
| `game/src/rng.js` | 44 | seeded RNG + value noise |
| `game/src/main.js` | 12 | bootstrap |
| `game/index.html` | 141 | page, HUD DOM, overlays, CSS |
| `main.ts` | 40 | hand-in program (copy + dossier) |
| `serve.ts` | 62 | local static server for testing |
| **total** | **1,732** | |

`vendor/makefun-game.ts` is the kit copy, byte-identical to the starter
(`diff` clean). Three.js is vendored as `*.min.js` (excluded from source count).

## How to reproduce

```sh
cd ~/workspace/make-fun-flight-game-20261127/variant-a
node serve.ts --port 8080   # serves game/ on http://127.0.0.1:8080
# screenshots (headless Chromium; note the 87 px viewport offset, hence 807):
CH=~/.cache/ms-playwright/chromium-1148/chrome-linux/chrome
$CH --headless=new --no-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader \
  --screenshot=/tmp/raw-start.png --window-size=1280,807 --virtual-time-budget=10000 \
  "http://127.0.0.1:8080/?shot=start&seed=1"
python3 -c "from PIL import Image; Image.open('/tmp/raw-start.png').crop((0,0,1280,720)).convert('RGB').save('screenshots/1-start.jpg','JPEG',quality=85)"
# repeat for play / end; then:
rm -rf out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Note: `--window-size=1280,720` gives only a 1280x633 viewport in this
headless build (87 px lost); 1280x807 yields a true 1280x720 viewport and a
1280x807 PNG, so the screenshots are cropped to the top 1280x720. The game
itself fills any viewport correctly.

## Known issues / honest gaps

- The play shot shows the runway only indirectly (it is visible in the end
  shot); the home-runway strip sits below the instrument strip from the
  staged play angle, so the play frame leads with the ring instead.
- Terrain shading: a few steep facets on the island hills render near-black
  under flat shading (mitigated by raising ambient light to 0.72; still
  visible as dark patches on some slopes).
- Shot-mode `play`/`end` staging sets score/time/fuel by hand after a
  scripted flight (documented in `shots.js`); the frames themselves are real
  renders of the game code with a fixed seed and fixed timestep.
- No live keyboard play-test was done in the browser (no input automation
  available in this session); the flight model, ring capture, crash and
  landing paths were exercised through the scripted shot flights, which run
  the same `step()` code as live play.
- `main.ts` prints a harmless Node warning about module type
  (`MODULE_TYPELESS_PACKAGE_JSON`) on stderr; the program still exits 0 and
  writes identical output.
