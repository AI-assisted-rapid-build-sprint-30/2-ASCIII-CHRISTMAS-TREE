import { GIFT_CONFIG } from './giftBox';
import { SPIRAL_CONFIG } from './spiralConfig';

export type LayerId =
  | 'spiral-reveal'
  | 'snowfall'
  | 'fireworks'
  | 'gifts'
  | 'twinkle-lights'
  | 'shooting-star'
  | 'santa';

export interface SceneState {
  globalMs: number;
  reducedMotion: boolean;
  pausedByHiddenTab: boolean;
  /** Phase 1+2 helical tree reveal + glowing light ribbon */
  spiral: {
    active: boolean;
    startMs: number;
  };
  /** Allows toggling the glowing light ribbon independently */
  ribbonEnabled: boolean;
  snowfall: {
    active: boolean;
    startMs: number;
  };
  fireworks: {
    active: boolean;
    startMs: number;
  };
  gifts: {
    active: boolean;
    startMs: number;
    /** Maps gift box id -> globalMs when it was clicked/opened */
    openedAtMs: Record<number, number>;
    selectedGiftId: number | null;
  };
  twinkle: {
    active: boolean;
    startMs: number;
  };
  shootingStar: {
    active: boolean;
    startMs: number;
  };
  santa: {
    active: boolean;
    startMs: number;
  };
  /** Optional user-triggered curated sequence */
  sequence: {
    active: boolean;
    startMs: number;
  };
  /** Custom user message per gift id */
  customMessages: Record<number, string>;
}

export const SEQUENCE_TIMINGS = {
  SNOW_AT_MS: 0,
  SANTA_AT_MS: 5100,
  FIREWORKS_AT_MS: 7200,
  GIFTS_AT_MS: 9200,
  TWINKLE_AT_MS: 10400,
  SHOOTING_STAR_AT_MS: 11400,
} as const;

export function createInitialSceneState(reducedMotion = false): SceneState {
  if (reducedMotion) {
    return {
      globalMs: 0,
      reducedMotion: true,
      pausedByHiddenTab: false,
      spiral: { active: true, startMs: 0 },
      ribbonEnabled: true,
      snowfall: { active: true, startMs: 0 },
      fireworks: { active: true, startMs: 0 },
      gifts: {
        active: true,
        startMs: 0,
        openedAtMs: {},
        selectedGiftId: null,
      },
      twinkle: { active: true, startMs: 0 },
      shootingStar: { active: true, startMs: 0 },
      santa: { active: true, startMs: 0 },
      sequence: { active: false, startMs: 0 },
      customMessages: {
        0: GIFT_CONFIG.DEFAULT_MESSAGE,
      },
    };
  }

  return {
    globalMs: 0,
    reducedMotion: false,
    pausedByHiddenTab: false,
    spiral: { active: true, startMs: 0 },
    ribbonEnabled: true,
    snowfall: { active: true, startMs: 0 },
    fireworks: { active: false, startMs: 0 },
    gifts: {
      active: false,
      startMs: 0,
      openedAtMs: {},
      selectedGiftId: null,
    },
    twinkle: { active: false, startMs: 0 },
    shootingStar: { active: false, startMs: 0 },
    santa: { active: false, startMs: 0 },
    sequence: { active: true, startMs: 0 },
    customMessages: {
      0: GIFT_CONFIG.DEFAULT_MESSAGE,
    },
  };
}

export type SceneAction =
  | { type: 'TICK'; deltaMs: number }
  | { type: 'SYNC_SEQUENCE'; globalMs: number }
  | { type: 'START_SPIRAL'; nowMs?: number }
  | { type: 'TOGGLE_RIBBON' }
  | { type: 'TOGGLE_SNOWFALL'; nowMs?: number }
  | { type: 'TOGGLE_FIREWORKS'; nowMs?: number }
  | { type: 'TOGGLE_GIFTS'; nowMs?: number }
  | { type: 'TOGGLE_TWINKLE'; nowMs?: number }
  | { type: 'TOGGLE_SHOOTING_STAR'; nowMs?: number }
  | { type: 'TOGGLE_SANTA'; nowMs?: number }
  | { type: 'REPLAY_SANTA'; nowMs?: number }
  | { type: 'START_SEQUENCE'; nowMs?: number }
  | { type: 'OPEN_GIFT'; giftId: number; nowMs?: number }
  | { type: 'CLOSE_GIFT_NOTE' }
  | { type: 'SET_GIFT_MESSAGE'; giftId: number; message: string }
  | { type: 'REPLAY_ACTIVE'; nowMs?: number }
  | { type: 'RESET_ALL'; nowMs?: number }
  | { type: 'SET_REDUCED_MOTION'; reducedMotion: boolean; nowMs?: number }
  | { type: 'SET_TAB_HIDDEN'; hidden: boolean; nowMs?: number };

export function isSceneAnimating(state: SceneState): boolean {
  if (state.reducedMotion || state.pausedByHiddenTab) return false;
  return (
    state.spiral.active ||
    state.ribbonEnabled ||
    state.snowfall.active ||
    state.fireworks.active ||
    state.gifts.active ||
    state.twinkle.active ||
    state.shootingStar.active ||
    state.santa.active ||
    state.sequence.active
  );
}

function applySequenceMilestones(
  state: SceneState,
  nowMs: number
): SceneState {
  if (!state.sequence.active) return state;
  let nextState = state;
  const seqElapsed = nowMs - nextState.sequence.startMs;

  if (seqElapsed >= SEQUENCE_TIMINGS.SNOW_AT_MS && !nextState.snowfall.active) {
    nextState = {
      ...nextState,
      snowfall: { active: true, startMs: nowMs },
    };
  }
  if (seqElapsed >= SEQUENCE_TIMINGS.SANTA_AT_MS && !nextState.santa.active) {
    nextState = {
      ...nextState,
      santa: { active: true, startMs: nowMs },
    };
  }
  if (
    seqElapsed >= SEQUENCE_TIMINGS.FIREWORKS_AT_MS &&
    !nextState.fireworks.active
  ) {
    nextState = {
      ...nextState,
      fireworks: { active: true, startMs: nowMs },
    };
  }
  if (seqElapsed >= SEQUENCE_TIMINGS.GIFTS_AT_MS && !nextState.gifts.active) {
    nextState = {
      ...nextState,
      gifts: {
        active: true,
        startMs: nowMs,
        openedAtMs: {},
        selectedGiftId: null,
      },
    };
  }
  if (
    seqElapsed >= SEQUENCE_TIMINGS.TWINKLE_AT_MS &&
    !nextState.twinkle.active
  ) {
    nextState = {
      ...nextState,
      twinkle: { active: true, startMs: nowMs },
    };
  }
  if (seqElapsed >= SEQUENCE_TIMINGS.SHOOTING_STAR_AT_MS) {
    nextState = {
      ...nextState,
      shootingStar: nextState.shootingStar.active
        ? nextState.shootingStar
        : { active: true, startMs: nowMs },
      sequence: { active: false, startMs: 0 },
    };
  }
  return nextState;
}

export function reduceSceneState(
  state: SceneState,
  action: SceneAction
): SceneState {
  switch (action.type) {
    case 'TICK': {
      if (state.pausedByHiddenTab || !isSceneAnimating(state)) return state;
      const safeDelta = Math.max(0, Math.min(50, action.deltaMs));
      const nextMs = state.globalMs + safeDelta;
      return applySequenceMilestones({ ...state, globalMs: nextMs }, nextMs);
    }

    case 'SYNC_SEQUENCE': {
      if (state.pausedByHiddenTab || state.reducedMotion || !state.sequence.active) {
        return state;
      }
      const advanced = applySequenceMilestones(state, action.globalMs);
      if (advanced === state) return state;
      return {
        ...advanced,
        globalMs: action.globalMs,
      };
    }

    case 'START_SPIRAL': {
      const now = action.nowMs ?? state.globalMs;
      return {
        ...state,
        globalMs: now,
        sequence: { active: false, startMs: 0 },
        spiral: { active: true, startMs: now },
        ribbonEnabled: true,
      };
    }

    case 'TOGGLE_RIBBON': {
      const next = !state.ribbonEnabled;
      return {
        ...state,
        ribbonEnabled: next,
        spiral: next ? state.spiral : { active: false, startMs: 0 },
      };
    }

    case 'TOGGLE_SNOWFALL': {
      const now = action.nowMs ?? state.globalMs;
      if (state.snowfall.active) {
        return {
          ...state,
          globalMs: now,
          sequence: { active: false, startMs: 0 },
          snowfall: { active: false, startMs: 0 },
        };
      }
      return {
        ...state,
        globalMs: now,
        snowfall: { active: true, startMs: now },
      };
    }

    case 'TOGGLE_FIREWORKS': {
      const now = action.nowMs ?? state.globalMs;
      if (state.fireworks.active) {
        return {
          ...state,
          globalMs: now,
          sequence: { active: false, startMs: 0 },
          fireworks: { active: false, startMs: 0 },
        };
      }
      return {
        ...state,
        globalMs: now,
        fireworks: { active: true, startMs: now },
      };
    }

    case 'TOGGLE_GIFTS': {
      const now = action.nowMs ?? state.globalMs;
      if (state.gifts.active) {
        return {
          ...state,
          globalMs: now,
          sequence: { active: false, startMs: 0 },
          gifts: {
            active: false,
            startMs: 0,
            openedAtMs: {},
            selectedGiftId: null,
          },
        };
      }
      return {
        ...state,
        globalMs: now,
        gifts: {
          active: true,
          startMs: now,
          openedAtMs: {},
          selectedGiftId: null,
        },
      };
    }

    case 'TOGGLE_TWINKLE': {
      const now = action.nowMs ?? state.globalMs;
      if (state.twinkle.active) {
        return {
          ...state,
          globalMs: now,
          sequence: { active: false, startMs: 0 },
          twinkle: { active: false, startMs: 0 },
        };
      }
      return {
        ...state,
        globalMs: now,
        twinkle: { active: true, startMs: now },
      };
    }

    case 'TOGGLE_SHOOTING_STAR': {
      const now = action.nowMs ?? state.globalMs;
      if (state.shootingStar.active) {
        return {
          ...state,
          globalMs: now,
          sequence: { active: false, startMs: 0 },
          shootingStar: { active: false, startMs: 0 },
        };
      }
      return {
        ...state,
        globalMs: now,
        shootingStar: { active: true, startMs: now },
      };
    }

    case 'TOGGLE_SANTA': {
      const now = action.nowMs ?? state.globalMs;
      if (state.santa.active) {
        return {
          ...state,
          globalMs: now,
          sequence: { active: false, startMs: 0 },
          santa: { active: false, startMs: 0 },
        };
      }
      return {
        ...state,
        globalMs: now,
        santa: { active: true, startMs: now },
      };
    }

    case 'REPLAY_SANTA': {
      if (!state.santa.active) return state;
      const now = action.nowMs ?? state.globalMs;
      return {
        ...state,
        globalMs: now,
        santa: { active: true, startMs: now },
      };
    }

    case 'START_SEQUENCE': {
      const now = action.nowMs ?? state.globalMs;
      if (state.reducedMotion) {
        return {
          ...state,
          globalMs: now,
          spiral: { active: true, startMs: now },
          ribbonEnabled: true,
          twinkle: { active: true, startMs: now },
          snowfall: { active: true, startMs: now },
          fireworks: { active: true, startMs: now },
          shootingStar: { active: true, startMs: now },
          santa: { active: true, startMs: now },
          gifts: {
            active: true,
            startMs: now,
            openedAtMs: {},
            selectedGiftId: null,
          },
          sequence: { active: false, startMs: 0 },
        };
      }
      return {
        ...state,
        globalMs: now,
        spiral: { active: true, startMs: now },
        ribbonEnabled: true,
        twinkle: { active: false, startMs: 0 },
        snowfall: state.snowfall.active
          ? state.snowfall
          : { active: true, startMs: now },
        fireworks: { active: false, startMs: 0 },
        shootingStar: { active: false, startMs: 0 },
        santa: { active: false, startMs: 0 },
        gifts: {
          active: false,
          startMs: 0,
          openedAtMs: {},
          selectedGiftId: null,
        },
        sequence: { active: true, startMs: now },
      };
    }

    case 'OPEN_GIFT': {
      if (!state.gifts.active) return state;
      const now = action.nowMs ?? state.globalMs;
      const existing = state.gifts.openedAtMs[action.giftId];
      return {
        ...state,
        globalMs: now,
        gifts: {
          ...state.gifts,
          openedAtMs:
            existing !== undefined
              ? state.gifts.openedAtMs
              : { ...state.gifts.openedAtMs, [action.giftId]: now },
          selectedGiftId: action.giftId,
        },
      };
    }

    case 'CLOSE_GIFT_NOTE': {
      if (state.gifts.selectedGiftId === null) return state;
      return {
        ...state,
        gifts: {
          ...state.gifts,
          selectedGiftId: null,
        },
      };
    }

    case 'SET_GIFT_MESSAGE': {
      return {
        ...state,
        customMessages: {
          ...state.customMessages,
          [action.giftId]: action.message,
        },
      };
    }

    case 'REPLAY_ACTIVE': {
      const now = action.nowMs ?? state.globalMs;
      return {
        ...state,
        globalMs: now,
        spiral: state.spiral.active ? { active: true, startMs: now } : state.spiral,
        snowfall: state.snowfall.active ? { active: true, startMs: now } : state.snowfall,
        fireworks: state.fireworks.active ? { active: true, startMs: now } : state.fireworks,
        twinkle: state.twinkle.active ? { active: true, startMs: now } : state.twinkle,
        shootingStar: state.shootingStar.active
          ? { active: true, startMs: now }
          : state.shootingStar,
        santa: state.santa.active
          ? { active: true, startMs: now }
          : state.santa,
        gifts: state.gifts.active
          ? { active: true, startMs: now, openedAtMs: {}, selectedGiftId: null }
          : state.gifts,
      };
    }

    case 'RESET_ALL': {
      const now = action.nowMs ?? state.globalMs;
      return {
        globalMs: now,
        reducedMotion: state.reducedMotion,
        pausedByHiddenTab: state.pausedByHiddenTab,
        spiral: { active: false, startMs: 0 },
        ribbonEnabled: false,
        snowfall: { active: true, startMs: now },
        fireworks: { active: false, startMs: 0 },
        gifts: {
          active: false,
          startMs: 0,
          openedAtMs: {},
          selectedGiftId: null,
        },
        twinkle: { active: false, startMs: 0 },
        shootingStar: { active: false, startMs: 0 },
        santa: { active: false, startMs: 0 },
        sequence: { active: false, startMs: 0 },
        customMessages: state.customMessages,
      };
    }

    case 'SET_REDUCED_MOTION': {
      const now = action.nowMs ?? state.globalMs;
      if (state.reducedMotion === action.reducedMotion) return state;
      return {
        ...state,
        globalMs: now,
        reducedMotion: action.reducedMotion,
      };
    }

    case 'SET_TAB_HIDDEN': {
      const now = action.nowMs ?? state.globalMs;
      if (state.pausedByHiddenTab === action.hidden) return state;
      return {
        ...state,
        globalMs: now,
        pausedByHiddenTab: action.hidden,
      };
    }
  }
}

export function getSpiralPhaseProgress(
  state: SceneState,
  nowMs = state.globalMs
): {
  isRevealing: boolean;
  spiralElapsedMs: number | undefined;
  staticRibbon: boolean;
  ribbonWaveSec: number | undefined;
} {
  if (state.spiral.active) {
    if (state.reducedMotion) {
      return {
        isRevealing: false,
        spiralElapsedMs: undefined,
        staticRibbon: state.ribbonEnabled,
        ribbonWaveSec: undefined,
      };
    }
    const elapsed = Math.max(0, nowMs - state.spiral.startMs);
    if (!state.ribbonEnabled) {
      if (elapsed < SPIRAL_CONFIG.REVEAL_DURATION_MS) {
        return {
          isRevealing: true,
          spiralElapsedMs: elapsed,
          staticRibbon: false,
          ribbonWaveSec: undefined,
        };
      }
      return {
        isRevealing: false,
        spiralElapsedMs: undefined,
        staticRibbon: false,
        ribbonWaveSec: undefined,
      };
    }
    return {
      isRevealing: elapsed < SPIRAL_CONFIG.REVEAL_DURATION_MS,
      spiralElapsedMs: elapsed,
      staticRibbon: false,
      ribbonWaveSec: undefined,
    };
  }

  if (state.ribbonEnabled) {
    if (state.reducedMotion) {
      return {
        isRevealing: false,
        spiralElapsedMs: undefined,
        staticRibbon: true,
        ribbonWaveSec: undefined,
      };
    }
    return {
      isRevealing: false,
      spiralElapsedMs: undefined,
      staticRibbon: false,
      ribbonWaveSec: nowMs / 1000,
    };
  }

  return {
    isRevealing: false,
    spiralElapsedMs: undefined,
    staticRibbon: false,
    ribbonWaveSec: undefined,
  };
}
