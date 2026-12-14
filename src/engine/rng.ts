/**
 * Deterministic pseudo-random numbers.
 *
 * Cases carry a seed and every random draw goes through here, so a run can be
 * replayed from its seed plus the recorded actions. The engine does not need
 * randomness yet; this keeps the contract in one place for later cases.
 */
export interface Rng {
  readonly seed: number;
  next(): number;
}

/** Mulberry32: tiny, fast, and stable across platforms. */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return {
    seed: state,
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** Integer in [min, max], inclusive. */
export function randomInt(rng: Rng, min: number, max: number): number {
  if (max < min) throw new Error(`randomInt: max ${max} is below min ${min}`);
  return min + Math.floor(rng.next() * (max - min + 1));
}
