// 이야기 인물을 짓고 보는 작업대. 배포에는 들어가지 않는다.
import * as THREE from "three";
import { Stage, U } from "../../src/kit/stage.js";
import { K, solidMat, kitModel } from "../../src/kit/core.js";
import { Lamps } from "../../src/kit/light.js";
import { setSky } from "../../src/sky.js";
import { Builder } from "../../src/util.js";
import * as doll from "./doll.js";
const q = new URLSearchParams(location.search), st = new Stage(document.querySelector("#c")), W = +q.get("w") || 1400, H = +q.get("h") || 760; st.size(W, H, 1);
await st.load(); await document.fonts.ready; const lamps = new Lamps(5); lamps.set([[0, -50, 0, 0, 0, 0, 1, 0]], 0, 0); lamps.use(); setSky(+(q.get("hour") || 10), 0); K.uLampK.value = 0;
const s = new THREE.Scene(), d = new THREE.DirectionalLight("#fff2de", 3.2); d.position.set(3, 6, 5); d.castShadow = true; const c = d.shadow.camera; c.left = c.bottom = -7; c.right = c.top = 7; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0005; d.shadow.normalBias = 0.02; s.add(d, new THREE.HemisphereLight("#cfe0f0", "#8a8276", 0.6)); s.background = new THREE.Color("#7f8c94"); st.env.update(s, 10);
const f = new Builder(); f.quad([-30, 0, 30], [30, 0, 30], [30, 0, -30], [-30, 0, -30], [0, 1, 0], [0.3, 0.3, 0.29]); const fm = new THREE.Mesh(f.geometry(), solidMat); fm.receiveShadow = true; s.add(fm);
const cam = new THREE.PerspectiveCamera(+q.get("fov") || 26, W / H, 0.05, 100); cam.layers.enable(1);
/** 조각을 그대로(쉬는 자세로) 세워 본다 */
const stand = D => { const g = new THREE.Group(); for (const p of D.parts) { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(p.pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(p.nor, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(p.uv, 2)); geo.setIndex(new THREE.BufferAttribute(p.idx, 1)); const t = p.mat.c && new THREE.CanvasTexture(p.mat.c); if (t) { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } const m = kitModel(new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0, transparent: !!p.mat.blend, depthWrite: !p.mat.blend, alphaTest: p.mat.blend ? 0 : 0.5 })); const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); } return g; };
window.bench = { THREE, doll, s, cam, st, U, K, stand, items: [], clear() { for (const o of this.items) s.remove(o); this.items = []; }, show(list, gap = 1.3) { this.clear(); list.forEach((o, i) => { o.position.x = (i - (list.length - 1) / 2) * gap; s.add(o); this.items.push(o); }); }, draw(x, y, z, tx, ty, tz, fov) { if (fov) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld(); st.post.f.uExp.value = 1; st.render(s, cam, 1, { mirror: false }); } };
window.ready = true;
import { CAST, prepare } from "./cast.js";
import { pack, file } from "./pack.js";
import { Doll, dollData } from "../../src/kit/doll.js";
import { WHO, TOWN } from "../../src/kit/who.js";
await prepare(); const made = new Map();
bench.build = async id => { if (!made.has(id)) { const D = await CAST[id](), P = pack(D); made.set(id, { P, d: dollData(P.meta, P.bin.buffer, 0, new THREE.CanvasTexture(P.atlas)) }); } return made.get(id); };
bench.doll1 = async (id, o) => { const { d } = await bench.build(id), q = new Doll(d, { ...(WHO[id] || TOWN[id]), ...o }); return q; };
bench.save = async id => { const { P } = await bench.build(id), f = await file(P), b64 = u => new Promise(r => { const q = new FileReader(); q.onload = () => r(q.result.split(",")[1]); q.readAsDataURL(new Blob([u])); }); return { gz: await b64(f.gz), im: await b64(f.im), tris: P.tris, size: [P.atlas.width, P.atlas.height] }; };
window.ready2 = true;
