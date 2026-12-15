import * as THREE from 'three';
import {
  getContactShadowTexture,
  getPlushieFabricTexture,
  getToonGradientMap,
} from './ProceduralTextures';

const SHARED_OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x3a2318,
  side: THREE.BackSide,
});

export function toonMat(params: THREE.MeshToonMaterialParameters): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    ...params,
    gradientMap: getToonGradientMap(),
  });
}

export function addToonOutline(mesh: THREE.Mesh, thickness = 1.07): void {
  const outline = new THREE.Mesh(mesh.geometry, SHARED_OUTLINE_MAT);
  outline.scale.setScalar(thickness);
  mesh.add(outline);
}

export function createContactShadow(radius = 0.7): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 1.4), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  return disc;
}

export interface PunchRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  tail: THREE.Mesh;
  scarfTail: THREE.Mesh;
}

export function createPunchRig(): PunchRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  root.add(bodyGroup);

  const furMat = toonMat({ color: 0xa27e5f });
  const faceMat = toonMat({ color: 0xffcfb3 });
  const earInnerMat = toonMat({ color: 0xff9f9f });
  const scarfMat = toonMat({ color: 0xe63946 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1815 });
  const eyeHighlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff758f });

  // Sculpted Torso + Pelvis
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.34, 6, 12), furMat);
  torso.scale.set(0.95, 1.0, 0.88);
  torso.position.y = 0.62;
  addToonOutline(torso, 1.09);
  bodyGroup.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), faceMat);
  belly.scale.set(0.7, 0.95, 0.78);
  belly.position.set(0.14, 0.6, 0);
  bodyGroup.add(belly);

  // Head Group with hair tufts, big anime eyes, nose & smile
  headGroup.position.set(0.03, 1.2, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), furMat);
  addToonOutline(head, 1.09);
  headGroup.add(head);

  // Signature anime monkey hair tufts
  for (const [tx, ty, tz, rz] of [
    [-0.06, 0.4, 0, 0.3],
    [0.08, 0.38, 0.08, -0.35],
    [-0.14, 0.34, -0.06, 0.6],
  ]) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 5), furMat);
    tuft.position.set(tx, ty, tz);
    tuft.rotation.z = rz;
    addToonOutline(tuft, 1.1);
    headGroup.add(tuft);
  }

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), faceMat);
  face.position.set(0.18, -0.04, 0);
  face.scale.set(0.72, 0.88, 1.02);
  headGroup.add(face);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), furMat);
    ear.position.set(-0.02, 0.04, side * 0.37);
    ear.scale.set(0.5, 1, 0.85);
    addToonOutline(ear, 1.12);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), earInnerMat);
    inner.position.set(0.02, 0.04, side * 0.39);
    inner.scale.set(0.45, 0.85, 0.7);
    headGroup.add(ear, inner);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), eyeMat);
    eye.position.set(0.36, 0.03, side * 0.13);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeHighlightMat);
    glint.position.set(0.41, 0.055, side * 0.14);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), blushMat);
    blush.scale.set(0.45, 0.6, 1);
    blush.position.set(0.34, -0.08, side * 0.19);
    headGroup.add(eye, glint, blush);
  }

  // Red shonen bandana + fluttering tail
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.085, 6, 14), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0.03, 0.92, 0);
  addToonOutline(scarf, 1.08);
  bodyGroup.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 6), scarfMat);
  scarfTail.rotation.z = Math.PI * 0.65;
  scarfTail.position.set(-0.34, 0.92, 0.06);
  addToonOutline(scarfTail, 1.1);
  bodyGroup.add(scarfTail);

  // Arms & Legs with rounded paws
  const limbGeo = new THREE.CapsuleGeometry(0.11, 0.3, 4, 8);
  const armL = new THREE.Mesh(limbGeo, furMat);
  armL.position.set(0.06, 0.72, -0.35);
  addToonOutline(armL, 1.11);

  const armR = new THREE.Mesh(limbGeo, furMat);
  armR.position.set(0.06, 0.72, 0.35);
  addToonOutline(armR, 1.11);

  const legL = new THREE.Mesh(limbGeo, furMat);
  legL.position.set(0, 0.24, -0.17);
  addToonOutline(legL, 1.11);

  const legR = new THREE.Mesh(limbGeo, furMat);
  legR.position.set(0, 0.24, 0.17);
  addToonOutline(legR, 1.11);

  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.52, 4, 6), furMat);
  tail.position.set(-0.38, 0.56, 0);
  tail.rotation.z = -0.8;
  addToonOutline(tail, 1.11);

  bodyGroup.add(armL, armR, legL, legR, tail);
  return { root, bodyGroup, headGroup, armL, armR, legL, legR, tail, scarfTail };
}

/**
 * Multi-part articulated IKEA Orangutan Plushie Rig driven by Verlet chain nodes!
 * Includes stretched arm tether mesh, floppy body + legs, and independent bobbing head.
 */
export interface PlushieRig {
  armBridge: THREE.Mesh;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  freeArm: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
}

export function createPlushieRig(scene: THREE.Scene): PlushieRig {
  const orangeMat = toonMat({
    color: 0xffffff,
    map: getPlushieFabricTexture(),
  });
  const bellyMat = toonMat({ color: 0xf4c095 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1815 });
  const eyeRingMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tagMat = new THREE.MeshBasicMaterial({ color: 0xf1faee });

  // Stretched fluffy plushie arm connecting Punch-kun's paw to the plushie body
  const armBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.95, 4, 8), orangeMat);
  addToonOutline(armBridge, 1.09);
  scene.add(armBridge);

  // Body + dangling legs + free arm
  const bodyGroup = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), orangeMat);
  torso.scale.set(1.05, 1.18, 0.9);
  addToonOutline(torso, 1.07);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 10), bellyMat);
  belly.position.set(0.24, -0.04, 0);
  belly.scale.set(0.66, 0.94, 0.85);

  const freeArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.72, 4, 8), orangeMat);
  freeArm.position.set(0.1, 0.22, 0.64);
  freeArm.rotation.x = -0.65;
  addToonOutline(freeArm, 1.08);

  const legGeo = new THREE.CapsuleGeometry(0.16, 0.52, 4, 8);
  const legL = new THREE.Mesh(legGeo, orangeMat);
  legL.position.set(-0.2, -0.58, -0.32);
  legL.rotation.z = 0.4;
  addToonOutline(legL, 1.08);

  const legR = new THREE.Mesh(legGeo, orangeMat);
  legR.position.set(-0.2, -0.58, 0.32);
  legR.rotation.z = 0.4;
  addToonOutline(legR, 1.08);

  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.14), tagMat);
  tag.position.set(-0.68, 0.1, 0.15);
  tag.rotation.z = 0.4;

  bodyGroup.add(torso, belly, freeArm, legL, legR, tag);
  scene.add(bodyGroup);

  // Independent plushie head (bobs & tilts ahead/behind body on inertia)
  const headGroup = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 12), orangeMat);
  addToonOutline(head, 1.07);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), bellyMat);
  muzzle.position.set(0.26, -0.06, 0);
  muzzle.scale.set(0.7, 0.86, 1.02);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), orangeMat);
    ear.position.set(0, 0.1, side * 0.48);
    ear.scale.set(0.5, 0.9, 0.8);
    addToonOutline(ear, 1.1);

    const ring = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), eyeRingMat);
    ring.position.set(0.45, 0.07, side * 0.14);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
    pupil.position.set(0.49, 0.07, side * 0.14);
    headGroup.add(ear, ring, pupil);
  }

  headGroup.add(head, muzzle);
  scene.add(headGroup);

  return { armBridge, bodyGroup, headGroup, freeArm, legL, legR };
}

export interface BullyMeshResult {
  group: THREE.Group;
  telegraphHalo: THREE.Mesh;
  bossPips: THREE.Mesh[];
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
}

export function createBullyMesh(isBoss: boolean, isWinter: boolean, isLeaper = false): BullyMeshResult {
  const scale = isBoss ? 1.72 : isLeaper ? 0.95 : 1.05;
  const furMat = toonMat({
    color: isWinter ? 0x5c6470 : isBoss ? 0x4b3329 : isLeaper ? 0x994d44 : 0x7a6558,
  });
  const faceMat = toonMat({
    color: isWinter ? 0xcbd5e1 : 0xf2a29b,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: isBoss ? 0xffbe0b : 0x1e1815 });
  const browMat = new THREE.MeshBasicMaterial({ color: 0x2b1810 });

  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4 * scale, 0.44 * scale, 6, 12), furMat);
  body.scale.set(1, 1.02, 0.9);
  body.position.y = 0.86 * scale;
  addToonOutline(body, 1.08);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.39 * scale, 12, 10), furMat);
  head.position.y = 1.56 * scale;
  addToonOutline(head, 1.08);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 10, 8), faceMat);
  face.position.set(-0.21 * scale, 1.53 * scale, 0);
  face.scale.set(0.75, 0.9, 1);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12 * scale, 8, 6), furMat);
    ear.position.set(0, 1.58 * scale, side * 0.36 * scale);
    ear.scale.set(0.5, 1, 0.85);
    addToonOutline(ear, 1.1);
    g.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.058 * scale, 8, 6), eyeMat);
    eye.position.set(-0.39 * scale, 1.59 * scale, side * 0.11 * scale);
    g.add(eye);

    if (!isWinter) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.05 * scale, 0.045 * scale, 0.15 * scale), browMat);
      brow.position.set(-0.4 * scale, 1.67 * scale, side * 0.11 * scale);
      brow.rotation.x = side * 0.45;
      g.add(brow);
    }
  }

  const armGeo = new THREE.CapsuleGeometry(0.12 * scale, 0.44 * scale, 4, 6);
  const armL = new THREE.Mesh(armGeo, furMat);
  armL.position.set(-0.08 * scale, 0.92 * scale, -0.46 * scale);
  armL.rotation.z = 0.35;
  addToonOutline(armL, 1.1);

  const armR = new THREE.Mesh(armGeo, furMat);
  armR.position.set(-0.08 * scale, 0.92 * scale, 0.46 * scale);
  armR.rotation.z = 0.35;
  addToonOutline(armR, 1.1);

  const legGeo = new THREE.CapsuleGeometry(0.12 * scale, 0.34 * scale, 4, 6);
  const legL = new THREE.Mesh(legGeo, furMat);
  legL.position.set(0, 0.3 * scale, -0.2 * scale);
  addToonOutline(legL, 1.1);

  const legR = new THREE.Mesh(legGeo, furMat);
  legR.position.set(0, 0.3 * scale, 0.2 * scale);
  addToonOutline(legR, 1.1);

  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.06 * scale, 0.56 * scale, 4, 6), furMat);
  tail.position.set(0.42 * scale, 0.78 * scale, 0);
  tail.rotation.z = 0.7;
  addToonOutline(tail, 1.1);
  g.add(armL, armR, legL, legR, tail);

  const bossPips: THREE.Mesh[] = [];
  if (isBoss) {
    const crownMat = toonMat({ color: 0xffbe0b });
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 5), crownMat);
    crest.position.set(0, 2.2 * scale, 0);
    addToonOutline(crest, 1.08);
    g.add(crest);

    // 3 glowing Boss HP pips above head
    for (let k = -1; k <= 1; k++) {
      const pip = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff595e })
      );
      pip.position.set(k * 0.46, 2.75 * scale, 0);
      addToonOutline(pip, 1.15);
      g.add(pip);
      bossPips.push(pip);
    }
  }

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xff595e,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const telegraphHalo = new THREE.Mesh(new THREE.RingGeometry(0.7 * scale, 0.98 * scale, 18), haloMat);
  telegraphHalo.rotation.x = -Math.PI / 2;
  telegraphHalo.position.y = 0.05;
  telegraphHalo.visible = false;
  g.add(telegraphHalo);

  g.add(body, head, face, createContactShadow(0.75 * scale));
  return { group: g, telegraphHalo, bossPips, armL, armR, legL, legR };
}

export function createBananaMesh(): THREE.Group {
  const g = new THREE.Group();
  const bananaMat = toonMat({ color: 0xffe14d });
  const tipMat = new THREE.MeshBasicMaterial({ color: 0x5c3a21 });
  const body = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.095, 6, 12, Math.PI * 0.75), bananaMat);
  body.rotation.z = -0.35;
  addToonOutline(body, 1.12);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), tipMat);
  tip.position.set(-0.24, 0.12, 0);
  g.add(body, tip);
  return g;
}

export function createOrangeMesh(): THREE.Group {
  const g = new THREE.Group();
  const orangeMat = toonMat({ color: 0xff9f1c });
  const leafMat = toonMat({ color: 0x7cb518 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), orangeMat);
  addToonOutline(sphere, 1.1);
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), leafMat);
  leaf.position.set(0.06, 0.28, 0);
  leaf.rotation.z = -0.5;
  g.add(sphere, leaf);
  return g;
}
