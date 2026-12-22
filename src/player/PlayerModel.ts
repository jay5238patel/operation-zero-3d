import * as THREE from 'three';

export type ModelStance = 'stand' | 'crouch' | 'prone';

export interface PlayerModelState {
  position: THREE.Vector3;
  yaw: number;
  stance: ModelStance;
  moving: boolean;
  sprinting: boolean;
  grounded: boolean;
  aiming: boolean;
  speed: number;
}

const STAND_HIP_Y = 0.88;
const CROUCH_HIP_Y = 0.61;
const PRONE_HIP_Y = 0.22;

/** Stylized articulated operative placeholder. Local forward is -Z (yaw = 0 -> -Z). */
export class PlayerModel {
  public readonly group = new THREE.Group();

  private readonly bodyRig = new THREE.Group();
  private readonly headPivot = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftForearm = new THREE.Group();
  private readonly rightForearm = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly leftShin = new THREE.Group();
  private readonly rightShin = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private stridePhase = 0;
  private idlePhase = 0;
  private hipY = STAND_HIP_Y;
  private bodyPitch = 0;
  private headPitch = 0;

  constructor() {
    this.group.name = 'PlayerModel';
    this.bodyRig.position.y = STAND_HIP_Y;
    this.group.add(this.bodyRig);

    const suit = this.track(new THREE.MeshStandardMaterial({ color: 0x26323c, roughness: 0.78, metalness: 0.12 }));
    const vest = this.track(new THREE.MeshStandardMaterial({ color: 0x3b4954, roughness: 0.65, metalness: 0.22 }));
    const skin = this.track(new THREE.MeshStandardMaterial({ color: 0xd4a988, roughness: 0.72, metalness: 0.04 }));
    const gear = this.track(new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.6, metalness: 0.28 }));
    const visor = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x38d39f,
        emissive: 0x1b6b51,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.5,
      }),
    );

    this.buildTorso(suit, vest, gear);
    this.buildHead(skin, gear, visor);
    this.buildArm(this.leftArm, this.leftForearm, -0.29, suit, gear, skin);
    this.buildArm(this.rightArm, this.rightForearm, 0.29, suit, gear, skin);
    this.buildLeg(this.leftLeg, this.leftShin, -0.115, suit, gear);
    this.buildLeg(this.rightLeg, this.rightShin, 0.115, suit, gear);
  }

  public update(deltaSeconds: number, state: PlayerModelState): void {
    this.group.position.copy(state.position);
    this.group.rotation.y = state.yaw;

    const blend = 1 - Math.exp(-12 * deltaSeconds);
    const limbBlend = 1 - Math.exp(-14 * deltaSeconds);
    const speedRatio = Math.min(state.speed / 7.8, 1.2);

    if (state.moving && state.grounded) {
      this.stridePhase += deltaSeconds * (state.stance === 'prone' ? 4.2 : state.sprinting ? 13.5 : 8.5);
    } else if (state.grounded) {
      this.idlePhase += deltaSeconds * 2.1;
    }

    const swing = state.moving && state.grounded ? Math.sin(this.stridePhase) : 0;
    const bob = state.moving && state.grounded ? Math.abs(Math.cos(this.stridePhase)) * 0.045 * speedRatio : 0;
    const breath = state.moving ? 0 : Math.sin(this.idlePhase) * 0.012;

    let targetHipY = STAND_HIP_Y + bob + breath;
    let targetBodyPitch = state.sprinting ? -0.18 : state.moving ? -0.06 : 0;
    let targetHeadPitch = 0;
    let legL = swing * (state.sprinting ? 0.78 : 0.48);
    let legR = -legL;
    let kneeL = state.moving ? Math.max(0, -swing) * 0.55 : 0;
    let kneeR = state.moving ? Math.max(0, swing) * 0.55 : 0;
    let armL = -swing * (state.sprinting ? 0.85 : 0.45);
    let armR = -armL;
    let elbowL = state.moving ? 0.45 : 0.18;
    let elbowR = elbowL;

    if (state.stance === 'crouch') {
      targetBodyPitch = state.moving ? -0.34 : -0.28;
      targetHeadPitch = -targetBodyPitch;
      targetHipY = CROUCH_HIP_Y + (state.moving ? Math.abs(swing) * 0.055 : 0.005);
      const baseLeg = -targetBodyPitch + 1.2;
      const step = swing * 0.14;
      legL = baseLeg + step;
      legR = baseLeg - step;
      kneeL = 1.2 + step;
      kneeR = 1.2 - step;
      armL = 0.22 - swing * 0.24;
      armR = 0.22 + swing * 0.24;
      elbowL = 0.62;
      elbowR = 0.62;
    } else if (state.stance === 'prone') {
      targetHipY = PRONE_HIP_Y;
      targetBodyPitch = -1.48;
      targetHeadPitch = 1.15;
      legL = swing * 0.1;
      legR = -legL;
      kneeL = 0.14;
      kneeR = 0.14;
      armL = 0.52 + swing * 0.18;
      armR = 0.52 - swing * 0.18;
      elbowL = 2.45;
      elbowR = 2.45;
    }

    if (!state.grounded) {
      legL = 0.36;
      legR = -0.22;
      kneeL = 0.55;
      kneeR = 0.45;
      armL = -0.35;
      armR = 0.25;
      elbowL = 0.6;
      elbowR = 0.5;
    } else if (state.aiming && state.stance !== 'prone') {
      armR = 1.28;
      elbowR = 0.22;
      armL = 1.15;
      elbowL = 0.65;
    }

    this.hipY = THREE.MathUtils.lerp(this.hipY, targetHipY, blend);
    this.bodyPitch = THREE.MathUtils.lerp(this.bodyPitch, targetBodyPitch, blend);
    this.headPitch = THREE.MathUtils.lerp(this.headPitch, targetHeadPitch, blend);
    this.bodyRig.position.y = this.hipY;
    this.bodyRig.rotation.set(this.bodyPitch, 0, 0);
    this.headPivot.rotation.x = this.headPitch;

    this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, legL, limbBlend);
    this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, legR, limbBlend);
    this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, -kneeL, limbBlend);
    this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, -kneeR, limbBlend);
    this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, armL, limbBlend);
    this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, armR, limbBlend);
    this.leftForearm.rotation.x = THREE.MathUtils.lerp(this.leftForearm.rotation.x, elbowL, limbBlend);
    this.rightForearm.rotation.x = THREE.MathUtils.lerp(this.rightForearm.rotation.x, elbowR, limbBlend);
  }

  public dispose(): void {
    this.group.removeFromParent();
    for (const item of this.disposables) item.dispose();
    this.disposables.length = 0;
  }

  private buildTorso(suit: THREE.Material, vest: THREE.Material, gear: THREE.Material): void {
    this.addBox(this.bodyRig, 0.36, 0.16, 0.22, suit, 0, 0.04, 0);
    this.addBox(this.bodyRig, 0.38, 0.06, 0.24, gear, 0, 0.1, 0);
    this.addBox(this.bodyRig, 0.4, 0.44, 0.23, suit, 0, 0.34, 0);
    this.addBox(this.bodyRig, 0.43, 0.34, 0.27, vest, 0, 0.35, 0);
    this.addBox(this.bodyRig, 0.26, 0.28, 0.1, gear, 0, 0.36, 0.18); // rear pack
    this.addBox(this.bodyRig, 0.24, 0.06, 0.18, gear, 0, 0.56, 0);
  }

  private buildHead(skin: THREE.Material, gear: THREE.Material, visor: THREE.Material): void {
    this.headPivot.position.set(0, 0.59, 0);
    this.bodyRig.add(this.headPivot);
    this.addBox(this.headPivot, 0.11, 0.08, 0.11, skin, 0, 0.02, 0);
    this.addBox(this.headPivot, 0.22, 0.24, 0.22, skin, 0, 0.16, 0);
    this.addBox(this.headPivot, 0.25, 0.14, 0.26, gear, 0, 0.24, 0.005);
    this.addBox(this.headPivot, 0.18, 0.055, 0.04, visor, 0, 0.18, -0.115); // front visor (-Z)
  }

  private buildArm(
    pivot: THREE.Group,
    forearm: THREE.Group,
    x: number,
    suit: THREE.Material,
    gear: THREE.Material,
    skin: THREE.Material,
  ): void {
    pivot.position.set(x, 0.51, 0);
    this.bodyRig.add(pivot);
    this.addBox(pivot, 0.14, 0.12, 0.15, gear, 0, -0.02, 0);
    this.addBox(pivot, 0.11, 0.26, 0.11, suit, 0, -0.16, 0);
    forearm.position.set(0, -0.29, 0);
    pivot.add(forearm);
    this.addBox(forearm, 0.095, 0.24, 0.095, suit, 0, -0.12, 0);
    this.addBox(forearm, 0.085, 0.09, 0.095, skin, 0, -0.27, 0);
  }

  private buildLeg(hip: THREE.Group, shin: THREE.Group, x: number, suit: THREE.Material, gear: THREE.Material): void {
    hip.position.set(x, -0.02, 0);
    this.bodyRig.add(hip);
    this.addBox(hip, 0.15, 0.42, 0.16, suit, 0, -0.21, 0);
    shin.position.set(0, -0.42, 0);
    hip.add(shin);
    this.addBox(shin, 0.13, 0.36, 0.14, suit, 0, -0.18, 0);
    this.addBox(shin, 0.14, 0.1, 0.22, gear, 0, -0.39, -0.04); // toe points -Z
  }

  private addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): void {
    const mesh = new THREE.Mesh(this.track(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }

  private track<T extends { dispose: () => void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }
}
