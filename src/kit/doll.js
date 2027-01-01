/* 이야기 인물: 뼈대, 표정, 시선, 말하는 입, 흔들리는 머리카락. 모델은 tools/folk 에서 짓는다. 앞은 +z */
import * as THREE from "three";
import { asset, kitModel } from "./core.js";
const cl = (x, a, b) => Math.min(b, Math.max(a, x)), E = new THREE.Euler(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), M = new THREE.Matrix4();

/** 몸가짐. 왼쪽(L)만 적으면 오른쪽은 거울로 맞춘다. [x, y, z] 라디안 */
const ARM = {
  down: { UpperArm: [0.06, 0, -1.28], LowerArm: [0, -0.22, 0], Hand: [0, 0, 0.06] },
  side: { UpperArm: [0.02, 0.1, -1.12], LowerArm: [0, -0.3, -0.1], Hand: [0, 0, 0] },
  front: { UpperArm: [0.2, -0.3, -1.14], LowerArm: [0.1, -1.62, 0.12], Hand: [0.5, 0, 0] },
  pocket: { UpperArm: [-0.25, 0.28, -1.12], LowerArm: [0.2, -0.62, -0.1], Hand: [0, 0, 0] },
  hold: { UpperArm: [0.1, -0.45, -1.1], LowerArm: [0.2, -1.5, 0], Hand: [0, 0, 0] },
  hip: { UpperArm: [0, 0.3, -0.85], LowerArm: [0, -1.5, -0.5], Hand: [0, -0.3, -0.3] },
  strap: { UpperArm: [0.3, -0.2, -1.2], LowerArm: [0.5, -2.1, 0], Hand: [0, -0.2, 0] },
  lap: { UpperArm: [0.2, -0.42, -1.16], LowerArm: [0.1, -1.05, 0.34], Hand: [0, 0, 0.1] },
  chin: { UpperArm: [0.3, -0.5, -1.15], LowerArm: [0.3, -2.3, 0.1], Hand: [0, -0.2, 0.2] },
};
const CURL = { down: 0.28, front: 0.5, pocket: 0.5, hold: 0.95, hip: 0.7, strap: 1.1, lap: 0.35, chin: 0.9 };
export function dollGeo(meta, buf, o0) {
  return meta.sets.map(s => {
    const g = new THREE.BufferGeometry(), A = (T, o, n) => new T(buf, o0 + o, n), n = s.count, f = (a, k) => Float32Array.from(a, v => (v / 32767) * k);
    g.setAttribute("position", new THREE.BufferAttribute(f(A(Int16Array, s.pos, n * 3), 2.4), 3)); g.setAttribute("normal", new THREE.BufferAttribute(A(Int8Array, s.nor, n * 3), 3, true)); g.setAttribute("uv", new THREE.BufferAttribute(A(Uint16Array, s.uv, n * 2), 2, true));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(A(Uint8Array, s.si, n * 4), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(A(Uint8Array, s.sw, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(s.big ? A(Uint32Array, s.idx, s.ni) : A(Uint16Array, s.idx, s.ni), 1));
    const k = Object.keys(s.morph); if (k.length) { g.morphTargetsRelative = true; g.morphAttributes.position = k.map(q => { const a = new THREE.BufferAttribute(f(A(Int16Array, s.morph[q], n * 3), 0.1), 3); a.name = q; return a; }); } return { name: s.n, g };
  });
}
const files = new Map();
/** 모델 파일을 받아 둔다. 한 번 받은 것은 다시 쓴다. */
export function fetchDoll(id) {
  if (!files.has(id)) files.set(id, (async () => {
    const [b, t] = await Promise.all([fetch(asset(`folk/${id}.bin`)).then(r => { if (!r.ok) throw new Error(`인물 ${id} ${r.status}`); return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }), new THREE.TextureLoader().loadAsync(asset(`folk/${id}.webp`))]);
    const n = new DataView(b).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); return dollData(meta, b, 4 + n, t);
  })().catch(e => { files.delete(id); throw e; })); return files.get(id);
}
export function dollData(meta, buf, o0, t) {
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.needsUpdate = true; const base = { map: t, roughness: 0.82, metalness: 0 };
  return { meta, sets: dollGeo(meta, buf, o0), hard: kitModel(new THREE.MeshStandardMaterial({ ...base, alphaTest: 0.5 })), soft: kitModel(new THREE.MeshStandardMaterial({ ...base, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })) };
}

export class Doll extends THREE.Group {
  /** o: size, arms [왼, 오], stoop, tilt, mood, lean, calm(머리카락 덜 흔들림) */
  constructor(d, o = {}) {
    super(); this.o = o; const B = (this.b = {}), list = []; this.bones = list;
    for (const [n, u, p] of d.meta.bones) { const b = new THREE.Bone(); b.name = n; b.rest = new THREE.Vector3(...p); const q = u < 0 ? null : list[u]; b.position.copy(b.rest); if (q) { b.position.sub(q.rest); q.add(b); } list.push(b); B[n.replace("J_Bip_", "")] = b; }
    this.inner = new THREE.Group(); this.add(this.inner); this.inner.add(list[0]); const sk = new THREE.Skeleton(list, list.map(b => new THREE.Matrix4().makeTranslation(-b.rest.x, -b.rest.y, -b.rest.z)));
    this.face = []; for (const { name, g } of d.sets) { const m = new THREE.SkinnedMesh(g, name === "soft" ? d.soft : d.hard); m.bind(sk, new THREE.Matrix4()); m.castShadow = name !== "soft"; m.receiveShadow = true; m.renderOrder = name === "soft" ? 2 : 0; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3); if (m.morphTargetInfluences) this.face.push(m); this.inner.add(m); }
    this.eye = [list.find(b => /L_FaceEye/.test(b.name)), list.find(b => /R_FaceEye/.test(b.name))].filter(Boolean); this.f = {}; this.t = Math.random() * 20; this.nextBlink = 1 + Math.random() * 3; this.blinkT = 9; this.yaw = this.pitch = 0; this.ex = this.ey = 0; this.talking = 0; this.mouth = 0; this.syl = 0; this.hold = null;
    this.joints = []; list.forEach((b, i) => { if (!/Hair/.test(b.name)) return; const c = b.children.find(q => q.isBone), t = c ? c.position.clone() : d.meta.tail[i] && new THREE.Vector3(...d.meta.tail[i]); if (!t || t.length() < 0.01) return; const up = !c && this.joints.find(j => j.b === b.parent); if (up && up.axis.dot(t) < t.length() * 0.7) t.copy(up.axis).multiplyScalar(up.len); this.joints.push({ b, axis: t.clone().normalize(), len: t.length(), cur: null, prev: new THREE.Vector3(), deep: this.depth(b) }); });
    this.scale.setScalar(o.size || 1); this.pose(o); this.apply(0, 0);
  }
  depth(b) { let n = 0; while (b && /Hair/.test(b.name)) { n++; b = b.parent; } return n; }
  rot(n, x, y = 0, z = 0) { const b = this.b[n]; if (b) b.quaternion.setFromEuler(E.set(x, y, z)); }
  pose(o) {
    const a = o.arms || ["down", "down"]; this.base = {}; const put = (n, v) => (this.base[n] = v);
    ["L", "R"].forEach((s, i) => { const k = s === "L" ? 1 : -1, P = ARM[a[i]] || ARM.down, tw = o.hands?.[i]; for (const j in P) { const [x, y, z] = j === "Hand" && tw ? tw : P[j]; put(`${s}_${j}`, [x, y * k, z * k]); } const c = o.curl?.[i] ?? CURL[a[i]] ?? 0.3; for (const f of ["Index", "Middle", "Ring", "Little"]) for (const q of [1, 2, 3]) put(`${s}_${f}${q}`, [0, 0, -c * k * (q === 1 ? 0.75 : 1) * (f === "Index" ? 0.8 : 1)]); put(`${s}_Thumb1`, [0, c * 0.35 * k, 0]); put(`${s}_Thumb2`, [0, c * 0.4 * k, 0]); });
    put("L_Shoulder", [0, 0, -0.06]); put("R_Shoulder", [0, 0, 0.06]); if (o.legs !== false && !o.sit) { put("L_UpperLeg", [0, 0.08, 0.035]); put("R_UpperLeg", [0, -0.14, -0.035]); }
    if (o.sit) for (const [s, k] of [["L", 1], ["R", -1]]) { put(`${s}_UpperLeg`, [-1.42, 0.06 * k, 0]); put(`${s}_LowerLeg`, [1.35, 0, 0]); } this.sit = !!o.sit; this.inner.position.set(0, o.sit ? 0.92 - this.b.C_Hips.rest.y : 0, o.sit ? -0.1 : 0);
  }
  /** who: 눈을 둘 곳(세계 자리) 또는 null */
  update(dt, who) {
    dt = Math.min(dt, 0.05); this.t += dt; const t = this.t, o = this.o, h = this.b.C_Head; let ty = Math.sin(t * 0.23) * 0.16, tp = Math.sin(t * 0.31 + 1) * 0.04, gx = 0, gy = 0;
    if (who) { this.updateWorldMatrix(true, false); V.copy(who); this.worldToLocal(V); V.y -= h.rest.y + 0.06 + this.inner.position.y; const y = Math.atan2(V.x, V.z), p = -Math.atan2(V.y, Math.hypot(V.x, V.z)), d = V.length() * this.scale.x; if (Math.abs(y) < 1.9 && d < 9) { ty = cl(y, -0.85, 0.85); tp = cl(p, -0.5, 0.45); gx = y; gy = p; } }
    const k = 1 - Math.exp(-dt * 3.6); this.yaw += (ty - this.yaw) * k; this.pitch += (tp - this.pitch) * k; const e = 1 - Math.exp(-dt * 14); this.ex += (cl(who ? gx - this.yaw : Math.sin(t * 0.7) * 0.06, -0.28, 0.28) - this.ex) * e; this.ey += (cl(who ? gy - this.pitch : 0, -0.16, 0.16) - this.ey) * e;
    this.apply(dt, t); this.hair(dt, t);
  }
  apply(dt, t) {
    const o = this.o, s = (o.stoop || 0) * (this.sit ? 0.45 : 1), br = Math.sin(t * 1.5), sw = Math.sin(t * 0.52) * 0.012, tk = this.talking ? Math.sin(t * 4.1) * 0.025 + Math.sin(t * 2.3) * 0.02 : 0, nod = this.nod ? Math.sin(Math.min(1, this.nod) * Math.PI) * 0.22 : 0; if (this.nod) this.nod = Math.max(0, this.nod - dt * 1.5);
    for (const n in this.base) this.rot(n, ...this.base[n]);
    if (this.sit) { this.rot("C_Hips", -0.12); this.b.C_Hips.position.copy(this.b.C_Hips.rest).sub(this.b.C_Hips.parent?.rest || V3.set(0, 0, 0)); } else { this.rot("C_Hips", 0, 0, sw); for (const q of ["L", "R"]) { const b = this.base[`${q}_UpperLeg`]; this.rot(`${q}_UpperLeg`, b[0], b[1], b[2] - sw); } }
    this.rot("C_Spine", s * 0.45 + br * 0.006, 0, -sw); this.rot("C_Chest", s * 0.35 + br * 0.008, this.yaw * 0.1, 0); this.rot("C_UpperChest", s * 0.2 - br * 0.008, this.yaw * 0.08, 0); this.rot("C_Neck", -s * 0.35 + this.pitch * 0.35 + nod * 0.3, this.yaw * 0.34, (o.tilt || 0) * 0.5); this.rot("C_Head", -s * 0.5 + this.pitch * 0.55 + nod + tk, this.yaw * 0.48, (o.tilt || 0) + tk * 0.5);
    for (const q of ["L", "R"]) { const a = this.base[`${q}_UpperArm`], k = q === "L" ? 1 : -1; this.rot(`${q}_UpperArm`, a[0] - s * 0.8, a[1], a[2] + br * 0.008 * k); } for (const b of this.eye) b.quaternion.setFromEuler(E.set(this.ey, this.ex, 0));
    if (this.talking && this.gest) { const g = Math.sin(t * 2.6) * 0.5 + 0.5, a = this.base.R_LowerArm; this.rot("R_LowerArm", a[0], a[1] + 0.25 * g, a[2]); }
    // 표정
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blinkT = 0; this.nextBlink = Math.random() < 0.18 ? 0.25 : 2 + Math.random() * 3.6; } this.blinkT += dt; const bl = this.blinkT < 0.22 ? 1 - Math.abs(this.blinkT / 0.11 - 1) : 0, f = { ...(o.mood || {}), ...(this.mood || {}) }; const shut = (f.joy || 0) * 0.9 + (f.blink || 0); f.blink = Math.max(f.blink || 0, bl * (1 - Math.min(1, shut)));
    if (this.talking) { this.syl -= dt; if (this.syl < 0) { this.syl = 0.07 + Math.random() * 0.1; this.vow = Math.random() < 0.16 ? null : "aiueo"[Math.floor(Math.random() * 5)]; this.amp = 0.35 + Math.random() * 0.5; } } for (const v of "aiueo") { const w = this.talking && this.vow === v ? this.amp : 0, c = this.f[v] || 0; f[v] = (f[v] || 0) + c + (w - c) * Math.min(1, dt * 22); }
    for (const m of this.face) for (const n in m.morphTargetDictionary) { const to = f[n] || 0, i = m.morphTargetDictionary[n], c = this.f[n] || 0; m.morphTargetInfluences[i] = n === "blink" || n.length === 1 ? to : c + (to - c) * (dt ? Math.min(1, dt * 6) : 1); } const m0 = this.face[0]; if (m0) for (const n in m0.morphTargetDictionary) this.f[n] = m0.morphTargetInfluences[m0.morphTargetDictionary[n]];
  }
  /** 머리카락 끝을 진자처럼 흔든다 */
  hair(dt, t) {
    if (!this.joints.length || !dt) return; this.updateWorldMatrix(true, true); const s = this.scale.x, head = this.b.C_Head, c1 = (this.c1 ||= new THREE.Vector3()).set(0, 0.075, 0.0).applyMatrix4(head.matrixWorld), c2 = (this.c2 ||= new THREE.Vector3()).set(0, 0, 0.0).applyMatrix4(this.b.C_Neck.matrixWorld), c3 = (this.c3 ||= new THREE.Vector3()).set(0, 0.02, -0.01).applyMatrix4(this.b.C_UpperChest.matrixWorld), wx = Math.sin(t * 0.9) * 0.05 + Math.sin(t * 2.3) * 0.025, wz = Math.cos(t * 0.7) * 0.035;
    for (const j of this.joints) {
      const b = j.b, P = b.parent; P.getWorldQuaternion(Q); V.setFromMatrixPosition(b.matrixWorld.multiplyMatrices(P.matrixWorld, M.makeTranslation(b.position.x, b.position.y, b.position.z))); const L = j.len * s, rest = V2.copy(j.axis).applyQuaternion(Q); if (!j.cur) { j.cur = V.clone().addScaledVector(rest, L); j.prev.copy(j.cur); }
      if (j.cur.distanceToSquared(V) > 1) { j.cur.copy(V).addScaledVector(rest, L); j.prev.copy(j.cur); }
      V3.copy(j.cur).sub(j.prev).multiplyScalar(0.72).add(j.cur); j.prev.copy(j.cur); const st = j.deep === 1 ? 3.4 : 1.7 * Math.max(0.12, 1.2 - j.deep * 0.2); V3.addScaledVector(rest, st * dt * L * 6).add(M4.set(wx * Math.min(3, j.deep), -0.95 * j.deep - 0.4, wz * Math.min(3, j.deep)).multiplyScalar(dt * L * 3.2)); for (const [c, r] of [[c1, 0.088], [c2, 0.055], [c3, 0.1]]) { const d = V3.distanceTo(c), R = r * s; if (d < R && j.axis.y < -0.3 && j.deep > 1) V3.sub(c).multiplyScalar(R / (d || 1)).add(c); }
      V3.sub(V).normalize(); j.cur.copy(V).addScaledVector(V3, L); V3.applyQuaternion(Q2.copy(Q).invert()); b.quaternion.setFromUnitVectors(j.axis, V3); b.updateMatrix(); b.matrixWorld.multiplyMatrices(P.matrixWorld, b.matrix);
    }
  }
}
const M4 = new THREE.Vector3();
