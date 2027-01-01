import * as THREE from 'three';
import type { CircleCollider, DynamicBoxCollider } from '../player/PlayerCollision';

export interface Disposable {
  dispose: () => void;
}

export interface SignFadeEntry {
  target: THREE.Object3D;
  materials: THREE.Material[];
  worldPos: THREE.Vector3;
}

const FADE_START = 9.0;
const FADE_HIDE = 4.4;
const FADE_RANGE = FADE_START - FADE_HIDE;
const NEAR_MARGIN = 1.4;

/** Creates a grounded architectural entrance sign with twin posts, plinths, and bezel frame. */
export function createZoneSign(
  text: string,
  accentHex: string,
  width: number,
  height: number,
  centerY: number,
  disposables: Disposable[],
  fadeRegistry: SignFadeEntry[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = `ZoneSign_${text.replace(/\s+/g, '_')}`;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141e27';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillRect(0, 118, 512, 10);
    ctx.fillStyle = '#eef3f7';
    ctx.font = '700 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const faceGeo = new THREE.PlaneGeometry(width, height);
  const faceMat = new THREE.MeshLambertMaterial({
    map: tex,
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
  });

  const frameGeo = new THREE.BoxGeometry(width + 0.14, height + 0.14, 0.08);
  const frameMat = new THREE.MeshLambertMaterial({
    color: 0x262e36,
    transparent: true,
    opacity: 1,
  });

  const postHeight = Math.max(0.4, centerY - height * 0.5 + 0.04);
  const postGeo = new THREE.CylinderGeometry(0.055, 0.065, postHeight, 8);
  const plinthGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.12, 8);
  const plinthMat = new THREE.MeshLambertMaterial({ color: 0x767a7d });

  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.position.y = centerY;

  const faceFront = new THREE.Mesh(faceGeo, faceMat);
  faceFront.position.set(0, centerY, 0.045);
  const faceBack = new THREE.Mesh(faceGeo, faceMat);
  faceBack.position.set(0, centerY, -0.045);
  faceBack.rotation.y = Math.PI;

  const offsetX = Math.max(0.35, width * 0.38);
  const postL = new THREE.Mesh(postGeo, frameMat);
  postL.position.set(-offsetX, postHeight * 0.5, 0);
  const postR = new THREE.Mesh(postGeo, frameMat);
  postR.position.set(offsetX, postHeight * 0.5, 0);

  const plinthL = new THREE.Mesh(plinthGeo, plinthMat);
  plinthL.position.set(-offsetX, 0.06, 0);
  const plinthR = new THREE.Mesh(plinthGeo, plinthMat);
  plinthR.position.set(offsetX, 0.06, 0);

  group.add(frameMesh, faceFront, faceBack, postL, postR, plinthL, plinthR);
  disposables.push(tex, faceGeo, faceMat, frameGeo, frameMat, postGeo, plinthGeo, plinthMat);
  fadeRegistry.push({
    target: group,
    materials: [faceMat, frameMat],
    worldPos: new THREE.Vector3(),
  });
  return group;
}

/** Dynamic compact OPEN / CLOSED directory plaque for the Office Complex. */
export class OfficeStatusSign {
  public readonly group = new THREE.Group();
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly texture: THREE.CanvasTexture;
  private lastState: 'open' | 'closed' | 'lunch' | null = null;

  constructor(disposables: Disposable[], fadeRegistry: SignFadeEntry[]) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 176;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;

    const frameGeo = new THREE.BoxGeometry(2.96, 1.12, 0.09);
    const frameMat = new THREE.MeshLambertMaterial({
      color: 0x222c36, transparent: true, opacity: 1,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);

    const geo = new THREE.PlaneGeometry(2.8, 0.96);
    const mat = new THREE.MeshLambertMaterial({
      map: this.texture,
      emissive: 0xffffff,
      emissiveMap: this.texture,
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
    });
    const face = new THREE.Mesh(geo, mat);
    face.position.z = 0.05;
    face.name = 'OfficeStatusBillboard';

    this.group.add(frame, face);
    disposables.push(this.texture, geo, mat, frameGeo, frameMat);
    fadeRegistry.push({ target: this.group, materials: [mat, frameMat], worldPos: new THREE.Vector3() });
    this.setStatus('open');
  }

  public setOpen(isOpen: boolean): void {
    this.setStatus(isOpen ? 'open' : 'closed');
  }

  public setStatus(state: 'open' | 'closed' | 'lunch'): void {
    if (this.lastState === state) return;
    this.lastState = state;
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const accent = state === 'open' ? '#38d39f' : state === 'lunch' ? '#f5b942' : '#ef5350';
    ctx.fillStyle = state === 'open' ? '#0c231c' : state === 'lunch' ? '#2e220c' : '#261113';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = accent;
    ctx.font = state === 'lunch' ? '800 54px sans-serif' : '800 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state === 'open' ? 'OPEN' : state === 'lunch' ? 'LUNCH BREAK' : 'CLOSED', w * 0.5, 68);
    ctx.fillStyle = '#e5eef4';
    ctx.font = '600 22px ui-monospace, monospace';
    const sub = state === 'open' ? 'MON-FRI 9-5 · SAT 9-1' : state === 'lunch' ? 'BACK AT 2:00 PM' : 'REOPENS 9:00 AM';
    ctx.fillText(sub, w * 0.5, 134);
    this.texture.needsUpdate = true;
  }
}

/** Smoothly fades/hides grounded zone signs when close to the camera so they never clutter behind HUD cards. */
export function updateZoneSignsVisibility(
  entries: ReadonlyArray<SignFadeEntry>,
  camera: THREE.PerspectiveCamera,
  camForward: THREE.Vector3,
): void {
  const camPos = camera.position;
  camera.getWorldDirection(camForward);
  const fx = camForward.x;
  const fy = camForward.y;
  const fz = camForward.z;
  const minDepth = camera.near + NEAR_MARGIN;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    entry.target.getWorldPosition(entry.worldPos);
    const dx = entry.worldPos.x - camPos.x;
    const dy = entry.worldPos.y - camPos.y;
    const dz = entry.worldPos.z - camPos.z;
    const depth = dx * fx + dy * fy + dz * fz;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    let alpha = 1;
    if (depth <= minDepth || dist <= FADE_HIDE) alpha = 0;
    else if (dist < FADE_START) {
      const t = (dist - FADE_HIDE) / FADE_RANGE;
      alpha = t * t * (3 - 2 * t);
    }

    const visible = alpha > 0.02;
    for (let m = 0; m < entry.materials.length; m += 1) {
      const mat = entry.materials[m];
      if (Math.abs(mat.opacity - alpha) > 0.015) mat.opacity = alpha;
      if (mat.visible !== visible) mat.visible = visible;
    }
  }
}

/** Registers solid twin-post circle colliders and a full-width rotated OBB board collider for a grounded zone sign. */
export function registerZoneSignColliders(
  sign: THREE.Group,
  width: number,
  height: number,
  centerY: number,
  circleColliders: CircleCollider[],
  dynamicBoxes: DynamicBoxCollider[],
): void {
  const cos = Math.cos(sign.rotation.y);
  const sin = Math.sin(sign.rotation.y);
  const cx = sign.position.x;
  const cz = sign.position.z;
  const maxY = centerY + height * 0.5 + 0.1;
  const postOff = Math.max(0.35, width * 0.38);

  circleColliders.push(
    { x: cx - postOff * cos, z: cz + postOff * sin, radius: 0.18, maxY },
    { x: cx + postOff * cos, z: cz - postOff * sin, radius: 0.18, maxY },
  );

  const halfW = width * 0.5 + 0.08;
  const halfD = 0.2;
  const hx = halfW * Math.abs(cos) + halfD * Math.abs(sin);
  const hz = halfW * Math.abs(sin) + halfD * Math.abs(cos);
  dynamicBoxes.push({
    box: new THREE.Box3(
      new THREE.Vector3(cx - hx, 0, cz - hz),
      new THREE.Vector3(cx + hx, maxY, cz + hz),
    ),
    active: true,
    obb: { cx, cz, halfW, halfD, cos, sin, minY: 0, maxY },
  });
}
