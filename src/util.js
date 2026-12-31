import * as THREE from "three";

/** 문자열이나 숫자로 0~1 값을 만든다. 같은 입력이면 늘 같은 값이라 건물 안이 다시 가도 똑같다. */
export function hash(...parts) {
  let h = 2166136261;
  const s = parts.join("|");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export function rng(seed) {
  let a = Math.floor(hash(seed) * 4294967296) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (a, b) => a + next() * (b - a);
  next.int = (a, b) => Math.floor(next.range(a, b + 1));
  next.pick = list => list[Math.floor(next() * list.length)];
  return next;
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const colorCache = new Map();
/** "#rrggbb" → 선형 색 [r,g,b] */
export function rgb(hex) {
  let c = colorCache.get(hex);
  if (!c) {
    const k = new THREE.Color(hex);
    c = [k.r, k.g, k.b];
    colorCache.set(hex, c);
  }
  return c;
}

const blobBase = new THREE.IcosahedronGeometry(1, 1), leafBase = new THREE.IcosahedronGeometry(1, 2);


/** 상자·기둥·덩어리를 한 덩어리 도형으로 모은다. emi 는 스스로 빛나는 정도. */
export const lowLeaf = blobBase;
export class Builder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.emi = [];
    this.mat = [];
    this.k = [-1, 0.62];
  }
  /** 다음에 놓을 것들의 재질. 번호(-1은 무늬 없음)와 거칠기. 거칠기가 1보다 크면 금속 */
  m(layer = -1, rough = 0.62) {
    this.sync();
    this.k = [layer, rough];
    return this;
  }
  tri(a, b, c, n, col, emi = 0) {
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) {
      this.nor.push(...n);
      this.col.push(...col);
      this.emi.push(emi);
    }
  }
  quad(a, b, c, d, n, col, emi = 0) {
    this.tri(a, b, c, n, col, emi);
    this.tri(a, c, d, n, col, emi);
  }
  /** 바닥 가운데가 (x,y,z)인 상자 */
  box(x, y, z, w, h, d, color, emi = 0, rot = 0) {
    const col = typeof color === "string" ? rgb(color) : color;
    const c = Math.cos(rot), s = Math.sin(rot);
    const p = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const n = (nx, nz) => [nx * c + nz * s, 0, -nx * s + nz * c];
    const a = w / 2, b = d / 2;
    this.quad(p(-a, 0, b), p(a, 0, b), p(a, h, b), p(-a, h, b), n(0, 1), col, emi);
    this.quad(p(a, 0, -b), p(-a, 0, -b), p(-a, h, -b), p(a, h, -b), n(0, -1), col, emi);
    this.quad(p(a, 0, b), p(a, 0, -b), p(a, h, -b), p(a, h, b), n(1, 0), col, emi);
    this.quad(p(-a, 0, -b), p(-a, 0, b), p(-a, h, b), p(-a, h, -b), n(-1, 0), col, emi);
    this.quad(p(-a, h, b), p(a, h, b), p(a, h, -b), p(-a, h, -b), [0, 1, 0], col, emi);
    this.quad(p(-a, 0, -b), p(a, 0, -b), p(a, 0, b), p(-a, 0, b), [0, -1, 0], col, emi);
  }
  cyl(x, y, z, r0, r1, h, color, emi = 0, seg = 8, cap = true) {
    const col = typeof color === "string" ? rgb(color) : color, sl = (r0 - r1) / Math.max(h, 1e-4), l = 1 / Math.hypot(1, sl), smooth = seg > 9;
    const V = (p, n) => { this.pos.push(...p); this.nor.push(...n); this.col.push(...col); this.emi.push(emi); };
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2, m = (a + b) / 2;
      const A = [x + Math.cos(a) * r0, y, z + Math.sin(a) * r0];
      const B = [x + Math.cos(b) * r0, y, z + Math.sin(b) * r0];
      const C = [x + Math.cos(b) * r1, y + h, z + Math.sin(b) * r1];
      const D = [x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1];
      const na = [Math.cos(smooth ? a : m) * l, sl * l, Math.sin(smooth ? a : m) * l], nb = [Math.cos(smooth ? b : m) * l, sl * l, Math.sin(smooth ? b : m) * l];
      V(B, nb); V(A, na); V(D, na); V(B, nb); V(D, na); V(C, nb);
      if (cap) this.tri([x, y + h, z], C, D, [0, 1, 0], col, emi);
    }
  }
  /** 두 점을 잇는 둥근 관 */
  tube(a, b, r, color, emi = 0, seg = 7, r2 = r) {
    const col = typeof color === "string" ? rgb(color) : color, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, t = d.map(v => v / l), up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; let u = X(up, t); const ul = Math.hypot(...u); u = u.map(v => v / ul); const v = X(t, u);
    const N = i => { const g = (i / seg) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); return [0, 1, 2].map(k => u[k] * c + v[k] * s); }, P = (o, n, q) => [0, 1, 2].map(k => o[k] + n[k] * q), V = (q, n) => { this.pos.push(...q); this.nor.push(...n); this.col.push(...col); this.emi.push(emi); };
    for (let i = 0; i < seg; i++) { const n0 = N(i), n1 = N(i + 1), A = P(a, n0, r), B = P(a, n1, r), C = P(b, n1, r2), E = P(b, n0, r2); V(A, n0); V(B, n1); V(C, n1); V(A, n0); V(C, n1); V(E, n0); }
  }
  /** 세워진 고리(바퀴). ax 는 바퀴가 구르는 방향 */
  ring(x, y, z, R, r, ax, color, emi = 0, seg = 28, k = 7) {
    const col = typeof color === "string" ? rgb(color) : color, sd = [-ax[1], ax[0]];
    const S = (i, j) => { const a = (i / seg) * Math.PI * 2, b = (j / k) * Math.PI * 2, cr = Math.cos(b), sr = Math.sin(b), n = [Math.cos(a) * cr * ax[0] + sr * sd[0], Math.sin(a) * cr, Math.cos(a) * cr * ax[1] + sr * sd[1]]; return [[x + Math.cos(a) * R * ax[0] + n[0] * r, y + Math.sin(a) * R + n[1] * r, z + Math.cos(a) * R * ax[1] + n[2] * r], n]; };
    const V = q => { this.pos.push(...q[0]); this.nor.push(...q[1]); this.col.push(...col); this.emi.push(emi); };
    for (let i = 0; i < seg; i++) for (let j = 0; j < k; j++) { const A = S(i, j), B = S(i + 1, j), C = S(i + 1, j + 1), E = S(i, j + 1); V(A); V(C); V(B); V(A); V(E); V(C); }
  }
  /** 모서리를 둥글린 상자. 쿠션이나 가구 모서리에 쓴다. puff 는 가운데가 부푼 정도 */
  soft(x, y, z, w, h, d, r, color, rot = 0, puff = 0, n = 5) {
    const col = typeof color === "string" ? rgb(color) : color, c = Math.cos(rot), s = Math.sin(rot), H = [w / 2, h / 2, d / 2], I = H.map(v => Math.max(0.001, v - r)), F = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    // 가장자리에 점을 몰아 둥근 면을 매끈하게 만든다.
    const g = (i, a) => { const k = Math.min(n, i), q = i > n ? i - n - 1 : -1; return q < 0 ? -H[a] + (H[a] - I[a]) * (k / n) : I[a] + (H[a] - I[a]) * (q / n); };
    for (const [u, v, k] of F) for (const sg of [-1, 1]) {
      const P = [], N = [], m = 2 * n + 2;
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        const p = [0, 0, 0]; p[u] = g(i, u); p[v] = g(j, v); p[k] = sg * H[k]; const q = p.map((t, a) => Math.max(-I[a], Math.min(I[a], t))), e = p.map((t, a) => t - q[a]), L = Math.hypot(...e) || 1, f = e.map(t => t / L); const o = q.map((t, a) => t + f[a] * r);
        if (puff) { const b = (1 - (o[u] / H[u]) ** 2) * (1 - (o[v] / H[v]) ** 2); o[k] += sg * puff * b; }
        P.push([x + o[0] * c + o[2] * s, y + h / 2 + o[1], z - o[0] * s + o[2] * c]); N.push([f[0] * c + f[2] * s, f[1], -f[0] * s + f[2] * c]);
      }
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i, t = sg > 0 ? [a, a + 1, a + m + 1, a, a + m + 1, a + m] : [a, a + m + 1, a + 1, a, a + m, a + m + 1]; for (const i2 of t) { this.pos.push(...P[i2]); this.nor.push(...N[i2]); this.col.push(...col); this.emi.push(0); } }
    }
  }
  blob(x, y, z, rx, ry, rz, color, emi = 0, wobble = 0, seed = 0) {
    const col = typeof color === "string" ? rgb(color) : color;
    const p = blobBase.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const nx = p[i], ny = p[i + 1], nz = p[i + 2];
      const k = 1 + wobble * Math.sin(nx * 5 + seed) * Math.cos(nz * 4 + ny * 3 + seed * 2);
      this.pos.push(x + nx * rx * k, y + ny * ry * k, z + nz * rz * k);
      this.nor.push(nx, ny, nz);
      const sh = 0.72 + 0.28 * (ny * 0.5 + 0.5);
      this.col.push(col[0] * sh, col[1] * sh, col[2] * sh);
      this.emi.push(emi);
    }
  }
  /** 잎 뭉치. emi 를 음수로 두면 재질이 잎 사이 그늘을 그린다. */
  leaf(x, y, z, r, color, seed, flat = 0.92, base = leafBase) {
    const col = rgb(color), p = base.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const a = p[i], b = p[i + 1], c = p[i + 2];
      const k = r * (1 + 0.13 * Math.sin(a * 7 + seed * 9) * Math.sin(b * 6 + seed * 5) + 0.1 * Math.sin(c * 9 + a * 5 + seed));
      this.pos.push(x + a * k, y + b * k * flat, z + c * k);
      this.nor.push(a, b, c);
      const s = 0.62 + 0.38 * (b * 0.5 + 0.5);
      this.col.push(col[0] * s, col[1] * s, col[2] * s);
      this.emi.push(-1);
    }
  }
  /** 지금까지 놓은 점들에 현재 재질을 적는다. */
  sync() {
    const n = (this.pos.length / 3) * 2;
    while (this.mat.length < n) this.mat.push(this.k[0], this.k[1]);
  }
  get empty() {
    return this.pos.length === 0;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    this.sync();
    g.setAttribute("aMat", new THREE.Float32BufferAttribute(this.mat, 2));
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aEmi", new THREE.Float32BufferAttribute(this.emi, 1));
    return g;
  }
}

export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function segPoint(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l = dx * dx + dz * dz;
  const t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
  const x = ax + dx * t, z = az + dz * t;
  return { x, z, t, d: Math.hypot(px - x, pz - z) };
}
