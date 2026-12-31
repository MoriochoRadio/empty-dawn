import * as THREE from "three";

/** 눈 위에 찍힌 자국. 바닥 색에 곱해서 어느 불빛 아래서든 눌린 것처럼 보인다. */
export class Steps {
  constructor(n = 1400) {
    this.n = n; this.i = 0; const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute("position", q.attributes.position);
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.q = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute("iP", this.p); g.setAttribute("iQ", this.q); g.instanceCount = 0;
    this.u = { uT: { value: 0 }, uK: { value: 0 } };
    /** iP: x, z, 방향, 찍힌 때 · iQ: 좌우, 종류(0 신발, 1 맨발, 2 바퀴), 깊이 */
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
      vertexShader: "attribute vec4 iP;attribute vec3 iQ;uniform float uT;varying vec2 v;flat varying vec3 q;varying float a;void main(){vec2 s=iQ.y>1.5?vec2(.62,.24):vec2(.40,.20);v=position.xz*2.;q=iQ;a=iQ.z*smoothstep(150.,90.,uT-iP.w);float c=cos(iP.z),n=sin(iP.z);vec2 p=position.xz*s;p=vec2(p.x*c-p.y*n,p.x*n+p.y*c)+iP.xy;gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.012,p.y,1.);}",
      fragmentShader: `varying vec2 v;flat varying vec3 q;varying float a;uniform float uK;
float el(vec2 p,vec2 c,vec2 r){return length((p-c)/r)-1.;}
float shape(vec2 p){p.y*=q.x;if(q.y>1.5)return max(abs(p.y)-.8,abs(p.x)-1.)+.25*step(.5,fract(p.x*3.+abs(p.y)*1.2));
 if(q.y>.5){float d=min(el(p,vec2(-.6,.02),vec2(.27,.36)),el(p,vec2(.2,.02),vec2(.36,.52)));d=min(d,el(p,vec2(-.2,.22),vec2(.42,.22)));for(int i=0;i<5;i++){float f=float(i);d=min(d,el(p,vec2(.76-f*.055-(i==0?.0:.02),-.42+f*.215),vec2(.13-f*.012,.12-f*.012)));}return d;}
 return min(el(p,vec2(-.52,0.),vec2(.36,.46)),el(p,vec2(.3,.02),vec2(.56,.62)))+.16*step(.6,fract(p.x*4.5));}
void main(){float d=shape(v),e=shape(v+vec2(.10,.16)),in1=smoothstep(.12,-.12,d),rim=smoothstep(.5,.0,d)*(1.-in1);
 float k=1.-a*uK*(in1*.52+max(in1-smoothstep(.1,-.1,e),0.)*.25)+a*uK*rim*.10;gl_FragColor=vec4(mix(vec3(k),vec3(k*.97,k*.99,k*1.03),in1),1.);}`,
    }));
    this.m.frustumCulled = false; this.m.renderOrder = 1; this.m.layers.set(1);
  }
  add(x, z, a, side, kind = 0, deep = 1) { const i = this.i++ % this.n; this.p.setXYZW(i, x, z, a, this.u.uT.value); this.q.setXYZ(i, side, kind, deep); this.p.needsUpdate = this.q.needsUpdate = true; this.m.geometry.instanceCount = Math.min(this.i, this.n); }
  /** 움직인 것의 발밑을 따라 찍는다. o 는 x, z, a 를 가진 것 */
  walk(o, x, z, a, kind = 0, gap = 0.62, deep = 1) {
    if (!o.st0) { o.st0 = { x, z, s: 1 }; return; } const p = o.st0, d = Math.hypot(x - p.x, z - p.z); if (d < gap) return; if (d < 4) { const h = Math.atan2(z - p.z, x - p.x); p.s = -p.s; this.add(x - Math.sin(h) * p.s * 0.1, z + Math.cos(h) * p.s * 0.1, h + p.s * 0.12, p.s, kind, deep); } p.x = x; p.z = z;
  }
  clear() { this.i = 0; this.m.geometry.instanceCount = 0; }
  update(t, k) { this.u.uT.value = t; this.u.uK.value = k; this.m.visible = k > 0.02; }
}
