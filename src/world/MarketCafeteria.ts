import * as THREE from 'three';
import type { Disposable, SignFadeEntry } from './TownSignHelper';

export const CAFETERIA_X = 13.0;
export const CAFETERIA_Z = -36.5;
export const CAFETERIA_COUNTER_PROMPT_X = 13.0;
export const CAFETERIA_COUNTER_PROMPT_Z = -34.5;
export const CAFETERIA_REACH_SQ = 2.65 * 2.65;
export const CAFETERIA_VENDOR_SPOT = { x: 13.0, z: -38.25, facingYaw: 0 };

export interface CafeChairSlot {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly floorY: number;
  readonly npcFacingYaw: number;
  readonly exitX: number;
  readonly exitZ: number;
}

export const CAFE_CHAIR_SLOTS: ReadonlyArray<CafeChairSlot> = [
  { id: 'cafe_c0', label: 'Cafe Chair', x: 9.45, z: -31.6, floorY: 0, npcFacingYaw: Math.PI / 2, exitX: 9.45, exitZ: -30.55 },
  { id: 'cafe_c1', label: 'Cafe Chair', x: 11.35, z: -31.6, floorY: 0, npcFacingYaw: -Math.PI / 2, exitX: 11.35, exitZ: -30.55 },
  { id: 'cafe_c2', label: 'Cafe Chair', x: 13.85, z: -31.6, floorY: 0, npcFacingYaw: Math.PI / 2, exitX: 13.85, exitZ: -30.55 },
  { id: 'cafe_c3', label: 'Cafe Chair', x: 15.75, z: -31.6, floorY: 0, npcFacingYaw: -Math.PI / 2, exitX: 15.75, exitZ: -30.55 },
];

/** Low-poly Market Cafeteria with solid counter, espresso/chai machine, live OPEN/CLOSED sign, and outdoor seating. */
export class MarketCafeteria {
  private readonly statusMat: THREE.MeshBasicMaterial;
  private readonly openTex: THREE.CanvasTexture;
  private readonly closedTex: THREE.CanvasTexture;
  private readonly lightDotMat: THREE.MeshBasicMaterial;
  private lastOpen: boolean | null = null;

  constructor(colliderGroup: THREE.Group, visualGroup: THREE.Group, disposables: Disposable[], fadeRegistry?: SignFadeEntry[]) {
    const cx = CAFETERIA_X;
    const cz = CAFETERIA_Z;

    const woodMat = new THREE.MeshLambertMaterial({ color: 0x5d3d28 });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xe8dfd1 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xb85234 });
    const steelMat = new THREE.MeshLambertMaterial({ color: 0x9aa6b2 });
    const brassMat = new THREE.MeshLambertMaterial({ color: 0xd9a14c });
    const cupMat = new THREE.MeshLambertMaterial({ color: 0xf7f5f0 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
    const postMat = new THREE.MeshLambertMaterial({ color: 0x2d2621 });
    const chairMat = new THREE.MeshLambertMaterial({ color: 0x423026 });
    const tableMat = new THREE.MeshLambertMaterial({ color: 0x7c5439 });
    const shadowGeo = new THREE.PlaneGeometry(5.9, 2.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x090e12, transparent: true, opacity: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
    });
    disposables.push(
      woodMat, trimMat, roofMat, steelMat, brassMat, cupMat, bulbMat, postMat, chairMat, tableMat, shadowGeo, shadowMat,
    );

    const addSolid = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): void => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(geo, mat);
      m.name = name; m.position.set(x, y, z); m.receiveShadow = name === 'CafeteriaCounter';
      colliderGroup.add(m);
      disposables.push(geo);
    };
    const addVis = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): THREE.Mesh => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      visualGroup.add(m);
      disposables.push(geo);
      return m;
    };

    // Main service counter (solid collider) + marble top + warm base shadow
    addSolid('CafeteriaCounter', 5.4, 1.15, 1.8, cx, 0.575, cz, woodMat);
    addVis(5.58, 0.1, 1.98, cx, 1.18, cz, trimMat);
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.rotation.x = -Math.PI / 2; sh.position.set(cx, 0.036, cz);
    visualGroup.add(sh);

    // Posts & warm pitched terracotta canopy extending slightly South over order area
    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.85, 7);
    disposables.push(postGeo);
    for (const [px, pz] of [[cx - 2.5, cz + 0.78], [cx + 2.5, cz + 0.78], [cx - 2.5, cz - 0.8], [cx + 2.5, cz - 0.8]]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, 1.425, pz);
      visualGroup.add(post);
    }
    const roof = addVis(5.8, 0.14, 3.25, cx, 2.86, cz + 0.36, roofMat);
    roof.rotation.x = 0.14;

    // Espresso / Chai machine props + kettle + stacked cups on countertop (y=1.23)
    addVis(0.76, 0.56, 0.52, cx - 1.35, 1.51, cz - 0.1, steelMat);
    addVis(0.14, 0.18, 0.14, cx - 1.52, 1.4, cz + 0.22, brassMat);
    addVis(0.14, 0.18, 0.14, cx - 1.18, 1.4, cz + 0.22, brassMat);
    const kettleGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.34, 8);
    const cupGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.12, 7);
    const bulbGeo = new THREE.SphereGeometry(0.1, 8, 6);
    disposables.push(kettleGeo, cupGeo, bulbGeo);
    const kettle = new THREE.Mesh(kettleGeo, brassMat);
    kettle.position.set(cx - 0.25, 1.4, cz + 0.15);
    visualGroup.add(kettle);
    for (let i = 0; i < 4; i += 1) {
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(cx + 0.75 + (i % 2) * 0.2, 1.29 + Math.floor(i / 2) * 0.12, cz + 0.2);
      visualGroup.add(cup);
    }
    for (const bx of [cx - 1.3, cx + 1.3]) {
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(bx, 2.55, cz + 0.9);
      visualGroup.add(bulb);
    }

    // Compact fascia signboard ("CAFETERIA · 11AM–7PM") lowered & fade-enabled so Portrait HUD stays unobstructed
    const signGroup = new THREE.Group();
    signGroup.position.set(cx, 2.52, cz + 1.56);
    const signTex = this.makeTitleTex();
    const signGeo = new THREE.PlaneGeometry(3.05, 0.5);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, opacity: 1 });
    const signBackMat = new THREE.MeshLambertMaterial({ color: 0x2d2621, transparent: true, opacity: 1 });
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.58, 0.08), signBackMat);
    const signFace = new THREE.Mesh(signGeo, signMat);
    signFace.position.z = 0.046;
    signGroup.add(signBack, signFace);

    // Compact live OPEN / CLOSED badge tucked right beneath the fascia board
    this.openTex = this.makeStatusTex('OPEN', '#103527', '#38d39f');
    this.closedTex = this.makeStatusTex('CLOSED', '#3a1618', '#ef5350');
    this.statusMat = new THREE.MeshBasicMaterial({ map: this.closedTex, transparent: true, opacity: 1 });
    const statusGeo = new THREE.PlaneGeometry(0.92, 0.27);
    const statusBackGeo = new THREE.BoxGeometry(1.0, 0.33, 0.07);
    const statusFace = new THREE.Mesh(statusGeo, this.statusMat);
    statusFace.position.set(0, -0.38, 0.36);
    const statusBack = new THREE.Mesh(statusBackGeo, signBackMat);
    statusBack.position.set(0, -0.38, 0.32);
    this.lightDotMat = new THREE.MeshBasicMaterial({ color: 0xef5350, transparent: true, opacity: 1 });
    const dot = new THREE.Mesh(bulbGeo, this.lightDotMat);
    dot.scale.setScalar(0.55);
    dot.position.set(0.62, -0.38, 0.36);
    signGroup.add(statusBack, statusFace, dot);
    visualGroup.add(signGroup);
    fadeRegistry?.push({ target: signGroup, materials: [signMat, signBackMat, this.statusMat, this.lightDotMat], worldPos: new THREE.Vector3() });
    disposables.push(signTex, signGeo, signMat, signBackMat, signBack.geometry, this.openTex, this.closedTex, this.statusMat, statusGeo, statusBackGeo, this.lightDotMat);

    // Outdoor Cafe Tables + sit-able Chairs (ALL solid colliders!)
    for (const [ti, tx] of [10.4, 14.8].entries()) {
      addSolid(`CafeTable_${ti}`, 0.96, 0.74, 0.96, tx, 0.37, -31.6, tableMat);
      addVis(1.06, 0.06, 1.06, tx, 0.75, -31.6, trimMat);
      const tCup = new THREE.Mesh(cupGeo, cupMat);
      tCup.position.set(tx - 0.14, 0.84, -31.6 + 0.1);
      visualGroup.add(tCup);
    }
    for (let i = 0; i < CAFE_CHAIR_SLOTS.length; i += 1) {
      const c = CAFE_CHAIR_SLOTS[i];
      addSolid(`CafeChair_${i}`, 0.46, 0.44, 0.46, c.x, 0.22, c.z, chairMat);
      const backDir = c.npcFacingYaw > 0 ? -0.2 : 0.2;
      addVis(0.06, 0.44, 0.46, c.x + backDir, 0.64, c.z, chairMat);
    }
    this.setOpen(false);
  }

  public setOpen(isOpen: boolean): void {
    if (this.lastOpen === isOpen) return;
    this.lastOpen = isOpen;
    this.statusMat.map = isOpen ? this.openTex : this.closedTex;
    this.statusMat.needsUpdate = true;
    this.lightDotMat.color.setHex(isOpen ? 0x38ff7a : 0xef5350);
  }

  private makeTitleTex(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#241710';
      ctx.fillRect(0, 0, 512, 96);
      ctx.strokeStyle = '#f2b866';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, 504, 88);
      ctx.fillStyle = '#ffe9bd';
      ctx.font = '800 38px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CAFETERIA · 11AM–7PM', 256, 50);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  private makeStatusTex(text: string, bg: string, fg: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 80;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 80);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, 248, 72);
      ctx.fillStyle = fg;
      ctx.font = '800 42px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 42);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
}
