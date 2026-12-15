import * as THREE from 'three';
import { LevelConfig } from './Levels';
import { addToonOutline, createContactShadow } from './Models';
import {
  getGroundTexture,
  getSkyGradientTexture,
  getStoneTexture,
  getWoodTexture,
} from './ProceduralTextures';

export interface StagePlatform {
  xMin: number;
  xMax: number;
  topY: number;
}

export interface RockObstacle {
  mesh: THREE.Mesh;
  x: number;
  topY: number;
  radius: number;
  graceTimer: number;
  movingAmp?: number;
  movingPhase?: number;
  baseX: number;
}

export interface StageBuildResult {
  platforms: StagePlatform[];
  rocks: RockObstacle[];
  animatedProps: { mesh: THREE.Object3D; kind: 'tire' | 'lantern' | 'cloud' | 'water'; phase: number; baseY: number }[];
  groundMat: THREE.MeshToonMaterial;
}

/**
 * Builds 5 genuinely distinct 3D architectural stage biomes so every level looks & plays uniquely:
 * 1. Morning Meadow Zoo (pond, lily pads, rope bridge, sunlit greenery, zoo signage)
 * 2. Boulder Gorge & Bridges (elevated wooden platforms, canyon cliffs, waterfall, rolling rocks)
 * 3. Sunset Tire Jungle (glowing sunset disc, tall towers, swinging tires, red lanterns)
 * 4. Crimson Autumn Shrine (maple trees, stone torii gates, temple steps, boss arena courtyard)
 * 5. Snowy Night "War for the Apes" Finale (moonlit winter canyon, frozen pond, snow pines, memorial lanterns)
 */
export function buildStageBiome(worldGroup: THREE.Group, cfg: LevelConfig): StageBuildResult {
  const platforms: StagePlatform[] = [];
  const rocks: RockObstacle[] = [];
  const animatedProps: StageBuildResult['animatedProps'] = [];

  const biomeKey: 'meadow' | 'gorge' | 'sunset' | 'autumn' | 'winter' =
    cfg.id === 1
      ? 'meadow'
      : cfg.id === 2
      ? 'gorge'
      : cfg.id === 3
      ? 'sunset'
      : cfg.id === 4
      ? 'autumn'
      : 'winter';

  const isWinter = biomeKey === 'winter';
  const trackLen = cfg.length + 46;

  // 1. Sky Gradient Backdrop + Sun/Moon Disc + Clouds
  const skyPalettes: Record<typeof biomeKey, [string, string, string]> = {
    meadow: ['#38bdf8', '#93c5fd', '#fef9c3'],
    gorge: ['#0284c7', '#7dd3fc', '#fde68a'],
    sunset: ['#4c1d95', '#f97316', '#fde047'],
    autumn: ['#7c2d12', '#fb923c', '#fef08a'],
    winter: ['#0f172a', '#334155', '#94a3b8'],
  };
  const [skyTop, skyMid, skyBot] = skyPalettes[biomeKey];
  const skyPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(trackLen + 60, 44),
    new THREE.MeshBasicMaterial({
      map: getSkyGradientTexture(skyTop, skyMid, skyBot),
      depthWrite: false,
    })
  );
  skyPlane.position.set(cfg.length * 0.5, 13, -24);
  worldGroup.add(skyPlane);

  // Sun or Moon Disc
  const celestialColor =
    biomeKey === 'sunset'
      ? 0xff595e
      : biomeKey === 'autumn'
      ? 0xffbe0b
      : isWinter
      ? 0xe2e8f0
      : 0xfff3b0;
  const celestial = new THREE.Mesh(
    new THREE.CircleGeometry(isWinter ? 2.4 : 3.2, 24),
    new THREE.MeshBasicMaterial({ color: celestialColor })
  );
  celestial.position.set(cfg.length * 0.68, isWinter ? 12.5 : 11.2, -22.5);
  worldGroup.add(celestial);

  // Floating stylized clouds
  const cloudMat = new THREE.MeshBasicMaterial({
    color: biomeKey === 'sunset' ? 0xfdba74 : isWinter ? 0x64748b : 0xffffff,
    transparent: true,
    opacity: isWinter ? 0.45 : 0.85,
  });
  for (let x = -4; x < cfg.length + 22; x += 18) {
    const cloud = new THREE.Group();
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), cloudMat);
    const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), cloudMat);
    c2.position.set(1.2, -0.2, 0);
    const c3 = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), cloudMat);
    c3.position.set(-1.1, -0.25, 0);
    cloud.add(c1, c2, c3);
    const cy = 9.5 + (x % 3) * 1.4;
    cloud.position.set(x, cy, -17);
    worldGroup.add(cloud);
    animatedProps.push({ mesh: cloud, kind: 'cloud', phase: x * 0.2, baseY: cy });
  }

  // 2. Textured Ground Track (deep in Z so portrait phones never show sky underneath)
  const groundMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: getGroundTexture(biomeKey, Math.ceil(trackLen / 10)),
  });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(trackLen, 12, 42), groundMat);
  ground.position.set(trackLen / 2 - 16, -6.0, 9);
  worldGroup.add(ground);

  // 3. Distant Parallax Silhouette Peaks / Cliffs
  const peakColor =
    biomeKey === 'meadow'
      ? 0x6b9e78
      : biomeKey === 'gorge'
      ? 0x8c6d53
      : biomeKey === 'sunset'
      ? 0x6d3b5e
      : biomeKey === 'autumn'
      ? 0x9a4c3b
      : 0x334155;
  const peakMat = new THREE.MeshToonMaterial({ color: peakColor });
  for (let x = -10; x < cfg.length + 26; x += 20) {
    const h = 9 + ((x * 7) % 6);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(8.5, h, biomeKey === 'gorge' ? 4 : 6), peakMat);
    peak.position.set(x, h * 0.42, -16);
    worldGroup.add(peak);
  }

  const woodMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: getWoodTexture(2) });
  const stoneMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: getStoneTexture(biomeKey === 'autumn') });

  // 4. Biome-Specific Midground Props & Jumpable Platforms!
  if (biomeKey === 'meadow') {
    // Zoo Pond / Moat strips + Wooden Bridges + Zoo Signposts
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
    for (let x = 22; x < cfg.length - 12; x += 28) {
      const pond = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.08, 16), waterMat);
      pond.position.set(x, 0.04, -2.5);
      worldGroup.add(pond);
      animatedProps.push({ mesh: pond, kind: 'water', phase: x, baseY: 0.04 });

      // Elevated wooden plank deck with support posts (clear headroom underneath!)
      const deck = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.32, 2.2), woodMat);
      deck.position.set(x, 1.95, 0);
      addToonOutline(deck, 1.04);
      for (const px of [x - 2.9, x + 2.9]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.95, 6), woodMat);
        leg.position.set(px, 0.975, -0.85);
        addToonOutline(leg, 1.08);
        worldGroup.add(leg);
      }
      worldGroup.add(deck);
      platforms.push({ xMin: x - 3.25, xMax: x + 3.25, topY: 2.11 });
    }
  } else if (biomeKey === 'gorge') {
    // Canyon Cliffs + Multi-tier Wooden Bridges + Waterfalls
    const waterFallMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78 });
    for (let x = 16; x < cfg.length - 10; x += 20) {
      // Cliff wall in back + waterfall
      const cliff = new THREE.Mesh(new THREE.BoxGeometry(6, 7.5, 2.6), stoneMat);
      cliff.position.set(x, 3.7, -5.6);
      addToonOutline(cliff, 1.03);
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7.2), waterFallMat);
      fall.position.set(x, 3.6, -4.2);
      worldGroup.add(cliff, fall);

      // Stepped elevated gorge bridge with support legs
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.34, 2.4), woodMat);
      bridge.position.set(x, 2.05, 0);
      addToonOutline(bridge, 1.04);
      for (const px of [x - 3.2, x + 3.2]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.05, 6), woodMat);
        leg.position.set(px, 1.025, -0.9);
        addToonOutline(leg, 1.08);
        worldGroup.add(leg);
      }
      worldGroup.add(bridge);
      platforms.push({ xMin: x - 3.6, xMax: x + 3.6, topY: 2.22 });
    }
  } else if (biomeKey === 'sunset') {
    // Tall Zoo Climbing Towers, Swinging Tires, Paper Lanterns, Elevated Decks
    const tireMat = new THREE.MeshToonMaterial({ color: 0x1e293b });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xff595e });
    for (let x = 15; x < cfg.length - 10; x += 18) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 2.3), woodMat);
      tower.position.set(x, 2.05, 0);
      addToonOutline(tower, 1.04);
      for (const px of [x - 2.4, x + 2.4]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 2.05, 6), woodMat);
        leg.position.set(px, 1.025, -0.9);
        addToonOutline(leg, 1.08);
        worldGroup.add(leg);
      }
      worldGroup.add(tower);
      platforms.push({ xMin: x - 2.8, xMax: x + 2.8, topY: 2.22 });

      // Background hanging tire swing
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.16, 6, 12), tireMat);
      tire.position.set(x + 4, 2.5, -3.5);
      addToonOutline(tire, 1.08);
      worldGroup.add(tire);
      animatedProps.push({ mesh: tire, kind: 'tire', phase: x * 0.4, baseY: 2.5 });

      // Glowing red lantern
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lanternMat);
      lantern.scale.set(0.85, 1.25, 0.85);
      lantern.position.set(x, 3.2, -3.5);
      worldGroup.add(lantern);
      animatedProps.push({ mesh: lantern, kind: 'lantern', phase: x * 0.3, baseY: 3.2 });
    }
  } else if (biomeKey === 'autumn') {
    // Stone Torii Gates + Temple Steps + Crimson & Gold Maple Trees
    const toriiMat = new THREE.MeshToonMaterial({ color: 0xd62828 });
    for (let x = 16; x < cfg.length - 18; x += 24) {
      // Torii Gate framing the background
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 5.2, 8), toriiMat);
      pL.position.set(x - 1.8, 2.6, -3.4);
      const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 5.2, 8), toriiMat);
      pR.position.set(x + 1.8, 2.6, -3.4);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 0.5), toriiMat);
      topBar.position.set(x, 5.1, -3.4);
      addToonOutline(topBar, 1.04);
      worldGroup.add(pL, pR, topBar);

      // Stone temple bridge platform with clean headroom below
      const step = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 2.4), stoneMat);
      step.position.set(x, 1.98, 0);
      addToonOutline(step, 1.04);
      for (const px of [x - 3.0, x + 3.0]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.98, 0.55), stoneMat);
        leg.position.set(px, 0.99, -0.9);
        addToonOutline(leg, 1.06);
        worldGroup.add(leg);
      }
      worldGroup.add(step);
      platforms.push({ xMin: x - 3.4, xMax: x + 3.4, topY: 2.19 });
    }
  } else if (biomeKey === 'winter') {
    // War for the Planet of the Apes: Frozen Ice Pond, Snow-Dusted Pines, Keeper Memorial Lanterns
    const iceMat = new THREE.MeshToonMaterial({ color: 0xa5f3fc });
    const snowCapMat = new THREE.MeshToonMaterial({ color: 0xf1f5f9 });
    const warmLanternMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    const frozenPond = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.06, 18), iceMat);
    frozenPond.position.set(cfg.length * 0.45, 0.03, -2.8);
    worldGroup.add(frozenPond);

    for (let x = 8; x < cfg.length + 4; x += 12) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.0, 6), woodMat);
      post.position.set(x, 1.0, -2.7);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), warmLanternMat);
      flame.position.set(x, 2.15, -2.7);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 6), snowCapMat);
      cap.position.set(x, 2.42, -2.7);
      worldGroup.add(post, flame, cap);
      animatedProps.push({ mesh: flame, kind: 'lantern', phase: x * 0.5, baseY: 2.15 });
    }
  }

  // 5. Biome Trees along background
  const trunkMat = new THREE.MeshToonMaterial({ color: isWinter ? 0x3b4252 : 0x6f4e37 });
  const treeColors: Record<typeof biomeKey, number[]> = {
    meadow: [0x65a30d, 0x84cc16],
    gorge: [0x4d7c0f, 0x65a30d],
    sunset: [0xd97706, 0x65a30d],
    autumn: [0xdc2626, 0xf59e0b],
    winter: [0xe2e8f0, 0xcbd5e1],
  };

  for (let x = -4; x < cfg.length + 18; x += 10) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 3.4, 7), trunkMat);
    trunk.position.set(x, 1.7, -5.2);
    addToonOutline(trunk, 1.06);
    const leafCol = treeColors[biomeKey][(Math.abs(x) / 10) % 2 | 0];
    const crownGeo = isWinter ? new THREE.ConeGeometry(1.7, 3.6, 7) : new THREE.IcosahedronGeometry(2.1, 0);
    const crown = new THREE.Mesh(crownGeo, new THREE.MeshToonMaterial({ color: leafCol }));
    crown.position.set(x, isWinter ? 3.8 : 4.0, -5.2);
    addToonOutline(crown, 1.05);
    worldGroup.add(trunk, crown);
  }

  // 6. Rocks (Now Jumpable Platforms + Smooth Side Vault, some roll gently in Gorge!)
  const rockMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: getStoneTexture(biomeKey === 'autumn') });
  for (let i = 0; i < cfg.rockCount; i++) {
    const rx = 14 + (i * (cfg.length - 22)) / Math.max(1, cfg.rockCount);
    const r = 0.8 + (i % 2) * 0.22;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    rock.position.set(rx, r * 0.55, 0);
    addToonOutline(rock, 1.07);
    const shadow = createContactShadow(r * 1.15);
    shadow.position.set(rx, 0.02, 0);
    worldGroup.add(rock, shadow);

    const isMoving = biomeKey === 'gorge' && i % 2 === 1;
    rocks.push({
      mesh: rock,
      x: rx,
      baseX: rx,
      topY: r * 1.15,
      radius: r,
      graceTimer: 0,
      movingAmp: isMoving ? 1.8 : 0,
      movingPhase: i * 1.3,
    });
  }

  // 7. Finish Goal Arch
  const postMat = new THREE.MeshToonMaterial({ color: isWinter ? 0xfde68a : 0xffbe0b });
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.6, 8), postMat);
  postL.position.set(cfg.length, 2.3, -2.3);
  const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.6, 8), postMat);
  postR.position.set(cfg.length, 2.3, 2.3);
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 5.1), postMat);
  banner.position.set(cfg.length, 4.3, 0);
  addToonOutline(banner, 1.05);
  worldGroup.add(postL, postR, banner);

  // If Winter Finale, add warm flowers/fruit shrine right at the finish clearing!
  if (isWinter) {
    const flowerColors = [0xffbe0b, 0xff9f1c, 0xff8fa3, 0xffe14d];
    for (let f = 0; f < 8; f++) {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshBasicMaterial({ color: flowerColors[f % flowerColors.length] })
      );
      fl.position.set(cfg.length + (f - 3.5) * 0.65, 0.2, (f % 2 === 0 ? -1.4 : 1.4));
      worldGroup.add(fl);
    }
  }

  return { platforms, rocks, animatedProps, groundMat };
}
