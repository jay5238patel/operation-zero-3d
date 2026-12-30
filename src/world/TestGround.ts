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

const WORLD_GROUND_SIZE = 960;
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
    const grassMat = new THREE.MeshLambertMaterial({ map: this.textures.grass });
    const grassMesh = new THREE.Mesh(grassGeo, grassMat);
    grassMesh.name = 'WorldGrassTerrain';
    grassMesh.rotation.x = -Math.PI / 2;
    grassMesh.receiveShadow = true;
    this.group.add(grassMesh);
    this.disposables.push(grassGeo, grassMat);

    // Concrete training yard slab at clean Y offset above grass
    const yardGeo = new THREE.PlaneGeometry(YARD_PAD_SIZE, YARD_PAD_SIZE);
    const yardMat = new THREE.MeshLambertMaterial({ map: this.textures.concretePad });
    const yardMesh = new THREE.Mesh(yardGeo, yardMat);
    yardMesh.rotation.x = -Math.PI / 2;
    yardMesh.position.y = 0.02;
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
      polygonOffsetFactor: -2,
    });
    const centerMarker = new THREE.Mesh(ringGeo, ringMat);
    centerMarker.rotation.x = -Math.PI / 2;
    centerMarker.position.y = 0.036;
    this.group.add(centerMarker);
    this.disposables.push(yardGeo, yardMat, ringGeo, ringMat);
  }

  private buildRoadsAndSidewalks(): void {
    const sidewalkMatBase = this.textures.sidewalk;

    // Non-overlapping road segments stopping right at intersection square edges (±16.9)
    this.addRoadStrip(6.2, 33.8, -20, 0, false); // West avenue
    this.addRoadStrip(6.2, 33.8, 20, 0, false); // East avenue
    this.addRoadStrip(33.8, 6.2, 0, -20, true); // North avenue
    this.addRoadStrip(33.8, 6.2, 0, 20, true); // South avenue

    // Clean dark asphalt intersection squares at all 4 corners (no clashing lane stripes)
    const intGeo = new THREE.PlaneGeometry(6.2, 6.2);
    const intMat = new THREE.MeshLambertMaterial({
      map: this.textures.intersection,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.disposables.push(intGeo, intMat);
    const corners: ReadonlyArray<[number, number]> = [[-20, -20], [20, -20], [-20, 20], [20, 20]];
    for (let i = 0; i < corners.length; i += 1) {
      const m = new THREE.Mesh(intGeo, intMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(corners[i][0], 0.034, corners[i][1]);
      m.receiveShadow = true;
      this.group.add(m);
    }

    // Crisp raised curb borders separating asphalt from grass/yard (non-colliding)
    const curbMat = new THREE.MeshLambertMaterial({ color: 0xc2beb6 });
    const curbVGeo = new THREE.BoxGeometry(0.22, 0.09, 33.8);
    const curbHGeo = new THREE.BoxGeometry(33.8, 0.09, 0.22);
    this.disposables.push(curbMat, curbVGeo, curbHGeo);
    const addCurb = (geo: THREE.BoxGeometry, x: number, z: number): void => {
      const c = new THREE.Mesh(geo, curbMat);
      c.position.set(x, 0.045, z);
      c.receiveShadow = true;
      c.userData.noCollide = true;
      this.group.add(c);
    };
    for (const rx of [-20, 20]) { addCurb(curbVGeo, rx - 3.21, 0); addCurb(curbVGeo, rx + 3.21, 0); }
    for (const rz of [-20, 20]) { addCurb(curbHGeo, 0, rz - 3.21); addCurb(curbHGeo, 0, rz + 3.21); }

    // Sidewalk apron strips lining the outer yard ring
    this.addSidewalk(2.2, 32, -16.1, 0, sidewalkMatBase);
    this.addSidewalk(2.2, 32, 16.1, 0, sidewalkMatBase);
    this.addSidewalk(34, 2.2, 0, -16.1, sidewalkMatBase);
    this.addSidewalk(34, 2.2, 0, 16.1, sidewalkMatBase);

    // Outer crosswalk/connector slabs linking avenues cleanly to the 4 district pads
    this.addSidewalk(3.4, 6.2, -24.5, 0, sidewalkMatBase);
    this.addSidewalk(3.4, 6.2, 24.5, 0, sidewalkMatBase);
    this.addSidewalk(6.2, 3.4, 0, -24.2, sidewalkMatBase);
    this.addSidewalk(6.2, 3.4, 0, 24.2, sidewalkMatBase);
  }

  private addRoadStrip(w: number, d: number, x: number, z: number, horizontal: boolean): void {
    const base = horizontal ? this.textures.roadH : this.textures.roadV;
    const tex = base.clone();
    tex.needsUpdate = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (horizontal) tex.repeat.set(Math.max(1, Math.round(w / 6.8)), 1);
    else tex.repeat.set(1, Math.max(1, Math.round(d / 6.8)));

    const geo = new THREE.PlaneGeometry(w, d);
    const mat = new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.032, z);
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
    const mat = new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.044, z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.disposables.push(tex, geo, mat);
  }

  private buildObstacles(): void {
    for (let i = 0; i < OBSTACLE_SPECS.length; i += 1) {
      const spec = OBSTACLE_SPECS[i];
      const geometry = new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2]);
      const material = new THREE.MeshLambertMaterial({ color: spec.color });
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
