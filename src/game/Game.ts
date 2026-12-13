import * as THREE from 'three';
import { PlushieChain } from './PlushieChain';
import { InputManager } from './InputManager';
import { AudioManager } from './AudioManager';
import { LEVELS, LevelConfig } from './Levels';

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
  isBoss: boolean;
  partedOffset: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  active: boolean;
}

export interface TelemetryCallback {
  (fps: number, frameTimeMs: number): void;
}

export interface LevelEventCallbacks {
  onLevelClear: (clearedLevelIndex: number) => void;
  onWinterComplete: () => void;
}

/**
 * 2.5D Side-Scrolling 3D Game Engine for 《衝呀！パンチくん》.
 * - Levels 1-4: Warm Japanese cel-shaded manga look.
 * - Level 5: Shifts into "War for the Planet of the Apes" snowy cinematic atmosphere.
 * - Genuine forward-arc plushie whip + cute macaque effort grunt SFX.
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
  private punchGroup!: THREE.Group;
  private punchPos = new THREE.Vector3(0, 0, 0);
  private punchVelY = 0;
  private isGrounded = true;

  private plushieGroup!: THREE.Group;
  private plushieChain: PlushieChain;
  private leashLine!: THREE.Line;

  // World & Level Objects
  private worldGroup = new THREE.Group();
  private rocks: RockObstacle[] = [];
  private bullies: BullyMonkey[] = [];
  private leafPool: ParticleItem[] = [];
  private snowPool: ParticleItem[] = [];
  private groundMat!: THREE.MeshToonMaterial;

  // Lighting
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;

  // Level & Gameplay State
  private currentLevelIdx = 0;
  private levelCfg: LevelConfig = LEVELS[0];
  private running = false;
  private paused = false;
  private qualityHigh = true;

  private courage = 0; // 0..100
  private knockCount = 0;
  private typhoonTimer = 0;
  private typhoonAngle = 0;
  private whipCooldown = 0;
  private hugTickTimer = 0;
  private screenShake = 0;
  private stumbleTimer = 0;
  private levelCleared = false;

  // Telemetry
  private lastTime = 0;
  private fpsAccumTime = 0;
  private fpsFrames = 0;
  private onTelemetry: TelemetryCallback;

  // HUD Refs
  private courageFill = document.getElementById('courage-bar-fill')!;
  private couragePct = document.getElementById('courage-pct')!;
  private scoreBadge = document.getElementById('score-badge')!;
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
    this.buildPunchKun();
    this.buildOrangutanPlushie();
    this.buildParticlePools();
    this.loadLevel(0);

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
    // Wider FOV in portrait so Punch-kun + trailing plushie + upcoming enemies stay clearly visible
    this.camera.fov = isPortrait ? 58 : 44;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  private addOutline(mesh: THREE.Mesh, thickness = 1.07): void {
    const outlineMat = new THREE.MeshBasicMaterial({
      color: 0x3a2318,
      side: THREE.BackSide,
    });
    const outline = new THREE.Mesh(mesh.geometry, outlineMat);
    outline.scale.setScalar(thickness);
    mesh.add(outline);
  }

  private buildLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x8d6e63, 1.05);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
    this.dirLight.position.set(12, 20, 14);
    this.scene.add(this.dirLight);
  }

  private buildPunchKun(): void {
    this.punchGroup = new THREE.Group();
    const furMat = new THREE.MeshToonMaterial({ color: 0x9c7a5c });
    const faceMat = new THREE.MeshToonMaterial({ color: 0xffcfb3 });
    const scarfMat = new THREE.MeshToonMaterial({ color: 0xe63946 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), furMat);
    body.scale.set(0.95, 1.15, 0.85);
    body.position.y = 0.55;
    this.addOutline(body, 1.09);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), furMat);
    head.position.y = 1.18;
    this.addOutline(head, 1.09);

    const face = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), faceMat);
    face.position.set(0.16, 1.15, 0);
    face.scale.set(0.7, 0.9, 1);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 12), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.88;
    this.addOutline(scarf, 1.08);

    this.punchGroup.add(body, head, face, scarf);
    this.scene.add(this.punchGroup);
  }

  private buildOrangutanPlushie(): void {
    this.plushieGroup = new THREE.Group();
    const orangeMat = new THREE.MeshToonMaterial({ color: 0xe86a24 });
    const bellyMat = new THREE.MeshToonMaterial({ color: 0xf4c095 });

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 12), orangeMat);
    torso.scale.set(1.05, 1.18, 0.9);
    this.addOutline(torso, 1.07);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 12), orangeMat);
    head.position.set(0, 0.82, 0.12);
    this.addOutline(head, 1.07);

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), bellyMat);
    muzzle.position.set(0.22, 0.76, 0.35);
    muzzle.scale.set(0.85, 0.85, 0.85);

    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.72, 4, 8), orangeMat);
    armL.position.set(0, 0.25, -0.68);
    armL.rotation.x = 0.55;
    this.addOutline(armL, 1.08);

    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.72, 4, 8), orangeMat);
    armR.position.set(0, 0.25, 0.68);
    armR.rotation.x = -0.55;
    this.addOutline(armR, 1.08);

    this.plushieGroup.add(torso, head, muzzle, armL, armR);
    this.scene.add(this.plushieGroup);

    const lineGeo = new THREE.BufferGeometry().setFromPoints(this.plushieChain.nodes.map((n) => n.pos));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x3a2318 });
    this.leashLine = new THREE.Line(lineGeo, lineMat);
    this.scene.add(this.leashLine);
  }

  private buildParticlePools(): void {
    const leafGeo = new THREE.PlaneGeometry(0.32, 0.18);
    const leafMat = new THREE.MeshBasicMaterial({ color: 0xf4a261, side: THREE.DoubleSide });
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(leafGeo, leafMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.leafPool.push({ mesh, vel: new THREE.Vector3(), life: 0, active: false });
    }

    const snowGeo = new THREE.SphereGeometry(0.09, 6, 6);
    const snowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 60; i++) {
      const mesh = new THREE.Mesh(snowGeo, snowMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.snowPool.push({ mesh, vel: new THREE.Vector3(), life: 0, active: false });
    }
  }

  public loadLevel(index: number): void {
    this.currentLevelIdx = Math.max(0, Math.min(index, LEVELS.length - 1));
    this.levelCfg = LEVELS[this.currentLevelIdx];

    // Clear previous world objects
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.rocks = [];
    this.bullies = [];
    this.levelCleared = false;
    this.typhoonTimer = 0;
    this.stumbleTimer = 0;
    this.punchPos.set(0, 0, 0);
    this.punchVelY = 0;
    this.isGrounded = true;
    this.plushieChain.reset(this.punchPos);

    // Atmosphere & Lighting
    const isWinter = !!this.levelCfg.isWinter;
    const sky = new THREE.Color(this.levelCfg.skyColor);
    this.scene.background = sky.clone();
    this.scene.fog = new THREE.Fog(sky.clone(), isWinter ? 12 : 22, isWinter ? 38 : 58);

    if (isWinter) {
      // War for the Planet of the Apes cold cinematic lighting & letterbox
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
      this.audio.setMode('winter');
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
      this.audio.setMode('normal');
    }

    // 2.5D Track Ground & Backdrop
    const trackLen = this.levelCfg.length + 30;
    this.groundMat = new THREE.MeshToonMaterial({ color: this.levelCfg.groundColor });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(trackLen, 1, 14), this.groundMat);
    ground.position.set(trackLen / 2 - 10, -0.5, 0);
    this.worldGroup.add(ground);

    // Background trees / cliffs along Z = -4.5
    const trunkMat = new THREE.MeshToonMaterial({ color: isWinter ? 0x4a4e54 : 0x6f4e37 });
    const leafMat = new THREE.MeshToonMaterial({
      color: isWinter ? 0xcbd5e1 : this.levelCfg.id === 4 ? 0xe76f51 : 0x7cb518,
    });
    for (let x = -4; x < this.levelCfg.length + 14; x += 9) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 3.2, 7), trunkMat);
      trunk.position.set(x, 1.6, -4.5);
      this.addOutline(trunk, 1.06);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 0), leafMat);
      crown.position.set(x, 3.8, -4.5);
      this.addOutline(crown, 1.05);
      this.worldGroup.add(trunk, crown);
    }

    // Finish Goal Arch at x = levelCfg.length
    const postMat = new THREE.MeshToonMaterial({ color: isWinter ? 0xdbeafe : 0xffbe0b });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.2, 8), postMat);
    postL.position.set(this.levelCfg.length, 2.1, -2.2);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.2, 8), postMat);
    postR.position.set(this.levelCfg.length, 2.1, 2.2);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 4.8), postMat);
    banner.position.set(this.levelCfg.length, 4.1, 0);
    this.addOutline(banner, 1.05);
    this.worldGroup.add(postL, postR, banner);

    // Rocks along the 2.5D path
    const rockMat = new THREE.MeshToonMaterial({ color: 0x9b8977 });
    for (let i = 0; i < this.levelCfg.rockCount; i++) {
      const rx = 14 + (i * (this.levelCfg.length - 20)) / Math.max(1, this.levelCfg.rockCount);
      const r = 0.85 + (i % 2) * 0.25;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
      rock.position.set(rx, r * 0.5, 0);
      this.addOutline(rock, 1.07);
      this.worldGroup.add(rock);
      this.rocks.push({ mesh: rock, x: rx, radius: r });
    }

    // Bully Monkeys (or Silent Respectful Troop in Level 5)
    const furMat = new THREE.MeshToonMaterial({ color: isWinter ? 0x5c6470 : 0x7a6558 });
    const faceMat = new THREE.MeshToonMaterial({ color: isWinter ? 0xcbd5e1 : 0xf2a29b });
    for (let i = 0; i < this.levelCfg.bullyCount; i++) {
      const bx = 12 + (i * (this.levelCfg.length - 16)) / Math.max(1, this.levelCfg.bullyCount);
      const isBoss = !!this.levelCfg.hasBoss && i === this.levelCfg.bullyCount - 1;
      const scale = isBoss ? 1.55 : 1.0;

      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.55 * scale, 12, 10), furMat);
      body.scale.set(1, 1.2, 0.9);
      body.position.y = 0.65 * scale;
      this.addOutline(body, 1.08);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.4 * scale, 12, 10), furMat);
      head.position.y = 1.35 * scale;
      this.addOutline(head, 1.08);

      const face = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 10, 8), faceMat);
      face.position.set(-0.2 * scale, 1.32 * scale, 0);

      g.add(body, head, face);
      const zPos = isWinter ? (i % 2 === 0 ? -1.4 : 1.4) : 0;
      const pos = new THREE.Vector3(bx, 0, zPos);
      g.position.copy(pos);
      this.worldGroup.add(g);

      this.bullies.push({
        mesh: g,
        pos,
        vel: new THREE.Vector3(),
        stunTimer: 0,
        hp: isBoss ? 3 : 1,
        isBoss,
        partedOffset: 0,
      });
    }

    this.actBadge.textContent = this.levelCfg.title;
    this.speedLines.classList.add('hidden');
    this.updateHUD();
  }

  private spawnLeaves(origin: THREE.Vector3, count: number): void {
    let spawned = 0;
    for (const p of this.leafPool) {
      if (p.active) continue;
      p.active = true;
      p.life = 0.65 + Math.random() * 0.4;
      p.mesh.visible = true;
      p.mesh.position.copy(origin).add(new THREE.Vector3(0, 0.7, 0));
      p.vel.set((Math.random() - 0.5) * 7, 2.5 + Math.random() * 4, (Math.random() - 0.5) * 4);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnComicPopup(text: string, worldPos: THREE.Vector3): void {
    const projected = worldPos.clone().add(new THREE.Vector3(0, 1.8, 0)).project(this.camera);
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;

    const el = document.createElement('div');
    el.className = 'comic-pop';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.popupsLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 650);
  }

  public start(levelIdx = 0): void {
    this.running = true;
    this.paused = false;
    this.courage = 0;
    this.knockCount = 0;
    this.loadLevel(levelIdx);
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.audio.setMode('paused');
    } else {
      this.audio.setMode(this.levelCfg.isWinter ? 'winter' : this.typhoonTimer > 0 ? 'typhoon' : 'normal');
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

    if (this.paused) return;

    const dt = Math.min(rawDt, 0.05);
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number): void {
    if (this.levelCleared) return;
    const inp = this.input.sample();
    if (this.whipCooldown > 0) this.whipCooldown -= dt;
    if (this.stumbleTimer > 0) this.stumbleTimer -= dt;

    const isWinter = !!this.levelCfg.isWinter;
    const progress = Math.min(1, Math.max(0, this.punchPos.x / this.levelCfg.length));

    // 1. Movement (2.5D Side-Scrolling +X)
    if (isWinter) {
      // War for the Planet of the Apes gradual slowdown & desaturation
      const slowSpeed = THREE.MathUtils.lerp(2.9, 1.15, progress);
      if (inp.isHugging) {
        this.punchPos.x += slowSpeed * dt;
      }
      this.winterFill.style.width = `${Math.round(progress * 100)}%`;

      // Falling snow particles
      if (Math.random() < 0.65) {
        for (const s of this.snowPool) {
          if (!s.active) {
            s.active = true;
            s.life = 2.5;
            s.mesh.visible = true;
            s.mesh.position.set(this.punchPos.x + (Math.random() - 0.3) * 20, 9, (Math.random() - 0.5) * 8);
            s.vel.set(-1.2, -2.4 - Math.random(), 0);
            break;
          }
        }
      }
    } else {
      const speed =
        this.stumbleTimer > 0
          ? 1.5
          : this.typhoonTimer > 0
          ? this.levelCfg.runSpeed * 1.35
          : inp.isHugging
          ? 1.4
          : this.levelCfg.runSpeed;
      this.punchPos.x += speed * dt;

      // Jump
      if (inp.jumpTriggered && this.isGrounded) {
        this.punchVelY = 10.8;
        this.isGrounded = false;
        this.audio.playJump();
      }

      if (!this.isGrounded) {
        this.punchPos.y += this.punchVelY * dt;
        this.punchVelY -= 26 * dt;
        if (this.punchPos.y <= 0) {
          this.punchPos.y = 0;
          this.punchVelY = 0;
          this.isGrounded = true;
        }
      }

      // Forward Whip Plushie (tap) -> genuinely arcs to FRONT (+X) with monkey effort SFX!
      if (inp.whipTriggered && this.whipCooldown <= 0) {
        this.whipCooldown = 0.42;
        this.plushieChain.triggerForwardWhip();
        this.audio.playWhip();
      }

      // Hug Plushie (hold) -> charge #がんばれパンチ
      if (inp.isHugging && this.typhoonTimer <= 0) {
        this.courage = Math.min(100, this.courage + dt * 38);
        this.hugTickTimer += dt;
        if (this.hugTickTimer > 0.35) {
          this.hugTickTimer = 0;
          this.audio.playHugPulse();
        }
      }

      // Trigger Orangutan Typhoon!
      if (inp.typhoonTriggered && this.courage >= 100 && this.typhoonTimer <= 0) {
        this.courage = 0;
        this.typhoonTimer = 4.8;
        this.speedLines.classList.remove('hidden');
        this.audio.playTyphoonStart();
        this.audio.setMode('typhoon');
        this.spawnComicPopup('猩猩大風車!!', this.punchPos);
      }

      if (this.typhoonTimer > 0) {
        this.typhoonTimer -= dt;
        this.typhoonAngle += dt * 18;
        this.punchGroup.rotation.y = this.typhoonAngle;
        if (Math.random() < 0.5) this.spawnLeaves(this.punchPos, 2);
        if (this.typhoonTimer <= 0) {
          this.speedLines.classList.add('hidden');
          this.audio.setMode('normal');
        }
      } else {
        this.punchGroup.rotation.y = 0;
      }

      // Rock collision (jump over them!)
      for (const r of this.rocks) {
        if (Math.abs(this.punchPos.x - r.x) < r.radius * 0.75 && this.punchPos.y < r.radius * 0.85) {
          if (this.stumbleTimer <= 0 && this.typhoonTimer <= 0) {
            this.stumbleTimer = 0.45;
            this.punchPos.x -= 1.2;
            this.screenShake = 0.16;
            this.spawnComicPopup('哎呀!', this.punchPos);
          }
        }
      }
    }

    // Bounce animation
    const bounceY =
      this.isGrounded && (!isWinter || inp.isHugging)
        ? Math.abs(Math.sin(performance.now() * (isWinter ? 0.007 : 0.015))) * (isWinter ? 0.06 : 0.14)
        : 0;
    this.punchGroup.position.set(this.punchPos.x, this.punchPos.y + bounceY, 0);

    // 2. Update Verlet Plushie Chain
    const anchor = this.punchPos.clone().add(new THREE.Vector3(0.15, 0.55, 0));
    this.plushieChain.update(
      dt,
      anchor,
      this.rocks,
      inp.isHugging,
      this.typhoonTimer > 0,
      this.typhoonAngle
    );

    const plushHead = this.plushieChain.getHeadPosition();
    const plushMid = this.plushieChain.getMidPosition();
    this.plushieGroup.position.copy(plushHead);
    this.plushieGroup.lookAt(plushMid.x, plushHead.y, plushMid.z);
    this.leashLine.geometry.setFromPoints(this.plushieChain.nodes.map((n) => n.pos));

    // 3. Update Bully Monkeys & Forward Plushie Smack
    const isAttacking = this.plushieChain.isWhipping() || this.typhoonTimer > 0;
    for (const b of this.bullies) {
      if (isWinter) {
        // Respectful silence: part further to the sides as Punch-kun passes
        if (this.punchPos.x > b.pos.x - 4) {
          const sign = b.pos.z >= 0 ? 1 : -1;
          b.partedOffset = THREE.MathUtils.lerp(b.partedOffset, sign * 2.2, 0.06);
          b.mesh.position.set(b.pos.x, 0, b.pos.z + b.partedOffset);
        }
        continue;
      }

      if (b.stunTimer > 0) {
        b.stunTimer -= dt;
        b.pos.addScaledVector(b.vel, dt);
        b.vel.multiplyScalar(0.92);
        b.mesh.rotation.z -= dt * 10;
      } else {
        b.mesh.rotation.z = 0;
        // Walk slowly toward Punch-kun when in view
        if (b.pos.x - this.punchPos.x < 12 && b.pos.x > this.punchPos.x - 3) {
          b.pos.x -= (b.isBoss ? 1.3 : 2.1) * dt;
        }
        // If touching Punch-kun without attacking -> gentle pushback + charge bonus if hugging
        if (Math.abs(b.pos.x - this.punchPos.x) < 1.1 && this.punchPos.y < 1.0 && !isAttacking) {
          if (inp.isHugging) {
            this.courage = Math.min(100, this.courage + dt * 32);
          } else if (this.stumbleTimer <= 0) {
            this.stumbleTimer = 0.4;
            this.punchPos.x -= 1.4;
            this.screenShake = 0.18;
          }
        }
      }

      // Check Plushie Forward Smack!
      const hitDist = b.pos.distanceTo(plushHead);
      if (hitDist < (b.isBoss ? 2.1 : 1.75) && isAttacking && b.stunTimer <= 0) {
        b.hp--;
        b.vel.set(this.typhoonTimer > 0 ? 18 : 13, 5.5, (Math.random() - 0.5) * 4);
        b.stunTimer = b.hp > 0 ? 0.55 : 2.0;
        this.knockCount++;
        this.courage = Math.min(100, this.courage + 22);
        this.screenShake = 0.22;
        this.audio.playPoofHit();
        this.spawnLeaves(b.pos, 6);
        this.spawnComicPopup(this.typhoonTimer > 0 ? 'ドカン!!' : '噗！', b.pos);
      }

      b.mesh.position.set(
        b.pos.x,
        b.stunTimer > 0 ? Math.max(0, Math.sin(b.stunTimer * 6) * 1.4) : 0,
        b.pos.z
      );
    }

    // 4. Update Particles
    for (const p of this.leafPool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 9.8 * dt;
      p.mesh.rotation.z += dt * 7;
    }

    for (const s of this.snowPool) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0 || s.mesh.position.y < 0) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.mesh.position.addScaledVector(s.vel, dt);
    }

    // 5. 2.5D Side-View Camera Follow
    const isPortrait = window.innerWidth < window.innerHeight;
    const camZ = isPortrait ? 13.5 : 11.2;
    const camY = isPortrait ? 4.4 : 3.6;
    const targetCamPos = new THREE.Vector3(this.punchPos.x + (isPortrait ? 2.0 : 3.2), camY, camZ);

    if (this.screenShake > 0) {
      this.screenShake -= dt;
      targetCamPos.x += (Math.random() - 0.5) * 0.32;
      targetCamPos.y += (Math.random() - 0.5) * 0.32;
    }

    this.camera.position.lerp(targetCamPos, 0.14);
    this.camera.lookAt(this.punchPos.x + (isPortrait ? 1.8 : 2.8), 1.3, 0);

    // 6. Check Level Goal Reached!
    if (this.punchPos.x >= this.levelCfg.length && !this.levelCleared) {
      this.levelCleared = true;
      this.setPaused(true);
      if (isWinter) {
        this.callbacks.onWinterComplete();
      } else {
        this.audio.playLevelClear();
        this.callbacks.onLevelClear(this.currentLevelIdx);
      }
    }

    this.updateHUD();
  }

  private updateHUD(): void {
    const pct = Math.round(this.courage);
    this.courageFill.style.width = `${pct}%`;
    this.couragePct.textContent = `${pct}%`;
    this.scoreBadge.textContent = `擊飛: ${this.knockCount}`;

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
