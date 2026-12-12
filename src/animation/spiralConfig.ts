/**
 * Tunable configuration for the two-phase 3D Spiral Reveal & Thin Glowing Light Ribbon.
 * Adjust animation speeds, spiral tightness (number of wraps), and ribbon palette here.
 */
export const SPIRAL_CONFIG = {
  /** Phase 1: Bottom-to-top 3D helical reveal duration (ms) */
  REVEAL_DURATION_MS: 4600,
  /** Brief pause after 100% tree reveal before the light ribbon starts (ms) */
  PAUSE_AFTER_REVEAL_MS: 500,
  /** Phase 2: Top-to-bottom light ribbon descent duration (ms) */
  RIBBON_DESCEND_MS: 3800,
  /** Phase 1 helical wraps from bottom base up to top peak */
  REVEAL_WRAPS: 6.0,
  /** Total 3D tree rotation (radians) swept during Phase 1 reveal (1 full turn) */
  REVEAL_REVOLVE_RADIANS: Math.PI * 2,
  /** Phase 2 helical wraps of the glowing light ribbon down the foliage */
  RIBBON_WRAPS: 6.5,
  /** Thicker half-thickness of the glowing ribbon in normalized tree height (0..1) */
  RIBBON_HALF_THICKNESS: 0.025,
  /** Speed of the downward flowing color-cycling wave (cycles per second) */
  COLOR_CYCLE_SPEED: 0.45,
  /** Speed of subtle individual light twinkle along the ribbon */
  TWINKLE_SPEED: 4.8,
  /** Characters woven along the glowing light ribbon */
  RIBBON_TAPE: '✦ christmas o santa ✦ gifts o snow * merry ✦ ',
  /** High-contrast bright incandescent palette (avoids green so lights pop against leaves) */
  RIBBON_PALETTE: [
    [255, 242, 150],  // Bright warm incandescent gold
    [82, 248, 255],   // Bright electric cyan
    [255, 114, 232],  // Bright hot magenta
    [255, 96, 124],   // Bright ruby coral
    [255, 204, 76],   // Bright amber
  ] as readonly (readonly [number, number, number])[],
} as const;
