import * as THREE from 'three';

export interface PlaneVisualState {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly flapsDeg: 0 | 15 | 30;
  readonly gearDown: boolean;
  readonly lightsOn: boolean;
  readonly rpm: number;
  readonly aileronInput: number;
  readonly rudderInput: number;
  readonly elevatorInput: number;
}

/** Smooth low-poly Propeller Trainer Aircraft (MeshLambertMaterial / MeshBasicMaterial, zero PointLights). */
export class PlaneModel {
  public readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly propGroup = new THREE.Group();
  private readonly propBlurMat: THREE.MeshBasicMaterial;
  private readonly flapL = new THREE.Group();
  private readonly flapR = new THREE.Group();
  private readonly aileronL = new THREE.Group();
  private readonly aileronR = new THREE.Group();
  private readonly rudder = new THREE.Group();
  private readonly elevator = new THREE.Group();
  private readonly gearPivots: THREE.Group[] = [];
  private readonly landingBeams = new THREE.Group();
  private readonly navMats: THREE.MeshBasicMaterial[] = [];
  private readonly landingLensMat: THREE.MeshBasicMaterial;
  private gearDeploy = 1;
  private flapAngle = 0;

  constructor() {
    this.root.name = 'TrainerAeroplane';
    this.root.rotation.order = 'YXZ';

    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xdfe6ec });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0x1e5c8a });
    const accentMat = new THREE.MeshLambertMaterial({ color: 0xf5b942 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x222930 });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x76b8e0, transparent: true, opacity: 0.42, depthWrite: false });
    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x161a1e });
    this.disposables.push(bodyMat, stripeMat, accentMat, darkMat, glassMat, wheelMat);

    // Main fuselage + tapered tail boom (forward = -Z)
    this.addBox(1.36, 1.18, 4.1, 0, 1.48, -0.55, bodyMat);
    this.addBox(1.38, 0.24, 4.14, 0, 1.42, -0.55, stripeMat);
    this.addBox(1.06, 0.92, 1.0, 0, 1.42, -2.92, accentMat); // Nose cowling
    this.addBox(0.92, 0.78, 2.75, 0, 1.56, 2.55, bodyMat);   // Tail boom
    this.addBox(0.94, 0.18, 2.78, 0, 1.52, 2.55, stripeMat);

    // Transparent cockpit canopy + thin framing + pilot headrest/instrument glare shield
    this.addBox(1.16, 0.56, 1.85, 0, 2.24, -0.45, glassMat, false);
    this.addBox(0.98, 0.14, 0.28, 0, 2.04, -1.06, darkMat, false);
    this.addBox(1.2, 0.12, 0.65, 0, 2.54, -0.1, bodyMat);

    // High main wings + struts
    this.addBox(10.2, 0.16, 1.58, 0, 2.56, -0.55, bodyMat);
    this.addBox(10.24, 0.18, 0.32, 0, 2.56, -1.2, accentMat);
    for (const sx of [-1, 1]) {
      const strutGeo = new THREE.BoxGeometry(0.08, 1.42, 0.1);
      const strut = new THREE.Mesh(strutGeo, darkMat);
      strut.position.set(sx * 1.45, 1.88, -0.55);
      strut.rotation.z = sx * -0.56;
      this.root.add(strut);
      this.disposables.push(strutGeo);
    }

    // Hinged flaps (inboard) & ailerons (outboard)
    this.buildControlSurface(this.flapL, 1.9, 0.08, 0.42, -1.85, 2.52, 0.25, stripeMat);
    this.buildControlSurface(this.flapR, 1.9, 0.08, 0.42, 1.85, 2.52, 0.25, stripeMat);
    this.buildControlSurface(this.aileronL, 1.65, 0.08, 0.36, -3.95, 2.52, 0.25, accentMat);
    this.buildControlSurface(this.aileronR, 1.65, 0.08, 0.36, 3.95, 2.52, 0.25, accentMat);

    // Horizontal stabilizer + elevator
    this.addBox(3.6, 0.11, 0.78, 0, 1.72, 3.35, bodyMat);
    this.buildControlSurface(this.elevator, 3.4, 0.08, 0.36, 0, 1.72, 3.75, accentMat);

    // Vertical tail fin + rudder
    this.addBox(0.14, 1.45, 0.92, 0, 2.42, 3.25, stripeMat);
    this.rudder.position.set(0, 2.42, 3.68);
    const rGeo = new THREE.BoxGeometry(0.1, 1.38, 0.42);
    const rMesh = new THREE.Mesh(rGeo, accentMat);
    rMesh.position.set(0, 0, 0.2);
    this.rudder.add(rMesh);
    this.root.add(this.rudder);
    this.disposables.push(rGeo);

    // Front propeller + high-RPM blurred disc
    this.propGroup.position.set(0, 1.42, -3.5);
    const hubGeo = new THREE.ConeGeometry(0.2, 0.42, 10);
    hubGeo.rotateX(-Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, darkMat);
    hub.position.z = -0.14;
    const bladeGeo = new THREE.BoxGeometry(2.1, 0.16, 0.05);
    const blade = new THREE.Mesh(bladeGeo, darkMat);
    const discGeo = new THREE.CircleGeometry(1.06, 18);
    this.propBlurMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5df, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    });
    const disc = new THREE.Mesh(discGeo, this.propBlurMat);
    disc.position.z = -0.02;
    this.propGroup.add(hub, blade, disc);
    this.root.add(this.propGroup);
    this.disposables.push(hubGeo, bladeGeo, discGeo, this.propBlurMat);

    // Retractable tricycle landing gear (wheels touch y=0 cleanly when gearDown = true)
    this.addGearLeg(0, 0.92, -2.55, 0.22, darkMat, wheelMat);
    this.addGearLeg(-1.25, 0.96, -0.15, 0.26, darkMat, wheelMat);
    this.addGearLeg(1.25, 0.96, -0.15, 0.26, darkMat, wheelMat);

    // Nav lights (Port=Red, Starboard=Green, Tail=White) & nose landing light (ZERO PointLights)
    this.addNavLight(-5.1, 2.56, -0.55, 0xff3b3b);
    this.addNavLight(5.1, 2.56, -0.55, 0x38e07c);
    this.addNavLight(0, 3.16, 3.45, 0xf7fbff);
    this.landingLensMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.25 });
    const lensGeo = new THREE.SphereGeometry(0.14, 8, 6);
    const lens = new THREE.Mesh(lensGeo, this.landingLensMat);
    lens.position.set(0, 1.05, -3.44);
    this.root.add(lens);
    this.disposables.push(lensGeo, this.landingLensMat);

    // Additive forward landing beam cone + ground pool (hidden by default)
    this.landingBeams.visible = false;
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c2, transparent: true, opacity: 0.16, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const coneGeo = new THREE.ConeGeometry(2.6, 16, 12, 1, true);
    coneGeo.rotateX(-Math.PI / 2);
    const cone = new THREE.Mesh(coneGeo, beamMat);
    cone.position.set(0, 0.92, -11.4);
    cone.rotation.x = 0.08;
    const poolGeo = new THREE.PlaneGeometry(6.5, 19);
    const pool = new THREE.Mesh(poolGeo, beamMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.08, -13.0);
    this.landingBeams.add(cone, pool);
    this.root.add(this.landingBeams);
    this.disposables.push(beamMat, coneGeo, poolGeo);
  }

  public sync(s: PlaneVisualState, dt: number): void {
    this.root.position.set(s.x, s.y, s.z);
    this.root.rotation.set(s.pitch, s.yaw, -s.roll);

    // Propeller spin & blur disc
    this.propGroup.rotation.z += (s.rpm / 60) * 0.45 * Math.min(dt, 0.05) * Math.PI;
    this.propBlurMat.opacity = s.rpm > 900 ? Math.min(0.42, (s.rpm - 900) / 2800) : 0;

    // Smooth flap & gear retraction
    const targetFlap = (s.flapsDeg / 30) * 0.62;
    this.flapAngle = THREE.MathUtils.lerp(this.flapAngle, targetFlap, 1 - Math.exp(-6 * dt));
    this.flapL.rotation.x = -this.flapAngle;
    this.flapR.rotation.x = -this.flapAngle;

    this.aileronL.rotation.x = s.aileronInput * 0.34;
    this.aileronR.rotation.x = -s.aileronInput * 0.34;
    this.elevator.rotation.x = -s.elevatorInput * 0.32;
    this.rudder.rotation.y = -s.rudderInput * 0.32;

    const targetGear = s.gearDown ? 1 : 0;
    this.gearDeploy = THREE.MathUtils.lerp(this.gearDeploy, targetGear, 1 - Math.exp(-5 * dt));
    for (let i = 0; i < this.gearPivots.length; i += 1) {
      this.gearPivots[i].rotation.x = -(1 - this.gearDeploy) * (Math.PI * 0.48);
      this.gearPivots[i].visible = this.gearDeploy > 0.06;
    }

    this.landingBeams.visible = s.lightsOn;
    this.landingLensMat.opacity = s.lightsOn ? 1.0 : 0.2;
    for (let i = 0; i < this.navMats.length; i += 1) this.navMats[i].opacity = s.lightsOn ? 1.0 : 0.28;
  }

  public dispose(): void {
    this.root.removeFromParent();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
  }

  private addBox(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, cast = true): void {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = cast;
    this.root.add(mesh);
    this.disposables.push(geo);
  }

  private buildControlSurface(
    pivot: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material,
  ): void {
    pivot.position.set(x, y, z);
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, d * 0.5);
    pivot.add(mesh);
    this.root.add(pivot);
    this.disposables.push(geo);
  }

  private addGearLeg(x: number, y: number, z: number, wheelR: number, strutMat: THREE.Material, tireMat: THREE.Material): void {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const legH = Math.max(0.2, y - wheelR);
    const legGeo = new THREE.CylinderGeometry(0.055, 0.065, legH, 6);
    const leg = new THREE.Mesh(legGeo, strutMat);
    leg.position.y = -legH * 0.5;
    const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.18, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.y = -legH;
    pivot.add(leg, wheel);
    this.root.add(pivot);
    this.gearPivots.push(pivot);
    this.disposables.push(legGeo, wheelGeo);
  }

  private addNavLight(x: number, y: number, z: number, color: number): void {
    const geo = new THREE.SphereGeometry(0.11, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    this.root.add(mesh);
    this.navMats.push(mat);
    this.disposables.push(geo, mat);
  }
}
