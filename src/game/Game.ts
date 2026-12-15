import * as THREE from 'three';
import { PlushieChain } from './PlushieChain';
import { InputManager } from './InputManager';
import { AudioManager } from './AudioManager';
import { LEVELS, LevelConfig } from './Levels';
import { PopupPool, ShakeRig, TweenManager } from './Feel';
import {
  createBananaMesh,
  createBullyMesh,
  createContactShadow,
  createOrangeMesh,
  createPlushieMesh,
  createPunchRig,
  PunchRig,
} from './Models';
import { buildStageBiome, RockObstacle, StagePlatform } from './StageBuilder';

interface RendererLike {
  domElement: HTMLCanvasElement;
  setPixelRatio(value: number): void;
  setSize(width: number, height: number, updateStyle?: boolean): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
}

interface BullyMonkey {
  mesh: THREE.Group;
  telegraphHalo: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  stunTimer: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  isLeaper: boolean;
  leapCooldown: number;
  telegraphTimer: number;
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
 * Implements SKILL.md gates:
 * - Zero rock-trap / zero camera rubber-band (jumpable rocks + smooth forward vault grace)
 * - Double jump + jump buffer + coyote time
 * - 5 distinct stage biomes via StageBuilder + procedural CanvasTextures + contact shadows
 * - Trauma² ShakeRig, TweenManager, scaled-delta Hitstop, and zero-GC PopupPool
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

  // Feel & Juice Systems
  private tweens = new TweenManager();
  private shakeRig = new ShakeRig();
  private popups: PopupPool;
  private timeScale = 1;
  private hitstopRemaining = 0;

  // Player
  private punchRig!: PunchRig;
  private punchShadow!: THREE.Mesh;
  private punchPos = new THREE.Vector3(0, 0, 0);
  private punchVelY = 0;
  private isGrounded = true;
  private jumpsRemaining = 2;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;

  private plushieGroup!: THREE.Group;
  private plushieShadow!: THREE.Mesh;
  private plushieChain: PlushieChain;
  private leashLine!: THREE.Line;
  private whipArcMesh!: THREE.Mesh;

  // World & Level Objects
  private worldGroup = new THREE.Group();
  private platforms: StagePlatform[] = [];
  private rocks: RockObstacle[] = [];
  private animatedProps: { mesh: THREE.Object3D; kind: 'tire' | 'lantern' | 'cloud' | 'water'; phase: number; baseY: number }[] = [];
  private bullies: BullyMonkey[] = [];
  private fruits: CollectibleFruit[] = [];
  private leafPool: ParticleItem[] = [];
  private snowPool: ParticleItem[] = [];
  private starPool: ParticleItem[] = [];
  private dustPool: ParticleItem[] = [];
  private heartPool: ParticleItem[] = [];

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
  private hitGraceTimer = 0;
  private levelCleared = false;
  private camFollowX = 0;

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
  private letterboxTop = document.getElementById('letterbox-top')!;
  private letterboxBottom = document.getElementById('letterbox-bottom')!;

  private tmpProj = new THREE.Vector3();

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

    this.popups = new PopupPool(document.getElementById('comic-popups')!, 10);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bd7ff);
    this.scene.fog = new THREE.Fog(0x9bd7ff, 22, 62);
    this.scene.add(this.worldGroup);

    this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 130);
    this.plushieChain = new PlushieChain(this.punchPos);
  }

  public async init(): Promise<string> {
    this.renderer = await this.createRenderer();
    this.applyQualityAndResize();
    window.addEventListener('resize', () => this.applyQualityAndResize());

    this.buildLights();
    this.punchRig = createPunchRig();
    this.punchShadow = createContactShadow(0.75);
    this.scene.add(this.punchRig.root, this.punchShadow);

    this.plushieGroup = createPlushieMesh();
    this.plushieShadow = createContactShadow(0.9);
    this.scene.add(this.plushieGroup, this.plushieShadow);

    const lineGeo = new THREE.BufferGeometry().setFromPoints(this.plushieChain.nodes.map((n) => n.pos));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x3a2318 });
    this.leashLine = new THREE.Line(lineGeo, lineMat);
    this.scene.add(this.leashLine);

    const arcGeo = new THREE.TorusGeometry(2.15, 0.16, 6, 18, Math.PI * 0.78);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xffe14d,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.whipArcMesh = new THREE.Mesh(arcGeo, arcMat);
    this.whipArcMesh.visible = false;
    this.scene.add(this.whipArcMesh);

    this.buildParticlePools();
    this.loadLevel(0);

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
    glRenderer.outputColorSpace = THREE.SRGBColorSpace;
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
    this.hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x8d6e63, 1.1);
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

    mkPool(this.leafPool, 36, new THREE.PlaneGeometry(0.32, 0.18), new THREE.MeshBasicMaterial({ color: 0xf4a261, side: THREE.DoubleSide }));
    mkPool(this.snowPool, 70, new THREE.SphereGeometry(0.09, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    mkPool(this.starPool, 24, new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xffe14d }));
    mkPool(this.dustPool, 20, new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xf7e6c4, transparent: true, opacity: 0.75 }));
    mkPool(this.heartPool, 14, new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff6b8b }));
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

  private triggerHitstop(durationMs: number): void {
    this.hitstopRemaining = Math.max(this.hitstopRemaining, durationMs / 1000);
    this.timeScale = 0.06;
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
    this.popups.clear();
    this.tweens.clear();
    this.shakeRig.reset();

    this.bullies = [];
    this.fruits = [];
    this.levelCleared = false;
    this.typhoonTimer = 0;
    this.hitGraceTimer = 0;
    this.timeScale = 1;
    this.hitstopRemaining = 0;
    this.stageKnocks = 0;
    this.stageFruits = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;

    this.punchPos.set(0, 0, 0);
    this.camFollowX = 0;
    this.punchVelY = 0;
    this.isGrounded = true;
    this.jumpsRemaining = 2;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.plushieChain.reset(this.punchPos);

    const isWinter = !!this.levelCfg.isWinter;
    const sky = new THREE.Color(this.levelCfg.skyColor);
    this.scene.background = sky.clone();
    this.scene.fog = new THREE.Fog(sky.clone(), isWinter ? 14 : 26, isWinter ? 42 : 66);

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
      this.hemiLight.intensity = 1.1;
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

    // Build distinct 3D Biome (platforms, rocks, sky gradient, props)
    const built = buildStageBiome(this.worldGroup, this.levelCfg);
    this.platforms = built.platforms;
    this.rocks = built.rocks;
    this.animatedProps = built.animatedProps;

    // Collectibles (Bananas & Oranges along elevated platforms and jump arcs!)
    for (let i = 0; i < this.levelCfg.collectibleCount; i++) {
      const fx = 8 + (i * (this.levelCfg.length - 14)) / Math.max(1, this.levelCfg.collectibleCount);
      const onPlat = this.platforms.find((p) => fx >= p.xMin && fx <= p.xMax);
      const nearRock = this.rocks.some((r) => Math.abs(r.x - fx) < 2.1);
      const fy = onPlat ? onPlat.topY + 1.0 : nearRock || i % 3 === 1 ? 2.55 : 0.9;
      const isOrange = i % 3 === 2;
      const mesh = isOrange ? createOrangeMesh() : createBananaMesh();
      const pos = new THREE.Vector3(fx, fy, 0);
      mesh.position.copy(pos);
      this.worldGroup.add(mesh);
      this.fruits.push({ mesh, pos, collected: false, isOrange, phase: i * 0.7 });
    }

    // Bully Monkeys (Patrollers + Leapers + Level 4 Boss + Level 5 Respectful Troop)
    for (let i = 0; i < this.levelCfg.bullyCount; i++) {
      const bx = 13 + (i * (this.levelCfg.length - 18)) / Math.max(1, this.levelCfg.bullyCount);
      const isBoss = !!this.levelCfg.hasBoss && i === this.levelCfg.bullyCount - 1;
      const isLeaper = !isWinter && !isBoss && this.levelCfg.id >= 2 && i % 3 === 1;
      const { group, telegraphHalo } = createBullyMesh(isBoss, isWinter, isLeaper);
      const zPos = isWinter ? (i % 2 === 0 ? -1.5 : 1.5) : 0;
      const pos = new THREE.Vector3(bx, 0, zPos);
      group.position.copy(pos);
      group.rotation.y = 0.28;
      this.worldGroup.add(group);

      this.bullies.push({
        mesh: group,
        telegraphHalo,
        pos,
        vel: new THREE.Vector3(),
        stunTimer: 0,
        hp: isBoss ? 3 : 1,
        maxHp: isBoss ? 3 : 1,
        isBoss,
        isLeaper,
        leapCooldown: 1.5 + (i % 3) * 0.4,
        telegraphTimer: 0,
        partedOffset: 0,
        phaseOffset: i * 1.1,
      });
    }

    this.actBadge.textContent = this.levelCfg.shortName;
    this.speedLines.classList.add('hidden');
    this.updateHUD();
  }

  private spawnComicPopup(text: string, worldPos: THREE.Vector3, color = '#ffe14d'): void {
    this.tmpProj.copy(worldPos).add(new THREE.Vector3(0, 1.9, 0)).project(this.camera);
    const x = (this.tmpProj.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this.tmpProj.y * 0.5 + 0.5) * window.innerHeight;
    this.popups.spawn(text, x, y, color);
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
      this.punchShadow.position.set(0, 0.02, 0);
      this.plushieShadow.position.set(this.plushieGroup.position.x, 0.02, 0);
      this.camera.position.set(1.5 + Math.sin(t * 0.4) * 0.5, 3.2, 9.5);
      this.camera.lookAt(0.5, 1.1, 0);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.paused) return;

    const realDt = Math.min(rawDt, 0.05);

    // Hitstop decays in REAL time; gameplay uses scaled delta so feel stays crisp!
    if (this.hitstopRemaining > 0) {
      this.hitstopRemaining -= realDt;
      if (this.hitstopRemaining <= 0) this.timeScale = 1;
    }
    const gameplayDt = realDt * this.timeScale;

    this.update(gameplayDt, realDt, now * 0.001);
    this.renderer.render(this.scene, this.camera);
  }

  private getFloorHeightAt(x: number, currentY: number): number {
    let floor = 0;
    for (const p of this.platforms) {
      if (x >= p.xMin && x <= p.xMax && currentY >= p.topY - 0.38) {
        if (p.topY > floor) floor = p.topY;
      }
    }
    for (const r of this.rocks) {
      if (Math.abs(x - r.x) < r.radius * 0.9 && currentY >= r.topY - 0.38) {
        if (r.topY > floor) floor = r.topY;
      }
    }
    return floor;
  }

  private update(dt: number, realDt: number, elapsedSec: number): void {
    if (this.levelCleared) return;
    const inp = this.input.sample();

    if (this.whipCooldown > 0) this.whipCooldown -= dt;
    if (this.hitGraceTimer > 0) this.hitGraceTimer -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Animate stage props (clouds, swaying tires, lanterns, water ripples, rolling rocks)
    for (const prop of this.animatedProps) {
      if (prop.kind === 'tire') {
        prop.mesh.rotation.z = Math.sin(elapsedSec * 2.2 + prop.phase) * 0.35;
      } else if (prop.kind === 'lantern') {
        prop.mesh.position.y = prop.baseY + Math.sin(elapsedSec * 2.6 + prop.phase) * 0.12;
      } else if (prop.kind === 'cloud') {
        prop.mesh.position.y = prop.baseY + Math.sin(elapsedSec * 0.8 + prop.phase) * 0.25;
      } else if (prop.kind === 'water') {
        const s = 1 + Math.sin(elapsedSec * 2.5 + prop.phase) * 0.03;
        prop.mesh.scale.set(s, 1, s);
      }
    }

    for (const r of this.rocks) {
      if (r.graceTimer > 0) r.graceTimer -= dt;
      if (r.movingAmp && r.movingAmp > 0) {
        r.x = r.baseX + Math.sin(elapsedSec * 2.0 + (r.movingPhase ?? 0)) * r.movingAmp;
        r.mesh.position.x = r.x;
        r.mesh.rotation.z -= Math.cos(elapsedSec * 2.0 + (r.movingPhase ?? 0)) * dt * 2.5;
      }
    }

    const isWinter = !!this.levelCfg.isWinter;
    const progress = Math.min(1, Math.max(0, this.punchPos.x / this.levelCfg.length));

    // 1. Movement & Jump Physics (Double Jump + Coyote + Buffer + Zero Rock Trap!)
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
        this.typhoonTimer > 0
          ? this.levelCfg.runSpeed * 1.38
          : inp.isHugging
          ? 1.8
          : this.levelCfg.runSpeed;
      this.punchPos.x += speed * dt;

      if (this.isGrounded && !inp.isHugging && Math.random() < 0.24) {
        this.spawnFromPool(this.dustPool, this.punchPos.clone().add(new THREE.Vector3(-0.3, 0.15, 0)), 1, 0.35, 1.5, 1.0, 0.4);
      }

      // Coyote + Jump Buffer
      if (this.isGrounded) {
        this.coyoteTimer = 0.1;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
      if (inp.jumpTriggered) {
        this.jumpBufferTimer = 0.14;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }

      if (this.jumpBufferTimer > 0 && (this.coyoteTimer > 0 || this.jumpsRemaining > 0)) {
        this.punchVelY = this.jumpsRemaining === 2 ? 11.4 : 10.2;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.jumpsRemaining = Math.max(0, this.jumpsRemaining - 1);
        this.audio.playJump();
        this.tweens.squash(this.punchRig.bodyGroup, 1.24, 0.16);
        this.spawnFromPool(this.dustPool, this.punchPos.clone().add(new THREE.Vector3(0, 0.15, 0)), 4, 0.36, 3.0, 1.2, 1.2);
      }

      // Gravity & Platform/Rock Landing
      const floorY = this.getFloorHeightAt(this.punchPos.x, this.punchPos.y);
      this.punchPos.y += this.punchVelY * dt;
      this.punchVelY -= 26.5 * dt;

      if (this.punchPos.y <= floorY && this.punchVelY <= 0) {
        if (!this.isGrounded && this.punchVelY < -4) {
          this.tweens.squash(this.punchRig.bodyGroup, 0.78, 0.16);
          this.spawnFromPool(this.dustPool, this.punchPos.clone().add(new THREE.Vector3(0, floorY + 0.12, 0)), 3, 0.3, 2.4, 0.8, 1.0);
        }
        this.punchPos.y = floorY;
        this.punchVelY = 0;
        this.isGrounded = true;
        this.jumpsRemaining = 2;
      } else if (this.punchPos.y > floorY + 0.05) {
        this.isGrounded = false;
      }

      // Smooth Rock Side Vault (NEVER gets stuck or rubber-bands backward!)
      for (const r of this.rocks) {
        if (r.graceTimer > 0) continue;
        const dx = Math.abs(this.punchPos.x - r.x);
        if (dx < r.radius * 0.72 && this.punchPos.y < r.topY - 0.35 && this.typhoonTimer <= 0) {
          r.graceTimer = 1.15;
          this.punchVelY = 7.6;
          this.isGrounded = false;
          this.shakeRig.addTrauma(0.22);
          this.tweens.squash(this.punchRig.bodyGroup, 0.75, 0.18);
          this.audio.playSnag();
          this.spawnComicPopup('哎呀!', this.punchPos, '#93c5fd');
        }
      }

      // Forward Whip Plushie (tap)
      if (inp.whipTriggered && this.whipCooldown <= 0) {
        this.whipCooldown = 0.38;
        this.plushieChain.triggerForwardWhip();
        this.audio.playWhip();
        this.tweens.squash(this.plushieGroup, 1.25, 0.18);
      }

      // Hug Plushie (hold) -> charge #がんばれパンチ
      if (inp.isHugging && this.typhoonTimer <= 0) {
        this.courage = Math.min(100, this.courage + dt * 42);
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
        this.shakeRig.addTrauma(0.45);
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
    }

    // 2. Expressive Punch-kun Animation + Contact Shadow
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

    const shadowScale = Math.max(0.45, 1 - this.punchPos.y * 0.14);
    this.punchShadow.position.set(this.punchPos.x, 0.02, 0);
    this.punchShadow.scale.setScalar(shadowScale);

    // 3. Update Verlet Plushie Chain + Whip Arc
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
    const tiltZ = Math.atan2(plushMid.y - plushHead.y, plushMid.x - plushHead.x) * 0.35;
    this.plushieGroup.rotation.set(0, -1.15, inp.isHugging ? -0.15 : 0.25 + tiltZ);
    this.plushieShadow.position.set(plushHead.x, 0.02, plushHead.z);
    this.plushieShadow.scale.setScalar(Math.max(0.45, 1 - plushHead.y * 0.14));
    this.leashLine.geometry.setFromPoints(this.plushieChain.nodes.map((n) => n.pos));

    if (this.plushieChain.isWhipping()) {
      this.whipArcMesh.visible = true;
      this.whipArcMesh.position.copy(anchor);
      this.whipArcMesh.rotation.z = THREE.MathUtils.lerp(0.65, -0.85, this.plushieChain.getWhipProgress());
    } else {
      this.whipArcMesh.visible = false;
    }

    // 4. Collectibles (Bananas & Oranges)
    for (const f of this.fruits) {
      if (f.collected) continue;
      f.mesh.rotation.y = elapsedSec * 2.5 + f.phase;
      f.mesh.position.y = f.pos.y + Math.sin(elapsedSec * 3.5 + f.phase) * 0.14;

      const d = Math.hypot(this.punchPos.x - f.pos.x, this.punchPos.y + 0.8 - f.pos.y);
      if (d < 1.45) {
        f.collected = true;
        f.mesh.visible = false;
        this.stageFruits++;
        this.courage = Math.min(100, this.courage + (f.isOrange ? 16 : 12));
        this.audio.playCollect();
        this.shakeRig.addTrauma(0.14);
        this.spawnFromPool(this.starPool, f.pos, 4, 0.45, 4, 3.2, 2);
        this.spawnComicPopup(f.isOrange ? '🍊 +16%' : '🍌 +12%', f.pos, '#ffe14d');
      }
    }

    // 5. Update Bully Monkeys (Patrollers, Telegraphed Leapers, Boss, Winter Troop)
    const isAttacking = this.plushieChain.isWhipping() || this.typhoonTimer > 0;
    for (const b of this.bullies) {
      if (isWinter) {
        if (this.punchPos.x > b.pos.x - 4.2) {
          const sign = b.pos.z >= 0 ? 1 : -1;
          b.partedOffset = THREE.MathUtils.lerp(b.partedOffset, sign * 2.3, 0.06);
          b.mesh.position.set(b.pos.x, 0, b.pos.z + b.partedOffset);
          b.mesh.rotation.x = 0.25;
        }
        continue;
      }

      if (b.stunTimer > 0) {
        b.stunTimer -= dt;
        b.telegraphHalo.visible = false;
        b.pos.addScaledVector(b.vel, dt);
        b.vel.y -= 18 * dt;
        if (b.pos.y < 0) {
          b.pos.y = 0;
          b.vel.x *= 0.86;
          b.vel.y = 0;
        }
        b.mesh.rotation.z -= dt * 11;
      } else {
        b.mesh.rotation.z = 0;
        const distToPlayer = b.pos.x - this.punchPos.x;

        if (distToPlayer < 13 && distToPlayer > -3) {
          // Leaper or Boss telegraphed hop!
          if ((b.isLeaper || b.isBoss) && distToPlayer > 1.5 && distToPlayer < 8.5) {
            b.leapCooldown -= dt;
            if (b.leapCooldown <= 0.45 && b.leapCooldown > 0) {
              b.telegraphHalo.visible = true;
              const pulse = 1 + Math.sin(elapsedSec * 25) * 0.15;
              b.telegraphHalo.scale.setScalar(pulse);
            } else if (b.leapCooldown <= 0) {
              b.telegraphHalo.visible = false;
              b.leapCooldown = b.isBoss ? 2.1 : 2.6;
              b.vel.set(-4.2, 6.8, 0);
            }
          }

          if (b.pos.y > 0 || b.vel.y > 0) {
            b.pos.addScaledVector(b.vel, dt);
            b.vel.y -= 20 * dt;
            if (b.pos.y <= 0) {
              b.pos.y = 0;
              b.vel.set(0, 0, 0);
            }
          } else {
            b.pos.x -= (b.isBoss ? 1.45 : 2.2) * dt;
          }
        }

        // Player contact check (non-blocking pushback grace, never traps!)
        if (Math.abs(b.pos.x - this.punchPos.x) < 1.0 && Math.abs(this.punchPos.y - b.pos.y) < 1.1 && !isAttacking) {
          if (inp.isHugging) {
            this.courage = Math.min(100, this.courage + dt * 36);
          } else if (this.hitGraceTimer <= 0) {
            this.hitGraceTimer = 0.85;
            this.punchVelY = 6.2;
            this.isGrounded = false;
            this.shakeRig.addTrauma(0.28);
            this.tweens.squash(this.punchRig.bodyGroup, 0.78, 0.18);
            this.audio.playSnag();
            this.spawnComicPopup('好痛!', this.punchPos, '#ff9f7f');
          }
        }
      }

      // Plushie Whip / Typhoon Hitbox
      const distToPlush = b.pos.distanceTo(plushHead);
      const inFrontSweep =
        this.plushieChain.isWhipping() &&
        b.pos.x >= this.punchPos.x - 0.5 &&
        b.pos.x <= this.punchPos.x + 3.6 &&
        Math.abs(this.punchPos.y - b.pos.y) < 1.9;

      if ((distToPlush < (b.isBoss ? 2.3 : 1.9) || inFrontSweep) && isAttacking && b.stunTimer <= 0) {
        b.hp--;
        b.vel.set(this.typhoonTimer > 0 ? 18 : 13, 6.5, (Math.random() - 0.5) * 3);
        b.stunTimer = b.hp > 0 ? 0.55 : 2.2;
        this.knockCount++;
        this.stageKnocks++;
        this.comboCount++;
        this.comboTimer = 2.6;
        if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;

        this.courage = Math.min(100, this.courage + 22);
        this.shakeRig.addTrauma(this.typhoonTimer > 0 || b.isBoss ? 0.55 : 0.38);
        this.triggerHitstop(this.typhoonTimer > 0 || b.isBoss ? 75 : 45);
        this.tweens.squash(this.plushieGroup, 0.72, 0.22);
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

      const walkBob = b.stunTimer <= 0 && b.pos.y <= 0.01 ? Math.abs(Math.sin(elapsedSec * 9 + b.phaseOffset)) * 0.09 : 0;
      b.mesh.position.set(b.pos.x, b.pos.y + walkBob, b.pos.z);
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

    // 7. Real-Time Feel Updates (Tweens, Monotonic Smooth Camera, Trauma Shake, PopupPool)
    this.tweens.update(realDt);
    this.popups.update(realDt);

    const isPortrait = window.innerWidth < window.innerHeight;
    const camZ = isPortrait ? 14.0 : 11.4;
    const camY = isPortrait ? 4.4 : 3.6;
    const lookAhead = isPortrait ? 2.1 : 3.3;

    // Monotonic smooth camera follow: never yanks backward cleanly on bumps!
    this.camFollowX = THREE.MathUtils.lerp(this.camFollowX, Math.max(this.camFollowX - 0.5, this.punchPos.x), 0.14);
    this.camera.position.set(this.camFollowX + lookAhead, camY + this.punchPos.y * 0.25, camZ);
    this.camera.lookAt(this.camFollowX + lookAhead * 0.88, 1.35 + this.punchPos.y * 0.2, 0);
    this.shakeRig.update(realDt, this.camera);

    // 8. Check Level Goal Reached!
    if (this.punchPos.x >= this.levelCfg.length && !this.levelCleared) {
      this.levelCleared = true;
      this.setPaused(true);
      if (isWinter) {
        this.callbacks.onWinterComplete();
      } else {
        this.audio.playLevelClear();
        const totalFruits = Math.max(1, this.levelCfg.collectibleCount);
        const ratio =
          (this.stageFruits / totalFruits +
            Math.min(1, this.stageKnocks / Math.max(1, this.levelCfg.bullyCount))) /
          2;
        const stars = ratio >= 0.7 ? 3 : ratio >= 0.35 ? 2 : 1;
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
