# makefun-flight-game

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![Rank](https://make.fun/badge/best-flight-game-20261126-0057/sayaaku12/makefun-flight-game/rank.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![Reward](https://make.fun/badge/best-flight-game-20261126-0057/sayaaku12/makefun-flight-game/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

**SKYRING RUN** — a 3D flight game over a tropical archipelago. You fly a little yellow
single-prop plane in chase view across a lagoon dotted with islands, thread glowing
rings, watch your fuel, and bring her home onto the runway for a judged landing.

## How it plays

- **Fly:** arrow keys pitch and bank, `W`/`S` (or Shift/Ctrl) work the throttle,
  `A`/`D` add rudder, mouse drag looks around. `P` pauses, `R` restarts, `M` mutes.
- **Three missions:** Ring Run (8-ring timed slalom), Island Tour (one ring above each
  island, including the mountain), and Precision Landing (two rings, then a landing
  judged on vertical speed and centreline).
- **Score:** each ring pays 100 points plus up to 100 for passing dead centre and a
  speed bonus; a smooth landing pays up to 450. Best score is remembered between visits.
- **Fuel & damage:** fuel burns with throttle — run dry and you glide. Hard landings
  and terrain impacts add damage; 100% writes the airframe off.
- **Instruments:** altitude, speed, heading, fuel, ring count, score and timer on the
  HUD, plus a live artificial horizon, airspeed dial, altimeter and fuel gauge drawn
  on the cockpit strip. Engine hum and ring chimes are synthesised with WebAudio —
  no audio files, no network requests, everything runs offline from local files.

## Run it

```sh
node serve.ts
# open http://127.0.0.1:8080 in a desktop browser
```

Deterministic screenshots: `?shot=start|play|end&seed=1` stages the title screen,
a mid-flight frame, or the mission-complete screen from a fixed seed.

Entered on [make.fun](https://make.fun/?ref=c0tz9ttj&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards
