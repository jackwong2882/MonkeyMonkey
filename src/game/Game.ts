import * as THREE from 'three';
import { PlushieChain } from './PlushieChain';
import { InputManager } from './InputManager';
import { AudioManager } from './AudioManager';

interface RendererLike {
  domElement: HTMLCanvasElement;
  setPixelRatio(value: number): void;
  setSize(width: number, height: number, updateStyle?: boolean): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
}

interface BullyMonkey {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  stunTimer: number;
  homeAngle: number;
  partedOffset: number;
}

interface LeafParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  active: boolean;
}

export interface TelemetryCallback {
  (fps: number, frameTimeMs: number): void;
}

/**
 * Core 3D Game Engine for 《衝呀！パンチくん》.
 * - Prefers WebGPURenderer with automatic WebGL 2 fallback.
 * - Direction B bold cel-shaded outline look + warm Direction A palette.
 * - Validates Funny (Verlet plushie whip), Hype (Orangutan Typhoon), and Touching (Winter Finale).
 */
export class PunchGame {
  private canvas: HTMLCanvasElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer!: RendererLike;
  public backendLabel = 'WebGL 2';

  private input: InputManager;
  private audio: AudioManager;

  // Entities
  private punchGroup!: THREE.Group;
  private punchPos = new THREE.Vector3(0, 0, 2);
  private punchVel = new THREE.Vector3();
  private punchFacing = 0;

  private plushieGroup!: THREE.Group;
  private plushieChain: PlushieChain;
  private leashLine!: THREE.Line;

  private rocks: { x: number; z: number; radius: number }[] = [];
  private bullies: BullyMonkey[] = [];
  private leafPool: LeafParticle[] = [];

  // Lighting & Atmosphere (for Winter Desaturation)
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private skyColorWarm = new THREE.Color(0x9bd7ff);
  private skyColorWinter = new THREE.Color(0xc8d2dc);
  private groundMat!: THREE.MeshToonMaterial;
  private groundColorWarm = new THREE.Color(0xc9b382);
  private groundColorWinter = new THREE.Color(0xb8c0c8);

  // Gameplay State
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

  // Winter Finale State
  private isWinter = false;
  private winterProgress = 0; // 0..1
  private winterTriggeredEnd = false;
  private onWinterComplete: () => void;

  // Telemetry
  private lastTime = 0;
  private fpsAccumTime = 0;
  private fpsFrames = 0;
  private onTelemetry: TelemetryCallback;

  // Auto-run steering angle
  private autoAngle = 0;

  // HUD Refs
  private courageFill = document.getElementById('courage-bar-fill')!;
  private couragePct = document.getElementById('courage-pct')!;
  private scoreBadge = document.getElementById('score-badge')!;
  private actBadge = document.getElementById('act-badge')!;
  private typhoonBtn = document.getElementById('btn-typhoon')!;
  private mainBtnTop = document.getElementById('main-btn-top')!;
  private mainBtnBottom = document.getElementById('main-btn-bottom')!;
  private speedLines = document.getElementById('speed-lines')!;
  private winterBanner = document.getElementById('winter-banner')!;
  private winterFill = document.getElementById('winter-progress-fill')!;
  private popupsLayer = document.getElementById('comic-popups')!;

  constructor(
    canvas: HTMLCanvasElement,
    input: InputManager,
    audio: AudioManager,
    onTelemetry: TelemetryCallback,
    onWinterComplete: () => void
  ) {
    this.canvas = canvas;
    this.input = input;
    this.audio = audio;
    this.onTelemetry = onTelemetry;
    this.onWinterComplete = onWinterComplete;

    this.scene = new THREE.Scene();
    this.scene.background = this.skyColorWarm.clone();
    this.scene.fog = new THREE.Fog(this.skyColorWarm.clone(), 22, 52);

    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
    this.plushieChain = new PlushieChain(this.punchPos);
  }

  public async init(): Promise<string> {
    this.renderer = await this.createRenderer();
    this.applyQualityAndResize();
    window.addEventListener('resize', () => this.applyQualityAndResize());

    this.buildLights();
    this.buildMonkeyMountain();
    this.buildPunchKun();
    this.buildOrangutanPlushie();
    this.buildBullyMonkeys();
    this.buildLeafPool();

    return this.backendLabel;
  }

  private async createRenderer(): Promise<RendererLike> {
    // Prefer WebGPURenderer when available, fallback cleanly to WebGL 2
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
        // Silent fallback to WebGL 2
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
    // Portrait pulls FOV slightly wider so Punch-kun + trailing plushie stay framed above lower controls
    this.camera.fov = isPortrait ? 58 : 48;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Helper: Direction B thick dark-brown toon outline */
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
    this.dirLight.position.set(10, 18, 12);
    this.scene.add(this.dirLight);
  }

  private buildMonkeyMountain(): void {
    // Main enclosure ground
    this.groundMat = new THREE.MeshToonMaterial({ color: this.groundColorWarm });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(24, 36), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);

    // Enclosure stone rim
    const rimMat = new THREE.MeshToonMaterial({ color: 0x8d7b68 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(23.5, 0.75, 8, 36), rimMat);
    rim.rotation.x = Math.PI / 2;
    this.addOutline(rim, 1.03);
    this.scene.add(rim);

    // Monkey mountain rocks (snagging hazards for the plushie!)
    const rockCoords = [
      { x: -5.5, z: -3.5, r: 1.5 },
      { x: 5.8, z: -4.2, r: 1.7 },
      { x: -6.2, z: 5.0, r: 1.4 },
      { x: 6.4, z: 4.5, r: 1.6 },
      { x: 0, z: -8.5, r: 2.3 },
    ];
    const rockMat = new THREE.MeshToonMaterial({ color: 0xa4907c });
    for (const rc of rockCoords) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rc.r, 0), rockMat);
      rock.position.set(rc.x, rc.r * 0.55, rc.z);
      rock.scale.set(1.1, 0.78, 1.0);
      this.addOutline(rock, 1.06);
      this.scene.add(rock);
      this.rocks.push({ x: rc.x, z: rc.z, radius: rc.r });
    }

    // Stylized trees around Monkey Mountain
    const trunkMat = new THREE.MeshToonMaterial({ color: 0x6f4e37 });
    const leafMat = new THREE.MeshToonMaterial({ color: 0x7cb518 });
    const treePositions = [
      [-13, -12],
      [13, -11],
      [-14, 9],
      [14, 10],
      [0, -16],
    ];
    for (const [tx, tz] of treePositions) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.8, 7), trunkMat);
      trunk.position.set(tx, 1.4, tz);
      this.addOutline(trunk, 1.07);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 0), leafMat);
      crown.position.set(tx, 3.6, tz);
      this.addOutline(crown, 1.06);
      this.scene.add(trunk, crown);
    }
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
    face.position.set(0, 1.15, 0.16);
    face.scale.set(1, 0.9, 0.7);

    // Cute shonen red bandana
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 12), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.88;
    this.addOutline(scarf, 1.08);

    this.punchGroup.add(body, head, face, scarf);
    this.punchGroup.position.copy(this.punchPos);
    this.scene.add(this.punchGroup);
  }

  private buildOrangutanPlushie(): void {
    this.plushieGroup = new THREE.Group();
    const orangeMat = new THREE.MeshToonMaterial({ color: 0xe86a24 });
    const bellyMat = new THREE.MeshToonMaterial({ color: 0xf4c095 });

    // Oversized plushie — noticeably larger than Punch-kun!
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.74, 14, 12), orangeMat);
    torso.scale.set(1.05, 1.18, 0.9);
    this.addOutline(torso, 1.07);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), orangeMat);
    head.position.set(0, 0.85, 0.12);
    this.addOutline(head, 1.07);

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), bellyMat);
    muzzle.position.set(0, 0.78, 0.42);
    muzzle.scale.set(1.1, 0.85, 0.75);

    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.75, 4, 8), orangeMat);
    armL.position.set(-0.72, 0.25, 0.1);
    armL.rotation.z = 0.55;
    this.addOutline(armL, 1.08);

    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.75, 4, 8), orangeMat);
    armR.position.set(0.72, 0.25, 0.1);
    armR.rotation.z = -0.55;
    this.addOutline(armR, 1.08);

    this.plushieGroup.add(torso, head, muzzle, armL, armR);
    this.scene.add(this.plushieGroup);

    // Visual arm-drag tether line
    const lineGeo = new THREE.BufferGeometry().setFromPoints(this.plushieChain.nodes.map((n) => n.pos));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x3a2318 });
    this.leashLine = new THREE.Line(lineGeo, lineMat);
    this.scene.add(this.leashLine);
  }

  private buildBullyMonkeys(): void {
    const furMat = new THREE.MeshToonMaterial({ color: 0x7a6558 });
    const faceMat = new THREE.MeshToonMaterial({ color: 0xf2a29b });
    const count = 6;

    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), furMat);
      body.scale.set(1, 1.2, 0.9);
      body.position.y = 0.65;
      this.addOutline(body, 1.08);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), furMat);
      head.position.y = 1.38;
      this.addOutline(head, 1.08);

      const face = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), faceMat);
      face.position.set(0, 1.35, 0.2);

      g.add(body, head, face);
      const angle = (i / count) * Math.PI * 2;
      const pos = new THREE.Vector3(Math.cos(angle) * 9.5, 0, Math.sin(angle) * 9.5);
      g.position.copy(pos);
      this.scene.add(g);

      this.bullies.push({
        mesh: g,
        pos,
        vel: new THREE.Vector3(),
        stunTimer: 0,
        homeAngle: angle,
        partedOffset: 0,
      });
    }
  }

  private buildLeafPool(): void {
    const leafGeo = new THREE.PlaneGeometry(0.32, 0.18);
    const leafMat = new THREE.MeshBasicMaterial({ color: 0xf4a261, side: THREE.DoubleSide });
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(leafGeo, leafMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.leafPool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        active: false,
      });
    }
  }

  private spawnLeaves(origin: THREE.Vector3, count: number): void {
    let spawned = 0;
    for (const p of this.leafPool) {
      if (p.active) continue;
      p.active = true;
      p.life = 0.65 + Math.random() * 0.4;
      p.mesh.visible = true;
      p.mesh.position.copy(origin).add(new THREE.Vector3(0, 0.6, 0));
      p.vel.set((Math.random() - 0.5) * 8, 2.5 + Math.random() * 4, (Math.random() - 0.5) * 8);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnComicPopup(text: string, worldPos: THREE.Vector3): void {
    const projected = worldPos.clone().add(new THREE.Vector3(0, 1.6, 0)).project(this.camera);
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

  public start(): void {
    this.running = true;
    this.paused = false;
    this.resetRun();
    this.lastTime = performance.now();
    this.audio.setMode('normal');
    requestAnimationFrame((t) => this.loop(t));
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.audio.setMode('paused');
    } else {
      this.audio.setMode(this.isWinter ? 'winter' : this.typhoonTimer > 0 ? 'typhoon' : 'normal');
      this.lastTime = performance.now();
    }
  }

  public resetRun(): void {
    this.isWinter = false;
    this.winterProgress = 0;
    this.winterTriggeredEnd = false;
    this.courage = 0;
    this.knockCount = 0;
    this.typhoonTimer = 0;
    this.punchPos.set(0, 0, 2);
    this.punchVel.set(0, 0, 0);
    this.plushieChain.reset(this.punchPos);

    this.scene.background = this.skyColorWarm.clone();
    (this.scene.fog as THREE.Fog).color.copy(this.skyColorWarm);
    this.groundMat.color.copy(this.groundColorWarm);
    this.actBadge.textContent = '猴山日常';
    this.mainBtnTop.textContent = '短按：甩公仔';
    this.mainBtnBottom.textContent = '長按：攬實集氣';
    this.winterBanner.classList.add('hidden');
    this.speedLines.classList.add('hidden');
    this.updateHUD();
  }

  public enterWinterFinale(): void {
    this.isWinter = true;
    this.winterProgress = 0;
    this.winterTriggeredEnd = false;
    this.typhoonTimer = 0;
    this.speedLines.classList.add('hidden');
    this.typhoonBtn.classList.add('hidden');
    this.mainBtnTop.textContent = '按住：攬實公仔';
    this.mainBtnBottom.textContent = '陪パンチくん走完最後幾步';
    this.winterBanner.classList.remove('hidden');
    this.actBadge.textContent = '❄️ 冬季終章';
    this.audio.setMode('winter');
  }

  private loop(now: number): void {
    if (!this.running) return;
    requestAnimationFrame((t) => this.loop(t));

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;

    // Telemetry updated every 0.5s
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
    const inp = this.input.sample();
    if (this.whipCooldown > 0) this.whipCooldown -= dt;

    // 1. Movement & Winter Slowdown
    if (this.isWinter) {
      // Desaturate environment gradually
      const fade = Math.min(1, this.winterProgress * 1.15);
      (this.scene.background as THREE.Color).lerpColors(this.skyColorWarm, this.skyColorWinter, fade);
      (this.scene.fog as THREE.Fog).color.copy(this.scene.background as THREE.Color);
      this.groundMat.color.lerpColors(this.groundColorWarm, this.groundColorWinter, fade);

      const slowSpeed = THREE.MathUtils.lerp(3.2, 1.35, this.winterProgress);
      if (inp.isHugging) {
        this.winterProgress = Math.min(1, this.winterProgress + dt * 0.22);
        this.winterFill.style.width = `${Math.round(this.winterProgress * 100)}%`;
        this.punchPos.z -= slowSpeed * dt * 0.7;
        this.punchPos.x += inp.moveX * slowSpeed * dt * 0.4;
        this.punchFacing = Math.PI;
        if (this.winterProgress >= 1 && !this.winterTriggeredEnd) {
          this.winterTriggeredEnd = true;
          this.setPaused(true);
          this.onWinterComplete();
        }
      }
    } else {
      const baseSpeed = this.typhoonTimer > 0 ? 9.4 : inp.isHugging ? 1.8 : 7.0;
      let moveDirX = inp.moveX;
      let moveDirZ = inp.moveZ;

      if (!inp.hasManualMove) {
        // Option 1: Smart auto-run around Monkey Mountain so 1-thumb play needs zero steering
        this.autoAngle += dt * (inp.isHugging ? 0.25 : 0.78);
        const targetX = Math.cos(this.autoAngle) * 10.5;
        const targetZ = Math.sin(this.autoAngle * 0.85) * 9.5;
        let dx = targetX - this.punchPos.x;
        let dz = targetZ - this.punchPos.z;

        // Avoid rocks smoothly
        for (const r of this.rocks) {
          const rx = this.punchPos.x - r.x;
          const rz = this.punchPos.z - r.z;
          const distSq = rx * rx + rz * rz;
          const avoidR = r.radius + 1.8;
          if (distSq < avoidR * avoidR && distSq > 0.001) {
            const d = Math.sqrt(distSq);
            dx += (rx / d) * 4.5;
            dz += (rz / d) * 4.5;
          }
        }

        const len = Math.hypot(dx, dz) || 1;
        moveDirX = dx / len;
        moveDirZ = dz / len;
      }

      const targetVx = moveDirX * baseSpeed;
      const targetVz = moveDirZ * baseSpeed;
      this.punchVel.x = THREE.MathUtils.lerp(this.punchVel.x, targetVx, 0.22);
      this.punchVel.z = THREE.MathUtils.lerp(this.punchVel.z, targetVz, 0.22);
      this.punchPos.x += this.punchVel.x * dt;
      this.punchPos.z += this.punchVel.z * dt;

      if (Math.hypot(this.punchVel.x, this.punchVel.z) > 0.35) {
        this.punchFacing = Math.atan2(this.punchVel.x, this.punchVel.z);
      }

      // Whip Plushie (tap) -> snappy drift-turn + centrifugal plushie fling!
      if (inp.whipTriggered && this.whipCooldown <= 0) {
        this.whipCooldown = 0.36;
        this.autoAngle += 1.35;
        const whipDir = new THREE.Vector3(Math.sin(this.punchFacing + 0.8), 0.18, Math.cos(this.punchFacing + 0.8));
        this.plushieChain.applyWhipImpulse(whipDir.multiplyScalar(0.68));
        this.audio.playWhip();
      }

      // Hug Plushie (hold) -> charge #がんばれパンチ
      if (inp.isHugging && this.typhoonTimer <= 0) {
        this.courage = Math.min(100, this.courage + dt * 36);
        this.hugTickTimer += dt;
        if (this.hugTickTimer > 0.35) {
          this.hugTickTimer = 0;
          this.audio.playHugPulse();
        }
      }

      // Trigger Orangutan Typhoon!
      if (inp.typhoonTriggered && this.courage >= 100 && this.typhoonTimer <= 0) {
        this.courage = 0;
        this.typhoonTimer = 5.0;
        this.speedLines.classList.remove('hidden');
        this.audio.playTyphoonStart();
        this.audio.setMode('typhoon');
        this.spawnComicPopup('猩猩大風車!!', this.punchPos);
      }

      if (this.typhoonTimer > 0) {
        this.typhoonTimer -= dt;
        this.typhoonAngle += dt * 16;
        this.punchGroup.rotation.y = this.typhoonAngle;
        if (Math.random() < 0.45) this.spawnLeaves(this.punchPos, 2);
        if (this.typhoonTimer <= 0) {
          this.speedLines.classList.add('hidden');
          this.audio.setMode('normal');
        }
      } else {
        this.punchGroup.rotation.y = this.punchFacing;
      }
    }

    // Clamp to Monkey Mountain arena
    const distFromCenter = Math.hypot(this.punchPos.x, this.punchPos.z);
    if (distFromCenter > 21.5) {
      const s = 21.5 / distFromCenter;
      this.punchPos.x *= s;
      this.punchPos.z *= s;
    }

    // Squash & stretch bounce while running
    const speedMag = Math.hypot(this.punchVel.x, this.punchVel.z);
    this.punchGroup.position.set(
      this.punchPos.x,
      Math.abs(Math.sin(performance.now() * 0.014)) * (speedMag > 0.5 ? 0.14 : 0),
      this.punchPos.z
    );

    // 2. Update Verlet Plushie Chain
    const anchor = this.punchPos.clone().add(new THREE.Vector3(0, 0.55, 0));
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

    // 3. Update Bully Monkeys & Plushie Slap Collision
    const plushieSpeed = this.plushieChain.getSpeed();
    for (const b of this.bullies) {
      if (this.isWinter) {
        // Monkeys quietly part the way in Winter Finale
        const side = b.pos.x >= this.punchPos.x ? 1 : -1;
        b.partedOffset = THREE.MathUtils.lerp(b.partedOffset, side * 4.5 * this.winterProgress, 0.08);
        b.mesh.position.set(b.pos.x + b.partedOffset, 0, b.pos.z);
        b.mesh.lookAt(this.punchPos.x, 0, this.punchPos.z);
        continue;
      }

      if (b.stunTimer > 0) {
        b.stunTimer -= dt;
        b.pos.addScaledVector(b.vel, dt);
        b.vel.multiplyScalar(0.92);
        b.mesh.rotation.x += dt * 10;
      } else {
        b.mesh.rotation.x = 0;
        // Chase Punch-kun playfully/aggressively
        const toPunch = new THREE.Vector3().subVectors(this.punchPos, b.pos);
        const d = toPunch.length();
        if (d > 0.1) {
          toPunch.normalize();
          b.pos.addScaledVector(toPunch, 2.8 * dt);
          b.mesh.lookAt(this.punchPos.x, 0, this.punchPos.z);
        }
        // If cornering Punch-kun, help charge courage slightly faster when hugging
        if (d < 2.2 && inp.isHugging) {
          this.courage = Math.min(100, this.courage + dt * 24);
        }
      }

      // Check plushie smack!
      const hitDist = b.pos.distanceTo(plushHead);
      const isSwinging = plushieSpeed > 0.14 || this.typhoonTimer > 0 || this.whipCooldown > 0.15;
      if (hitDist < 1.65 && isSwinging && b.stunTimer <= 0) {
        const knockDir = new THREE.Vector3().subVectors(b.pos, this.punchPos).setY(0).normalize();
        b.vel.copy(knockDir).multiplyScalar(this.typhoonTimer > 0 ? 18 : 11);
        b.stunTimer = 1.3;
        this.knockCount++;
        this.courage = Math.min(100, this.courage + 18);
        this.screenShake = 0.22;
        this.audio.playPoofHit();
        this.spawnLeaves(b.pos, 6);
        this.spawnComicPopup(this.typhoonTimer > 0 ? 'ドカン!!' : '噗！', b.pos);
      }

      // Keep bullies in arena
      const bLen = Math.hypot(b.pos.x, b.pos.z);
      if (bLen > 21) {
        b.pos.multiplyScalar(21 / bLen);
      }
      b.mesh.position.set(b.pos.x, b.stunTimer > 0 ? Math.abs(Math.sin(b.stunTimer * 8)) * 0.8 : 0, b.pos.z);
    }

    // 4. Update Leaf Particles Pool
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

    // 5. Responsive Camera Follow (adjusts for portrait vs landscape)
    const isPortrait = window.innerWidth < window.innerHeight;
    const camDist = isPortrait ? 12.5 : 9.8;
    const camHeight = isPortrait ? 8.8 : 6.4;
    const targetCamPos = new THREE.Vector3(
      this.punchPos.x,
      camHeight,
      this.punchPos.z + camDist
    );

    if (this.screenShake > 0) {
      this.screenShake -= dt;
      targetCamPos.x += (Math.random() - 0.5) * 0.35;
      targetCamPos.y += (Math.random() - 0.5) * 0.35;
    }

    this.camera.position.lerp(targetCamPos, 0.12);
    this.camera.lookAt(this.punchPos.x, 0.8, this.punchPos.z - (isPortrait ? 1.4 : 0.4));

    this.updateHUD();
  }

  private updateHUD(): void {
    const pct = Math.round(this.courage);
    this.courageFill.style.width = `${pct}%`;
    this.couragePct.textContent = `${pct}%`;
    this.scoreBadge.textContent = `擊飛: ${this.knockCount}`;
    if (!this.isWinter && pct >= 100 && this.typhoonTimer <= 0) {
      this.typhoonBtn.classList.remove('hidden');
    } else {
      this.typhoonBtn.classList.add('hidden');
    }
  }
}
