import * as THREE from 'three';

let sharedBeamTexture: THREE.CanvasTexture | null = null;
let sharedHaloTexture: THREE.CanvasTexture | null = null;
let texRefs = 0;

function acquireTextures(): { beam: THREE.CanvasTexture; halo: THREE.CanvasTexture } {
  if (sharedBeamTexture && sharedHaloTexture) {
    texRefs += 1;
    return { beam: sharedBeamTexture, halo: sharedHaloTexture };
  }
  const bc = document.createElement('canvas');
  bc.width = 128; bc.height = 256;
  const bctx = bc.getContext('2d');
  if (bctx) {
    const img = bctx.createImageData(128, 256);
    for (let y = 0; y < 256; y += 1) {
      const v = y / 255; // 0 = far tip, 1 = lamp origin
      const forward = Math.pow(v, 1.85);
      const halfSpread = 0.14 + (1 - v) * 0.36;
      const tipFade = Math.min(1, v / 0.16);
      const nearFade = Math.min(1, (1 - v) / 0.05);
      for (let x = 0; x < 128; x += 1) {
        const u = Math.abs(x / 127 - 0.5);
        const edge = Math.max(0, 1 - u / halfSpread);
        const alpha = Math.pow(edge, 2.2) * forward * tipFade * nearFade;
        const idx = (y * 128 + x) * 4;
        img.data[idx] = 255; img.data[idx + 1] = 244; img.data[idx + 2] = 212;
        img.data[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
      }
    }
    bctx.putImageData(img, 0, 0);
  }
  sharedBeamTexture = new THREE.CanvasTexture(bc);
  sharedBeamTexture.colorSpace = THREE.SRGBColorSpace;

  const hc = document.createElement('canvas');
  hc.width = 128; hc.height = 128;
  const hctx = hc.getContext('2d');
  if (hctx) {
    const g = hctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255, 255, 240, 0.95)');
    g.addColorStop(0.24, 'rgba(255, 238, 195, 0.58)');
    g.addColorStop(0.58, 'rgba(255, 224, 165, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 215, 150, 0.0)');
    hctx.fillStyle = g;
    hctx.fillRect(0, 0, 128, 128);
  }
  sharedHaloTexture = new THREE.CanvasTexture(hc);
  sharedHaloTexture.colorSpace = THREE.SRGBColorSpace;
  texRefs = 1;
  return { beam: sharedBeamTexture, halo: sharedHaloTexture };
}

function makeTexHandle(beam: THREE.CanvasTexture, halo: THREE.CanvasTexture): { dispose: () => void } {
  return {
    dispose: () => {
      texRefs = Math.max(0, texRefs - 1);
      if (texRefs === 0 && sharedBeamTexture === beam && sharedHaloTexture === halo) {
        beam.dispose(); halo.dispose();
        sharedBeamTexture = null; sharedHaloTexture = null;
      }
    },
  };
}

function addLensHalo(
  parent: THREE.Object3D, tex: THREE.CanvasTexture, color: number, opacity: number,
  scale: number, x: number, y: number, z: number, disposables: Array<{ dispose: () => void }>,
): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(x, y, z);
  sprite.scale.set(scale, scale, 1);
  parent.add(sprite);
  disposables.push(mat);
  return sprite;
}

/** Soft gradient headlight beams + lens halos for the Sedan Car (zero PointLights, no hard cones). */
export function buildCarLightBeams(parent: THREE.Object3D, disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CarHeadlightBeams';
  group.visible = false;
  const { beam, halo } = acquireTextures();

  const roadMat = new THREE.MeshBasicMaterial({
    map: beam, color: 0xfff3cb, transparent: true, opacity: 0.24, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4,
  });
  const airMat = new THREE.MeshBasicMaterial({
    map: beam, color: 0xfff0c2, transparent: true, opacity: 0.16, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const roadGeo = new THREE.PlaneGeometry(4.2, 13.5);
  const airGeo = new THREE.PlaneGeometry(2.6, 5.2);

  for (const lx of [-0.62, 0.62]) {
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(lx * 1.1, 0.085, -8.5);
    const vHaze = new THREE.Mesh(airGeo, airMat);
    vHaze.rotation.x = -Math.PI / 2 + 0.08;
    vHaze.position.set(lx, 0.56, -4.45);
    const crossHaze = new THREE.Mesh(airGeo, airMat);
    crossHaze.rotation.set(-Math.PI / 2 + 0.08, Math.PI / 2, 0);
    crossHaze.position.set(lx, 0.56, -4.45);
    group.add(road, vHaze, crossHaze);
    addLensHalo(group, halo, 0xfff2c2, 0.72, 1.35, lx, 0.68, -2.14, disposables);
    addLensHalo(group, halo, 0xff3b30, 0.5, 0.9, lx, 0.73, 2.15, disposables);
  }
  parent.add(group);
  disposables.push(roadGeo, airGeo, roadMat, airMat, makeTexHandle(beam, halo));
  return group;
}

/** Soft gradient headlight beam + lens halos for the Street Motorbike (zero PointLights). */
export function buildBikeLightBeams(parent: THREE.Object3D, disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BikeHeadlightBeams';
  group.visible = false;
  const { beam, halo } = acquireTextures();

  const roadMat = new THREE.MeshBasicMaterial({
    map: beam, color: 0xfff3cb, transparent: true, opacity: 0.24, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4,
  });
  const airMat = new THREE.MeshBasicMaterial({
    map: beam, color: 0xfff0c2, transparent: true, opacity: 0.16, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const roadGeo = new THREE.PlaneGeometry(3.4, 11.4);
  const airGeo = new THREE.PlaneGeometry(2.0, 4.4);

  const road = new THREE.Mesh(roadGeo, roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.085, -6.25);
  const haze = new THREE.Mesh(airGeo, airMat);
  haze.rotation.x = -Math.PI / 2 + 0.11;
  haze.position.set(0, 0.72, -2.85);
  group.add(road, haze);
  addLensHalo(group, halo, 0xfff4cf, 0.74, 1.15, 0, 0.88, -0.82, disposables);
  addLensHalo(group, halo, 0xff3b30, 0.45, 0.65, 0, 0.84, 1.04, disposables);
  parent.add(group);
  disposables.push(roadGeo, airGeo, roadMat, airMat, makeTexHandle(beam, halo));
  return group;
}

export interface PlaneBeamHandle {
  group: THREE.Group;
  updateFade: (altitudeM: number, lightsOn: boolean) => void;
}

/** Soft downward-angled landing light beam & halos for the Aeroplane (fades gently in flight, zero hard blue cones). */
export function buildPlaneLandingBeams(parent: THREE.Object3D, disposables: Array<{ dispose: () => void }>): PlaneBeamHandle {
  const group = new THREE.Group();
  group.name = 'PlaneLandingBeams';
  group.visible = false;
  const { beam, halo } = acquireTextures();

  const beamMat = new THREE.MeshBasicMaterial({
    map: beam, color: 0xfff4cc, transparent: true, opacity: 0.2, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const poolMat = new THREE.MeshBasicMaterial({
    map: beam, color: 0xfff1c4, transparent: true, opacity: 0.22, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4,
  });
  const beamGeo = new THREE.PlaneGeometry(2.8, 7.6);
  const poolGeo = new THREE.PlaneGeometry(4.8, 12.2);

  // Gently downward-angled soft crossed beam ribbons ahead of nose wheel (never floats upward in mid-air)
  const ribbonA = new THREE.Mesh(beamGeo, beamMat);
  ribbonA.position.set(0, 0.45, -7.1);
  ribbonA.rotation.x = -Math.PI / 2 + 0.16;
  const ribbonB = new THREE.Mesh(beamGeo, beamMat);
  ribbonB.position.set(0, 0.45, -7.1);
  ribbonB.rotation.set(-Math.PI / 2 + 0.16, Math.PI / 2, 0);

  const groundPool = new THREE.Mesh(poolGeo, poolMat);
  groundPool.rotation.x = -Math.PI / 2;
  groundPool.position.set(0, 0.08, -9.4);

  group.add(ribbonA, ribbonB, groundPool);
  const noseHalo = addLensHalo(group, halo, 0xfff4d0, 0.85, 1.55, 0, 1.05, -3.56, disposables);
  addLensHalo(group, halo, 0xff3b3b, 0.72, 0.78, -5.1, 2.56, -0.55, disposables);
  addLensHalo(group, halo, 0x38e07c, 0.72, 0.78, 5.1, 2.56, -0.55, disposables);
  addLensHalo(group, halo, 0xf7fbff, 0.65, 0.7, 0, 3.16, 3.48, disposables);

  parent.add(group);
  disposables.push(beamGeo, poolGeo, beamMat, poolMat, makeTexHandle(beam, halo));

  return {
    group,
    updateFade: (altitudeM: number, lightsOn: boolean) => {
      group.visible = lightsOn;
      if (!lightsOn) return;
      const gFactor = Math.max(0, 1 - Math.max(0, altitudeM) / 4.5);
      groundPool.visible = gFactor > 0.03;
      poolMat.opacity = 0.22 * gFactor;
      beamMat.opacity = 0.18 * (0.28 + 0.72 * gFactor);
      noseHalo.scale.setScalar(1.15 + 0.4 * gFactor);
    },
  };
}
