/* 손에 드는 작은 소품: 담배, 라이터, 젓가락과 면발, 소주잔. 자리는 모두 손 기준(손목 0, 손끝 -z, 손바닥 -y, 오른손 엄지 -x). */
import * as THREE from "three";
import { kitModel } from "./core.js";
import { thing } from "./things.js";
const V3 = THREE.Vector3, M = o => kitModel(new THREE.MeshStandardMaterial({ roughness: 0.6, ...o })), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0);
const memo = {}, once = (k, f) => (memo[k] ||= f());
const mesh = (g, geo, m) => { const o = new THREE.Mesh(geo, m); o.receiveShadow = true; o.frustumCulled = false; g.add(o); return o; };
/** 스스로 빛나는 것. k 는 밝기 */
const glow = (c, vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color(c) } }, vertexShader: vs || "varying vec2 v;varying vec3 vN;void main(){v=uv;vN=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: fs, transparent: true, depthWrite: false, ...o });

/** 담배. 불 붙은 끝은 손등 쪽, 필터는 손바닥 쪽 */
export function cigarette() {
  const g = new THREE.Group(), R = 0.0039, body = new THREE.Group(); g.add(body); body.position.set(-0.0245, -0.0235, -0.148); body.quaternion.setFromUnitVectors(UP, new V3(0.1, 0.9, -0.42).normalize());
  const pa = once("paper", () => M({ color: "#f1eee6", roughness: 0.92 })), fi = once("filter", () => M({ color: "#c98d4d", roughness: 0.85 })), as = once("ash", () => M({ color: "#8c8a86", roughness: 1 })), bd = once("band", () => M({ color: "#b99a55", roughness: 0.4, metalness: 0.5 }));
  const f = mesh(body, once("gF", () => new THREE.CylinderGeometry(R, R, 0.026, 18)), fi); f.position.y = -0.021; const b = mesh(body, once("gB", () => new THREE.CylinderGeometry(R * 1.02, R * 1.02, 0.0016, 18)), bd); b.position.y = -0.0075;
  const p = mesh(body, once("gP", () => new THREE.CylinderGeometry(R, R, 1, 18).translate(0, 0.5, 0)), pa); p.position.y = -0.008;
  const ash = mesh(body, once("gA", () => { const q = new THREE.CylinderGeometry(R * 0.8, R * 0.97, 1, 14, 6).translate(0, 0.5, 0), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = 1 + Math.sin(i * 7.7 + y * 31) * 0.1; P.setX(i, P.getX(i) * k + y * y * 0.0011); P.setZ(i, P.getZ(i) * k); } q.computeVertexNormals(); return q; }), as);
  const em = glow("#ff5a1c", null, "varying vec2 v;varying vec3 vN;uniform float uT,uK;uniform vec3 uC;float h(vec2 p){return fract(sin(dot(p,vec2(41.,289.)))*43758.);}void main(){float n=h(floor(v*vec2(22.,7.)))*.6+.5;gl_FragColor=vec4(mix(uC*.5,vec3(1.,.62,.2),uK*n)*(.35+uK*uK*5.)*n,clamp(.35+uK,0.,1.));}"), e = mesh(body, once("gE", () => new THREE.CylinderGeometry(R * 1.03, R * 1.05, 0.0055, 20, 1)), em); e.renderOrder = 3;
  const tip = new THREE.Object3D(); body.add(tip);
  g.userData = { tip, set(left, k, a) { const L = 0.055 * left + 0.003, A = 0.002 + Math.min(1, a) * 0.011; p.scale.y = L; e.position.y = L - 0.008; ash.position.y = L - 0.0075; ash.scale.y = A; tip.position.y = L - 0.006 + A; em.uniforms.uK.value = k; }, lit: 1 }; g.userData.set(1, 0, 0); return g;
}
/** 라이터. 불꽃은 늘 위로 선다 */
export function lighter() {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b); b.position.set(-0.006, -0.05, -0.088); b.rotation.z = -Math.PI / 2;
  const sh = once("gL", () => { const s = new THREE.Shape(), w = 0.0115, d = 0.006; s.absellipse(-w + d, 0, d, d, Math.PI / 2, Math.PI * 1.5); s.absellipse(w - d, 0, d, d, -Math.PI / 2, Math.PI / 2); return new THREE.ExtrudeGeometry(s, { depth: 0.058, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.001, curveSegments: 12 }).rotateX(-Math.PI / 2).translate(0, -0.03, 0); }), c = once("mL", () => kitModel(new THREE.MeshStandardMaterial({ color: "#d8482a", roughness: 0.12 }))), s = once("mS", () => M({ color: "#cfd2d1", metalness: 0.95, roughness: 0.25 })), k = once("mK", () => M({ color: "#15171a", roughness: 0.5 }));
  mesh(b, sh, c); const cap = mesh(b, once("gC", () => new THREE.CylinderGeometry(0.0068, 0.0072, 0.013, 20, 1, true)), s); cap.position.set(0.003, 0.0355, 0); const wh = mesh(b, once("gW", () => new THREE.CylinderGeometry(0.0042, 0.0042, 0.007, 24).rotateX(Math.PI / 2)), s); wh.position.set(-0.0065, 0.0365, 0); const bt = mesh(b, once("gT", () => new THREE.BoxGeometry(0.008, 0.003, 0.009)), k); bt.position.set(-0.0085, 0.031, 0);
  const fl = new THREE.Object3D(); fl.position.set(0.003, 0.042, 0); b.add(fl);
  const m = glow("#fff", "varying vec2 v;void main(){v=uv;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;c.xyz+=vec3(1.,0.,0.)*position.x+up*position.y;gl_Position=projectionMatrix*c;}", `varying vec2 v;uniform float uT,uK;float n(float x){return sin(x)+sin(x*2.3+1.)*.5;}void main(){float y=clamp(v.y,.001,.995),x=(v.x-.5)*2.;x+=n(uT*11.+y*5.)*.09*y*y+.16*sin(uT*2.2)*y*y;float w=.34*sqrt(max(0.,y))*pow(1.-y,.55)*1.7;float d=1.-smoothstep(w*.45,w+.02,abs(x));float core=smoothstep(.05,.55,y)*(1.-smoothstep(.6,1.,y));vec3 c=mix(vec3(.12,.25,1.)*.9,vec3(1.,.55,.13)*3.2,smoothstep(.05,.3,y));c=mix(c,vec3(1.,.86,.5)*5.,core*(1.-smoothstep(0.,w*.8,abs(x))));float a=d*smoothstep(0.,.06,y)*uK;if(a<.01)discard;gl_FragColor=vec4(c*a,a*.75);}`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const f = mesh(fl, once("gFl", () => new THREE.PlaneGeometry(0.022, 0.034).translate(0, 0.016, 0)), m); f.renderOrder = 9; f.visible = false; let kk = 0;
  g.userData = { flame: fl, set(on, T) { kk += (on - kk) * 0.35; f.visible = kk > 0.02; m.uniforms.uK.value = kk * (0.94 + 0.06 * Math.sin(T * 37)); m.uniforms.uT.value = T; wh.rotation.z = on ? 2.4 : 0; } }; return g;
}
const STK = [[-0.008, -0.03, -0.055], [0.0, -0.062, -0.235]];
/** 나무젓가락 한 벌. 끝은 손끝 앞으로 뻗는다 */
export function sticks() {
  const g = new THREE.Group(), m = once("wood", () => M({ color: "#d9b582", roughness: 0.72 })); g.userData.tip = new V3(...STK[1]);
  for (const q of [-1, 1]) { const a = new V3(-0.016 + q * 0.008, 0.012 + q * 0.003, 0.02), b = new V3(STK[1][0] + q * 0.0022, STK[1][1], STK[1][2]), o = mesh(g, once("gSt", () => new THREE.CylinderGeometry(0.0021, 0.0033, 1, 10)), m); o.position.copy(a).lerp(b, 0.5); o.scale.y = a.distanceTo(b); o.quaternion.setFromUnitVectors(UP, b.sub(a).normalize()); } return g;
}
/** 젓가락 끝에 걸린 면발. 늘 아래로 늘어진다 */
export function noodles() {
  const g = new THREE.Group(), m = once("nood", () => M({ color: "#efcf86", roughness: 0.32 })); g.position.set(...STK[1]); const all = [];
  for (let i = 0; i < 9; i++) { const geo = once(`gN${i}`, () => { const r = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(i * 977 + 13), ox = (r() - 0.5) * 0.013, oz = (r() - 0.5) * 0.011, L = 0.062 + r() * 0.034, L2 = 0.05 + r() * 0.03, P = []; for (let k = 10; k >= 1; k--) P.push(new V3(ox - 0.004 + Math.sin(k * 1.25 + i) * 0.0042, -L * (k / 10), oz + Math.cos(k * 1.1 + i * 2) * 0.0042)); P.push(new V3(ox, 0.0042, oz)); for (let k = 1; k <= 10; k++) P.push(new V3(ox + 0.005 + Math.sin(k * 1.3 + i * 3) * 0.0042, -L2 * (k / 10), oz + 0.003 + Math.cos(k * 1.2 + i) * 0.0042)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 54, 0.00155, 6); }); all.push(mesh(g, geo, m)); }
  g.userData.swing = (T, k) => { g.parent.getWorldQuaternion(Q); g.quaternion.copy(Q.invert()); all.forEach((o, i) => { o.rotation.set(Math.sin(T * 5 + i) * 0.07, 0, Math.sin(T * 4.1 + i * 1.7) * 0.08); }); g.scale.y = k; }; return g;
}
/** 뚜껑을 젖힌 컵라면 */
export function cupOpen() {
  const g = new THREE.Group(), o = thing("ramen"); o.children.slice(3).forEach(c => (c.visible = false)); g.add(o); o.children.forEach(c => { if (c.material) c.material.side = THREE.DoubleSide; });
  const b = mesh(g, once("gBr", () => new THREE.CircleGeometry(0.0485, 36).rotateX(-Math.PI / 2)), once("broth", () => M({ color: "#b2431a", roughness: 0.06 }))); b.position.y = 0.083; const m = once("nood2", () => M({ color: "#e9c273", roughness: 0.3 }));
  const nn = mesh(g, once("gCurl", () => { const P = []; let a = 0; for (let i = 0; i < 260; i++) { a += 0.32 + Math.sin(i * 0.37) * 0.24; const r = 0.008 + 0.034 * Math.abs(Math.sin(i * 0.071 + 0.4)); P.push(new V3(Math.cos(a) * r + Math.sin(i * 1.3) * 0.004, 0.0825 + Math.sin(i * 0.9) * 0.0022, Math.sin(a) * r + Math.cos(i * 1.7) * 0.004)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 1100, 0.0017, 5); }), m);
  for (let i = 0; i < 16; i++) { const q = mesh(g, once("gGr", () => new THREE.TorusGeometry(0.0026, 0.0009, 5, 12).rotateX(1.4)), once("gr", () => M({ color: "#5f8f35", roughness: 0.5 }))); const a = i * 2.4, r = 0.006 + (i % 5) * 0.008; q.position.set(Math.cos(a) * r, 0.085, Math.sin(a) * r); q.rotation.y = a; }
  const lid = new THREE.Group(); lid.position.set(0, 0.1, 0.052); const l = mesh(lid, once("gLid", () => { const q = new THREE.CircleGeometry(0.053, 36, 0, Math.PI * 2).rotateX(-Math.PI / 2).translate(0, 0, -0.053), P = q.attributes.position; void P; return q; }), once("lid", () => M({ color: "#d9dad8", metalness: 0.55, roughness: 0.35, side: THREE.DoubleSide }))); void l; lid.rotation.x = 2.3; g.add(lid);
  g.userData = { nn, broth: b }; return g;
}
/** 소주잔. 0~1 만큼 찬다 */
export function shotGlass() {
  const g = new THREE.Group(), L = p => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 40);
  const gl = once("glass", () => { const m = kitModel(new THREE.MeshStandardMaterial({ color: "#dfeae8", roughness: 0.03, metalness: 0, transparent: true, opacity: 0.3, side: THREE.DoubleSide })); m.depthWrite = false; return m; }), lq = once("soju", () => { const m = kitModel(new THREE.MeshStandardMaterial({ color: "#eef6f3", roughness: 0.02, transparent: true, opacity: 0.55 })); m.depthWrite = false; return m; });
  const o = mesh(g, once("gG", () => L([[0, 0], [0.0185, 0], [0.0195, 0.003], [0.0255, 0.054], [0.0242, 0.0545], [0.0178, 0.01], [0, 0.0085]])), gl); o.renderOrder = 6; const a = mesh(g, once("gQ", () => L([[0, 0.0088], [0.0176, 0.0098], [0.0228, 0.0465], [0, 0.0465]])), lq); a.renderOrder = 5;
  const s = mesh(g, once("gSm", () => new THREE.CylinderGeometry(0.0017, 0.0028, 1, 12).translate(0, 0.5, 0)), lq); s.renderOrder = 5;
  g.userData = { set(k, pour) { a.visible = k > 0.03; a.scale.set(0.8 + 0.2 * k, Math.max(0.03, k), 0.8 + 0.2 * k); a.position.y = 0.0088 * (1 - k); s.visible = !!pour; g.parent?.getWorldQuaternion(Q); s.quaternion.copy(Q.invert()); s.position.y = 0.012; s.scale.y = 0.1; } }; g.userData.set(0, 0); const w = new THREE.Group(); g.position.y = -0.027; w.add(g); w.userData = g.userData; return w;
}
