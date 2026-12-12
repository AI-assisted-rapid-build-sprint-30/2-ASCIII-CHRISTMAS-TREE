# Copy-Paste Prompt for Your Coding Agent

You are building an interactive ASCII Christmas tree experience. Read `AGENT.md`, `DESIGN.md`, `SKILL.md`, and `IMPLEMENTATION_PLAN.md` in full before making changes.

The experience should feature a large, richly coloured ASCII tree with convincing 3D-like shading. Use lots of varied characters and many shades of green, plus warm highlights, darker inner foliage, a detailed trunk, ornaments, and a star. Aim for roughly 10,000–20,000 characters if it remains performant; do not force 100,000 characters or create one DOM node per character.

**Important: work in stages.** First implement ONLY the static tree preview. I want to inspect the tree itself before any animation work begins. Do not autoplay anything. Do not implement the animation buttons or effects in this first milestone. Run the app, show me the result, and stop for my approval.

After I approve the static tree, proceed one animation at a time, with a review after each:
1. Spiral tree reveal.
2. Snowfall.
3. Fireworks.
4. Gift box pop-up with a message.
5. Twinkling lights.
6. Shooting star / sparkle finale.

Every animation must be smooth, step-by-step, staggered, and replayable. Add stop/reset controls and ensure only one effect runs at a time. Respect reduced-motion preferences and keep the page responsive.

Inspect the existing repository and preserve its stack. If it is empty, use React + TypeScript + Vite. Keep the code modular, avoid unnecessary dependencies, test the actual app, and report honestly what you verified.

Start with Milestone 0 and Milestone 1 from `IMPLEMENTATION_PLAN.md`. Do not proceed beyond the static tree preview until I explicitly approve it.
