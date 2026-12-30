import * as THREE from 'three';
import {
  OFFICE_CENTER_X,
  OFFICE_CENTER_Z,
  OFFICE_FLOOR1_Y,
  OFFICE_FLOOR2_Y,
  OFFICE_ROOF_BOTTOM_Y,
  OFFICE_SLAB_THICKNESS,
  OFFICE_WALL_HEIGHT,
  STAIR_BOTTOM_Z,
  STAIR_MAX_X,
  STAIR_MID_X,
  STAIR_MIN_X,
  STAIR_RISE,
  STAIR_RUN,
  STAIR_TOP_Z,
  STAIRWELL_HOLE_MAX_X,
  STAIRWELL_HOLE_MAX_Z,
  STAIRWELL_HOLE_MIN_Z,
} from './OfficeStairs';
import type { FurnitureCtx } from './EnterableFurniture';
import type { Disposable } from './TownSignHelper';

function box(
  group: THREE.Group, disposables: Disposable[], name: string,
  w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, cast = false, recv = cast,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = recv;
  group.add(mesh);
  disposables.push(geo);
  return mesh;
}

function addAcUnit(
  ctx: FurnitureCtx, bodyMat: THREE.Material, ventMat: THREE.Material, ledMat: THREE.Material,
  x: number, y: number, z: number, rotY: number,
): void {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = rotY;
  const bodyGeo = new THREE.BoxGeometry(1.22, 0.34, 0.24);
  const ventGeo = new THREE.BoxGeometry(1.06, 0.08, 0.04);
  const ledGeo = new THREE.BoxGeometry(0.06, 0.035, 0.02);
  ctx.disposables.push(bodyGeo, ventGeo, ledGeo);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  const vent = new THREE.Mesh(ventGeo, ventMat);
  vent.position.set(0, -0.09, 0.115);
  const led = new THREE.Mesh(ledGeo, ledMat);
  led.position.set(0.45, -0.02, 0.126);
  grp.add(body, vent, led);
  ctx.visualGroup.add(grp);
}

/** Builds hollow 2-floor Office exterior walls, windows on both floors, glass double doors. */
export function buildOfficeShellWalls(
  cGroup: THREE.Group, vGroup: THREE.Group, disposables: Disposable[],
  officeTex: THREE.CanvasTexture, windowGlowMat: THREE.Material,
): { pLeft: THREE.Group; pRight: THREE.Group } {
  const ox = OFFICE_CENTER_X;
  const oz = OFFICE_CENTER_Z;
  const h = OFFICE_WALL_HEIGHT;
  const t = 0.32;
  const wallMat = new THREE.MeshLambertMaterial({ map: officeTex });
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x2c3945 });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x7ec0e6, transparent: true, opacity: 0.58 });
  const leafGeo = new THREE.BoxGeometry(0.1, 2.52, 0.96);
  const barGeo = new THREE.BoxGeometry(0.16, 0.08, 0.24);
  disposables.push(wallMat, frameMat, glassMat, leafGeo, barGeo);

  // Full-height hollow perimeter walls (zero solid blocking tower!)
  box(cGroup, disposables, 'Office_Back', t, h, 18.0, ox + 5.25 - t * 0.5, h * 0.5, oz, wallMat, true);
  box(cGroup, disposables, 'Office_North', 10.5, h, t, ox, h * 0.5, oz - 9.0 + t * 0.5, wallMat, true);
  box(cGroup, disposables, 'Office_South', 10.5, h, t, ox, h * 0.5, oz + 9.0 - t * 0.5, wallMat, true);
  box(cGroup, disposables, 'Office_FrontN', t, h, 8.0, ox - 5.25 + t * 0.5, h * 0.5, oz - 5.0, wallMat, true);
  box(cGroup, disposables, 'Office_FrontS', t, h, 8.0, ox - 5.25 + t * 0.5, h * 0.5, oz + 5.0, wallMat, true);
  box(cGroup, disposables, 'Office_Lintel', t, h - 2.65, 2.0, ox - 5.25 + t * 0.5, 2.65 + (h - 2.65) * 0.5, oz, wallMat, true);

  // Exterior windows on BOTH Ground Floor (y=2.05) and 2nd Floor (y=5.4)
  const wFrameMat = new THREE.MeshLambertMaterial({ color: 0x1e2833 });
  const wGeoW = new THREE.BoxGeometry(0.08, 1.45, 2.6);
  const wPaneW = new THREE.PlaneGeometry(2.38, 1.24);
  disposables.push(wFrameMat, wGeoW, wPaneW);
  for (const wy of [2.05, 5.4]) {
    for (const wz of [oz - 5.8, oz - 2.9, oz + 2.9, oz + 5.8]) {
      const wf = new THREE.Mesh(wGeoW, wFrameMat);
      wf.position.set(ox - 5.28, wy, wz);
      const wp = new THREE.Mesh(wPaneW, windowGlowMat);
      wp.position.set(ox - 5.33, wy, wz);
      wp.rotation.y = -Math.PI / 2;
      const ef = new THREE.Mesh(wGeoW, wFrameMat);
      ef.position.set(ox + 5.28, wy, wz);
      const ep = new THREE.Mesh(wPaneW, windowGlowMat);
      ep.position.set(ox + 5.33, wy, wz);
      ep.rotation.y = Math.PI / 2;
      vGroup.add(wf, wp, ef, ep);
    }
    if (wy > 4) {
      const cf = new THREE.Mesh(wGeoW, wFrameMat);
      cf.position.set(ox - 5.28, wy, oz);
      const cp = new THREE.Mesh(wPaneW, windowGlowMat);
      cp.position.set(ox - 5.33, wy, oz);
      cp.rotation.y = -Math.PI / 2;
      vGroup.add(cf, cp);
    }
  }

  // Front double glass doors
  const pLeft = new THREE.Group(); pLeft.position.set(ox - 5.09, 0.094, oz - 1.0);
  const lm = new THREE.Mesh(leafGeo, glassMat); lm.position.set(0, 1.26, 0.48);
  const lb = new THREE.Mesh(barGeo, frameMat); lb.position.set(0, 1.06, 0.82);
  pLeft.add(lm, lb);
  const pRight = new THREE.Group(); pRight.position.set(ox - 5.09, 0.094, oz + 1.0);
  const rm = new THREE.Mesh(leafGeo, glassMat); rm.position.set(0, 1.26, -0.48);
  const rb = new THREE.Mesh(barGeo, frameMat); rb.position.set(0, 1.06, -0.82);
  pRight.add(rm, rb);
  vGroup.add(pLeft, pRight);
  return { pLeft, pRight };
}

/** Builds 2nd floor slab (with stairwell cutout), interior stairs, railings, 2nd floor furniture, and Split AC units on BOTH floors. */
export function buildOfficeSecondFloorAndStairs(ctx: FurnitureCtx): void {
  const ox = OFFICE_CENTER_X;
  const oz = OFFICE_CENTER_Z;
  const fy1 = OFFICE_FLOOR1_Y;
  const fy2 = OFFICE_FLOOR2_Y;
  const slabH = OFFICE_SLAB_THICKNESS;

  const innerWallMat = new THREE.MeshLambertMaterial({ color: 0xe8edf1, emissive: 0x3b444c, emissiveIntensity: 0.45 });
  const slabMat = new THREE.MeshLambertMaterial({ color: 0xd0d8de, emissive: 0x2f363d, emissiveIntensity: 0.25 });
  const ceilMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f8, emissive: 0x464f57, emissiveIntensity: 0.55 });
  const stepMat = new THREE.MeshLambertMaterial({ color: 0x9aa6b0 });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x566673 });
  const railMat = new THREE.MeshLambertMaterial({ color: 0x2c3b48 });
  const deskMat = new THREE.MeshLambertMaterial({ color: 0x7c624b });
  const execMat = new THREE.MeshLambertMaterial({ color: 0x4f3d2e });
  const chairMat = new THREE.MeshLambertMaterial({ color: 0x26313a });
  const cabMat = new THREE.MeshLambertMaterial({ color: 0x677784 });
  const monBodyMat = new THREE.MeshLambertMaterial({ color: 0x1e262e });
  const monScreenMat = new THREE.MeshBasicMaterial({ color: 0x6ec6ff });
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xf7fbff });
  const acBodyMat = new THREE.MeshLambertMaterial({ color: 0xf4f7fa, emissive: 0x38424a, emissiveIntensity: 0.25 });
  const acVentMat = new THREE.MeshLambertMaterial({ color: 0x566370 });
  const acLedMat = new THREE.MeshBasicMaterial({ color: 0x38ff7a });
  ctx.disposables.push(
    innerWallMat, slabMat, ceilMat, stepMat, trimMat, railMat, deskMat, execMat, chairMat,
    cabMat, monBodyMat, monScreenMat, stripMat, acBodyMat, acVentMat, acLedMat,
  );

  // 2nd Floor interior wall linings (y = 3.60..7.15)
  const wh2 = OFFICE_ROOF_BOTTOM_Y - fy2;
  const wy2 = fy2 + wh2 * 0.5;
  box(ctx.visualGroup, ctx.disposables, 'Office2F_InnerE', 0.04, wh2, 17.32, ox + 4.91, wy2, oz, innerWallMat);
  box(ctx.visualGroup, ctx.disposables, 'Office2F_InnerN', 9.82, wh2, 0.04, ox, wy2, oz - 8.66, innerWallMat);
  box(ctx.visualGroup, ctx.disposables, 'Office2F_InnerS', 9.82, wh2, 0.04, ox, wy2, oz + 8.66, innerWallMat);
  box(ctx.visualGroup, ctx.disposables, 'Office2F_InnerW', 0.04, wh2, 17.32, ox - 4.91, wy2, oz, innerWallMat);

  // 2nd Floor slab in 3 visual rectangles (EXACT stairwell cutout x:31.59..33.55, z:7.55..13.10)
  const slabY = fy2 - slabH * 0.5;
  box(ctx.visualGroup, ctx.disposables, 'Office2F_SlabEast', 41.43 - STAIRWELL_HOLE_MAX_X, slabH, 17.36, (41.43 + STAIRWELL_HOLE_MAX_X) * 0.5, slabY, oz, slabMat);
  box(ctx.visualGroup, ctx.disposables, 'Office2F_SlabNW', STAIRWELL_HOLE_MAX_X - 31.59, slabH, STAIRWELL_HOLE_MIN_Z - (-2.68), (STAIRWELL_HOLE_MAX_X + 31.59) * 0.5, slabY, (STAIRWELL_HOLE_MIN_Z - 2.68) * 0.5, slabMat);
  box(ctx.visualGroup, ctx.disposables, 'Office2F_SlabSW', STAIRWELL_HOLE_MAX_X - 31.59, slabH, 14.68 - STAIRWELL_HOLE_MAX_Z, (STAIRWELL_HOLE_MAX_X + 31.59) * 0.5, slabY, (14.68 + STAIRWELL_HOLE_MAX_Z) * 0.5, slabMat);

  // 2nd Floor ceiling + roof slab + bright fluorescent light strips
  box(ctx.visualGroup, ctx.disposables, 'Office2F_Roof', 10.5, 0.4, 18.0, ox, OFFICE_ROOF_BOTTOM_Y + 0.2, oz, ceilMat);
  const stripGeo = new THREE.PlaneGeometry(2.8, 0.42);
  ctx.disposables.push(stripGeo);
  for (const lz of [oz - 5.2, oz, oz + 5.2]) {
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.rotation.x = Math.PI / 2;
    strip.position.set(ox + 0.6, OFFICE_ROOF_BOTTOM_Y - 0.03, lz);
    ctx.visualGroup.add(strip);
  }

  // Interior staircase steps (16 risers along West wall, South of entrance, rising South +Z)
  const steps = 16;
  const stepD = STAIR_RUN / steps;
  const stepH = STAIR_RISE / steps;
  const stepW = STAIR_MAX_X - STAIR_MIN_X;
  for (let i = 0; i < steps; i += 1) {
    const sy = fy1 + (i + 1) * stepH;
    const sz = STAIR_BOTTOM_Z + (i + 0.5) * stepD;
    box(ctx.visualGroup, ctx.disposables, `OfficeStair_${i}`, stepW, stepH, stepD + 0.02, STAIR_MID_X, sy - stepH * 0.5, sz, i % 2 === 0 ? stepMat : trimMat);
  }
  // Thin angled stringer/handrail visually bordering East side of stairs + solid barrier on Ground side
  const railLen = Math.hypot(STAIR_RUN, STAIR_RISE);
  const railSlope = Math.atan2(STAIR_RISE, STAIR_RUN);
  const railGeo = new THREE.BoxGeometry(0.08, 0.08, railLen);
  const rail = new THREE.Mesh(railGeo, railMat);
  rail.position.set(STAIR_MAX_X + 0.04, (fy1 + fy2) * 0.5 + 0.92, (STAIR_BOTTOM_Z + STAIR_TOP_Z) * 0.5);
  rail.rotation.x = -railSlope;
  ctx.visualGroup.add(rail);
  ctx.disposables.push(railGeo);

  // Solid stairwell guardrails (keeps player on stairs & prevents walking off 2nd floor hole)
  box(ctx.colliderGroup, ctx.disposables, 'OfficeStair_SideGuard', 0.1, 4.5, STAIR_RUN, STAIR_MAX_X + 0.06, 2.25, (STAIR_BOTTOM_Z + STAIR_TOP_Z) * 0.5, railMat);
  box(ctx.colliderGroup, ctx.disposables, 'Office2F_RailNorth', STAIRWELL_HOLE_MAX_X - 31.59, 0.95, 0.1, (STAIRWELL_HOLE_MAX_X + 31.59) * 0.5, fy2 + 0.475, STAIRWELL_HOLE_MIN_Z, railMat);

  // 2nd Floor Executive Desk + 3 Work Desks + solid chairs + filing cabinets
  box(ctx.colliderGroup, ctx.disposables, 'Office2F_ExecDesk', 2.6, 0.78, 1.1, 36.2, fy2 + 0.39, -0.3, execMat);
  box(ctx.visualGroup, ctx.disposables, 'Office2F_ExecMon', 0.56, 0.34, 0.06, 36.2, fy2 + 0.96, -0.62, monBodyMat);
  box(ctx.visualGroup, ctx.disposables, 'Office2F_ExecScr', 0.48, 0.27, 0.02, 36.2, fy2 + 0.96, -0.58, monScreenMat);
  box(ctx.colliderGroup, ctx.disposables, 'Office2F_ExecChair', 0.5, 0.46, 0.5, 36.2, fy2 + 0.23, 0.75, chairMat);

  const deskZs2 = [2.0, 6.0, 10.0];
  for (let i = 0; i < deskZs2.length; i += 1) {
    const dz = deskZs2[i];
    box(ctx.colliderGroup, ctx.disposables, `Office2F_Desk_${i}`, 2.1, 0.76, 0.95, 39.3, fy2 + 0.38, dz, deskMat);
    box(ctx.visualGroup, ctx.disposables, `Office2F_Mon_${i}`, 0.48, 0.3, 0.05, 39.3, fy2 + 0.93, dz - 0.26, monBodyMat);
    box(ctx.visualGroup, ctx.disposables, `Office2F_Scr_${i}`, 0.42, 0.24, 0.02, 39.3, fy2 + 0.93, dz - 0.23, monScreenMat);
    box(ctx.colliderGroup, ctx.disposables, `Office2F_Chair_${i}`, 0.48, 0.45, 0.48, 39.3, fy2 + 0.225, dz + 0.85, chairMat);
  }
  box(ctx.colliderGroup, ctx.disposables, 'Office2F_CabinetN', 2.4, 1.5, 0.6, 39.6, fy2 + 0.75, -2.28, cabMat);
  box(ctx.colliderGroup, ctx.disposables, 'Office2F_CabinetS', 2.4, 1.5, 0.6, 39.6, fy2 + 0.75, 14.28, cabMat);

  // Split AC Units with green status LEDs on BOTH Ground Floor and 2nd Floor!
  addAcUnit(ctx, acBodyMat, acVentMat, acLedMat, ox + 4.77, 3.05, oz - 2.0, -Math.PI / 2);
  addAcUnit(ctx, acBodyMat, acVentMat, acLedMat, ox - 0.5, 3.05, oz - 8.52, 0);
  addAcUnit(ctx, acBodyMat, acVentMat, acLedMat, ox + 4.77, fy2 + 2.75, oz + 2.0, -Math.PI / 2);
  addAcUnit(ctx, acBodyMat, acVentMat, acLedMat, ox - 0.5, fy2 + 2.75, oz - 8.52, 0);
}
