import * as THREE from 'three';
import { buildPlayerRigParts, type PlayerRigParts } from './PlayerModelParts';

export type ModelStance = 'stand' | 'crouch' | 'prone' | 'sit';

export interface PlayerModelState {
  position: THREE.Vector3;
  yaw: number;
  stance: ModelStance;
  moving: boolean;
  sprinting: boolean;
  grounded: boolean;
  aiming: boolean;
  speed: number;
  driveMode?: 'car' | 'bike' | 'plane';
}

const STAND_HIP_Y = 0.86;
const CROUCH_HIP_Y = 0.6;
const PRONE_HIP_Y = 0.21;
const SIT_HIP_Y = 0.54;

/** Smooth articulated operative humanoid with procedural Walk/Sprint/Crouch/Prone/Jump animations. Forward = -Z. */
export class PlayerModel {
  public readonly group = new THREE.Group();
  private readonly rig: PlayerRigParts;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private stridePhase = 0;
  private idlePhase = 0;
  private hipY = STAND_HIP_Y;
  private bodyPitch = 0;
  private headPitch = 0;
  private punchProgress = 0;
  private punchHand: 'right' | 'left' = 'right';
  private eatingProgress = 0;
  private holdingFood = false;

  constructor() {
    this.group.name = 'PlayerModel';
    this.rig = buildPlayerRigParts(this.group, (res) => {
      this.disposables.push(res);
      return res;
    });
    this.rig.bodyRig.position.y = STAND_HIP_Y;
  }

  public getRightHandMount(): THREE.Group { return this.rig.rightHandMount; }
  public setHoldingFood(holding: boolean): void { this.holdingFood = holding; }
  public setEatingState(progress: number): void { this.eatingProgress = progress; }

  public setPunchState(progress: number, hand: 'right' | 'left'): void {
    this.punchProgress = progress;
    this.punchHand = hand;
  }

  public update(deltaSeconds: number, state: PlayerModelState): void {
    this.group.position.copy(state.position);
    this.group.rotation.y = state.yaw;

    const blend = 1 - Math.exp(-12 * deltaSeconds);
    const limbBlend = 1 - Math.exp(-14 * deltaSeconds);
    const speedRatio = Math.min(state.speed / 7.8, 1.2);

    if (state.moving && state.grounded) {
      this.stridePhase += deltaSeconds * (state.stance === 'prone' ? 4.4 : state.sprinting ? 13.8 : 8.8);
    } else if (state.grounded) {
      this.idlePhase += deltaSeconds * 2.2;
    }

    const swing = state.moving && state.grounded ? Math.sin(this.stridePhase) : 0;
    const bob = state.moving && state.grounded ? Math.abs(Math.cos(this.stridePhase)) * 0.048 * speedRatio : 0;
    const breath = state.moving ? 0 : Math.sin(this.idlePhase) * 0.012;
    const sway = state.moving ? 0 : Math.sin(this.idlePhase * 0.5) * 0.035;

    let targetHipY = STAND_HIP_Y + bob + breath;
    let targetBodyPitch = state.sprinting ? -0.22 : state.moving ? -0.07 : 0;
    let targetHeadPitch = -targetBodyPitch * 0.45;
    let legL = swing * (state.sprinting ? 0.84 : 0.52);
    let legR = -legL;
    let kneeL = state.moving ? Math.max(0, -swing) * (state.sprinting ? 0.85 : 0.55) : 0.04;
    let kneeR = state.moving ? Math.max(0, swing) * (state.sprinting ? 0.85 : 0.55) : 0.04;
    let armL = -swing * (state.sprinting ? 0.92 : 0.48) + sway;
    let armR = -armL + sway * 2;
    let elbowL = state.moving ? (state.sprinting ? 0.85 : 0.48) : 0.2;
    let elbowR = elbowL;

    if (state.stance === 'crouch') {
      // Tactical BGMI crouch: pelvis over feet, ~22 deg forward torso lean, staggered grounded legs
      targetBodyPitch = state.moving ? -0.42 : -0.38;
      targetHeadPitch = -targetBodyPitch * 0.88;
      targetHipY = CROUCH_HIP_Y + (state.moving ? Math.abs(swing) * 0.04 : 0.004);
      const step = swing * 0.24;
      const frontThighW = 1.04 + step;
      const frontShinW = -0.52 + step * 0.45;
      const rearThighW = 0.22 - step;
      const rearShinW = -1.12 - step * 0.45;
      legL = frontThighW - targetBodyPitch;
      legR = rearThighW - targetBodyPitch;
      kneeL = frontThighW - frontShinW;
      kneeR = rearThighW - rearShinW;
      armL = 0.96 - swing * 0.2;
      armR = 1.04 + swing * 0.2;
      elbowL = 0.86;
      elbowR = 0.8;
    } else if (state.stance === 'prone') {
      targetHipY = PRONE_HIP_Y;
      targetBodyPitch = -1.49;
      targetHeadPitch = 1.18;
      legL = swing * 0.12;
      legR = -legL;
      kneeL = 0.14 + Math.max(0, swing) * 0.18;
      kneeR = 0.14 + Math.max(0, -swing) * 0.18;
      armL = 0.58 + swing * 0.22;
      armR = 0.58 - swing * 0.22;
      elbowL = 2.38;
      elbowR = 2.38;
    } else if (state.stance === 'sit') {
      targetHipY = SIT_HIP_Y + (state.driveMode ? 0 : breath * 0.4);
      targetBodyPitch = state.driveMode === 'bike' ? -0.34 : state.driveMode === 'car' ? -0.04 : state.driveMode === 'plane' ? -0.06 : 0.05;
      targetHeadPitch = state.driveMode === 'bike' ? 0.28 : -0.02;
      if (state.driveMode === 'car' || state.driveMode === 'plane') {
        legL = 1.48; legR = 1.48; kneeL = 0.52; kneeR = 0.52;
        armL = 1.12; armR = 1.12; elbowL = 0.68; elbowR = 0.68;
      } else if (state.driveMode === 'bike') {
        legL = 1.25; legR = 1.25; kneeL = 1.38; kneeR = 1.38;
        armL = 1.26; armR = 1.26; elbowL = 0.36; elbowR = 0.36;
      } else {
        legL = 1.48; legR = 1.48; kneeL = 1.48; kneeR = 1.48;
        armL = 0.42; armR = 0.42; elbowL = 0.72; elbowR = 0.72;
      }
    }

    if (!state.grounded && state.stance !== 'sit') {
      legL = 0.44;
      legR = -0.26;
      kneeL = 0.68;
      kneeR = 0.46;
      armL = -0.38;
      armR = 0.28;
      elbowL = 0.64;
      elbowR = 0.52;
    } else if (state.aiming && state.stance !== 'prone' && state.stance !== 'sit') {
      armR = 1.3;
      elbowR = 0.24;
      armL = 1.18;
      elbowL = 0.66;
    }

    let bodyYaw = 0;
    if (this.punchProgress > 0 && state.stance !== 'prone' && state.stance !== 'sit') {
      const punch = Math.sin(Math.min(1, this.punchProgress) * Math.PI);
      if (this.punchHand === 'right') {
        armR = 1.56 * punch + armR * (1 - punch);
        elbowR = 0.12 * punch + elbowR * (1 - punch);
        armL = 0.85 * punch + armL * (1 - punch);
        elbowL = 1.15 * punch + elbowL * (1 - punch);
        bodyYaw = 0.34 * punch;
      } else {
        armL = 1.56 * punch + armL * (1 - punch);
        elbowL = 0.12 * punch + elbowL * (1 - punch);
        armR = 0.85 * punch + armR * (1 - punch);
        elbowR = 1.15 * punch + elbowR * (1 - punch);
        bodyYaw = -0.34 * punch;
      }
      targetBodyPitch -= 0.14 * punch;
    }

    if (this.holdingFood && !state.driveMode && state.stance !== 'prone') {
      armR = 0.65;
      elbowR = 0.92;
    }
    if (this.eatingProgress > 0 && !state.driveMode) {
      const lift = Math.sin(Math.min(1, this.eatingProgress) * Math.PI);
      armR = 1.28 * lift + armR * (1 - lift);
      elbowR = 1.55 * lift + elbowR * (1 - lift);
    }

    const snapBlend = state.driveMode ? 1 : blend;
    const snapLimb = state.driveMode ? 1 : limbBlend;
    this.hipY = THREE.MathUtils.lerp(this.hipY, targetHipY, snapBlend);
    this.bodyPitch = THREE.MathUtils.lerp(this.bodyPitch, targetBodyPitch, snapBlend);
    this.headPitch = THREE.MathUtils.lerp(this.headPitch, targetHeadPitch, snapBlend);

    const r = this.rig;
    r.bodyRig.position.y = this.hipY;
    r.bodyRig.rotation.set(this.bodyPitch, bodyYaw, 0);
    r.headPivot.rotation.x = this.headPitch;
    r.leftLeg.rotation.x = THREE.MathUtils.lerp(r.leftLeg.rotation.x, legL, snapLimb);
    r.rightLeg.rotation.x = THREE.MathUtils.lerp(r.rightLeg.rotation.x, legR, snapLimb);
    r.leftShin.rotation.x = THREE.MathUtils.lerp(r.leftShin.rotation.x, -kneeL, snapLimb);
    r.rightShin.rotation.x = THREE.MathUtils.lerp(r.rightShin.rotation.x, -kneeR, snapLimb);
    r.leftArm.rotation.x = THREE.MathUtils.lerp(r.leftArm.rotation.x, armL, this.punchProgress > 0 ? 0.55 : snapLimb);
    r.rightArm.rotation.x = THREE.MathUtils.lerp(r.rightArm.rotation.x, armR, this.punchProgress > 0 ? 0.55 : snapLimb);
    r.leftForearm.rotation.x = THREE.MathUtils.lerp(r.leftForearm.rotation.x, elbowL, this.punchProgress > 0 ? 0.55 : snapLimb);
    r.rightForearm.rotation.x = THREE.MathUtils.lerp(r.rightForearm.rotation.x, elbowR, this.punchProgress > 0 ? 0.55 : snapLimb);
  }

  public dispose(): void {
    this.group.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
  }
}
