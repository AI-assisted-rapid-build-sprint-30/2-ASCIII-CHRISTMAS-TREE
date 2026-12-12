import { clamp01, easeInOutCubic, easeOutCubic } from './controller';

export const SHOOTING_STAR_CONFIG = {
  /** Graceful shooting star streak + sparkle burst, repeating gently */
  CYCLE_MS: 6800,
  STREAK_START_MS: 120,
  STREAK_DURATION_MS: 1450,
  SPARKLE_START_MS: 1250,
  SPARKLE_DURATION_MS: 1850,
  SPARKLE_COUNT: 28,
} as const;

export interface ShootingStarPoint {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
  chCode: number;
}

/**
 * Samples a graceful 3D shooting star arcing across the upper midnight sky
 * behind/above the tree crown, ending in a restrained golden-silver sparkle burst.
 */
export type ShootingStarEmitter = (
  x: number,
  y: number,
  z: number,
  r: number,
  g: number,
  b: number,
  chCode: number
) => void;

function evalArcPos(u: number): [number, number, number] {
  const x = -22 + u * 43;
  const arcLift = Math.sin(u * Math.PI) * 5.2;
  const y = -15.5 - arcLift + u * 1.2;
  const z = -6.5 + Math.sin(u * Math.PI) * 2.0;
  return [x, y, z];
}

export function forEachShootingStarParticle(
  elapsedMs: number,
  staticMode: boolean,
  emit: ShootingStarEmitter
): void {
  if (staticMode) {
    const x = 9.5;
    const y = -19.2;
    const z = -6.0;
    emit(x, y, z, 255, 242, 185, 42);
    for (let i = 1; i <= 6; i++) {
      const fade = 1 - i / 7;
      emit(
        x - i * 1.15,
        y + i * 0.35,
        z - i * 0.3,
        230 * fade,
        220 * fade,
        180 * fade,
        i < 3 ? 43 : 46
      );
    }
    return;
  }

  const cycleMs = elapsedMs % SHOOTING_STAR_CONFIG.CYCLE_MS;

  const streakLocal = cycleMs - SHOOTING_STAR_CONFIG.STREAK_START_MS;
  if (
    streakLocal >= 0 &&
    streakLocal <= SHOOTING_STAR_CONFIG.STREAK_DURATION_MS
  ) {
    const rawT = clamp01(streakLocal / SHOOTING_STAR_CONFIG.STREAK_DURATION_MS);
    const t = easeInOutCubic(rawT);
    const envelope = Math.sin(rawT * Math.PI);
    const [hx, hy, hz] = evalArcPos(t);
    const headMul = Math.min(1, envelope * 1.3);
    emit(hx, hy, hz, 255 * headMul, 248 * headMul, 215 * headMul, 64);

    const trailSteps = 18;
    for (let s = 1; s <= trailSteps; s++) {
      const tu = Math.max(0, t - s * 0.014);
      if (tu <= 0) continue;
      const [tx, ty, tz] = evalArcPos(tu);
      const trailFade = Math.pow(1 - s / (trailSteps + 1), 1.45) * envelope;
      const chCode =
        s <= 3 ? 42 : s <= 7 ? 43 : s <= 12 ? 45 : 46;
      emit(
        tx,
        ty,
        tz,
        255 * trailFade,
        (232 - s * 3) * trailFade,
        (178 + s * 2) * trailFade,
        chCode
      );
    }
  }

  const sparkleLocal = cycleMs - SHOOTING_STAR_CONFIG.SPARKLE_START_MS;
  if (
    sparkleLocal >= 0 &&
    sparkleLocal <= SHOOTING_STAR_CONFIG.SPARKLE_DURATION_MS
  ) {
    const life = clamp01(
      sparkleLocal / SHOOTING_STAR_CONFIG.SPARKLE_DURATION_MS
    );
    const ease = easeOutCubic(life);
    const fade =
      life < 0.25
        ? life / 0.25
        : Math.max(0, 1 - (life - 0.25) / 0.75);
    const alpha = fade * fade;

    const originX = 11.5;
    const originY = -18.2;
    const originZ = -5.5;
    const count = SHOOTING_STAR_CONFIG.SPARKLE_COUNT;
    const chCode = life < 0.4 ? 42 : life < 0.75 ? 43 : 46;

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.25;
      const rad = (1.1 + (i % 4) * 0.95) * ease;
      const px = originX + Math.cos(ang) * rad;
      const py = originY + Math.sin(ang) * rad * 0.72 + ease * ease * 0.9;
      const pz = originZ + Math.sin(ang * 2) * 0.8;
      const isWarmGold = i % 2 === 0;
      emit(
        px,
        py,
        pz,
        (isWarmGold ? 255 : 220) * alpha,
        (isWarmGold ? 228 : 242) * alpha,
        (isWarmGold ? 132 : 255) * alpha,
        chCode
      );
    }
  }
}

export function sampleShootingStarAtTime(
  elapsedMs: number,
  staticMode: boolean
): ShootingStarPoint[] {
  const out: ShootingStarPoint[] = [];
  forEachShootingStarParticle(elapsedMs, staticMode, (x, y, z, r, g, b, chCode) => {
    out.push({ x, y, z, r, g, b, chCode });
  });
  return out;
}
