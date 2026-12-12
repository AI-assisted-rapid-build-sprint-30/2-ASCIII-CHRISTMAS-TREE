import { clamp01, easeOutCubic } from '../animation/controller';
import {
  ClickFireworkBurst,
  FireworkRay,
  forEachClickFireworkParticle,
  forEachFireworkParticle,
} from '../animation/fireworks';
import {
  evaluateBoxAppearance,
  evaluateBoxLidOpen,
  GIFT_SPECS,
  GiftHitBox,
  GiftModel,
} from '../animation/giftBox';
import { forEachShootingStarParticle } from '../animation/shootingStar';
import { SNOW_CONFIG, SnowField } from '../animation/snowfall';
import { SPIRAL_CONFIG } from '../animation/spiralConfig';
import { BeatMetrics } from '../audio/christmasAudio';
import { RenderMetrics, TreeGeometry } from './types';

// Pre-computed ASCII character strings & quantized color lookup cache (zero per-frame string allocs)
const CHAR_STRINGS: string[] = Array.from({ length: 128 }, (_, i) =>
  String.fromCharCode(i)
);
const EXTRA_CHAR_STAR = String.fromCharCode(10022); // '✦'
const COLOR_CACHE = new Map<number, string>();

function getCachedChar(code: number): string {
  if (code < 128) return CHAR_STRINGS[code];
  if (code === 10022) return EXTRA_CHAR_STAR;
  return String.fromCharCode(code);
}

function getCachedColor(packed: number, r: number, g: number, b: number): string {
  let s = COLOR_CACHE.get(packed);
  if (!s) {
    if (COLOR_CACHE.size > 6000) COLOR_CACHE.clear();
    s = `rgb(${r},${g},${b})`;
    COLOR_CACHE.set(packed, s);
  }
  return s;
}

// Cell type constants for Z-buffer & halo logic
const TYPE_EMPTY = 0;
const TYPE_GROUND = 1;
const TYPE_TRUNK = 2;
const TYPE_FOLIAGE = 3;
const TYPE_BAUBLE = 4;
const TYPE_STAR = 5;
const TYPE_LIGHT = 6;

const TRUNK_CHARS = ':;|/\\#';
const GROUND_CHARS = '.,:-~';

const FESTIVE_WORDS = [
  'christmas',
  'gifts',
  'snow',
  'merry',
  'noel',
  'winter',
  'joy',
  'jingle',
  'pine',
  'star',
  'magic',
  'peace',
];
const WORD_TAPE = FESTIVE_WORDS.join('   ') + '   ';
const WORD_TAPE_LEN = WORD_TAPE.length;

// Directional light vectors (upper-left-front warm key + right-back cool emerald rim)
const keyLen = Math.hypot(-0.70, -0.44, 0.56);
const LX = -0.70 / keyLen;
const LY = -0.44 / keyLen;
const LZ = 0.56 / keyLen;

const rimLen = Math.hypot(0.84, -0.16, -0.52);
const RXL = 0.84 / rimLen;
const RYL = -0.16 / rimLen;
const RZL = -0.52 / rimLen;

const hLen = Math.hypot(LX, LY, LZ + 1);
const HX = LX / hLen;
const HY = LY / hLen;
const HZ = (LZ + 1) / hLen;

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function computeWrapPhase(x: number, z: number): number {
  const theta = Math.atan2(z, x);
  return ((Math.PI - theta) / (Math.PI * 2) + 1) % 1.0;
}

function computeBottomToTopHelicalOrder(
  uBottomToTop: number,
  wrapPhase: number,
  minOrder: number,
  maxOrder: number
): number {
  const wraps = SPIRAL_CONFIG.REVEAL_WRAPS;
  const k = Math.floor(uBottomToTop * wraps - wrapPhase + 0.5);
  const helicalTurn = clamp01((k + wrapPhase) / wraps);
  return minOrder + helicalTurn * (maxOrder - minOrder);
}

function sampleRibbonColor(t: number): [number, number, number] {
  const palette = SPIRAL_CONFIG.RIBBON_PALETTE;
  const len = palette.length;
  const wrapped = ((t % 1) + 1) % 1;
  const scaled = wrapped * len;
  const idx0 = Math.floor(scaled) % len;
  const idx1 = (idx0 + 1) % len;
  const frac = scaled - Math.floor(scaled);
  const smooth = frac * frac * (3 - 2 * frac);
  const c0 = palette[idx0];
  const c1 = palette[idx1];
  return [
    c0[0] + (c1[0] - c0[0]) * smooth,
    c0[1] + (c1[1] - c0[1]) * smooth,
    c0[2] + (c1[2] - c0[2]) * smooth,
  ];
}

function selectFoliageChar(
  lum: number,
  edge: number,
  col: number,
  row: number,
  rx: number
): number {
  const hash = ((col * 73856093) ^ (row * 19349663)) >>> 0;
  const pick = hash % 100;

  if (edge < 0.12) {
    if (pick < 30) return 64; // '@'
    if (pick < 60) return 38; // '&'
    if (pick < 85) return 35; // '#'
    return 37; // '%'
  }

  if (edge > 0.72 && lum > 0.34) {
    if (lum > 0.72) {
      if (pick < 35) return 42; // '*'
      if (pick < 62) return 43; // '+'
      if (pick < 80) return 94; // '^'
      return rx < 0 ? 47 : 92; // '/' or '\'
    }
    if (pick < 28) return 94; // '^'
    if (pick < 52) return rx < 0 ? 47 : 92; // '/' or '\'
    if (pick < 74) return 43; // '+'
    if (pick < 90) return 42; // '*'
    return 39; // '\''
  }

  if (lum > 0.74) {
    if (pick < 34) return 42; // '*'
    if (pick < 60) return 43; // '+'
    if (pick < 78) return 35; // '#'
    if (pick < 90) return 37; // '%'
    return 94; // '^'
  }

  if (lum > 0.42) {
    if (pick < 22) return 37; // '%'
    if (pick < 42) return 43; // '+'
    if (pick < 58) return 42; // '*'
    if (pick < 74) return 59; // ';'
    if (pick < 88) return 126; // '~'
    return 61; // '='
  }

  if (lum > 0.22) {
    if (pick < 26) return 35; // '#'
    if (pick < 48) return 38; // '&'
    if (pick < 68) return 58; // ':'
    if (pick < 85) return 59; // ';'
    return 44; // ','
  }

  if (pick < 35) return 64; // '@'
  if (pick < 65) return 58; // ':'
  return 46; // '.'
}

export interface RenderTreeOptions {
  viewAngle: number;
  spiralElapsedMs?: number;
  staticRibbon?: boolean;
  pinnedRibbonWaveSec?: number;
  snowField?: SnowField;
  snowElapsedMs?: number;
  staticSnow?: boolean;
  fireworks?: {
    rays: FireworkRay[][];
    elapsedMs: number;
    staticMode: boolean;
  };
  clickFireworks?: {
    bursts: readonly ClickFireworkBurst[];
    nowMs: number;
    staticMode: boolean;
  };
  gift?: {
    model: GiftModel;
    globalMs: number;
    appearStartMs: number;
    openedAtMs: Record<number, number>;
    hoveredGiftId: number | null;
    reducedMotion: boolean;
  };
  twinkle?: {
    elapsedMs: number;
    staticMode: boolean;
  };
  shootingStar?: {
    elapsedMs: number;
    staticMode: boolean;
  };
  /** Real-time FFT music beat metrics for syncing tree light brightness */
  musicBeat?: BeatMetrics;
}

/**
 * Reusable zero-GC 3D Z-buffer ASCII tree renderer.
 * Supports smooth 60fps mouse/auto 3D Y-axis rotation, deep 3D foliage lighting,
 * 3D helical reveal with swirling in-flight points, and a thin contrast light ribbon.
 */
export class TreeCanvasRenderer {
  private cols = 0;
  private rows = 0;
  private lastCellW = 1;
  private lastCellH = 1;
  private lastCx = 0;
  private lastCy = 0;
  private lastFov = 100;
  private lastCamDist = 46;
  private lastAspectX = 1;
  private zBuf = new Float32Array(0);
  private charBuf = new Uint16Array(0);
  private rBuf = new Uint8Array(0);
  private gBuf = new Uint8Array(0);
  private bBuf = new Uint8Array(0);
  private typeBuf = new Uint8Array(0);

  private ensureBuffers(cols: number, rows: number) {
    const size = cols * rows;
    if (this.cols === cols && this.rows === rows && this.zBuf.length === size) {
      return;
    }
    this.cols = cols;
    this.rows = rows;
    this.zBuf = new Float32Array(size);
    this.charBuf = new Uint16Array(size);
    this.rBuf = new Uint8Array(size);
    this.gBuf = new Uint8Array(size);
    this.bBuf = new Uint8Array(size);
    this.typeBuf = new Uint8Array(size);
  }

  render(
    canvas: HTMLCanvasElement,
    geometry: TreeGeometry,
    width: number,
    height: number,
    dpr: number,
    options: RenderTreeOptions
  ): RenderMetrics {
    const ctx = canvas.getContext('2d', { alpha: false });
    const safeDpr = Math.min(Math.max(dpr, 1), 1.5);
    const safeW = Math.max(240, Math.floor(width));
    const safeH = Math.max(300, Math.floor(height));

    let fontSize: number;
    if (safeW >= 960 && safeH >= 520) {
      fontSize = 4.25;
    } else if (safeW >= 680) {
      fontSize = 4.7;
    } else {
      fontSize = 5.0;
    }

    const rawCellW = fontSize * 0.56;
    const rawCellH = fontSize * 0.9;

    const cols = Math.max(64, Math.min(380, Math.floor(safeW / rawCellW)));
    const rows = Math.max(68, Math.min(220, Math.floor(safeH / rawCellH)));
    const cellW = safeW / cols;
    const cellH = safeH / rows;

    this.ensureBuffers(cols, rows);
    const { zBuf, charBuf, rBuf, gBuf, bBuf, typeBuf } = this;

    zBuf.fill(-9999);
    charBuf.fill(32);
    typeBuf.fill(TYPE_EMPTY);

    const cx = cols * 0.5;
    const cy = rows * (safeW < 768 ? 0.442 : 0.468);
    const camDist = 46;
    const aspectX = cellH / cellW;
    const maxGroundRadius = 19.6;
    const maxFovByHeight = rows * 0.81;
    const maxFovByWidth = (cols * 0.92) / ((maxGroundRadius / 42) * aspectX * 2);
    const fov = Math.min(maxFovByHeight, maxFovByWidth);
    const scaleFactor = 1.0;

    this.lastCellW = cellW;
    this.lastCellH = cellH;
    this.lastCx = cx;
    this.lastCy = cy;
    this.lastFov = fov;
    this.lastCamDist = camDist;
    this.lastAspectX = aspectX;

    const starProjY = cy + geometry.starCenterY * ((fov / camDist) * scaleFactor);
    const starScreenX = cx * cellW;
    const starScreenY = starProjY * cellH;
    const treeCenterX = cx * cellW;
    const treeCenterY = cy * cellH;

    if (!ctx) {
      return {
        cols,
        rows,
        visibleChars: 0,
        fontSize,
        starScreenX,
        starScreenY,
        treeCenterX,
        treeCenterY,
      };
    }

    const targetW = Math.floor(safeW * safeDpr);
    const targetH = Math.floor(safeH * safeDpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);

    const elapsedMs = options.spiralElapsedMs;
    const staticRibbon = options.staticRibbon === true;
    const hasPinnedRibbon = options.pinnedRibbonWaveSec !== undefined;

    const revealDuration = SPIRAL_CONFIG.REVEAL_DURATION_MS;
    const pauseMs = SPIRAL_CONFIG.PAUSE_AFTER_REVEAL_MS;
    const ribbonDescendMs = SPIRAL_CONFIG.RIBBON_DESCEND_MS;
    const ribbonStartMs = revealDuration + pauseMs;

    const isRevealing = elapsedMs !== undefined && elapsedMs < revealDuration;
    const revealT = isRevealing ? clamp01(elapsedMs / revealDuration) : 1;

    const showRibbon =
      staticRibbon ||
      hasPinnedRibbon ||
      (elapsedMs !== undefined && elapsedMs > ribbonStartMs);
    const descendT =
      staticRibbon || hasPinnedRibbon
        ? 1
        : elapsedMs !== undefined && elapsedMs > ribbonStartMs
          ? clamp01((elapsedMs - ribbonStartMs) / ribbonDescendMs)
          : 0;
    const waveTimeSec = staticRibbon
      ? 0
      : hasPinnedRibbon
        ? options.pinnedRibbonWaveSec!
        : elapsedMs !== undefined && elapsedMs > ribbonStartMs
          ? (elapsedMs - ribbonStartMs) / 1000
          : 0;

    const cosA = Math.cos(options.viewAngle);
    const sinA = Math.sin(options.viewAngle);
    const fadeWindow = 0.065;

    const ribbonTape = SPIRAL_CONFIG.RIBBON_TAPE;
    const ribbonTapeLen = ribbonTape.length;
    const rWraps = SPIRAL_CONFIG.RIBBON_WRAPS;
    const rHalf = SPIRAL_CONFIG.RIBBON_HALF_THICKNESS;
    const colorSpeed = SPIRAL_CONFIG.COLOR_CYCLE_SPEED;
    const twinkleSpeed = SPIRAL_CONFIG.TWINKLE_SPEED;
    const musicActive = options.musicBeat?.active === true;
    const beat = musicActive ? Math.max(0, Math.min(1, options.musicBeat!.beat)) : 0;
    const bass = musicActive ? Math.max(0, Math.min(1, options.musicBeat!.bass)) : 0;
    const treble = musicActive ? Math.max(0, Math.min(1, options.musicBeat!.treble)) : 0;
    // Wide dynamic contrast when music plays: cozy low glow between beats, vivid flare on beats
    const beatRibbonGain = musicActive ? 0.42 + beat * 1.18 : 1.0;
    const groundBeatGain = musicActive ? 0.78 + bass * 0.65 : 1.0;

    // 1. GROUND SHADOW & GOLDEN SPIRALS
    const { ground } = geometry;
    for (let i = 0; i < ground.count; i++) {
      let gx = ground.x[i];
      const gy = ground.y[i];
      let gz = ground.z[i];

      let spark = 0;
      let fadeScale = 1;
      if (isRevealing) {
        const d = ground.dist[i];
        const wrapPhase = computeWrapPhase(gx, gz);
        const order = Math.min(
          0.14,
          (1 - d) * 0.08 + ((wrapPhase + d * 1.5) % 1.0) * 0.055
        );
        const rawLocal = (revealT - order * (1 - fadeWindow)) / fadeWindow;
        if (rawLocal <= 0) continue;
        if (rawLocal < 1) {
          const eased = easeOutCubic(rawLocal);
          const unsettled = 1 - eased;
          const rSwirl = 1 + unsettled * 0.25;
          const ang = unsettled * 0.7;
          const cs = Math.cos(ang);
          const sn = Math.sin(ang);
          const tx = (gx * cs - gz * sn) * rSwirl;
          const tz = (gx * sn + gz * cs) * rSwirl;
          gx = tx;
          gz = tz;
          spark = Math.sin(rawLocal * Math.PI);
          fadeScale = eased;
        }
      }

      const rx = gx * cosA - gz * sinA;
      const rz = gx * sinA + gz * cosA;
      const denom = camDist - rz;
      if (denom <= 2) continue;

      const sc = (fov / denom) * scaleFactor;
      const col = Math.round(cx + rx * sc * aspectX);
      const row = Math.round(cy + gy * sc);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

      const gold = ground.gold[i];
      const idx = row * cols + col;
      const zVal = rz + gold * 0.14;
      if (zVal <= zBuf[idx]) continue;

      zBuf[idx] = zVal;
      typeBuf[idx] = TYPE_GROUND;

      const d = ground.dist[i];
      const fade = Math.max(0, 1 - d);

      if (gold > 0.14) {
        if (gold > 0.78) charBuf[idx] = 43; // '+'
        else if (gold > 0.5) charBuf[idx] = 61; // '='
        else if (gold > 0.28) charBuf[idx] = 45; // '-'
        else charBuf[idx] = 58; // ':'

        const depthShade = 0.66 + 0.34 * ((rz + 15.8) / 31.6);
        const lum = Math.min(1, (0.35 + gold * 0.65) * depthShade) * groundBeatGain;
        rBuf[idx] = clampByte((116 + lum * 72 + spark * 70 + bass * 42) * fadeScale);
        gBuf[idx] = clampByte((92 + lum * 60 + spark * 70 + bass * 34) * fadeScale);
        bBuf[idx] = clampByte((36 + lum * 36 + spark * 45 + bass * 12) * fadeScale);
      } else {
        const chIdx = Math.min(
          GROUND_CHARS.length - 1,
          Math.floor(fade * GROUND_CHARS.length)
        );
        charBuf[idx] = GROUND_CHARS.charCodeAt(chIdx);
        rBuf[idx] = clampByte((18 + fade * 20 + spark * 40) * fadeScale);
        gBuf[idx] = clampByte((28 + fade * 24 + spark * 55) * fadeScale);
        bBuf[idx] = clampByte((22 + fade * 16 + spark * 45) * fadeScale);
      }
    }

    // 2. CYLINDRICAL BARK TRUNK
    const { trunk } = geometry;
    for (let i = 0; i < trunk.count; i++) {
      let tx = trunk.x[i];
      const ty = trunk.y[i];
      let tz = trunk.z[i];

      let spark = 0;
      let fadeScale = 1;
      if (isRevealing) {
        const wrapPhase = computeWrapPhase(tx, tz);
        const uTrunk = 1 - trunk.heightFrac[i];
        const order = 0.1 + uTrunk * 0.11 + wrapPhase * 0.03;
        const rawLocal = (revealT - order * (1 - fadeWindow)) / fadeWindow;
        if (rawLocal <= 0) continue;
        if (rawLocal < 1) {
          const eased = easeOutCubic(rawLocal);
          const unsettled = 1 - eased;
          const rSwirl = 1 + unsettled * 0.45;
          const ang = unsettled * 1.1;
          const cs = Math.cos(ang);
          const sn = Math.sin(ang);
          const nx = (tx * cs - tz * sn) * rSwirl;
          const nz = (tx * sn + tz * cs) * rSwirl;
          tx = nx;
          tz = nz;
          spark = Math.sin(rawLocal * Math.PI);
          fadeScale = eased;
        }
      }

      const rx = tx * cosA - tz * sinA;
      const rz = tx * sinA + tz * cosA;
      const denom = camDist - rz;
      if (denom <= 2) continue;

      const sc = (fov / denom) * scaleFactor;
      const col = Math.round(cx + rx * sc * aspectX);
      const row = Math.round(cy + ty * sc);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

      const idx = row * cols + col;
      if (rz <= zBuf[idx]) continue;

      const nx = trunk.nx[i];
      const ny = trunk.ny[i];
      const nz = trunk.nz[i];
      const rnx = nx * cosA - nz * sinA;
      const rnz = nx * sinA + nz * cosA;

      const diff = Math.max(0, rnx * LX + ny * LY + rnz * LZ);
      const rim = Math.max(0, rnx * RXL + ny * RYL + rnz * RZL);
      const depthCue = Math.max(0.55, Math.min(1.08, 0.8 + rz * 0.1));
      const lum = Math.min(
        1,
        Math.max(0.14, (0.2 + diff * 0.78 + rim * 0.14) * trunk.bark[i] * depthCue)
      );

      let cr: number;
      let cg: number;
      let cb: number;
      if (lum > 0.55) {
        const k = (lum - 0.55) / 0.45;
        cr = 158 + k * 60;
        cg = 90 + k * 65;
        cb = 48 + k * 54;
      } else {
        const k = lum / 0.55;
        cr = 64 + k * 94;
        cg = 33 + k * 57;
        cb = 18 + k * 30;
      }

      const barkIdx = Math.min(
        TRUNK_CHARS.length - 1,
        Math.floor(lum * TRUNK_CHARS.length)
      );
      zBuf[idx] = rz;
      charBuf[idx] = TRUNK_CHARS.charCodeAt(barkIdx);
      rBuf[idx] = clampByte((cr + spark * 75) * fadeScale);
      gBuf[idx] = clampByte((cg + spark * 65) * fadeScale);
      bBuf[idx] = clampByte((cb + spark * 45) * fadeScale);
      typeBuf[idx] = TYPE_TRUNK;
    }

    // 3. VOLUMETRIC PINE FOLIAGE (WITH 3D DEPTH SHADING + HELICAL REVEAL + THIN LIGHT RIBBON)
    const { foliage } = geometry;
    for (let i = 0; i < foliage.count; i++) {
      let fx = foliage.x[i];
      let fy = foliage.y[i];
      let fz = foliage.z[i];
      const hFrac = foliage.heightFrac[i];
      const worldWrapPhase = computeWrapPhase(fx, fz);

      let spark = 0;
      let fadeScale = 1;
      if (isRevealing) {
        const order = computeBottomToTopHelicalOrder(
          1 - hFrac,
          worldWrapPhase,
          0.21,
          0.92
        );
        const rawLocal = (revealT - order * (1 - fadeWindow)) / fadeWindow;
        if (rawLocal <= 0) continue;
        if (rawLocal < 1) {
          const eased = easeOutCubic(rawLocal);
          const unsettled = 1 - eased;
          const rSwirl = 1 + unsettled * unsettled * 0.58;
          const ang = unsettled * 1.65;
          const cs = Math.cos(ang);
          const sn = Math.sin(ang);
          const tx = (fx * cs - fz * sn) * rSwirl;
          const tz = (fx * sn + fz * cs) * rSwirl;
          fx = tx;
          fz = tz;
          fy -= unsettled * 0.85;
          spark = Math.sin(rawLocal * Math.PI);
          fadeScale = eased;
        }
      }

      const rx = fx * cosA - fz * sinA;
      const rz = fx * sinA + fz * cosA;
      const denom = camDist - rz;
      if (denom <= 2) continue;

      const sc = (fov / denom) * scaleFactor;
      const col = Math.round(cx + rx * sc * aspectX);
      const row = Math.round(cy + fy * sc);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

      const idx = row * cols + col;
      if (rz <= zBuf[idx]) continue;

      const nx = foliage.nx[i];
      const ny = foliage.ny[i];
      const nz = foliage.nz[i];
      const rnx = nx * cosA - nz * sinA;
      const rnz = nx * sinA + nz * cosA;

      const diff = Math.max(0, rnx * LX + ny * LY + rnz * LZ);
      const rim = Math.max(0, rnx * RXL + ny * RYL + rnz * RZL);
      const edge = foliage.edge[i];

      // Strong 3D Z-depth cue so foreground boughs pop and recessed/back foliage drops into rich shadow
      const depthCue = Math.max(0.46, Math.min(1.14, 0.72 + (rz / 10.5) * 0.34));
      const starWarmth = hFrac < 0.16 ? (1 - hFrac / 0.16) * 0.22 : 0;

      let lum =
        (0.14 + diff * 0.86 + rim * 0.24) * foliage.ao[i] * depthCue +
        starWarmth * 0.35;
      lum = Math.max(0.08, Math.min(1.0, lum));

      let cr: number;
      let cg: number;
      let cb: number;
      if (lum > 0.72) {
        const k = (lum - 0.72) / 0.28;
        cr = 136 + k * 88;
        cg = 232 + k * 23;
        cb = 64 + k * 66;
      } else if (lum > 0.40) {
        const k = (lum - 0.40) / 0.32;
        cr = 20 + k * 116;
        cg = 148 + k * 84;
        cb = 68 - k * 4;
      } else {
        const k = (lum - 0.08) / 0.32;
        cr = 6 + k * 14;
        cg = 40 + k * 108;
        cb = 24 + k * 44;
      }

      if (rim > 0.32) {
        const rk = (rim - 0.32) * 0.52;
        cr += rk * 16;
        cg += rk * 72;
        cb += rk * 68;
      }

      if (starWarmth > 0) {
        cr += starWarmth * 165;
        cg += starWarmth * 124;
        cb += starWarmth * 26;
      }

      let chCode: number;
      if (lum > 0.44 && edge > 0.14 && row % 2 === 0) {
        const tapeIdx = (col + row * 11) % WORD_TAPE_LEN;
        const wCode = WORD_TAPE.charCodeAt(tapeIdx);
        if (wCode !== 32) {
          chCode = lum > 0.74 ? wCode - 32 : wCode;
        } else {
          chCode = selectFoliageChar(lum, edge, col, row, rx);
        }
      } else {
        chCode = selectFoliageChar(lum, edge, col, row, rx);
      }

      // Phase 2: Thin, high-contrast 3D helical light ribbon wrapped in world space
      if (showRibbon && rz >= -0.35) {
        const screenWrapPhase = computeWrapPhase(rx, rz);
        const phase = hFrac * rWraps - screenWrapPhase;
        const nearestPass = Math.round(phase);
        const fracDist = Math.abs(phase - nearestPass);
        const dh = fracDist / rWraps;
        const dist = dh / rHalf;
        const arcPos = clamp01((nearestPass + screenWrapPhase) / rWraps);

        if (dist < 1.32 && arcPos <= descendT) {
          const [rr, rg, rb] = sampleRibbonColor(
            arcPos * 2.3 - waveTimeSec * colorSpeed + treble * 0.14
          );
          const twinkle =
            (staticRibbon
              ? 1.0
              : 0.90 +
                0.20 * Math.sin(waveTimeSec * twinkleSpeed + col * 0.62 + row * 1.13)) *
            beatRibbonGain;
          const headSpark =
            descendT < 1 && descendT - arcPos < 0.045
              ? (1 - (descendT - arcPos) / 0.045) * 0.45
              : 0;

          if (dist <= 0.74) {
            const tapeChar = ribbonTape.charCodeAt((col + row * 2) % ribbonTapeLen);
            if (tapeChar !== 32) {
              chCode = musicActive && beat > 0.58 && (col + row) % 3 === 0 ? 10022 : tapeChar; // '✦' sparkle peak
              const boost = Math.min(1.65, twinkle + headSpark + (musicActive ? beat * 0.35 : 0.14));
              cr = (rr * 0.74 + 78 * (0.4 + beat * 0.9)) * boost;
              cg = (rg * 0.74 + 78 * (0.4 + beat * 0.9)) * boost;
              cb = (rb * 0.74 + 78 * (0.4 + beat * 0.9)) * boost;
            } else {
              // Darken green needle directly under the ribbon gap, tinted bright with ribbon color
              cr = cr * 0.22 + rr * 0.72 * twinkle;
              cg = cg * 0.22 + rg * 0.72 * twinkle;
              cb = cb * 0.22 + rb * 0.72 * twinkle;
            }
          } else {
            // Crisp dark-contrast rim + vivid beat glow halo around the ribbon
            const rimEdge = 1 - (dist - 0.74) / 0.58;
            const rimGlow = 0.34 + beat * 0.52;
            cr = cr * 0.42 + rr * rimGlow * rimEdge * twinkle;
            cg = cg * 0.42 + rg * rimGlow * rimEdge * twinkle;
            cb = cb * 0.42 + rb * rimGlow * rimEdge * twinkle;
          }
        }
      }

      zBuf[idx] = rz;
      charBuf[idx] = chCode;
      rBuf[idx] = clampByte((cr + spark * 75) * fadeScale);
      gBuf[idx] = clampByte((cg + spark * 115) * fadeScale);
      bBuf[idx] = clampByte((cb + spark * 90) * fadeScale);
      typeBuf[idx] = TYPE_FOLIAGE;
    }

    // 4. 3D-SHADED BAUBLES (CRIMSON & WARM GOLD)
    const { baubles } = geometry;
    const treeHeightSpan = Math.max(1, geometry.botY - geometry.topY);
    for (let i = 0; i < baubles.count; i++) {
      let bx = baubles.x[i];
      let by = baubles.y[i];
      let bz = baubles.z[i];

      let spark = 0;
      let fadeScale = 1;
      if (isRevealing) {
        const hFrac = clamp01((by - geometry.topY) / treeHeightSpan);
        const wrapPhase = computeWrapPhase(bx, bz);
        const order = computeBottomToTopHelicalOrder(
          1 - hFrac,
          wrapPhase,
          0.22,
          0.93
        );
        const rawLocal = (revealT - order * (1 - fadeWindow)) / fadeWindow;
        if (rawLocal <= 0) continue;
        if (rawLocal < 1) {
          const eased = easeOutCubic(rawLocal);
          const unsettled = 1 - eased;
          const rSwirl = 1 + unsettled * unsettled * 0.58;
          const ang = unsettled * 1.65;
          const cs = Math.cos(ang);
          const sn = Math.sin(ang);
          const tx = (bx * cs - bz * sn) * rSwirl;
          const tz = (bx * sn + bz * cs) * rSwirl;
          bx = tx;
          bz = tz;
          by -= unsettled * 0.85;
          spark = Math.sin(rawLocal * Math.PI);
          fadeScale = eased;
        }
      }

      const rx = bx * cosA - bz * sinA;
      const rz = bx * sinA + bz * cosA;
      const denom = camDist - rz;
      if (denom <= 2) continue;

      const sc = (fov / denom) * scaleFactor;
      const col = Math.round(cx + rx * sc * aspectX);
      const row = Math.round(cy + by * sc);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

      const idx = row * cols + col;
      const zVal = rz + 0.22;
      if (zVal <= zBuf[idx]) continue;

      const nx = baubles.nx[i];
      const ny = baubles.ny[i];
      const nz = baubles.nz[i];
      const rnx = nx * cosA - nz * sinA;
      const rnz = nx * sinA + nz * cosA;

      const diff = Math.max(0, rnx * LX + ny * LY + rnz * LZ);
      const specDot = Math.max(0, rnx * HX + ny * HY + rnz * HZ);
      const spec = Math.pow(specDot, 13);
      const depthCue = Math.max(0.55, Math.min(1.1, 0.78 + (rz / 11) * 0.28));

      // Gentle staggered ornament glint + strong bass beat pulse
      let twinkleBoost = musicActive ? 0.85 + bass * 0.48 : 1.0;
      if (options.twinkle && !options.twinkle.staticMode) {
        const baubleIdx = Math.floor(i / 72);
        const pulse =
          0.5 +
          0.5 *
            Math.sin(
              (options.twinkle.elapsedMs / 1000) * 1.9 + baubleIdx * 1.618
            );
        twinkleBoost = (0.94 + pulse * 0.24) * (musicActive ? 0.85 + bass * 0.48 : 1.0);
      }

      const isGold = baubles.kind[i] === 1;
      let cr: number;
      let cg: number;
      let cb: number;
      if (isGold) {
        cr = (198 + diff * 57 + spec * 145) * depthCue * twinkleBoost;
        cg = (140 + diff * 84 + spec * 140) * depthCue * twinkleBoost;
        cb = (22 + diff * 28 + spec * 185) * depthCue * twinkleBoost;
      } else {
        cr = (172 + diff * 83 + spec * 180) * depthCue * twinkleBoost;
        cg = (12 + diff * 42 + spec * 230) * depthCue * twinkleBoost;
        cb = (32 + diff * 32 + spec * 220) * depthCue * twinkleBoost;
      }

      let chCode: number;
      if (spec > 0.52) chCode = 64; // '@'
      else if (spec > 0.2) chCode = 42; // '*'
      else if (diff > 0.62) chCode = 35; // '#'
      else if (diff > 0.34) chCode = 79; // 'O'
      else if (diff > 0.14) chCode = 48; // '0'
      else chCode = 111; // 'o'

      zBuf[idx] = zVal;
      charBuf[idx] = chCode;
      rBuf[idx] = clampByte((cr + spark * 70) * fadeScale);
      gBuf[idx] = clampByte((cg + spark * 70) * fadeScale);
      bBuf[idx] = clampByte((cb + spark * 70) * fadeScale);
      typeBuf[idx] = TYPE_BAUBLE;

      if (diff > 0.4 && fadeScale > 0.9) {
        const haloOffsets = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ];
        for (let h = 0; h < 4; h++) {
          const hc = col + haloOffsets[h][0];
          const hr = row + haloOffsets[h][1];
          if (hc >= 0 && hc < cols && hr >= 0 && hr < rows) {
            const hIdx = hr * cols + hc;
            if (typeBuf[hIdx] === TYPE_FOLIAGE && Math.abs(zBuf[hIdx] - rz) < 1.9) {
              if (isGold) {
                rBuf[hIdx] = clampByte(rBuf[hIdx] + 34);
                gBuf[hIdx] = clampByte(gBuf[hIdx] + 24);
                bBuf[hIdx] = clampByte(bBuf[hIdx] + 4);
              } else {
                rBuf[hIdx] = clampByte(rBuf[hIdx] + 36);
                gBuf[hIdx] = clampByte(gBuf[hIdx] + 6);
                bBuf[hIdx] = clampByte(bBuf[hIdx] + 10);
              }
            }
          }
        }
      }
    }

    // 5. WARM FAIRY LIGHTS NESTLED IN FOLIAGE
    const { fairyLights } = geometry;
    for (let i = 0; i < fairyLights.count; i++) {
      let lx = fairyLights.x[i];
      let ly = fairyLights.y[i];
      let lz = fairyLights.z[i];

      let fadeScale = 1;
      if (isRevealing) {
        const hFrac = clamp01((ly - geometry.topY) / treeHeightSpan);
        const wrapPhase = computeWrapPhase(lx, lz);
        const order = computeBottomToTopHelicalOrder(
          1 - hFrac,
          wrapPhase,
          0.22,
          0.93
        );
        const rawLocal = (revealT - order * (1 - fadeWindow)) / fadeWindow;
        if (rawLocal <= 0) continue;
        if (rawLocal < 1) {
          const eased = easeOutCubic(rawLocal);
          const unsettled = 1 - eased;
          const rSwirl = 1 + unsettled * unsettled * 0.58;
          const ang = unsettled * 1.65;
          const cs = Math.cos(ang);
          const sn = Math.sin(ang);
          lx = (lx * cs - lz * sn) * rSwirl;
          lz = (lx * sn + lz * cs) * rSwirl;
          ly -= unsettled * 0.85;
          fadeScale = eased;
        }
      }

      const rx = lx * cosA - lz * sinA;
      const rz = lx * sinA + lz * cosA;
      const denom = camDist - rz;
      if (denom <= 2 || rz < -1.2) continue;

      const sc = (fov / denom) * scaleFactor;
      const col = Math.round(cx + rx * sc * aspectX);
      const row = Math.round(cy + ly * sc);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

      const idx = row * cols + col;
      const zVal = rz + 0.48;
      if (zVal <= zBuf[idx] || typeBuf[idx] === TYPE_BAUBLE) continue;

      let warm = 0.72 + 0.28 * Math.sin(fairyLights.phase[i]);
      let twinkleAlpha = 1.0;
      if (options.twinkle) {
        if (options.twinkle.staticMode) {
          warm = 1.05;
        } else {
          const tSec = options.twinkle.elapsedMs / 1000;
          const speed = 1.8 + (i % 5) * 0.42;
          const pulse = 0.5 + 0.5 * Math.sin(tSec * speed + fairyLights.phase[i] * 2.1);
          warm = 0.42 + pulse * 0.85;
          twinkleAlpha = 0.52 + pulse * 0.62;
        }
      }
      const beatSelect = i % 2 === 0 ? bass : treble;
      const bulbBeat = Math.max(beat * 0.7, beatSelect);
      if (musicActive) {
        warm = warm * (0.45 + bulbBeat * 1.25);
        twinkleAlpha = twinkleAlpha * (0.34 + bulbBeat * 1.25);
      }

      zBuf[idx] = zVal;
      charBuf[idx] =
        musicActive && bulbBeat > 0.62
          ? 42
          : warm > 0.92
            ? 42
            : warm > 0.58
              ? 43
              : 46; // '*', '+', '.'
      rBuf[idx] = clampByte(255 * fadeScale * twinkleAlpha);
      gBuf[idx] = clampByte((214 + warm * 41) * fadeScale * twinkleAlpha);
      bBuf[idx] = clampByte((118 + warm * 105) * fadeScale * twinkleAlpha);
      typeBuf[idx] = TYPE_LIGHT;

      // Soft staggered warm halo onto adjacent needles at peak twinkle or music beat
      const beatHalo = musicActive ? Math.max(0, (bulbBeat - 0.38) * 1.6) : 0;
      const twinkleHalo =
        options.twinkle && warm > 0.84 ? Math.min(1, (warm - 0.84) * 2.4) : 0;
      const haloStrength = Math.min(1.4, Math.max(twinkleHalo, beatHalo));
      if (haloStrength > 0.05 && fadeScale > 0.9) {
        const offsets = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ];
        for (let o = 0; o < 4; o++) {
          const hc = col + offsets[o][0];
          const hr = row + offsets[o][1];
          if (hc >= 0 && hc < cols && hr >= 0 && hr < rows) {
            const hIdx = hr * cols + hc;
            if (typeBuf[hIdx] === TYPE_FOLIAGE) {
              rBuf[hIdx] = clampByte(rBuf[hIdx] + 54 * haloStrength);
              gBuf[hIdx] = clampByte(gBuf[hIdx] + 42 * haloStrength);
              bBuf[hIdx] = clampByte(bBuf[hIdx] + 14 * haloStrength);
            }
          }
        }
      }
    }

    // 6. 3D BEVELED GOLDEN STAR AT APEX
    const { star } = geometry;
    for (let i = 0; i < star.count; i++) {
      let sx = star.x[i];
      let sy = star.y[i];
      let sz = star.z[i];
      const radial = star.radial[i];

      let spark = 0;
      let fadeScale = 1;
      if (isRevealing) {
        const order = 0.92 + radial * 0.06;
        const rawLocal = (revealT - order * (1 - fadeWindow)) / fadeWindow;
        if (rawLocal <= 0) continue;
        if (rawLocal < 1) {
          const eased = easeOutCubic(rawLocal);
          const unsettled = 1 - eased;
          sy -= unsettled * 1.4;
          const rSwirl = 1 + unsettled * 0.45;
          sx *= rSwirl;
          sz *= rSwirl;
          spark = Math.sin(rawLocal * Math.PI);
          fadeScale = eased;
        }
      }

      const rx = sx * cosA - sz * sinA;
      const rz = sx * sinA + sz * cosA;
      const denom = camDist - rz;
      if (denom <= 2) continue;

      const sc = (fov / denom) * scaleFactor;
      const col = Math.round(cx + rx * sc * aspectX);
      const row = Math.round(cy + sy * sc);
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

      const idx = row * cols + col;
      const zVal = rz + 0.5;
      if (zVal <= zBuf[idx]) continue;

      const nx = star.nx[i];
      const ny = star.ny[i];
      const nz = star.nz[i];
      const rnx = nx * cosA - nz * sinA;
      const rnz = nx * sinA + nz * cosA;

      const diff = Math.max(0, rnx * LX + ny * LY + rnz * LZ);
      const centerGlow = Math.max(0, 1 - radial);
      const lum = Math.min(1, 0.45 + diff * 0.42 + centerGlow * 0.45);

      let chCode: number;
      if (centerGlow > 0.68) chCode = 64; // '@'
      else if (lum > 0.78) chCode = 42; // '*'
      else if (lum > 0.58) chCode = 43; // '+'
      else if (lum > 0.42) chCode = 35; // '#'
      else chCode = 58; // ':'

      zBuf[idx] = zVal;
      charBuf[idx] = chCode;
      rBuf[idx] = clampByte((228 + lum * 27 + spark * 45) * fadeScale);
      gBuf[idx] = clampByte((152 + centerGlow * 96 + diff * 40 + spark * 55) * fadeScale);
      bBuf[idx] = clampByte((30 + centerGlow * 185 + spark * 80) * fadeScale);
      typeBuf[idx] = TYPE_STAR;
    }

    // 6b. LAYERED 3D SNOWFALL (Milestone 4: back, mid, and sparse foreground via Z-buffer)
    if (options.snowField && (options.snowElapsedMs !== undefined || options.staticSnow)) {
      const snow = options.snowField;
      const isStaticSnow = options.staticSnow === true;
      const snowMs = options.snowElapsedMs ?? 0;
      const snowSec = isStaticSnow ? 0 : snowMs / 1000;
      const fadeIn = isStaticSnow
        ? 1
        : easeOutCubic(clamp01(snowMs / SNOW_CONFIG.FADE_IN_MS));

      const minY = SNOW_CONFIG.WORLD_MIN_Y;
      const spanY = SNOW_CONFIG.WORLD_MAX_Y - minY;
      const halfX = SNOW_CONFIG.WORLD_HALF_X;
      const spanX = halfX * 2;

      for (let i = 0; i < snow.count; i++) {
        const sy = minY + (((snow.y0[i] - minY + snowSec * snow.vy[i]) % spanY) + spanY) % spanY;
        const sway = Math.sin(snowSec * snow.swayFreq[i] + snow.phase[i]) * snow.swayAmp[i];
        const sx = -halfX + (((snow.x0[i] + halfX + sway) % spanX) + spanX) % spanX;
        const sz = snow.z[i];

        const denom = camDist - sz;
        if (denom <= 2) continue;

        const sc = (fov / denom) * scaleFactor;
        const col = Math.round(cx + sx * sc * aspectX);
        const row = Math.round(cy + sy * sc);
        if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

        const idx = row * cols + col;
        // Respect 3D depth: background snow stays behind tree, midground weaves around boughs
        if (sz <= zBuf[idx]) continue;

        const lyr = snow.layer[i];
        let chCode: number;
        let sr: number;
        let sg: number;
        let sb: number;

        if (lyr === 0) {
          // Far background snow: soft, subtle cool slate-blue
          chCode = i % 3 === 0 ? 44 : 46; // ',' or '.'
          sr = 105;
          sg = 135;
          sb = 165;
        } else if (lyr === 1) {
          // Midground snow: crisp cool ice-blue
          chCode = i % 2 === 0 ? 43 : 46; // '+' or '.'
          sr = 175;
          sg = 212;
          sb = 242;
        } else {
          // Sparse foreground snow: bright frost crystal
          chCode = i % 3 === 0 ? 42 : 43; // '*' or '+'
          sr = 232;
          sg = 244;
          sb = 255;
        }

        // Gentle fade near bottom edges so flakes dissolve smoothly
        const verticalFade = sy > 17.5 ? Math.max(0.25, 1 - (sy - 17.5) / 3.0) : 1;
        const alpha = fadeIn * verticalFade;

        zBuf[idx] = sz;
        charBuf[idx] = chCode;
        rBuf[idx] = clampByte(4 + (sr - 4) * alpha);
        gBuf[idx] = clampByte(9 + (sg - 9) * alpha);
        bBuf[idx] = clampByte(7 + (sb - 7) * alpha);
      }
    }

    // 6c. FIREWORKS BURSTS AROUND THE TREE (zero-GC emitter)
    if (options.fireworks) {
      forEachFireworkParticle(
        options.fireworks.rays,
        options.fireworks.elapsedMs,
        options.fireworks.staticMode,
        (px, py, pz, cr, cg, cb, chCode) => {
          const denom = camDist - pz;
          if (denom <= 2) return;
          const sc = (fov / denom) * scaleFactor;
          const col = Math.round(cx + px * sc * aspectX);
          const row = Math.round(cy + py * sc);
          if (col < 0 || col >= cols || row < 0 || row >= rows) return;
          const idx = row * cols + col;
          if (pz <= zBuf[idx]) return;
          zBuf[idx] = pz;
          charBuf[idx] = chCode;
          rBuf[idx] = clampByte(cr);
          gBuf[idx] = clampByte(cg);
          bBuf[idx] = clampByte(cb);
        }
      );
    }

    // 6c-2. INTERACTIVE CLICK/TAP FIREWORKS ANYWHERE ON THE STAGE (zero-GC emitter)
    if (options.clickFireworks && options.clickFireworks.bursts.length > 0) {
      forEachClickFireworkParticle(
        options.clickFireworks.bursts,
        options.clickFireworks.nowMs,
        options.clickFireworks.staticMode,
        (px, py, pz, cr, cg, cb, chCode) => {
          const denom = camDist - pz;
          if (denom <= 2) return;
          const sc = (fov / denom) * scaleFactor;
          const col = Math.round(cx + px * sc * aspectX);
          const row = Math.round(cy + py * sc);
          if (col < 0 || col >= cols || row < 0 || row >= rows) return;
          const idx = row * cols + col;
          if (pz <= zBuf[idx]) return;
          zBuf[idx] = pz;
          charBuf[idx] = chCode;
          rBuf[idx] = clampByte(cr);
          gBuf[idx] = clampByte(cg);
          bBuf[idx] = clampByte(cb);
        }
      );
    }

    // 6d. MULTIPLE CLICKABLE 3D GIFT BOXES AROUND THE BASE (Milestone 6)
    const giftHitBoxes: GiftHitBox[] = [];
    if (options.gift) {
      const {
        model,
        globalMs,
        appearStartMs,
        openedAtMs,
        hoveredGiftId,
        reducedMotion,
      } = options.gift;
      const sinceAppearMs = Math.max(0, globalMs - appearStartMs);
      const hingeZ = -1.6;
      const hingeY = -2.4;

      for (let gIdx = 0; gIdx < GIFT_SPECS.length; gIdx++) {
        const spec = GIFT_SPECS[gIdx];
        const appearScale = evaluateBoxAppearance(
          sinceAppearMs,
          spec.staggerMs,
          reducedMotion
        );
        if (appearScale <= 0.04) continue;

        const scale = spec.scale * appearScale;
        const openedAt = openedAtMs[spec.id];
        const sinceOpenedMs =
          openedAt !== undefined ? Math.max(0, globalMs - openedAt) : undefined;
        const { lidAngleRad, sparkleT } = evaluateBoxLidOpen(
          sinceOpenedMs,
          reducedMotion
        );

        const yawCos = Math.cos(spec.yaw);
        const yawSin = Math.sin(spec.yaw);
        const lidCos = Math.cos(lidAngleRad);
        const lidSin = Math.sin(lidAngleRad);
        const isHovered = hoveredGiftId === spec.id;
        const hoverBoost = isHovered ? 1.22 : 1.0;

        let minCol = cols;
        let maxCol = -1;
        let minRow = rows;
        let maxRow = -1;

        const projectGiftVoxel = (
          lx: number,
          ly: number,
          lz: number,
          nx: number,
          ny: number,
          nz: number,
          isRibbon: boolean,
          isBow: boolean
        ) => {
          const yx = (lx * yawCos - lz * yawSin) * scale;
          const yz = (lx * yawSin + lz * yawCos) * scale;
          const yy = ly * scale;

          const wx = spec.cx + yx;
          const wy = spec.baseY + yy;
          const wz = spec.cz + yz;

          const rx = wx * cosA - wz * sinA;
          const rz = wx * sinA + wz * cosA;
          const denom = camDist - rz;
          if (denom <= 2) return;

          const sc = (fov / denom) * scaleFactor;
          const col = Math.round(cx + rx * sc * aspectX);
          const row = Math.round(cy + wy * sc);
          if (col < 0 || col >= cols || row < 0 || row >= rows) return;

          if (col < minCol) minCol = col;
          if (col > maxCol) maxCol = col;
          if (row < minRow) minRow = row;
          if (row > maxRow) maxRow = row;

          const idx = row * cols + col;
          const zVal = rz + 0.38;
          if (zVal <= zBuf[idx]) return;

          const ynx = nx * yawCos - nz * yawSin;
          const ynz = nx * yawSin + nz * yawCos;
          const rnx = ynx * cosA - ynz * sinA;
          const rnz = ynx * sinA + ynz * cosA;
          const diff = Math.max(0, rnx * LX + ny * LY + rnz * LZ);
          const lum = Math.min(1, 0.36 + diff * 0.64);

          // Inviting bow shimmer on unopened gifts
          const bowShimmer =
            isBow && sinceOpenedMs === undefined && !reducedMotion
              ? 0.92 + 0.16 * Math.sin(globalMs * 0.005 + spec.id * 1.3)
              : 1.0;

          zBuf[idx] = zVal;
          if (isRibbon || isBow) {
            charBuf[idx] = isBow ? 42 : 43; // '*' or '+'
            const mult = (0.86 + lum * 0.34) * appearScale * hoverBoost * bowShimmer;
            rBuf[idx] = clampByte(spec.ribbonColor[0] * mult);
            gBuf[idx] = clampByte(spec.ribbonColor[1] * mult);
            bBuf[idx] = clampByte(spec.ribbonColor[2] * mult);
          } else {
            charBuf[idx] = lum > 0.65 ? 35 : lum > 0.42 ? 61 : 58; // '#', '=', ':'
            const mult = (0.70 + lum * 0.48) * appearScale * hoverBoost;
            rBuf[idx] = clampByte(spec.boxColor[0] * mult);
            gBuf[idx] = clampByte(spec.boxColor[1] * mult);
            bBuf[idx] = clampByte(spec.boxColor[2] * mult);
          }
        };

        for (let i = 0; i < model.bodyVoxels.length; i++) {
          const v = model.bodyVoxels[i];
          projectGiftVoxel(
            v.lx,
            v.ly,
            v.lz,
            v.nx,
            v.ny,
            v.nz,
            v.isRibbon,
            v.isBow
          );
        }

        for (let i = 0; i < model.lidVoxels.length; i++) {
          const v = model.lidVoxels[i];
          const relZ = v.lz - hingeZ;
          const relY = v.ly;
          const rotZ = relZ * lidCos - relY * lidSin;
          const rotY = relZ * lidSin + relY * lidCos;
          const rotNZ = v.nz * lidCos - v.ny * lidSin;
          const rotNY = v.nz * lidSin + v.ny * lidCos;

          projectGiftVoxel(
            v.lx,
            hingeY + rotY,
            hingeZ + rotZ,
            v.nx,
            rotNY,
            rotNZ,
            v.isRibbon,
            v.isBow
          );
        }

        if (maxCol >= minCol && maxRow >= minRow) {
          giftHitBoxes.push({
            id: spec.id,
            minX: minCol * cellW - 8,
            minY: minRow * cellH - 8,
            maxX: (maxCol + 1) * cellW + 8,
            maxY: (maxRow + 1) * cellH + 8,
          });
        }

        // Golden sparkles rising out of opened gifts
        if (sinceOpenedMs !== undefined && sparkleT > 0.04) {
          for (let i = 0; i < model.sparkles.length; i++) {
            const sp = model.sparkles[i];
            const rise = (sparkleT * sp.speed + (sp.phase / (Math.PI * 2)) * 0.4) % 1;
            const sx = spec.cx + sp.dx * spec.scale * (1 + rise * 0.9);
            const sy = spec.baseY - 2.2 * spec.scale - rise * 3.4 * spec.scale;
            const sz = spec.cz + sp.dz * spec.scale * (1 + rise * 0.9);

            const rx = sx * cosA - sz * sinA;
            const rz = sx * sinA + sz * cosA;
            const denom = camDist - rz;
            if (denom <= 2) continue;

            const sc = (fov / denom) * scaleFactor;
            const col = Math.round(cx + rx * sc * aspectX);
            const row = Math.round(cy + sy * sc);
            if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

            const idx = row * cols + col;
            const zVal = rz + 0.52;
            if (zVal <= zBuf[idx]) continue;

            const fade = Math.sin(rise * Math.PI);
            zBuf[idx] = zVal;
            charBuf[idx] = i % 2 === 0 ? 42 : 43;
            rBuf[idx] = clampByte(255 * fade);
            gBuf[idx] = clampByte(230 * fade);
            bBuf[idx] = clampByte(132 * fade);
          }
        }
      }
    }

    // 6e. SHOOTING STAR & SPARKLE FINALE (zero-GC emitter)
    if (options.shootingStar) {
      forEachShootingStarParticle(
        options.shootingStar.elapsedMs,
        options.shootingStar.staticMode,
        (px, py, pz, cr, cg, cb, chCode) => {
          const denom = camDist - pz;
          if (denom <= 2) return;
          const sc = (fov / denom) * scaleFactor;
          const col = Math.round(cx + px * sc * aspectX);
          const row = Math.round(cy + py * sc);
          if (col < 0 || col >= cols || row < 0 || row >= rows) return;
          const idx = row * cols + col;
          if (pz <= zBuf[idx]) return;
          zBuf[idx] = pz;
          charBuf[idx] = chCode;
          rBuf[idx] = clampByte(cr);
          gBuf[idx] = clampByte(cg);
          bBuf[idx] = clampByte(cb);
        }
      );
    }

    // 7. PAINT BACKGROUND GLOW + ASCII BUFFER
    ctx.fillStyle = '#040907';
    ctx.fillRect(0, 0, safeW, safeH);

    const treeGlowStrength = isRevealing ? Math.min(1, revealT * 1.15) : 1;
    if (treeGlowStrength > 0.01) {
      const treeGlow = ctx.createRadialGradient(
        treeCenterX,
        treeCenterY,
        safeW * 0.04,
        treeCenterX,
        treeCenterY,
        Math.max(safeW, safeH) * 0.48
      );
      treeGlow.addColorStop(
        0,
        `rgba(${Math.round(20 + bass * 45)}, ${Math.round(82 + bass * 42)}, ${Math.round(50 + beat * 24)}, ${((0.24 + bass * 0.22) * treeGlowStrength).toFixed(3)})`
      );
      treeGlow.addColorStop(
        0.55,
        `rgba(9, 38, 25, ${((0.1 + bass * 0.1) * treeGlowStrength).toFixed(3)})`
      );
      treeGlow.addColorStop(1, 'rgba(4, 9, 7, 0)');
      ctx.fillStyle = treeGlow;
      ctx.fillRect(0, 0, safeW, safeH);
    }

    const starBreath =
      (options.twinkle && !options.twinkle.staticMode
        ? 0.92 + 0.18 * Math.sin((options.twinkle.elapsedMs / 1000) * 1.45)
        : 1.0) * (musicActive ? 0.72 + bass * 1.15 : 1.0);
    const starGlowStrength =
      (isRevealing ? clamp01((revealT - 0.88) / 0.12) : 1) * starBreath;
    if (starGlowStrength > 0.01) {
      const starAuraRadius = Math.min(safeW, safeH) * (0.16 + bass * 0.08);
      const starGlow = ctx.createRadialGradient(
        starScreenX,
        starScreenY,
        2,
        starScreenX,
        starScreenY,
        starAuraRadius
      );
      starGlow.addColorStop(
        0,
        `rgba(255, 224, 120, ${(Math.min(0.75, 0.28 * starGlowStrength)).toFixed(3)})`
      );
      starGlow.addColorStop(
        0.38,
        `rgba(245, 178, 56, ${(0.1 * starGlowStrength).toFixed(3)})`
      );
      starGlow.addColorStop(1, 'rgba(245, 178, 56, 0)');
      ctx.fillStyle = starGlow;
      ctx.fillRect(0, 0, safeW, safeH);
    }

    ctx.font = `600 ${fontSize}px 'JetBrains Mono', 'Fira Code', 'Cascadia Mono', 'Consolas', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let lastPacked = -1;
    let visibleChars = 0;

    for (let r = 0; r < rows; r++) {
      const py = (r + 0.5) * cellH;
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const idx = rowOff + c;
        const code = charBuf[idx];
        if (code === 32) continue;

        visibleChars++;
        const rr = rBuf[idx] & 0xfc;
        const gg = gBuf[idx] & 0xfc;
        const bb = bBuf[idx] & 0xfc;
        const packed = (rr << 16) | (gg << 8) | bb;
        if (packed !== lastPacked) {
          lastPacked = packed;
          ctx.fillStyle = getCachedColor(packed, rr, gg, bb);
        }
        ctx.fillText(getCachedChar(code), (c + 0.5) * cellW, py);
      }
    }

    return {
      cols,
      rows,
      visibleChars,
      fontSize,
      starScreenX,
      starScreenY,
      treeCenterX,
      treeCenterY,
      giftHitBoxes,
    };
  }

  /**
   * Projects canvas-local CSS coordinates (px, py) to world coordinates at depth targetZ.
   */
  screenToWorld(
    px: number,
    py: number,
    targetZ = 10.5
  ): { x: number; y: number; z: number } {
    const sc = this.lastFov / Math.max(2, this.lastCamDist - targetZ);
    const col = px / this.lastCellW;
    const row = py / this.lastCellH;
    return {
      x: (col - this.lastCx) / (sc * this.lastAspectX),
      y: (row - this.lastCy) / sc,
      z: targetZ,
    };
  }
}
