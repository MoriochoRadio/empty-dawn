import * as THREE from "three";
import { U } from "../materials.js";
import { K, Mirror, loadTextures, kitModel } from "./core.js";
import { Post } from "./post.js";
import { Sun, Env, sunNow } from "./light.js";
import { loadModels, model, NAMES } from "./models.js";
import { initTrees, leafMat } from "./tree.js";
import { initCars } from "./car.js";
import { buildAtlas } from "../signs.js";

/** 두 게임이 함께 쓰는 그리기 도구 한 벌 */
export class Stage {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" })); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = true; r.info.autoReset = false;
    this.post = new Post(r); this.mirror = new Mirror(); this.env = new Env(r); this.q = 1; this.mirrorOn = true; this.auto = true;
  }
  async load(progress = () => {}) {
    const p = [0, 0]; await Promise.all([loadTextures(this.r, 1024, v => { p[0] = v; progress((p[0] + p[1]) / 2); }), loadModels(undefined, v => { p[1] = v; progress((p[0] + p[1]) / 2); }), buildAtlas()]); initTrees(); initCars();
  }
  /** 화질: 자동이면 화면이 버거울 때만 그리는 크기를 낮춘다 */
  grade(k) { this.auto = k === "auto"; this.q = { mid: 0.8, low: 0.58 }[k] || 1; this.mirrorOn = k !== "low"; this.post.lite = k === "low"; }
  size(w, h, dpr) { const s = Math.min(dpr, 1.5) * this.q, W = Math.round(w * s), H = Math.round(h * s); if (W === this.W && H === this.H) return; this.W = W; this.H = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.post.size(W, H); this.mirror.size(W, H); }
  /** 그림을 내려받는 동안 셰이더부터 만들기 시작한다. how: m 하나, i 여러 개, c 색 입힌 여러 개, p 점 */
  early(scene, cam, list = []) {
    initTrees(); const g = new THREE.Group(), geo = new THREE.BufferGeometry(), S = o => kitModel(new THREE.MeshStandardMaterial(o)); for (const k of ["position", "normal", "color"]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3));
    for (const [m, how] of [...list, [S({}), "cm"], [S({ alphaTest: 0.5 }), "c"], [S({ transparent: true }), "cm"], [S({ emissive: "#fff", emissiveMap: new THREE.Texture() }), "m"], [leafMat, "c"]]) for (const h of how) { let o; if (h === "m") o = new THREE.Mesh(geo, m); else if (h === "p") o = new THREE.Points(geo, m); else { o = new THREE.InstancedMesh(geo, m, 1); if (h === "c") o.setColorAt(0, new THREE.Color(1, 1, 1)); } g.add(o); }
    for (const q of Object.values(this.post)) if (q?.material?.isShaderMaterial) g.add(new THREE.Mesh(q._mesh.geometry, q.material));
    this.seed = g; const L = [...g.children]; // 한 번에 하나씩 넘겨야 첫 화면이 멎지 않는다
    const one = () => { const o = L.shift(); if (!o) return; const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.post.main); this.r.compile(o, cam, scene); this.r.setRenderTarget(old); setTimeout(one, 30); }; one();
  }
  /** 셰이더가 얼마나 준비됐는지 0~1 */
  get built() { const p = this.r.info.programs; return p.length ? p.filter(q => q.isReady()).length / p.length : 0; }
  /** 쓰일 셰이더를 여는 동안 한꺼번에 만들어 둔다. 놀다가 화면이 멎지 않는다. */
  async warm(scene, cam, extra = [], o) {
    const g = new THREE.Group(), made = [], post = new THREE.Scene(); g.position.y = -60;
    for (const n of NAMES) for (const { g: geo, m } of model(n)?.parts || []) { const im = new THREE.InstancedMesh(geo, m, 1); im.setColorAt(0, new THREE.Color(1, 1, 1)); im.setMatrixAt(0, im.matrix); made.push(im); g.add(im); }
    g.add(...extra); g.traverse(q => { q.frustumCulled = false; q.castShadow = q.receiveShadow = true; }); scene.add(g); for (const q of Object.values(this.post)) if (q?.material?.isShaderMaterial) post.add(new THREE.Mesh(q._mesh.geometry, q.material));
    const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.post.main); const jobs = [this.r.compileAsync(scene, cam), this.r.compileAsync(post, cam)]; this.r.setRenderTarget(old); await Promise.all(jobs);
    this.r.shadowMap.needsUpdate = true; this.render(scene, cam, 0, o); scene.remove(g); for (const im of made) im.dispose();
  }
  /** 장면에 있는 재질을 화면이 멎지 않게 나란히 준비한다. */
  async compile(scene, cam) { const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.post.main); const j = this.r.compileAsync(scene, cam); this.r.setRenderTarget(old); await j; }
  render(scene, cam, t, { mirror = true } = {}) {
    this.r.info.reset(); cam.updateMatrixWorld(); const m = mirror && this.mirrorOn; K.uMirrorOn.value = m ? 1 : 0; if (m) this.mirror.render(this.r, scene, cam); this.post.render(scene, cam, t);
  }
}
export { Sun, sunNow, U };
