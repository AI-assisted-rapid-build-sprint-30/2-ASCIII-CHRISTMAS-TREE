import { createSeededRng } from '../tree/prng';

export const SNOW_CONFIG = {
  FLAKE_COUNT: 180,
  FADE_IN_MS: 1100,
  SEED: 20261204,
  WORLD_MIN_Y: -24.5,
  WORLD_MAX_Y: 20.5,
  WORLD_HALF_X: 28.0,
} as const;

export interface SnowField {
  count: number;
  x0: Float32Array;
  y0: Float32Array;
  z: Float32Array;
  vy: Float32Array;
  swayAmp: Float32Array;
  swayFreq: Float32Array;
  phase: Float32Array;
  /** 0 = far background, 1 = midground, 2 = sparse foreground */
  layer: Uint8Array;
}

/**
 * Generates a deterministic, bounded 3-layer 3D snow particle field.
 * Positions at any timestamp tSec are computed purely functionally so
 * snowfall never drifts unpredictably or leaks memory.
 */
export function createSnowField(
  count = SNOW_CONFIG.FLAKE_COUNT,
  seed = SNOW_CONFIG.SEED
): SnowField {
  const rng = createSeededRng(seed);
  const x0 = new Float32Array(count);
  const y0 = new Float32Array(count);
  const z = new Float32Array(count);
  const vy = new Float32Array(count);
  const swayAmp = new Float32Array(count);
  const swayFreq = new Float32Array(count);
  const phase = new Float32Array(count);
  const layer = new Uint8Array(count);

  const spanY = SNOW_CONFIG.WORLD_MAX_Y - SNOW_CONFIG.WORLD_MIN_Y;

  for (let i = 0; i < count; i++) {
    const roll = i / count;
    let lyr: number;
    let zVal: number;
    let speed: number;

    if (roll < 0.5) {
      // Layer 0: Far background snow behind the tree
      lyr = 0;
      zVal = -18 + rng() * 13; // -18 .. -5
      speed = 2.4 + rng() * 1.4;
    } else if (roll < 0.84) {
      // Layer 1: Midground snow weaving around outer branches
      lyr = 1;
      zVal = -5 + rng() * 11; // -5 .. +6
      speed = 3.8 + rng() * 1.9;
    } else {
      // Layer 2: Sparse foreground snow (kept light so tree stays clear)
      lyr = 2;
      zVal = 7.5 + rng() * 6.5; // +7.5 .. +14
      speed = 5.2 + rng() * 2.1;
    }

    // Bias foreground flakes slightly outward from dead-center trunk/star so tree remains clear
    let px = (rng() * 2 - 1) * SNOW_CONFIG.WORLD_HALF_X;
    if (lyr === 2 && Math.abs(px) < 4.5 && rng() < 0.55) {
      px += (px >= 0 ? 1 : -1) * (5 + rng() * 8);
    }

    x0[i] = px;
    y0[i] = SNOW_CONFIG.WORLD_MIN_Y + rng() * spanY;
    z[i] = zVal;
    vy[i] = speed;
    swayAmp[i] = 0.45 + rng() * 1.15;
    swayFreq[i] = 0.55 + rng() * 0.95;
    phase[i] = rng() * Math.PI * 2;
    layer[i] = lyr;
  }

  return { count, x0, y0, z, vy, swayAmp, swayFreq, phase, layer };
}
