/* 거리에서 만나는 사람. 모델을 받는 동안은 비어 있고, 못 받으면 예전 모형으로 대신한다. */
import * as THREE from "three";
import { Doll, fetchDoll } from "./kit/doll.js";
import { WHO, TOWN } from "./kit/who.js";
import { personMesh } from "./phenomena.js";
const V = new THREE.Vector3(), W = new THREE.Vector3(), all = new Set(); let prep = async () => {};
/** 셰이더와 그림을 미리 올려 두는 함수를 건네받는다 */
export const onFolk = f => (prep = f);
export const whoId = who => Object.keys(WHO).find(k => who.includes(WHO[k].key));
export class Folk extends THREE.Group {
  constructor(who) {
    super(); this.who = who || ""; this.doll = null; this.until = 0; this.idle = 0; this.seated = false; this.gaze = null; all.add(this); if (!who) return; const id = whoId(who), plain = () => this.add(personMesh(who));
    if (!id) plain(); else this.ready = fetchDoll(id).then(async d => { const o = new Doll(d, WHO[id]); await prep(o, d); if (this.seated) o.pose({ ...o.o, sit: true, arms: ["lap", "lap"] }); this.doll = o; this.add(o); Folk.wire(o); }).catch(e => { console.warn(e); plain(); });
  }
  /** 차 옆자리에 앉힌다 */
  sit() { this.seated = true; const d = this.doll; if (d) d.pose({ ...d.o, sit: true, arms: ["lap", "lap"] }); }
  /** 말하는 동안 입을 움직인다 */
  talk(text) { const d = this.doll; if (!d) return; d.talking = text ? 1 : 0; d.gest = !this.seated; this.until = text ? 0.35 + text.replace(/[\s.,?!]/g, "").length * 0.13 : 0; if (text) d.nod = /[.!]$/.test(text) && Math.random() < 0.5 ? 1 : 0; d.mood = /\?$/.test(text || "") ? { wow: 0.14 } : null; }
  /** 얼굴 자리 */
  eyes(out = V) { const d = this.doll; if (d) return d.b.C_Head.getWorldPosition(out).add(Folk.up); this.getWorldPosition(out); out.y += 1.45; return out; }
  /** 몸짓에서 나오는 연기와 소리를 바깥에 알린다 */
  static wire(o) { o.onact = (n, d) => { if (!Folk.fx) return; const near = d.getWorldPosition(W).distanceTo(Folk.cam || W) < 16; if (!near) return; const a = n === "ember" ? d.prop.userData.tip : d.b.C_Head; if (!a) return; a.getWorldPosition(V); const f = W.set(0, 0, 1).transformDirection(d.matrixWorld); if (n === "smoke") V.addScaledVector(f, 0.13); Folk.fx(n, V.clone(), f.clone()); }; }
  /** 손을 흔들면 가까운 사람이 마주 흔든다 */
  static greet(me) { for (const f of all) { const d = f.doll; if (!d || f.seated || d.sit) continue; f.getWorldPosition(V); if (Math.hypot(V.x - me.x, V.z - me.z) < 14) setTimeout(() => { d.it = 0; d.iv = 0; d.greet = 1; d.mood = { joy: 0.35 }; setTimeout(() => (d.mood = null), 2600); }, 350 + Math.random() * 700); } }
  static up = new THREE.Vector3(0, 0.07, 0);
  static of(list, who) { const id = who && whoId(who); return id && list.find(m => m?.doll && whoId(m.who) === id); }
  static tick(dt, cam, look) {
    Folk.cam = cam.position;
    for (const f of all) {
      let r = f; while (r.parent) r = r.parent; const d = f.doll; if (!r.isScene) { if ((d || f.far) && (f.idle += dt) > 8) { d?.traverse(q => q.skeleton?.dispose()); all.delete(f); } continue; } f.idle = 0; if (!d) continue;
      if (f.until > 0 && (f.until -= dt) <= 0) d.talking = 0; f.getWorldPosition(V); const far = V.distanceTo(cam.position); if (far > 60) continue; if (f.gaze && !(f.until > 0)) { f.eyes(V); W.copy(f.gaze).sub(V).normalize().multiplyScalar(4).add(V); d.update(dt, W); } else d.update(dt, look && far < 9 ? cam.position : null);
    }
  }
}
export const folk = who => new Folk(who);

/* ---------- 마지막 새벽에 모인 사람들 ---------- */
/** 가까이 섰을 때 나오는 사람들. 길에서 만났던 얼굴이 먼저 온다 */
export const KNOWN = ["grandma", "post", "student", "grandpa", "photo", "kid", "laundry", "guard", "sailor", "cinema"];
const TOWNS = Object.keys(TOWN), conf = id => WHO[id] || TOWN[id], ready = new Map(), LOOK = -0.42;
/** 멀리서 볼 모형: 올려다보는 자세로 굳히고 점을 묶어 줄인다 */
function still(data, o) {
  const d = new Doll(data, o), P = new THREE.Vector3(), N = new THREE.Vector3(), pos = [], nor = [], uv = [], idx = []; d.scale.setScalar(1); d.pitch = LOOK; d.apply(0, 1); d.updateMatrixWorld(true); const C = 0.034;
  d.traverse(m => {
    if (!m.isSkinnedMesh) return; const soft = m.material === data.soft; if (soft) return; m.skeleton.update(); const g = m.geometry, A = g.attributes, n = A.position.count, to = new Uint32Array(n), M = new Map(), I = g.index;
    for (let i = 0; i < n; i++) { P.fromBufferAttribute(A.position, i); N.fromBufferAttribute(A.normal, i).multiplyScalar(0.01).add(P); m.applyBoneTransform(i, P); m.applyBoneTransform(i, N); N.sub(P).normalize(); const face = P.y > 1.25 ? 0.62 : 1, k = `${Math.round(P.x / C / face)},${Math.round(P.y / C / face)},${Math.round(P.z / C / face)},${Math.floor(A.uv.getX(i) * 14)},${Math.floor(A.uv.getY(i) * 14)},${N.z > 0 ? 1 : 0}`; let q = M.get(k); if (q == null) { M.set(k, (q = pos.length / 3)); pos.push(P.x, P.y, P.z); nor.push(N.x, N.y, N.z); uv.push(A.uv.getX(i), A.uv.getY(i)); } to[i] = q; }
    for (let i = 0; i < I.count; i += 3) { const a = to[I.getX(i)], b = to[I.getX(i + 1)], c = to[I.getX(i + 2)]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  });
  d.traverse(q => q.skeleton?.dispose()); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
/** 모일 사람을 뒤에서 미리 받아 둔다. 못 받은 사람은 예전 모형으로 선다. */
export async function warmTown() {
  for (const id of [...KNOWN, ...TOWNS]) { if (ready.has(id)) continue; try { const d = await fetchDoll(id), o = new Doll(d, conf(id)); await prep(o, d); o.traverse(q => q.skeleton?.dispose()); const g = still(d, conf(id)), m = new THREE.Mesh(g, d.hard); await prep(m, d); ready.set(id, { d, g }); } catch (e) { console.warn(e); } await new Promise(r => setTimeout(r, 30)); }
}
/** 모인 사람 하나. 고래를 올려다보다가, 말을 걸면 이쪽을 본다. */
export class Stand extends Folk {
  constructor(i, k) {
    super(null); this.kind = i < KNOWN.length ? KNOWN[i] : TOWNS[(i * 5 + Math.floor(k * 3)) % TOWNS.length]; const r = ready.get(this.kind); this.size = (conf(this.kind).size || 1) * (i < KNOWN.length ? 1 : 0.95 + k * 0.1);
    if (r) { this.far = new THREE.Mesh(r.g, r.d.hard); this.far.castShadow = this.far.receiveShadow = true; this.far.scale.setScalar(this.size); this.add(this.far); } else this.add(personMesh(conf(this.kind).key || "우체부"));
  }
  /** 가까워지면 살아 있는 모델로 바꾼다. 바꿨으면 true */
  near(d) {
    const r = ready.get(this.kind); if (!r) return false;
    if (!this.doll && d < 8.5) { const o = (this.doll = new Doll(r.d, { ...conf(this.kind), size: this.size })); o.pitch = LOOK; o.o.idle = null; this.add(o); this.far.visible = false; return true; }
    if (this.doll && d > 11) { this.doll.traverse(q => q.skeleton?.dispose()); this.remove(this.doll); this.doll = null; this.far.visible = true; } return false;
  }
}
