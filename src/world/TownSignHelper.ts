import * as THREE from 'three';

export interface Disposable {
  dispose: () => void;
}

/** Creates a crisp CanvasTexture sign panel for town zone headers. */
export function createZoneSign(
  text: string,
  accentHex: string,
  width: number,
  height: number,
  disposables: Disposable[],
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111b24';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
    ctx.fillStyle = '#f2f6fa';
    ctx.font = '800 50px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.54);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(width, height);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  disposables.push(tex, geo, mat);
  return new THREE.Mesh(geo, mat);
}

/** Dynamic OPEN / CLOSED billboard texture helper for the Office Complex. */
export class OfficeStatusSign {
  public readonly mesh: THREE.Mesh;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly texture: THREE.CanvasTexture;
  private lastOpen: boolean | null = null;

  constructor(disposables: Disposable[]) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 192;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;

    const geo = new THREE.PlaneGeometry(6.2, 2.3);
    const mat = new THREE.MeshBasicMaterial({ map: this.texture, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'OfficeStatusBillboard';
    disposables.push(this.texture, geo, mat);
    this.setOpen(true);
  }

  public setOpen(isOpen: boolean): void {
    if (this.lastOpen === isOpen) return;
    this.lastOpen = isOpen;
    const ctx = this.ctx;
    if (!ctx) return;

    const w = this.canvas.width;
    const h = this.canvas.height;
    const accent = isOpen ? '#38d39f' : '#ef5350';
    ctx.fillStyle = isOpen ? '#0c231c' : '#261113';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = accent;
    ctx.font = '800 78px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isOpen ? 'OPEN' : 'CLOSED', w * 0.5, 76);

    ctx.fillStyle = '#e5eef4';
    ctx.font = '600 24px ui-monospace, monospace';
    ctx.fillText(
      isOpen ? 'MON-FRI 9-5 · SAT 9-1' : 'CLOSED · REOPENS 9:00 AM',
      w * 0.5,
      146,
    );
    this.texture.needsUpdate = true;
  }
}
