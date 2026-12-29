import * as THREE from 'three';

let sharedBeamTexture: THREE.CanvasTexture | null = null;
let beamTextureRefs = 0;

function acquireBeamTexture(): THREE.CanvasTexture {
  if (sharedBeamTexture) {
    beamTextureRefs += 1;
    return sharedBeamTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 256);
    // Soft forward headlight pool fading cleanly away from vehicle front (y=256 near bumper, y=0 far ahead)
    const grad = ctx.createLinearGradient(0, 256, 0, 0);
    grad.addColorStop(0.0, 'rgba(255, 248, 210, 0.92)');
    grad.addColorStop(0.28, 'rgba(255, 242, 190, 0.56)');
    grad.addColorStop(0.68, 'rgba(255, 236, 175, 0.18)');
    grad.addColorStop(1.0, 'rgba(255, 232, 165, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(48, 256);
    ctx.lineTo(80, 256);
    ctx.lineTo(126, 0);
    ctx.lineTo(2, 0);
    ctx.closePath();
    ctx.fill();
  }
  sharedBeamTexture = new THREE.CanvasTexture(canvas);
  sharedBeamTexture.colorSpace = THREE.SRGBColorSpace;
  beamTextureRefs = 1;
  return sharedBeamTexture;
}

function makeBeamDisposeHandle(tex: THREE.CanvasTexture): { dispose: () => void } {
  return {
    dispose: () => {
      beamTextureRefs = Math.max(0, beamTextureRefs - 1);
      if (beamTextureRefs === 0 && sharedBeamTexture === tex) {
        tex.dispose();
        sharedBeamTexture = null;
      }
    },
  };
}

/** Builds lightweight additive ground beam planes + tiny lens glow cones for the Car (ZERO PointLights). */
export function buildCarLightBeams(
  parent: THREE.Object3D,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CarHeadlightBeams';
  group.visible = false;

  const tex = acquireBeamTexture();
  const beamMat = new THREE.MeshBasicMaterial({
    map: tex,
    color: 0xfff5cf,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfff1bd,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beamGeo = new THREE.PlaneGeometry(3.4, 13.0);
  const coneGeo = new THREE.ConeGeometry(0.65, 3.2, 10, 1, true);
  coneGeo.rotateX(-Math.PI / 2);

  for (const lx of [-0.62, 0.62]) {
    const roadBeam = new THREE.Mesh(beamGeo, beamMat);
    roadBeam.rotation.x = -Math.PI / 2;
    roadBeam.position.set(lx * 1.15, 0.08, -8.45);
    group.add(roadBeam);

    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(lx, 0.6, -3.65);
    cone.rotation.x = 0.08;
    group.add(cone);
  }

  parent.add(group);
  disposables.push(beamGeo, coneGeo, beamMat, coneMat, makeBeamDisposeHandle(tex));
  return group;
}

/** Builds a lightweight additive forward headlight beam for the Motorbike (ZERO PointLights). */
export function buildBikeLightBeams(
  parent: THREE.Object3D,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BikeHeadlightBeams';
  group.visible = false;

  const tex = acquireBeamTexture();
  const beamMat = new THREE.MeshBasicMaterial({
    map: tex,
    color: 0xfff5cf,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfff1bd,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beamGeo = new THREE.PlaneGeometry(3.0, 11.2);
  const coneGeo = new THREE.ConeGeometry(0.56, 2.8, 10, 1, true);
  coneGeo.rotateX(-Math.PI / 2);

  const roadBeam = new THREE.Mesh(beamGeo, beamMat);
  roadBeam.rotation.x = -Math.PI / 2;
  roadBeam.position.set(0, 0.08, -6.25);
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.set(0, 0.84, -1.55);
  cone.rotation.x = 0.12;
  group.add(roadBeam, cone);

  parent.add(group);
  disposables.push(beamGeo, coneGeo, beamMat, coneMat, makeBeamDisposeHandle(tex));
  return group;
}
