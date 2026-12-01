// A small seeded random number generator (sfc32): the same seed gives the same game,
// which is what makes the screenshot scenes repeatable. The seed is mixed with a
// fixed golden-ratio constant so small seeds still spread out.

export function createRandom(seed) {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  let b = (seed * 2654435761) >>> 0;
  let c = (seed + 0x6d2b79f5) >>> 0;
  let d = (seed ^ 0x1b873593) >>> 0;
  return function random() {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    let t = (a + b + d) >>> 0;
    d = (d + 1) >>> 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) >>> 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) >>> 0;
    return (t >>> 0) / 4294967296;
  };
}

/** A whole number in [0, max) from a random() function. */
export function pickInt(random, max) {
  return Math.floor(random() * max);
}

/** A value in [min, max) from a random() function. */
export function pickRange(random, min, max) {
  return min + random() * (max - min);
}
