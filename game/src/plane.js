// The aircraft and how it flies in SKYRING RUN.
// The plane is a single-prop tourer assembled from Three.js primitives:
// a tapered fuselage, wings, tail, a spinning prop and a little cockpit
// bubble, painted sunflower yellow with teal stripes. Flight is arcade
// but honest: throttle sets thrust, pitch and roll steer, speed bleeds in
// steep climbs, and the nose drops when the engine is starved of fuel.
import { WORLD } from './world.js';

export const PLANE = {
  maxSpeed: 175,     // knots at full throttle, level flight
  stallSpeed: 42,    // knots — below this the nose drops
  climbRate: 9,      // ft/s per unit of pitch at cruise
  fuelBurn: 0.55,    // % per second at full throttle
  tank: 100,
};

export function buildPlane() {
  const T = window.THREE;
  const g = new T.Group();
  const yellow = new T.MeshLambertMaterial({ color: 0xf5b81e });
  const teal = new T.MeshLambertMaterial({ color: 0x0f766e });
  const dark = new T.MeshLambertMaterial({ color: 0x2b3440 });
  const glass = new T.MeshPhongMaterial({ color: 0x9fd4ef, shininess: 90, specular: 0xffffff });

  // Fuselage: a stretched sphere nose-to-tail, flattened slightly.
  const body = new T.Mesh(new T.SphereGeometry(1.5, 18, 12), yellow);
  body.scale.set(1, 0.95, 3.4);
  g.add(body);
  // Teal stripe along the side.
  const stripe = new T.Mesh(new T.BoxGeometry(3.04, 0.28, 7.6), teal);
  stripe.position.set(0, -0.15, 0.4);
  g.add(stripe);
  // Main wing and tailplane.
  const wing = new T.Mesh(new T.BoxGeometry(11.5, 0.28, 2.3), yellow);
  wing.position.set(0, -0.35, 0.4);
  g.add(wing);
  const tail = new T.Mesh(new T.BoxGeometry(4.2, 0.22, 1.4), teal);
  tail.position.set(0, 0.25, -4.6);
  g.add(tail);
  // Vertical fin.
  const fin = new T.Mesh(new T.BoxGeometry(0.24, 2.0, 1.8), teal);
  fin.position.set(0, 1.05, -4.5);
  g.add(fin);
  // Cockpit bubble.
  const canopy = new T.Mesh(new T.SphereGeometry(1.05, 14, 10), glass);
  canopy.scale.set(1, 0.75, 1.7);
  canopy.position.set(0, 0.95, 1.3);
  g.add(canopy);
  // Fixed landing gear: two wheels and a nose wheel.
  const wheelGeo = new T.CylinderGeometry(0.55, 0.55, 0.4, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1.4, 1.4]) {
    const w = new T.Mesh(wheelGeo, dark);
    w.position.set(sx, -1.75, 0.9);
    g.add(w);
    const strut = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 1.1, 6), dark);
    strut.position.set(sx, -1.2, 0.9);
    g.add(strut);
  }
  const noseWheel = new T.Mesh(wheelGeo, dark);
  noseWheel.position.set(0, -1.75, 3.4);
  g.add(noseWheel);
  // Propeller: hub + two blades, spins with throttle.
  const prop = new T.Group();
  const hub = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 0.7, 10), dark);
  hub.rotation.x = Math.PI / 2;
  prop.add(hub);
  const bladeGeo = new T.BoxGeometry(0.5, 4.6, 0.14);
  const blade = new T.Mesh(bladeGeo, dark);
  prop.add(blade);
  prop.position.set(0, 0, 5.35);
  g.add(prop);
  g.userData.prop = prop;
  return g;
}

// Fresh flight state for a sortie. `start` is a {x, z, heading} on the runway.
export function freshFlight(start) {
  return {
    pos: { x: start.x, y: 6, z: start.z },
    heading: start.heading,   // degrees, 0 = north (-z)
    pitch: 0,                 // degrees, + = nose up
    roll: 0,                  // degrees, + = bank right
    speed: 0,                 // knots
    throttle: 0,
    fuel: PLANE.tank,
    damage: 0,                // 0..100, 100 = wrecked
    airborne: false,
    verticalSpeed: 0,         // ft/s, + = climbing
    onGround: true,
  };
}

// One fixed step of the flight model. `input` carries -1..1 pitch/roll and
// throttle changes; `dt` is seconds. Returns nothing, mutates `f`.
export function stepFlight(f, input, dt, groundHeight) {
  const T = window.THREE;
  // Throttle: W/S (or Shift/Ctrl) move it, clamped 0..1.
  f.throttle = Math.max(0, Math.min(1, f.throttle + input.throttle * dt * 0.8));
  if (f.fuel <= 0) f.throttle = 0;

  // Control authority grows with airspeed; on the ground the plane barely turns.
  const authority = f.onGround ? 0.25 : Math.min(1, f.speed / 60 + 0.25);
  const pitchRate = 34 * authority;   // deg/s
  const rollRate = 95 * authority;
  f.pitch += input.pitch * pitchRate * dt;
  f.roll += input.roll * rollRate * dt;
  // Roll and pitch ease back toward level when the stick is centred.
  if (Math.abs(input.roll) < 0.05) f.roll *= Math.max(0, 1 - 1.4 * dt);
  if (Math.abs(input.pitch) < 0.05) f.pitch *= Math.max(0, 1 - 0.9 * dt);
  f.pitch = Math.max(-38, Math.min(42, f.pitch));
  f.roll = Math.max(-75, Math.min(75, f.roll));

  // Heading follows bank: a banked plane turns.
  f.heading -= Math.sin(f.roll * Math.PI / 180) * 38 * (f.speed / 100 + 0.15) * dt;
  f.heading = ((f.heading % 360) + 360) % 360;

  // Speed: thrust minus drag, minus a climb penalty, plus a dive gain.
  const thrust = f.throttle * 120;
  const drag = f.speed * f.speed * 0.0038 + (f.onGround ? 14 : 4);
  let accel = (thrust - drag) / 9;
  accel -= Math.sin(f.pitch * Math.PI / 180) * 26;
  if (f.speed < PLANE.stallSpeed && f.airborne) accel -= 6; // sinking below stall
  f.speed = Math.max(0, f.speed + accel * dt);
  if (f.speed > PLANE.maxSpeed + 40) f.speed = PLANE.maxSpeed + 40;

  // Takeoff: rotate at 55 kt with the nose up; touchdown when slow and low.
  const ground = groundHeight(f.pos.x, f.pos.z);
  if (f.onGround && f.speed > 55 && f.pitch > 6) {
    f.onGround = false; f.airborne = true;
  }
  const hRad = f.heading * Math.PI / 180;
  const pRad = f.pitch * Math.PI / 180;
  const ftPerSec = f.speed * 1.68781; // 1 knot = 1.68781 ft/s
  const forward = { x: Math.sin(hRad), z: -Math.cos(hRad) };
  const groundSpeed = ftPerSec * Math.cos(pRad);
  // Convert world units: 1 unit = 10 ft, so ft/s / 10 = units/s.
  f.pos.x += forward.x * groundSpeed * dt / 10;
  f.pos.z += forward.z * groundSpeed * dt / 10;
  f.verticalSpeed = ftPerSec * Math.sin(pRad) - (f.airborne && f.speed < PLANE.stallSpeed ? 22 : 0);
  if (!f.onGround) {
    f.pos.y += f.verticalSpeed * dt / 10;
  } else {
    f.pos.y = ground + 0.6; // wheels on the ground (plane origin ~6 ft up)
    f.pitch *= Math.max(0, 1 - 3 * dt);
    f.roll *= Math.max(0, 1 - 3 * dt);
  }
  // Keep the plane inside the map.
  f.pos.x = Math.max(-1150, Math.min(1150, f.pos.x));
  f.pos.z = Math.max(-1150, Math.min(1150, f.pos.z));

  // Fuel burns with throttle; empty tank means a glide and a forced landing.
  if (f.throttle > 0 && f.fuel > 0) {
    f.fuel = Math.max(0, f.fuel - PLANE.fuelBurn * (0.25 + f.throttle * 0.75) * dt);
  }
  return ground;
}

// Apply flight state to the 3D model: position + heading/pitch/roll, prop spin.
export function posePlane(mesh, f, dt, elapsed) {
  mesh.position.set(f.pos.x, f.pos.y, f.pos.z);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.y = f.heading * Math.PI / 180;
  mesh.rotation.x = -f.pitch * Math.PI / 180;
  mesh.rotation.z = -f.roll * Math.PI / 180;
  mesh.userData.prop.rotation.z += (2 + f.throttle * 38) * dt;
  void elapsed;
}

// Chase camera: sits behind and above the plane, looking slightly ahead.
// `look` is a small mouse-drag offset in radians.
export function chaseCamera(camera, f, look, dt, smooth) {
  const hRad = f.heading * Math.PI / 180;
  const back = 21 + f.speed * 0.03;
  const up = 6.5 + f.speed * 0.008;
  const bx = f.pos.x - Math.sin(hRad) * back;
  const bz = f.pos.z + Math.cos(hRad) * back;
  const by = f.pos.y + up;
  const k = 1 - Math.pow(0.0001, dt); // frame-rate independent smoothing
  camera.position.x += (bx - camera.position.x) * k;
  camera.position.y += (by - camera.position.y) * k;
  camera.position.z += (bz - camera.position.z) * k;
  const lx = f.pos.x + Math.sin(hRad + look.x) * 30;
  const lz = f.pos.z - Math.cos(hRad + look.x) * 30;
  const ly = f.pos.y + look.y * 10 - f.pitch * 0.12;
  camera.lookAt(lx, ly, lz);
  void smooth;
}
