import * as THREE from 'three';
import type { NPCDef } from './NPCRoster';

export interface NPCSharedResources {
  torsoGeo: THREE.CapsuleGeometry;
  pelvisGeo: THREE.CapsuleGeometry;
  neckGeo: THREE.CylinderGeometry;
  headGeo: THREE.SphereGeometry;
  hairGeo: THREE.SphereGeometry;
  shoulderGeo: THREE.SphereGeometry;
  armGeo: THREE.CapsuleGeometry;
  handGeo: THREE.SphereGeometry;
  thighGeo: THREE.CapsuleGeometry;
  shinGeo: THREE.CapsuleGeometry;
  kneeGeo: THREE.SphereGeometry;
  shoeGeo: THREE.CapsuleGeometry;
  badgeGeo: THREE.RingGeometry;
  badgeMat: THREE.MeshBasicMaterial;
  shadowGeo: THREE.CircleGeometry;
  shadowMat: THREE.MeshBasicMaterial;
  shoeMat: THREE.MeshLambertMaterial;
  dispose: () => void;
}

export interface NPCModelRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  handR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  badge: THREE.Mesh;
  shadow: THREE.Mesh;
}

/** Creates shared smooth rounded low-poly humanoid geometries reused across all 10 NPCs. */
export function createNPCSharedResources(): NPCSharedResources {
  const torsoGeo = new THREE.CapsuleGeometry(0.175, 0.28, 5, 10);
  const pelvisGeo = new THREE.CapsuleGeometry(0.135, 0.1, 4, 8);
  const neckGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.08, 8);
  const headGeo = new THREE.SphereGeometry(0.135, 12, 10);
  const hairGeo = new THREE.SphereGeometry(0.142, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const shoulderGeo = new THREE.SphereGeometry(0.068, 8, 6);
  const armGeo = new THREE.CapsuleGeometry(0.048, 0.32, 4, 8);
  const handGeo = new THREE.SphereGeometry(0.044, 7, 6);
  const thighGeo = new THREE.CapsuleGeometry(0.066, 0.2, 4, 8);
  const kneeGeo = new THREE.SphereGeometry(0.058, 7, 6);
  const shinGeo = new THREE.CapsuleGeometry(0.056, 0.26, 4, 8);
  const shoeGeo = new THREE.CapsuleGeometry(0.055, 0.09, 4, 7);
  const badgeGeo = new THREE.RingGeometry(0.48, 0.58, 20);
  const badgeMat = new THREE.MeshBasicMaterial({
    color: 0x38d39f, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false,
  });
  const shadowGeo = new THREE.CircleGeometry(0.38, 12);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x090e12, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
  });
  const shoeMat = new THREE.MeshLambertMaterial({ color: 0x262a2e });

  return {
    torsoGeo, pelvisGeo, neckGeo, headGeo, hairGeo, shoulderGeo, armGeo, handGeo,
    thighGeo, shinGeo, kneeGeo, shoeGeo, badgeGeo, badgeMat, shadowGeo, shadowMat, shoeMat,
    dispose: () => {
      torsoGeo.dispose(); pelvisGeo.dispose(); neckGeo.dispose(); headGeo.dispose(); hairGeo.dispose();
      shoulderGeo.dispose(); armGeo.dispose(); handGeo.dispose(); thighGeo.dispose(); shinGeo.dispose();
      kneeGeo.dispose(); shoeGeo.dispose(); badgeGeo.dispose(); badgeMat.dispose(); shadowGeo.dispose();
      shadowMat.dispose(); shoeMat.dispose();
    },
  };
}

/** Builds one smooth articulated civilian NPC mesh rig with hinged knees for natural bench sitting. */
export function buildNPCModelRig(
  def: NPCDef,
  shared: NPCSharedResources,
  disposables: Array<{ dispose: () => void }>,
): NPCModelRig {
  const group = new THREE.Group();
  group.name = `NPC_${def.id}`;
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.74;

  const shirtMat = new THREE.MeshLambertMaterial({ color: def.shirtColor });
  const pantsMat = new THREE.MeshLambertMaterial({ color: def.pantsColor });
  const skinMat = new THREE.MeshLambertMaterial({ color: def.skinColor });
  const hairMat = new THREE.MeshLambertMaterial({ color: def.hairColor });
  disposables.push(shirtMat, pantsMat, skinMat, hairMat);

  const pelvis = new THREE.Mesh(shared.pelvisGeo, pantsMat);
  pelvis.position.y = 0.03;
  pelvis.scale.set(1.22, 0.85, 0.82);

  const torso = new THREE.Mesh(shared.torsoGeo, shirtMat);
  torso.position.y = 0.31;
  torso.scale.set(1.12, 1, 0.72);
  torso.receiveShadow = true;

  const neck = new THREE.Mesh(shared.neckGeo, skinMat);
  neck.position.y = 0.56;

  const head = new THREE.Mesh(shared.headGeo, skinMat);
  head.position.y = 0.71;
  head.scale.set(0.95, 1.05, 1.0);

  const hair = new THREE.Mesh(shared.hairGeo, hairMat);
  hair.position.set(0, 0.725, -0.01);
  hair.scale.set(0.99, 1.02, 1.04);

  const buildArm = (x: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.43, 0);
    const sh = new THREE.Mesh(shared.shoulderGeo, shirtMat);
    const limb = new THREE.Mesh(shared.armGeo, shirtMat);
    limb.position.y = -0.19;
    const hand = new THREE.Mesh(shared.handGeo, skinMat);
    hand.position.y = -0.39;
    pivot.add(sh, limb, hand);
    return pivot;
  };
  const armL = buildArm(-0.205);
  const armR = buildArm(0.205);
  const handR = new THREE.Group();
  handR.position.set(0, -0.39, 0);
  armR.add(handR);

  const buildLeg = (x: number): { leg: THREE.Group; shin: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.02, 0);
    const thigh = new THREE.Mesh(shared.thighGeo, pantsMat);
    thigh.position.y = -0.15;

    const shin = new THREE.Group();
    shin.position.set(0, -0.3, 0);
    const knee = new THREE.Mesh(shared.kneeGeo, pantsMat);
    const calf = new THREE.Mesh(shared.shinGeo, pantsMat);
    calf.position.y = -0.19;
    const shoe = new THREE.Mesh(shared.shoeGeo, shared.shoeMat);
    shoe.position.set(0, -0.38, 0.04); // NPC forward is +Z
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.02, 1.2, 0.8);
    shin.add(knee, calf, shoe);

    leg.add(thigh, shin);
    return { leg, shin };
  };
  const lLeg = buildLeg(-0.105);
  const rLeg = buildLeg(0.105);

  bodyGroup.add(pelvis, torso, neck, head, hair, armL, armR, lLeg.leg, rLeg.leg);

  const shadow = new THREE.Mesh(shared.shadowGeo, shared.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.056;

  const badge = new THREE.Mesh(shared.badgeGeo, shared.badgeMat);
  badge.rotation.x = -Math.PI / 2;
  badge.position.y = 0.062;
  badge.visible = false;

  group.add(bodyGroup, shadow, badge);
  return {
    group,
    bodyGroup,
    armL,
    armR,
    handR,
    legL: lLeg.leg,
    legR: rLeg.leg,
    shinL: lLeg.shin,
    shinR: rLeg.shin,
    badge,
    shadow,
  };
}
