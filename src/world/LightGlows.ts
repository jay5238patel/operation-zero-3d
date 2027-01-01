import * as THREE from 'three';
import type { Disposable } from './TownSignHelper';

let sharedGlowTex: THREE.CanvasTexture | null = null;
let glowTexRefs = 0;

export function acquireRadialGlowTex(): THREE.CanvasTexture {
  if (sharedGlowTex) {
    glowTexRefs += 1;
    return sharedGlowTex;
  }
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255, 245, 210, 0.95)');
    g.addColorStop(0.28, 'rgba(255, 224, 155, 0.48)');
    g.addColorStop(0.66, 'rgba(255, 200, 118, 0.12)');
    g.addColorStop(1.0, 'rgba(255, 190, 100, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  sharedGlowTex = new THREE.CanvasTexture(c);
  sharedGlowTex.colorSpace = THREE.SRGBColorSpace;
  glowTexRefs = 1;
  return sharedGlowTex;
}

export function makeGlowTexHandle(tex: THREE.CanvasTexture): Disposable {
  return {
    dispose: () => {
      glowTexRefs = Math.max(0, glowTexRefs - 1);
      if (glowTexRefs === 0 && sharedGlowTex === tex) {
        tex.dispose();
        sharedGlowTex = null;
      }
    },
  };
}

export interface StreetLampGlowGroup {
  setNightGlow: (factor: number) => void;
}

/** Adds lightweight additive bulb halos & ground light pools under streetlamps (ZERO dynamic PointLights). */
export function buildStreetLampGlows(
  visualGroup: THREE.Group,
  positions: ReadonlyArray<readonly [number, number]>,
  disposables: Disposable[],
): StreetLampGlowGroup {
  const tex = acquireRadialGlowTex();
  const haloMat = new THREE.SpriteMaterial({
    map: tex, color: 0xffdf99, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const poolMat = new THREE.MeshBasicMaterial({
    map: tex, color: 0xffd280, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3,
  });
  const poolGeo = new THREE.PlaneGeometry(5.6, 5.6);

  const items: THREE.Object3D[] = [];
  for (let i = 0; i < positions.length; i += 1) {
    const [lx, lz] = positions[i];
    const dir = lx < 0 ? 1 : -1;
    const bx = lx + dir * 0.56;
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(bx, 3.92, lz);
    halo.scale.set(2.35, 2.35, 1);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(bx, 0.056, lz);
    halo.visible = false; pool.visible = false;
    visualGroup.add(halo, pool);
    items.push(halo, pool);
  }
  disposables.push(haloMat, poolMat, poolGeo, makeGlowTexHandle(tex));

  return {
    setNightGlow: (factor: number) => {
      const f = Math.min(Math.max(factor, 0), 1);
      const show = f > 0.08;
      haloMat.opacity = show ? Math.min(0.68, f * 0.72) : 0;
      poolMat.opacity = show ? Math.min(0.32, f * 0.34) : 0;
      for (let i = 0; i < items.length; i += 1) items[i].visible = show;
    },
  };
}

/** Adds lightweight additive storefront & sign ground glow pool outside City Mall at dusk/night (zero PointLights). */
export function buildMallSignGlowPool(
  group: THREE.Group, x: number, frontZ: number, width: number, disposables: Disposable[],
): { setNightGlow: (factor: number) => void } {
  const tex = acquireRadialGlowTex();
  const poolGeo = new THREE.PlaneGeometry(width * 0.9, 11.5);
  const poolMat = new THREE.MeshBasicMaterial({
    map: tex, color: 0xffd584, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3,
  });
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x, 0.052, frontZ + 5.2);
  pool.visible = false;
  const signHaloMat = new THREE.SpriteMaterial({
    map: tex, color: 0xffe4a6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Sprite(signHaloMat);
  halo.position.set(x, 7.6, frontZ + 0.8);
  halo.scale.set(22, 7.5, 1);
  halo.visible = false;
  group.add(pool, halo);
  disposables.push(poolGeo, poolMat, signHaloMat, makeGlowTexHandle(tex));

  return {
    setNightGlow: (factor: number) => {
      const f = Math.min(Math.max(factor, 0), 1);
      const show = f > 0.08;
      pool.visible = show; halo.visible = show;
      poolMat.opacity = show ? Math.min(0.28, f * 0.3) : 0;
      signHaloMat.opacity = show ? Math.min(0.32, f * 0.35) : 0;
    },
  };
}

/** Creates one lightweight additive porch/window ground pool for a residential house (toggled by house light switch). */
export function buildHousePorchGlow(
  visualGroup: THREE.Group, hx: number, hz: number, disposables: Disposable[],
): { pool: THREE.Mesh; mat: THREE.MeshBasicMaterial } {
  const tex = acquireRadialGlowTex();
  const geo = new THREE.PlaneGeometry(4.6, 5.4);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, color: 0xffd78c, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3,
  });
  const pool = new THREE.Mesh(geo, mat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(hx + 4.35, 0.056, hz);
  pool.visible = false;
  visualGroup.add(pool);
  disposables.push(geo, mat, makeGlowTexHandle(tex));
  return { pool, mat };
}
