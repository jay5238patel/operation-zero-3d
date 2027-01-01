import * as THREE from 'three';
import type { FoodItemDef } from './FoodMenu';

/** Builds lightweight handheld MeshLambertMaterial food/drink meshes (castShadow = false) for Player & NPC hands. */
export function buildHandheldFoodMesh(container: FoodItemDef['container']): THREE.Group {
  const g = new THREE.Group();
  g.name = `Handheld_${container}`;

  const add = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rx = 0, rz = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    if (rx !== 0) m.rotation.x = rx;
    if (rz !== 0) m.rotation.z = rz;
    m.castShadow = false;
    g.add(m);
    return m;
  };

  if (container === 'kulhad') {
    add(new THREE.CylinderGeometry(0.052, 0.036, 0.11, 8), 0xb8663a, 0, 0.04, 0);
    add(new THREE.CylinderGeometry(0.046, 0.046, 0.014, 8), 0xd29c68, 0, 0.09, 0);
  } else if (container === 'cup') {
    add(new THREE.CylinderGeometry(0.05, 0.038, 0.12, 8), 0xf5efe6, 0, 0.04, 0);
    add(new THREE.CylinderGeometry(0.054, 0.052, 0.02, 8), 0x3a2a1e, 0, 0.1, 0);
  } else if (container === 'juice') {
    add(new THREE.CylinderGeometry(0.05, 0.04, 0.15, 8), 0xffb347, 0, 0.05, 0);
    add(new THREE.CylinderGeometry(0.052, 0.052, 0.014, 8), 0xe8f5ff, 0, 0.125, 0);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 5), 0xe84a5f, 0.015, 0.165, 0, 0, -0.2);
  } else if (container === 'samosa') {
    add(new THREE.CylinderGeometry(0.115, 0.095, 0.018, 10), 0xcfd6dc, 0, 0.01, 0);
    add(new THREE.ConeGeometry(0.046, 0.072, 4), 0xc98a3b, -0.032, 0.05, 0.01);
    add(new THREE.ConeGeometry(0.044, 0.068, 4), 0xba7d31, 0.036, 0.048, -0.015);
    add(new THREE.CylinderGeometry(0.028, 0.024, 0.022, 7), 0x3f9b54, 0.01, 0.028, 0.055);
  } else if (container === 'sandwich') {
    add(new THREE.CylinderGeometry(0.12, 0.1, 0.018, 10), 0xf4f4f0, 0, 0.01, 0);
    add(new THREE.BoxGeometry(0.13, 0.048, 0.1), 0xe6c280, 0, 0.042, 0);
    add(new THREE.BoxGeometry(0.124, 0.014, 0.096), 0x4ca355, 0, 0.042, 0);
  } else {
    // Dal-Roti Thali steel platter with dal katori, sabzi bowl & rotis
    add(new THREE.CylinderGeometry(0.16, 0.14, 0.02, 12), 0xc2cbd2, 0, 0.012, 0);
    add(new THREE.CylinderGeometry(0.042, 0.036, 0.038, 8), 0xd9a130, -0.065, 0.038, -0.04);
    add(new THREE.CylinderGeometry(0.038, 0.032, 0.036, 8), 0x5c9e47, 0.055, 0.037, -0.05);
    add(new THREE.CylinderGeometry(0.058, 0.058, 0.016, 10), 0xd8b17b, 0.01, 0.03, 0.055);
    add(new THREE.CylinderGeometry(0.052, 0.052, 0.012, 10), 0xc99f68, 0.018, 0.044, 0.05);
  }
  return g;
}

export function disposeHandheldGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
    }
  });
  group.removeFromParent();
}
