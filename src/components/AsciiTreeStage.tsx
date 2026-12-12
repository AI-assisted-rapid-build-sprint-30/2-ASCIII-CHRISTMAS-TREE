import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClickFireworkBurst,
  createClickFireworkBurst,
  createFireworkRays,
  FIREWORKS_CONFIG,
} from '../animation/fireworks';
import {
  createGiftModel,
  GIFT_SPECS,
  GiftHitBox,
} from '../animation/giftBox';
import { getSpiralPhaseProgress, SceneState } from '../animation/sceneState';
import { createSnowField } from '../animation/snowfall';
import { buildTreeGeometry } from '../tree/treeGeometry';
import { TreeCanvasRenderer } from '../tree/treeRenderer';
import { DEFAULT_TREE_CONFIG, RenderMetrics, TreeConfig } from '../tree/types';
import { christmasAudio } from '../audio/christmasAudio';

interface AsciiTreeStageProps {
  config?: TreeConfig;
  sceneState: SceneState;
  getGlobalMs: () => number;
  autoRevolve: boolean;
  onOpenGift: (giftId: number) => void;
  onCloseGiftNote: () => void;
  onStageTap?: () => void;
  onMetricsChange?: (metrics: RenderMetrics) => void;
}

const AUTO_SPIN_RAD_PER_SEC = 0.62;

export function AsciiTreeStage({
  config = DEFAULT_TREE_CONFIG,
  sceneState,
  getGlobalMs,
  autoRevolve,
  onOpenGift,
  onCloseGiftNote,
  onStageTap,
  onMetricsChange,
}: AsciiTreeStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<TreeCanvasRenderer | null>(null);
  if (!rendererRef.current) {
    rendererRef.current = new TreeCanvasRenderer();
  }

  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const rotRef = useRef({
    angle: config.viewAngle,
    pointerDown: false,
    isDragging: false,
    downX: 0,
    downY: 0,
    lastX: 0,
    velocity: 0,
  });

  const hitBoxesRef = useRef<GiftHitBox[]>([]);
  const hoveredGiftRef = useRef<number | null>(null);
  const [hoveringGift, setHoveringGift] = useState(false);

  const sceneRef = useRef(sceneState);
  sceneRef.current = sceneState;

  const autoRevolveRef = useRef(autoRevolve);
  autoRevolveRef.current = autoRevolve;

  const geometry = useMemo(() => buildTreeGeometry(config), [config]);
  const snowField = useMemo(() => createSnowField(), []);
  const fireworkRays = useMemo(() => createFireworkRays(), []);
  const giftModel = useMemo(() => createGiftModel(), []);
  const lastReportedMetricsRef = useRef<string>('');
  const clickBurstsRef = useRef<ClickFireworkBurst[]>([]);
  const nextClickBurstIdRef = useRef(0);

  const drawNow = useCallback(
    (reportMetrics = false) => {
      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      const { width, height, dpr } = sizeRef.current;
      if (!canvas || !renderer || width < 10 || height < 10) return;

      const s = sceneRef.current;
      const nowMs = getGlobalMs();
      const spiral = getSpiralPhaseProgress(s, nowMs);

      const snowElapsedMs = s.snowfall.active
        ? Math.max(0, nowMs - s.snowfall.startMs)
        : undefined;

      const fireworks = s.fireworks.active
        ? {
            rays: fireworkRays,
            elapsedMs: Math.max(0, nowMs - s.fireworks.startMs),
            staticMode: s.reducedMotion,
          }
        : undefined;

      const gift = s.gifts.active
        ? {
            model: giftModel,
            globalMs: nowMs,
            appearStartMs: s.gifts.startMs,
            openedAtMs: s.gifts.openedAtMs,
            hoveredGiftId: hoveredGiftRef.current,
            reducedMotion: s.reducedMotion,
          }
        : undefined;

      const twinkle = s.twinkle.active
        ? {
            elapsedMs: Math.max(0, nowMs - s.twinkle.startMs),
            staticMode: s.reducedMotion,
          }
        : undefined;

      const shootingStar = s.shootingStar.active
        ? {
            elapsedMs: Math.max(0, nowMs - s.shootingStar.startMs),
            staticMode: s.reducedMotion,
          }
        : undefined;

      const nowPerf = performance.now();
      if (clickBurstsRef.current.length > 0 && !s.reducedMotion) {
        clickBurstsRef.current = clickBurstsRef.current.filter(
          (b) => nowPerf - b.createdAtMs < FIREWORKS_CONFIG.CLICK_BURST_LIFE_MS
        );
      }
      const clickFireworks =
        clickBurstsRef.current.length > 0
          ? {
              bursts: clickBurstsRef.current,
              nowMs: nowPerf,
              staticMode: s.reducedMotion,
            }
          : undefined;

      const musicBeat = s.reducedMotion
        ? undefined
        : christmasAudio.getBeatMetrics();

      const metrics = renderer.render(canvas, geometry, width, height, dpr, {
        viewAngle: rotRef.current.angle,
        spiralElapsedMs: spiral.spiralElapsedMs,
        staticRibbon: spiral.staticRibbon,
        pinnedRibbonWaveSec: spiral.ribbonWaveSec,
        snowField: s.snowfall.active ? snowField : undefined,
        snowElapsedMs,
        staticSnow: s.snowfall.active && s.reducedMotion,
        fireworks,
        clickFireworks,
        gift,
        twinkle,
        shootingStar,
        musicBeat,
      });

      hitBoxesRef.current = metrics.giftHitBoxes ?? [];

      if (reportMetrics) {
        const sig = `${metrics.visibleChars}:${metrics.cols}x${metrics.rows}`;
        if (sig !== lastReportedMetricsRef.current) {
          lastReportedMetricsRef.current = sig;
          onMetricsChange?.(metrics);
        }
      }
    },
    [geometry, snowField, fireworkRays, giftModel, getGlobalMs, onMetricsChange]
  );

  // Measure container & handle resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      sizeRef.current = {
        width: rect.width,
        height: rect.height,
        dpr: window.devicePixelRatio || 1,
      };
      drawNow(true);
    };

    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [drawNow]);

  // Unified rAF render loop: constant 3D rotation + click bursts + beat-sync pulses
  const spinRafRef = useRef<number | null>(null);
  const ensureSpinLoop = useCallback(() => {
    if (spinRafRef.current !== null) return;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.15, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const rot = rotRef.current;
      const s = sceneRef.current;
      const isVisible = document.visibilityState !== 'hidden';
      const wantAutoSpin = autoRevolveRef.current && !s.reducedMotion;

      let moved = false;
      if (isVisible && !rot.isDragging) {
        if (wantAutoSpin) {
          rot.angle += dt * AUTO_SPIN_RAD_PER_SEC;
          moved = true;
        }
        if (Math.abs(rot.velocity) > 0.0004) {
          rot.angle += rot.velocity;
          rot.velocity *= 0.92;
          moved = true;
        } else {
          rot.velocity = 0;
        }
      }

      const hasClickBursts = clickBurstsRef.current.length > 0;
      const musicActive = christmasAudio.isPlaying() && !s.reducedMotion;
      const sceneAnimating = !s.reducedMotion && !s.pausedByHiddenTab;
      const keepLoop =
        wantAutoSpin ||
        moved ||
        rot.isDragging ||
        hasClickBursts ||
        musicActive ||
        sceneAnimating;

      if (keepLoop) {
        if (isVisible) {
          drawNow();
        }
        spinRafRef.current = requestAnimationFrame(tick);
      } else {
        spinRafRef.current = null;
      }
    };

    spinRafRef.current = requestAnimationFrame(tick);
  }, [drawNow]);

  // Only repaint directly on sceneState changes when the unified rAF loop is idle
  useEffect(() => {
    if (spinRafRef.current === null) {
      drawNow();
    }
    if (!sceneState.reducedMotion && (autoRevolve || !sceneState.pausedByHiddenTab)) {
      ensureSpinLoop();
    }
  }, [drawNow, sceneState, autoRevolve, ensureSpinLoop]);

  useEffect(() => {
    const onVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        autoRevolveRef.current &&
        !sceneRef.current.reducedMotion
      ) {
        ensureSpinLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [ensureSpinLoop]);

  useEffect(() => {
    return christmasAudio.subscribe(() => {
      if (christmasAudio.isPlaying() && !sceneRef.current.reducedMotion) {
        ensureSpinLoop();
      }
    });
  }, [ensureSpinLoop]);

  useEffect(() => {
    return () => {
      if (spinRafRef.current !== null) {
        cancelAnimationFrame(spinRafRef.current);
        spinRafRef.current = null;
      }
    };
  }, []);

  const findGiftAtPoint = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas || hitBoxesRef.current.length === 0) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (let i = hitBoxesRef.current.length - 1; i >= 0; i--) {
      const box = hitBoxesRef.current[i];
      if (x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY) {
        return box.id;
      }
    }
    return null;
  };

  const spawnFireworkAtClientPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer) return;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const world = renderer.screenToWorld(px, py, 10.5);
    const burst = createClickFireworkBurst(
      nextClickBurstIdRef.current++,
      world.x,
      world.y,
      world.z,
      performance.now()
    );
    clickBurstsRef.current = [...clickBurstsRef.current.slice(-11), burst];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rot = rotRef.current;
    rot.pointerDown = true;
    rot.isDragging = false;
    rot.downX = e.clientX;
    rot.downY = e.clientY;
    rot.lastX = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
    ensureSpinLoop();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rot = rotRef.current;
    if (!rot.pointerDown) {
      const hitId = findGiftAtPoint(e.clientX, e.clientY);
      if (hoveredGiftRef.current !== hitId) {
        hoveredGiftRef.current = hitId;
        setHoveringGift(hitId !== null);
        if (spinRafRef.current === null) drawNow();
      }
      return;
    }

    const totalMove = Math.hypot(e.clientX - rot.downX, e.clientY - rot.downY);
    if (!rot.isDragging && totalMove > 5) {
      rot.isDragging = true;
      rot.velocity = 0;
    }

    if (rot.isDragging) {
      const dx = e.clientX - rot.lastX;
      rot.lastX = e.clientX;
      rot.angle += dx * 0.009;
      rot.velocity = dx * 0.0038;
      if (spinRafRef.current === null) drawNow();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rot = rotRef.current;
    const wasClick = rot.pointerDown && !rot.isDragging;
    rot.pointerDown = false;
    rot.isDragging = false;

    if (wasClick) {
      spawnFireworkAtClientPoint(e.clientX, e.clientY);
      if (sceneRef.current.gifts.active) {
        const hitId = findGiftAtPoint(e.clientX, e.clientY);
        if (hitId !== null) {
          onOpenGift(hitId);
          if (spinRafRef.current === null) drawNow();
          ensureSpinLoop();
          return;
        }
      }
      if (sceneRef.current.gifts.selectedGiftId !== null) {
        onCloseGiftNote();
      }
      onStageTap?.();
      if (spinRafRef.current === null) drawNow();
    }
    ensureSpinLoop();
  };

  const handleLostCapture = () => {
    rotRef.current.pointerDown = false;
    rotRef.current.isDragging = false;
  };

  const handlePointerLeave = () => {
    if (hoveredGiftRef.current !== null) {
      hoveredGiftRef.current = null;
      setHoveringGift(false);
      if (spinRafRef.current === null) drawNow();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      rotRef.current.angle -= 0.14;
      if (spinRafRef.current === null) drawNow();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      rotRef.current.angle += 0.14;
      if (spinRafRef.current === null) drawNow();
    }
  };

  const selectedId = sceneState.gifts.selectedGiftId;
  const selectedSpec =
    selectedId !== null ? GIFT_SPECS.find((g) => g.id === selectedId) : undefined;
  const selectedMessage =
    selectedId !== null
      ? (sceneState.customMessages[selectedId] ?? selectedSpec?.defaultMessage ?? '')
      : '';

  return (
    <div ref={containerRef} className="tree-stage-inner">
      <canvas
        ref={canvasRef}
        className={`tree-canvas ${hoveringGift ? 'is-gift-hover' : ''}`}
        tabIndex={0}
        role="img"
        aria-label="Interactive 3D ASCII Christmas tree. Drag horizontally to revolve around its vertical axis, click anywhere in the sky for fireworks, or click any gift box under the tree to open it."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handleLostCapture}
        onLostPointerCapture={handleLostCapture}
        onPointerLeave={handlePointerLeave}
        onKeyDown={handleKeyDown}
      />

      {sceneState.gifts.active && selectedSpec && (
        <aside className="gift-message-card" aria-live="polite">
          <div className="gift-message-header">
            <span className="gift-message-kicker">A note for you</span>
            <button
              type="button"
              className="gift-close-btn"
              aria-label="Close gift note"
              onClick={onCloseGiftNote}
            >
              ×
            </button>
          </div>
          <p className="gift-message-text">
            {selectedMessage.trim() || selectedSpec.defaultMessage}
          </p>
        </aside>
      )}
    </div>
  );
}
