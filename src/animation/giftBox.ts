import { clamp01, easeOutCubic } from './controller';

export const GIFT_CONFIG = {
  APPEAR_MS: 850,
  LID_OPEN_MS: 1100,
  SPARKLE_CYCLE_MS: 2200,
  DEFAULT_MESSAGE: 'Wishing you warmth, wonder, and bright lights.',
} as const;

export interface GiftSpec {
  id: number;
  label: string;
  cx: number;
  baseY: number;
  cz: number;
  scale: number;
  yaw: number;
  staggerMs: number;
  boxColor: readonly [number, number, number];
  ribbonColor: readonly [number, number, number];
  defaultMessage: string;
}

export const GIFT_SPECS: readonly GiftSpec[] = [
  {
    id: 0,
    label: 'Gift 1',
    cx: 5.4,
    baseY: 17.7,
    cz: 5.8,
    scale: 1.0,
    yaw: -0.35,
    staggerMs: 0,
    boxColor: [242, 48, 72],
    ribbonColor: [255, 224, 96],
    defaultMessage: 'Wishing you warmth, wonder, and bright lights.',
  },
  {
    id: 1,
    label: 'Gift 2',
    cx: -5.8,
    baseY: 17.7,
    cz: 5.2,
    scale: 0.94,
    yaw: 0.42,
    staggerMs: 140,
    boxColor: [36, 204, 174],
    ribbonColor: [255, 236, 138],
    defaultMessage: 'May your holidays sparkle with joy and laughter.',
  },
  {
    id: 2,
    label: 'Gift 3',
    cx: -9.4,
    baseY: 17.7,
    cz: 1.8,
    scale: 0.86,
    yaw: 0.25,
    staggerMs: 260,
    boxColor: [74, 148, 255],
    ribbonColor: [236, 246, 255],
    defaultMessage: 'Peace, cosy nights, and hot cocoa by the tree.',
  },
  {
    id: 3,
    label: 'Gift 4',
    cx: 9.2,
    baseY: 17.7,
    cz: 2.0,
    scale: 0.88,
    yaw: -0.52,
    staggerMs: 360,
    boxColor: [250, 184, 54],
    ribbonColor: [255, 68, 96],
    defaultMessage: "Here's to magic moments under the evergreen.",
  },
  {
    id: 4,
    label: 'Gift 5',
    cx: -2.2,
    baseY: 17.7,
    cz: 7.4,
    scale: 0.74,
    yaw: 0.16,
    staggerMs: 440,
    boxColor: [228, 76, 196],
    ribbonColor: [255, 232, 118],
    defaultMessage: 'Sending cheer, kindness, and festive light your way.',
  },
];

export interface GiftVoxel {
  lx: number;
  ly: number;
  lz: number;
  nx: number;
  ny: number;
  nz: number;
  isRibbon: boolean;
  isLid: boolean;
  isBow: boolean;
}

export interface GiftModel {
  bodyVoxels: GiftVoxel[];
  lidVoxels: GiftVoxel[];
  sparkles: { dx: number; dz: number; speed: number; phase: number }[];
}

export interface GiftHitBox {
  id: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Shared 3D ASCII gift box mesh template (body, hinged lid, bow, sparkles)
 * instanced per GiftSpec with distinct position, scale, yaw, and colours.
 */
export function createGiftModel(): GiftModel {
  const bodyVoxels: GiftVoxel[] = [];
  const lidVoxels: GiftVoxel[] = [];

  const hw = 1.6;
  const hd = 1.6;
  const boxH = 2.4;
  const step = 0.22;

  for (let y = 0; y >= -boxH; y -= step) {
    for (let u = -hw; u <= hw; u += step) {
      const isRibU = Math.abs(u) < 0.34;
      bodyVoxels.push({
        lx: u,
        ly: y,
        lz: hd,
        nx: 0,
        ny: 0,
        nz: 1,
        isRibbon: isRibU,
        isLid: false,
        isBow: false,
      });
      bodyVoxels.push({
        lx: u,
        ly: y,
        lz: -hd,
        nx: 0,
        ny: 0,
        nz: -1,
        isRibbon: isRibU,
        isLid: false,
        isBow: false,
      });
    }
    for (let w = -hd; w <= hd; w += step) {
      const isRibW = Math.abs(w) < 0.34;
      bodyVoxels.push({
        lx: hw,
        ly: y,
        lz: w,
        nx: 1,
        ny: 0,
        nz: 0,
        isRibbon: isRibW,
        isLid: false,
        isBow: false,
      });
      bodyVoxels.push({
        lx: -hw,
        ly: y,
        lz: w,
        nx: -1,
        ny: 0,
        nz: 0,
        isRibbon: isRibW,
        isLid: false,
        isBow: false,
      });
    }
  }

  for (let u = -hw + 0.25; u <= hw - 0.25; u += 0.28) {
    for (let w = -hd + 0.25; w <= hd - 0.25; w += 0.28) {
      bodyVoxels.push({
        lx: u,
        ly: -boxH + 0.35,
        lz: w,
        nx: 0,
        ny: -1,
        nz: 0,
        isRibbon: true,
        isLid: false,
        isBow: false,
      });
    }
  }

  const lidW = 1.74;
  const lidD = 1.74;
  const lidH = 0.6;

  for (let y = 0; y >= -lidH; y -= 0.2) {
    for (let u = -lidW; u <= lidW; u += step) {
      const isRibU = Math.abs(u) < 0.34;
      lidVoxels.push({
        lx: u,
        ly: y,
        lz: lidD,
        nx: 0,
        ny: 0,
        nz: 1,
        isRibbon: isRibU,
        isLid: true,
        isBow: false,
      });
      lidVoxels.push({
        lx: u,
        ly: y,
        lz: -lidD,
        nx: 0,
        ny: 0,
        nz: -1,
        isRibbon: isRibU,
        isLid: true,
        isBow: false,
      });
    }
    for (let w = -lidD; w <= lidD; w += step) {
      const isRibW = Math.abs(w) < 0.34;
      lidVoxels.push({
        lx: lidW,
        ly: y,
        lz: w,
        nx: 1,
        ny: 0,
        nz: 0,
        isRibbon: isRibW,
        isLid: true,
        isBow: false,
      });
      lidVoxels.push({
        lx: -lidW,
        ly: y,
        lz: w,
        nx: -1,
        ny: 0,
        nz: 0,
        isRibbon: isRibW,
        isLid: true,
        isBow: false,
      });
    }
  }

  for (let u = -lidW; u <= lidW; u += step) {
    for (let w = -lidD; w <= lidD; w += step) {
      const isRib = Math.abs(u) < 0.34 || Math.abs(w) < 0.34;
      lidVoxels.push({
        lx: u,
        ly: -lidH,
        lz: w,
        nx: 0,
        ny: -1,
        nz: 0,
        isRibbon: isRib,
        isLid: true,
        isBow: false,
      });
    }
  }

  for (let a = 0; a < 28; a++) {
    const t = (a / 28) * Math.PI * 2;
    const loopR = 0.65 * Math.abs(Math.sin(t * 2));
    const bx = Math.cos(t) * loopR;
    const bz = Math.sin(t) * loopR * 0.65;
    const by = -lidH - 0.12 - Math.abs(Math.sin(t * 2)) * 0.45;
    lidVoxels.push({
      lx: bx,
      ly: by,
      lz: bz,
      nx: Math.cos(t),
      ny: -0.6,
      nz: Math.sin(t),
      isRibbon: true,
      isLid: true,
      isBow: true,
    });
  }

  const sparkles: { dx: number; dz: number; speed: number; phase: number }[] = [];
  for (let i = 0; i < 20; i++) {
    const ang = i * 2.39996;
    const rad = 0.32 + ((i * 7) % 10) * 0.1;
    sparkles.push({
      dx: Math.cos(ang) * rad,
      dz: Math.sin(ang) * rad,
      speed: 1.7 + (i % 5) * 0.4,
      phase: (i / 20) * Math.PI * 2,
    });
  }

  return { bodyVoxels, lidVoxels, sparkles };
}

export function evaluateBoxAppearance(
  sinceAppearMs: number,
  staggerMs: number,
  reducedMotion: boolean
): number {
  if (reducedMotion) return 1;
  return easeOutCubic(clamp01((sinceAppearMs - staggerMs) / GIFT_CONFIG.APPEAR_MS));
}

export function evaluateBoxLidOpen(
  sinceOpenedMs: number | undefined,
  reducedMotion: boolean
): { lidAngleRad: number; sparkleT: number } {
  if (sinceOpenedMs === undefined) {
    return { lidAngleRad: 0, sparkleT: 0 };
  }
  if (reducedMotion) {
    return { lidAngleRad: -1.65, sparkleT: 0.45 };
  }
  const lidT = easeOutCubic(clamp01(sinceOpenedMs / GIFT_CONFIG.LID_OPEN_MS));
  return {
    lidAngleRad: -1.65 * lidT,
    sparkleT: sinceOpenedMs / GIFT_CONFIG.SPARKLE_CYCLE_MS,
  };
}
