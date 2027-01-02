import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { asset, kitModel } from "./core.js";

export const NAMES = "SchoolChair_01 SchoolDesk_01 Shelf_01 Television_01 WetFloorSign_01 ammo_box baseball_bat boombox cardboard_box_01 concrete_road_barrier covered_car desk_lamp_arm_01 dining_chair_02 dining_table drawer_cabinet electric_stove exterior_aircon_unit korean_fire_extinguisher_01 korean_public_payphone_01 medical_box metal_office_desk planter_box_01 plastic_crate_01 plastic_crate_02 plastic_monobloc_chair_01 potted_plant_01 potted_plant_02 potted_plant_04 power_box_01 rollershutter_door signal_flashlight sofa_02 television_02 throw_pillows_01 trashbag utility_box_01 utility_box_02 wooden_bookshelf_worn".split(" ");
const P = new Map();
export const missing = [];

/** 내려받은 모형 하나를 재질별 덩어리로 합친다. 바닥 가운데가 원점, 크기는 미터. */
export async function loadModels(names = NAMES, progress = () => {}) {
  const ld = new GLTFLoader(); let n = 0;
  await Promise.all(names.map(async name => {
    if (P.has(name)) return;
    try {
      const { scene } = await ld.loadAsync(asset(`mod/${name}.glb`)); scene.updateMatrixWorld(true); const by = new Map(), box = new THREE.Box3().setFromObject(scene), c = box.getCenter(new THREE.Vector3());
      scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-c.x, -box.min.y, -c.z); if (g.index?.array instanceof Uint16Array) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1)); for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); by.set(o.material, [...(by.get(o.material) || []), g]); });
      const parts = [...by].map(([m, gs]) => { if (m.isMeshPhysicalMaterial) m = new THREE.MeshStandardMaterial({ name: m.name, color: m.color, map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, roughness: m.roughness, metalness: m.metalness, transparent: m.transparent, opacity: m.opacity, side: m.side }); if (m.transparent && m.opacity === 1 && !/glass/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.5; } m.envMapIntensity = 1; if (m.alphaTest) m.side = THREE.DoubleSide; if (m.map) m.map.anisotropy = 4; return { g: gs.length > 1 ? mergeGeometries(gs) : gs[0], m: kitModel(m) }; });
      P.set(name, { parts, size: box.getSize(new THREE.Vector3()) });
    } catch (e) { missing.push(name); console.warn("모형을 못 읽음", name, e.message); }
    progress(++n / names.length);
  }));
}
export const model = n => P.get(n);
export const size = n => P.get(n)?.size || new THREE.Vector3(1, 1, 1);

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
/** 같은 모형 여러 개를 한 번에 그리도록 모은다. */
export class Placer {
  constructor() { this.l = new Map(); }
  put(name, x, y, z, rot = 0, s = 1, tint = null, tilt = 0, sq = null) { let a = this.l.get(name); if (!a) this.l.set(name, (a = [])); a.push([x, y, z, rot, s, tint, tilt, sq]); return this; }
  build(group, shadow = true) {
    const out = [];
    for (const [n, a] of this.l) {
      const p = P.get(n); if (!p) continue;
      for (const { g, m } of p.parts) {
        const im = new THREE.InstancedMesh(g, m, a.length); im.userData.shared = true;
        a.forEach(([x, y, z, r, s, t, tl, sq], i) => { M.compose(A.set(x, y, z), Q.setFromEuler(E.set(tl, r, 0, "YXZ")), sq ? S.set(...sq) : S.setScalar(s)); im.setMatrixAt(i, M); im.setColorAt(i, C.set(t || "#ffffff")); });
        im.castShadow = shadow && !m.transparent; im.receiveShadow = true; im.computeBoundingSphere(); im.userData.from = n; group.add(im); out.push(im);
      }
    }
    return out;
  }
}
