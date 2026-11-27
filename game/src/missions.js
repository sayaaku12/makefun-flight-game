// The three missions of SKYRING RUN.
// Each mission is a list of glowing rings to fly through in order, plus a
// goal: Ring Run is a timed slalom, Island Tour visits one ring above each
// island, Precision Landing ends with a judged touchdown on the runway.
// Rings are placed in the air (y in world units; 1 unit = 10 ft) and carry
// a radius; flying through the centre scores more than clipping the edge.
import { WORLD } from './world.js';

export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    blurb: 'Fly the slalom: 8 glowing rings over the lagoon. Fast and centred wins.',
    start: { x: -260, z: 700, heading: 0 },
    rings: [
      { x: -260, y: 110, z: 560, r: 14 },
      { x: -120, y: 120, z: 380, r: 14 },
      { x: 60, y: 115, z: 200, r: 13 },
      { x: 260, y: 125, z: 40, r: 13 },
      { x: 420, y: 120, z: -160, r: 13 },
      { x: 300, y: 130, z: -380, r: 12 },
      { x: 60, y: 120, z: -520, r: 12 },
      { x: -200, y: 110, z: -420, r: 14 },
    ],
    needsLanding: false,
    parTime: 150,
  },
  {
    id: 'island-tour',
    name: 'Island Tour',
    blurb: 'One ring above each island of the archipelago. Mind the mountain.',
    start: { x: -260, z: 700, heading: 0 },
    rings: [
      { x: -260, y: 130, z: 420, r: 15 },   // home island
      { x: 480, y: 140, z: -180, r: 15 },  // big hill island
      { x: -620, y: 125, z: -480, r: 14 },
      { x: 700, y: 120, z: 560, r: 14 },
      { x: 80, y: 175, z: -700, r: 13 },   // the mountain — ring above the peak
      { x: 950, y: 120, z: -550, r: 13 },
    ],
    needsLanding: false,
    parTime: 240,
  },
  {
    id: 'precision-landing',
    name: 'Precision Landing',
    blurb: 'Two warm-up rings, then bring her home: land smooth on the runway.',
    start: { x: -260, z: 700, heading: 0 },
    rings: [
      { x: -260, y: 100, z: 520, r: 14 },
      { x: -100, y: 110, z: 200, r: 14 },
    ],
    needsLanding: true,
    parTime: 180,
  },
];

// Score for one ring: 100 base, up to +100 for passing dead centre, plus a
// small speed bonus so a fast clean line beats a slow wobbly one.
export function ringScore(offset, radius, speedKts) {
  const accuracy = Math.max(0, 1 - offset / radius);
  return Math.round(100 + accuracy * 100 + Math.min(40, speedKts * 0.2));
}

// Landing judgement: vertical speed and distance from the runway centre
// line decide the bonus. Returns {ok, bonus, verdict}.
export function judgeLanding(f, verticalSpeedFpm, runway) {
  const rad = runway.heading * Math.PI / 180;
  const across = Math.abs((f.pos.x - runway.x) * Math.cos(rad) - (f.pos.z - runway.z) * Math.sin(rad));
  const along = (f.pos.x - runway.x) * Math.sin(rad) + (f.pos.z - runway.z) * Math.cos(rad);
  const onStrip = Math.abs(along) < runway.length / 2 + 30 && across < runway.width / 2 + 12;
  const vs = Math.abs(verticalSpeedFpm);
  if (!onStrip) return { ok: false, bonus: 0, verdict: 'OFF THE RUNWAY' };
  if (vs > 900) return { ok: false, bonus: 0, verdict: 'TOO HARD — GEAR DAMAGE' };
  let bonus = 300;
  let verdict = 'SMOOTH LANDING';
  if (vs > 450) { bonus = 180; verdict = 'FIRM LANDING'; }
  if (vs > 650) { bonus = 80; verdict = 'HARD LANDING'; }
  if (across < 6) { bonus += 100; verdict += ' · DEAD CENTRE'; }
  if (f.speed < 45) bonus += 50;
  return { ok: true, bonus, verdict };
}

export function runwayStart() {
  const rw = WORLD.runway;
  const rad = rw.heading * Math.PI / 180;
  return {
    x: rw.x - Math.sin(rad) * (rw.length / 2 - 30),
    z: rw.z - Math.cos(rad) * (rw.length / 2 - 30),
    heading: rw.heading,
  };
}
