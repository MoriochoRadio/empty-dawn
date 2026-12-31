// 모형을 따로 보는 개발용 화면. 배포에는 들어가지 않는다.
import * as THREE from "three";
import { Stage, U } from "./kit/stage.js";
import { K, solidMat } from "./kit/core.js";
import { Lamps } from "./kit/light.js";
import { setSky } from "./sky.js";
import * as people from "./kit/people.js";
import { personMesh } from "./phenomena.js";
import { parkCars } from "./kit/car.js";
import { Builder } from "./util.js";
const q = new URLSearchParams(location.search), st = new Stage(document.querySelector("#c")), W = +q.get("w") || 1400, H = +q.get("h") || 760; st.size(W, H, 1);
await st.load(); await document.fonts.ready; const lamps = new Lamps(5); lamps.set([[0, -50, 0, 0, 0, 0, 1, 0]], 0, 0); lamps.use(); setSky(+(q.get("hour") || 10), 0); K.uLampK.value = 0;
const s = new THREE.Scene(), d = new THREE.DirectionalLight("#fff2de", 3.2); d.position.set(3, 6, 5); d.castShadow = true; const c = d.shadow.camera; c.left = c.bottom = -7; c.right = c.top = 7; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0005; d.shadow.normalBias = 0.02; s.add(d, new THREE.HemisphereLight("#cfe0f0", "#8a8276", 0.6)); s.background = new THREE.Color("#7f8c94"); st.env.update(s, 10);
const f = new Builder(); f.quad([-30, 0, 30], [30, 0, 30], [30, 0, -30], [-30, 0, -30], [0, 1, 0], [0.3, 0.3, 0.29]); const fm = new THREE.Mesh(f.geometry(), solidMat); fm.receiveShadow = true; s.add(fm);
const cam = new THREE.PerspectiveCamera(+q.get("fov") || 26, W / H, 0.05, 100); cam.layers.enable(1);
window.dev = { THREE, people, parkCars, personMesh, s, cam, st, U, K, solidMat, show(list, gap = 0.95) { list.forEach(([o, r = 0], i) => { const m = o.isObject3D ? o : new THREE.Mesh(o, solidMat); m.position.x = (i - (list.length - 1) / 2) * gap; m.rotation.y = r; m.traverse(q => { q.castShadow = q.receiveShadow = true; }); s.add(m); }); }, draw(x, y, z, tx, ty, tz) { cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld(); st.post.f.uExp.value = 1; st.render(s, cam, 1, { mirror: false }); } };
