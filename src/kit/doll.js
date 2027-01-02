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
/** 팔이 가는 자리들. 손은 손목 뼈 기준이라 몸집이 달라도 맞는다 */
Object.assign(ARM, {
  low: { UpperArm: [0.05, -0.12, -1.18], LowerArm: [0.1, -0.5, 0], Hand: [0, 0, 0] },
  wave: { UpperArm: [0, -0.15, 0.25], LowerArm: [0, -0.5, 1.15], Hand: [0, 0, 0] }, up: { UpperArm: [0, -0.1, 1.15], LowerArm: [0, -0.35, 0.3], Hand: [0, 0, 0] }, back: { UpperArm: [0.5, 0.75, -1.05], LowerArm: [0.6, -1.1, -0.9], Hand: [0, 0, 0] }, kick: { UpperArm: [0, 0.2, -0.8], LowerArm: [0, -0.5, 0], Hand: [0, 0, 0] },
});
/** 손이 닿아야 하는 자리. 머리뼈에서 [바깥, 위, 앞] 으로 잰 손목 자리, 손가락이 뻗는 쪽, 손바닥이 향하는 쪽, 팔꿈치가 처지는 쪽(모두 몸 안쪽이 +x) */
const REACH = {
  cig: [[-0.108, -0.065, 0.135], [0.72, 0.68, -0.08], [0.2, -0.05, -1], [-0.55, -1, 0.1]],
  hi: [[-0.27, 0.0, 0.13], [0.06, 1, 0.1], [0.12, 0.05, 1], [-0.5, -1, -0.15]],
  cup: [[-0.125, -0.3, 0.2], [0.78, 0.12, 0.5], [0.6, 0, -0.8], [-0.5, -1, -0.2]], lip: [[-0.085, -0.055, 0.17], [0.95, 0.2, -0.1], [0.1, -0.12, -1], [-0.6, -1, 0.1]], sip: [[-0.085, -0.012, 0.172], [0.95, 0.2, -0.1], [0.1, -0.6, -0.8], [-0.8, -0.8, 0.1]],
  phone: [[-0.075, -0.275, 0.2], [0.3, 0.72, 0.5], [0.12, 0.5, -0.85], [-0.5, -1, -0.3]], read: [[-0.13, -0.27, 0.19], [0.28, 0.66, 0.62], [0.35, 0.55, -0.75], [-0.6, -1, -0.2]],
};
const a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), a3 = new THREE.Vector3(), a4 = new THREE.Vector3(), a5 = new THREE.Vector3(), M2 = new THREE.Matrix4();
/** 두 방향으로 뼈의 도는 각을 만든다. rest 는 팔이 뻗은 쪽(왼 +x, 오른 -x) */
const frame = (dir, up, k, out) => { a4.crossVectors(dir, up).normalize(); a5.crossVectors(a4, dir).normalize(); M.makeBasis(dir, a5, a4); M2.makeBasis(a1.set(k, 0, 0), a2.set(0, 1, 0), a3.set(0, 0, k)).invert(); return out.setFromRotationMatrix(M.multiply(M2)); };
/** 혼자 있을 때의 몸짓. [걸리는 시간, [때, 왼팔, 오른팔, 고개 숙임], …] null 은 그대로 둔다. ev 는 그때 일어나는 일 */
const IDLE = {
  smoke: { end: 9, prop: "cig", k: [[0, null, "low", 0], [1.1, null, "cig", -0.02], [2.5, null, "cig", 0.02], [3.5, null, "low", -0.14], [9, null, "low", 0]], ev: [[3.1, "smoke"]] },
  coffee: { end: 8.5, prop: "cup", k: [[0, null, "cup", 0.05], [1.0, null, "lip", 0], [1.5, null, "sip", -0.16], [2.5, null, "sip", -0.22], [3.5, null, "cup", 0.02], [8.5, null, "cup", 0.05]], ev: [] },
  letter: { end: 9, prop: "letter", k: [[0, "read", "read", 0.3], [3.5, "read", "read", 0.34], [4.4, "read", "read", 0], [5.6, "read", "read", 0], [6.2, "read", "read", 0.32], [9, "read", "read", 0.3]], ev: [] },
  phone: { end: 10, prop: "phone", k: [[0, null, "phone", 0.3], [5.5, null, "phone", 0.34], [6.4, null, "low", -0.05], [8.3, null, "low", 0], [9.2, null, "phone", 0.26], [10, null, "phone", 0.3]], ev: [] },
  camera: { end: 10, k: [[0, null, null, 0.3], [3.2, null, null, 0.36], [4.2, null, null, -0.2], [6.8, null, null, -0.26], [7.8, null, null, 0.1], [10, null, null, 0.3]], ev: [[3, "flash"]] },
  stretch: { end: 11, k: [[0, null, null, 0], [5, null, null, 0], [6.1, "up", "up", -0.28], [7.7, "up", "up", -0.32], [8.9, null, null, 0], [11, null, null, 0]], ev: [] },
  back: { end: 8, k: [[0, null, null, 0], [3, null, null, 0], [3.8, null, "back", -0.12], [4.1, null, "low", -0.12], [4.4, null, "back", -0.12], [4.7, null, "low", -0.12], [5.0, null, "back", -0.12], [6, null, null, 0], [8, null, null, 0]], ev: [] },
  hop: { end: 6, k: [[0, null, null, 0], [3, null, null, 0], [3.2, "kick", "kick", 0], [4.6, "kick", "kick", 0], [5, null, null, 0], [6, null, null, 0]], ev: [], hop: [3.1, 4.7] },
};
const WAVE_L = { end: 2.2, k: [[0, null, null, 0], [0.5, "hi", null, 0], [1.75, "hi", null, 0], [2.2, null, null, 0]], ev: [], wave: 1 };
const WAVE = { end: 2.2, k: [[0, null, null, 0], [0.5, null, "hi", 0], [1.75, null, "hi", 0], [2.2, null, null, 0]], ev: [], wave: 1 };
/** 손에 드는 소품. 손목 뼈 자리에서 손가락은 -x(오른손), 손바닥은 -y */
import { propFor } from "./props.js";
const Q3 = new THREE.Quaternion(), Q4 = new THREE.Quaternion();
const PROP = { cig: () => propFor("cig"), cup: () => propFor("cup"), letter: () => propFor("letter"), phone: () => propFor("phone") };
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
    if (dt) this.gesture(dt, t);
    if (this.gait) this.stride(this.gait);
    // 표정
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blinkT = 0; this.nextBlink = Math.random() < 0.18 ? 0.25 : 2 + Math.random() * 3.6; } this.blinkT += dt; const bl = this.blinkT < 0.22 ? 1 - Math.abs(this.blinkT / 0.11 - 1) : 0, f = { ...(o.mood || {}), ...(this.mood || {}) }; const shut = (f.joy || 0) * 0.9 + (f.blink || 0); f.blink = Math.max(f.blink || 0, bl * (1 - Math.min(1, shut)));
    if (this.talking) { this.syl -= dt; if (this.syl < 0) { this.syl = 0.07 + Math.random() * 0.1; this.vow = Math.random() < 0.16 ? null : "aiueo"[Math.floor(Math.random() * 5)]; this.amp = 0.35 + Math.random() * 0.5; } } for (const v of "aiueo") { const w = this.talking && this.vow === v ? this.amp : 0, c = this.f[v] || 0; f[v] = (f[v] || 0) + c + (w - c) * Math.min(1, dt * 22); }
    for (const m of this.face) for (const n in m.morphTargetDictionary) { const to = f[n] || 0, i = m.morphTargetDictionary[n], c = this.f[n] || 0; m.morphTargetInfluences[i] = n === "blink" || n.length === 1 ? to : c + (to - c) * (dt ? Math.min(1, dt * 6) : 1); } const m0 = this.face[0]; if (m0) for (const n in m0.morphTargetDictionary) this.f[n] = m0.morphTargetInfluences[m0.morphTargetDictionary[n]];
  }
  /** 물건을 오른손에 쥐여 준다 */
  give(n) { const h = this.b.R_Hand; if (!PROP[n] || !h) return; const g = PROP[n](); g.scale.setScalar(1 / this.scale.x); h.add(g); this.prop = g; }
  /** 손목이 REACH 의 자리에 오도록 위팔, 아래팔, 손의 각을 푼다. 한 번 풀면 적어 둔다 */
  solve(n, s) {
    const key = n + s; this.ik ||= {}; if (this.ik[key]) return this.ik[key]; const k = s === "L" ? 1 : -1, b = this.b, [p, f, m, pole] = REACH[n], mir = v => new THREE.Vector3(v[0] * -k, v[1], v[2]), sh = new THREE.Quaternion().setFromEuler(E.set(...this.base[`${s}_Shoulder`])), U = b[`${s}_UpperArm`].rest.clone().sub(b[`${s}_Shoulder`].rest).applyQuaternion(sh).add(b[`${s}_Shoulder`].rest), la = b[`${s}_LowerArm`].rest.distanceTo(b[`${s}_UpperArm`].rest), lb = b[`${s}_Hand`].rest.distanceTo(b[`${s}_LowerArm`].rest);
    const W = new THREE.Vector3(p[0] * k * -1, p[1], p[2]).add(b.C_Head.rest), D = W.clone().sub(U), d = Math.min(D.length(), la + lb - 0.002); D.normalize(); W.copy(U).addScaledVector(D, d); const a = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - a * a)), P = new THREE.Vector3(pole[0] * -k, pole[1], pole[2]); P.addScaledVector(D, -P.dot(D)).normalize(); const X = U.clone().addScaledVector(D, a).addScaledVector(P, h), d1 = X.clone().sub(U).normalize(), d2 = W.clone().sub(X).normalize(), N = d1.clone().cross(d2).multiplyScalar(-k).normalize();
    const qu = frame(d1, N, k, new THREE.Quaternion()), ql = frame(d2, N, k, new THREE.Quaternion()), F = mir(f).normalize(), qh = frame(F, mir(m).negate(), k, new THREE.Quaternion()); const H = ql.clone().invert().multiply(qh), un = sh.invert().multiply(qu);
    return (this.ik[key] = { UpperArm: un, LowerArm: qu.clone().invert().multiply(ql), Hand: H });
  }
  /** 혼자 하는 몸짓. 말을 하거나 앉아 있으면 쉰다 */
  gesture(dt, t) {
    let A = this.greet ? (this.prop ? WAVE_L : WAVE) : IDLE[this.o.idle]; if (!A || this.sit) return; if (A.prop && !this.prop) this.give(A.prop); this.it = (this.it ?? Math.random() * A.end) + dt; if (this.talking && !this.greet) this.hush = 1.2; else this.hush = Math.max(0, (this.hush || 0) - dt); if (this.it > A.end) { this.it %= A.end; this.iv = 0; if (this.greet) { this.greet = 0; A = IDLE[this.o.idle]; if (!A) return; } }
    let i = 0; while (i < A.k.length - 2 && this.it > A.k[i + 1][0]) i++; const a = A.k[i], b = A.k[i + 1], q0 = cl((this.it - a[0]) / (b[0] - a[0]), 0, 1), q = q0 * q0 * (3 - 2 * q0), W = (this.iw = (this.iw ?? 0) + (((this.hush || this.gait) && !this.greet ? 0 : 1) - (this.iw ?? 0)) * Math.min(1, dt * 4));
    for (const [s, c, k] of [["L", 1, 1], ["R", 2, -1]]) { if (!a[c] && !b[c]) continue; for (const j of ["UpperArm", "LowerArm", "Hand"]) { const r = this.base[`${s}_${j}`], e = (n, to) => (REACH[n] ? to.copy(this.solve(n, s)[j]) : to.setFromEuler(n ? E.set(ARM[n][j][0], ARM[n][j][1] * k, ARM[n][j][2] * k) : E.set(...r))), o = this.b[`${s}_${j}`]; e(a[c], Q); e(b[c], Q2); Q.slerp(Q2, q); if (A.wave && j !== "UpperArm") { Q2.setFromEuler(E.set(0, Math.sin(this.it * 10 - (j === "Hand" ? 0.7 : 0)) * (j === "Hand" ? 0.1 : 0.24) * k * Math.min(1, q + (i === 1 ? 1 : 0)), 0)); Q.multiply(Q2); } o.quaternion.slerp(Q, W); } if (A.prop && c === 2) for (const f of ["Index", "Middle", "Ring", "Little"]) for (const z of [1, 2, 3]) this.rot(`${s}_${f}${z}`, 0, 0, -k * (A.prop === "cig" ? (f === "Index" || f === "Middle" ? 0.25 : 0.9) : A.prop === "letter" ? 0.5 : 0.8)); }
    const n = (a[3] + (b[3] - a[3]) * q) * W; this.b.C_Head.rotateX(n * 0.7); this.b.C_Neck.rotateX(n * 0.3); if (A.hop) { const [u, v] = A.hop; this.inner.position.y = this.it > u && this.it < v ? Math.abs(Math.sin((this.it - u) * 5.9)) * 0.12 * W : 0; }
    while (A.ev && (this.iv || 0) < A.ev.length && this.it >= A.ev[this.iv || 0][0]) { const e = A.ev[this.iv || 0]; this.iv = (this.iv || 0) + 1; if (this.it - e[0] < 0.3 && W > 0.6) this.onact?.(e[1], this); } if (A.prop === "cig" && this.prop) { const d = this.it > 1.2 && this.it < 2.6; this.prop.userData.set?.(0.75, d ? 0.9 : 0.2, 0.3); if ((this.em = (this.em || 0) - dt) < 0) { this.em = 0.12; this.onact?.("ember", this); } }
  }
  /** 걷고 뛰는 몸. g: {ph 걸음 각, k 세기 0~1, run 0~1, back, low 앉기, air} */
  stride(g) {
    const keep = g.real ? this.iw || 0 : 0, A = g.real ? 0.4 * Math.max(0.3, g.k) * Math.min(1, g.k * 3) : (0.42 + 0.26 * g.run) * g.k, dir = g.back ? -1 : 1; let hip = 0; for (const [s, o] of [["L", 0], ["R", Math.PI]]) {
      const a = (g.ph + o) * dir, th = Math.cos(a) * A, sw = Math.max(0, -Math.sin(a) * dir) ** 1.2, kn = (0.1 + (0.85 + 0.75 * g.run) * sw) * g.k + 0.05, b = this.base[`${s}_UpperLeg`] || [0, 0, 0], L = g.low, u = g.air;
      this.rot(`${s}_UpperLeg`, -th * (1 - L * 0.5) - 0.12 * g.k - g.run * 0.16 * g.k - L * 1.75 - u * 0.35, b[1], b[2]); this.rot(`${s}_LowerLeg`, kn * (1 - L * 0.4) + L * 2.2 + u * 0.8, 0, 0); this.rot(`${s}_Foot`, (th * 0.55 - kn * 0.35) * (1 - L) - L * 0.5 + u * 0.4, 0, 0);
      const q = this.base[`${s}_UpperArm`], e = this.base[`${s}_LowerArm`], k = s === "L" ? 1 : -1; if (q && !g.still) { const ua = this.b[`${s}_UpperArm`].quaternion, l1 = this.b[`${s}_LowerArm`].quaternion; if (keep > 0.02) { Q3.copy(ua); Q4.copy(l1); } this.rot(`${s}_UpperArm`, q[0], q[1] + Math.cos(a) * 0.5 * A * k * 1.5, q[2]); this.rot(`${s}_LowerArm`, e[0], e[1] - (g.run * 1.1 * g.k + (g.real ? 0.22 * g.k * (1 + Math.cos(a) * 0.5) : 0)) * k, e[2]); if (keep > 0.02) { ua.slerp(Q3, keep); l1.slerp(Q4, keep); } } hip = Math.max(hip, Math.abs(Math.sin(a)));
    }
    this.inner.position.y = -0.03 * g.k * (1 - hip) - g.low * 0.52;
    if (g.real) { const c = Math.cos(g.ph), sn = Math.sin(g.ph); this.inner.position.y = -0.85 * (1 - Math.cos(A * Math.abs(c))) + 0.004; this.b.C_Hips.rotateY(-c * 0.11 * g.k); this.b.C_Hips.rotateZ(sn * 0.03 * g.k); this.b.C_Spine.rotateY(c * 0.1 * g.k); this.b.C_Chest.rotateY(c * 0.1 * g.k); this.b.C_Spine.rotateX(0.03 * g.k); this.b.C_Neck.rotateY(-c * 0.08 * g.k); } if (g.run) { const q = this.b.C_Spine; q.rotateX(0.14 * g.run * g.k); }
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
