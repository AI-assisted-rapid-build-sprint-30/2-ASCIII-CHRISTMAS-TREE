import type { GiftHitBox } from '../animation/giftBox';

export type OrnamentKind = 'crimson' | 'gold';

export interface TreeConfig {
  seed: number;
  tiers: number;
  foliageDensity: number;
  ornamentCount: number;
  fairyLightCount: number;
  viewAngle: number;
}

export const DEFAULT_TREE_CONFIG: TreeConfig = {
  seed: 20261225,
  tiers: 14,
  foliageDensity: 1.0,
  ornamentCount: 34,
  fairyLightCount: 72,
  viewAngle: 0.36,
};

export interface FoliageData {
  count: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  ao: Float32Array;
  /** 0 = inner core, 1 = outer branch tip */
  edge: Float32Array;
  /** 0 = apex, 1 = bottom skirt */
  heightFrac: Float32Array;
}

export interface TrunkData {
  count: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  bark: Float32Array;
  heightFrac: Float32Array;
}

export interface BaubleData {
  count: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  /** 0 = crimson, 1 = warm gold */
  kind: Uint8Array;
}

export interface StarData {
  count: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  /** Distance from star center normalized 0..1 */
  radial: Float32Array;
}

export interface FairyLightData {
  count: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  phase: Float32Array;
}

export interface GroundData {
  count: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  /** Distance from center normalized 0..1 */
  dist: Float32Array;
  /** Gold spiral/circle intensity 0..1 */
  gold: Float32Array;
}

export interface TreeGeometry {
  config: TreeConfig;
  topY: number;
  botY: number;
  trunkBotY: number;
  starCenterY: number;
  foliage: FoliageData;
  trunk: TrunkData;
  baubles: BaubleData;
  star: StarData;
  fairyLights: FairyLightData;
  ground: GroundData;
}

export interface RenderMetrics {
  cols: number;
  rows: number;
  visibleChars: number;
  fontSize: number;
  starScreenX: number;
  starScreenY: number;
  treeCenterX: number;
  treeCenterY: number;
  giftHitBoxes?: GiftHitBox[];
}
