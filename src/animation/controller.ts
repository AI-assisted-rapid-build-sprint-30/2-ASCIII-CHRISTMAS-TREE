import { AnimationState, EFFECT_CATALOG, EffectId } from './types';

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function getEffectDefinition(id: EffectId) {
  return EFFECT_CATALOG.find((item) => item.id === id);
}

export function createInitialAnimationState(
  reducedMotion = false
): AnimationState {
  return {
    activeEffect: null,
    lastEffect: null,
    phase: 'idle',
    elapsedMs: 0,
    durationMs: 0,
    progress: 0,
    looping: false,
    runId: 0,
    reducedMotion,
    pausedByHiddenTab: false,
  };
}

export type AnimationAction =
  | { type: 'START'; effectId: EffectId; durationMs?: number; looping?: boolean }
  | { type: 'TICK'; deltaMs: number }
  | { type: 'REPLAY' }
  | { type: 'STOP_RESET' }
  | { type: 'SET_REDUCED_MOTION'; reducedMotion: boolean }
  | { type: 'SET_TAB_HIDDEN'; hidden: boolean };

/**
 * Pure finite-state reducer for the single-effect animation controller.
 * Enforces that only one effect can be active at any time, handles clean
 * stop/reset and replay, and respects reduced-motion preferences.
 */
export function reduceAnimationState(
  state: AnimationState,
  action: AnimationAction
): AnimationState {
  switch (action.type) {
    case 'START': {
      const def = getEffectDefinition(action.effectId);
      const durationMs = Math.max(100, action.durationMs ?? def?.durationMs ?? 3000);
      const looping = action.looping ?? (action.durationMs === undefined ? (def?.looping ?? false) : false);
      const nextRunId = state.runId + 1;

      if (state.reducedMotion) {
        return {
          ...state,
          activeEffect: action.effectId,
          lastEffect: action.effectId,
          phase: 'completed',
          elapsedMs: durationMs,
          durationMs,
          progress: 1,
          looping,
          runId: nextRunId,
        };
      }

      return {
        ...state,
        activeEffect: action.effectId,
        lastEffect: action.effectId,
        phase: 'running',
        elapsedMs: 0,
        durationMs,
        progress: 0,
        looping,
        runId: nextRunId,
      };
    }

    case 'TICK': {
      if (state.phase !== 'running' || state.pausedByHiddenTab) {
        return state;
      }
      const safeDelta = Math.max(0, Math.min(50, action.deltaMs));
      const nextElapsed = state.elapsedMs + safeDelta;
      const progress = clamp01(nextElapsed / state.durationMs);

      if (progress >= 1 && !state.looping) {
        return {
          ...state,
          phase: 'completed',
          elapsedMs: state.durationMs,
          progress: 1,
        };
      }

      return {
        ...state,
        elapsedMs: nextElapsed,
        progress,
      };
    }

    case 'REPLAY': {
      const target = state.activeEffect ?? state.lastEffect;
      if (!target) return state;

      const def = getEffectDefinition(target);
      const durationMs = Math.max(100, state.durationMs || def?.durationMs || 3000);
      const looping = def?.looping ?? state.looping;
      const nextRunId = state.runId + 1;

      if (state.reducedMotion) {
        return {
          ...state,
          activeEffect: target,
          lastEffect: target,
          phase: 'completed',
          elapsedMs: durationMs,
          durationMs,
          progress: 1,
          looping,
          runId: nextRunId,
        };
      }

      return {
        ...state,
        activeEffect: target,
        lastEffect: target,
        phase: 'running',
        elapsedMs: 0,
        durationMs,
        progress: 0,
        looping,
        runId: nextRunId,
      };
    }

    case 'STOP_RESET': {
      return {
        ...state,
        activeEffect: null,
        phase: 'idle',
        elapsedMs: 0,
        durationMs: 0,
        progress: 0,
        looping: false,
      };
    }

    case 'SET_REDUCED_MOTION': {
      if (state.reducedMotion === action.reducedMotion) return state;
      if (action.reducedMotion && state.phase === 'running') {
        return {
          ...state,
          reducedMotion: true,
          phase: 'completed',
          elapsedMs: state.durationMs,
          progress: 1,
        };
      }
      return {
        ...state,
        reducedMotion: action.reducedMotion,
      };
    }

    case 'SET_TAB_HIDDEN': {
      if (state.pausedByHiddenTab === action.hidden) return state;
      return {
        ...state,
        pausedByHiddenTab: action.hidden,
      };
    }
  }
}
