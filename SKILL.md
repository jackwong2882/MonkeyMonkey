---
name: punch-kun-threejs-game
description: Development skill and technical art specification for the HTML5 / Three.js web game "Hang In There, Punch! (衝呀！パンチくん)". Load when implementing gameplay, 3D visuals, Verlet plushie physics, responsive mobile-first UI, audio/video cutscenes, or GitHub Pages deployment.
---

# 衝呀！パンチくん (Hang In There, Punch!) — Game Development SKILL

This `SKILL.md` follows the open Agent Skills specification (`agentskills.io`) and synthesizes community best practices from `threejs-game-skills` and `awesome-gamedev-agent-skills` for building polished, mobile-first HTML5 / Three.js browser games.

## 1. Core Architecture & Rendering Rules
- **Stack**: TypeScript + Vite (`base: './'`) + Three.js.
- **Renderer Fallback**: Prefer `WebGPURenderer` (from `three/webgpu`) when `navigator.gpu` is available and initializes cleanly; automatically fall back to `WebGLRenderer` (WebGL 2) without blocking startup.
- **Art Direction Lock**: All 3D materials, lighting, outlines/toon shading, and HUD components must strictly adhere to the user-selected style direction (Style A, B, or C) established in Stage 0.
- **Playable Loop First**: Build and verify the core movement + Verlet plushie drag + bully monkey collision loop before expanding into multi-stage progression, cutscenes, and audio polish.

## 2. Physics & Performance Budgets
- **Lightweight Verlet Plushie Chain**: Simulate the oversized IKEA orangutan plushie using a 4–6 node Verlet spring-chain with distance constraints, ground contact clamping, and centrifugal whip impulse on sharp turns—never import heavy physics engines (Ammo/Cannon/Rapier).
- **Frame-Time Stability**: Clamp simulation delta time (`const dt = Math.min(rawDt, 0.05)`) to prevent tunneling on tab switches or mobile frame drops.
- **Pixel Ratio & Object Pooling**: Cap renderer pixel ratio at `Math.min(window.devicePixelRatio, 2)` (and `1.25` in Power-Saving mode). Pool particles (leaves, dust, impact puffs) and stage obstacles to avoid GC pauses.
- **Live Telemetry**: Expose real-time FPS and frame time (`ms`) updated every `0.5s` inside the top-right Settings modal, alongside Quality (`高畫質` / `省電`) and BGM/SFX toggles.

## 3. Mobile-First Responsive Controls & Camera
- **Viewport Safety**: Use `100dvw` / `100dvh`, `touch-action: none`, `user-select: none`, and CSS `env(safe-area-inset-*)` so iOS Safari address bars and notches never obscure HUD or touch controls.
- **Dynamic Orientation Adaptation**:
  - **Portrait**: Place virtual joystick and action buttons (`甩公仔 / 攬實`, `大風車`) in the lower half of the screen; pull camera slightly further/higher so Punch-kun and the trailing plushie remain clearly framed above the controls.
  - **Landscape**: Split controls to left/right thumb zones and adjust camera FOV/distance for wide framing.
- **Desktop Parity**: Support `WASD` / Arrow keys for movement and `Space` (tap = whip plushie, hold = hug plushie `#がんばれパンチ`).

## 4. Emotional Pacing & Cutscene Media
- **Three-Act Emotional Arc**:
  1. *Funny*: Comedic inertia of dragging an oversized orangutan plushie that whips, snags on rocks, and smacks bully macaques with cartoon "噗!" effects.
  2. *Hype*: Holding "Hug (攬實)" when cornered recovers and fills the `#がんばれパンチ` courage gauge; at 100%, trigger "Orangutan Typhoon (猩猩大風車)" with anime speed-lines, leaf vortex, and hype rock/cheer audio.
  3. *Touching (Winter Finale)*: Gradual slowdown, color desaturation, sprint disabled—only "Hug Plushie" responds. Holding it through the final steps calms the troop into parting respectfully, leading into the memorial tribute cutscene.
- **iOS-Safe `<video>` Overlays & Audio**:
  - Unlock `AudioContext` and `<video>` playback on the user's first "開始遊戲" tap.
  - Pause the `requestAnimationFrame` loop during full-screen `<video playsinline preload="auto">` cutscenes with Traditional Chinese `<track>` subtitles and a "跳過劇情" button.
  - If Low Power Mode blocks autoplay, automatically show a poster image + manual play button.
  - Keep external media under `public/assets/videos/` and `public/assets/audio/` loaded via relative paths (`./assets/...`), with Web Audio API procedural synthesis as immediate playable fallback.

## 5. Build & Deployment Verification
- Verify `npm run build` succeeds with zero TypeScript errors and relative asset paths (`base: './'`).
- Provide `.github/workflows/deploy.yml` for automated GitHub Pages deployment on push to `main`.
- Maintain `ASSETS_GUIDE.md` documenting cutscene durations, video generation prompts, and SFX/BGM replacement paths.
