import * as THREE from 'three';

export interface SkyWaypoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly rotY: number;
  passed: boolean;
}

/** 4 scenic floating sky waypoint rings forming a clean circuit from Runway 09 over Town, Track & Coast. */
export const SKY_RING_DEFS: ReadonlyArray<{ x: number; y: number; z: number; rotY: number }> = [
  { x: 118, y: 24, z: 105, rotY: Math.PI * 0.5 },  // Straight climb out off Runway 09
  { x: 120, y: 38, z: -20, rotY: 0 },              // Turn North past Driving Track
  { x: 0, y: 42, z: -68, rotY: Math.PI * 0.5 },    // Sweep West over Town & Market
  { x: -115, y: 22, z: 58, rotY: 0.25 },           // Final glide turn back toward Runway 09
];

/** Manages lightweight TorusGeometry + MeshBasicMaterial waypoint rings (ZERO dynamic PointLights). */
export class FlyingSchoolRings {
  public readonly group = new THREE.Group();
  public readonly waypoints: SkyWaypoint[] = [];
  private readonly meshes: THREE.Mesh[] = [];
  private readonly activeMat = new THREE.MeshBasicMaterial({ color: 0xf5b942 });
  private readonly nextMat = new THREE.MeshBasicMaterial({ color: 0x5ec6f0, transparent: true, opacity: 0.6 });
  private readonly ringGeo = new THREE.TorusGeometry(9.5, 0.55, 8, 28);
  private visible = false;
  private animTime = 0;

  constructor(scene: THREE.Scene) {
    this.group.name = 'FlyingSchoolRings';
    for (let i = 0; i < SKY_RING_DEFS.length; i += 1) {
      const d = SKY_RING_DEFS[i];
      this.waypoints.push({ x: d.x, y: d.y, z: d.z, radius: 13.5, rotY: d.rotY, passed: false });
      const mesh = new THREE.Mesh(this.ringGeo, i === 0 ? this.activeMat : this.nextMat);
      mesh.position.set(d.x, d.y, d.z);
      mesh.rotation.y = d.rotY;
      this.meshes.push(mesh);
      this.group.add(mesh);
    }
    this.group.visible = false;
    scene.add(this.group);
  }

  public start(): void {
    this.visible = true;
    this.group.visible = true;
    for (let i = 0; i < this.waypoints.length; i += 1) {
      this.waypoints[i].passed = false;
      this.meshes[i].visible = true;
      this.meshes[i].material = i === 0 ? this.activeMat : this.nextMat;
    }
  }

  public stop(): void {
    this.visible = false;
    this.group.visible = false;
  }

  public getNextIndex(): number {
    for (let i = 0; i < this.waypoints.length; i += 1) {
      if (!this.waypoints[i].passed) return i;
    }
    return this.waypoints.length;
  }

  public getMapWaypoints(): ReadonlyArray<{ x: number; z: number; passed: boolean; active: boolean }> {
    if (!this.visible) return [];
    const nextIdx = this.getNextIndex();
    return this.waypoints.map((w, i) => ({ x: w.x, z: w.z, passed: w.passed, active: i === nextIdx }));
  }

  public update(dt: number, px: number, py: number, pz: number): { passedIdx: number | null; allDone: boolean } {
    if (!this.visible) return { passedIdx: null, allDone: false };
    this.animTime += dt;
    const nextIdx = this.getNextIndex();
    if (nextIdx >= this.waypoints.length) return { passedIdx: null, allDone: true };

    const active = this.meshes[nextIdx];
    const pulse = 1 + Math.sin(this.animTime * 4) * 0.04;
    active.scale.set(pulse, pulse, pulse);

    const wp = this.waypoints[nextIdx];
    const dist = Math.hypot(px - wp.x, py - wp.y, pz - wp.z);
    if (dist <= wp.radius) {
      wp.passed = true;
      active.visible = false;
      active.scale.set(1, 1, 1);
      const after = nextIdx + 1;
      if (after < this.meshes.length) this.meshes[after].material = this.activeMat;
      return { passedIdx: nextIdx, allDone: after >= this.waypoints.length };
    }
    return { passedIdx: null, allDone: false };
  }

  public dispose(): void {
    this.group.removeFromParent();
    this.ringGeo.dispose();
    this.activeMat.dispose();
    this.nextMat.dispose();
  }
}
