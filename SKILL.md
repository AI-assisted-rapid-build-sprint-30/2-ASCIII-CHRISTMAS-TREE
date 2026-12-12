# Skill — Building High-Quality ASCII Art and Text-Based Animations

Use this skill whenever generating, rendering, styling, or animating the Christmas tree.

## 1. Build the art before the effects
The tree is the main product. Do not use animation to hide weak artwork.
- Generate a stable tree layout first.
- Inspect its silhouette, density, symmetry, texture, and readability.
- Tune the static output before writing animation code.
- Keep a fixed seed during normal rendering so the tree does not flicker or regenerate randomly.

## 2. Create dimensional shading
Use a palette with multiple levels:
- Deep shadow greens for inner foliage and the shaded side.
- Mid greens for the main body.
- Bright greens and mint for outer edges and lit tips.
- Small gold/yellow accents for lights and star highlights.
- Brown shades for the trunk.
- Optional cool blue-green shadows for depth.

Choose character density and brightness based on position:
- Outer edges: brighter, more open, crisp characters.
- Mid foliage: mixed medium-density texture.
- Inner foliage: darker and denser.
- Lower branches: deeper shadows and slightly heavier texture.
- Lit side: more highlights; opposite side: more shadow.

Avoid random colour noise. Use coherent regions and controlled variation.

## 3. Character selection
Choose characters for visual purpose:
- Fine texture: `. , ' : ;`
- Needles and branch tips: `* + ^ / \`
- Dense foliage: `# % &`
- Deep dark clusters: `@`
- Highlights: `✦ ✧ *` only if the chosen font supports them.
- Trunk: `| / \ #`

Test glyph support. If special Unicode symbols render inconsistently, fall back to ASCII characters.

## 4. Performance strategy
- Never create thousands of independent React elements for individual characters.
- Prefer a single preformatted text layer with spans grouped by colour runs, or a canvas-based renderer.
- Precompute static geometry and colour assignments.
- Animate only the properties that need to change.
- Avoid rebuilding the entire tree on every animation frame.
- Use `requestAnimationFrame` for smooth motion and clean up on unmount.
- Use CSS transforms and opacity for simple effects.
- Limit particle counts and remove completed particles.

## 5. Animation sequencing
Every animation should be a sequence of understandable steps:
1. Prepare / pause.
2. Start with a clear visual cue.
3. Animate in staggered groups or particles.
4. Ease into the final state.
5. Hold briefly.
6. Fade or settle naturally.
7. Return control to the user.

Avoid abrupt appearance, random frame delays, and overlapping effects. Each effect should be replayable and cancellable.

## 6. Review checklist
Before calling the tree complete, check:
- Does it look like a Christmas tree instantly?
- Does it have a convincing 3D silhouette?
- Are the colours varied but coherent?
- Is the trunk visible and proportionate?
- Is the star readable?
- Is the texture detailed without becoming noise?
- Does it fit on a normal laptop screen?
- Does it remain legible on mobile?
- Does the browser stay responsive?
- Does reduced-motion mode work?
