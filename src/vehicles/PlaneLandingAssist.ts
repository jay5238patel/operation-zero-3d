import * as THREE from 'three';
import { AIRSTRIP } from '../world/AirstripData';
import type { PlaneSnapshot } from './PlanePhysics';

/**
 * Renders glowing additive final-approach guide gates lined up with Runway 09/27 when airborne
 * and computes crisp landing guidance cues (ALIGN / REDUCE THR / GEAR DN / FLARE / CLEAR LAND).
 */
export class PlaneLandingAssist {
  private readonly group = new THREE.Group();
  private readonly gateMats: THREE.MeshBasicMaterial[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly cueEl: HTMLDivElement;
  private animTime = 0;
  private lastCue = '';

  constructor(scene: THREE.Scene, container: HTMLElement) {
    this.group.name = 'RunwayApproachGates';
    this.group.visible = false;

    const ringGeo = new THREE.TorusGeometry(6.8, 0.24, 6, 24);
    this.disposables.push(ringGeo);

    // 4 gentle descending glide-slope gates into Runway 09 (West -> East) & 4 into Runway 27 (East -> West)
    const offsets: ReadonlyArray<[number, number]> = [
      [34, 4.5], [76, 10.5], [122, 17.5], [170, 25.0],
    ];
    for (let side = 0; side < 2; side += 1) {
      const baseX = side === 0 ? AIRSTRIP.runwayMinX : AIRSTRIP.runwayMaxX;
      const sign = side === 0 ? -1 : 1;
      for (let i = 0; i < offsets.length; i += 1) {
        const [dist, y] = offsets[i];
        const mat = new THREE.MeshBasicMaterial({
          color: i === 0 ? 0x38ff9c : 0x5cd6ff,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const gate = new THREE.Mesh(ringGeo, mat);
        gate.position.set(baseX + sign * dist, y, AIRSTRIP.runwayCenterZ);
        gate.rotation.y = Math.PI * 0.5;
        this.group.add(gate);
        this.gateMats.push(mat);
        this.disposables.push(mat);
      }
    }
    scene.add(this.group);

    this.cueEl = document.createElement('div');
    this.cueEl.className = 'oz-landing-cue';
    this.cueEl.setAttribute('role', 'status');
    this.cueEl.style.cssText = [
      'position:fixed', 'top:calc(max(10px, env(safe-area-inset-top)) + 44px)',
      'left:50%', 'transform:translateX(-50%)', 'z-index:55', 'display:none',
      'padding:4px 12px', 'border-radius:999px', 'pointer-events:none',
      'font-family:ui-monospace,Menlo,monospace', 'font-size:10px', 'font-weight:800',
      'letter-spacing:0.06em', 'white-space:nowrap',
      'background:rgba(10,22,28,0.88)', 'border:1.5px solid #38d39f', 'color:#b5ffdf',
      'box-shadow:0 4px 14px rgba(0,0,0,0.42)',
    ].join(';');
    container.appendChild(this.cueEl);
  }

  public update(dt: number, snap: Readonly<PlaneSnapshot>, blocked: boolean): void {
    const show = snap.isBoarded && snap.airborne && !blocked;
    this.group.visible = show;
    if (!show) {
      if (this.lastCue !== '') { this.lastCue = ''; this.cueEl.style.display = 'none'; }
      return;
    }

    this.animTime += dt;
    for (let i = 0; i < this.gateMats.length; i += 1) {
      const wave = 0.24 + 0.16 * Math.sin(this.animTime * 3.2 - (i % 4) * 0.9);
      this.gateMats[i].opacity = wave;
    }

    const cue = this.computeCue(snap);
    if (cue !== this.lastCue) {
      this.lastCue = cue;
      if (!cue) {
        this.cueEl.style.display = 'none';
      } else {
        this.cueEl.style.display = 'block';
        this.cueEl.textContent = cue;
        const warn = cue.includes('GEAR') || cue.includes('REDUCE') || cue.includes('ALIGN');
        this.cueEl.style.borderColor = warn ? '#f5b942' : '#38d39f';
        this.cueEl.style.color = warn ? '#ffe399' : '#a8ffe0';
      }
    }
  }

  private computeCue(s: Readonly<PlaneSnapshot>): string {
    const dz = Math.abs(s.z - AIRSTRIP.runwayCenterZ);
    const inCorridor = s.x >= AIRSTRIP.runwayMinX - 200 && s.x <= AIRSTRIP.runwayMaxX + 200 && dz <= 72;
    if (!inCorridor || s.y > 48) return '';
    if (!s.gearDown) return 'LANDING: GEAR DN';
    if (dz > 16) return s.z > AIRSTRIP.runwayCenterZ ? 'ALIGN: TURN LEFT (N)' : 'ALIGN: TURN RIGHT (S)';
    if (s.knots > 72 || s.throttle > 0.38) return 'APPROACH: REDUCE THR';
    if (s.y < 6.5 && s.verticalSpeedMs < -2.2) return 'FLARE: PULL STICK UP';
    return 'FINAL: CLEAR TO LAND';
  }

  public dispose(): void {
    this.group.removeFromParent();
    this.cueEl.remove();
    for (let i = 0; i < this.disposables.length; i += 1) this.disposables[i].dispose();
    this.disposables.length = 0;
  }
}
