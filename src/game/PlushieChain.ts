import * as THREE from 'three';

export interface VerletNode {
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
}

/**
 * Lightweight 5-node Verlet spring-chain for the oversized IKEA orangutan plushie.
 * No heavy physics engine required; handles inertia, centrifugal whip, rock snags,
 * and ground clamping at 60fps on mobile.
 */
export class PlushieChain {
  public readonly nodes: VerletNode[] = [];
  public readonly segmentLength = 0.52;
  private readonly nodeCount = 5;
  private readonly gravity = -18;
  private readonly damping = 0.94;
  private readonly tmpDelta = new THREE.Vector3();

  constructor(startPos: THREE.Vector3) {
    for (let i = 0; i < this.nodeCount; i++) {
      const p = startPos.clone().add(new THREE.Vector3(0, 0.35, i * this.segmentLength));
      this.nodes.push({
        pos: p.clone(),
        prevPos: p.clone(),
      });
    }
  }

  public reset(anchorPos: THREE.Vector3): void {
    for (let i = 0; i < this.nodeCount; i++) {
      const p = anchorPos.clone().add(new THREE.Vector3(0, 0.35, i * this.segmentLength));
      this.nodes[i].pos.copy(p);
      this.nodes[i].prevPos.copy(p);
    }
  }

  public applyWhipImpulse(impulse: THREE.Vector3): void {
    // Apply strongest impulse to the plushie body (tail nodes) for comedic sling
    for (let i = 2; i < this.nodeCount; i++) {
      const weight = (i - 1) / (this.nodeCount - 1);
      this.nodes[i].prevPos.sub(this.tmpDelta.copy(impulse).multiplyScalar(weight));
    }
  }

  public update(
    dt: number,
    anchorPos: THREE.Vector3,
    rocks: { x: number; z: number; radius: number }[],
    isHugging: boolean,
    isTyphoon: boolean,
    typhoonAngle: number
  ): void {
    // 1. Pin node 0 to Punch-kun's paw
    this.nodes[0].pos.copy(anchorPos);
    this.nodes[0].prevPos.copy(anchorPos);

    // 2. Verlet integration for nodes 1..n-1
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
        // Pull plushie snugly toward Punch-kun's chest/front
        const target = anchorPos.clone().add(new THREE.Vector3(0, 0.25, 0));
        node.pos.lerp(target, 0.28);
      } else if (isTyphoon) {
        // Spin plushie horizontally in a wide arc!
        const r = i * 0.55;
        const targetX = anchorPos.x + Math.cos(typhoonAngle) * r;
        const targetZ = anchorPos.z + Math.sin(typhoonAngle) * r;
        node.pos.x = THREE.MathUtils.lerp(node.pos.x, targetX, 0.55);
        node.pos.z = THREE.MathUtils.lerp(node.pos.z, targetZ, 0.55);
        node.pos.y = THREE.MathUtils.lerp(node.pos.y, 0.65, 0.35);
      }
    }

    // 3. Distance constraints + ground & rock collisions (4 iterations)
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

      // Ground & rock snagging
      for (let i = 1; i < this.nodeCount; i++) {
        const node = this.nodes[i];
        const minY = i >= this.nodeCount - 2 ? 0.42 : 0.22;
        if (node.pos.y < minY) {
          node.pos.y = minY;
        }

        if (!isHugging) {
          for (const rock of rocks) {
            const dx = node.pos.x - rock.x;
            const dz = node.pos.z - rock.z;
            const dSq = dx * dx + dz * dz;
            const minR = rock.radius + 0.32;
            if (dSq < minR * minR && dSq > 0.0001) {
              const d = Math.sqrt(dSq);
              const push = (minR - d) / d;
              node.pos.x += dx * push;
              node.pos.z += dz * push;
            }
          }
        }
      }
    }
  }

  public getHeadPosition(): THREE.Vector3 {
    return this.nodes[this.nodeCount - 1].pos;
  }

  public getMidPosition(): THREE.Vector3 {
    return this.nodes[this.nodeCount - 2].pos;
  }

  public getSpeed(): number {
    const head = this.nodes[this.nodeCount - 1];
    return head.pos.distanceTo(head.prevPos);
  }
}
