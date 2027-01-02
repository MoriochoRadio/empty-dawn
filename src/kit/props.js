/* 인물이 손에 드는 소품. 오른손 손목이 0, 손가락은 -x, 손바닥은 -y, 엄지는 +z 쪽이다. */
import * as THREE from "three";
import { kitModel } from "./core.js";
import { thing } from "./things.js";
import { cigarette } from "./holds.js";
const M = o => kitModel(new THREE.MeshStandardMaterial({ roughness: 0.6, ...o })), V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (g, w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
/** 일인칭 손의 좌표(손끝 -z, 엄지 -x)를 인물의 오른손에 맞춘다 */
const wristed = o => { const g = new THREE.Group(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(0, 1, 0), V(1, 0, 0))); g.scale.setScalar(0.92); g.add(o); return g; };
export function propFor(k) {
  if (k === "cig") { const c = cigarette(), g = wristed(c), w = new THREE.Group(); w.add(g); w.userData = c.userData; c.position.set(0.012, 0.018, 0.045); return w; }
  const w = new THREE.Group(), g = new THREE.Group(); w.add(g);
  if (k === "cup") { const t = thing("coffee"); t.position.y = -0.052; g.add(t); g.position.set(-0.085, -0.045, 0.005); g.rotation.x = Math.PI / 2; }
  if (k === "letter") { const t = thing("letter"), b = new THREE.Box3().setFromObject(t), c = b.getCenter(V(0, 0, 0)); t.position.sub(c); g.add(t); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(-1, 0, 0), V(0, -1, 0))); g.position.set(-0.12, -0.022, -0.07); }
  if (k === "phone") { box(g, 0.15, 0.0085, 0.073, M({ color: "#17191b", roughness: 0.25 })); box(g, 0.138, 0.001, 0.066, M({ color: "#000", emissive: "#a9c6d6", emissiveIntensity: 0.55 }), 0, -0.0048, 0); g.position.set(-0.1, -0.028, 0.012); }
  return w;
}
