import * as THREE from 'three';
import { LevelConfig } from './Levels';
import { addToonOutline, createContactShadow, toonMat } from './Models';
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

export interface HazardPit {
  xMin: number;
  xMax: number;
}

export interface SpringTire {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  cooldown: number;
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
  pits: HazardPit[];
  springs: SpringTire[];
  rocks: RockObstacle[];
  animatedProps: {
    mesh: THREE.Object3D;
    kind: 'tire' | 'lantern' | 'cloud' | 'water';
    phase: number;
    baseY: number;
  }[];
}

function createSculptedTree(
  trunkMat: THREE.Material,
  leafColors: number[],
  idx: number,
  isWinter: boolean
): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 3.6, 7), trunkMat);
  trunk.position.y = 1.8;
  addToonOutline(trunk, 1.07);
  g.add(trunk);

  if (isWinter) {
    for (let tier = 0; tier < 3; tier++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(1.75 - tier * 0.38, 1.9, 7),
        toonMat({ color: leafColors[tier % leafColors.length] })
      );
      cone.position.y = 2.6 + tier * 1.15;
      addToonOutline(cone, 1.06);
      g.add(cone);
    }
  } else {
    const offsets: [number, number, number, number][] = [
      [0, 4.1, 0, 1.65],
      [-1.05, 3.55, 0.25, 1.2],
      [1.05, 3.65, -0.2, 1.25],
    ];
    for (let j = 0; j < offsets.length; j++) {
      const [ox, oy, oz, rad] = offsets[j];
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rad, 1),
        toonMat({ color: leafColors[(idx + j) % leafColors.length] })
      );
      puff.position.set(ox, oy, oz);
      puff.scale.set(1.1, 0.85, 1.0);
      addToonOutline(puff, 1.06);
      g.add(puff);
    }
  }
  return g;
}

/**
 * Builds 5 distinct 3D architectural stage biomes with jumpable platforms, hazard pits,
 * bouncy spring tires, sculpted multi-cluster trees, grass tufts, and 3-tone cel materials.
 */
export function buildStageBiome(worldGroup: THREE.Group, cfg: LevelConfig): StageBuildResult {
  const platforms: StagePlatform[] = [];
  const pits: HazardPit[] = [];
  const springs: SpringTire[] = [];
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

  // 1. Sky Gradient Backdrop + Celestial Disc + Clouds
  const skyPalettes: Record<typeof biomeKey, [string, string, string]> = {
    meadow: ['#38bdf8', '#93c5fd', '#fef9c3'],
    gorge: ['#0284c7', '#7dd3fc', '#fde68a'],
    sunset: ['#4c1d95', '#f97316', '#fde047'],
    autumn: ['#7c2d12', '#fb923c', '#fef08a'],
    winter: ['#0f172a', '#334155', '#94a3b8'],
  };
  const [skyTop, skyMid, skyBot] = skyPalettes[biomeKey];
  const skyPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(trackLen + 60, 46),
    new THREE.MeshBasicMaterial({
      map: getSkyGradientTexture(skyTop, skyMid, skyBot),
      depthWrite: false,
    })
  );
  skyPlane.position.set(cfg.length * 0.5, 13, -25);
  worldGroup.add(skyPlane);

  const celestialColor =
    biomeKey === 'sunset'
      ? 0xff595e
      : biomeKey === 'autumn'
      ? 0xffbe0b
      : isWinter
      ? 0xe2e8f0
      : 0xfff3b0;
  const celestial = new THREE.Mesh(
    new THREE.CircleGeometry(isWinter ? 2.4 : 3.4, 24),
    new THREE.MeshBasicMaterial({ color: celestialColor })
  );
  celestial.position.set(cfg.length * 0.68, isWinter ? 12.5 : 11.4, -23);
  worldGroup.add(celestial);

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

  // 2. Segmented Ground With Real Jumpable Pits (Levels 2, 3, 4)
  const groundMat = toonMat({
    color: 0xffffff,
    map: getGroundTexture(biomeKey, Math.ceil(trackLen / 10)),
  });

  if (biomeKey === 'gorge' || biomeKey === 'sunset' || biomeKey === 'autumn') {
    const pitPositions =
      biomeKey === 'gorge'
        ? [28, 56, 78]
        : biomeKey === 'sunset'
        ? [34, 68, 92]
        : [36, 72];
    for (const px of pitPositions) {
      pits.push({ xMin: px - 2.3, xMax: px + 2.3 });
    }
  }

  let cursorX = -16;
  const pitDepthMat = new THREE.MeshBasicMaterial({ color: biomeKey === 'gorge' ? 0x0284c7 : 0x1e1815 });
  const woodMat = toonMat({ color: 0xffffff, map: getWoodTexture(2) });
  const stoneMat = toonMat({ color: 0xffffff, map: getStoneTexture(biomeKey === 'autumn') });

  for (const pit of pits) {
    const segLen = pit.xMin - cursorX;
    if (segLen > 0) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(segLen, 12, 42), groundMat);
      seg.position.set(cursorX + segLen / 2, -6.0, 9);
      worldGroup.add(seg);
    }
    // Visual hazard gap + glowing warning rim + bouncy tire before pit!
    const pitWidth = pit.xMax - pit.xMin;
    const gapBed = new THREE.Mesh(new THREE.BoxGeometry(pitWidth, 10, 42), pitDepthMat);
    gapBed.position.set((pit.xMin + pit.xMax) / 2, -6.5, 9);
    const rimWarnL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 3.2), toonMat({ color: 0xffbe0b }));
    rimWarnL.position.set(pit.xMin - 0.2, 0.06, 0);
    const rimWarnR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 3.2), toonMat({ color: 0xffbe0b }));
    rimWarnR.position.set(pit.xMax + 0.2, 0.06, 0);
    worldGroup.add(gapBed, rimWarnL, rimWarnR);

    cursorX = pit.xMax;
  }
  const tailLen = cfg.length + 34 - cursorX;
  const tailGround = new THREE.Mesh(new THREE.BoxGeometry(tailLen, 12, 42), groundMat);
  tailGround.position.set(cursorX + tailLen / 2, -6.0, 9);
  worldGroup.add(tailGround);

  // 3. Distant Layered Mountain Silhouettes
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
  const peakMat = toonMat({ color: peakColor });
  for (let x = -10; x < cfg.length + 26; x += 20) {
    const h = 9 + ((x * 7) % 6);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(9, h, 5), peakMat);
    peak.position.set(x, h * 0.42, -16);
    worldGroup.add(peak);
  }

  // 4. Bouncy Spring Tires + Elevated Platforms + Biome Props
  const tireMat = toonMat({ color: 0x222639 });
  const springCoreMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });

  const addSpringTire = (sx: number) => {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.22, 8, 14), tireMat);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(sx, 0.22, 0);
    addToonOutline(tire, 1.09);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.18, 12), springCoreMat);
    core.position.set(sx, 0.16, 0);
    worldGroup.add(tire, core);
    springs.push({ mesh: tire, x: sx, y: 0.22, cooldown: 0 });
  };

  if (biomeKey === 'meadow') {
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
    for (let x = 22; x < cfg.length - 12; x += 28) {
      const pond = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.08, 16), waterMat);
      pond.position.set(x, 0.04, -2.5);
      worldGroup.add(pond);
      animatedProps.push({ mesh: pond, kind: 'water', phase: x, baseY: 0.04 });

      addSpringTire(x - 5.2);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.32, 2.2), woodMat);
      deck.position.set(x, 1.98, 0);
      addToonOutline(deck, 1.04);
      for (const px of [x - 2.9, x + 2.9]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.98, 6), woodMat);
        leg.position.set(px, 0.99, -0.85);
        addToonOutline(leg, 1.08);
        worldGroup.add(leg);
      }
      worldGroup.add(deck);
      platforms.push({ xMin: x - 3.25, xMax: x + 3.25, topY: 2.14 });
    }
  } else if (biomeKey === 'gorge') {
    const waterFallMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78 });
    for (let x = 18; x < cfg.length - 10; x += 22) {
      const cliff = new THREE.Mesh(new THREE.BoxGeometry(6, 7.5, 2.6), stoneMat);
      cliff.position.set(x, 3.7, -5.6);
      addToonOutline(cliff, 1.03);
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7.2), waterFallMat);
      fall.position.set(x, 3.6, -4.2);
      worldGroup.add(cliff, fall);

      addSpringTire(x - 5.6);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.34, 2.4), woodMat);
      bridge.position.set(x, 2.08, 0);
      addToonOutline(bridge, 1.04);
      for (const px of [x - 3.2, x + 3.2]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.08, 6), woodMat);
        leg.position.set(px, 1.04, -0.9);
        addToonOutline(leg, 1.08);
        worldGroup.add(leg);
      }
      worldGroup.add(bridge);
      platforms.push({ xMin: x - 3.6, xMax: x + 3.6, topY: 2.25 });
    }
  } else if (biomeKey === 'sunset') {
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xff595e });
    for (let x = 16; x < cfg.length - 10; x += 19) {
      addSpringTire(x - 4.8);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 2.3), woodMat);
      tower.position.set(x, 2.08, 0);
      addToonOutline(tower, 1.04);
      for (const px of [x - 2.4, x + 2.4]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 2.08, 6), woodMat);
        leg.position.set(px, 1.04, -0.9);
        addToonOutline(leg, 1.08);
        worldGroup.add(leg);
      }
      worldGroup.add(tower);
      platforms.push({ xMin: x - 2.8, xMax: x + 2.8, topY: 2.25 });

      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.16, 6, 12), tireMat);
      tire.position.set(x + 4, 2.5, -3.5);
      addToonOutline(tire, 1.08);
      worldGroup.add(tire);
      animatedProps.push({ mesh: tire, kind: 'tire', phase: x * 0.4, baseY: 2.5 });

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lanternMat);
      lantern.scale.set(0.85, 1.25, 0.85);
      lantern.position.set(x, 3.2, -3.5);
      worldGroup.add(lantern);
      animatedProps.push({ mesh: lantern, kind: 'lantern', phase: x * 0.3, baseY: 3.2 });
    }
  } else if (biomeKey === 'autumn') {
    const toriiMat = toonMat({ color: 0xd62828 });
    for (let x = 18; x < cfg.length - 22; x += 24) {
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 5.2, 8), toriiMat);
      pL.position.set(x - 1.8, 2.6, -3.4);
      const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 5.2, 8), toriiMat);
      pR.position.set(x + 1.8, 2.6, -3.4);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 0.5), toriiMat);
      topBar.position.set(x, 5.1, -3.4);
      addToonOutline(topBar, 1.04);
      worldGroup.add(pL, pR, topBar);

      addSpringTire(x - 5.2);
      const step = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.4, 2.4), stoneMat);
      step.position.set(x, 2.02, 0);
      addToonOutline(step, 1.04);
      for (const px of [x - 3.0, x + 3.0]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.02, 0.55), stoneMat);
        leg.position.set(px, 1.01, -0.9);
        addToonOutline(leg, 1.06);
        worldGroup.add(leg);
      }
      worldGroup.add(step);
      platforms.push({ xMin: x - 3.4, xMax: x + 3.4, topY: 2.22 });
    }

    // Grand Boss Shrine Courtyard marker at x = cfg.length - 12
    const arenaX = cfg.length - 12;
    const bossGateL = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 6.2, 8), toriiMat);
    bossGateL.position.set(arenaX, 3.1, -3.6);
    const bossGateR = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 6.2, 8), toriiMat);
    bossGateR.position.set(arenaX + 7.5, 3.1, -3.6);
    const bossLint = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.55, 0.65), toriiMat);
    bossLint.position.set(arenaX + 3.75, 6.0, -3.6);
    addToonOutline(bossLint, 1.04);
    worldGroup.add(bossGateL, bossGateR, bossLint);
  } else if (biomeKey === 'winter') {
    const iceMat = toonMat({ color: 0xa5f3fc });
    const snowCapMat = toonMat({ color: 0xf1f5f9 });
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

      const drift = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 8), snowCapMat);
      drift.scale.set(1.5, 0.38, 0.9);
      drift.position.set(x + 4, 0.1, -3.5);
      worldGroup.add(drift);
    }
  }

  // 5. Multi-cluster Sculpted Biome Trees + Grass Tufts
  const trunkMat = toonMat({ color: isWinter ? 0x3b4252 : 0x6f4e37 });
  const treeColors: Record<typeof biomeKey, number[]> = {
    meadow: [0x65a30d, 0x84cc16, 0x4d7c0f],
    gorge: [0x4d7c0f, 0x65a30d, 0x3f6212],
    sunset: [0xd97706, 0x65a30d, 0xf59e0b],
    autumn: [0xdc2626, 0xf59e0b, 0xb91c1c],
    winter: [0xe2e8f0, 0xcbd5e1, 0x94a3b8],
  };

  for (let x = -4, idx = 0; x < cfg.length + 18; x += 9, idx++) {
    const tree = createSculptedTree(trunkMat, treeColors[biomeKey], idx, isWinter);
    const tScale = 0.85 + (idx % 3) * 0.18;
    tree.scale.setScalar(tScale);
    tree.rotation.y = (idx % 5) * 0.6;
    tree.position.set(x, 0, -5.2 - (idx % 3) * 1.15);
    worldGroup.add(tree);

    // Low grass / snow tufts along path edge (skip inside pits)
    const inPit = pits.some((p) => x > p.xMin - 0.8 && x < p.xMax + 0.8);
    if (!inPit) {
      const tuft = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.45, 5),
        toonMat({ color: treeColors[biomeKey][0] })
      );
      tuft.position.set(x + 2.2, 0.2, -2.3);
      worldGroup.add(tuft);
    }
  }

  // 6. Rocks (Skip pits! Jumpable Platforms + Smooth Side Vault)
  const rockMat = toonMat({ color: 0xffffff, map: getStoneTexture(biomeKey === 'autumn') });
  for (let i = 0; i < cfg.rockCount; i++) {
    let rx = 13 + (i * (cfg.length - 24)) / Math.max(1, cfg.rockCount);
    if (pits.some((p) => rx > p.xMin - 2.0 && rx < p.xMax + 2.0)) {
      rx += 4.2;
    }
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
      movingAmp: isMoving ? 1.5 : 0,
      movingPhase: i * 1.3,
    });
  }

  // 7. Finish Goal Arch
  const postMat = toonMat({ color: isWinter ? 0xfde68a : 0xffbe0b });
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.6, 8), postMat);
  postL.position.set(cfg.length, 2.3, -2.3);
  const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.6, 8), postMat);
  postR.position.set(cfg.length, 2.3, 2.3);
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 5.1), postMat);
  banner.position.set(cfg.length, 4.3, 0);
  addToonOutline(banner, 1.05);
  worldGroup.add(postL, postR, banner);

  if (isWinter) {
    const flowerColors = [0xffbe0b, 0xff9f1c, 0xff8fa3, 0xffe14d];
    for (let f = 0; f < 10; f++) {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: flowerColors[f % flowerColors.length] })
      );
      fl.position.set(cfg.length + (f - 4.5) * 0.6, 0.22, f % 2 === 0 ? -1.4 : 1.4);
      worldGroup.add(fl);
    }
  }

  return { platforms, pits, springs, rocks, animatedProps };
}
