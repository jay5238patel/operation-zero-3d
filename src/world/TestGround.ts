import * as THREE from 'three';

interface ObstacleSpec {
  name: string;
  size: [number, number, number];
  position: [number, number, number];
  color: number;
  roughness: number;
  metalness: number;
}

const YARD_SIZE = 100;
const GRID_REPEAT = 50; // 2m x 2m tactical grid cells
const SKY_COLOR = 0xc5d8e8;

const OBSTACLE_SPECS: readonly ObstacleSpec[] = [
  {
    name: 'CoverWallLow',
    size: [5.5, 1.35, 0.85],
    position: [-5.5, 0.675, 4.2],
    color: 0x8f9496,
    roughness: 0.9,
    metalness: 0.05,
  },
  {
    name: 'SupplyCrateA',
    size: [2.2, 2.2, 2.2],
    position: [4.8, 1.1, 3.6],
    color: 0xc27b38,
    roughness: 0.78,
    metalness: 0.1,
  },
  {
    name: 'TacticalContainer',
    size: [6.2, 2.7, 2.6],
    position: [-6.2, 1.35, -4.8],
    color: 0x3b5868,
    roughness: 0.55,
    metalness: 0.35,
  },
  {
    name: 'ObservationTowerBlock',
    size: [3.2, 6.2, 3.2],
    position: [6.0, 3.1, -6.5],
    color: 0x6f777d,
    roughness: 0.85,
    metalness: 0.1,
  },
  {
    name: 'ConcreteBarricade',
    size: [3.4, 1.8, 1.8],
    position: [0.2, 0.9, -1.2],
    color: 0xa49b89,
    roughness: 0.92,
    metalness: 0.02,
  },
];

export class TestGround {
  public readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene) {
    this.group.name = 'TestGround';

    this.configureAtmosphere(scene);
    this.buildLighting();
    this.buildFloor();
    this.buildObstacles();

    scene.add(this.group);
  }

  public dispose(): void {
    this.group.removeFromParent();
    for (const resource of this.disposables) {
      resource.dispose();
    }
    this.disposables.length = 0;
  }

  private configureAtmosphere(scene: THREE.Scene): void {
    scene.background = new THREE.Color(SKY_COLOR);
    scene.fog = new THREE.Fog(SKY_COLOR, 42, 130);
  }

  private buildLighting(): void {
    const skyAmbient = new THREE.HemisphereLight(0xeef6ff, 0x4b4f4a, 1.15);
    skyAmbient.position.set(0, 40, 0);
    this.group.add(skyAmbient);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
    sunLight.position.set(22, 34, 18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 90;
    const frustumHalf = 26;
    sunLight.shadow.camera.left = -frustumHalf;
    sunLight.shadow.camera.right = frustumHalf;
    sunLight.shadow.camera.top = frustumHalf;
    sunLight.shadow.camera.bottom = -frustumHalf;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
    this.group.add(sunLight);
  }

  private createGridFloorTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Matte concrete base
      ctx.fillStyle = '#606b72';
      ctx.fillRect(0, 0, size, size);

      // Subtle inner tile shading for depth perception
      ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.fillRect(0, 0, size / 2, size / 2);
      ctx.fillRect(size / 2, size / 2, size / 2, size / 2);

      // Minor sub-grid line
      ctx.strokeStyle = 'rgba(28, 36, 42, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(size / 2, 0);
      ctx.lineTo(size / 2, size);
      ctx.moveTo(0, size / 2);
      ctx.lineTo(size, size / 2);
      ctx.stroke();

      // Major 2m grid border
      ctx.strokeStyle = 'rgba(220, 232, 240, 0.34)';
      ctx.lineWidth = 4;
      ctx.strokeRect(0, 0, size, size);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(GRID_REPEAT, GRID_REPEAT);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  private buildFloor(): void {
    const floorTexture = this.createGridFloorTexture();
    const floorGeometry = new THREE.PlaneGeometry(YARD_SIZE, YARD_SIZE);
    const floorMaterial = new THREE.MeshStandardMaterial({
      map: floorTexture,
      roughness: 0.92,
      metalness: 0.04,
    });
    const floorMesh = new THREE.Mesh(floorGeometry, floorMaterial);
    floorMesh.name = 'TrainingYardFloor';
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    this.group.add(floorMesh);

    const padGeometry = new THREE.RingGeometry(2.6, 2.82, 48);
    const padMaterial = new THREE.MeshBasicMaterial({
      color: 0xe6edf2,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const centerMarker = new THREE.Mesh(padGeometry, padMaterial);
    centerMarker.rotation.x = -Math.PI / 2;
    centerMarker.position.y = 0.02;
    this.group.add(centerMarker);

    this.disposables.push(floorTexture, floorGeometry, floorMaterial, padGeometry, padMaterial);
  }

  private buildObstacles(): void {
    for (const spec of OBSTACLE_SPECS) {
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
