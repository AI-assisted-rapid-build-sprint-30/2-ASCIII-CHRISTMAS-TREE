import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  createInitialSceneState,
  isSceneAnimating,
  reduceSceneState,
  SceneState,
  SEQUENCE_TIMINGS,
} from './sceneState';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export interface SceneController {
  state: SceneState;
  getGlobalMs: () => number;
  reducedMotionOverride: boolean | null;
  setReducedMotionOverride: (value: boolean | null) => void;
  startSpiral: () => void;
  toggleRibbon: () => void;
  toggleSnowfall: () => void;
  toggleFireworks: () => void;
  toggleGifts: () => void;
  toggleTwinkle: () => void;
  toggleShootingStar: () => void;
  toggleSanta: () => void;
  replaySanta: () => void;
  startSequence: () => void;
  openGift: (giftId: number) => void;
  closeGiftNote: () => void;
  setGiftMessage: (giftId: number, message: string) => void;
  replayActive: () => void;
  resetAll: () => void;
}

const SEQUENCE_STEPS_MS = [
  SEQUENCE_TIMINGS.SNOW_AT_MS,
  SEQUENCE_TIMINGS.SANTA_AT_MS,
  SEQUENCE_TIMINGS.FIREWORKS_AT_MS,
  SEQUENCE_TIMINGS.GIFTS_AT_MS,
  SEQUENCE_TIMINGS.TWINKLE_AT_MS,
  SEQUENCE_TIMINGS.SHOOTING_STAR_AT_MS,
] as const;

export function useSceneController(
  initialReducedOverride: boolean | null = false
): SceneController {
  const osReducedMotion = usePrefersReducedMotion();
  const effectiveReduced =
    initialReducedOverride !== null ? initialReducedOverride : osReducedMotion;

  const [state, dispatch] = useReducer(
    reduceSceneState,
    effectiveReduced,
    createInitialSceneState
  );

  const overrideRef = useRef<boolean | null>(initialReducedOverride);
  const animating = isSceneAnimating(state);

  // Monotonic ref clock: zero React re-renders per frame while giving 60fps readers exact ms
  const clockRef = useRef({
    baseMs: state.globalMs,
    anchorPerf: typeof performance !== 'undefined' ? performance.now() : 0,
    running: animating,
  });

  const getGlobalMs = useCallback(() => {
    const c = clockRef.current;
    if (!c.running) return c.baseMs;
    return c.baseMs + Math.max(0, performance.now() - c.anchorPerf);
  }, []);

  useEffect(() => {
    const c = clockRef.current;
    const nowPerf = performance.now();
    if (c.running && !animating) {
      c.baseMs = c.baseMs + Math.max(0, nowPerf - c.anchorPerf);
      c.running = false;
    } else if (!c.running && animating) {
      c.anchorPerf = nowPerf;
      c.running = true;
    }
  }, [animating]);

  useEffect(() => {
    if (overrideRef.current === null) {
      dispatch({
        type: 'SET_REDUCED_MOTION',
        reducedMotion: osReducedMotion,
        nowMs: getGlobalMs(),
      });
    }
  }, [osReducedMotion, getGlobalMs]);

  useEffect(() => {
    const handleVisibility = () => {
      const hidden = document.visibilityState === 'hidden';
      dispatch({
        type: 'SET_TAB_HIDDEN',
        hidden,
        nowMs: getGlobalMs(),
      });
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [getGlobalMs]);

  // Schedule exact timers ONLY for discrete intro sequence milestones (5 total transitions, zero 60fps ticks)
  useEffect(() => {
    if (!state.sequence.active || state.reducedMotion || state.pausedByHiddenTab) {
      return;
    }

    const nowMs = getGlobalMs();
    const seqElapsed = nowMs - state.sequence.startMs;

    let nextDelayMs: number | null = null;
    for (let i = 0; i < SEQUENCE_STEPS_MS.length; i++) {
      const target = SEQUENCE_STEPS_MS[i];
      if (target > seqElapsed + 1) {
        nextDelayMs = Math.max(16, target - seqElapsed);
        break;
      }
    }

    if (nextDelayMs === null) {
      dispatch({ type: 'SYNC_SEQUENCE', globalMs: nowMs });
      return;
    }

    const timerId = window.setTimeout(() => {
      dispatch({ type: 'SYNC_SEQUENCE', globalMs: getGlobalMs() });
    }, nextDelayMs);

    return () => window.clearTimeout(timerId);
  }, [
    state.sequence.active,
    state.sequence.startMs,
    state.snowfall.active,
    state.santa.active,
    state.fireworks.active,
    state.gifts.active,
    state.twinkle.active,
    state.shootingStar.active,
    state.reducedMotion,
    state.pausedByHiddenTab,
    getGlobalMs,
  ]);

  const setReducedMotionOverride = useCallback(
    (value: boolean | null) => {
      overrideRef.current = value;
      const resolved = value !== null ? value : osReducedMotion;
      dispatch({
        type: 'SET_REDUCED_MOTION',
        reducedMotion: resolved,
        nowMs: getGlobalMs(),
      });
    },
    [osReducedMotion, getGlobalMs]
  );

  return {
    state,
    getGlobalMs,
    reducedMotionOverride: overrideRef.current,
    setReducedMotionOverride,
    startSpiral: useCallback(
      () => dispatch({ type: 'START_SPIRAL', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    toggleRibbon: useCallback(() => dispatch({ type: 'TOGGLE_RIBBON' }), []),
    toggleSnowfall: useCallback(
      () => dispatch({ type: 'TOGGLE_SNOWFALL', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    toggleFireworks: useCallback(
      () => dispatch({ type: 'TOGGLE_FIREWORKS', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    toggleGifts: useCallback(
      () => dispatch({ type: 'TOGGLE_GIFTS', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    toggleTwinkle: useCallback(
      () => dispatch({ type: 'TOGGLE_TWINKLE', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    toggleShootingStar: useCallback(
      () => dispatch({ type: 'TOGGLE_SHOOTING_STAR', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    toggleSanta: useCallback(
      () => dispatch({ type: 'TOGGLE_SANTA', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    replaySanta: useCallback(
      () => dispatch({ type: 'REPLAY_SANTA', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    startSequence: useCallback(
      () => dispatch({ type: 'START_SEQUENCE', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    openGift: useCallback(
      (giftId: number) =>
        dispatch({ type: 'OPEN_GIFT', giftId, nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    closeGiftNote: useCallback(() => dispatch({ type: 'CLOSE_GIFT_NOTE' }), []),
    setGiftMessage: useCallback(
      (giftId: number, message: string) =>
        dispatch({ type: 'SET_GIFT_MESSAGE', giftId, message }),
      []
    ),
    replayActive: useCallback(
      () => dispatch({ type: 'REPLAY_ACTIVE', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
    resetAll: useCallback(
      () => dispatch({ type: 'RESET_ALL', nowMs: getGlobalMs() }),
      [getGlobalMs]
    ),
  };
}
