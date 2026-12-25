import * as THREE from 'three';

export type Disposable = { dispose: () => void };

export interface ZoneHandle {
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
}

/** Creates a floating billboard sprite label backed by a one-time CanvasTexture. */
export function makeBillboardLabel(
  title: string,
  subtitle: string,
  accentHex: string,
  disposables: Disposable[],
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 148;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(10, 16, 22, 0.86)';
    roundRect(ctx, 8, 8, 496, 132, 22);
    ctx.fill();

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    roundRect(ctx, 8, 8, 496, 132, 22);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4f7f9';
    ctx.font = 'bold 42px Inter, -apple-system, sans-serif';
    ctx.fillText(title, 256, 56);

    ctx.fillStyle = accentHex;
    ctx.font = '600 28px Inter, -apple-system, sans-serif';
    ctx.fillText(subtitle, 256, 102);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(3.4, 0.98, 1);
  disposables.push(texture, material);
  return sprite;
}

/** Non-solid ground zone ring (RingGeometry + CircleGeometry so PlayerController never collides). */
export function makeZoneMarker(radius: number, accentHex: number, disposables: Disposable[]): ZoneHandle {
  const group = new THREE.Group();
  const ringGeo = new THREE.RingGeometry(radius - 0.14, radius, 40);
  const ringMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;

  const fillGeo = new THREE.CircleGeometry(radius - 0.14, 40);
  const fillMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.02;

  group.add(fill, ring);
  disposables.push(ringGeo, ringMat, fillGeo, fillMat);
  return { group, ringMat, fillMat };
}

export function addBox(
  parent: THREE.Group,
  size: [number, number, number],
  pos: [number, number, number],
  color: number,
  name: string,
  disposables: Disposable[],
  roughness = 0.75,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.12 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  disposables.push(geo, mat);
  return mesh;
}

export function addCyl(
  parent: THREE.Group,
  rTop: number,
  rBot: number,
  h: number,
  pos: [number, number, number],
  color: number,
  disposables: Disposable[],
  roughness = 0.55,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, 16);
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.2 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  disposables.push(geo, mat);
  return mesh;
}

export function addAwning(
  parent: THREE.Group,
  w: number,
  d: number,
  y: number,
  color: number,
  disposables: Disposable[],
  tiltX = 0.12,
): void {
  // PlaneGeometry avoids BoxGeometry shadow-column collision inside PlayerController
  const geo = new THREE.PlaneGeometry(w, d);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, y, 0);
  mesh.rotation.x = -Math.PI / 2 + tiltX;
  mesh.castShadow = true;
  parent.add(mesh);
  disposables.push(geo, mat);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
