import * as THREE from 'three';
import { buildHousePorchGlow } from './LightGlows';
import type { Disposable } from './TownSignHelper';

export interface HouseSwitchPrompt {
  readonly houseIndex: number;
  readonly houseLabel: string;
  readonly lightOn: boolean;
  readonly fanOn: boolean;
}

interface HouseApplianceState {
  readonly houseIndex: number;
  readonly label: string;
  readonly switchX: number;
  readonly switchZ: number;
  readonly bulbMat: THREE.MeshBasicMaterial;
  readonly windowMat: THREE.MeshLambertMaterial;
  readonly porchPool: THREE.Mesh;
  readonly porchMat: THREE.MeshBasicMaterial;
  readonly lightLedMat: THREE.MeshBasicMaterial;
  readonly fanLedMat: THREE.MeshBasicMaterial;
  readonly lightRocker: THREE.Mesh;
  readonly fanRocker: THREE.Mesh;
  readonly fanPivot: THREE.Group;
  lightOn: boolean;
  fanOn: boolean;
  fanSpeed: number;
}

const SWITCH_REACH_SQ = 1.9 * 1.9;
const BULB_ON_HEX = 0xfff2c2;
const BULB_OFF_HEX = 0x3b4046;
const LED_ON_HEX = 0x38ff7a;
const LED_OFF_HEX = 0xd94848;
const FAN_MAX_RAD_S = 7.8;

/** Manages wall Light/Fan switch panels, exterior night window glow, ceiling bulbs, and spinning 3-blade fans for all 4 homes. */
export class HouseAppliances {
  private readonly houses: HouseApplianceState[] = [];
  private readonly disposables: Disposable[];
  private readonly plateGeo: THREE.BoxGeometry;
  private readonly rockerGeo: THREE.BoxGeometry;
  private readonly ledGeo: THREE.BoxGeometry;
  private readonly rodGeo: THREE.CylinderGeometry;
  private readonly hubGeo: THREE.CylinderGeometry;
  private readonly bladeGeo: THREE.BoxGeometry;
  private readonly plateMat: THREE.MeshLambertMaterial;
  private readonly rockerMat: THREE.MeshLambertMaterial;
  private readonly fanMetalMat: THREE.MeshLambertMaterial;
  private readonly fanBladeMat: THREE.MeshLambertMaterial;
  private readonly tagMat: THREE.MeshBasicMaterial;
  private readonly tagGeo: THREE.PlaneGeometry;

  constructor(disposables: Disposable[]) {
    this.disposables = disposables;
    this.plateGeo = new THREE.BoxGeometry(0.04, 0.34, 0.24);
    this.rockerGeo = new THREE.BoxGeometry(0.035, 0.08, 0.06);
    this.ledGeo = new THREE.BoxGeometry(0.02, 0.035, 0.035);
    this.rodGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.42, 6);
    this.hubGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.09, 10);
    this.bladeGeo = new THREE.BoxGeometry(0.86, 0.022, 0.14);
    this.plateMat = new THREE.MeshLambertMaterial({ color: 0xf2f4f7, emissive: 0x32383e, emissiveIntensity: 0.35 });
    this.rockerMat = new THREE.MeshLambertMaterial({ color: 0x2a333c });
    this.fanMetalMat = new THREE.MeshLambertMaterial({ color: 0x38424c });
    this.fanBladeMat = new THREE.MeshLambertMaterial({ color: 0xd9e0e6 });
    this.tagGeo = new THREE.PlaneGeometry(0.24, 0.12);
    this.tagMat = new THREE.MeshBasicMaterial({ map: this.makeSwitchLabelTex() });
    disposables.push(
      this.plateGeo, this.rockerGeo, this.ledGeo, this.rodGeo, this.hubGeo, this.bladeGeo,
      this.plateMat, this.rockerMat, this.fanMetalMat, this.fanBladeMat, this.tagGeo, this.tagMat,
    );
  }

  public createHouseWindowMat(baseWindowMat: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
    const mat = baseWindowMat.clone();
    this.disposables.push(mat);
    return mat;
  }

  public registerHouse(
    visualGroup: THREE.Group,
    houseIndex: number,
    hx: number,
    hz: number,
    bulbMat: THREE.MeshBasicMaterial,
    windowMat: THREE.MeshLambertMaterial,
  ): void {
    // Wall Light & Fan Switch Panel mounted inside East wall, South of doorway facing West (-X)
    const sx = hx + 2.99;
    const sz = hz + 1.12;
    const sy = 1.38;

    const lightLedMat = new THREE.MeshBasicMaterial({ color: LED_ON_HEX });
    const fanLedMat = new THREE.MeshBasicMaterial({ color: LED_ON_HEX });
    this.disposables.push(lightLedMat, fanLedMat);

    const plate = new THREE.Mesh(this.plateGeo, this.plateMat);
    plate.position.set(sx, sy, sz);

    const lightRocker = new THREE.Mesh(this.rockerGeo, this.rockerMat);
    lightRocker.position.set(sx - 0.022, sy + 0.06, sz + 0.025);
    lightRocker.rotation.z = -0.22;

    const fanRocker = new THREE.Mesh(this.rockerGeo, this.rockerMat);
    fanRocker.position.set(sx - 0.022, sy - 0.06, sz + 0.025);
    fanRocker.rotation.z = -0.22;

    const lightLed = new THREE.Mesh(this.ledGeo, lightLedMat);
    lightLed.position.set(sx - 0.022, sy + 0.06, sz - 0.055);
    const fanLed = new THREE.Mesh(this.ledGeo, fanLedMat);
    fanLed.position.set(sx - 0.022, sy - 0.06, sz - 0.055);

    const tag = new THREE.Mesh(this.tagGeo, this.tagMat);
    tag.position.set(sx - 0.022, sy + 0.25, sz);
    tag.rotation.y = -Math.PI / 2;

    // 3-Blade Ceiling Fan offset slightly East of pendant lamp (hx+0.6, hz) so both are clearly visible
    const fx = hx + 0.58;
    const fz = hz;
    const rod = new THREE.Mesh(this.rodGeo, this.fanMetalMat);
    rod.position.set(fx, 3.94, fz);

    const fanPivot = new THREE.Group();
    fanPivot.position.set(fx, 3.72, fz);
    const hub = new THREE.Mesh(this.hubGeo, this.fanMetalMat);
    fanPivot.add(hub);
    for (let b = 0; b < 3; b += 1) {
      const ang = (b * Math.PI * 2) / 3;
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.y = ang;
      const blade = new THREE.Mesh(this.bladeGeo, this.fanBladeMat);
      blade.position.set(0.52, 0, 0);
      blade.rotation.x = 0.08;
      bladeWrap.add(blade);
      fanPivot.add(bladeWrap);
    }

    visualGroup.add(plate, lightRocker, fanRocker, lightLed, fanLed, tag, rod, fanPivot);

    const porch = buildHousePorchGlow(visualGroup, hx, hz, this.disposables);
    this.houses.push({
      houseIndex,
      label: houseIndex === 0 ? 'Safe House #1' : `House #${houseIndex + 1}`,
      switchX: sx,
      switchZ: sz,
      bulbMat,
      windowMat,
      porchPool: porch.pool,
      porchMat: porch.mat,
      lightLedMat,
      fanLedMat,
      lightRocker,
      fanRocker,
      fanPivot,
      lightOn: true,
      fanOn: true,
      fanSpeed: FAN_MAX_RAD_S,
    });
  }

  public isLightOn(houseIndex: number): boolean {
    return this.houses[houseIndex]?.lightOn ?? true;
  }

  public setHousePower(houseIndex: number, lightOn: boolean, fanOn: boolean, nightGlow = 0, instant = false): void {
    const h = this.houses[houseIndex];
    if (!h) return;
    h.lightOn = lightOn;
    h.fanOn = fanOn;
    h.bulbMat.color.setHex(lightOn ? BULB_ON_HEX : BULB_OFF_HEX);
    h.lightLedMat.color.setHex(lightOn ? LED_ON_HEX : LED_OFF_HEX);
    h.lightRocker.rotation.z = lightOn ? -0.22 : 0.22;
    h.fanLedMat.color.setHex(fanOn ? LED_ON_HEX : LED_OFF_HEX);
    h.fanRocker.rotation.z = fanOn ? -0.22 : 0.22;
    if (instant) {
      h.fanSpeed = fanOn ? FAN_MAX_RAD_S : 0;
      h.windowMat.emissiveIntensity = lightOn ? 0.06 + nightGlow * 1.05 : 0;
    }
  }

  public toggleLight(houseIndex: number): boolean {
    const h = this.houses[houseIndex];
    if (!h) return false;
    this.setHousePower(houseIndex, !h.lightOn, h.fanOn);
    return h.lightOn;
  }

  public toggleFan(houseIndex: number): boolean {
    const h = this.houses[houseIndex];
    if (!h) return false;
    this.setHousePower(houseIndex, h.lightOn, !h.fanOn);
    return h.fanOn;
  }

  public getActiveSwitchPrompt(playerPos: THREE.Vector3): HouseSwitchPrompt | null {
    if (playerPos.y > 1.8) return null;
    for (let i = 0; i < this.houses.length; i += 1) {
      const h = this.houses[i];
      const houseZ = h.switchZ - 1.12;
      if (playerPos.x > h.switchX + 0.04 || playerPos.x < h.switchX - 6.1) continue;
      if (Math.abs(playerPos.z - houseZ) > 3.05) continue;
      // Keep doorway center clear so KeyE opens/closes front door without getting stolen
      if (playerPos.z < houseZ + 0.42 && playerPos.x > h.switchX - 0.9) continue;
      const dx = playerPos.x - h.switchX;
      const dz = playerPos.z - h.switchZ;
      if (dx * dx + dz * dz <= SWITCH_REACH_SQ) {
        return { houseIndex: h.houseIndex, houseLabel: h.label, lightOn: h.lightOn, fanOn: h.fanOn };
      }
    }
    return null;
  }

  public update(dt: number, nightGlow: number, playerPos?: THREE.Vector3): void {
    const blend = 1 - Math.exp(-3.5 * dt);
    const px = playerPos?.x ?? 0, pz = playerPos?.z ?? 0;
    for (let i = 0; i < this.houses.length; i += 1) {
      const h = this.houses[i];
      h.fanSpeed += ((h.fanOn ? FAN_MAX_RAD_S : 0) - h.fanSpeed) * blend;
      if (h.fanSpeed > 0.02) {
        const dx = px - (h.switchX - 2.41), dz = pz - (h.switchZ - 1.12);
        if (!playerPos || dx * dx + dz * dz <= 784) h.fanPivot.rotation.y += h.fanSpeed * dt;
      }
      const winTarget = h.lightOn ? 0.06 + nightGlow * 1.05 : 0;
      if (Math.abs(h.windowMat.emissiveIntensity - winTarget) > 0.01) h.windowMat.emissiveIntensity = winTarget;
      const showPorch = h.lightOn && nightGlow > 0.12;
      h.porchPool.visible = showPorch;
      if (showPorch) h.porchMat.opacity = Math.min(0.26, nightGlow * 0.28);
    }
  }

  private makeSwitchLabelTex(): THREE.CanvasTexture {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#151f28'; ctx.fillRect(0, 0, 128, 64);
      ctx.strokeStyle = '#f0c96d'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 124, 60);
      ctx.fillStyle = '#fff5dc'; ctx.font = 'bold 20px ui-monospace, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('LGT/FAN', 64, 33);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
