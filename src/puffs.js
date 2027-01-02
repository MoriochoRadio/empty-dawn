/* 연기, 김, 입김, 먼지. 부드러운 덩어리를 한 번에 그리고, 둘레의 하늘빛과 등불 빛을 받는다. */
import * as THREE from "three";
import { U, common } from "./materials.js";
import { K } from "./kit/core.js";
const N = 260, W = new THREE.Vector3();
export class Puffs {
  constructor() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); for (const q of [this.a, this.b, this.c]) q.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aP", this.a); g.setAttribute("aQ", this.b); g.setAttribute("aC", this.c); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, tLamp: K.tLamp, tGrid: K.tGrid, uGrid: K.uGrid, uLampK: K.uLampK, uIn: K.uIn, uBeam: K.uBeam, uBeamD: K.uBeamD, uBeamK: K.uBeamK }, vertexShader: `
attribute vec4 aP,aQ;attribute vec3 aC;varying vec2 v;varying vec3 vL,vW;varying vec2 vA;${common}
uniform sampler2D tLamp,tGrid;uniform vec3 uGrid,uBeam,uBeamD;uniform vec4 uBeamK;uniform float uLampK,uIn;
void main(){v=position.xy;float c=cos(aQ.y),s=sin(aQ.y);vec2 q=mat2(c,s,-s,c)*position.xy*aP.w;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vW=aP.xyz+R*q.x+Up*q.y;
 vec3 l=mix((uHor*.75+uTop*.55)*uAmb*1.15+uSunCol*.16*(1.-uNight)*uAmb,vec3(.34,.32,.29),uIn);vec2 g=(aP.xz-uGrid.xy)/uGrid.z;if(g.x>=0.&&g.y>=0.&&g.x<64.&&g.y<64.){vec4 id=texelFetch(tGrid,ivec2(g),0)*255.;for(int i=0;i<4;i++){int k=int(id[i]+.5)-1;if(k<0)break;vec4 a=texelFetch(tLamp,ivec2(k,0),0),b=texelFetch(tLamp,ivec2(k,1),0);vec3 d=a.xyz-aP.xyz;float d2=dot(d,d),x=d2/(a.w*a.w);if(x<1.)l+=b.rgb*uLampK*(1.-x)*(1.-x)/(d2+.8)*.16;}}
 if(uBeamK.x>.001){vec3 d=aP.xyz-uBeam;float L=length(d);l+=vec3(1.,.93,.8)*uBeamK.x*.07*smoothstep(uBeamK.y-.04,1.,dot(d/L,uBeamD))/(1.+L*L*.02);}
 l=mix(vec3(dot(l,vec3(.3,.55,.15))),l,.55);vL=l*aC;vA=vec2(aQ.x*smoothstep(.06,.3,length(aP.xyz-cameraPosition)),aQ.z);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, fragmentShader: `
varying vec2 v;varying vec3 vL,vW;varying vec2 vA;${common}
void main(){float r=length(v);if(r>1.)discard;vec2 q=v*1.7+vA.y*37.;float n=vnoise(q*1.3)*.5+vnoise(q*2.9+4.)*.32+vnoise(q*6.1)*.18,a=smoothstep(1.,.1,r+(n-.5)*.9)*vA.x*(.45+n*.9);if(a<.003)discard;gl_FragColor=vec4(fogged(vL*(.8+.4*n),vW),a);}` });
    this.o = new THREE.Mesh(g, m); this.o.frustumCulled = false; this.o.renderOrder = 7; this.l = []; this.g = g;
  }
  /** p 자리, v 빠르기, s 처음 크기, to 끝 크기, life 초, a 진하기, col 색, up 떠오르는 힘, drag 공기에 잡히는 정도 */
  add(p, v, { s = 0.05, to = 0.3, life = 1.6, a = 0.3, col = [1, 1, 1], up = 0.1, drag = 1.6, late = 0 } = {}) { if (this.l.length >= N) this.l.shift(); this.l.push({ x: p.x, y: p.y, z: p.z, u: v.x, v: v.y, w: v.z, s, to, life, a, col, up, drag, t: -late, r: Math.random() * 6.3, q: Math.random(), k: (Math.random() - 0.5) * 0.7 }); }
  update(dt, T, cam) {
    if (!this.l.length) { this.g.instanceCount = 0; return; } const L = (this.l = this.l.filter(p => (p.t += dt) < p.life)); W.copy(cam.position);
    for (const p of L) { if (p.t < 0) continue; const k = Math.exp(-p.drag * dt); p.u = p.u * k + Math.sin(T * 0.7 + p.q * 9) * 0.05 * dt; p.v = p.v * k + p.up * dt; p.w = p.w * k + 0.035 * dt; p.x += p.u * dt; p.y = Math.max(0.03, p.y + p.v * dt); p.z += p.w * dt; p.d = (p.x - W.x) ** 2 + (p.y - W.y) ** 2 + (p.z - W.z) ** 2; }
    const V = L.filter(p => p.t >= 0).sort((a, b) => b.d - a.d); V.forEach((p, i) => { const f = p.t / p.life; this.a.setXYZW(i, p.x, p.y, p.z, p.s + (p.to - p.s) * Math.sqrt(f)); this.b.setXYZW(i, p.a * Math.min(1, f * 9) * (1 - f) ** 1.4, p.r + p.k * p.t, p.q, 0); this.c.setXYZ(i, ...p.col); });
    this.g.instanceCount = V.length; for (const q of [this.a, this.b, this.c]) q.needsUpdate = true;
  }
}
