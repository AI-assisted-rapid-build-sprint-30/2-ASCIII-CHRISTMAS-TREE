import { clamp01, easeOutCubic } from './controller';

export const FIREWORKS_CONFIG = {
  /** Seamless continuous cycle duration (ms) */
  CYCLE_MS: 5000,
  LAUNCH_MS: 420,
  BURST_LIFE_MS: 1950,
  CLICK_BURST_LIFE_MS: 1650,
  PARTICLES_PER_BURST: 56,
  CLICK_PARTICLES_PER_BURST: 48,
} as const;

const CLICK_FIREWORK_PALETTES: readonly [
  readonly [number, number, number],
  readonly [number, number, number],
][] = [
  [
    [255, 224, 112],
    [255, 250, 210],
  ],
  [
    [64, 238, 255],
    [210, 250, 255],
  ],
  [
    [255, 98, 212],
    [255, 198, 240],
  ],
  [
    [255, 108, 92],
    [255, 228, 144],
  ],
  [
    [134, 245, 178],
    [232, 255, 218],
  ],
  [
    [255, 176, 68],
    [255, 240, 185],
  ],
];

export interface FireworkBurstSpec {
  id: number;
  startMs: number;
  x: number;
  y: number;
  z: number;
  launchX: number;
  launchY: number;
  colorA: readonly [number, number, number];
  colorB: readonly [number, number, number];
}

export const FIREWORK_BURSTS: readonly FireworkBurstSpec[] = [
  {
    id: 0,
    startMs: 0,
    x: -13.0,
    y: -12.8,
    z: -7.0,
    launchX: -10.5,
    launchY: 16.0,
    colorA: [255, 224, 112], // Warm gold
    colorB: [255, 248, 200],
  },
  {
    id: 1,
    startMs: 1000,
    x: 13.2,
    y: -14.2,
    z: -8.0,
    launchX: 10.8,
    launchY: 16.0,
    colorA: [64, 238, 255], // Electric cyan
    colorB: [195, 248, 255],
  },
  {
    id: 2,
    startMs: 2000,
    x: -14.4,
    y: -5.8,
    z: -6.5,
    launchX: -12.2,
    launchY: 16.0,
    colorA: [255, 98, 212], // Rose magenta
    colorB: [255, 185, 235],
  },
  {
    id: 3,
    startMs: 3000,
    x: 11.4,
    y: -17.4,
    z: -9.5,
    launchX: 9.2,
    launchY: 16.0,
    colorA: [255, 112, 92], // Warm coral crimson
    colorB: [255, 226, 138],
  },
  {
    id: 4,
    startMs: 4000,
    x: 14.2,
    y: -6.2,
    z: -7.2,
    launchX: 11.8,
    launchY: 16.0,
    colorA: [148, 245, 168], // Luminous mint-gold
    colorB: [232, 255, 212],
  },
];

export interface FireworkRay {
  dx: number;
  dy: number;
  dz: number;
  speed: number;
  colorMix: number;
}

export function createFireworkRays(): FireworkRay[][] {
  const count = FIREWORKS_CONFIG.PARTICLES_PER_BURST;
  return FIREWORK_BURSTS.map((burst) => {
    const rays: FireworkRay[] = [];
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + burst.id * 1.1;
      const dx = Math.sin(phi) * Math.cos(theta);
      const dy = Math.cos(phi);
      const dz = Math.sin(phi) * Math.sin(theta);
      const speed = 4.6 + ((i * 17) % 10) * 0.36;
      const colorMix = (i % 5) / 4;
      rays.push({ dx, dy, dz, speed, colorMix });
    }
    return rays;
  });
}

export interface FireworkParticlePoint {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
  chCode: number;
}

export type ParticleEmitter = (
  x: number,
  y: number,
  z: number,
  r: number,
  g: number,
  b: number,
  chCode: number
) => void;

/**
 * Zero-GC emission of continuous fireworks particles into a caller callback.
 */
export function forEachFireworkParticle(
  raysByBurst: FireworkRay[][],
  elapsedMs: number,
  staticMode: boolean,
  emit: ParticleEmitter
): void {
  const totalFlightMs = FIREWORKS_CONFIG.LAUNCH_MS + FIREWORKS_CONFIG.BURST_LIFE_MS;

  for (let b = 0; b < FIREWORK_BURSTS.length; b++) {
    const burst = FIREWORK_BURSTS[b];
    const rays = raysByBurst[b];

    if (staticMode) {
      const t = 0.55;
      for (let i = 0; i < rays.length; i += 2) {
        const ray = rays[i];
        const dist = ray.speed * 0.72;
        const mix = ray.colorMix;
        const cr = burst.colorA[0] + (burst.colorB[0] - burst.colorA[0]) * mix;
        const cg = burst.colorA[1] + (burst.colorB[1] - burst.colorA[1]) * mix;
        const cb = burst.colorA[2] + (burst.colorB[2] - burst.colorA[2]) * mix;
        emit(
          burst.x + ray.dx * dist,
          burst.y + ray.dy * dist + 0.5 * 2.2 * t * t,
          burst.z + ray.dz * dist,
          cr * 0.78,
          cg * 0.78,
          cb * 0.78,
          i % 3 === 0 ? 42 : 43
        );
      }
      continue;
    }

    if (elapsedMs < burst.startMs) continue;

    const localMs = (elapsedMs - burst.startMs) % FIREWORKS_CONFIG.CYCLE_MS;
    if (localMs >= totalFlightMs) continue;

    if (localMs < FIREWORKS_CONFIG.LAUNCH_MS) {
      const u = easeOutCubic(clamp01(localMs / FIREWORKS_CONFIG.LAUNCH_MS));
      const hx = burst.launchX + (burst.x - burst.launchX) * u;
      const hy = burst.launchY + (burst.y - burst.launchY) * u;
      emit(hx, hy, burst.z, burst.colorB[0], burst.colorB[1], burst.colorB[2], 42);
      for (let tStep = 1; tStep <= 3; tStep++) {
        const tu = Math.max(0, u - tStep * 0.055);
        const fade = 1 - tStep * 0.28;
        emit(
          burst.launchX + (burst.x - burst.launchX) * tu,
          burst.launchY + (burst.y - burst.launchY) * tu,
          burst.z,
          burst.colorA[0] * fade,
          burst.colorA[1] * fade,
          burst.colorA[2] * fade,
          tStep === 1 ? 124 : 58
        );
      }
      continue;
    }

    const burstMs = localMs - FIREWORKS_CONFIG.LAUNCH_MS;
    const life = clamp01(burstMs / FIREWORKS_CONFIG.BURST_LIFE_MS);
    const tSec = burstMs / 1000;
    const expandFactor = 1 - Math.exp(-2.4 * tSec);
    const gravity = 2.6 * tSec * tSec;
    const alpha = life < 0.2 ? 1 : Math.max(0, 1 - (life - 0.2) / 0.8);
    const easedAlpha = alpha * alpha;
    const chCode = life < 0.35 ? 42 : life < 0.68 ? 43 : life < 0.86 ? 58 : 46;

    for (let i = 0; i < rays.length; i++) {
      const ray = rays[i];
      const dist = ray.speed * expandFactor;
      const px = burst.x + ray.dx * dist;
      const py = burst.y + ray.dy * dist + gravity;
      const pz = burst.z + ray.dz * dist;

      const mix = ray.colorMix;
      const cr = (burst.colorA[0] + (burst.colorB[0] - burst.colorA[0]) * mix) * easedAlpha;
      const cg = (burst.colorA[1] + (burst.colorB[1] - burst.colorA[1]) * mix) * easedAlpha;
      const cb = (burst.colorA[2] + (burst.colorB[2] - burst.colorA[2]) * mix) * easedAlpha;

      emit(px, py, pz, cr, cg, cb, chCode);

      if (life < 0.65) {
        const trailFactor = Math.max(0, expandFactor - 0.14);
        const tAlpha = easedAlpha * 0.45;
        emit(
          burst.x + ray.dx * ray.speed * trailFactor,
          burst.y + ray.dy * ray.speed * trailFactor + gravity * 0.85,
          burst.z + ray.dz * ray.speed * trailFactor,
          burst.colorA[0] * tAlpha,
          burst.colorA[1] * tAlpha,
          burst.colorA[2] * tAlpha,
          46
        );
      }
    }
  }
}

export function sampleFireworksAtTime(
  raysByBurst: FireworkRay[][],
  elapsedMs: number,
  staticMode: boolean
): FireworkParticlePoint[] {
  const out: FireworkParticlePoint[] = [];
  forEachFireworkParticle(raysByBurst, elapsedMs, staticMode, (x, y, z, r, g, b, chCode) => {
    out.push({ x, y, z, r, g, b, chCode });
  });
  return out;
}

export interface ClickFireworkBurst {
  id: number;
  x: number;
  y: number;
  z: number;
  createdAtMs: number;
  colorA: readonly [number, number, number];
  colorB: readonly [number, number, number];
  rays: FireworkRay[];
}

export function createClickFireworkBurst(
  id: number,
  x: number,
  y: number,
  z: number,
  createdAtMs: number
): ClickFireworkBurst {
  const palette =
    CLICK_FIREWORK_PALETTES[id % CLICK_FIREWORK_PALETTES.length];
  const count = FIREWORKS_CONFIG.CLICK_PARTICLES_PER_BURST;
  const rays: FireworkRay[] = [];
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i + id * 1.37;
    const dx = Math.sin(phi) * Math.cos(theta);
    const dy = Math.cos(phi);
    const dz = Math.sin(phi) * Math.sin(theta);
    const speed = 3.8 + ((i * 19) % 9) * 0.38;
    const colorMix = (i % 5) / 4;
    rays.push({ dx, dy, dz, speed, colorMix });
  }
  return {
    id,
    x,
    y,
    z,
    createdAtMs,
    colorA: palette[0],
    colorB: palette[1],
    rays,
  };
}

export function forEachClickFireworkParticle(
  bursts: readonly ClickFireworkBurst[],
  nowMs: number,
  staticMode: boolean,
  emit: ParticleEmitter
): void {
  const lifeMs = FIREWORKS_CONFIG.CLICK_BURST_LIFE_MS;

  for (let b = 0; b < bursts.length; b++) {
    const burst = bursts[b];
    const ageMs = staticMode ? 480 : nowMs - burst.createdAtMs;
    if (ageMs < 0 || ageMs >= lifeMs) continue;

    const life = clamp01(ageMs / lifeMs);
    const tSec = ageMs / 1000;
    const expandFactor = 1 - Math.exp(-3.1 * tSec);
    const gravity = 2.4 * tSec * tSec;
    const alpha = life < 0.18 ? 1 : Math.max(0, 1 - (life - 0.18) / 0.82);
    const easedAlpha = alpha * alpha;
    const chCode = life < 0.32 ? 42 : life < 0.65 ? 43 : life < 0.84 ? 58 : 46;

    if (life < 0.14) {
      emit(
        burst.x,
        burst.y,
        burst.z + 0.4,
        burst.colorB[0],
        burst.colorB[1],
        burst.colorB[2],
        64
      );
    }

    for (let i = 0; i < burst.rays.length; i++) {
      const ray = burst.rays[i];
      const dist = ray.speed * expandFactor;
      const px = burst.x + ray.dx * dist;
      const py = burst.y + ray.dy * dist + gravity;
      const pz = burst.z + ray.dz * dist;

      const mix = ray.colorMix;
      const cr =
        (burst.colorA[0] + (burst.colorB[0] - burst.colorA[0]) * mix) *
        easedAlpha;
      const cg =
        (burst.colorA[1] + (burst.colorB[1] - burst.colorA[1]) * mix) *
        easedAlpha;
      const cb =
        (burst.colorA[2] + (burst.colorB[2] - burst.colorA[2]) * mix) *
        easedAlpha;

      emit(px, py, pz, cr, cg, cb, chCode);

      if (life < 0.58) {
        const trailFactor = Math.max(0, expandFactor - 0.14);
        const tAlpha = easedAlpha * 0.48;
        emit(
          burst.x + ray.dx * ray.speed * trailFactor,
          burst.y + ray.dy * ray.speed * trailFactor + gravity * 0.85,
          burst.z + ray.dz * ray.speed * trailFactor,
          burst.colorA[0] * tAlpha,
          burst.colorA[1] * tAlpha,
          burst.colorA[2] * tAlpha,
          46
        );
      }
    }
  }
}

export function sampleClickFireworksAtTime(
  bursts: readonly ClickFireworkBurst[],
  nowMs: number,
  staticMode: boolean
): FireworkParticlePoint[] {
  const out: FireworkParticlePoint[] = [];
  forEachClickFireworkParticle(bursts, nowMs, staticMode, (x, y, z, r, g, b, chCode) => {
    out.push({ x, y, z, r, g, b, chCode });
  });
  return out;
}
