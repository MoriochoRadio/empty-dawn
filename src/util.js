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
    const col = typeof color === "string" ? rgb(color) : color;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2, m = (a + b) / 2;
      const A = [x + Math.cos(a) * r0, y, z + Math.sin(a) * r0];
      const B = [x + Math.cos(b) * r0, y, z + Math.sin(b) * r0];
      const C = [x + Math.cos(b) * r1, y + h, z + Math.sin(b) * r1];
      const D = [x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1];
      this.quad(B, A, D, C, [Math.cos(m), 0, Math.sin(m)], col, emi);
      if (cap) this.tri([x, y + h, z], C, D, [0, 1, 0], col, emi);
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
  get empty() {
    return this.pos.length === 0;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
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
