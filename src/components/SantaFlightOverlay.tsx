import { useEffect, useRef, useState } from 'react';
import { clamp01, easeInOutCubic, easeOutCubic } from '../animation/controller';

export const SANTA_OVERLAY_CONFIG = {
  SPEED: 7200,
  DESKTOP_TOP: { startPct: 12, endPct: 8, arcPct: 3.5 },
  MOBILE_TOP: { startPct: 5, endPct: 4, arcPct: 1.5 },
  PAUSE_BETWEEN_FLIGHTS: 500,
  LANDING_DURATION: 2600,
  SCROLL_DROP_HOLD_MS: 650,
  TAKEOFF_DURATION: 2800,
  SCROLL_REVEAL_AFTER_TAKEOFF_MS: 750,
  ROAM_PASS_DURATION: 12000,
  ROAM_PAUSE_DURATION: 1100,
  SPARKLE_DENSITY: 1.0,
  MOBILE_BREAKPOINT: 768,
  DEFAULT_RECIPIENT: 'Dearest One',
  DEFAULT_MESSAGE:
    'Even across the quiet winter miles, you are the brightest star in my sky. May warmth, peace, and wonder wrap around you tonight and always.',
  DEFAULT_SIGNATURE: '— Under the Christmas stars',
} as const;

const ASCII_RAMP =
  ' .\'`^",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$';
const RAMP_CHARS = ASCII_RAMP.split('');
const RAMP_LEN = RAMP_CHARS.length;

const SANTA_COLOR_CACHE = new Map<number, string>();
function getSantaCachedColor(
  r: number,
  g: number,
  b: number,
  alpha: number
): string {
  const rq = r & 0xfc;
  const gq = g & 0xfc;
  const bq = b & 0xfc;
  const aq = alpha > 0.92 ? 15 : Math.max(1, Math.min(14, Math.round(alpha * 15)));
  const key = (aq << 24) | (rq << 16) | (gq << 8) | bq;
  let c = SANTA_COLOR_CACHE.get(key);
  if (!c) {
    if (SANTA_COLOR_CACHE.size > 4000) SANTA_COLOR_CACHE.clear();
    c =
      aq === 15
        ? `rgb(${rq},${gq},${bq})`
        : `rgba(${rq},${gq},${bq},${(aq / 15).toFixed(2)})`;
    SANTA_COLOR_CACHE.set(key, c);
  }
  return c;
}

const RIG_COLS = 180;
const RIG_ROWS = 36;
const OFF_W = RIG_COLS * 2;
const OFF_H = RIG_ROWS * 2;

const SPARKLE_GLYPHS = ['✦', '*', '·', '.'] as const;
const SPARKLE_COLORS = [
  'rgba(255, 224, 128, ',
  'rgba(255, 248, 205, ',
  'rgba(125, 211, 252, ',
  'rgba(110, 231, 183, ',
] as const;

interface SparkleParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  glyph: string;
  colorPrefix: string;
}

interface SantaFlightOverlayProps {
  active: boolean;
  startMs: number;
  getGlobalMs: () => number;
  reducedMotion: boolean;
  recipientName: string;
  scrollMessage: string;
  rollScrollSignal: number;
  onRecipientNameChange: (next: string) => void;
  onScrollMessageChange: (next: string) => void;
  onShareLetter: () => Promise<'copied'>;
}

function drawReindeer(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  phase: number,
  isLead: boolean,
  motionAmp: number
) {
  ctx.save();
  const lift = Math.sin(phase) * 2.1 * motionAmp;
  const pitch = Math.cos(phase) * 0.065 * motionAmp;
  ctx.translate(cx, cy + lift);
  ctx.rotate(pitch);

  const strideF = Math.sin(phase) * motionAmp;
  const strideB = Math.sin(phase + Math.PI * 0.85) * motionAmp;

  const drawLeg = (
    hipX: number,
    hipY: number,
    angle1: number,
    angle2: number,
    shade: string
  ) => {
    const len1 = 7.5;
    const len2 = 6.8;
    const kx = hipX + Math.sin(angle1) * len1;
    const ky = hipY + Math.cos(angle1) * len1;
    const fx = kx + Math.sin(angle1 + angle2) * len2;
    const fy = ky + Math.cos(angle1 + angle2) * len2;

    ctx.strokeStyle = shade;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kx, ky);
    ctx.stroke();

    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.lineTo(fx, fy);
    ctx.stroke();

    ctx.fillStyle = '#3b2313';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  };

  drawLeg(-10, 2, -0.35 + strideB * 0.65, 0.42 - strideB * 0.35, '#6e3d1e');
  drawLeg(
    10,
    1.5,
    0.32 + strideF * 0.72,
    -0.38 - Math.max(0, strideF) * 0.45,
    '#6e3d1e'
  );

  ctx.fillStyle = '#e8d2b5';
  ctx.beginPath();
  ctx.ellipse(-15.5, -3.5, 3.2, 1.7, -0.45, 0, Math.PI * 2);
  ctx.fill();

  const bodyGrad = ctx.createLinearGradient(0, -8, 0, 6);
  bodyGrad.addColorStop(0, '#e09b58');
  bodyGrad.addColorStop(0.55, '#a8602c');
  bodyGrad.addColorStop(1, '#5e3114');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-14, -2);
  ctx.bezierCurveTo(-15, -7, -6, -7.5, 2, -6);
  ctx.bezierCurveTo(8, -5.5, 13, -7, 15, -2.5);
  ctx.bezierCurveTo(15.5, 2.5, 10, 5.2, 2, 4.8);
  ctx.bezierCurveTo(-6, 4.8, -13.5, 3.5, -14, -2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#edd7b9';
  ctx.beginPath();
  ctx.ellipse(2, 3.8, 8.5, 1.5, 0, 0, Math.PI);
  ctx.fill();

  const neckGrad = ctx.createLinearGradient(9, -18, 17, 2);
  neckGrad.addColorStop(0, '#e6a564');
  neckGrad.addColorStop(1, '#9c5627');
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.moveTo(8, -3);
  ctx.bezierCurveTo(11, -10, 14, -15, 17.5, -18);
  ctx.lineTo(22.5, -16);
  ctx.bezierCurveTo(19, -9, 16, -2, 14, 3);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(11.5, -6.5);
  ctx.quadraticCurveTo(14.5, -2, 13.5, 3);
  ctx.stroke();

  ctx.fillStyle = '#fff0a6';
  ctx.beginPath();
  ctx.arc(14.2, 2.6, 1.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#c4783e';
  ctx.beginPath();
  ctx.moveTo(16.5, -18.5);
  ctx.quadraticCurveTo(22, -21, 28.5, -17.5);
  ctx.quadraticCurveTo(29.5, -15, 26.5, -14);
  ctx.lineTo(18.5, -14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#b36630';
  ctx.beginPath();
  ctx.moveTo(17.5, -19.5);
  ctx.lineTo(14.5, -23.5);
  ctx.lineTo(19.5, -20.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff8eb';
  ctx.beginPath();
  ctx.arc(22.8, -17.8, 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ecd0a3';
  ctx.lineWidth = 1.45;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(19, -20);
  ctx.quadraticCurveTo(16, -27.5, 11.5, -31);
  ctx.moveTo(16.5, -24.5);
  ctx.lineTo(19.5, -28.5);
  ctx.moveTo(14.2, -27.8);
  ctx.lineTo(16.2, -31.8);
  ctx.moveTo(20.5, -20.2);
  ctx.quadraticCurveTo(19, -26, 22, -30.5);
  ctx.stroke();

  drawLeg(-9.5, 2.5, -0.25 + strideB * 0.7, 0.32 - strideB * 0.35, '#c97f45');
  drawLeg(
    11.5,
    2.0,
    0.38 + strideF * 0.78,
    -0.4 - Math.max(0, strideF) * 0.48,
    '#c97f45'
  );

  if (isLead) {
    const noseGlow = ctx.createRadialGradient(28.8, -16.5, 0.5, 28.8, -16.5, 6.2);
    noseGlow.addColorStop(0, '#ffffff');
    noseGlow.addColorStop(0.28, '#ff243d');
    noseGlow.addColorStop(0.65, 'rgba(255, 36, 61, 0.55)');
    noseGlow.addColorStop(1, 'rgba(255, 36, 61, 0)');
    ctx.fillStyle = noseGlow;
    ctx.beginPath();
    ctx.arc(28.8, -16.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#3a2012';
    ctx.beginPath();
    ctx.arc(28.4, -16.4, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSleighScene(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  goingRight: boolean,
  motionAmp: number
) {
  ctx.clearRect(0, 0, OFF_W, OFF_H);
  ctx.save();

  if (!goingRight) {
    ctx.translate(OFF_W, 0);
    ctx.scale(-1, 1);
  }

  const sleighBob = Math.sin(timeSec * 3.8) * 1.4 * motionAmp;
  ctx.save();
  ctx.translate(0, sleighBob);

  // 1. Gift Sack
  const sackGrad = ctx.createRadialGradient(34, 30, 3, 36, 32, 22);
  sackGrad.addColorStop(0, '#d99a5b');
  sackGrad.addColorStop(0.6, '#9c6234');
  sackGrad.addColorStop(1, '#5c361a');
  ctx.fillStyle = sackGrad;
  ctx.beginPath();
  ctx.moveTo(22, 46);
  ctx.bezierCurveTo(15, 32, 18, 17, 31, 15);
  ctx.bezierCurveTo(44, 14, 52, 22, 54, 44);
  ctx.closePath();
  ctx.fill();

  const gifts = [
    { x: 25, y: 10, w: 9, h: 9, c: '#34d399', r: '#ffd166', rot: -0.22 },
    { x: 35, y: 8, w: 10, h: 10, c: '#38bdf8', r: '#ffffff', rot: 0.14 },
    { x: 43, y: 12, w: 8, h: 8, c: '#f43f5e', r: '#ffd166', rot: 0.28 },
  ];
  for (let g = 0; g < gifts.length; g++) {
    const gf = gifts[g];
    ctx.save();
    ctx.translate(gf.x, gf.y);
    ctx.rotate(gf.rot);
    ctx.fillStyle = gf.c;
    ctx.fillRect(-gf.w / 2, -gf.h / 2, gf.w, gf.h);
    ctx.fillStyle = gf.r;
    ctx.fillRect(-1, -gf.h / 2, 2, gf.h);
    ctx.fillRect(-gf.w / 2, -1, gf.w, 2);
    ctx.restore();
  }

  // 2. Santa Claus
  const coatGrad = ctx.createLinearGradient(52, 20, 74, 44);
  coatGrad.addColorStop(0, '#ff4d63');
  coatGrad.addColorStop(0.55, '#d61c33');
  coatGrad.addColorStop(1, '#7a0c1b');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(50, 44);
  ctx.bezierCurveTo(48, 28, 54, 21, 65, 22);
  ctx.bezierCurveTo(73, 23, 76, 33, 73, 45);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffd2b3';
  ctx.beginPath();
  ctx.arc(64, 17, 6.2, 0, Math.PI * 2);
  ctx.fill();

  const beardGrad = ctx.createLinearGradient(56, 17, 74, 30);
  beardGrad.addColorStop(0, '#ffffff');
  beardGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = beardGrad;
  ctx.beginPath();
  ctx.moveTo(64, 17.5);
  ctx.bezierCurveTo(71, 18, 74, 23, 68, 29);
  ctx.bezierCurveTo(62, 32, 54, 29, 55, 22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ff2a42';
  ctx.beginPath();
  ctx.moveTo(57.5, 13);
  ctx.bezierCurveTo(58, 3.5, 49, 2.5, 43.5, 9);
  ctx.quadraticCurveTo(52, 11, 68, 13);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(57, 13.2);
  ctx.lineTo(68.2, 13.2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(42.5, 9.2, 2.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e6243b';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(66, 26);
  ctx.quadraticCurveTo(76, 28, 86, 26);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(84, 26);
  ctx.lineTo(86.5, 26);
  ctx.stroke();

  // 3. Victorian Sleigh
  const sleighGrad = ctx.createLinearGradient(16, 28, 106, 56);
  sleighGrad.addColorStop(0, '#ff3d54');
  sleighGrad.addColorStop(0.5, '#b8142a');
  sleighGrad.addColorStop(1, '#630815');
  ctx.fillStyle = sleighGrad;
  ctx.beginPath();
  ctx.moveTo(14, 32);
  ctx.bezierCurveTo(22, 34, 28, 39, 44, 39);
  ctx.bezierCurveTo(64, 39, 76, 33, 94, 32);
  ctx.bezierCurveTo(106, 31, 114, 36, 108, 46);
  ctx.bezierCurveTo(102, 55, 86, 57, 46, 57);
  ctx.bezierCurveTo(24, 57, 12, 49, 14, 32);
  ctx.closePath();
  ctx.fill();

  const goldGrad = ctx.createLinearGradient(14, 32, 110, 64);
  goldGrad.addColorStop(0, '#fff3b0');
  goldGrad.addColorStop(0.5, '#ffd166');
  goldGrad.addColorStop(1, '#b87a14');
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(14, 32);
  ctx.bezierCurveTo(22, 34, 28, 39, 44, 39);
  ctx.bezierCurveTo(64, 39, 76, 33, 94, 32);
  ctx.bezierCurveTo(106, 31, 114, 36, 108, 46);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(32, 48);
  ctx.bezierCurveTo(48, 42, 66, 53, 86, 46);
  ctx.stroke();

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(36, 56);
  ctx.lineTo(32, 64);
  ctx.moveTo(86, 56);
  ctx.lineTo(90, 64);
  ctx.moveTo(14, 60);
  ctx.quadraticCurveTo(18, 65, 30, 65);
  ctx.lineTo(98, 65);
  ctx.bezierCurveTo(112, 65, 118, 56, 111, 51);
  ctx.stroke();

  ctx.restore();

  // 4. Reins
  const leadPhase = timeSec * 7.8;
  const midPhase = leadPhase - 1.1;
  const rearPhase = leadPhase - 2.2;

  const r1Lift = Math.sin(rearPhase) * 2.1 * motionAmp;
  const r2Lift = Math.sin(midPhase) * 2.1 * motionAmp;
  const r3Lift = Math.sin(leadPhase) * 2.1 * motionAmp;

  ctx.strokeStyle = 'rgba(255, 214, 112, 0.88)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(86, 26 + sleighBob);
  ctx.quadraticCurveTo(132, 44, 178, 39 + r1Lift);
  ctx.quadraticCurveTo(212, 43, 246, 39 + r2Lift);
  ctx.quadraticCurveTo(282, 43, 315, 39 + r3Lift);
  ctx.stroke();

  // 5. Three Reindeer
  drawReindeer(ctx, 166, 42, rearPhase, false, motionAmp);
  drawReindeer(ctx, 236, 42, midPhase, false, motionAmp);
  drawReindeer(ctx, 306, 42, leadPhase, true, motionAmp);

  ctx.restore();
}

export function SantaFlightOverlay({
  active,
  startMs,
  getGlobalMs,
  reducedMotion,
  recipientName,
  scrollMessage,
  rollScrollSignal,
  onRecipientNameChange,
  onScrollMessageChange,
  onShareLetter,
}: SantaFlightOverlayProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });

  const [isMobileStage, setIsMobileStage] = useState(false);
  const [hasReachedScroll, setHasReachedScroll] = useState(false);
  const [scrollOpenReady, setScrollOpenReady] = useState(false);
  const [scrollRolled, setScrollRolled] = useState(true);
  const [editingScroll, setEditingScroll] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<'idle' | 'copied'>('idle');

  const sparklesRef = useRef<SparkleParticle[]>(
    Array.from({ length: 48 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      life: 1,
      glyph: '*',
      colorPrefix: SPARKLE_COLORS[0],
    }))
  );
  const lastElapsedRef = useRef<number>(0);
  const sparkleAccumRef = useRef<number>(0);
  const wasClearedRef = useRef<boolean>(false);
  const staticSleighReadyRef = useRef<boolean>(false);

  useEffect(() => {
    if (!offCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = OFF_W;
      c.height = OFF_H;
      offCanvasRef.current = c;
    }
  }, []);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || !active) return;

    const updateSize = () => {
      const rect = overlay.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      sizeRef.current = {
        width: rect.width,
        height: rect.height,
        dpr: Math.min(window.devicePixelRatio || 1, 1.5),
      };
      setIsMobileStage(rect.width < SANTA_OVERLAY_CONFIG.MOBILE_BREAKPOINT);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(overlay);
    return () => observer.disconnect();
  }, [active]);

  // Reset sparkle pool & scroll state when deactivated or restarted
  useEffect(() => {
    lastElapsedRef.current = 0;
    sparkleAccumRef.current = 0;
    wasClearedRef.current = false;
    staticSleighReadyRef.current = false;
    setScrollRolled(true);
    setEditingScroll(false);
    setHasReachedScroll(active && reducedMotion);
    setScrollOpenReady(active && reducedMotion);
    const list = sparklesRef.current;
    for (let i = 0; i < list.length; i++) {
      list[i].active = false;
    }
  }, [active, startMs, reducedMotion]);

  // Roll up open scroll whenever user taps elsewhere on the stage/tree
  useEffect(() => {
    if (rollScrollSignal > 0) {
      setEditingScroll(false);
      setScrollRolled(true);
    }
  }, [rollScrollSignal]);

  const skyMs = SANTA_OVERLAY_CONFIG.SPEED;
  const pauseMs = SANTA_OVERLAY_CONFIG.PAUSE_BETWEEN_FLIGHTS;
  const landMs = SANTA_OVERLAY_CONFIG.LANDING_DURATION;
  const landEndMs = skyMs + pauseMs + landMs;
  const takeoffStartMs = landEndMs + SANTA_OVERLAY_CONFIG.SCROLL_DROP_HOLD_MS;
  const roamStartMs = takeoffStartMs + SANTA_OVERLAY_CONFIG.TAKEOFF_DURATION;
  const scrollTriggerMs =
    takeoffStartMs + SANTA_OVERLAY_CONFIG.SCROLL_REVEAL_AFTER_TAKEOFF_MS;

  const scrollVisible = active && (reducedMotion || hasReachedScroll);
  const scrollOpen =
    scrollVisible && !scrollRolled && (reducedMotion || scrollOpenReady);

  const handleShareClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await onShareLetter();
    setShareFeedback(res);
    window.setTimeout(() => setShareFeedback('idle'), 2200);
  };

  // Dedicated Santa Canvas rAF loop (zero React re-renders per frame)
  useEffect(() => {
    if (!active) return;

    let rafId: number | null = null;
    let reachedVisible = reducedMotion;
    let reachedOpen = reducedMotion;

    const renderFrame = () => {
      const canvas = canvasRef.current;
      const offCanvas = offCanvasRef.current;
      const { width: vw, height: vh, dpr } = sizeRef.current;
      if (!canvas || !offCanvas || vw < 10 || vh < 10) {
        if (!reducedMotion) {
          rafId = requestAnimationFrame(renderFrame);
        }
        return;
      }

      const vCtx = canvas.getContext('2d', { alpha: true });
      const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
      if (!vCtx || !offCtx) return;

      const targetW = Math.floor(vw * dpr);
      const targetH = Math.floor(vh * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      vCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const elapsedMs = Math.max(0, getGlobalMs() - startMs);
      if (!reachedVisible && elapsedMs >= scrollTriggerMs) {
        reachedVisible = true;
        setHasReachedScroll(true);
      }
      if (!reachedOpen && elapsedMs >= scrollTriggerMs + 140) {
        reachedOpen = true;
        setScrollOpenReady(true);
      }

      const isMobile = vw < SANTA_OVERLAY_CONFIG.MOBILE_BREAKPOINT;
      const baseFontSize = isMobile ? 3.2 : vw >= 1000 ? 4.6 : 4.1;

      const dtMs = Math.max(0, Math.min(50, elapsedMs - lastElapsedRef.current));
      lastElapsedRef.current = elapsedMs;
      const dtSec = dtMs / 1000;
      const totalTimeSec = elapsedMs / 1000;

      const renderAsciiRig = (
        rigX: number,
        rigY: number,
        cellW: number,
        cellH: number,
        fontSize: number,
        goingRight: boolean
      ) => {
        const rigW = RIG_COLS * cellW;
        const rigH = RIG_ROWS * cellH;

        const noseNormX = goingRight ? 335 / OFF_W : 1 - 335 / OFF_W;
        const noseX = rigX + noseNormX * rigW;
        const noseY = rigY + (26 / OFF_H) * rigH;
        const noseAura = vCtx.createRadialGradient(
          noseX,
          noseY,
          1,
          noseX,
          noseY,
          fontSize * 5.2
        );
        noseAura.addColorStop(0, 'rgba(255, 42, 66, 0.38)');
        noseAura.addColorStop(0.5, 'rgba(255, 42, 66, 0.12)');
        noseAura.addColorStop(1, 'rgba(255, 42, 66, 0)');
        vCtx.fillStyle = noseAura;
        vCtx.beginPath();
        vCtx.arc(noseX, noseY, fontSize * 5.4, 0, Math.PI * 2);
        vCtx.fill();

        const sleighNormX = goingRight ? 64 / OFF_W : 1 - 64 / OFF_W;
        const sleighAuraX = rigX + sleighNormX * rigW;
        const sleighAuraY = rigY + (40 / OFF_H) * rigH;
        const sleighAuraR = rigW * 0.24;
        const sleighAura = vCtx.createRadialGradient(
          sleighAuraX,
          sleighAuraY,
          2,
          sleighAuraX,
          sleighAuraY,
          sleighAuraR
        );
        sleighAura.addColorStop(0, 'rgba(255, 209, 102, 0.14)');
        sleighAura.addColorStop(0.55, 'rgba(255, 190, 80, 0.05)');
        sleighAura.addColorStop(1, 'rgba(255, 209, 102, 0)');
        vCtx.fillStyle = sleighAura;
        vCtx.beginPath();
        vCtx.arc(sleighAuraX, sleighAuraY, sleighAuraR, 0, Math.PI * 2);
        vCtx.fill();

        const imgData = offCtx.getImageData(0, 0, OFF_W, OFF_H).data;
        vCtx.font = `700 ${fontSize}px 'JetBrains Mono', 'Fira Code', 'Cascadia Mono', 'Consolas', monospace`;
        vCtx.textAlign = 'center';
        vCtx.textBaseline = 'middle';

        let lastColor = '';
        for (let row = 0; row < RIG_ROWS; row++) {
          const py = rigY + (row + 0.5) * cellH;
          const oy0 = row * 2;
          const oy1 = oy0 + 1;

          for (let col = 0; col < RIG_COLS; col++) {
            const ox0 = col * 2;
            const ox1 = ox0 + 1;

            const i00 = (oy0 * OFF_W + ox0) * 4;
            const i01 = (oy0 * OFF_W + ox1) * 4;
            const i10 = (oy1 * OFF_W + ox0) * 4;
            const i11 = (oy1 * OFF_W + ox1) * 4;

            const aSum =
              imgData[i00 + 3] +
              imgData[i01 + 3] +
              imgData[i10 + 3] +
              imgData[i11 + 3];
            if (aSum < 96) continue;

            const r =
              (imgData[i00] + imgData[i01] + imgData[i10] + imgData[i11]) >> 2;
            const g =
              (imgData[i00 + 1] +
                imgData[i01 + 1] +
                imgData[i10 + 1] +
                imgData[i11 + 1]) >>
              2;
            const b =
              (imgData[i00 + 2] +
                imgData[i01 + 2] +
                imgData[i10 + 2] +
                imgData[i11 + 2]) >>
              2;

            const alpha = Math.min(1, aSum / 1020);
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const density = Math.min(1, lum * 0.85 + alpha * 0.25);
            const rampIdx = Math.max(
              1,
              Math.min(RAMP_LEN - 1, Math.floor(density * (RAMP_LEN - 1)))
            );

            const boost = lum > 0.72 ? 1.15 : 1.06;
            const cr = Math.min(255, (r * boost) | 0);
            const cg = Math.min(255, (g * boost) | 0);
            const cb = Math.min(255, (b * boost) | 0);

            const colorStr = getSantaCachedColor(cr, cg, cb, alpha);
            if (colorStr !== lastColor) {
              vCtx.fillStyle = colorStr;
              lastColor = colorStr;
            }

            vCtx.fillText(RAMP_CHARS[rampIdx], rigX + (col + 0.5) * cellW, py);
          }
        }
      };

      const spawnSparkle = (x: number, y: number, dirSign: number) => {
        const list = sparklesRef.current;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (!p.active) {
            p.active = true;
            p.x = x;
            p.y = y;
            p.vx = -dirSign * (20 + Math.random() * 38);
            p.vy = 5 + (Math.random() - 0.35) * 18;
            p.age = 0;
            p.life = 0.7 + Math.random() * 0.65;
            p.glyph =
              SPARKLE_GLYPHS[Math.floor(Math.random() * SPARKLE_GLYPHS.length)];
            p.colorPrefix =
              SPARKLE_COLORS[Math.floor(Math.random() * SPARKLE_COLORS.length)];
            return;
          }
        }
      };

      const updateAndDrawSparkles = (fontSize: number): boolean => {
        let anyActive = false;
        vCtx.font = `700 ${Math.max(8, fontSize * 2.3).toFixed(1)}px 'JetBrains Mono', 'Fira Code', Consolas, monospace`;
        vCtx.textAlign = 'center';
        vCtx.textBaseline = 'middle';
        const list = sparklesRef.current;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (!p.active) continue;
          p.age += dtSec;
          if (p.age >= p.life) {
            p.active = false;
            continue;
          }
          anyActive = true;
          p.x += p.vx * dtSec;
          p.y += p.vy * dtSec;
          const t = p.age / p.life;
          const alpha = ((1 - t) * (1 - t) * 0.96).toFixed(2);
          vCtx.fillStyle = `${p.colorPrefix}${alpha})`;
          vCtx.fillText(p.glyph, p.x, p.y);
        }
        return anyActive;
      };

      if (reducedMotion) {
        vCtx.clearRect(0, 0, vw, vh);
        const fontSize = baseFontSize * (isMobile ? 0.82 : 0.78);
        const cellW = fontSize * 0.58;
        const cellH = fontSize * 0.92;
        const rigH = RIG_ROWS * cellH;
        const landedX = isMobile ? 10 : 18;
        const landedY = isMobile
          ? Math.round(vh * 0.14)
          : Math.max(24, vh - rigH - 220);
        drawSleighScene(offCtx, 0.25, false, 0);
        renderAsciiRig(landedX, landedY, cellW, cellH, fontSize, false);
        return;
      }

      if (document.visibilityState === 'hidden') {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      if (elapsedMs < skyMs) {
        wasClearedRef.current = false;
        staticSleighReadyRef.current = false;
        vCtx.clearRect(0, 0, vw, vh);

        const t = clamp01(elapsedMs / skyMs);
        const fontSize = baseFontSize;
        const cellW = fontSize * 0.58;
        const cellH = fontSize * 0.92;
        const rigW = RIG_COLS * cellW;
        const rigH = RIG_ROWS * cellH;

        drawSleighScene(offCtx, totalTimeSec, true, 1);

        const margin = 36;
        const startX = -rigW - margin;
        const endX = vw + margin;
        const rigX = startX + (endX - startX) * t;

        const band = isMobile
          ? SANTA_OVERLAY_CONFIG.MOBILE_TOP
          : SANTA_OVERLAY_CONFIG.DESKTOP_TOP;
        const basePct = band.startPct + (band.endPct - band.startPct) * t;
        const arcOffset = -Math.sin(t * Math.PI) * (vh * (band.arcPct / 100));
        const bobY = Math.sin(totalTimeSec * 3.6) * (isMobile ? 2.5 : 5.5);
        const rigY = (vh * basePct) / 100 + arcOffset + bobY;

        if (SANTA_OVERLAY_CONFIG.SPARKLE_DENSITY > 0 && dtSec > 0) {
          sparkleAccumRef.current +=
            dtSec * (isMobile ? 16 : 24) * SANTA_OVERLAY_CONFIG.SPARKLE_DENSITY;
          while (sparkleAccumRef.current >= 1) {
            sparkleAccumRef.current -= 1;
            spawnSparkle(
              rigX + rigW * 0.14 + (Math.random() - 0.5) * 16,
              rigY + rigH * (0.55 + Math.random() * 0.35),
              1
            );
          }
        }
        updateAndDrawSparkles(fontSize);
        renderAsciiRig(rigX, rigY, cellW, cellH, fontSize, true);
      } else if (elapsedMs < skyMs + pauseMs) {
        if (!wasClearedRef.current) {
          vCtx.clearRect(0, 0, vw, vh);
          const anyActive = updateAndDrawSparkles(baseFontSize);
          if (!anyActive) wasClearedRef.current = true;
        }
      } else if (elapsedMs < landEndMs) {
        wasClearedRef.current = false;
        staticSleighReadyRef.current = false;
        vCtx.clearRect(0, 0, vw, vh);

        const rawT = clamp01((elapsedMs - skyMs - pauseMs) / landMs);
        const t = easeInOutCubic(rawT);

        const landScale = isMobile ? 0.8 : 0.78;
        const scale = 1 - (1 - landScale) * t;
        const fontSize = baseFontSize * scale;
        const cellW = fontSize * 0.58;
        const cellH = fontSize * 0.92;
        const rigW = RIG_COLS * cellW;
        const rigH = RIG_ROWS * cellH;

        const motionAmp =
          rawT < 0.72 ? 1.0 : Math.max(0, 1 - (rawT - 0.72) / 0.28);
        drawSleighScene(offCtx, totalTimeSec, false, motionAmp);

        const startX = vw + 24;
        const endX = isMobile ? 6 : 16;
        const startY = vh * (isMobile ? 0.08 : 0.14);
        const endY = vh - rigH - (isMobile ? 6 : 12);

        const rigX = startX + (endX - startX) * t;
        const glideArc = Math.sin(rawT * Math.PI) * (vh * 0.04);
        const rigY = startY + (endY - startY) * easeOutCubic(rawT) - glideArc;

        if (SANTA_OVERLAY_CONFIG.SPARKLE_DENSITY > 0 && motionAmp > 0.2 && dtSec > 0) {
          sparkleAccumRef.current +=
            dtSec *
            (isMobile ? 12 : 18) *
            SANTA_OVERLAY_CONFIG.SPARKLE_DENSITY *
            motionAmp;
          while (sparkleAccumRef.current >= 1) {
            sparkleAccumRef.current -= 1;
            spawnSparkle(
              rigX + rigW * 0.86 + (Math.random() - 0.5) * 14,
              rigY + rigH * (0.55 + Math.random() * 0.35),
              -1
            );
          }
        }
        updateAndDrawSparkles(fontSize);
        renderAsciiRig(rigX, rigY, cellW, cellH, fontSize, false);
      } else if (elapsedMs < takeoffStartMs) {
        wasClearedRef.current = false;
        vCtx.clearRect(0, 0, vw, vh);

        const landScale = isMobile ? 0.8 : 0.78;
        const fontSize = baseFontSize * landScale;
        const cellW = fontSize * 0.58;
        const cellH = fontSize * 0.92;
        const rigH = RIG_ROWS * cellH;

        const landedX = isMobile ? 6 : 16;
        const landedY = vh - rigH - (isMobile ? 6 : 12);

        if (!staticSleighReadyRef.current) {
          drawSleighScene(offCtx, totalTimeSec, false, 0);
          staticSleighReadyRef.current = true;
        }
        updateAndDrawSparkles(fontSize);
        renderAsciiRig(landedX, landedY, cellW, cellH, fontSize, false);
      } else if (elapsedMs < roamStartMs) {
        wasClearedRef.current = false;
        staticSleighReadyRef.current = false;
        vCtx.clearRect(0, 0, vw, vh);

        const rawT = clamp01(
          (elapsedMs - takeoffStartMs) / SANTA_OVERLAY_CONFIG.TAKEOFF_DURATION
        );
        const t = easeInOutCubic(rawT);
        const landScale = isMobile ? 0.8 : 0.78;
        const scale = landScale + (1 - landScale) * t;
        const fontSize = baseFontSize * scale;
        const cellW = fontSize * 0.58;
        const cellH = fontSize * 0.92;
        const rigW = RIG_COLS * cellW;
        const rigH = RIG_ROWS * cellH;

        const motionAmp = clamp01(rawT / 0.3);
        drawSleighScene(offCtx, totalTimeSec, true, motionAmp);

        const startX = isMobile ? 6 : 16;
        const endX = vw + 36;
        const startY = vh - rigH - (isMobile ? 6 : 12);
        const endY = vh * (isMobile ? 0.08 : 0.14);

        const rigX = startX + (endX - startX) * t;
        const climbLift = Math.sin(rawT * Math.PI) * (vh * 0.06);
        const rigY = startY + (endY - startY) * easeOutCubic(rawT) - climbLift;

        if (SANTA_OVERLAY_CONFIG.SPARKLE_DENSITY > 0 && dtSec > 0) {
          sparkleAccumRef.current +=
            dtSec * (isMobile ? 14 : 22) * SANTA_OVERLAY_CONFIG.SPARKLE_DENSITY;
          while (sparkleAccumRef.current >= 1) {
            sparkleAccumRef.current -= 1;
            spawnSparkle(
              rigX + rigW * 0.14 + (Math.random() - 0.5) * 14,
              rigY + rigH * (0.55 + Math.random() * 0.35),
              1
            );
          }
        }
        updateAndDrawSparkles(fontSize);
        renderAsciiRig(rigX, rigY, cellW, cellH, fontSize, true);
      } else {
        const roamElapsed = elapsedMs - roamStartMs;
        const passMs = SANTA_OVERLAY_CONFIG.ROAM_PASS_DURATION;
        const pauseRoamMs = SANTA_OVERLAY_CONFIG.ROAM_PAUSE_DURATION;
        const cycleSpan = passMs + pauseRoamMs;
        const passIndex = Math.floor(roamElapsed / cycleSpan);
        const localMs = roamElapsed % cycleSpan;

        if (localMs < passMs) {
          wasClearedRef.current = false;
          vCtx.clearRect(0, 0, vw, vh);

          const t = clamp01(localMs / passMs);
          const goingRight = passIndex % 2 === 1;
          const fontSize = baseFontSize;
          const cellW = fontSize * 0.58;
          const cellH = fontSize * 0.92;
          const rigW = RIG_COLS * cellW;
          const rigH = RIG_ROWS * cellH;

          drawSleighScene(offCtx, totalTimeSec, goingRight, 1);

          const margin = 38;
          const startX = goingRight ? -rigW - margin : vw + margin;
          const endX = goingRight ? vw + margin : -rigW - margin;
          const rigX = startX + (endX - startX) * t;

          const baseTopPct = isMobile
            ? goingRight
              ? 5
              : 10
            : goingRight
              ? 10
              : 16;
          const arcPct = isMobile ? 2.0 : 4.2;
          const wave =
            Math.sin(t * Math.PI * 2) * (vh * (isMobile ? 0.015 : 0.025));
          const arcOffset = -Math.sin(t * Math.PI) * (vh * (arcPct / 100));
          const bobY = Math.sin(totalTimeSec * 3.6) * (isMobile ? 2.5 : 5.5);
          const rigY = (vh * baseTopPct) / 100 + arcOffset + wave + bobY;

          if (SANTA_OVERLAY_CONFIG.SPARKLE_DENSITY > 0 && dtSec > 0) {
            sparkleAccumRef.current +=
              dtSec * (isMobile ? 14 : 22) * SANTA_OVERLAY_CONFIG.SPARKLE_DENSITY;
            while (sparkleAccumRef.current >= 1) {
              sparkleAccumRef.current -= 1;
              const trailNormX = goingRight ? 0.14 : 0.86;
              spawnSparkle(
                rigX + rigW * trailNormX + (Math.random() - 0.5) * 16,
                rigY + rigH * (0.55 + Math.random() * 0.35),
                goingRight ? 1 : -1
              );
            }
          }
          updateAndDrawSparkles(fontSize);
          renderAsciiRig(rigX, rigY, cellW, cellH, fontSize, goingRight);
        } else if (!wasClearedRef.current) {
          vCtx.clearRect(0, 0, vw, vh);
          const anyActive = updateAndDrawSparkles(baseFontSize);
          if (!anyActive) wasClearedRef.current = true;
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [active, startMs, getGlobalMs, reducedMotion, isMobileStage, skyMs, pauseMs, landEndMs, takeoffStartMs, roamStartMs, scrollTriggerMs]);

  if (!active) return null;

  const trimmedName = recipientName.trim();
  const greetingText = trimmedName
    ? `Dear ${trimmedName},`
    : `${SANTA_OVERLAY_CONFIG.DEFAULT_RECIPIENT},`;
  const displayMsg =
    scrollMessage.trim() || SANTA_OVERLAY_CONFIG.DEFAULT_MESSAGE;

  return (
    <div
      ref={overlayRef}
      id="santa-flight-overlay"
      className={isMobileStage ? 'santa-is-mobile' : ''}
      aria-hidden={!scrollOpen}
    >
      <canvas ref={canvasRef} id="santa-ascii-canvas" />

      <aside
        className={`santa-scroll-wrap ${scrollVisible ? 'is-visible' : ''} ${scrollOpen ? 'is-open' : ''} ${scrollRolled ? 'is-rolled' : ''}`}
        id="santa-scroll"
        aria-label="Santa's holiday scroll message"
        onClick={(e) => {
          if (scrollRolled) {
            setScrollRolled(false);
            return;
          }
          if (!editingScroll && !(e.target as HTMLElement).closest('button, input, textarea, label')) {
            setScrollRolled(true);
          }
        }}
      >
        <div
          className="santa-scroll-rod"
          title={scrollRolled ? 'Click to unroll letter' : 'Click to roll scroll'}
        />
        {scrollRolled && scrollVisible && (
          <button
            type="button"
            className="santa-scroll-rolled-pill"
            onClick={(e) => {
              e.stopPropagation();
              setScrollRolled(false);
            }}
          >
            <span>{greetingText}</span>
            <span className="santa-scroll-rolled-hint">Open Gift</span>
          </button>
        )}
        <div className="santa-scroll-paper">
          <div className="santa-scroll-content">
            <div className="santa-scroll-top-row">
              <span className="santa-scroll-greeting">{greetingText}</span>
              <div className="santa-scroll-actions">
                <button
                  type="button"
                  className="santa-scroll-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingScroll((prev) => !prev);
                  }}
                >
                  {editingScroll ? 'Done' : 'Edit'}
                </button>
                <button
                  type="button"
                  className="santa-scroll-btn"
                  onClick={handleShareClick}
                >
                  {shareFeedback === 'copied' ? 'Copied URL ✓' : 'Copy Link'}
                </button>
                <button
                  type="button"
                  className="santa-scroll-btn"
                  aria-label="Roll up holiday scroll to view tree"
                  title="Roll up to see the tree"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingScroll(false);
                    setScrollRolled(true);
                  }}
                >
                  ▾
                </button>
              </div>
            </div>

            {editingScroll ? (
              <div
                className="santa-scroll-editor"
                onClick={(e) => e.stopPropagation()}
              >
                <label className="santa-scroll-field-label">
                  To / Recipient&apos;s name
                  <input
                    type="text"
                    className="santa-scroll-input"
                    maxLength={60}
                    placeholder="e.g. Sarah, Mom, Alex..."
                    value={recipientName}
                    onChange={(e) => onRecipientNameChange(e.target.value)}
                  />
                </label>
                <label className="santa-scroll-field-label">
                  Message
                  <textarea
                    className="santa-scroll-textarea"
                    rows={5}
                    maxLength={1200}
                    placeholder={SANTA_OVERLAY_CONFIG.DEFAULT_MESSAGE}
                    value={scrollMessage}
                    onChange={(e) => onScrollMessageChange(e.target.value)}
                  />
                </label>
              </div>
            ) : (
              <p
                className="santa-scroll-body"
                title="Click scroll to roll up and see the tree"
              >
                {displayMsg}
              </p>
            )}

            <div className="santa-scroll-footer">
              <span className="santa-scroll-signature">
                {SANTA_OVERLAY_CONFIG.DEFAULT_SIGNATURE}
              </span>
              <span className="santa-scroll-seal" aria-hidden="true">
                ✦
              </span>
            </div>
          </div>
        </div>
        <div
          className="santa-scroll-rod"
          title={scrollRolled ? 'Click to unroll letter' : 'Click to roll scroll'}
        />
      </aside>
    </div>
  );
}
