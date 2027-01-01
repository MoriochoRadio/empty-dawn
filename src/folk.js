/* 거리에서 만나는 사람. 모델을 받는 동안은 비어 있고, 못 받으면 예전 모형으로 대신한다. */
import * as THREE from "three";
import { Doll, fetchDoll } from "./kit/doll.js";
import { WHO } from "./kit/who.js";
import { personMesh } from "./phenomena.js";
const V = new THREE.Vector3(), all = new Set(); let prep = async () => {};
/** 셰이더와 그림을 미리 올려 두는 함수를 건네받는다 */
export const onFolk = f => (prep = f);
export const whoId = who => Object.keys(WHO).find(k => who.includes(WHO[k].key));
export class Folk extends THREE.Group {
  constructor(who) {
    super(); this.who = who; this.doll = null; this.until = 0; this.idle = 0; this.seated = false; all.add(this); const id = whoId(who), plain = () => this.add(personMesh(who));
    if (!id) plain(); else this.ready = fetchDoll(id).then(async d => { const o = new Doll(d, WHO[id]); await prep(o, d); if (this.seated) o.pose({ ...o.o, sit: true, arms: ["lap", "lap"] }); this.doll = o; this.add(o); }).catch(e => { console.warn(e); plain(); });
  }
  /** 차 옆자리에 앉힌다 */
  sit() { this.seated = true; const d = this.doll; if (d) d.pose({ ...d.o, sit: true, arms: ["lap", "lap"] }); }
  /** 말하는 동안 입을 움직인다 */
  talk(text) { const d = this.doll; if (!d) return; d.talking = text ? 1 : 0; d.gest = !this.seated; this.until = text ? 0.35 + text.replace(/[\s.,?!]/g, "").length * 0.13 : 0; if (text) d.nod = /[.!]$/.test(text) && Math.random() < 0.5 ? 1 : 0; d.mood = /\?$/.test(text || "") ? { wow: 0.14 } : null; }
  /** 얼굴 자리 */
  eyes(out = V) { const d = this.doll; if (d) return d.b.C_Head.getWorldPosition(out).add(Folk.up); this.getWorldPosition(out); out.y += 1.45; return out; }
  static up = new THREE.Vector3(0, 0.07, 0);
  static of(list, who) { const id = who && whoId(who); return id && list.find(m => m?.doll && whoId(m.who) === id); }
  static tick(dt, cam, look) {
    for (const f of all) {
      let r = f; while (r.parent) r = r.parent; const d = f.doll; if (!r.isScene) { if (d && (f.idle += dt) > 8) { d.traverse(q => q.skeleton?.dispose()); all.delete(f); } continue; } f.idle = 0; if (!d) continue;
      if (f.until > 0 && (f.until -= dt) <= 0) d.talking = 0; f.getWorldPosition(V); const far = V.distanceTo(cam.position); if (far > 60) continue; d.update(dt, look && far < 9 ? cam.position : null);
    }
  }
}
export const folk = who => new Folk(who);
