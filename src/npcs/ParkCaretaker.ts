import * as THREE from 'three';
import { PARK_WATER_TARGETS } from '../world/ParkFence';
import type { NPCRoutineTarget } from './NPCSchedule';

interface Droplet {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  speed: number;
  spreadX: number;
  spreadZ: number;
}

/**
 * Dedicated Park Caretaker helper for RAMESH (`npc_ramesh`):
 * - Mon–Sat shift: 06:00–14:00 (Sunday holiday).
 * - Waters every park tree & flowerbed in sequence every 2 in-game hours (06:00, 08:00, 10:00, 12:00).
 * - Manages visible handheld watering can + lightweight animated water-droplet spray (castShadow = false).
 */
export class ParkCaretakerHelper {
  private readonly canGroup = new THREE.Group();
  private readonly droplets: Droplet[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private attached = false;
  private isSpraying = false;

  constructor() {
    this.canGroup.name = 'CaretakerWateringCan';

    const bodyGeo = new THREE.CylinderGeometry(0.11, 0.125, 0.24, 9);
    const spoutGeo = new THREE.CylinderGeometry(0.018, 0.032, 0.24, 7);
    const roseGeo = new THREE.CylinderGeometry(0.044, 0.022, 0.04, 8);
    const handleGeo = new THREE.TorusGeometry(0.095, 0.016, 6, 12, Math.PI);
    const dropGeo = new THREE.SphereGeometry(0.022, 5, 4);

    const canMat = new THREE.MeshLambertMaterial({ color: 0x3b8f6e });
    const brassMat = new THREE.MeshLambertMaterial({ color: 0xc8a45c });
    const dropMat = new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.78 });
    this.disposables.push(bodyGeo, spoutGeo, roseGeo, handleGeo, dropGeo, canMat, brassMat, dropMat);

    const body = new THREE.Mesh(bodyGeo, canMat);
    body.position.set(0, -0.02, 0.12);
    const spout = new THREE.Mesh(spoutGeo, canMat);
    spout.position.set(0, 0.04, 0.28);
    spout.rotation.x = Math.PI * 0.34;
    const rose = new THREE.Mesh(roseGeo, brassMat);
    rose.position.set(0, 0.1, 0.38);
    rose.rotation.x = Math.PI * 0.34;
    const handle = new THREE.Mesh(handleGeo, canMat);
    handle.position.set(0, 0.08, 0.08);
    handle.rotation.y = Math.PI / 2;
    this.canGroup.add(body, spout, rose, handle);

    for (let i = 0; i < 8; i += 1) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.visible = false;
      this.canGroup.add(m);
      this.droplets.push({
        mesh: m,
        age: (i / 8) * 0.55,
        life: 0.55,
        speed: 0.75 + (i % 3) * 0.18,
        spreadX: ((i % 5) - 2) * 0.06,
        spreadZ: ((i % 3) - 1) * 0.04,
      });
    }
    this.canGroup.visible = false;
  }

  public attachToHand(handMount: THREE.Group): void {
    if (this.attached) return;
    this.attached = true;
    this.canGroup.position.set(0, -0.03, 0.05);
    handMount.add(this.canGroup);
  }

  public update(dt: number, onShift: boolean, wateringNow: boolean): void {
    this.canGroup.visible = onShift;
    this.isSpraying = onShift && wateringNow;
    // Tilt can forward when actively pouring water
    const targetPitch = this.isSpraying ? 0.52 : 0.05;
    this.canGroup.rotation.x += (targetPitch - this.canGroup.rotation.x) * Math.min(1, dt * 8);

    for (let i = 0; i < this.droplets.length; i += 1) {
      const d = this.droplets[i];
      if (!this.isSpraying) {
        d.mesh.visible = false;
        continue;
      }
      d.age = (d.age + dt) % d.life;
      const t = d.age / d.life;
      d.mesh.visible = true;
      d.mesh.position.set(
        d.spreadX * t * 2.2,
        0.09 - t * 0.48 - t * t * 0.35,
        0.4 + t * (0.48 * d.speed) + d.spreadZ * t,
      );
      const sc = 1 - t * 0.45;
      d.mesh.scale.setScalar(sc);
    }
  }

  public dispose(): void {
    this.canGroup.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
  }
}

/** True during Mon–Sat watering round hours: 06:00, 08:00, 10:00, 12:00. */
export function isRameshWateringHour(dow: number, timeFloat: number): boolean {
  if (dow === 0) return false;
  if (timeFloat < 6 || timeFloat >= 14) return false;
  const h = Math.floor(timeFloat);
  return h === 6 || h === 8 || h === 10 || h === 12;
}

/** Resolves Ramesh's sequential plant/tree target inside the Public Park (zero overlap with fountain/benches). */
export function resolveRameshParkTarget(timeFloat: number, out: NPCRoutineTarget): NPCRoutineTarget {
  const minuteInHour = (timeFloat - Math.floor(timeFloat)) * 60;
  const h = Math.floor(timeFloat);
  const watering = h === 6 || h === 8 || h === 10 || h === 12;
  const idx = watering
    ? Math.floor(minuteInHour / 5) % PARK_WATER_TARGETS.length
    : Math.floor(timeFloat * 2) % PARK_WATER_TARGETS.length;
  const pt = PARK_WATER_TARGETS[idx];
  // Corner trees (|x|=12.5) stand toward park midline so Ramesh stays wide clear of flowerbed planters
  const isCornerTree = Math.abs(pt.x) === 12.5;
  const standX = isCornerTree ? pt.x : pt.x + ((0 - pt.x) / (Math.hypot(0 - pt.x, 32 - pt.z) || 1)) * 1.15;
  const standZ = isCornerTree ? (pt.z < 32 ? pt.z + 1.15 : pt.z - 1.15) : pt.z + ((32 - pt.z) / (Math.hypot(0 - pt.x, 32 - pt.z) || 1)) * 1.15;
  out.zoneId = 'park';
  out.zoneLabel = 'Public Park';
  out.label = watering ? 'Watering Park Plants' : 'Tending Public Park';
  out.x = standX;
  out.z = standZ;
  out.y = 0;
  out.facingYaw = Math.atan2(pt.x - standX, pt.z - standZ);
  out.isSleeping = false;
  out.isSeated = false;
  return out;
}
