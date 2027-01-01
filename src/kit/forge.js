import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { rgb } from "../util.js";

/* three 의 도형 여럿을 우리 재질이 읽는 한 덩어리로 합친다. 가까이서 보는 운전대, 계기판, 손에 쥔 것에 쓴다. */
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), N = new THREE.Matrix3(), P = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3();
export class Forge {
  constructor() { this.a = { pos: [], nor: [], col: [], mat: [], emi: [] }; }
  /** at: [x,y,z, rx,ry,rz], mat: [재질 번호, 거칠기] */
  add(geo, at, col, mat = [-1, 0.7], emi = 0) {
    const [x, y, z, rx = 0, ry = 0, rz = 0, k = 1] = at, g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, c = rgb(col); M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, "YXZ")), S.setScalar(k)); N.getNormalMatrix(M);
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(M); this.a.pos.push(V.x, V.y, V.z); V.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.a.nor.push(V.x, V.y, V.z); this.a.col.push(...c); this.a.mat.push(...mat); this.a.emi.push(emi); }
    return this;
  }
  box(x, y, z, w, h, d, col, o = {}) { return this.add(new RoundedBoxGeometry(w, h, d, o.n || 3, Math.min(o.r ?? 0.012, Math.min(w, h, d) / 2.05)), [x, y, z, ...(o.rot || [])], col, o.mat, o.emi); }
  rod(a, b, r, col, o = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 1, r, o.n || 12); return this.add(g, [0, 0, 0], col, o.mat, o.emi); }
  pipe(pts, r, col, o = {}) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, "catmullrom", 0.4), o.s || 24, r, o.n || 12), [0, 0, 0], col, o.mat, o.emi); }
  /** 옆모습 [z, y] 를 x 방향으로 늘인다. 모서리를 부드럽게 잇는다. */
  sweep(pts, w, x, col, o = {}) {
    const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))), L = c.getPoints(o.s || 40), g = new THREE.BufferGeometry(), pos = [], nor = [], nx = 10, bow = o.bow || 0; const at = (i, j) => { const u = j / nx - 0.5, k = 1 - 4 * u * u; return [u * w, L[i].y + (o.crown || 0) * k, L[i].x - bow * k]; };
    const nn = (i, j) => { const a = at(Math.max(0, i - 1), j), b = at(Math.min(L.length - 1, i + 1), j), d = at(i, Math.max(0, j - 1)), e = at(i, Math.min(nx, j + 1)), u = b.map((v, k) => v - a[k]), v = e.map((q, k) => q - d[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) * (o.flip ? -1 : 1); return n.map(q => q / l); };
    for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < nx; j++) for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) { pos.push(...at(a, b)); nor.push(...nn(a, b)); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return this.add(g, [x, 0, 0], col, o.mat, o.emi);
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [n, k, s] of [["position", "pos", 3], ["normal", "nor", 3], ["color", "col", 3], ["aMat", "mat", 2], ["aEmi", "emi", 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(this.a[k], s)); return g; }
}
