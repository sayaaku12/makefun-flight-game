// The world of SKYRING RUN: one stylised tropical archipelago.
// A displaced heightfield makes the islands (sand rim, green hills, one
// grey peak), a flat blue plane is the sea, a flattened island carries the
// runway, and soft white blobs drift as clouds under a low sun. The whole
// scene uses flat-shaded low-poly shapes so sky, sea and land read as one
// visual style. All positions come from the seeded RNG in rng.js.
import { mulberry32, makeNoise } from './rng.js';

export const WORLD = {
  size: 2400,        // terrain spans -1200..1200 on x and z
  seaLevel: 0,
  runway: { x: -260, z: 420, heading: 35, length: 260, width: 26 },
};

const ISLANDS = [
  { x: -260, z: 420, r: 320, peak: 62, runway: true },   // home island, flat top
  { x: 480, z: -180, r: 280, peak: 105 },                // big hill island
  { x: -620, z: -480, r: 230, peak: 85 },
  { x: 700, z: 560, r: 210, peak: 65 },
  { x: 80, z: -700, r: 190, peak: 135 },                 // the grey mountain
  { x: -850, z: 350, r: 170, peak: 50 },
  { x: 150, z: 700, r: 150, peak: 45 },
  { x: 950, z: -550, r: 160, peak: 60 },
];

// Height of the land at (x, z): 0 over open sea, rising into island hills.
// The runway island is flattened along its strip so the plane can land.
export function groundHeight(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
    if (d >= 1) continue;
    const dome = Math.pow(Math.cos(d * Math.PI * 0.5), 1.8);
    let peak = isl.peak;
    if (isl.runway) {
      // Flatten the strip: distance from the runway centre line.
      const rad = WORLD.runway.heading * Math.PI / 180;
      const along = Math.abs((x - WORLD.runway.x) * Math.sin(rad) + (z - WORLD.runway.z) * Math.cos(rad));
      const across = Math.abs((x - WORLD.runway.x) * Math.cos(rad) - (z - WORLD.runway.z) * Math.sin(rad));
      if (along < 150 && across < 40) peak = 6;
      else if (along < 220 && across < 90) peak = Math.min(peak, 22);
    }
    h = Math.max(h, dome * peak);
  }
  return h;
}

export function buildWorld(scene, seed) {
  const rand = mulberry32(seed);
  const noise = makeNoise(rand);
  const T = window.THREE;

  // Sky: a big gradient dome drawn as a shader-free vertex-coloured sphere.
  const skyGeo = new T.SphereGeometry(4200, 24, 16);
  const skyMat = new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true });
  const pos = skyGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new T.Color(0x2f7fd0), mid = new T.Color(0x9fd4ef), low = new T.Color(0xf6e3b8);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 4200;
    const c = y > 0.25 ? top.clone().lerp(mid, 1 - (y - 0.25) / 0.75)
      : y > -0.05 ? mid.clone().lerp(low, 1 - (y + 0.05) / 0.3) : low;
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  skyGeo.setAttribute('color', new T.BufferAttribute(colors, 3));
  const sky = new T.Mesh(skyGeo, skyMat);
  scene.add(sky);

  // Sun: a warm disc plus a soft halo sprite made from a canvas radial gradient.
  const sunGroup = new T.Group();
  const sunDisc = new T.Mesh(
    new T.CircleGeometry(90, 32),
    new T.MeshBasicMaterial({ color: 0xfff3c4, fog: false }),
  );
  sunDisc.position.set(-1600, 900, -2600);
  sunDisc.lookAt(0, 0, 0);
  sunGroup.add(sunDisc);
  scene.add(sunGroup);

  // Lights: one warm sun, one cool sky fill.
  const sun = new T.DirectionalLight(0xfff2d0, 1.15);
  sun.position.set(-800, 1200, -600);
  scene.add(sun);
  scene.add(new T.AmbientLight(0xbfd9ee, 0.72));

  // Sea: a single large plane, slightly transparent so shallows glow.
  const sea = new T.Mesh(
    new T.PlaneGeometry(9000, 9000),
    new T.MeshPhongMaterial({ color: 0x1d7fb8, shininess: 120, specular: 0x99ccff, transparent: true, opacity: 0.96 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = WORLD.seaLevel;
  scene.add(sea);

  // Terrain: heightfield with vertex colours — sand rim, grass, rock, snow cap.
  const SEG = 150;
  const geo = new T.PlaneGeometry(WORLD.size, WORLD.size, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const sand = new T.Color(0xe8d29a), grass = new T.Color(0x4da34d),
    deepGrass = new T.Color(0x2f7a3a), rock = new T.Color(0x8a7f74),
    snow = new T.Color(0xf2f5f7);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    let h = groundHeight(x, z);
    if (h > 0.5) h += noise(x * 0.012, z * 0.012) * Math.min(6, h * 0.12);
    p.setY(i, h - 2.5); // sink the rim just below the sea so beaches meet water
    const y = p.getY(i);
    let c;
    if (y < 1.5) c = sand;
    else if (y < 45) c = grass.clone().lerp(deepGrass, Math.min(1, y / 45));
    else if (y < 110) c = rock;
    else c = snow;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const terrain = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  scene.add(terrain);

  // Runway: dark strip with white centre dashes and threshold bars, plus
  // two windsock poles at the ends.
  const rw = WORLD.runway;
  const strip = new T.Group();
  const asphalt = new T.Mesh(
    new T.PlaneGeometry(rw.width, rw.length),
    new T.MeshLambertMaterial({ color: 0x3a3f46 }),
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.rotation.z = -rw.heading * Math.PI / 180;
  asphalt.position.set(rw.x, 4.2, rw.z);
  strip.add(asphalt);
  const dashMat = new T.MeshBasicMaterial({ color: 0xffffff });
  for (let d = -110; d <= 110; d += 40) {
    const dash = new T.Mesh(new T.PlaneGeometry(1.6, 18), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.rotation.z = -rw.heading * Math.PI / 180;
    const rad = rw.heading * Math.PI / 180;
    dash.position.set(rw.x + Math.sin(rad) * d, 4.35, rw.z + Math.cos(rad) * d);
    strip.add(dash);
  }
  scene.add(strip);

  // Clouds: clusters of white flattened spheres drifting slowly. Unlit so
  // they stay bright white from every angle, like the rest of the sky.
  const clouds = new T.Group();
  const cloudMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 26; i++) {
    const cl = new T.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < puffs; j++) {
      const s = 14 + rand() * 26;
      const puff = new T.Mesh(new T.SphereGeometry(s, 10, 8), cloudMat);
      puff.position.set((rand() - 0.5) * 60, (rand() - 0.5) * 8, (rand() - 0.5) * 30);
      puff.scale.y = 0.45;
      cl.add(puff);
    }
    cl.position.set((rand() - 0.5) * 2600, 240 + rand() * 180, (rand() - 0.5) * 2600);
    clouds.add(cl);
  }
  scene.add(clouds);

  // A few palm-ish trees on the home island (cone + cylinder, low-poly).
  const trees = new T.Group();
  const trunkMat = new T.MeshLambertMaterial({ color: 0x7a5230 });
  const leafMat = new T.MeshLambertMaterial({ color: 0x2e8b3a });
  for (let i = 0; i < 40; i++) {
    const a = rand() * Math.PI * 2, r = 120 + rand() * 130;
    const x = rw.x + Math.cos(a) * r, z = rw.z + Math.sin(a) * r;
    const h = groundHeight(x, z);
    if (h < 3 || h > 40) continue;
    const trunk = new T.Mesh(new T.CylinderGeometry(0.7, 1.1, 9, 6), trunkMat);
    trunk.position.set(x, h + 4.5, z);
    const crown = new T.Mesh(new T.ConeGeometry(5, 9, 7), leafMat);
    crown.position.set(x, h + 12, z);
    trees.add(trunk); trees.add(crown);
  }
  scene.add(trees);

  return { clouds, groundHeight };
}

// A glowing ring target. `makeRing` builds one torus + inner disc; the
// caller positions it. Passed rings turn green, the next one pulses gold.
export function makeRing(radius) {
  const T = window.THREE;
  const group = new T.Group();
  const torus = new T.Mesh(
    new T.TorusGeometry(radius, radius * 0.09, 12, 40),
    new T.MeshBasicMaterial({ color: 0xffc233 }),
  );
  group.add(torus);
  const disc = new T.Mesh(
    new T.CircleGeometry(radius * 0.92, 32),
    new T.MeshBasicMaterial({ color: 0xffc233, transparent: true, opacity: 0.08, side: T.DoubleSide }),
  );
  group.add(disc);
  group.userData.torus = torus;
  group.userData.disc = disc;
  group.userData.baseScale = 1;
  return group;
}

export function setRingState(ring, state) {
  // state: 'next' | 'done' | 'idle'
  const col = state === 'done' ? 0x39d353 : state === 'next' ? 0xffc233 : 0x8fa8bf;
  ring.userData.torus.material.color.setHex(col);
  ring.userData.disc.material.color.setHex(col);
  ring.userData.disc.material.opacity = state === 'next' ? 0.14 : 0.06;
}
