// node tools/simplify.mjs public/kit/mod   모형의 삼각형 수를 줄인다
import fs from "node:fs"; import path from "node:path";
import { MeshoptSimplifier as S } from "three/addons/libs/meshopt_simplifier.module.js";
await S.ready;
const dir = process.argv[2], T = { exterior_aircon_unit: 900, korean_public_payphone_01: 7000, covered_car: 2600, cardboard_box_01: 260, plastic_crate_01: 1400, plastic_crate_02: 1400, concrete_road_barrier: 900, desk_lamp_arm_01: 2200, dining_chair_02: 1700, drawer_cabinet: 2600, boombox: 3600, electric_stove: 3600, power_box_01: 700, planter_box_01: 1500, korean_fire_extinguisher_01: 2600, utility_box_01: 700, utility_box_02: 900, trashbag: 1100, wooden_bookshelf_worn: 2600, medical_box: 1600, ammo_box: 1600, signal_flashlight: 1800, metal_office_desk: 2200, potted_plant_04: 2600, potted_plant_02: 9000, potted_plant_01: 14000, throw_pillows_01: 1500, sofa_02: 1800, plastic_monobloc_chair_01: 1400, SchoolChair_01: 1500, SchoolDesk_01: 1300, baseball_bat: 500 };
const CT = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
let before = 0, after = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".glb"))) {
  const name = f.slice(0, -4), b = fs.readFileSync(path.join(dir, f)); before += b.length;
  const jl = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl);
  const read = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = NC[a.type], C = CT[a.componentType], out = new C(a.count * n), st = v.byteStride || n * C.BYTES_PER_ELEMENT, o = (v.byteOffset || 0) + (a.byteOffset || 0); const dv = new DataView(bin.buffer, bin.byteOffset); const get = { 5121: "getUint8", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32" }[a.componentType]; for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[get](o + k * st + c * C.BYTES_PER_ELEMENT, true); return { out, n, a }; };
  const total = g.meshes.flatMap(m => m.primitives).reduce((s, p) => s + g.accessors[p.indices].count / 3, 0), ratio = Math.min(1, (T[name] || total) / total);
  const chunks = [], views = [], acc = []; let off = 0;
  const push = (arr, extra = {}) => { const u = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const pad = (4 - (u.length % 4)) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: u.length, ...extra }); chunks.push(u, Buffer.alloc(pad)); off += u.length + pad; return views.length - 1; };
  let tri = 0;
  for (const m of g.meshes) for (const p of m.primitives) {
    const P = read(p.attributes.POSITION), N = p.attributes.NORMAL != null && read(p.attributes.NORMAL), UV = p.attributes.TEXCOORD_0 != null && read(p.attributes.TEXCOORD_0);
    let ix = Uint32Array.from(read(p.indices).out); const want = Math.min(ix.length, Math.max(36, Math.floor((ix.length / 3) * ratio)) * 3);
    if (ratio < 1) {
      const at = new Float32Array(P.a.count * 5); for (let k = 0; k < P.a.count; k++) { if (N) for (let c = 0; c < 3; c++) at[k * 5 + c] = N.out[k * 3 + c]; if (UV) for (let c = 0; c < 2; c++) at[k * 5 + 3 + c] = UV.out[k * 2 + c]; }
      ix = S.simplifyWithAttributes(ix, P.out, 3, at, 5, [0.3, 0.3, 0.3, 0.6, 0.6], null, want, 0.06)[0];
      if (ix.length > want * 1.6) ix = S.simplifySloppy(ix, P.out, 3, null, want, 0.05)[0];
    }
    tri += ix.length / 3;
    const [remap, cnt] = S.compactMesh(ix); // ix 는 새 번호로 바뀐다
    const mv = (A, n) => { const o = new Float32Array(cnt * n); for (let k = 0; k < remap.length; k++) if (remap[k] !== 0xffffffff) for (let c = 0; c < n; c++) o[remap[k] * n + c] = A.out[k * n + c]; return o; };
    const pos = mv(P, 3), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < pos.length; k++) { lo[k % 3] = Math.min(lo[k % 3], pos[k]); hi[k % 3] = Math.max(hi[k % 3], pos[k]); }
    acc.push({ bufferView: push(pos), componentType: 5126, count: cnt, type: "VEC3", min: lo, max: hi }); const at = { POSITION: acc.length - 1 };
    if (N) { acc.push({ bufferView: push(mv(N, 3)), componentType: 5126, count: cnt, type: "VEC3" }); at.NORMAL = acc.length - 1; }
    if (UV) { acc.push({ bufferView: push(mv(UV, 2)), componentType: 5126, count: cnt, type: "VEC2" }); at.TEXCOORD_0 = acc.length - 1; }
    acc.push({ bufferView: push(cnt < 65535 ? Uint16Array.from(ix) : ix), componentType: cnt < 65535 ? 5123 : 5125, count: ix.length, type: "SCALAR" }); p.indices = acc.length - 1; p.attributes = at;
  }
  for (const im of g.images || []) { const v = g.bufferViews[im.bufferView]; im.bufferView = push(new Uint8Array(bin.subarray(v.byteOffset, v.byteOffset + v.byteLength))); }
  delete g.animations; g.accessors = acc; g.bufferViews = views; const B = Buffer.concat(chunks); g.buffers = [{ byteLength: B.length }];
  let j = Buffer.from(JSON.stringify(g)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
  const h = Buffer.alloc(20); h.write("glTF"); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + B.length, 8); h.writeUInt32LE(j.length, 12); h.write("JSON", 16); const h2 = Buffer.alloc(8); h2.writeUInt32LE(B.length, 0); h2.write("BIN\0", 4);
  const out = Buffer.concat([h, j, h2, B]); fs.writeFileSync(path.join(dir, f), out); after += out.length; console.log(name, total, "→", tri, Math.round(out.length / 1024) + "KB");
}
console.log(Math.round(before / 1e6), "→", (after / 1e6).toFixed(1), "MB");
