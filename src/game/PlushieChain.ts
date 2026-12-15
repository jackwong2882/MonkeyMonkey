import * as THREE from 'three';

export interface VerletNode {
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
}

/**
 * Lightweight 5-node Verlet spring-chain for the oversized IKEA orangutan plushie.
 * Supports 2.5D side-scrolling drag (-X trail), genuine forward-arc whipping (+X fling),
 * comedic rock snagging, hugging, and 360-degree Orangutan Typhoon spinning.
 */
export class PlushieChain {
  public readonly nodes: VerletNode[] = [];
  public readonly segmentLength = 0.56;
  private readonly nodeCount = 5;
  private readonly gravity = -20;
  private readonly damping = 0.92;
  private readonly tmpDelta = new THREE.Vector3();

  private whipTimer = 0;
  private readonly whipDuration = 0.42;
  private snagCooldown = 0;

  constructor(startPos: THREE.Vector3) {
    for (let i = 0; i < this.nodeCount; i++) {
      const p = startPos.clone().add(new THREE.Vector3(-i * this.segmentLength, 0.4, 0));
      this.nodes.push({
        pos: p.clone(),
        prevPos: p.clone(),
      });
    }
  }

  public reset(anchorPos: THREE.Vector3): void {
    this.whipTimer = 0;
    this.snagCooldown = 0;
    for (let i = 0; i < this.nodeCount; i++) {
      const p = anchorPos.clone().add(new THREE.Vector3(-i * this.segmentLength, 0.4, 0));
      this.nodes[i].pos.copy(p);
      this.nodes[i].prevPos.copy(p);
    }
  }

  public triggerForwardWhip(): void {
    this.whipTimer = this.whipDuration;
  }

  public isWhipping(): boolean {
    return this.whipTimer > 0;
  }

  public getWhipProgress(): number {
    return this.whipTimer > 0 ? 1 - this.whipTimer / this.whipDuration : 0;
  }

  public update(
    dt: number,
    anchorPos: THREE.Vector3,
    rocks: { x: number; radius: number }[],
    isHugging: boolean,
    isTyphoon: boolean,
    typhoonAngle: number
  ): boolean {
    let snaggedThisFrame = false;
    if (this.whipTimer > 0) {
      this.whipTimer = Math.max(0, this.whipTimer - dt);
    }
    if (this.snagCooldown > 0) {
      this.snagCooldown = Math.max(0, this.snagCooldown - dt);
    }

    // 1. Pin node 0 to Punch-kun's paw
    this.nodes[0].pos.copy(anchorPos);
    this.nodes[0].prevPos.copy(anchorPos);

    // 2. Verlet integration + active forward whip / hug / typhoon
    const whipProgress = this.getWhipProgress();

    for (let i = 1; i < this.nodeCount; i++) {
      const node = this.nodes[i];
      const vx = (node.pos.x - node.prevPos.x) * this.damping;
      const vy = (node.pos.y - node.prevPos.y) * this.damping;
      const vz = (node.pos.z - node.prevPos.z) * this.damping;

      node.prevPos.copy(node.pos);
      node.pos.x += vx;
      node.pos.y += vy + this.gravity * dt * dt;
      node.pos.z += vz;

      if (isHugging) {
        const target = anchorPos.clone().add(new THREE.Vector3(0.32, 0.16, 0.18));
        node.pos.lerp(target, 0.36);
      } else if (isTyphoon) {
        const r = i * 0.72;
        const targetX = anchorPos.x + Math.cos(typhoonAngle) * r;
        const targetZ = anchorPos.z + Math.sin(typhoonAngle) * r;
        node.pos.x = THREE.MathUtils.lerp(node.pos.x, targetX, 0.65);
        node.pos.z = THREE.MathUtils.lerp(node.pos.z, targetZ, 0.65);
        node.pos.y = THREE.MathUtils.lerp(node.pos.y, anchorPos.y + 0.28, 0.38);
      } else if (this.whipTimer > 0) {
        // Swing from behind (-X) over the top (+Y) cleanly out to the FRONT (+X)!
        const arcAngle = THREE.MathUtils.lerp(Math.PI * 0.85, -Math.PI * 0.06, whipProgress);
        const reach = i * (this.segmentLength * 1.28);
        const targetX = anchorPos.x + Math.cos(arcAngle) * reach;
        const targetY = Math.max(0.45, anchorPos.y + Math.sin(arcAngle) * reach);
        node.pos.x = THREE.MathUtils.lerp(node.pos.x, targetX, 0.68);
        node.pos.y = THREE.MathUtils.lerp(node.pos.y, targetY, 0.68);
        node.pos.z = THREE.MathUtils.lerp(node.pos.z, 0, 0.5);
      }
    }

    // 3. Distance constraints + ground & rock snagging
    for (let iter = 0; iter < 4; iter++) {
      this.nodes[0].pos.copy(anchorPos);

      for (let i = 0; i < this.nodeCount - 1; i++) {
        const a = this.nodes[i];
        const b = this.nodes[i + 1];
        this.tmpDelta.subVectors(b.pos, a.pos);
        const dist = this.tmpDelta.length() || 0.0001;
        const diff = (dist - this.segmentLength) / dist;

        if (i === 0) {
          b.pos.addScaledVector(this.tmpDelta, -diff);
        } else {
          a.pos.addScaledVector(this.tmpDelta, diff * 0.45);
          b.pos.addScaledVector(this.tmpDelta, -diff * 0.55);
        }
      }

      for (let i = 1; i < this.nodeCount; i++) {
        const node = this.nodes[i];
        const minY = i >= this.nodeCount - 2 ? 0.45 : 0.24;
        if (node.pos.y < minY) {
          node.pos.y = minY;
        }

        // Rock snagging & rubber-band bounce when dragging behind
        if (!isHugging && this.whipTimer <= 0 && !isTyphoon) {
          for (const rock of rocks) {
            const dx = node.pos.x - rock.x;
            const minR = rock.radius + 0.35;
            if (Math.abs(dx) < minR && node.pos.y < rock.radius * 1.15) {
              node.pos.y = rock.radius * 1.15;
              if (i === this.nodeCount - 1 && this.snagCooldown <= 0) {
                this.snagCooldown = 1.1;
                snaggedThisFrame = true;
              }
            }
          }
        }
      }
    }

    return snaggedThisFrame;
  }

  public getHeadPosition(): THREE.Vector3 {
    return this.nodes[this.nodeCount - 1].pos;
  }

  public getMidPosition(): THREE.Vector3 {
    return this.nodes[this.nodeCount - 2].pos;
  }
}
