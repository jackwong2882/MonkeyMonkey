import * as THREE from 'three';
import { PlushieChain } from './PlushieChain';
import { InputManager } from './InputManager';
import { AudioManager } from './AudioManager';
import { LEVELS, LevelConfig } from './Levels';
import {
  addToonOutline,
  createBananaMesh,
  createBullyMesh,
  createOrangeMesh,
  createPlushieMesh,
  createPunchRig,
  PunchRig,
} from './Models';

interface RendererLike {
  domElement: HTMLCanvasElement;
  setPixelRatio(value: number): void;
  setSize(width: number, height: number, updateStyle?: boolean): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
}

interface RockObstacle {
  mesh: THREE.Mesh;
  x: number;
  radius: number;
}

interface BullyMonkey {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  stunTimer: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  partedOffset: number;
  phaseOffset: number;
}

interface CollectibleFruit {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  collected: boolean;
  isOrange: boolean;
  phase: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

export interface TelemetryCallback {
  (fps: number, frameTimeMs: number): void;
}

export interface LevelClearStats {
  levelIndex: number;
  knocks: number;
  fruits: number;
  totalFruits: number;
  maxCombo: number;
  stars: number;
}

export interface LevelEventCallbacks {
  onLevelClear: (stats: LevelClearStats) => void;
  onWinterComplete: () => void;
}

/**
 * 2.5D Side-Scrolling 3D Game Engine for 《衝呀！パンチくん》.
 * - Levels 1-4: Warm Japanese cel-shaded manga look with collectibles, combos, and Monkey Mountain props.
 * - Level 5: Shifts into "War for the Planet of the Apes" snowy cinematic atmosphere.
 * - Genuine forward-arc plushie whip + cute macaque effort grunt SFX + hitstop + star/dust/heart pools.
 */
export class PunchGame {
  private canvas: HTMLCanvasElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer!: RendererLike;
  public backendLabel = 'WebGL 2';

  private input: InputManager;
  private audio: AudioManager;
  private callbacks: LevelEventCallbacks;

  // Player (2.5D X = progress, Y = jump height)
  private punchRig!: PunchRig;
  private punchPos = new THREE.Vector3(0, 0, 0);
  private punchVelY = 0;
  private isGrounded = true;

  private plushieGroup!: THREE.Group;
  private plushieChain: PlushieChain;
  private leashLine!: THREE.Line;
  private whipArcMesh!: THREE.Mesh;

  // World & Level Objects
  private worldGroup = new THREE.Group();
  private rocks: RockObstacle[] = [];
  private bullies: BullyMonkey[] = [];
  private fruits: CollectibleFruit[] = [];
  private leafPool: ParticleItem[] = [];
  private snowPool: ParticleItem[] = [];
  private starPool: ParticleItem[] = [];
  private dustPool: ParticleItem[] = [];
  private heartPool: ParticleItem[] = [];
  private groundMat!: THREE.MeshToonMaterial;

  // Lighting
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;

  // Level & Gameplay State
  private currentLevelIdx = 0;
  private levelCfg: LevelConfig = LEVELS[0];
  private running = false;
  private idleDiorama = true;
  private paused = false;
  private qualityHigh = true;

  private courage = 0; // 0..100
  private knockCount = 0;
  private stageKnocks = 0;
  private stageFruits = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private maxCombo = 0;
  private typhoonTimer = 0;
  private typhoonAngle = 0;
  private whipCooldown = 0;
  private hugTickTimer = 0;
  private screenShake = 0;
  private hitstopTimer = 0;
  private stumbleTimer = 0;
  private levelCleared = false;
  private plushieSquash = 1;

  // Telemetry
  private lastTime = 0;
  private fpsAccumTime = 0;
  private fpsFrames = 0;
  private onTelemetry: TelemetryCallback;

  // HUD Refs
  private courageFill = document.getElementById('courage-bar-fill')!;
  private couragePct = document.getElementById('courage-pct')!;
  private scoreBadge = document.getElementById('score-badge')!;
  private comboBadge = document.getElementById('combo-badge')!;
  private actBadge = document.getElementById('act-badge')!;
  private progressFill = document.getElementById('level-progress-fill')!;
  private progressText = document.getElementById('level-progress-text')!;
  private typhoonBtn = document.getElementById('btn-typhoon')!;
  private jumpBtn = document.getElementById('btn-jump')!;
  private mainBtnTop = document.getElementById('main-btn-top')!;
  private mainBtnBottom = document.getElementById('main-btn-bottom')!;
  private speedLines = document.getElementById('speed-lines')!;
  private winterBanner = document.getElementById('winter-banner')!;
  private winterFill = document.getElementById('winter-progress-fill')!;
  private popupsLayer = document.getElementById('comic-popups')!;
  private letterboxTop = document.getElementById('letterbox-top')!;
  private letterboxBottom = document.getElementById('letterbox-bottom')!;

  constructor(
    canvas: HTMLCanvasElement,
    input: InputManager,
    audio: AudioManager,
    onTelemetry: TelemetryCallback,
    callbacks: LevelEventCallbacks
  ) {
    this.canvas = canvas;
    this.input = input;
    this.audio = audio;
    this.onTelemetry = onTelemetry;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bd7ff);
    this.scene.fog = new THREE.Fog(0x9bd7ff, 20, 56);
    this.scene.add(this.worldGroup);

    this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 120);
    this.plushieChain = new PlushieChain(this.punchPos);
  }

  public async init(): Promise<string> {
    this.renderer = await this.createRenderer();
    this.applyQualityAndResize();
    window.addEventListener('resize', () => this.applyQualityAndResize());

    this.buildLights();
    this.punchRig = createPunchRig();
    this.scene.add(this.punchRig.root);

    this.plushieGroup = createPlushieMesh();
    this.scene.add(this.plushieGroup);

    const lineGeo = new THREE.BufferGeometry().setFromPoints(this.plushieChain.nodes.map((n) => n.pos));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x3a2318 });
    this.leashLine = new THREE.Line(lineGeo, lineMat);
    this.scene.add(this.leashLine);

    // Bright comic whip arc slash
    const arcGeo = new THREE.TorusGeometry(2.1, 0.14, 6, 18, Math.PI * 0.75);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xffe14d,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    });
    this.whipArcMesh = new THREE.Mesh(arcGeo, arcMat);
    this.whipArcMesh.visible = false;
    this.scene.add(this.whipArcMesh);

    this.buildParticlePools();
    this.loadLevel(0);

    // Start background diorama animation loop immediately so Title screen looks alive
    this.running = true;
    this.idleDiorama = true;
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));

    return this.backendLabel;
  }

  private async createRenderer(): Promise<RendererLike> {
    if ('gpu' in navigator && navigator.gpu) {
      try {
        const adapter = await navigator.gpu.requestAdapter();
        if (adapter) {
          const webgpuMod = await import('three/webgpu');
          const WebGPURendererCtor = (webgpuMod as unknown as {
            WebGPURenderer: new (opts: { canvas: HTMLCanvasElement; antialias: boolean }) => RendererLike & {
              init: () => Promise<void>;
            };
          }).WebGPURenderer;
          if (WebGPURendererCtor) {
            const gpuRenderer = new WebGPURendererCtor({ canvas: this.canvas, antialias: true });
            await gpuRenderer.init();
            this.backendLabel = 'WebGPU';
            return gpuRenderer;
          }
        }
      } catch {
        // Fallback to WebGL 2
      }
    }

    const glRenderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.backendLabel = 'WebGL 2';
    return glRenderer;
  }

  public setQuality(high: boolean): void {
    this.qualityHigh = high;
    this.applyQualityAndResize();
  }

  public applyQualityAndResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const maxDpr = this.qualityHigh ? 2 : 1.25;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(w, h, false);

    const aspect = w / Math.max(h, 1);
    const isPortrait = aspect < 1;
    this.camera.fov = isPortrait ? 58 : 44;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  private buildLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x8d6e63, 1.05);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
    this.dirLight.position.set(12, 20, 14);
    this.scene.add(this.dirLight);
  }

  private buildParticlePools(): void {
    const mkPool = (
      pool: ParticleItem[],
      count: number,
      geo: THREE.BufferGeometry,
      mat: THREE.Material
    ) => {
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        this.scene.add(mesh);
        pool.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 1, active: false });
      }
    };

    mkPool(
      this.leafPool,
      36,
      new THREE.PlaneGeometry(0.32, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xf4a261, side: THREE.DoubleSide })
    );
    mkPool(
      this.snowPool,
      70,
      new THREE.SphereGeometry(0.09, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    mkPool(
      this.starPool,
      24,
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe14d })
    );
    mkPool(
      this.dustPool,
      20,
      new THREE.SphereGeometry(0.22, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xf7e6c4, transparent: true, opacity: 0.75 })
    );
    mkPool(
      this.heartPool,
      14,
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff6b8b })
    );
  }

  private spawnFromPool(
    pool: ParticleItem[],
    origin: THREE.Vector3,
    count: number,
    life: number,
    speedX: number,
    speedY: number,
    speedZ: number
  ): void {
    let spawned = 0;
    for (const p of pool) {
      if (p.active) continue;
      p.active = true;
      p.life = life * (0.8 + Math.random() * 0.4);
      p.maxLife = p.life;
      p.mesh.visible = true;
      p.mesh.scale.setScalar(1);
      p.mesh.position.copy(origin);
      p.vel.set(
        (Math.random() - 0.5) * speedX,
        speedY * (0.6 + Math.random() * 0.6),
        (Math.random() - 0.5) * speedZ
      );
      spawned++;
      if (spawned >= count) break;
    }
  }

  public loadLevel(index: number): void {
    this.currentLevelIdx = Math.max(0, Math.min(index, LEVELS.length - 1));
    this.levelCfg = LEVELS[this.currentLevelIdx];

    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    const clearPool = (pool: ParticleItem[]) => {
      for (const p of pool) {
        p.active = false;
        p.mesh.visible = false;
      }
    };
    clearPool(this.leafPool);
    clearPool(this.snowPool);
    clearPool(this.starPool);
    clearPool(this.dustPool);
    clearPool(this.heartPool);

    this.rocks = [];
    this.bullies = [];
    this.fruits = [];
    this.levelCleared = false;
    this.typhoonTimer = 0;
    this.stumbleTimer = 0;
    this.stageKnocks = 0;
    this.stageFruits = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.hitstopTimer = 0;
    this.punchPos.set(0, 0, 0);
    this.punchVelY = 0;
    this.isGrounded = true;
    this.plushieChain.reset(this.punchPos);

    const isWinter = !!this.levelCfg.isWinter;
    const sky = new THREE.Color(this.levelCfg.skyColor);
    this.scene.background = sky.clone();
    this.scene.fog = new THREE.Fog(sky.clone(), isWinter ? 12 : 22, isWinter ? 38 : 58);

    if (isWinter) {
      this.hemiLight.color.setHex(0xb8c9d9);
      this.hemiLight.groundColor.setHex(0x4a5568);
      this.hemiLight.intensity = 0.85;
      this.dirLight.color.setHex(0xdbeafe);
      this.dirLight.intensity = 1.1;
      this.letterboxTop.classList.remove('hidden');
      this.letterboxBottom.classList.remove('hidden');
      this.jumpBtn.classList.add('hidden');
      this.winterBanner.classList.remove('hidden');
      this.mainBtnTop.textContent = '按住：攬實公仔';
      this.mainBtnBottom.textContent = '陪パンチくん走完最後幾步';
      if (!this.idleDiorama) this.audio.setMode('winter');
    } else {
      this.hemiLight.color.setHex(0xfff5e4);
      this.hemiLight.groundColor.setHex(0x8d6e63);
      this.hemiLight.intensity = 1.05;
      this.dirLight.color.setHex(0xfff1d6);
      this.dirLight.intensity = 1.45;
      this.letterboxTop.classList.add('hidden');
      this.letterboxBottom.classList.add('hidden');
      this.jumpBtn.classList.remove('hidden');
      this.winterBanner.classList.add('hidden');
      this.mainBtnTop.textContent = '短按：前甩公仔';
      this.mainBtnBottom.textContent = '長按：攬實集氣';
      if (!this.idleDiorama) this.audio.setMode('normal');
    }

    // Track ground & zoo border path (deep & thick so portrait screens never show sky below)
    const trackLen = this.levelCfg.length + 40;
    this.groundMat = new THREE.MeshToonMaterial({ color: this.levelCfg.groundColor });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(trackLen, 12, 40), this.groundMat);
    ground.position.set(trackLen / 2 - 14, -6.0, 9);
    this.worldGroup.add(ground);

    // Distant stylized Monkey Mountain peaks
    const peakMat = new THREE.MeshToonMaterial({ color: isWinter ? 0x7c8b99 : 0x8fb996 });
    for (let x = -8; x < this.levelCfg.length + 24; x += 22) {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(8, 11, 6), peakMat);
      peak.position.set(x, 4.5, -14);
      this.worldGroup.add(peak);
    }

    // Zoo wooden fence posts + trees + Monkey Mountain tire swings along Z = -3.8..-5.2
    const woodMat = new THREE.MeshToonMaterial({ color: isWinter ? 0x4b5563 : 0x8d5b3c });
    const tireMat = new THREE.MeshToonMaterial({ color: 0x2b2d42 });
    const leafMat = new THREE.MeshToonMaterial({
      color: isWinter ? 0xcbd5e1 : this.levelCfg.id === 4 ? 0xe76f51 : 0x7cb518,
    });

    for (let x = -6; x < this.levelCfg.length + 18; x += 6) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.3, 6), woodMat);
      post.position.set(x, 0.65, -3.2);
      addToonOutline(post, 1.09);
      this.worldGroup.add(post);

      if (x % 12 === 0) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(6, 0.14, 0.12), woodMat);
        rail.position.set(x + 3, 0.95, -3.2);
        this.worldGroup.add(rail);
      }

      if (x % 12 === 6) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 3.6, 7), woodMat);
        trunk.position.set(x, 1.8, -5.0);
        addToonOutline(trunk, 1.06);
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 0), leafMat);
        crown.position.set(x, 4.1, -5.0);
        addToonOutline(crown, 1.05);
        this.worldGroup.add(trunk, crown);
      }

      // Monkey Mountain climbing frame + tire swing
      if (x % 24 === 12) {
        const frameTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 0.25), woodMat);
        frameTop.position.set(x, 3.4, -4.1);
        const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 6), woodMat);
        leg1.position.set(x - 1.4, 1.7, -4.1);
        const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 6), woodMat);
        leg2.position.set(x + 1.4, 1.7, -4.1);
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.15, 6, 12), tireMat);
        tire.position.set(x, 2.0, -4.1);
        addToonOutline(tire, 1.08);
        this.worldGroup.add(frameTop, leg1, leg2, tire);
      }
    }

    // Finish Goal Arch
    const postMat = new THREE.MeshToonMaterial({ color: isWinter ? 0xdbeafe : 0xffbe0b });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8), postMat);
    postL.position.set(this.levelCfg.length, 2.2, -2.2);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8), postMat);
    postR.position.set(this.levelCfg.length, 2.2, 2.2);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 4.9), postMat);
    banner.position.set(this.levelCfg.length, 4.2, 0);
    addToonOutline(banner, 1.05);
    this.worldGroup.add(postL, postR, banner);

    // Rocks
    const rockMat = new THREE.MeshToonMaterial({ color: 0x9b8977 });
    for (let i = 0; i < this.levelCfg.rockCount; i++) {
      const rx = 14 + (i * (this.levelCfg.length - 20)) / Math.max(1, this.levelCfg.rockCount);
      const r = 0.85 + (i % 2) * 0.22;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
      rock.position.set(rx, r * 0.5, 0);
      addToonOutline(rock, 1.07);
      this.worldGroup.add(rock);
      this.rocks.push({ mesh: rock, x: rx, radius: r });
    }

    // Collectibles (Bananas & Oranges along path and jump arcs)
    for (let i = 0; i < this.levelCfg.collectibleCount; i++) {
      const fx = 8 + (i * (this.levelCfg.length - 14)) / Math.max(1, this.levelCfg.collectibleCount);
      const nearRock = this.rocks.some((r) => Math.abs(r.x - fx) < 2.2);
      const fy = nearRock || i % 3 === 1 ? 2.45 : 0.85;
      const isOrange = i % 3 === 2;
      const mesh = isOrange ? createOrangeMesh() : createBananaMesh();
      const pos = new THREE.Vector3(fx, fy, 0);
      mesh.position.copy(pos);
      this.worldGroup.add(mesh);
      this.fruits.push({ mesh, pos, collected: false, isOrange, phase: i * 0.7 });
    }

    // Bully Monkeys (or Silent Respectful Troop in Level 5)
    for (let i = 0; i < this.levelCfg.bullyCount; i++) {
      const bx = 12 + (i * (this.levelCfg.length - 16)) / Math.max(1, this.levelCfg.bullyCount);
      const isBoss = !!this.levelCfg.hasBoss && i === this.levelCfg.bullyCount - 1;
      const g = createBullyMesh(isBoss, isWinter);
      const zPos = isWinter ? (i % 2 === 0 ? -1.45 : 1.45) : 0;
      const pos = new THREE.Vector3(bx, 0, zPos);
      g.position.copy(pos);
      g.rotation.y = 0.28;
      this.worldGroup.add(g);

      this.bullies.push({
        mesh: g,
        pos,
        vel: new THREE.Vector3(),
        stunTimer: 0,
        hp: isBoss ? 3 : 1,
        maxHp: isBoss ? 3 : 1,
        isBoss,
        partedOffset: 0,
        phaseOffset: i * 1.1,
      });
    }

    this.actBadge.textContent = this.levelCfg.shortName;
    this.speedLines.classList.add('hidden');
    this.updateHUD();
  }

  private spawnComicPopup(text: string, worldPos: THREE.Vector3, color = '#ffe14d'): void {
    const projected = worldPos.clone().add(new THREE.Vector3(0, 1.9, 0)).project(this.camera);
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;

    const el = document.createElement('div');
    el.className = 'comic-pop';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    this.popupsLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 680);
  }

  public start(levelIdx = 0): void {
    this.idleDiorama = false;
    this.paused = false;
    this.courage = 0;
    this.knockCount = 0;
    this.loadLevel(levelIdx);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.audio.setMode('paused');
    } else if (!this.idleDiorama) {
      this.audio.setMode(
        this.levelCfg.isWinter ? 'winter' : this.typhoonTimer > 0 ? 'typhoon' : 'normal'
      );
      this.lastTime = performance.now();
    }
  }

  private loop(now: number): void {
    if (!this.running) return;
    requestAnimationFrame((t) => this.loop(t));

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;

    this.fpsAccumTime += rawDt;
    this.fpsFrames++;
    if (this.fpsAccumTime >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsAccumTime);
      const ms = (this.fpsAccumTime / this.fpsFrames) * 1000;
      this.onTelemetry(fps, ms);
      this.fpsAccumTime = 0;
      this.fpsFrames = 0;
    }

    if (this.idleDiorama) {
      const t = now * 0.002;
      this.punchRig.root.position.set(0, Math.abs(Math.sin(t * 2)) * 0.08, 0);
      this.punchRig.root.rotation.y = -0.35;
      this.punchRig.armL.rotation.z = Math.sin(t * 2) * 0.3;
      this.punchRig.armR.rotation.z = -Math.sin(t * 2) * 0.3;
      const anchor = new THREE.Vector3(0.15, 0.55, 0);
      this.plushieChain.update(0.016, anchor, [], false, false, 0);
      this.plushieGroup.position.copy(this.plushieChain.getHeadPosition());
      this.plushieGroup.rotation.set(0, -1.15, 0.25);
      this.camera.position.set(1.5 + Math.sin(t * 0.4) * 0.5, 3.2, 9.5);
      this.camera.lookAt(0.5, 1.1, 0);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.paused) return;

    const dt = Math.min(rawDt, 0.05);
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.update(dt, now * 0.001);
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number, elapsedSec: number): void {
    if (this.levelCleared) return;
    const inp = this.input.sample();
    if (this.whipCooldown > 0) this.whipCooldown -= dt;
    if (this.stumbleTimer > 0) this.stumbleTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    const isWinter = !!this.levelCfg.isWinter;
    const progress = Math.min(1, Math.max(0, this.punchPos.x / this.levelCfg.length));

    // 1. Movement & Winter Slowdown
    if (isWinter) {
      const slowSpeed = THREE.MathUtils.lerp(2.9, 1.15, progress);
      if (inp.isHugging) {
        this.punchPos.x += slowSpeed * dt;
        this.hugTickTimer += dt;
        if (this.hugTickTimer > 0.65) {
          this.hugTickTimer = 0;
          this.spawnFromPool(this.heartPool, this.punchPos.clone().add(new THREE.Vector3(0.2, 1.4, 0)), 1, 0.9, 1.2, 1.8, 0.5);
        }
      }
      this.winterFill.style.width = `${Math.round(progress * 100)}%`;

      if (Math.random() < 0.72) {
        this.spawnFromPool(
          this.snowPool,
          new THREE.Vector3(this.punchPos.x + (Math.random() - 0.25) * 20, 9.5, (Math.random() - 0.5) * 8),
          1,
          3.2,
          1.2,
          -2.6,
          0.6
        );
      }
    } else {
      const speed =
        this.stumbleTimer > 0
          ? 1.5
          : this.typhoonTimer > 0
          ? this.levelCfg.runSpeed * 1.38
          : inp.isHugging
          ? 1.5
          : this.levelCfg.runSpeed;
      this.punchPos.x += speed * dt;

      // Running dust puffs
      if (this.isGrounded && !inp.isHugging && Math.random() < 0.25) {
        this.spawnFromPool(this.dustPool, this.punchPos.clone().add(new THREE.Vector3(-0.3, 0.15, 0)), 1, 0.35, 1.5, 1.0, 0.4);
      }

      // Jump
      if (inp.jumpTriggered && this.isGrounded) {
        this.punchVelY = 11.2;
        this.isGrounded = false;
        this.audio.playJump();
        this.spawnFromPool(this.dustPool, this.punchPos.clone().add(new THREE.Vector3(0, 0.15, 0)), 4, 0.38, 3.0, 1.2, 1.2);
      }

      if (!this.isGrounded) {
        this.punchPos.y += this.punchVelY * dt;
        this.punchVelY -= 26.5 * dt;
        if (this.punchPos.y <= 0) {
          this.punchPos.y = 0;
          this.punchVelY = 0;
          this.isGrounded = true;
          this.spawnFromPool(this.dustPool, this.punchPos.clone().add(new THREE.Vector3(0, 0.15, 0)), 3, 0.3, 2.4, 0.8, 1.0);
        }
      }

      // Forward Whip Plushie (tap) -> arcs to FRONT (+X) + monkey effort SFX!
      if (inp.whipTriggered && this.whipCooldown <= 0) {
        this.whipCooldown = 0.4;
        this.plushieChain.triggerForwardWhip();
        this.audio.playWhip();
      }

      // Hug Plushie (hold) -> charge #がんばれパンチ
      if (inp.isHugging && this.typhoonTimer <= 0) {
        this.courage = Math.min(100, this.courage + dt * 40);
        this.hugTickTimer += dt;
        if (this.hugTickTimer > 0.32) {
          this.hugTickTimer = 0;
          this.audio.playHugPulse();
          this.spawnFromPool(this.heartPool, this.punchPos.clone().add(new THREE.Vector3(0.2, 1.4, 0)), 1, 0.75, 1.4, 2.2, 0.5);
        }
      }

      // Trigger Orangutan Typhoon!
      if (inp.typhoonTriggered && this.courage >= 100 && this.typhoonTimer <= 0) {
        this.courage = 0;
        this.typhoonTimer = 5.0;
        this.speedLines.classList.remove('hidden');
        this.audio.playTyphoonStart();
        this.audio.setMode('typhoon');
        this.spawnComicPopup('猩猩大風車!!', this.punchPos, '#ff595e');
      }

      if (this.typhoonTimer > 0) {
        this.typhoonTimer -= dt;
        this.typhoonAngle += dt * 19;
        this.punchRig.root.rotation.y = this.typhoonAngle;
        if (Math.random() < 0.55) {
          this.spawnFromPool(this.leafPool, this.punchPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 2, 0.75, 7, 3.8, 4);
        }
        if (this.typhoonTimer <= 0) {
          this.speedLines.classList.add('hidden');
          this.audio.setMode('normal');
        }
      } else {
        this.punchRig.root.rotation.y = -0.28;
      }

      // Rock collision
      for (const r of this.rocks) {
        if (Math.abs(this.punchPos.x - r.x) < r.radius * 0.72 && this.punchPos.y < r.radius * 0.82) {
          if (this.stumbleTimer <= 0 && this.typhoonTimer <= 0) {
            this.stumbleTimer = 0.42;
            this.punchPos.x -= 1.25;
            this.screenShake = 0.16;
            this.audio.playSnag();
            this.spawnComicPopup('哎呀!', this.punchPos, '#93c5fd');
          }
        }
      }
    }

    // 2. Expressive Punch-kun Animation (legs, arms, tail, scarf)
    const runFreq = isWinter ? 6 : 15;
    const isMoving = !isWinter || inp.isHugging;
    const swing = isMoving ? Math.sin(elapsedSec * runFreq) : 0;
    const bounceY = this.isGrounded && isMoving ? Math.abs(swing) * (isWinter ? 0.05 : 0.14) : 0;

    this.punchRig.root.position.set(this.punchPos.x, this.punchPos.y + bounceY, 0);
    if (isWinter) this.punchRig.root.rotation.y = -0.28;
    this.punchRig.legL.rotation.z = swing * 0.65;
    this.punchRig.legR.rotation.z = -swing * 0.65;
    this.punchRig.armL.rotation.z = inp.isHugging ? 0.85 : -swing * 0.55;
    this.punchRig.armR.rotation.z = inp.isHugging ? 0.85 : swing * 0.55;
    this.punchRig.tail.rotation.z = -0.75 + Math.sin(elapsedSec * 8) * 0.22;
    this.punchRig.scarfTail.rotation.z = Math.PI * 0.65 + Math.sin(elapsedSec * 14) * 0.18;
    this.punchRig.bodyGroup.rotation.z = this.stumbleTimer > 0 ? 0.25 : inp.isHugging ? -0.18 : -0.08;

    // 3. Update Verlet Plushie Chain + Whip Arc Ribbon
    const anchor = this.punchPos.clone().add(new THREE.Vector3(0.18, 0.62, 0));
    const snagged = this.plushieChain.update(
      dt,
      anchor,
      this.rocks,
      inp.isHugging,
      this.typhoonTimer > 0,
      this.typhoonAngle
    );
    if (snagged) {
      this.audio.playSnag();
      this.spawnComicPopup('卡住啦!', this.plushieChain.getHeadPosition(), '#ffd166');
    }

    const plushHead = this.plushieChain.getHeadPosition();
    const plushMid = this.plushieChain.getMidPosition();
    this.plushieGroup.position.copy(plushHead);
    // Keep orangutan's cute face angled toward camera while leaning along the drag/whip vector
    const tiltZ = Math.atan2(plushMid.y - plushHead.y, plushMid.x - plushHead.x) * 0.35;
    this.plushieGroup.rotation.set(0, -1.15, inp.isHugging ? -0.15 : 0.25 + tiltZ);
    this.plushieSquash = THREE.MathUtils.lerp(this.plushieSquash, 1, 0.18);
    this.plushieGroup.scale.set(this.plushieSquash, 2 - this.plushieSquash, this.plushieSquash);
    this.leashLine.geometry.setFromPoints(this.plushieChain.nodes.map((n) => n.pos));

    if (this.plushieChain.isWhipping()) {
      this.whipArcMesh.visible = true;
      this.whipArcMesh.position.copy(anchor);
      this.whipArcMesh.rotation.z = THREE.MathUtils.lerp(0.6, -0.8, this.plushieChain.getWhipProgress());
    } else {
      this.whipArcMesh.visible = false;
    }

    // 4. Collectibles (Bananas & Oranges)
    for (const f of this.fruits) {
      if (f.collected) continue;
      f.mesh.rotation.y = elapsedSec * 2.5 + f.phase;
      f.mesh.position.y = f.pos.y + Math.sin(elapsedSec * 3.5 + f.phase) * 0.14;

      const d = Math.hypot(this.punchPos.x - f.pos.x, this.punchPos.y + 0.8 - f.pos.y);
      if (d < 1.35) {
        f.collected = true;
        f.mesh.visible = false;
        this.stageFruits++;
        this.courage = Math.min(100, this.courage + (f.isOrange ? 16 : 12));
        this.audio.playCollect();
        this.spawnFromPool(this.starPool, f.pos, 4, 0.45, 4, 3.2, 2);
        this.spawnComicPopup(f.isOrange ? '🍊 +16%' : '🍌 +12%', f.pos, '#ffe14d');
      }
    }

    // 5. Update Bully Monkeys & Plushie Smack Hitbox
    const isAttacking = this.plushieChain.isWhipping() || this.typhoonTimer > 0;
    for (const b of this.bullies) {
      if (isWinter) {
        if (this.punchPos.x > b.pos.x - 4.2) {
          const sign = b.pos.z >= 0 ? 1 : -1;
          b.partedOffset = THREE.MathUtils.lerp(b.partedOffset, sign * 2.3, 0.06);
          b.mesh.position.set(b.pos.x, 0, b.pos.z + b.partedOffset);
          b.mesh.rotation.x = 0.25; // Respectful bow
        }
        continue;
      }

      if (b.stunTimer > 0) {
        b.stunTimer -= dt;
        b.pos.addScaledVector(b.vel, dt);
        b.vel.multiplyScalar(0.92);
        b.mesh.rotation.z -= dt * 11;
      } else {
        b.mesh.rotation.z = 0;
        if (b.pos.x - this.punchPos.x < 13 && b.pos.x > this.punchPos.x - 3) {
          b.pos.x -= (b.isBoss ? 1.35 : 2.15) * dt;
          b.mesh.position.y = Math.abs(Math.sin(elapsedSec * 9 + b.phaseOffset)) * 0.1;
        }
        if (Math.abs(b.pos.x - this.punchPos.x) < 1.05 && this.punchPos.y < 1.0 && !isAttacking) {
          if (inp.isHugging) {
            this.courage = Math.min(100, this.courage + dt * 34);
          } else if (this.stumbleTimer <= 0) {
            this.stumbleTimer = 0.42;
            this.punchPos.x -= 1.35;
            this.screenShake = 0.18;
            this.audio.playSnag();
          }
        }
      }

      // Generous Whip Hitbox: check both plushHead and forward sweep zone!
      const distToPlush = b.pos.distanceTo(plushHead);
      const inFrontSweep =
        this.plushieChain.isWhipping() &&
        b.pos.x >= this.punchPos.x - 0.5 &&
        b.pos.x <= this.punchPos.x + 3.4 &&
        Math.abs(this.punchPos.y - b.pos.y) < 1.8;

      if ((distToPlush < (b.isBoss ? 2.2 : 1.85) || inFrontSweep) && isAttacking && b.stunTimer <= 0) {
        b.hp--;
        b.vel.set(this.typhoonTimer > 0 ? 19 : 14, 6.2, (Math.random() - 0.5) * 4);
        b.stunTimer = b.hp > 0 ? 0.55 : 2.2;
        this.knockCount++;
        this.stageKnocks++;
        this.comboCount++;
        this.comboTimer = 2.4;
        if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;

        this.courage = Math.min(100, this.courage + 22);
        this.screenShake = 0.24;
        this.hitstopTimer = this.typhoonTimer > 0 || b.isBoss ? 0.048 : 0.032;
        this.plushieSquash = 1.35;
        this.audio.playPoofHit(this.comboCount);

        this.spawnFromPool(this.leafPool, b.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 6, 0.7, 7, 4, 4);
        this.spawnFromPool(this.starPool, b.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 5, 0.45, 6, 5, 3);

        const label =
          b.isBoss && b.hp > 0
            ? '還沒倒下!!'
            : this.typhoonTimer > 0
            ? 'ドカン!!'
            : this.comboCount >= 2
            ? `噗！${this.comboCount}連擊!`
            : '噗！';
        this.spawnComicPopup(label, b.pos, this.comboCount >= 2 ? '#ff9f1c' : '#ffe14d');
      }

      if (b.stunTimer > 0) {
        b.mesh.position.set(b.pos.x, Math.max(0, Math.sin(b.stunTimer * 6) * 1.5), b.pos.z);
      } else {
        b.mesh.position.x = b.pos.x;
        b.mesh.position.z = b.pos.z;
      }
    }

    // 6. Update Pooled Particles
    const updatePool = (pool: ParticleItem[], gravity: number, spin: number) => {
      for (const p of pool) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0 || p.mesh.position.y < -0.2) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.y += gravity * dt;
        if (spin !== 0) p.mesh.rotation.z += dt * spin;
        p.mesh.scale.setScalar(Math.max(0.2, p.life / p.maxLife));
      }
    };

    updatePool(this.leafPool, -9.8, 7);
    updatePool(this.starPool, -6.0, 10);
    updatePool(this.dustPool, 1.2, 0);
    updatePool(this.heartPool, 1.5, 0);
    updatePool(this.snowPool, 0, 0);

    // 7. 2.5D Side-View Camera Follow
    const isPortrait = window.innerWidth < window.innerHeight;
    const camZ = isPortrait ? 13.8 : 11.4;
    const camY = isPortrait ? 4.4 : 3.6;
    const targetCamPos = new THREE.Vector3(this.punchPos.x + (isPortrait ? 2.0 : 3.2), camY, camZ);

    if (this.screenShake > 0) {
      this.screenShake -= dt;
      targetCamPos.x += (Math.random() - 0.5) * 0.34;
      targetCamPos.y += (Math.random() - 0.5) * 0.34;
    }

    this.camera.position.lerp(targetCamPos, 0.14);
    this.camera.lookAt(this.punchPos.x + (isPortrait ? 1.8 : 2.8), 1.3, 0);

    // 8. Check Level Goal Reached!
    if (this.punchPos.x >= this.levelCfg.length && !this.levelCleared) {
      this.levelCleared = true;
      this.setPaused(true);
      if (isWinter) {
        this.callbacks.onWinterComplete();
      } else {
        this.audio.playLevelClear();
        const totalFruits = Math.max(1, this.levelCfg.collectibleCount);
        const ratio = (this.stageFruits / totalFruits + Math.min(1, this.stageKnocks / Math.max(1, this.levelCfg.bullyCount))) / 2;
        const stars = ratio >= 0.72 ? 3 : ratio >= 0.38 ? 2 : 1;
        this.callbacks.onLevelClear({
          levelIndex: this.currentLevelIdx,
          knocks: this.stageKnocks,
          fruits: this.stageFruits,
          totalFruits: this.levelCfg.collectibleCount,
          maxCombo: this.maxCombo,
          stars,
        });
      }
    }

    this.updateHUD();
  }

  private updateHUD(): void {
    const pct = Math.round(this.courage);
    this.courageFill.style.width = `${pct}%`;
    this.couragePct.textContent = `${pct}%`;
    this.scoreBadge.textContent = `擊飛: ${this.knockCount} · 🍎: ${this.stageFruits}`;

    if (this.comboCount >= 2 && this.comboTimer > 0) {
      this.comboBadge.textContent = `${this.comboCount} COMBO!`;
      this.comboBadge.classList.remove('hidden');
    } else {
      this.comboBadge.classList.add('hidden');
    }

    const prog = Math.min(100, Math.round((this.punchPos.x / this.levelCfg.length) * 100));
    this.progressFill.style.width = `${prog}%`;
    this.progressText.textContent = `${prog}%`;

    if (!this.levelCfg.isWinter && pct >= 100 && this.typhoonTimer <= 0) {
      this.typhoonBtn.classList.remove('hidden');
    } else {
      this.typhoonBtn.classList.add('hidden');
    }
  }
}
