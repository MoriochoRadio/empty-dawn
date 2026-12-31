import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const vs = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
const pass = (u, fs, o) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: `varying vec2 v;\n${fs}`, depthTest: false, depthWrite: false, toneMapped: false, ...o }));
const V = v => ({ value: v }), ONE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); ONE.needsUpdate = true;

/** 그린 화면을 마무리한다: 틈새 그늘, 빛 번짐, 필름 색. */
export class Post {
  constructor(renderer) {
    this.r = renderer;
    const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.ao = new THREE.WebGLRenderTarget(4, 4, { ...half, type: THREE.UnsignedByteType }); this.ao2 = this.ao.clone();
    this.down = []; for (let i = 0; i < 6; i++) this.down.push(new THREE.WebGLRenderTarget(4, 4, half));
    this.up = []; for (let i = 0; i < 5; i++) this.up.push(new THREE.WebGLRenderTarget(4, 4, half));
    const P = (this.u = { tC: V(this.main.texture), tD: V(this.main.depthTexture), uP: V(new THREE.Matrix4()), uI: V(new THREE.Matrix4()), uPx: V(new THREE.Vector2()), uT: V(0), uRad: V(0.55) });
    const depth = `uniform sampler2D tD;uniform mat4 uP,uI;uniform vec2 uPx;uniform float uT,uRad;
vec3 at(vec2 u){float d=texture2D(tD,u).r;vec4 p=uI*vec4(u*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}`;
    this.qAO = pass(P, `${depth}
void main(){vec3 p=at(v);if(-p.z>90.){gl_FragColor=vec4(1.);return;}
 vec3 a=at(v+vec2(uPx.x,0.))-p,b=p-at(v-vec2(uPx.x,0.)),c=at(v+vec2(0.,uPx.y))-p,d=p-at(v-vec2(0.,uPx.y));
 vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),o=0.;
 float R=uRad*(1.+min(-p.z,40.)*.05),s=R*uP[1][1]*.5/max(-p.z,.2);
 for(int i=0;i<14;i++){float f=(float(i)+j)/14.,t=float(i)*2.399963+j*6.283;vec2 u=v+vec2(cos(t)*uP[0][0]/uP[1][1],sin(t))*s*sqrt(f);
  vec3 q=at(u)-p;float l=length(q);o+=max(dot(q,n)/(l+.05)-.14-.004*-p.z,0.)*smoothstep(R*1.5,R*.2,l);}
 gl_FragColor=vec4(vec3(clamp(1.-o*.13,0.,1.)),1.);}`);
    const blur = d => pass({ ...P, tA: V(null), uD: V(d) }, `${depth}uniform sampler2D tA;uniform vec2 uD;
float z(vec2 u){float d=texture2D(tD,u).r;vec4 p=uI*vec4(0.,0.,d*2.-1.,1.);return p.z/p.w;}
void main(){float c=z(v),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=v+uD*uPx*2.*float(i);float k=exp(-float(i*i)*.18)*exp(-abs(z(u)-c)*4./(1.+abs(c)*.06));s+=texture2D(tA,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`);
    this.bx = blur(new THREE.Vector2(1, 0)); this.by = blur(new THREE.Vector2(0, 1));
    this.uD = { tC: V(null), uPx: V(new THREE.Vector2()), uK: V(0) };
    this.qD = pass(this.uD, `uniform sampler2D tC;uniform vec2 uPx;uniform float uK;vec3 s(float x,float y){vec3 c=texture2D(tC,v+vec2(x,y)*uPx).rgb;c=min(c,vec3(40.));return uK>.5?c/(1.+max(c.r,max(c.g,c.b))*.25):c;}
void main(){vec3 c=s(0.,0.)*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125;if(uK>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.25,1.4,l);}gl_FragColor=vec4(c,1.);}`);
    this.uU = { tC: V(null), tB: V(null), uPx: V(new THREE.Vector2()) };
    this.qU = pass(this.uU, `uniform sampler2D tC,tB;uniform vec2 uPx;vec3 s(float x,float y){return texture2D(tC,v+vec2(x,y)*uPx).rgb;}
void main(){vec3 c=s(0.,0.)*.25+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.0625;gl_FragColor=vec4(c*.82+texture2D(tB,v).rgb,1.);}`);
    this.f = { tC: V(this.main.texture), tO: V(this.ao.texture), tB: V(this.up[0].texture), uT: V(0), uExp: V(1), uBloom: V(0.09), uAO: V(1), uLift: V(new THREE.Color(0, 0, 0)), uGain: V(new THREE.Color(1, 1, 1)), uSat: V(1), uCon: V(1.06), uVig: V(0.28), uGrain: V(0.02), uAsp: V(1), uHurt: V(0), uDbg: V(0) };
    this.qF = pass(this.f, `uniform sampler2D tC,tO,tB;uniform float uT,uExp,uBloom,uAO,uSat,uCon,uVig,uGrain,uAsp,uHurt,uDbg;uniform vec3 uLift,uGain;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 agx(vec3 c){const mat3 A=mat3(.842479,.0423282,.0423756,.0784336,.878468,.0784336,.0792237,.0791661,.879142);const mat3 I=mat3(1.196879,-.0528968,-.0529716,-.0980208,1.151903,-.0980434,-.0990297,-.0989611,1.151073);
 c=A*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;
 c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
 float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.22));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.32);return clamp(I*c,0.,1.);}
void main(){vec2 u=v;if(uHurt>0.){float b=floor(v.y*(18.+30.*h(vec2(uT,3.))));u.x+=(h(vec2(b,floor(uT*24.)))-.5)*.12*uHurt*step(.6,h(vec2(b,uT)));}
 vec3 c=texture2D(tC,u).rgb;vec2 d=u-.5;
 float ao=mix(1.,texture2D(tO,u).r,uAO);float lum=max(c.r,max(c.g,c.b));c*=mix(ao,1.,smoothstep(.8,3.,lum));
 c=mix(c,texture2D(tB,u).rgb*.19,uBloom);
 c*=uExp*(1.-uVig*dot(d,d)*2.);
 c=agx(c);
 c=pow(c,vec3(2.2));c=c*uGain+uLift*(1.-c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);c=max(c,0.);
 c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c=(c-.5)*uCon+.5;
 float g=h(gl_FragCoord.xy+fract(uT*7.13)*917.)+h(gl_FragCoord.xy+fract(uT*3.7)*331.)-1.;c+=g*uGrain*(1.-.55*l);
 c=mix(c,vec3(.93,.93,.89),uHurt*.45);if(uDbg>.5)c=vec3(ao);
 gl_FragColor=vec4(c,1.);}`);
  }
  size(w, h) {
    this.main.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.ao.setSize(a, b); this.ao2.setSize(a, b); this.u.uPx.value.set(1 / w, 1 / h); this.f.uAsp.value = w / h;
    this.down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.up.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  render(scene, cam, t) {
    const r = this.r, go = (q, rt) => { r.setRenderTarget(rt); q.render(r); };
    this.u.uP.value.copy(cam.projectionMatrix); this.u.uI.value.copy(cam.projectionMatrixInverse); this.f.uT.value = t % 100;
    r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    const ac = r.autoClear; r.autoClear = false;
    this.f.tO.value = this.lite ? ONE : this.ao.texture; if (this.f.uAO.value > 0 && !this.lite) { go(this.qAO, this.ao); this.bx.material.uniforms.tA.value = this.ao.texture; go(this.bx, this.ao2); this.by.material.uniforms.tA.value = this.ao2.texture; go(this.by, this.ao); }
    let src = this.main; this.down.forEach((d, i) => { this.uD.tC.value = src.texture; this.uD.uPx.value.set(1 / src.width, 1 / src.height); this.uD.uK.value = i ? 0 : 1; go(this.qD, d); src = d; });
    for (let i = 4; i >= 0; i--) { this.uU.tC.value = src.texture; this.uU.uPx.value.set(1 / src.width, 1 / src.height); this.uU.tB.value = this.down[i].texture; go(this.qU, this.up[i]); src = this.up[i]; }
    go(this.qF, null); r.autoClear = ac;
  }
}
