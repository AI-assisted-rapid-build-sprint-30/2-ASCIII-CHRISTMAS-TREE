import { SPIRAL_CONFIG } from './spiralConfig';

export type EffectId =
  | 'spiral-reveal'
  | 'snowfall'
  | 'fireworks'
  | 'gift-reveal'
  | 'twinkle-lights'
  | 'shooting-star';

export interface EffectDefinition {
  id: EffectId;
  label: string;
  durationMs: number;
  looping: boolean;
  implemented: boolean;
  milestone: number;
}

export const EFFECT_CATALOG: readonly EffectDefinition[] = [
  {
    id: 'spiral-reveal',
    label: 'Spiral reveal',
    durationMs:
      SPIRAL_CONFIG.REVEAL_DURATION_MS +
      SPIRAL_CONFIG.PAUSE_AFTER_REVEAL_MS +
      SPIRAL_CONFIG.RIBBON_DESCEND_MS,
    looping: true,
    implemented: true,
    milestone: 3,
  },
  {
    id: 'snowfall',
    label: 'Snowfall',
    durationMs: 7000,
    looping: true,
    implemented: true,
    milestone: 4,
  },
  {
    id: 'fireworks',
    label: 'Fireworks',
    durationMs: 5600,
    looping: false,
    implemented: true,
    milestone: 5,
  },
  {
    id: 'gift-reveal',
    label: 'Gift reveal',
    durationMs: 4400,
    looping: false,
    implemented: true,
    milestone: 6,
  },
  {
    id: 'twinkle-lights',
    label: 'Twinkle lights',
    durationMs: 6400,
    looping: false,
    implemented: false,
    milestone: 7,
  },
  {
    id: 'shooting-star',
    label: 'Shooting star',
    durationMs: 3800,
    looping: false,
    implemented: false,
    milestone: 8,
  },
];

export type AnimationPhase = 'idle' | 'running' | 'completed';

export interface AnimationState {
  activeEffect: EffectId | null;
  lastEffect: EffectId | null;
  phase: AnimationPhase;
  elapsedMs: number;
  durationMs: number;
  progress: number;
  looping: boolean;
  runId: number;
  reducedMotion: boolean;
  pausedByHiddenTab: boolean;
}
