import * as THREE from 'three';
import type { NPCDef } from './NPCRoster';

export interface NPCSharedResources {
  torsoGeo: THREE.BoxGeometry;
  headGeo: THREE.BoxGeometry;
  hairGeo: THREE.BoxGeometry;
  armGeo: THREE.BoxGeometry;
  legGeo: THREE.BoxGeometry;
  badgeGeo: THREE.RingGeometry;
  badgeMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export interface NPCModelRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  badge: THREE.Mesh;
}

/** Creates shared geometries reused across all 10 low-poly NPC meshes for mobile performance. */
export function createNPCSharedResources(): NPCSharedResources {
  const torsoGeo = new THREE.BoxGeometry(0.46, 0.58, 0.26);
  const headGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
  const hairGeo = new THREE.BoxGeometry(0.34, 0.12, 0.34);
  const armGeo = new THREE.BoxGeometry(0.14, 0.48, 0.14);
  const legGeo = new THREE.BoxGeometry(0.17, 0.56, 0.17);
  const badgeGeo = new THREE.RingGeometry(0.48, 0.58, 18);
  const badgeMat = new THREE.MeshBasicMaterial({
    color: 0x38d39f,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  return {
    torsoGeo,
    headGeo,
    hairGeo,
    armGeo,
    legGeo,
    badgeGeo,
    badgeMat,
    dispose: () => {
      torsoGeo.dispose();
      headGeo.dispose();
      hairGeo.dispose();
      armGeo.dispose();
      legGeo.dispose();
      badgeGeo.dispose();
      badgeMat.dispose();
    },
  };
}

/** Builds one lightweight low-poly civilian NPC mesh rig reusing shared geometries. */
export function buildNPCModelRig(
  def: NPCDef,
  shared: NPCSharedResources,
  disposables: Array<{ dispose: () => void }>,
): NPCModelRig {
  const group = new THREE.Group();
  group.name = `NPC_${def.id}`;
  const bodyGroup = new THREE.Group();

  const shirtMat = new THREE.MeshStandardMaterial({ color: def.shirtColor, roughness: 0.85 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: def.pantsColor, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: def.skinColor, roughness: 0.82 });
  const hairMat = new THREE.MeshStandardMaterial({ color: def.hairColor, roughness: 0.9 });
  disposables.push(shirtMat, pantsMat, skinMat, hairMat);

  const torso = new THREE.Mesh(shared.torsoGeo, shirtMat);
  torso.position.y = 1.02;
  torso.castShadow = true;

  const head = new THREE.Mesh(shared.headGeo, skinMat);
  head.position.y = 1.5;
  head.castShadow = true;

  const hair = new THREE.Mesh(shared.hairGeo, hairMat);
  hair.position.y = 1.66;

  const armL = new THREE.Mesh(shared.armGeo, shirtMat);
  armL.position.set(-0.31, 0.98, 0);
  const armR = new THREE.Mesh(shared.armGeo, shirtMat);
  armR.position.set(0.31, 0.98, 0);

  const legL = new THREE.Mesh(shared.legGeo, pantsMat);
  legL.position.set(-0.12, 0.28, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(shared.legGeo, pantsMat);
  legR.position.set(0.12, 0.28, 0);
  legR.castShadow = true;

  bodyGroup.add(torso, head, hair, armL, armR, legL, legR);

  const badge = new THREE.Mesh(shared.badgeGeo, shared.badgeMat);
  badge.rotation.x = -Math.PI / 2;
  badge.position.y = 0.03;
  badge.visible = false;

  group.add(bodyGroup, badge);
  return { group, bodyGroup, armL, armR, legL, legR, badge };
}
