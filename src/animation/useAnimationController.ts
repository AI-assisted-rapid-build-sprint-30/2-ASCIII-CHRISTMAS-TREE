import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  createInitialAnimationState,
  getEffectDefinition,
  reduceAnimationState,
} from './controller';
import { AnimationState, EffectId } from './types';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export interface AnimationController {
  state: AnimationState;
  reducedMotionOverride: boolean | null;
  setReducedMotionOverride: (value: boolean | null) => void;
  startEffect: (effectId: EffectId, durationMs?: number) => void;
  replayEffect: () => void;
  stopReset: () => void;
}

export function useAnimationController(
  initialReducedOverride: boolean | null = null
): AnimationController {
  const osReducedMotion = usePrefersReducedMotion();
  const effectiveReduced =
    initialReducedOverride !== null ? initialReducedOverride : osReducedMotion;

  const [state, dispatch] = useReducer(
    reduceAnimationState,
    effectiveReduced,
    createInitialAnimationState
  );

  const overrideRef = useRef<boolean | null>(initialReducedOverride);
  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);

  const cancelPendingFrame = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  // Sync OS reduced-motion preference unless manually overridden
  useEffect(() => {
    if (overrideRef.current === null) {
      dispatch({ type: 'SET_REDUCED_MOTION', reducedMotion: osReducedMotion });
    }
  }, [osReducedMotion]);

  // Pause animation loop when tab is hidden
  useEffect(() => {
    const handleVisibility = () => {
      const hidden = document.visibilityState === 'hidden';
      dispatch({ type: 'SET_TAB_HIDDEN', hidden });
      if (!hidden) {
        lastFrameTimeRef.current = performance.now();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Manage single deterministic requestAnimationFrame loop only while running & visible
  useEffect(() => {
    if (state.phase !== 'running' || state.pausedByHiddenTab) {
      cancelPendingFrame();
      return;
    }

    lastFrameTimeRef.current = performance.now();

    const step = (now: number) => {
      const deltaMs = now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;
      dispatch({ type: 'TICK', deltaMs });
      rafIdRef.current = requestAnimationFrame(step);
    };

    rafIdRef.current = requestAnimationFrame(step);

    return () => {
      cancelPendingFrame();
    };
  }, [state.phase, state.pausedByHiddenTab, state.runId, cancelPendingFrame]);

  // Ensure cleanup on unmount
  useEffect(() => cancelPendingFrame, [cancelPendingFrame]);

  const setReducedMotionOverride = useCallback(
    (value: boolean | null) => {
      overrideRef.current = value;
      const resolved = value !== null ? value : osReducedMotion;
      dispatch({ type: 'SET_REDUCED_MOTION', reducedMotion: resolved });
    },
    [osReducedMotion]
  );

  const startEffect = useCallback(
    (effectId: EffectId, durationMs?: number) => {
      const def = getEffectDefinition(effectId);
      if (!def || !def.implemented) return;
      cancelPendingFrame();
      dispatch({ type: 'START', effectId, durationMs });
    },
    [cancelPendingFrame]
  );

  const replayEffect = useCallback(() => {
    const target = state.activeEffect ?? state.lastEffect;
    if (!target) return;
    const def = getEffectDefinition(target);
    if (!def || !def.implemented) return;
    cancelPendingFrame();
    dispatch({ type: 'REPLAY' });
  }, [state.activeEffect, state.lastEffect, cancelPendingFrame]);

  const stopReset = useCallback(() => {
    cancelPendingFrame();
    dispatch({ type: 'STOP_RESET' });
  }, [cancelPendingFrame]);

  return {
    state,
    reducedMotionOverride: overrideRef.current,
    setReducedMotionOverride,
    startEffect,
    replayEffect,
    stopReset,
  };
}
