import * as THREE from 'three';

export type PlayerStance = 'stand' | 'crouch' | 'prone';
export type NoiseLabel = 'Silent' | 'Low' | 'Medium' | 'Loud';

export interface PlayerInput {
  moveX: number;
  moveY: number;
  sprint: boolean;
  aiming: boolean;
  jumpPressed: boolean;
  crouchPressed: boolean;
  pronePressed: boolean;
}

export interface PlayerState {
  readonly position: THREE.Vector3;
  readonly yaw: number;
  readonly stance: PlayerStance;
  readonly moving: boolean;
  readonly sprinting: boolean;
  readonly grounded: boolean;
  readonly aiming: boolean;
  readonly noiseLevel: number;
  readonly noiseLabel: NoiseLabel;
  readonly speed: number;
}

const SPAWN_Z = 5.5;
const PLAYER_RADIUS = 0.42;
const DEFAULT_HALF_EXTENT = 49.2;
const WALK_SPEED = 4.6;
const SPRINT_SPEED = 7.8;
const CROUCH_SPEED = 2.6;
const PRONE_SPEED = 1.35;
const GRAVITY = 22.0;
const JUMP_VELOCITY = 7.8;
const TURN_RATE = 11.5;

export class PlayerController {
  public readonly obstacles: readonly THREE.Box3[];
  public readonly state: PlayerState;

  private readonly yardHalfExtent: number;
  private readonly mutableState = {
    position: new THREE.Vector3(0, 0, SPAWN_Z),
    yaw: 0, // Facing -Z toward yard center & ConcreteBarricade
    stance: 'stand' as PlayerStance,
    moving: false,
    sprinting: false,
    grounded: true,
    aiming: false,
    noiseLevel: 0,
    noiseLabel: 'Silent' as NoiseLabel,
    speed: 0,
  };
  private verticalVelocity = 0;

  constructor(worldGroup: THREE.Object3D) {
    const { obstacles, halfExtent } = this.collectWorldBounds(worldGroup);
    this.obstacles = obstacles;
    this.yardHalfExtent = halfExtent;
    this.state = this.mutableState;
  }

  public update(deltaSeconds: number, input: PlayerInput, cameraYaw: number): void {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
    const s = this.mutableState;
    s.aiming = input.aiming;

    if (input.crouchPressed) {
      s.stance = s.stance === 'crouch' ? 'stand' : 'crouch';
    } else if (input.pronePressed) {
      s.stance = s.stance === 'prone' ? 'stand' : 'prone';
    }

    let inX = input.moveX;
    let inY = input.moveY;
    const rawMag = Math.hypot(inX, inY);
    if (rawMag > 1) {
      inX /= rawMag;
      inY /= rawMag;
    }
    const hasMove = Math.min(rawMag, 1) > 0.08;

    if (input.jumpPressed && s.grounded) {
      const wasProne = s.stance === 'prone';
      s.stance = 'stand';
      if (!wasProne) {
        this.verticalVelocity = JUMP_VELOCITY;
        s.grounded = false;
      }
    }

    const canSprint = input.sprint && hasMove && !s.aiming;
    if (canSprint && s.stance !== 'stand' && s.grounded) s.stance = 'stand';
    s.sprinting = canSprint && s.stance === 'stand';

    // Camera-relative planar basis (yaw = 0 faces -Z)
    const sinCam = Math.sin(cameraYaw);
    const cosCam = Math.cos(cameraYaw);
    const dirX = -sinCam * inY + cosCam * inX;
    const dirZ = -cosCam * inY - sinCam * inX;

    const maxSpeed =
      s.stance === 'prone'
        ? PRONE_SPEED
        : s.stance === 'crouch'
          ? CROUCH_SPEED
          : s.sprinting
            ? SPRINT_SPEED
            : WALK_SPEED;

    const startX = s.position.x;
    const startZ = s.position.z;

    if (hasMove) {
      s.position.x = this.resolveAxis(s.position.x + dirX * maxSpeed * dt, s.position.z, true);
      s.position.z = this.resolveAxis(s.position.x, s.position.z + dirZ * maxSpeed * dt, false);
    }

    s.position.x = THREE.MathUtils.clamp(s.position.x, -this.yardHalfExtent, this.yardHalfExtent);
    s.position.z = THREE.MathUtils.clamp(s.position.z, -this.yardHalfExtent, this.yardHalfExtent);

    if (!s.grounded) {
      this.verticalVelocity -= GRAVITY * dt;
      s.position.y += this.verticalVelocity * dt;
      if (s.position.y <= 0) {
        s.position.y = 0;
        this.verticalVelocity = 0;
        s.grounded = true;
      }
    }

    s.speed = dt > 0 ? Math.hypot(s.position.x - startX, s.position.z - startZ) / dt : 0;
    s.moving = hasMove && s.speed > 0.15;
    if (!s.moving) s.sprinting = false;

    const targetYaw = s.aiming ? cameraYaw : hasMove ? Math.atan2(-dirX, -dirZ) : s.yaw;
    s.yaw = this.rotateToward(s.yaw, targetYaw, 1 - Math.exp(-TURN_RATE * dt));

    this.updateNoise();
  }

  public dispose(): void {
    // No external listeners or GPU resources owned
  }

  private updateNoise(): void {
    const s = this.mutableState;
    if (!s.moving || s.stance === 'prone') {
      s.noiseLevel = 0;
      s.noiseLabel = 'Silent';
    } else if (s.stance === 'crouch') {
      s.noiseLevel = 0.25;
      s.noiseLabel = 'Low';
    } else if (s.sprinting) {
      s.noiseLevel = 1.0;
      s.noiseLabel = 'Loud';
    } else {
      s.noiseLevel = 0.55;
      s.noiseLabel = 'Medium';
    }
  }

  private resolveAxis(nextX: number, nextZ: number, isX: boolean): number {
    const py = this.mutableState.position.y;
    const prevX = this.mutableState.position.x;
    const prevZ = this.mutableState.position.z;
    let result = isX ? nextX : nextZ;

    for (let i = 0; i < this.obstacles.length; i += 1) {
      const box = this.obstacles[i];
      if (py >= box.max.y + 0.5) continue;
      const xMin = box.min.x - PLAYER_RADIUS;
      const xMax = box.max.x + PLAYER_RADIUS;
      const zMin = box.min.z - PLAYER_RADIUS;
      const zMax = box.max.z + PLAYER_RADIUS;
      const curX = isX ? result : nextX;
      const curZ = isX ? nextZ : result;
      if (curX > xMin && curX < xMax && curZ > zMin && curZ < zMax) {
        result = isX ? (nextX >= prevX ? xMin : xMax) : nextZ >= prevZ ? zMin : zMax;
      }
    }
    return result;
  }

  private rotateToward(current: number, target: number, alpha: number): number {
    let diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * alpha;
  }

  private collectWorldBounds(worldGroup: THREE.Object3D): { obstacles: THREE.Box3[]; halfExtent: number } {
    worldGroup.updateMatrixWorld(true);
    const obstacles: THREE.Box3[] = [];
    let halfExtent = DEFAULT_HALF_EXTENT;

    worldGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.name === 'TrainingYardFloor') {
        const floorBox = new THREE.Box3().setFromObject(obj);
        const span = Math.min(Math.abs(floorBox.min.x), floorBox.max.x, Math.abs(floorBox.min.z), floorBox.max.z);
        if (span > 1) halfExtent = span - PLAYER_RADIUS - 0.35;
        return;
      }
      if (obj.geometry instanceof THREE.BoxGeometry) {
        obstacles.push(new THREE.Box3().setFromObject(obj));
      }
    });

    return { obstacles, halfExtent };
  }
}
