import * as THREE from 'three';

export interface PlayerRigParts {
  bodyRig: THREE.Group;
  headPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  rightHandMount: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
}

/** Builds smooth rounded low-poly articulated operative geometry using Capsule/Sphere/Cylinder primitives. */
export function buildPlayerRigParts(
  root: THREE.Group,
  track: <T extends { dispose: () => void }>(res: T) => T,
): PlayerRigParts {
  const suit = track(new THREE.MeshLambertMaterial({ color: 0x26323e }));
  const vest = track(new THREE.MeshLambertMaterial({ color: 0x3b4d58 }));
  const skin = track(new THREE.MeshLambertMaterial({ color: 0xd4a682 }));
  const hair = track(new THREE.MeshLambertMaterial({ color: 0x1e1a18 }));
  const gear = track(new THREE.MeshLambertMaterial({ color: 0x192027 }));
  const accent = track(
    new THREE.MeshLambertMaterial({
      color: 0x38d39f,
      emissive: 0x186148,
      emissiveIntensity: 0.8,
    }),
  );

  const add = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    cast = false,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(track(geo), mat);
    mesh.position.set(x, y, z);
    if (sx !== 1 || sy !== 1 || sz !== 1) mesh.scale.set(sx, sy, sz);
    mesh.castShadow = cast;
    mesh.receiveShadow = cast;
    parent.add(mesh);
    return mesh;
  };

  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  // Pelvis & contoured torso + tactical vest/pack
  add(bodyRig, new THREE.CapsuleGeometry(0.14, 0.12, 5, 10), suit, 0, 0.04, 0, 1.25, 0.85, 0.88);
  add(bodyRig, new THREE.CylinderGeometry(0.195, 0.19, 0.07, 12), gear, 0, 0.12, 0, 1.05, 1, 0.72);
  add(bodyRig, new THREE.CapsuleGeometry(0.18, 0.26, 6, 12), suit, 0, 0.34, 0, 1.15, 1, 0.72, true);
  add(bodyRig, new THREE.CapsuleGeometry(0.19, 0.2, 6, 12), vest, 0, 0.36, -0.005, 1.18, 1, 0.78);
  add(bodyRig, new THREE.CylinderGeometry(0.095, 0.115, 0.08, 10), gear, 0, 0.56, 0);
  // Slim curved backpack
  add(bodyRig, new THREE.CapsuleGeometry(0.1, 0.16, 4, 8), gear, 0, 0.36, 0.17, 1.15, 1, 0.65, true);

  // Smooth neck, sculpted head, tactical cap/hair, forward visor (-Z)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.59, 0);
  bodyRig.add(headPivot);
  add(headPivot, new THREE.CylinderGeometry(0.056, 0.068, 0.09, 9), skin, 0, 0.03, 0);
  add(headPivot, new THREE.SphereGeometry(0.125, 14, 12), skin, 0, 0.165, 0, 0.94, 1.05, 1.0, true);
  add(headPivot, new THREE.SphereGeometry(0.132, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 0.175, 0.008, 0.98, 1.02, 1.03);
  add(headPivot, new THREE.CapsuleGeometry(0.025, 0.12, 4, 6), accent, 0, 0.18, -0.112, 1, 0.9, 0.55).rotation.z = Math.PI / 2;
  add(headPivot, new THREE.CylinderGeometry(0.115, 0.125, 0.045, 12), gear, 0, 0.245, -0.01, 0.95, 1, 1.06);

  // Articulated arms (rounded shoulders, tapered capsule upper/forearms, gloved hands)
  const buildArm = (x: number): { arm: THREE.Group; forearm: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(x, 0.49, 0);
    bodyRig.add(arm);
    add(arm, new THREE.SphereGeometry(0.072, 10, 8), gear, 0, 0, 0);
    add(arm, new THREE.CapsuleGeometry(0.05, 0.18, 4, 8), suit, 0, -0.135, 0, 1, 1, 1, true);
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.27, 0);
    arm.add(forearm);
    add(forearm, new THREE.SphereGeometry(0.048, 8, 6), suit, 0, 0, 0);
    add(forearm, new THREE.CapsuleGeometry(0.043, 0.16, 4, 8), suit, 0, -0.12, 0);
    add(forearm, new THREE.SphereGeometry(0.046, 8, 7), skin, 0, -0.245, 0, 0.92, 1.08, 0.85);
    return { arm, forearm };
  };

  const lArm = buildArm(-0.265);
  const rArm = buildArm(0.265);
  const rightHandMount = new THREE.Group();
  rightHandMount.position.set(0, -0.245, -0.02);
  rArm.forearm.add(rightHandMount);

  // Articulated legs (smooth rounded hips, thighs, knees, shins, boots facing -Z)
  const buildLeg = (x: number): { leg: THREE.Group; shin: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.02, 0);
    bodyRig.add(leg);
    add(leg, new THREE.SphereGeometry(0.08, 10, 8), suit, 0, -0.02, 0);
    add(leg, new THREE.CapsuleGeometry(0.072, 0.25, 5, 10), suit, 0, -0.2, 0, 1, 1, 1, true);
    const shin = new THREE.Group();
    shin.position.set(0, -0.4, 0);
    leg.add(shin);
    add(shin, new THREE.SphereGeometry(0.064, 9, 7), gear, 0, 0, -0.008);
    add(shin, new THREE.CapsuleGeometry(0.058, 0.24, 5, 10), suit, 0, -0.19, 0, 1, 1, 1, true);
    add(shin, new THREE.CapsuleGeometry(0.058, 0.1, 4, 8), gear, 0, -0.39, -0.038, 1.05, 0.82, 1.25).rotation.x = Math.PI / 2;
    return { leg, shin };
  };

  const lLeg = buildLeg(-0.112);
  const rLeg = buildLeg(0.112);

  return {
    bodyRig,
    headPivot,
    leftArm: lArm.arm,
    rightArm: rArm.arm,
    leftForearm: lArm.forearm,
    rightForearm: rArm.forearm,
    rightHandMount,
    leftLeg: lLeg.leg,
    rightLeg: rLeg.leg,
    leftShin: lLeg.shin,
    rightShin: rLeg.shin,
  };
}
