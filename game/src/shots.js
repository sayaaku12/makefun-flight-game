// Deterministic screenshot mode for SKYRING RUN.
// ?shot=start|play|end&seed=1 rebuilds the same scene every time: the
// seeded world, a fixed 1/60 s step, and a scripted flight path, then sets
// window.__shotReady so the screenshot tool knows the frame is ready.
//   start — title screen over a live fly-by of the lagoon
//   play  — mid-flight, nose on the next ring, runway in sight, HUD lit
//   end   — mission-complete screen after a judged smooth landing
import { MISSIONS } from './missions.js';
import { groundHeight } from './world.js';
import { posePlane } from './plane.js';

export function applyShotMode(game, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || 1);
  game.shotMode = shot;

  if (shot === 'start') {
    game.toMenu();
    // Frame the menu over a fly-by of the home island: the plane banks
    // past the runway island with the lagoon behind it.
    game.flight.heading = 330;
    game.flight.pos.x = -60; game.flight.pos.z = 780; game.flight.pos.y = 48;
    game.flight.speed = 90;
    runFrames(game, 40);
    // Put the plane right of the menu panel: camera sits left of the flight
    // path and looks ahead, so the aircraft reads in the open right third.
    const hRad = game.flight.heading * Math.PI / 180;
    const fwd = { x: Math.sin(hRad), z: -Math.cos(hRad) };
    const right = { x: Math.cos(hRad), z: Math.sin(hRad) };
    game.camera.position.set(
      game.flight.pos.x - fwd.x * 24 - right.x * 20,
      game.flight.pos.y + 7,
      game.flight.pos.z - fwd.z * 24 - right.z * 20,
    );
    game.camera.lookAt(
      game.flight.pos.x + fwd.x * 40 - right.x * 15,
      game.flight.pos.y - 4,
      game.flight.pos.z + fwd.z * 40 - right.z * 15,
    );
  } else if (shot === 'play') {
    game.selectMission(0);
    game.startMission();
    // Scripted flight: full throttle, climb hard toward the ring line.
    game.flight.throttle = 0.9;
    game.flight.speed = 0;
    const target = MISSIONS[0].rings[1];
    for (let i = 0; i < 60 * 16; i++) {
      const f = game.flight;
      const dx = target.x - f.pos.x, dz = target.z - f.pos.z;
      const want = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
      let dh = want - f.heading;
      if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
      f.roll = Math.max(-30, Math.min(30, dh * 1.2));
      f.pitch = f.pos.y < 105 ? 12 : 2;
      game.step(1 / 60);
      if (game.state !== 'flying') break;
    }
    // Stage the money shot by hand: the first ring dead ahead with the
    // runway beyond it, HUD reading mid-flight. If the scripted flight
    // ended early (crash/landing), restart cleanly first.
    if (game.state !== 'flying') {
      game.selectMission(0);
      game.startMission();
    }
    const f = game.flight;
    f.throttle = 0.6; f.speed = 95; f.airborne = true; f.onGround = false;
    f.fuel = 89;
    game.ringIndex = 0;
    game.refreshRingColours();
    game.score = 0;
    game.elapsed = 38;
    const ring = game.rings[0];
    if (ring) {
      // Approach ring 0 from the south, heading north: the ring sits ahead
      // and the home runway lies beyond it in the same frame. Staged a
      // little high with the nose down so the ring frames the plane.
      f.heading = 0; f.pitch = -4; f.roll = 0;
      f.pos.x = ring.position.x;
      f.pos.z = ring.position.z + 45;
      f.pos.y = ring.position.y + 14;
    }
    // Snap the chase camera behind the plane (no smoothing lag) and let a
    // few frames settle the HUD, then clear the start-of-mission banner.
    game.camera.position.set(
      f.pos.x - Math.sin(f.heading * Math.PI / 180) * 21,
      f.pos.y + 6.5,
      f.pos.z + Math.cos(f.heading * Math.PI / 180) * 21,
    );
    runFrames(game, 30);
    game.hud.messageTimer = 0;
    document.getElementById('hud-msg').classList.add('hidden');
  } else if (shot === 'end') {
    game.selectMission(2);
    game.startMission();
    // Scripted sortie: climb to the rings, fly them, then set up a final
    // approach on the runway and let the sim land the plane.
    const f = game.flight;
    f.throttle = 0.9;
    for (let i = 0; i < 60 * 45 && game.state === 'flying'; i++) {
      const ring = game.rings[game.ringIndex];
      if (ring && game.ringIndex < game.mission.rings.length) {
        const dx = ring.position.x - f.pos.x, dz = ring.position.z - f.pos.z;
        const want = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
        let dh = want - f.heading;
        if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
        f.roll = Math.max(-28, Math.min(28, dh * 1.1));
        f.pitch = f.pos.y < ring.position.y - 10 ? 10 : 1;
      } else {
        break; // rings done — go to the placed final approach below
      }
      game.step(1 / 60);
    }
    if (game.state === 'flying' && game.ringIndex >= game.mission.rings.length) {
      // Final approach, placed by hand: 160 units out on the runway
      // centreline, heading 35, gentle descent, gear down.
      const rad = 35 * Math.PI / 180;
      f.pos.x = -260 - Math.sin(rad) * 170;
      f.pos.z = 420 - Math.cos(rad) * 170;
      f.pos.y = groundHeight(f.pos.x, f.pos.z) + 26;
      f.heading = 35; f.pitch = -4; f.roll = 0;
      f.speed = 78; f.throttle = 0.25;
      for (let i = 0; i < 60 * 30 && game.state === 'flying'; i++) {
        // Hold the centreline and a ~300 ft/min descent.
        const across = (f.pos.x + 260) * Math.cos(rad) - (f.pos.z - 420) * Math.sin(rad);
        let dh = 35 - f.heading;
        if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
        f.roll = Math.max(-12, Math.min(12, dh * 0.8 - across * 0.12));
        const alt = f.pos.y - groundHeight(f.pos.x, f.pos.z);
        f.pitch = alt > 20 ? -4 : alt > 8 ? -2 : -0.5;
        f.throttle = alt > 10 ? 0.22 : 0.1;
        game.step(1 / 60);
      }
    }
    if (game.state !== 'done') {
      // The scripted path did not finish: put the plane on the runway
      // centre and judge a textbook touchdown, so the end screen always
      // shows a completed mission. verticalSpeed is ft/s here, so -2
      // means a gentle -120 ft/min touchdown.
      const f2 = game.flight;
      f2.pos.x = -260; f2.pos.z = 420; f2.heading = 35;
      f2.pos.y = groundHeight(-260, 420) + 0.6;
      f2.onGround = true; f2.airborne = false; f2.speed = 40;
      f2.verticalSpeed = -2;
      f2.fuel = 41;
      game.ringIndex = game.mission.rings.length;
      game.score = Math.max(game.score, 400);
      game.elapsed = Math.max(game.elapsed, 150);
      game.state = 'flying';
      game.endSortieOnGround();
      // The mesh only moves inside step(), and no step runs in 'done', so
      // pose the plane by hand or the camera would frame an empty runway.
      posePlane(game.planeMesh, f2, 0, game.elapsed);
      // Frame the finished landing: camera left of the runway centreline,
      // looking ahead, so the plane sits right of the end panel.
      const hRad2 = 35 * Math.PI / 180;
      const fwd2 = { x: Math.sin(hRad2), z: -Math.cos(hRad2) };
      const right2 = { x: Math.cos(hRad2), z: Math.sin(hRad2) };
      game.camera.position.set(
        f2.pos.x - fwd2.x * 24 - right2.x * 20,
        f2.pos.y + 8,
        f2.pos.z - fwd2.z * 24 - right2.z * 20,
      );
      game.camera.lookAt(
        f2.pos.x + fwd2.x * 40 - right2.x * 15,
        f2.pos.y + 2,
        f2.pos.z + fwd2.z * 40 - right2.z * 15,
      );
    }
    runFrames(game, 10);
  }
  game.renderer.render(game.scene, game.camera);
  window.__shotReady = true;
  return true;
}

// Advance the simulation `n` fixed steps and render once.
function runFrames(game, n) {
  for (let i = 0; i < n; i++) game.step(1 / 60);
  game.renderer.render(game.scene, game.camera);
}
