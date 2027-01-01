import * as THREE from 'three';

export interface CelestialState {
  readonly lightDir: THREE.Vector3; // normalized vector pointing TOWARD active Sun (day) or Moon (night)
  readonly sunDir: THREE.Vector3;
  readonly moonDir: THREE.Vector3;
  readonly isMoon: boolean;
  readonly elevationRad: number;
  readonly nightFactor: number;
  readonly twilightFactor: number; // 0 = full day/night, 1 = golden sunrise/sunset
}

function makeDiscTex(inner: string, mid: string, edge: string, discRadiusFrac: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0.0, inner);
    g.addColorStop(discRadiusFrac, inner);
    g.addColorStop(Math.min(0.95, discRadiusFrac + 0.14), mid);
    g.addColorStop(1.0, edge);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Animated Sun disc+corona (East ~06:00 → Noon 12:00 → West ~19:00),
 * glowing Moon disc + subtle starfield points (~19:30–05:30),
 * and wide seamless distant plain/horizon skirt (eliminates harsh cyan cutoff at altitude).
 */
export class CelestialSky {
  public readonly group = new THREE.Group();
  public readonly state: CelestialState;

  private readonly sunSprite: THREE.Sprite;
  private readonly coronaSprite: THREE.Sprite;
  private readonly moonSprite: THREE.Sprite;
  private readonly starPoints: THREE.Points;
  private readonly starMat: THREE.PointsMaterial;
  private readonly horizonSkirt: THREE.Mesh;
  private readonly skirtMat: THREE.MeshBasicMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly orbitDist = 520;
  private readonly sunDir = new THREE.Vector3(0.5, 0.78, 0.35).normalize();
  private readonly moonDir = new THREE.Vector3(-0.5, -0.78, -0.35).normalize();
  private readonly lightDir = new THREE.Vector3(0.5, 0.78, 0.35).normalize();
  private readonly skirtTintColor = new THREE.Color(0x526a58);

  constructor(parent: THREE.Object3D) {
    this.group.name = 'CelestialSky';

    const sunTex = makeDiscTex('rgba(255,253,238,1)', 'rgba(255,232,168,0.65)', 'rgba(255,190,110,0)', 0.34);
    const coronaTex = makeDiscTex('rgba(255,238,190,0.6)', 'rgba(255,204,132,0.2)', 'rgba(255,180,100,0)', 0.12);
    const moonTex = makeDiscTex('rgba(235,244,255,1)', 'rgba(175,208,248,0.5)', 'rgba(120,165,230,0)', 0.36);

    const sunMat = new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false });
    const coronaMat = new THREE.SpriteMaterial({
      map: coronaTex, transparent: true, opacity: 0.72, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    });
    const moonMat = new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false });

    this.sunSprite = new THREE.Sprite(sunMat);
    this.sunSprite.scale.set(52, 52, 1);
    this.sunSprite.renderOrder = -8;

    this.coronaSprite = new THREE.Sprite(coronaMat);
    this.coronaSprite.scale.set(165, 165, 1);
    this.coronaSprite.renderOrder = -9;

    this.moonSprite = new THREE.Sprite(moonMat);
    this.moonSprite.scale.set(38, 38, 1);
    this.moonSprite.renderOrder = -8;

    // Subtle procedural starfield dome (220 uncorrelated stars scattered naturally across sky)
    const starCount = 220;
    const positions = new Float32Array(starCount * 3);
    let seed = 0x51a7f319;
    const rand = (): number => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < starCount; i += 1) {
      const a = rand() * Math.PI * 2;
      const u = rand() * 0.88 + 0.08; // uniform sin(elevation) keeps upper hemisphere even
      const rHoriz = Math.sqrt(Math.max(0, 1 - u * u)) * 560;
      positions[i * 3] = Math.cos(a) * rHoriz;
      positions[i * 3 + 1] = u * 560;
      positions[i * 3 + 2] = Math.sin(a) * rHoriz;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xe6f0ff, size: 3.1, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false,
    });
    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.starPoints.frustumCulled = false;
    this.starPoints.renderOrder = -9;

    // Wide distant plain skirt extending far past ±420m so flying high never hits a cyan cutoff seam
    const skirtGeo = new THREE.RingGeometry(440, 2200, 48);
    this.skirtMat = new THREE.MeshBasicMaterial({ color: 0x7aa38a, depthWrite: false, fog: true });
    this.horizonSkirt = new THREE.Mesh(skirtGeo, this.skirtMat);
    this.horizonSkirt.rotation.x = -Math.PI / 2;
    this.horizonSkirt.position.y = -0.35;
    this.horizonSkirt.frustumCulled = false;
    parent.add(this.horizonSkirt);

    this.group.add(this.starPoints, this.coronaSprite, this.sunSprite, this.moonSprite);
    parent.add(this.group);

    this.disposables.push(sunTex, coronaTex, moonTex, sunMat, coronaMat, moonMat, starGeo, this.starMat, skirtGeo, this.skirtMat);
    this.state = {
      lightDir: this.lightDir,
      sunDir: this.sunDir,
      moonDir: this.moonDir,
      isMoon: false,
      elevationRad: 0.9,
      nightFactor: 0,
      twilightFactor: 0,
    };
  }

  public syncTime(hour: number, minute: number, second: number, horizonColor: THREE.Color): void {
    const h = hour + minute / 60 + second / 3600;
    // Solar arc: East (+X) at 06:00 -> Overhead (+Y) at 12:30 -> West (-X) at 19:00
    const sunAngle = ((h - 6.0) / 13.0) * Math.PI;
    const sunElevSin = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    const sunZ = 0.28 + Math.sin(sunAngle * 0.5) * 0.14;
    this.sunDir.set(sunX, sunElevSin, sunZ).normalize();

    // Moon arc opposite sun across night (~19:30 -> 05:30)
    const moonHour = h >= 19.0 ? h - 19.0 : h + 5.0;
    const moonAngle = (moonHour / 10.8) * Math.PI;
    const moonElevSin = Math.sin(moonAngle);
    this.moonDir.set(Math.cos(moonAngle) * 0.88, moonElevSin, -0.32).normalize();

    const sunAbove = this.sunDir.y > -0.06;
    const nightFactor = THREE.MathUtils.clamp((0.08 - this.sunDir.y) / 0.22, 0, 1);
    const twilightFactor = THREE.MathUtils.clamp(1 - Math.abs(this.sunDir.y - 0.1) / 0.22, 0, 1);

    this.sunSprite.visible = sunAbove;
    this.coronaSprite.visible = sunAbove;
    this.sunSprite.position.copy(this.sunDir).multiplyScalar(this.orbitDist);
    this.coronaSprite.position.copy(this.sunSprite.position);
    const sunOp = THREE.MathUtils.clamp((this.sunDir.y + 0.06) / 0.16, 0, 1);
    (this.sunSprite.material as THREE.SpriteMaterial).opacity = sunOp;
    (this.coronaSprite.material as THREE.SpriteMaterial).opacity = sunOp * (0.58 + twilightFactor * 0.3);
    const tint = twilightFactor > 0.2 ? 0xffbb78 : 0xfff8e2;
    (this.sunSprite.material as THREE.SpriteMaterial).color.setHex(tint);
    (this.coronaSprite.material as THREE.SpriteMaterial).color.setHex(twilightFactor > 0.15 ? 0xff9b54 : 0xffe4a8);

    const moonAbove = this.moonDir.y > -0.04 && nightFactor > 0.15;
    this.moonSprite.visible = moonAbove;
    this.moonSprite.position.copy(this.moonDir).multiplyScalar(this.orbitDist);
    (this.moonSprite.material as THREE.SpriteMaterial).opacity = THREE.MathUtils.clamp(nightFactor * 1.1, 0, 0.96);

    this.starPoints.visible = nightFactor > 0.08;
    this.starMat.opacity = THREE.MathUtils.clamp((nightFactor - 0.08) * 0.92, 0, 0.85);

    // Active directional shadow caster switches smoothly between Sun and Moon
    if (this.sunDir.y >= 0.08) {
      this.lightDir.copy(this.sunDir);
      (this.state as { isMoon: boolean }).isMoon = false;
    } else if (this.moonDir.y >= 0.1) {
      this.lightDir.copy(this.moonDir);
      (this.state as { isMoon: boolean }).isMoon = true;
    } else {
      this.lightDir.set(this.sunDir.x, Math.max(0.18, Math.abs(this.sunDir.y)), this.sunDir.z).normalize();
      (this.state as { isMoon: boolean }).isMoon = nightFactor > 0.5;
    }
    (this.state as { elevationRad: number }).elevationRad = Math.asin(THREE.MathUtils.clamp(this.lightDir.y, 0.12, 1));
    (this.state as { nightFactor: number }).nightFactor = nightFactor;
    (this.state as { twilightFactor: number }).twilightFactor = twilightFactor;

    // Blend distant plain skirt color gently toward horizon fog so altitude never shows a sharp cyan seam
    this.skirtMat.color.copy(horizonColor).lerp(this.skirtTintColor, 0.22 * (1 - nightFactor));
  }

  public followCamera(cameraPos: THREE.Vector3): void {
    this.group.position.copy(cameraPos);
  }

  public dispose(): void {
    this.group.removeFromParent();
    this.horizonSkirt.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
  }
}
