import * as THREE from 'three';
import { WorldTextures } from './WorldTextures';

interface ObstacleSpec {
  name: string;
  size: [number, number, number];
  position: [number, number, number];
  color: number;
  roughness: number;
  metalness: number;
}

const WORLD_GROUND_SIZE = 280;
const YARD_PAD_SIZE = 28;

const OBSTACLE_SPECS: readonly ObstacleSpec[] = [
  { name: 'CoverWallLow', size: [5.5, 1.35, 0.85], position: [-5.5, 0.675, 4.2], color: 0x9b9e9c, roughness: 0.9, metalness: 0.04 },
  { name: 'SupplyCrateA', size: [2.2, 2.2, 2.2], position: [4.8, 1.1, 3.6], color: 0xb9763a, roughness: 0.82, metalness: 0.08 },
  { name: 'TacticalContainer', size: [6.2, 2.7, 2.6], position: [-6.2, 1.35, -4.8], color: 0x3b5868, roughness: 0.56, metalness: 0.34 },
  { name: 'ObservationTowerBlock', size: [3.2, 6.2, 3.2], position: [6.0, 3.1, -6.5], color: 0x7a8084, roughness: 0.86, metalness: 0.08 },
  { name: 'ConcreteBarricade', size: [3.4, 1.8, 1.8], position: [0.2, 0.9, -1.2], color: 0xb2a896, roughness: 0.92, metalness: 0.02 },
];

/** Builds the natural grassy terrain, concrete yard pad, dashed asphalt road network, sidewalks, and training obstacles. */
export class TestGround {
  public readonly group = new THREE.Group();
  public readonly textures: WorldTextures;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene) {
    this.group.name = 'TestGround';
    this.textures = new WorldTextures();

    this.buildTerrain();
    this.buildRoadsAndSidewalks();
    this.buildObstacles();

    scene.add(this.group);
  }

  public dispose(): void {
    this.group.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
    this.textures.dispose();
  }

  private buildTerrain(): void {
    // Invisible 100x100 bounds marker keeps PlayerController playable extent at exactly [-49.2, 49.2]
    const boundsGeo = new THREE.PlaneGeometry(100, 100);
    const boundsMat = new THREE.MeshBasicMaterial({ visible: false });
    const boundsMesh = new THREE.Mesh(boundsGeo, boundsMat);
    boundsMesh.name = 'TrainingYardFloor';
    boundsMesh.rotation.x = -Math.PI / 2;
    this.group.add(boundsMesh);
    this.disposables.push(boundsGeo, boundsMat);

    // Wide grassy terrain extends seamlessly into horizon fog
    const grassGeo = new THREE.PlaneGeometry(WORLD_GROUND_SIZE, WORLD_GROUND_SIZE);
    const grassMat = new THREE.MeshStandardMaterial({
      map: this.textures.grass,
      roughness: 0.96,
      metalness: 0.0,
    });
    const grassMesh = new THREE.Mesh(grassGeo, grassMat);
    grassMesh.name = 'WorldGrassTerrain';
    grassMesh.rotation.x = -Math.PI / 2;
    grassMesh.receiveShadow = true;
    this.group.add(grassMesh);
    this.disposables.push(grassGeo, grassMat);

    // Concrete training yard slab replacing old grey grid
    const yardGeo = new THREE.PlaneGeometry(YARD_PAD_SIZE, YARD_PAD_SIZE);
    const yardMat = new THREE.MeshStandardMaterial({
      map: this.textures.concretePad,
      roughness: 0.9,
      metalness: 0.03,
    });
    const yardMesh = new THREE.Mesh(yardGeo, yardMat);
    yardMesh.rotation.x = -Math.PI / 2;
    yardMesh.position.y = 0.008;
    yardMesh.receiveShadow = true;
    this.group.add(yardMesh);

    // Subtle crisp training center ring
    const ringGeo = new THREE.RingGeometry(2.55, 2.74, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xeef3f6,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const centerMarker = new THREE.Mesh(ringGeo, ringMat);
    centerMarker.rotation.x = -Math.PI / 2;
    centerMarker.position.y = 0.022;
    this.group.add(centerMarker);
    this.disposables.push(yardGeo, yardMat, ringGeo, ringMat);
  }

  private buildRoadsAndSidewalks(): void {
    const sidewalkMatBase = this.textures.sidewalk;

    // Loop roads encircling the central training yard (x = ±20, z = ±20) + connector spurs
    this.addRoadStrip(6.2, 46, -20, 0, false); // West avenue (Houses <-> Loop)
    this.addRoadStrip(6.2, 46, 20, 0, false); // East avenue (Office <-> Loop)
    this.addRoadStrip(46, 6.2, 0, -20, true); // North avenue (Market <-> Loop)
    this.addRoadStrip(46, 6.2, 0, 20, true); // South avenue (Park <-> Loop)

    // Sidewalk apron strips lining the outer yard ring
    this.addSidewalk(2.2, 32, -16.1, 0, sidewalkMatBase);
    this.addSidewalk(2.2, 32, 16.1, 0, sidewalkMatBase);
    this.addSidewalk(34, 2.2, 0, -16.1, sidewalkMatBase);
    this.addSidewalk(34, 2.2, 0, 16.1, sidewalkMatBase);

    // Outer crosswalk/connector slabs linking avenues cleanly to the 4 district pads
    this.addSidewalk(4.2, 7.2, -24.5, 0, sidewalkMatBase);
    this.addSidewalk(4.2, 7.2, 24.5, 0, sidewalkMatBase);
    this.addSidewalk(7.2, 4.2, 0, -24.2, sidewalkMatBase);
    this.addSidewalk(7.2, 4.2, 0, 24.2, sidewalkMatBase);
  }

  private addRoadStrip(w: number, d: number, x: number, z: number, horizontal: boolean): void {
    const base = horizontal ? this.textures.roadH : this.textures.roadV;
    const tex = base.clone();
    tex.needsUpdate = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (horizontal) tex.repeat.set(Math.max(1, Math.round(w / 7)), 1);
    else tex.repeat.set(1, Math.max(1, Math.round(d / 7)));

    const geo = new THREE.PlaneGeometry(w, d);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0.04 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.012, z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.disposables.push(tex, geo, mat);
  }

  private addSidewalk(w: number, d: number, x: number, z: number, base: THREE.CanvasTexture): void {
    const tex = base.clone();
    tex.needsUpdate = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, Math.round(w / 2.2)), Math.max(1, Math.round(d / 2.2)));

    const geo = new THREE.PlaneGeometry(w, d);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.02 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.016, z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.disposables.push(tex, geo, mat);
  }

  private buildObstacles(): void {
    for (let i = 0; i < OBSTACLE_SPECS.length; i += 1) {
      const spec = OBSTACLE_SPECS[i];
      const geometry = new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2]);
      const material = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: spec.roughness,
        metalness: spec.metalness,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = spec.name;
      mesh.position.set(spec.position[0], spec.position[1], spec.position[2]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.disposables.push(geometry, material);
    }
  }
}
