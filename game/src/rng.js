// Seeded random numbers for SKYRING RUN.
// Everything that must look the same on every run (island shapes, ring
// positions, cloud drift) draws from one of these generators, so the
// deterministic screenshot mode can rebuild an identical world from a seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Small value-noise helper: smooth pseudo-random height from a 2D grid.
// Two octaves are enough for rolling island hills; the sea floor stays flat.
export function makeNoise(rand) {
  const size = 64;
  const grid = new Float32Array((size + 1) * (size + 1));
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  function at(ix, iz) {
    const x = ((ix % size) + size) % size;
    const z = ((iz % size) + size) % size;
    return grid[z * (size + 1) + x];
  }
  function smooth(t) { return t * t * (3 - 2 * t); }
  return function noise(x, z) {
    const fx = Math.floor(x), fz = Math.floor(z);
    const tx = smooth(x - fx), tz = smooth(z - fz);
    const a = at(fx, fz), b = at(fx + 1, fz);
    const c = at(fx, fz + 1), d = at(fx + 1, fz + 1);
    return (a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz) * 2 - 1;
  };
}

// Pick `count` items out of an array without replacement, using `rand`.
export function pickSome(rand, arr, count) {
  const pool = arr.slice();
  const out = [];
  while (pool.length && out.length < count) {
    out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return out;
}
