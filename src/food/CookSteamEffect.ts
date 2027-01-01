import * as THREE from 'three';

interface SteamPuff {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  age: number;
  life: number;
  vx: number;
  vz: number;
  startX: number;
  startZ: number;
}

/** Lightweight cook-to-order glowing burner + rising white CanvasTexture steam puffs behind Cafeteria counter. */
export class CookSteamEffect {
  public readonly group = new THREE.Group();
  private readonly burnerMat: THREE.MeshBasicMaterial;
  private readonly steamTex: THREE.CanvasTexture;
  private readonly puffs: SteamPuff[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private active = false;
  private glowLevel = 0;

  constructor(stoveX: number, stoveY: number, stoveZ: number) {
    this.group.name = 'CafeteriaCookSteam';

    // Compact 2-burner stove unit & chai pot right behind Kabir
    const bodyGeo = new THREE.BoxGeometry(1.15, 0.85, 0.62);
    const topGeo = new THREE.BoxGeometry(1.2, 0.06, 0.68);
    const potGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.24, 9);
    const burnerGeo = new THREE.RingGeometry(0.06, 0.14, 14);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x3b444c });
    const steelMat = new THREE.MeshLambertMaterial({ color: 0x9aa6b2 });
    const potMat = new THREE.MeshLambertMaterial({ color: 0xc99c55 });
    this.burnerMat = new THREE.MeshBasicMaterial({ color: 0x262626, side: THREE.DoubleSide });
    this.disposables.push(bodyGeo, topGeo, potGeo, burnerGeo, bodyMat, steelMat, potMat, this.burnerMat);

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(stoveX, 0.425, stoveZ);
    const top = new THREE.Mesh(topGeo, steelMat);
    top.position.set(stoveX, 0.88, stoveZ);
    const pot = new THREE.Mesh(potGeo, potMat);
    pot.position.set(stoveX - 0.18, stoveY + 0.12, stoveZ);
    const b1 = new THREE.Mesh(burnerGeo, this.burnerMat);
    b1.rotation.x = -Math.PI / 2;
    b1.position.set(stoveX - 0.18, stoveY + 0.01, stoveZ);
    const b2 = new THREE.Mesh(burnerGeo, this.burnerMat);
    b2.rotation.x = -Math.PI / 2;
    b2.position.set(stoveX + 0.24, stoveY + 0.01, stoveZ);
    this.group.add(body, top, pot, b1, b2);

    this.steamTex = makeSteamTex();
    this.disposables.push(this.steamTex);

    for (let i = 0; i < 10; i += 1) {
      const mat = new THREE.SpriteMaterial({
        map: this.steamTex, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff,
      });
      this.disposables.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      const life = 1.15 + (i % 3) * 0.28;
      this.puffs.push({
        sprite, mat,
        age: (i / 10) * life,
        life,
        vx: ((i % 5) - 2) * 0.04,
        vz: ((i % 3) - 1) * 0.03,
        startX: stoveX + (i % 2 === 0 ? -0.18 : 0.24),
        startZ: stoveZ,
      });
      this.group.add(sprite);
    }
    this.stoveBaseY = stoveY + 0.2;
  }

  private readonly stoveBaseY: number;

  public setCooking(isCooking: boolean): void {
    this.active = isCooking;
  }

  public update(dt: number): void {
    const targetGlow = this.active ? 1 : 0;
    this.glowLevel += (targetGlow - this.glowLevel) * Math.min(1, dt * 6);
    if (this.glowLevel > 0.05) {
      const flicker = 0.85 + Math.sin(performance.now() * 0.018) * 0.15;
      this.burnerMat.color.setRGB(1.0 * this.glowLevel * flicker, 0.42 * this.glowLevel, 0.08 * this.glowLevel);
    } else {
      this.burnerMat.color.setHex(0x262626);
    }

    for (let i = 0; i < this.puffs.length; i += 1) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.life) {
        p.age -= p.life;
        if (!this.active) { p.sprite.visible = false; continue; }
      }
      if (!this.active && p.age > p.life * 0.85) {
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.sprite.visible = this.active || this.glowLevel > 0.08;
      if (!p.sprite.visible) continue;
      p.sprite.position.set(p.startX + p.vx * t * 1.4, this.stoveBaseY + t * 1.35, p.startZ + p.vz * t * 1.4);
      const sc = 0.18 + t * 0.52;
      p.sprite.scale.set(sc, sc, 1);
      p.mat.opacity = Math.sin(t * Math.PI) * 0.58 * this.glowLevel;
    }
  }

  public dispose(): void {
    this.group.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
  }
}

function makeSteamTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.55, 'rgba(240,245,250,0.45)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
