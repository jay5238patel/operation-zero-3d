import * as THREE from 'three';
import { createZoneSign, OfficeStatusSign, type Disposable } from './TownSignHelper';
import { HOUSE_SLOTS } from './TownZones';
import { buildMarketSquare, buildPublicPark } from './TownZonesBuilder';

/**
 * Builds the 4 surrounding low-poly town zones around the existing Training Yard:
 * 1. Residential Houses (West / SW)
 * 2. Office Complex w/ dynamic OPEN/CLOSED billboard (East / SE)
 * 3. Public Park (South)
 * 4. Market Square (North, linking seamlessly to the Ration Stall)
 *
 * Solid BoxGeometry bodies go into `worldGroup` (auto-collided by PlayerController).
 * Non-blocking roofs, awnings, signs, trees, and ground pads go into `visualGroup` (scene sibling).
 */
export class TownDistrict {
  public readonly colliderGroup = new THREE.Group();
  public readonly visualGroup = new THREE.Group();
  private readonly disposables: Disposable[] = [];
  private readonly officeSign: OfficeStatusSign;
  private readonly officeLampMat: THREE.MeshBasicMaterial;
  private lastOfficeOpen: boolean | null = null;

  constructor(scene: THREE.Scene, worldGroup: THREE.Group) {
    this.colliderGroup.name = 'TownDistrictColliders';
    this.visualGroup.name = 'TownDistrictVisuals';

    this.officeSign = new OfficeStatusSign(this.disposables);
    this.officeLampMat = new THREE.MeshBasicMaterial({ color: 0x38d39f });
    this.disposables.push(this.officeLampMat);

    const ctx = {
      colliderGroup: this.colliderGroup,
      visualGroup: this.visualGroup,
      disposables: this.disposables,
      addPad: (w: number, d: number, x: number, z: number, color: number) => this.addPad(w, d, x, z, color),
    };
    this.buildResidentialHouses();
    this.buildOfficeComplex();
    buildPublicPark(ctx);
    buildMarketSquare(ctx);

    // Add solid colliders BEFORE PlayerController collects BoxGeometry bounds
    worldGroup.add(this.colliderGroup);
    scene.add(this.visualGroup);
    this.setOfficeOpen(true);
  }

  public setOfficeOpen(isOpen: boolean): void {
    if (this.lastOfficeOpen === isOpen) return;
    this.lastOfficeOpen = isOpen;
    this.officeSign.setOpen(isOpen);
    this.officeLampMat.color.setHex(isOpen ? 0x38d39f : 0xef5350);
  }

  public dispose(): void {
    this.colliderGroup.removeFromParent();
    this.visualGroup.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
  }

  private addPad(w: number, d: number, x: number, z: number, color: number): void {
    const geo = new THREE.PlaneGeometry(w, d);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.96, metalness: 0.02 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.014, z);
    mesh.receiveShadow = true;
    this.visualGroup.add(mesh);
    this.disposables.push(geo, mat);
  }

  private buildResidentialHouses(): void {
    this.addPad(17, 45, -34, 14.5, 0x565e54);

    const bodyGeo = new THREE.BoxGeometry(6.6, 4.2, 6.4);
    const roofGeo = new THREE.ConeGeometry(5.5, 2.5, 4);
    const doorGeo = new THREE.BoxGeometry(0.18, 2.1, 1.3);
    const winGeo = new THREE.PlaneGeometry(1.1, 1.0);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x4d3629, roughness: 0.85 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xcbe4f5 });
    this.disposables.push(bodyGeo, roofGeo, doorGeo, winGeo, doorMat, winMat);

    for (let i = 0; i < HOUSE_SLOTS.length; i += 1) {
      const h = HOUSE_SLOTS[i];
      const wallMat = new THREE.MeshStandardMaterial({ color: h.wallColor, roughness: 0.9 });
      const roofMat = new THREE.MeshStandardMaterial({ color: h.roofColor, roughness: 0.82 });
      this.disposables.push(wallMat, roofMat);

      const house = new THREE.Mesh(bodyGeo, wallMat);
      house.name = `House_${i}`;
      house.position.set(h.x, 2.1, h.z);
      house.castShadow = true;
      house.receiveShadow = true;
      this.colliderGroup.add(house);

      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.set(h.x, 5.45, h.z);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      this.visualGroup.add(roof);

      const door = new THREE.Mesh(doorGeo, doorMat);
      door.position.set(h.x + 3.32, 1.05, h.z);
      this.visualGroup.add(door);

      const winA = new THREE.Mesh(winGeo, winMat);
      winA.position.set(h.x + 3.32, 2.7, h.z - 1.7);
      winA.rotation.y = Math.PI / 2;
      const winB = winA.clone();
      winB.position.z = h.z + 1.7;
      this.visualGroup.add(winA, winB);
    }

    const sign = createZoneSign('RESIDENTIAL', '#d98a6c', 6.4, 1.5, this.disposables);
    sign.position.set(-29.5, 4.4, 14.5);
    sign.rotation.y = Math.PI / 2;
    this.visualGroup.add(sign);
  }

  private buildOfficeComplex(): void {
    this.addPad(18, 30, 33, 8.5, 0x525d69);

    const mainGeo = new THREE.BoxGeometry(10.5, 9.2, 18.0);
    const mainMat = new THREE.MeshStandardMaterial({ color: 0x3f5468, roughness: 0.55, metalness: 0.25 });
    const annexGeo = new THREE.BoxGeometry(6.5, 3.6, 5.0);
    const annexMat = new THREE.MeshStandardMaterial({ color: 0x51687c, roughness: 0.65, metalness: 0.15 });
    const glassGeo = new THREE.PlaneGeometry(16.0, 1.55);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x99d1f0, roughness: 0.18, metalness: 0.55 });
    const lampGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
    this.disposables.push(mainGeo, mainMat, annexGeo, annexMat, glassGeo, glassMat, lampGeo);

    const mainBuilding = new THREE.Mesh(mainGeo, mainMat);
    mainBuilding.name = 'OfficeMainBuilding';
    mainBuilding.position.set(36.5, 4.6, 6.0);
    mainBuilding.castShadow = true;
    mainBuilding.receiveShadow = true;
    this.colliderGroup.add(mainBuilding);

    const annex = new THREE.Mesh(annexGeo, annexMat);
    annex.name = 'OfficeAnnex';
    annex.position.set(35.0, 1.8, 19.5);
    annex.castShadow = true;
    annex.receiveShadow = true;
    this.colliderGroup.add(annex);

    for (let floor = 0; floor < 2; floor += 1) {
      const strip = new THREE.Mesh(glassGeo, glassMat);
      strip.position.set(31.22, 3.2 + floor * 3.1, 6.0);
      strip.rotation.y = -Math.PI / 2;
      this.visualGroup.add(strip);
    }

    const titleSign = createZoneSign('OFFICE COMPLEX', '#5ca7e6', 8.0, 1.8, this.disposables);
    titleSign.position.set(31.18, 8.2, 6.0);
    titleSign.rotation.y = -Math.PI / 2;
    this.visualGroup.add(titleSign);

    this.officeSign.mesh.position.set(31.12, 5.1, 6.0);
    this.officeSign.mesh.rotation.y = -Math.PI / 2;
    this.visualGroup.add(this.officeSign.mesh);

    const lamp = new THREE.Mesh(lampGeo, this.officeLampMat);
    lamp.position.set(31.05, 6.65, 6.0);
    lamp.rotation.z = Math.PI / 2;
    this.visualGroup.add(lamp);
  }
}
