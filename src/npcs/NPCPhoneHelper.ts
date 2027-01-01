import * as THREE from 'three';
import { findHouseIndexAt } from '../world/TownZones';
import type { NPCEntity } from './NPCMotion';

export interface NPCPhoneState {
  batteryPct: number;
  charging: boolean;
  checkingPhone: boolean;
  checkTimer: number;
  cooldownTimer: number;
  prop: THREE.Mesh;
}

/** Manages individual NPC mobile phone batteries (0-100%), idle phone-check visuals, and auto-charging at home. */
export class NPCPhoneHelper {
  private readonly states: NPCPhoneState[] = [];
  private readonly phoneGeo: THREE.BoxGeometry;
  private readonly phoneMat: THREE.MeshBasicMaterial;

  constructor(entities: readonly NPCEntity[]) {
    this.phoneGeo = new THREE.BoxGeometry(0.055, 0.1, 0.016);
    this.phoneMat = new THREE.MeshBasicMaterial({ color: 0x8be9fd });

    for (let i = 0; i < entities.length; i += 1) {
      const e = entities[i];
      const prop = new THREE.Mesh(this.phoneGeo, this.phoneMat);
      prop.name = `NPCPhone_${e.def.id}`;
      prop.position.set(0, -0.4, 0.075);
      prop.rotation.x = -0.5;
      prop.visible = false;
      e.rig.armR.add(prop);

      const startPct = 48 + ((i * 19) % 44);
      this.states.push({
        batteryPct: startPct,
        charging: false,
        checkingPhone: false,
        checkTimer: 0,
        cooldownTimer: 4 + (i * 3.1) % 12,
        prop,
      });
    }
  }

  public getState(index: number): Readonly<NPCPhoneState> | null {
    return this.states[index] ?? null;
  }

  public update(entities: readonly NPCEntity[], dt: number, fastMode: boolean): void {
    const rateMult = fastMode ? 6.0 : 1.0;
    for (let i = 0; i < entities.length; i += 1) {
      const e = entities[i];
      const st = this.states[i];
      if (!st) continue;

      const atHome = findHouseIndexAt(e.x, e.z) === e.def.homeIndex;
      if (atHome && (e.sleepingPose || !e.moving)) {
        st.charging = st.batteryPct < 100;
        if (st.charging) {
          st.batteryPct = Math.min(100, st.batteryPct + 0.55 * rateMult * dt);
        }
        st.checkingPhone = false;
        st.prop.visible = false;
        continue;
      }

      st.charging = false;
      // Gentle daytime battery drain (~0.025%/s real, faster if checking phone)
      const drain = (st.checkingPhone ? 0.08 : 0.022) * rateMult;
      st.batteryPct = Math.max(4, st.batteryPct - drain * dt);

      if (!e.moving && !e.sleepingPose && (e.staggerTimer ?? 0) <= 0) {
        if (st.checkingPhone) {
          st.checkTimer -= dt;
          e.rig.armR.rotation.x = THREE.MathUtils.lerp(e.rig.armR.rotation.x, -0.95, Math.min(1, dt * 8));
          if (st.checkTimer <= 0) {
            st.checkingPhone = false;
            st.cooldownTimer = 11 + ((i * 2.7) % 14);
          }
        } else {
          st.cooldownTimer -= dt;
          if (st.cooldownTimer <= 0) {
            st.checkingPhone = true;
            st.checkTimer = 3.2;
          }
        }
      } else {
        st.checkingPhone = false;
      }
      st.prop.visible = st.checkingPhone;
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.states.length; i += 1) this.states[i].prop.removeFromParent();
    this.phoneGeo.dispose();
    this.phoneMat.dispose();
  }
}
