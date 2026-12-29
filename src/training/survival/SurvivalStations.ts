import * as THREE from 'three';
import type { CircleCollider } from '../../player/PlayerCollision';
import type { PlayerState } from '../../player/PlayerController';
import {
  buildCarriedCrate,
  buildDropPad,
  buildPickupPad,
  buildRationStall,
  buildShelterCot,
  buildWaterCamp,
  getSurvivalPostColliders,
  type Disposable,
  type ZoneHandle,
} from './StationBuilders';

export type StationId = 'water_camp' | 'oddjob_pickup' | 'oddjob_drop' | 'ration_stall' | 'shelter_cot' | 'cafeteria';

export interface StationPrompt {
  readonly id: StationId;
  readonly label: string;
  readonly actionLabel: string;
}

interface StationAnchor {
  id: StationId;
  x: number;
  z: number;
  radius: number;
  zone: ZoneHandle;
  prompt: StationPrompt;
}

interface LabelEntry {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  worldPos: THREE.Vector3;
}

const INTERACT_RADIUS = 3.2;
const LABEL_FADE_START = 5.5;
const LABEL_HIDE_DIST = 3.2;
const LABEL_FADE_RANGE = LABEL_FADE_START - LABEL_HIDE_DIST;
const LABEL_NEAR_MARGIN = 1.25;
const LABEL_WORLD_WIDTH = 2.6;
const LABEL_WORLD_HEIGHT = 0.75;

/** Manages the 4 perimeter survival stations, proximity prompts, and carried crate mesh. */
export class SurvivalStations {
  public readonly group = new THREE.Group();
  public readonly circleColliders: CircleCollider[] = getSurvivalPostColliders();
  private readonly disposables: Disposable[] = [];
  private readonly anchors: StationAnchor[] = [];
  private readonly labels: LabelEntry[] = [];
  private readonly camForward = new THREE.Vector3();
  private readonly topCrate: THREE.Mesh;
  private readonly carriedCrate: THREE.Mesh;
  private readonly dropZone: ZoneHandle;

  private activePrompt: StationPrompt | null = null;
  private pulseTime = 0;

  constructor(scene: THREE.Scene, worldGroup: THREE.Group) {
    this.group.name = 'SurvivalStations';

    const water = buildWaterCamp(this.disposables);
    water.group.position.set(-12, 0, -2);
    this.group.add(water.group);
    this.anchors.push({
      id: 'water_camp',
      x: -12,
      z: -2,
      radius: INTERACT_RADIUS,
      zone: water.zone,
      prompt: { id: 'water_camp', label: 'WATER CAMP', actionLabel: 'USE · WATER CAMP' },
    });

    const pickup = buildPickupPad(this.disposables);
    pickup.group.position.set(12, 0, -1);
    this.topCrate = pickup.topCrate;
    this.group.add(pickup.group);
    this.anchors.push({
      id: 'oddjob_pickup',
      x: 12,
      z: -1,
      radius: INTERACT_RADIUS,
      zone: pickup.zone,
      prompt: { id: 'oddjob_pickup', label: 'ODD-JOB YARD', actionLabel: 'PICK CRATE' },
    });

    const drop = buildDropPad(this.disposables);
    drop.group.position.set(12, 0, -12);
    this.dropZone = drop.zone;
    this.group.add(drop.group);
    this.anchors.push({
      id: 'oddjob_drop',
      x: 12,
      z: -12,
      radius: INTERACT_RADIUS,
      zone: drop.zone,
      prompt: { id: 'oddjob_drop', label: 'DROP ZONE', actionLabel: 'DROP CRATE (+₹50)' },
    });

    const ration = buildRationStall(this.disposables);
    ration.group.position.set(0, 0, -12.0);
    this.group.add(ration.group);
    this.anchors.push({
      id: 'ration_stall',
      x: 0,
      z: -12.0,
      radius: INTERACT_RADIUS,
      zone: ration.zone,
      prompt: { id: 'ration_stall', label: 'RATION STALL', actionLabel: 'USE · RATION' },
    });

    const shelter = buildShelterCot(this.disposables);
    shelter.group.position.set(-12, 0, 12);
    this.group.add(shelter.group);
    this.anchors.push({
      id: 'shelter_cot',
      x: -12,
      z: 12,
      radius: INTERACT_RADIUS,
      zone: shelter.zone,
      prompt: { id: 'shelter_cot', label: 'SAFE SHELTER', actionLabel: 'USE · SHELTER' },
    });

    // Add BEFORE PlayerController construction so BoxGeometry props become colliders
    worldGroup.add(this.group);
    worldGroup.updateMatrixWorld(true);
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Sprite && obj.material instanceof THREE.SpriteMaterial) {
        obj.scale.set(LABEL_WORLD_WIDTH, LABEL_WORLD_HEIGHT, 1);
        const worldPos = new THREE.Vector3();
        obj.getWorldPosition(worldPos);
        this.labels.push({ sprite: obj, material: obj.material, worldPos });
      }
    });

    // Carried crate lives on scene (never inside worldGroup) so it is not a static collider
    this.carriedCrate = buildCarriedCrate(this.disposables);
    scene.add(this.carriedCrate);
  }

  public getActivePrompt(): StationPrompt | null {
    return this.activePrompt;
  }

  public update(deltaSeconds: number, playerState: PlayerState, carryingCrate: boolean): void {
    this.pulseTime += Math.min(Math.max(deltaSeconds, 0), 0.1);

    this.topCrate.visible = !carryingCrate;
    this.carriedCrate.visible = carryingCrate;
    if (carryingCrate) {
      const fwdX = -Math.sin(playerState.yaw);
      const fwdZ = -Math.cos(playerState.yaw);
      const height = playerState.stance === 'prone' ? 0.45 : playerState.stance === 'crouch' ? 0.72 : 1.05;
      this.carriedCrate.position.set(
        playerState.position.x + fwdX * 0.62,
        playerState.position.y + height,
        playerState.position.z + fwdZ * 0.62,
      );
      this.carriedCrate.rotation.y = playerState.yaw;
    }

    // Highlight drop zone ring clearly while player is carrying a crate
    if (carryingCrate) {
      const wave = 0.5 + 0.5 * Math.sin(this.pulseTime * 5);
      this.dropZone.ringMat.opacity = 0.6 + 0.38 * wave;
      this.dropZone.fillMat.opacity = 0.18 + 0.16 * wave;
    } else {
      this.dropZone.ringMat.opacity = 0.55;
      this.dropZone.fillMat.opacity = 0.1;
    }

    const px = playerState.position.x;
    const pz = playerState.position.z;
    let best: StationAnchor | null = null;
    let bestDistSq = Infinity;

    for (let i = 0; i < this.anchors.length; i += 1) {
      const anchor = this.anchors[i];
      if (anchor.id === 'oddjob_pickup' && carryingCrate) continue;
      if (anchor.id === 'oddjob_drop' && !carryingCrate) continue;

      const dx = px - anchor.x;
      const dz = pz - anchor.z;
      const distSq = dx * dx + dz * dz;
      const rSq = anchor.radius * anchor.radius;
      if (distSq <= rSq && distSq < bestDistSq) {
        bestDistSq = distSq;
        best = anchor;
      }
    }

    this.activePrompt = best ? best.prompt : null;
  }

  /** Fades and hides floating station signs close to the camera or near plane. */
  public updateLabels(camera: THREE.PerspectiveCamera): void {
    const camPos = camera.position;
    camera.getWorldDirection(this.camForward);
    const fx = this.camForward.x;
    const fy = this.camForward.y;
    const fz = this.camForward.z;
    const minDepth = camera.near + LABEL_NEAR_MARGIN;

    for (let i = 0; i < this.labels.length; i += 1) {
      const entry = this.labels[i];
      const dx = entry.worldPos.x - camPos.x;
      const dy = entry.worldPos.y - camPos.y;
      const dz = entry.worldPos.z - camPos.z;
      const depth = dx * fx + dy * fy + dz * fz;

      if (depth <= minDepth) {
        entry.sprite.visible = false;
        entry.material.opacity = 0;
        continue;
      }

      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist <= LABEL_HIDE_DIST) {
        entry.sprite.visible = false;
        entry.material.opacity = 0;
        continue;
      }

      const t = Math.min(Math.max((dist - LABEL_HIDE_DIST) / LABEL_FADE_RANGE, 0), 1);
      entry.sprite.visible = true;
      entry.material.opacity = t * t * (3 - 2 * t);
    }
  }

  public dispose(): void {
    this.group.removeFromParent();
    this.carriedCrate.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
  }
}
