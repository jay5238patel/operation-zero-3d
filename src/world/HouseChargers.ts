import * as THREE from 'three';
import { CAFETERIA_X, CAFETERIA_Z } from './MarketCafeteria';
import { OFFICE_CENTER_X, OFFICE_CENTER_Z } from './OfficeStairs';
import { HOUSE_SLOTS } from './ResidentialLayout';

export interface ChargerDock {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const CHARGER_REACH_SQ = 2.35 * 2.35;

/**
 * Visible Wall Phone Charger Docks inside ALL 11 residential houses (beside desk/bed)
 * + 1 spare socket inside the Office Complex + 1 at Market Cafeteria.
 */
export class HouseChargers {
  public readonly group = new THREE.Group();
  public readonly docks: ChargerDock[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene) {
    this.group.name = 'WallPhoneChargers';

    const plateGeo = new THREE.BoxGeometry(0.06, 0.24, 0.18);
    const cradleGeo = new THREE.BoxGeometry(0.12, 0.04, 0.14);
    const ledGeo = new THREE.BoxGeometry(0.03, 0.04, 0.04);
    const cordGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6);

    const plateMat = new THREE.MeshLambertMaterial({ color: 0xf0f4f7, emissive: 0x243038, emissiveIntensity: 0.25 });
    const cradleMat = new THREE.MeshLambertMaterial({ color: 0x2c3640 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x38ff9c });
    const cordMat = new THREE.MeshLambertMaterial({ color: 0x1e242a });
    this.disposables.push(plateGeo, cradleGeo, ledGeo, cordGeo, plateMat, cradleMat, ledMat, cordMat);

    const addDock = (id: string, label: string, x: number, y: number, z: number, rotY: number): void => {
      const dock = new THREE.Group();
      dock.position.set(x, y, z);
      dock.rotation.y = rotY;
      const plate = new THREE.Mesh(plateGeo, plateMat);
      const cradle = new THREE.Mesh(cradleGeo, cradleMat);
      cradle.position.set(0.06, -0.1, 0);
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0.035, 0.06, 0);
      const cord = new THREE.Mesh(cordGeo, cordMat);
      cord.position.set(0.045, -0.02, 0.04);
      dock.add(plate, cradle, led, cord);
      this.group.add(dock);
      this.docks.push({ id, label, x, y, z });
    };

    // All 11 individual NPC houses (mounted on North interior wall above/beside desk, clear of bed & door)
    for (let i = 0; i < HOUSE_SLOTS.length; i += 1) {
      const h = HOUSE_SLOTS[i];
      addDock(`charger_house_${i}`, `House #${i + 1}`, h.x - 2.98, 1.18, h.z - 0.55, 0);
    }
    // Spare charger inside Office Complex Ground Floor (East wall near reception desk)
    addDock('charger_office', 'Office Socket', OFFICE_CENTER_X + 4.78, 1.18, OFFICE_CENTER_Z - 4.0, Math.PI);
    // Spare charger at Market Cafeteria counter pillar
    addDock('charger_cafe', 'Cafeteria Socket', CAFETERIA_X + 2.35, 1.12, CAFETERIA_Z + 0.9, Math.PI);

    scene.add(this.group);
  }

  public getActiveDock(pos: THREE.Vector3): ChargerDock | null {
    for (let i = 0; i < this.docks.length; i += 1) {
      const d = this.docks[i];
      if (Math.abs(pos.y - (d.y - 1.1)) > 1.5) continue;
      const dx = pos.x - d.x;
      const dz = pos.z - d.z;
      if (dx * dx + dz * dz <= CHARGER_REACH_SQ) return d;
    }
    return null;
  }

  public dispose(): void {
    this.group.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
  }
}
