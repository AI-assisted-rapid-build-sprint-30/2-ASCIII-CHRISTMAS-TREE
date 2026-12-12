# A Little Christmas Magic — 3D ASCII Christmas Tree

An interactive 3D coloured ASCII Christmas tree experience built with React, TypeScript, Vite, and HTML5 Canvas.

## Setup & Run

```powershell
npm install
npm run dev
```

Build for production:

```powershell
npm run build
npm run preview
```

## Features

- **Deterministic 3D Tree (`src/tree/`):** Volumetric pine boughs with directional key/rim lighting and Z-depth shading, woven festive words (`christmas`, `gifts`, `snow`, etc.), crimson & gold specular baubles, warm fairy lights, a 3D beveled golden star, cylindrical bark trunk, and wide golden ground spirals.
- **Interactive 3D Revolution:** Drag horizontally across the tree (or use `ArrowLeft` / `ArrowRight` when focused, `Space` to toggle continuous 3D rotation).
- **Cumulative Festive Layers (`src/animation/`):**
  1. **Spiral & lights:** Bottom-to-top 3D helical tree reveal, brief pause, and top-to-bottom glowing color-cycling light ribbon.
  2. **Snowfall:** 3-layer 3D snow drifting behind, around, and lightly in front of the tree.
  3. **Fireworks:** Continuous staggered 3D bursts in the midnight sky around the tree.
  4. **Gifts (5):** Five clickable 3D gift boxes around the trunk; click any box or chip to tilt open its lid with sparkles and reveal/edit its note.
  5. **Twinkle lights:** Staggered warm fairy-light and ornament pulses.
  6. **Shooting star:** Arcing 3D comet with a restrained sparkle finish.
  7. **Santa & scroll:** Canvas-to-ASCII Santa sleigh & 3 leaping reindeer flying across the upper sky, landing at the bottom-left edge, and unrolling a bark/parchment holiday scroll.
- **Play finale & Accessibility:** Curated step-by-step finale sequence (`Play finale`), `Replay`, `Stop / Reset`, `prefers-reduced-motion` support (with manual toggle), tab-visibility pause, and `Responsive` / `Desktop` / `Mobile` preview widths.
