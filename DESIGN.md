# Design Brief — A Living ASCII Christmas Tree

## Product concept
A small, delightful, shareable Christmas experience built around a large, richly coloured ASCII tree. The tree is the hero. Interactions should feel like little moments of magic.

## Visual direction
- **Mood:** cosy, magical, playful, polished.
- **Background:** near-black / deep midnight green, with enough contrast for the tree to glow.
- **Typography:** monospace for the tree; clean, understated sans-serif for controls and supporting text.
- **Layout:** tree centred in a generous stage, controls arranged below or around it without competing for attention.
- **UI:** minimal, breathable, no clutter, no oversized dashboard cards.
- **Colour:** use a broad palette of greens, blue-greens, mint, emerald, lime, warm gold, amber, red accents, and subtle cool shadows.
- **Depth:** simulate 3D volume with highlight-to-shadow gradients, varied character density, edge lighting, inner branches, and a soft ambient glow.

## The tree itself
Create a large, detailed ASCII/Unicode-art evergreen tree:
- Use a dense mix of characters such as `* + . : ; ' ^ / \ | # % @ &`, selected deliberately for texture.
- Use layered branch silhouettes with irregular edges, not a perfect flat triangle.
- Include darker inner foliage, mid-tone branches, bright tips, and occasional warm glints.
- Use several shades of green, not a single green.
- Use subtle shadowing on one side and highlights on the opposite side to create a rounded, dimensional appearance.
- Add a trunk with bark-like brown characters and a restrained base/shadow.
- Decorate sparingly with tiny coloured ornaments or lights embedded in the foliage.
- Add a star at the top, with a warm central highlight and restrained glow.
- The tree must remain recognisable at a glance and not become visual noise.

### Character-count and rendering target
Aim for approximately 10,000–20,000 characters in the complete tree representation if it improves detail and remains smooth. Treat 100,000 characters as an upper experimental ceiling, not a requirement. Prioritise visual quality and performance over raw character count.

Use a deterministic generator with configurable:
- Height / row count.
- Width / character density.
- Seed.
- Foliage density and irregularity.
- Highlight and shadow direction.
- Ornament frequency.

Keep the aspect ratio of monospace characters in mind. Test the tree in the actual browser font and avoid horizontal overflow.

## Initial screen
The first screen should show:
1. A small title, e.g. `A LITTLE CHRISTMAS MAGIC`.
2. The tree, centred and fully visible.
3. A subtle instruction such as `Take a moment. Then make it sparkle.`
4. No animation automatically playing after the tree has appeared.
5. Animation controls clearly available but visually secondary. If the staged review workflow is being followed, keep them disabled or hidden until the static tree is approved.

The initial tree reveal can be a simple static render for the first review milestone. The spiral reveal is a later, separately approved animation.

## Animation principles
- One effect at a time.
- Each effect has a clear start, progression, and finish.
- Use easing and staggered sequencing; avoid abrupt jumps.
- Prefer smooth, readable motion over maximum speed.
- Effects should not destroy or obscure the tree for long.
- Provide replay and stop/reset controls where appropriate.
- Avoid running multiple expensive effects simultaneously.
- Do not autoplay every effect in a loop.

## Suggested effects (implement only after static tree approval)
1. **Spiral reveal:** tree characters appear from the top or centre in a controlled spiral/staggered sequence. This is an intentional opening animation, triggered by the user.
2. **Snowfall:** layered snow particles drift at varied speeds and sizes in front of and behind the tree.
3. **Fireworks:** a few elegant bursts around the tree, with particles fading smoothly; keep the tree readable.
4. **Gift reveal:** a gift box appears near the base, opens with a smooth lid motion, and reveals a short configurable message.
5. **Twinkle lights:** selected ornaments pulse softly with staggered timing.
6. **Shooting star / sparkle finale:** a star travels across the scene, followed by a restrained sparkle burst.

Optional final mode: a short, curated sequence that plays selected effects in order. It must be explicitly started by the user.

## Interaction design
- Buttons should have concise names and clear active feedback.
- Include `Replay` for the selected effect and `Stop effects` / `Reset`.
- Keep the main tree visible during effects.
- Gift message should be editable or configurable in one obvious place.
- Add a share action only if it can produce a reliable share URL or native share; otherwise provide a copy-link fallback.

## Accessibility and responsiveness
- Support keyboard navigation.
- Provide visible focus rings.
- Respect reduced-motion preferences with simplified or instant effects.
- Do not rely on colour alone to communicate button state.
- On small screens, scale the tree carefully or allow a contained horizontal scroll within the tree stage; never make the whole page overflow.
