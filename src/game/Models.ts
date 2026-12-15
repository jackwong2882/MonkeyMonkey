import * as THREE from 'three';
import { getContactShadowTexture, getPlushieFabricTexture } from './ProceduralTextures';

const SHARED_OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x3a2318,
  side: THREE.BackSide,
});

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
  root.add(bodyGroup);

  const furMat = new THREE.MeshToonMaterial({ color: 0x9c7a5c });
  const faceMat = new THREE.MeshToonMaterial({ color: 0xffcfb3 });
  const earInnerMat = new THREE.MeshToonMaterial({ color: 0xffa8a8 });
  const scarfMat = new THREE.MeshToonMaterial({ color: 0xe63946 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1815 });
  const eyeHighlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff8fa3 });

  // Torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), furMat);
  torso.scale.set(0.95, 1.12, 0.85);
  torso.position.y = 0.62;
  addToonOutline(torso, 1.09);
  bodyGroup.add(torso);

  // Belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), faceMat);
  belly.scale.set(0.75, 0.95, 0.8);
  belly.position.set(0.16, 0.6, 0);
  bodyGroup.add(belly);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 12), furMat);
  head.position.set(0.03, 1.22, 0);
  addToonOutline(head, 1.09);
  bodyGroup.add(head);

  // Face muzzle
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), faceMat);
  face.position.set(0.2, 1.18, 0);
  face.scale.set(0.75, 0.9, 1.02);
  bodyGroup.add(face);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), furMat);
    ear.position.set(0.0, 1.24, side * 0.37);
    ear.scale.set(0.55, 1, 0.85);
    addToonOutline(ear, 1.12);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), earInnerMat);
    inner.position.set(0.04, 1.24, side * 0.39);
    inner.scale.set(0.45, 0.85, 0.7);
    bodyGroup.add(ear, inner);
  }

  // Shiny anime eyes + blush
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat);
    eye.position.set(0.38, 1.23, side * 0.13);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeHighlightMat);
    glint.position.set(0.42, 1.25, side * 0.14);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), blushMat);
    blush.scale.set(0.5, 0.6, 1);
    blush.position.set(0.36, 1.12, side * 0.19);
    bodyGroup.add(eye, glint, blush);
  }

  // Red shonen bandana + fluttering tail
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.085, 6, 14), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0.03, 0.92, 0);
  addToonOutline(scarf, 1.08);
  bodyGroup.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 6), scarfMat);
  scarfTail.rotation.z = Math.PI * 0.65;
  scarfTail.position.set(-0.34, 0.92, 0.05);
  addToonOutline(scarfTail, 1.1);
  bodyGroup.add(scarfTail);

  // Arms & Legs
  const limbGeo = new THREE.CapsuleGeometry(0.11, 0.32, 4, 8);
  const armL = new THREE.Mesh(limbGeo, furMat);
  armL.position.set(0.05, 0.72, -0.36);
  addToonOutline(armL, 1.12);

  const armR = new THREE.Mesh(limbGeo, furMat);
  armR.position.set(0.05, 0.72, 0.36);
  addToonOutline(armR, 1.12);

  const legL = new THREE.Mesh(limbGeo, furMat);
  legL.position.set(0, 0.24, -0.18);
  addToonOutline(legL, 1.12);

  const legR = new THREE.Mesh(limbGeo, furMat);
  legR.position.set(0, 0.24, 0.18);
  addToonOutline(legR, 1.12);

  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.48, 4, 6), furMat);
  tail.position.set(-0.38, 0.56, 0);
  tail.rotation.z = -0.8;
  addToonOutline(tail, 1.12);

  bodyGroup.add(armL, armR, legL, legR, tail);
  return { root, bodyGroup, armL, armR, legL, legR, tail, scarfTail };
}

export function createPlushieMesh(): THREE.Group {
  const g = new THREE.Group();
  const orangeMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: getPlushieFabricTexture(),
  });
  const bellyMat = new THREE.MeshToonMaterial({ color: 0xf4c095 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1815 });
  const eyeRingMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tagMat = new THREE.MeshBasicMaterial({ color: 0xf1faee });

  // Oversized fluffy IKEA orangutan torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.74, 14, 12), orangeMat);
  torso.scale.set(1.06, 1.2, 0.92);
  addToonOutline(torso, 1.07);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), bellyMat);
  belly.position.set(0.28, -0.05, 0);
  belly.scale.set(0.68, 0.95, 0.85);

  // Cute round orangutan head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), orangeMat);
  head.position.set(0.05, 0.84, 0);
  addToonOutline(head, 1.07);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bellyMat);
  muzzle.position.set(0.32, 0.78, 0);
  muzzle.scale.set(0.7, 0.88, 1.02);

  // Plushie button eyes
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), eyeRingMat);
    ring.position.set(0.52, 0.89, side * 0.14);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
    pupil.position.set(0.56, 0.89, side * 0.14);
    g.add(ring, pupil);
  }

  // Floppy IKEA long arms & legs
  const armGeo = new THREE.CapsuleGeometry(0.18, 0.76, 4, 8);
  const armL = new THREE.Mesh(armGeo, orangeMat);
  armL.position.set(0.1, 0.28, -0.72);
  armL.rotation.x = 0.58;
  addToonOutline(armL, 1.08);

  const armR = new THREE.Mesh(armGeo, orangeMat);
  armR.position.set(0.1, 0.28, 0.72);
  armR.rotation.x = -0.58;
  addToonOutline(armR, 1.08);

  const legGeo = new THREE.CapsuleGeometry(0.17, 0.52, 4, 8);
  const legL = new THREE.Mesh(legGeo, orangeMat);
  legL.position.set(-0.22, -0.62, -0.35);
  legL.rotation.z = 0.35;
  addToonOutline(legL, 1.08);

  const legR = new THREE.Mesh(legGeo, orangeMat);
  legR.position.set(-0.22, -0.62, 0.35);
  legR.rotation.z = 0.35;
  addToonOutline(legR, 1.08);

  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.14), tagMat);
  tag.position.set(-0.75, 0.1, 0.15);
  tag.rotation.z = 0.4;

  g.add(torso, belly, head, muzzle, armL, armR, legL, legR, tag);
  return g;
}

export interface BullyMeshResult {
  group: THREE.Group;
  telegraphHalo: THREE.Mesh;
}

export function createBullyMesh(isBoss: boolean, isWinter: boolean, isLeaper = false): BullyMeshResult {
  const scale = isBoss ? 1.65 : isLeaper ? 0.92 : 1.0;
  const furMat = new THREE.MeshToonMaterial({
    color: isWinter ? 0x5c6470 : isBoss ? 0x543c32 : isLeaper ? 0x994d44 : 0x7a6558,
  });
  const faceMat = new THREE.MeshToonMaterial({
    color: isWinter ? 0xcbd5e1 : 0xf2a29b,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1815 });
  const browMat = new THREE.MeshBasicMaterial({ color: 0x2b1810 });

  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55 * scale, 12, 10), furMat);
  body.scale.set(1, 1.22, 0.9);
  body.position.y = 0.65 * scale;
  addToonOutline(body, 1.08);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.41 * scale, 12, 10), furMat);
  head.position.y = 1.38 * scale;
  addToonOutline(head, 1.08);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 10, 8), faceMat);
  face.position.set(-0.21 * scale, 1.35 * scale, 0);
  face.scale.set(0.75, 0.9, 1);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055 * scale, 8, 6), eyeMat);
    eye.position.set(-0.39 * scale, 1.41 * scale, side * 0.11 * scale);
    g.add(eye);

    if (!isWinter) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.05 * scale, 0.04 * scale, 0.14 * scale), browMat);
      brow.position.set(-0.4 * scale, 1.48 * scale, side * 0.11 * scale);
      brow.rotation.x = side * 0.45;
      g.add(brow);
    }
  }

  const armGeo = new THREE.CapsuleGeometry(0.13 * scale, 0.42 * scale, 4, 6);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, furMat);
    arm.position.set(-0.1 * scale, 0.72 * scale, side * 0.5 * scale);
    arm.rotation.z = 0.4;
    addToonOutline(arm, 1.1);
    g.add(arm);
  }

  if (isBoss) {
    const crownMat = new THREE.MeshToonMaterial({ color: 0xffbe0b });
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 5), crownMat);
    crest.position.set(0, 1.98 * scale, 0);
    addToonOutline(crest, 1.08);
    g.add(crest);
  }

  // Telegraph ring for leaping / boss attacks
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xff595e,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
  });
  const telegraphHalo = new THREE.Mesh(new THREE.RingGeometry(0.65 * scale, 0.85 * scale, 16), haloMat);
  telegraphHalo.rotation.x = -Math.PI / 2;
  telegraphHalo.position.y = 0.05;
  telegraphHalo.visible = false;
  g.add(telegraphHalo);

  g.add(body, head, face, createContactShadow(0.68 * scale));
  return { group: g, telegraphHalo };
}

export function createBananaMesh(): THREE.Group {
  const g = new THREE.Group();
  const bananaMat = new THREE.MeshToonMaterial({ color: 0xffe14d });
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
  const orangeMat = new THREE.MeshToonMaterial({ color: 0xff9f1c });
  const leafMat = new THREE.MeshToonMaterial({ color: 0x7cb518 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), orangeMat);
  addToonOutline(sphere, 1.1);
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), leafMat);
  leaf.position.set(0.06, 0.28, 0);
  leaf.rotation.z = -0.5;
  g.add(sphere, leaf);
  return g;
}
