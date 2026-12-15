---
name: punch-kun-threejs-game
description: Master development skill and technical art specification for "Hang In There, Punch! (衝呀！パンチくん)". Enforces local community skills in .agents/skills/ (threejs-game-director, threejs-gameplay-systems, threejs-aaa-graphics-builder, threejs-game-ui-designer, threejs-qa-release) on every build.
---

# 衝呀！パンチくん (Hang In There, Punch!) — Master Game SKILL

Every edit and build of this project MUST consult and satisfy both this file and the downloaded Three.js community skills in `.agents/skills/`:
- [threejs-game-director](file:///home/antigravity/jackwong2882/MonkeyMonkey/.agents/skills/threejs-game-director/SKILL.md)
- [threejs-gameplay-systems](file:///home/antigravity/jackwong2882/MonkeyMonkey/.agents/skills/threejs-gameplay-systems/SKILL.md) & [game-feel.md](file:///home/antigravity/jackwong2882/MonkeyMonkey/.agents/skills/threejs-gameplay-systems/references/game-feel.md)
- [threejs-aaa-graphics-builder](file:///home/antigravity/jackwong2882/MonkeyMonkey/.agents/skills/threejs-aaa-graphics-builder/SKILL.md) & [authoring-recipes.md](file:///home/antigravity/jackwong2882/MonkeyMonkey/.agents/skills/threejs-aaa-graphics-builder/references/authoring-recipes.md)
- [threejs-game-ui-designer](file:///home/antigravity/jackwong2882/MonkeyMonkey/.agents/skills/threejs-game-ui-designer/SKILL.md) & [ui-patterns.md](file:///home/antigravity/jackwong2882/MonkeyMonkey/.agents/skills/threejs-game-ui-designer/references/ui-patterns.md)
- [threejs-qa-release](file:///home/antigravity/jackwong2882/MonkeyMonkey/.agents/skills/threejs-qa-release/SKILL.md)

## Non-Negotiable Quality Gates (Checked Before Every Build)

### 1. Zero Collision Traps & True Game Feel (`game-feel.md`)
- **Never soft-lock or rubber-band on obstacles**: Rocks and ledges are **jumpable platforms** (land cleanly on top when descending!). Side impacts trigger a clean forward vault/hop with per-obstacle grace (`graceTimer`) and **never** yank the camera backward.
- **Trauma-Based ShakeRig & Scaled Hitstop**: Use `trauma²` deterministic shake and scale `gameplayDelta = dt * timeScale` during hitstop while keeping camera damping, tweens (`easeOutBack`), and HUD live in real time.
- **Double Jump + Responsive Coyote/Buffer**: Support 2-stage jump (double jump in air) + jump input buffer (`120ms`) + coyote time (`100ms`) so mobile taps always feel crisp.
- **Allocation-Free Hot Loop**: Pool all 3D particles AND reuse/cap floating comic popups cleanly without GC spikes.

### 2. Distinct Authored Stage Biomes (`authoring-recipes.md`)
- **No recolored identical boxes**: Each of the 5 stages has unique architecture, terrain platforms/bridges/steps, custom sky shader gradient, parallax layers, prop kits, and enemy behaviors:
  1. **Stage 1 (市川猴山・陽光草坡)**: Tiered grass terraces, zoo moat water pond + lily pads, wooden rope bridge, zoo sign, patrolling young monkeys.
  2. **Stage 2 (亂石峽谷・木橋棧道)**: Elevated wooden bridges over canyon gaps, multi-tier stone ledges, rolling/bouncing rocks, leaping bullies with `!` telegraph.
  3. **Stage 3 (黃昏輪胎樂園・高塔夕陽)**: Glowing sunset sky dome + sun disc, tall climbing towers, swinging hanging tires (jump/duck/whip), red lanterns, ambushing troop.
  4. **Stage 4 (秋楓神社階梯・猴王決戰)**: Crimson/gold maple grove with falling autumn leaves, stone torii gates & stepped temple stairs, stone lanterns, and King Macaque Boss with telegraphed shockwave slams.
  5. **Stage 5 (寒冬雪夜・《猩球崛起》終章)**: Steel-blue moonlit winter night sky, volumetric-style fog, snow-dusted pines, frozen ice pond, warm flickering keeper lanterns, bowed silent troop flanking a snow canyon, and glowing memorial shrine clearing.

### 3. Procedural Textures, Contact Shadows & Renderer Budgets
- Generate crisp procedural `CanvasTexture` surfaces (grass, earth path, carved stone, wood grain, maple bark, knit plushie weave, snow) with `THREE.SRGBColorSpace` and proper repeat/filtering.
- Render soft contact shadow discs under Punch-kun, the plushie, every monkey, rock, and fruit so nothing floats.
- Prefer `WebGPURenderer` with seamless `WebGLRenderer` (WebGL 2) fallback; cap DPR (`<= 2` high, `<= 1.25` power-save), clamp `dt = Math.min(rawDt, 0.05)`, and expose live 0.5s FPS/ms telemetry in Settings.

### 4. Mobile-First Responsive UI & Storyteller (`ui-patterns.md`)
- `100dvw` / `100dvh`, `touch-action: none`, `env(safe-area-inset-*)`.
- One-handed controls (`⬆️ 跳躍` / `🦧 短按前甩・🫂 長按攬實` / `🌪️ 大風車!`) + desktop keyboard parity (`Space`, `W`/`↑`, `E`).
- Hand-crafted SVG Japanese manga storyteller panels + iOS-safe `<video>` ending overlay with WebVTT subtitles and heartfelt memorial fallback.
