# Agent Instructions — ASCII Christmas Tree Experience

## Mission
Build a polished, interactive Christmas tree made entirely from coloured ASCII/Unicode text. It should feel like a small festive experience, not a static text-art demo.

## Before coding
1. Inspect the existing repository, package manager, framework, scripts, and conventions.
2. Preserve the current stack and architecture. Do not replace working project setup.
3. If the repository is empty, use React + TypeScript + Vite unless the user has specified another stack.
4. Briefly state the implementation plan, then build in small, verifiable stages.
5. Read `DESIGN.md`, `SKILL.md`, and `IMPLEMENTATION_PLAN.md` before implementation.

## Critical workflow: preview first
The first working milestone must show **only the finished static tree preview**:
- Render the tree with rich colour and shading.
- Provide a simple way to inspect the tree at desktop and mobile widths.
- Do not start fireworks, gifts, snowfall, or other effects automatically.
- Do not build the full animation experience before the tree itself has been reviewed.
- Once the static tree is complete, stop and present it for review. Ask for approval before moving to animation work.

After approval, implement animations one at a time. After each animation, run the app, verify it, and report what changed before proceeding to the next. Do not silently implement all effects in one pass.

## Quality bar
- The tree must be visually rich, layered, dimensional, and readable as a tree.
- Use many coloured characters and deliberate colour variation to simulate depth, light, shadow, and texture.
- Aim for roughly 10,000–20,000 visible characters across the complete tree when performance permits. Do not blindly force 100,000 characters into the DOM. Prefer a precomputed text buffer, canvas, or carefully chunked rendering if needed.
- Never create one DOM element per character. Use a small number of text layers/spans or a canvas renderer.
- Keep animation timing deterministic and smooth. Avoid arbitrary intervals that cause jitter.
- Avoid unnecessary dependencies. Explain any dependency added.
- Do not use emoji as a substitute for the ASCII tree itself. Small UI icons are acceptable.
- Keep the experience responsive, accessible, and fast.

## Engineering requirements
- Separate tree generation, colour/shading logic, animation controllers, and UI components.
- Keep tree generation deterministic for a given seed so the tree does not change unexpectedly between renders.
- Use requestAnimationFrame for frame-based effects where appropriate; clean up animation frames, timers, and event listeners.
- Respect `prefers-reduced-motion`.
- Pause or reduce expensive effects when the tab is hidden.
- Avoid layout thrashing and repeated full-tree regeneration during animations.
- Ensure buttons have clear labels, keyboard focus states, and pressed/active states.
- Avoid flashing effects and excessive screen shake.
- Add graceful fallbacks for narrow screens and unsupported glyphs.
- Check for console errors and test the production build.

## Completion report
At each milestone, report:
- What was implemented.
- How to run it.
- What to review.
- Known limitations or performance trade-offs.
Do not claim a test passed unless you actually ran it.
