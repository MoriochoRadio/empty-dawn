/* VRoid가 내보낸 VRM(0.x)을 읽어 뼈와 조각으로 푼다. VRoid 모델은 쉬는 자세의 뼈 회전이 모두 0이라 자리만 알면 된다. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** 쓸 표정 이름 → VRM 0.x 표정 묶음 이름 */
export const FACES = { blink: "blink", a: "a", i: "i", u: "u", e: "e", o: "o", joy: "joy", fun: "fun", angry: "angry", sorrow: "sorrow", wow: "surprised" };
const cache = new Map(), loader = new GLTFLoader();
export const load = url => { if (!cache.has(url)) cache.set(url, read(url)); return cache.get(url).then(copy); };
const copy = d => ({ bones: d.bones.map(b => ({ ...b, p: [...b.p] })), parts: d.parts.map(clonePart) });
export const clonePart = p => ({ ...p, pos: p.pos.slice(), nor: p.nor.slice(), uv: p.uv.slice(), si: p.si.slice(), sw: p.sw.slice(), idx: p.idx.slice(), morph: Object.fromEntries(Object.entries(p.morph).map(([k, v]) => [k, v.slice()])), mat: { ...p.mat } });

async function read(url) {
  const g = await loader.loadAsync(url), j = g.parser.json, vrm = j.extensions.VRM; g.scene.updateMatrixWorld(true);
  const bones = [], id = new Map(), parts = [], v = new THREE.Vector3();
  const bone = o => { if (!id.has(o.name)) { const b = { name: o.name, up: o.parent?.isBone || /^J_/.test(o.parent?.name || "") ? o.parent.name : null, p: o.getWorldPosition(v).toArray() }; id.set(o.name, bones.length); bones.push(b); if (b.up) bone(o.parent); } return id.get(o.name); };
  const groups = vrm.blendShapeMaster.blendShapeGroups, img = new Map();
  const pic = t => { if (!t) return null; if (!img.has(t.source)) { const c = document.createElement("canvas"); c.width = t.image.width; c.height = t.image.height; c.getContext("2d").drawImage(t.image, 0, 0); img.set(t.source, c); } return img.get(t.source); };
  const meshes = []; g.scene.traverse(o => o.isSkinnedMesh && meshes.push(o));
  for (const m of meshes) {
    const as = g.parser.associations.get(m), geo = m.geometry, n = geo.attributes.position.count, map = m.skeleton.bones.map(bone), A = geo.attributes, mat = m.material;
    const raw = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), si: new Uint16Array(n * 4), sw: new Float32Array(n * 4) };
    for (let i = 0; i < n; i++) {
      // 뼈대에 묶인 자리로 옮긴 뒤 앞(+z)을 보게 돌린다
      v.fromBufferAttribute(A.position, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); raw.pos.set([v.x, v.y, v.z], i * 3);
      raw.nor.set([A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)], i * 3); raw.uv.set([A.uv.getX(i), A.uv.getY(i)], i * 2);
      let s = 0; for (let k = 0; k < 4; k++) { const w = A.skinWeight.getComponent(i, k); s += w; raw.si[i * 4 + k] = map[A.skinIndex.getComponent(i, k)]; raw.sw[i * 4 + k] = w; } for (let k = 0; k < 4; k++) raw.sw[i * 4 + k] /= s || 1;
    }
    const morph = {}, T = geo.morphAttributes.position; if (T) for (const [k, want] of Object.entries(FACES)) { const q = groups.find(q => (q.presetName === want || q.name.toLowerCase() === want)); if (!q) continue; const d = new Float32Array(n * 3); let any = 0; for (const b of q.binds) { if (b.mesh !== as.meshes) continue; const t = T[b.index].array; for (let i = 0; i < n * 3; i++) { d[i] += (t[i] * b.weight) / 100; any += Math.abs(d[i]); } } if (any > 1e-5) morph[k] = d; }
    const name = (mat.name || "").replace(/ \(.*/, ""); parts.push(tidy({ name, mesh: m.name, ...raw, idx: new Uint32Array(geo.index.array), morph, mat: { c: pic(mat.map), blend: mat.transparent } }));
  }
  for (const b of bones) { b.p[0] *= -1; b.p[2] *= -1; } for (const p of parts) for (const a of [p.pos, p.nor, ...Object.values(p.morph)]) for (let i = 0; i < a.length; i += 3) { a[i] *= -1; a[i + 2] *= -1; }
  return { bones, parts };
}
/** 안 쓰는 점을 버린다 */
export function tidy(p) {
  const n = p.pos.length / 3, to = new Int32Array(n).fill(-1), keep = []; for (const i of p.idx) if (to[i] < 0) { to[i] = keep.length; keep.push(i); } const pick = (a, s) => { const o = new a.constructor(keep.length * s); keep.forEach((i, k) => { for (let q = 0; q < s; q++) o[k * s + q] = a[i * s + q]; }); return o; };
  return { ...p, pos: pick(p.pos, 3), nor: pick(p.nor, 3), uv: pick(p.uv, 2), si: pick(p.si, 4), sw: pick(p.sw, 4), idx: p.idx.map(i => to[i]), morph: Object.fromEntries(Object.entries(p.morph).map(([k, a]) => [k, pick(a, 3)])) };
}
/** 조각 여럿을 하나로 */
export function fuse(list, name = list[0].name) {
  const ms = [...new Set(list.flatMap(p => Object.keys(p.morph)))], cat = (k, T, s) => { const o = new T(list.reduce((a, p) => a + p[k].length, 0)); let q = 0; for (const p of list) { o.set(p[k], q); q += p[k].length; } void s; return o; };
  let b = 0; const idx = []; for (const p of list) { for (const i of p.idx) idx.push(i + b); b += p.pos.length / 3; }
  const morph = {}; for (const k of ms) { const o = new Float32Array(b * 3); let q = 0; for (const p of list) { if (p.morph[k]) o.set(p.morph[k], q); q += p.pos.length; } morph[k] = o; }
  return { name, pos: cat("pos", Float32Array), nor: cat("nor", Float32Array), uv: cat("uv", Float32Array), si: cat("si", Uint16Array), sw: cat("sw", Float32Array), idx: new Uint32Array(idx), morph, mat: list[0].mat };
}
