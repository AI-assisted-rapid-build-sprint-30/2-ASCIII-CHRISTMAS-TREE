# Implementation Plan

This project must be delivered in reviewable milestones. Do not skip ahead.

## Milestone 0 — Repository inspection
- Identify framework, scripts, styling approach, and existing components.
- Read `AGENT.md`, `DESIGN.md`, and `SKILL.md`.
- Confirm the plan and note any repository constraints.

## Milestone 1 — Static tree preview (FIRST AND ONLY INITIAL SCOPE)
Build only:
- Page shell and responsive tree stage.
- Deterministic ASCII tree generator.
- Multi-colour shading / depth treatment.
- Star, trunk, subtle ornaments, and ground shadow.
- Basic title and understated helper text.

Do not implement fireworks, gift pop-up, snowfall, twinkles, spiral reveal, or any other animation yet. Do not autoplay effects.

### Milestone 1 acceptance criteria
- Tree looks dimensional and recognisably festive.
- Uses a rich multi-shade palette and varied characters.
- Target 10k–20k characters if practical; no DOM node per character.
- No horizontal page overflow at common viewport widths.
- No console errors.
- User can preview the static tree before any effects are added.

**STOP HERE. Run the app and show the user the static tree. Ask for approval and feedback.**

## Milestone 2 — Animation foundation (only after approval)
- Add a small animation controller/state machine.
- Ensure only one effect can run at once.
- Add stop/reset and replay behaviour.
- Add reduced-motion support.
- Do not add all effects yet; establish the reusable timing and cleanup patterns.

## Milestone 3 — Spiral reveal
- Add a user-triggered spiral/staggered character reveal.
- Ensure it can be replayed.
- Keep the final tree identical to the static preview.
- Tune timing for smoothness and a satisfying build-up.

Stop and show the user for review.

## Milestone 4 — Snowfall
- Add layered snow with varied speed, size, and depth.
- Keep particle count bounded.
- Stop cleanly and avoid covering the tree.

Stop and show the user for review.

## Milestone 5 — Fireworks
- Add a small number of polished bursts around the tree.
- Use smooth particle trajectories and fades.
- Keep the tree visible and avoid aggressive flashing.

Stop and show the user for review.

## Milestone 6 — Gift pop-up
- Add a gift near the base.
- Animate the box and lid in stages.
- Reveal a configurable short message.
- Add replay/reset.

Stop and show the user for review.

## Milestone 7 — Twinkle lights
- Add restrained, staggered light pulses.
- Avoid flashing or changing the entire tree at once.

Stop and show the user for review.

## Milestone 8 — Shooting star / finale
- Add a shooting star with a subtle trail and a small sparkle finish.
- Optionally add a user-triggered curated sequence after individual effects are stable.

Stop and show the user for review.

## Milestone 9 — Polish and validation
- Responsive QA at desktop, tablet, and mobile sizes.
- Keyboard and focus checks.
- Reduced-motion check.
- Performance profiling for large character counts and effects.
- Production build and console check.
- Add concise README with setup and run commands.

## Rules for every milestone
- Change only what is needed for that milestone.
- Run the project and verify the actual result.
- Do not claim success without running the relevant checks.
- Report files changed, commands run, results, and remaining issues.
- Wait for user feedback before moving to the next milestone.
