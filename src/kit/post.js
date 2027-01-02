import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { K } from "./core.js";
import { U } from "../materials.js";

const vs = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
const pass = (u, fs, o) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: `varying vec2 v;\n${fs}`, depthTest: false, depthWrite: false, toneMapped: false, ...o }));
const V = v => ({ value: v }), ONE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); ONE.needsUpdate = true;

const TM = new THREE.Matrix4(), halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
/** 그린 화면을 마무리한다: 틈새 그늘, 맞닿은 그림자, 안개 속 빛줄기, 초점, 움직임 번짐, 눈의 밝기 적응, 빛 번짐, 필름 색. */
export class Post {
  constructor(renderer) {
    this.r = renderer;
    const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.ao = new THREE.WebGLRenderTarget(4, 4, { ...half, type: THREE.UnsignedByteType }); this.ao2 = this.ao.clone();
    this.down = []; for (let i = 0; i < 6; i++) this.down.push(new THREE.WebGLRenderTarget(4, 4, half));
    this.up = []; for (let i = 0; i < 5; i++) this.up.push(new THREE.WebGLRenderTarget(4, 4, half));
    const P = (this.u = { tC: V(this.main.texture), tD: V(this.main.depthTexture), uP: V(new THREE.Matrix4()), uI: V(new THREE.Matrix4()), uPx: V(new THREE.Vector2()), uT: V(0), uRad: V(0.55), uLd: V(new THREE.Vector3(0, 1, 0)), uCs: V(0) });
    const depth = `uniform sampler2D tD;uniform mat4 uP,uI;uniform vec2 uPx;uniform float uT,uRad,uCs;uniform vec3 uLd;
vec3 at(vec2 u){float d=texture2D(tD,u).r;vec4 p=uI*vec4(u*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}`;
    this.qAO = pass(P, `${depth}
void main(){vec3 p=at(v);if(-p.z>90.){gl_FragColor=vec4(1.);return;}
 vec3 a=at(v+vec2(uPx.x,0.))-p,b=p-at(v-vec2(uPx.x,0.)),c=at(v+vec2(0.,uPx.y))-p,d=p-at(v-vec2(0.,uPx.y));
 vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),o=0.;
 float R=uRad*(1.+min(-p.z,40.)*.05),s=R*uP[1][1]*.5/max(-p.z,.2);
 for(int i=0;i<14;i++){float f=(float(i)+j)/14.,t=float(i)*2.399963+j*6.283;vec2 u=v+vec2(cos(t)*uP[0][0]/uP[1][1],sin(t))*s*sqrt(f);
  vec3 q=at(u)-p;float l=length(q);o+=max(dot(q,n)/(l+.05)-.14-.004*-p.z,0.)*smoothstep(R*1.5,R*.2,l);}
 float cs=0.;if(uCs>.01&&-p.z<26.){float nl=dot(n,uLd);if(nl>.04){float Lc=.10+.016*-p.z;vec3 st=uLd*Lc/9.,q=p+n*(.006-.0016*p.z)+st*j;
  for(int i=0;i<9;i++){vec4 c=uP*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;vec3 hp=at(u);float dz=hp.z-q.z;if(dz>.004-.0008*p.z&&dot(hp-p,n)>.008-.0022*p.z&&dz<.07+.012*-p.z){cs=1.-float(i)/11.;break;}q+=st;}
  cs*=uCs*smoothstep(.04,.25,nl)*smoothstep(26.,16.,-p.z);}}
 gl_FragColor=vec4(clamp(1.-o*.13,0.,1.),1.-cs,1.,1.);}`);
    const blur = d => pass({ ...P, tA: V(null), uD: V(d) }, `${depth}uniform sampler2D tA;uniform vec2 uD;
float z(vec2 u){float d=texture2D(tD,u).r;vec4 p=uI*vec4(0.,0.,d*2.-1.,1.);return p.z/p.w;}
void main(){float c=z(v),w=0.;vec2 s=vec2(0.);for(int i=-3;i<=3;i++){vec2 u=v+uD*uPx*2.*float(i);float k=exp(-float(i*i)*.18)*exp(-abs(z(u)-c)*4./(1.+abs(c)*.06));s+=texture2D(tA,u).rg*k;w+=k;}gl_FragColor=vec4(s/w,1.,1.);}`);
    this.bx = blur(new THREE.Vector2(1, 0)); this.by = blur(new THREE.Vector2(0, 1));
    // 안개 속 빛줄기: 눈에서 물체까지 걸어가며 햇빛, 등불, 전조등이 닿는 공기를 더한다
    this.vol = new THREE.WebGLRenderTarget(4, 4, half); this.vol2 = this.vol.clone();
    this.uV = { ...P, uM: V(new THREE.Matrix4()), tS: V(null), uSM: V(new THREE.Matrix4()), uSC: V(new THREE.Color()), uSD: V(new THREE.Vector3(0, 1, 0)), uSon: V(0), uAir: V(0.012), uTime: U.uTime, uPl: U.uPlayer, uFol: U.uFollow, tLamp: K.tLamp, tGrid: K.tGrid, uGrid: K.uGrid, uLampK: K.uLampK, uIn: K.uIn, uBeam: K.uBeam, uBeamD: K.uBeamD, uBeamR: K.uBeamR, uBeamK: K.uBeamK };
    this.qV = pass(this.uV, `${depth}
uniform mat4 uM,uSM;uniform highp sampler2DShadow tS;uniform vec3 uSC,uSD,uGrid,uBeam,uBeamD,uBeamR,uPl;uniform vec4 uBeamK;uniform float uSon,uAir,uTime,uLampK,uIn,uFol;uniform sampler2D tLamp,tGrid;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(12.566*k*sqrt(k));}
void main(){vec3 p=at(v);float D=length(p),L=min(D,mix(62.,16.,uIn));vec3 ro=uM[3].xyz,rd=mat3(uM)*(p/D),s=vec3(0.);
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uT*.0),sp=hg(dot(rd,uSD),.66)*.62+.02;
 for(int i=0;i<18;i++){float f=(float(i)+j)/18.,t=L*f*f,dt=L*2.*f/18.;vec3 q=ro+rd*t;
  float a=mix(exp(-max(q.y,0.)*.11)*(.45+1.1*n3(vec3(q.x*.28-uTime*.12,q.y*.5,q.z*.28+uTime*.05))),.8,uIn);vec3 e=vec3(0.);
  if(uSon>.5){vec4 w=uSM*vec4(q,1.);vec3 u=w.xyz/w.w;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.&&u.z<1.)e+=uSC*texture(tS,vec3(u.xy,u.z-.0012))*sp;}
  vec2 g=(q.xz-uGrid.xy)/uGrid.z;if(uLampK>.02&&g.x>=0.&&g.y>=0.&&g.x<64.&&g.y<64.){vec4 id=texelFetch(tGrid,ivec2(g),0)*255.;for(int k=0;k<3;k++){int n=int(id[k]+.5)-1;if(n<0)break;
   vec4 A=texelFetch(tLamp,ivec2(n,0),0),B=texelFetch(tLamp,ivec2(n,1),0);vec3 l=A.xyz-q;float d2=dot(l,l);if(d2>A.w*A.w)continue;float x=d2/(A.w*A.w),d=sqrt(d2),om=step(1.5,B.w);
   e+=B.rgb*uLampK*(1.-x)*(1.-x)/(d2+.35)*mix(smoothstep(.15,.75,l.y/d),.5,om)*.085*mix(1.,1.-smoothstep(16.,34.,length(A.xz-uPl.xz)),uFol)*mix(1.,.35,uIn);}}
  if(uBeamK.x>.001)for(int k=0;k<2;k++){if(k==1&&uBeamK.w<.5)break;vec3 l=q-uBeam-uBeamR*(k==0?1.:-1.);float d=length(l);if(d<uBeamK.z){float c=dot(l/d,uBeamD),b=smoothstep(uBeamK.y,mix(uBeamK.y,1.,.9),c);b*=mix(1.,smoothstep(.06,-.03,l.y/d),uBeamK.w);e+=vec3(1.,.93,.8)*uBeamK.x*b*b/(1.+d*d*.035)*.05;}}
  s+=e*a*dt;}
 gl_FragColor=vec4(min(s*uAir,vec3(8.)),1.);}`);
    const vb = d => pass({ ...P, tA: V(null), uD: V(d) }, `${depth}uniform sampler2D tA;uniform vec2 uD;float z(vec2 u){float d=texture2D(tD,u).r;vec4 p=uI*vec4(0.,0.,d*2.-1.,1.);return p.z/p.w;}
void main(){float c=z(v),w=0.;vec3 s=vec3(0.);for(int i=-4;i<=4;i++){vec2 u=v+uD*uPx*2.4*float(i);float k=exp(-float(i*i)*.1)*exp(-abs(z(u)-c)*1.6/(1.+abs(c)*.12));s+=texture2D(tA,u).rgb*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`);
    this.vx = vb(new THREE.Vector2(1, 0)); this.vy = vb(new THREE.Vector2(0, 1));
    // 눈의 밝기 적응: 화면의 밝기를 한 점으로 모아 천천히 따라간다
    const one = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }; this.eye = [new THREE.WebGLRenderTarget(1, 1, one), new THREE.WebGLRenderTarget(1, 1, one)]; this.eyeN = 0;
    this.uE = { tC: V(this.main.texture), tP: V(null), uK: V(1) };
    this.qE = pass(this.uE, `uniform sampler2D tC,tP;uniform float uK;void main(){float s=0.,w=0.;for(int y=0;y<9;y++)for(int x=0;x<13;x++){vec2 u=(vec2(float(x),float(y))+.5)/vec2(13.,9.),d=u-vec2(.5,.45);float k=exp(-dot(d,d)*5.);vec3 c=min(texture2D(tC,u).rgb,vec3(6.));s+=log(dot(c,vec3(.25,.65,.1))+.002)*k;w+=k;}
 float n=s/w,o=texture2D(tP,vec2(.5)).r;if(!(abs(o)<20.))o=n;gl_FragColor=vec4(mix(o,n,uK),0.,0.,1.);}`);
    // 초점과 움직임 번짐
    this.work = new THREE.WebGLRenderTarget(4, 4, half); this.work2 = this.work.clone(); this.pv = new THREE.Matrix4(); this.hasPv = false;
    this.uM = { ...P, tC: V(null), uPrev: V(new THREE.Matrix4()), uInv: V(new THREE.Matrix4()), uK: V(0), uNear: V(2.6) };
    this.qM = pass(this.uM, `${depth}uniform sampler2D tC;uniform mat4 uPrev,uInv;uniform float uK,uNear;
void main(){vec3 c=texture2D(tC,v).rgb;float d=texture2D(tD,v).r;vec3 p=at(v);if(-p.z<uNear){gl_FragColor=vec4(c,1.);return;}vec4 w=uInv*vec4(v*2.-1.,d*2.-1.,1.);vec4 o=uPrev*vec4(w.xyz/w.w,1.);vec2 m=(v-(o.xy/o.w*.5+.5))*uK;float l=length(m);m*=min(1.,.035/max(l,1e-5));if(l<.0008){gl_FragColor=vec4(c,1.);return;}
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),n=1.;for(int i=0;i<8;i++){vec2 u=v+m*((float(i)+j)/8.-.5);if(-at(u).z<uNear)continue;c+=min(texture2D(tC,u).rgb,vec3(12.));n+=1.;}gl_FragColor=vec4(c/n,1.);}`);
    // 시간 누적 안티에일리어싱: 매 화면 반 픽셀씩 흔들어 그린 것을 겹친다
    this.past = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half)); this.pastN = 0; this.hasPast = false; this.tick = 0; this.rig = new THREE.Matrix4(); this.hasRig = false;
    this.uA = { ...P, tC: V(null), tH: V(null), uPrev: V(new THREE.Matrix4()), uInv: V(new THREE.Matrix4()), uNp: V(new THREE.Matrix4()), uNear: V(1), uMix: V(0.1), uRc: V(new THREE.Vector4(0, 0, 0, 0)) };
    this.qA = pass(this.uA, `${depth}uniform sampler2D tC,tH;uniform mat4 uPrev,uInv,uNp;uniform float uNear,uMix;uniform vec4 uRc;
vec3 ty(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 fy(vec3 y){vec3 c=max(vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z),0.);return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
vec3 hist(vec2 u){vec2 s=1./uPx,p=u*s,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)*uPx,b=(c+2.)*uPx,m=(c+w2/w)*uPx;
 vec4 r=vec4(texture2D(tH,vec2(m.x,a.y)).rgb,1.)*(w.x*w0.y)+vec4(texture2D(tH,vec2(a.x,m.y)).rgb,1.)*(w0.x*w.y)+vec4(texture2D(tH,m).rgb,1.)*(w.x*w.y)+vec4(texture2D(tH,vec2(b.x,m.y)).rgb,1.)*(w3.x*w.y)+vec4(texture2D(tH,vec2(m.x,b.y)).rgb,1.)*(w.x*w3.y);return max(r.rgb/r.a,0.);}
void main(){vec3 c=ty(texture2D(tC,v).rgb),lo=c,hi=c,m1=c,m2=c*c;float d=texture2D(tD,v).r;vec2 q=v;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){if(x==0&&y==0)continue;vec2 o=v+vec2(float(x),float(y))*uPx;vec3 s=ty(texture2D(tC,o).rgb);lo=min(lo,s);hi=max(hi,s);m1+=s;m2+=s*s;float e=texture2D(tD,o).r;if(e<d){d=e;q=o;}}
 vec4 k=uI*vec4(q*2.-1.,d*2.-1.,1.);float z=-k.z/k.w;vec4 w=uInv*vec4(q*2.-1.,d*2.-1.,1.);w=vec4(w.xyz/w.w,1.);vec4 o=z<uNear||(uRc.w>0.&&w.y>.13&&distance(w.xyz,uRc.xyz)<uRc.w)?uNp*w:uPrev*w;vec2 mv=q-(o.xy/o.w*.5+.5),u=v-mv;
 if(u.x<0.||u.y<0.||u.x>1.||u.y>1.||o.w<=0.){gl_FragColor=vec4(fy(c),1.);return;}
 m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.))*1.3;lo=max(lo,m1-sd);hi=min(hi,m1+sd);vec3 h=ty(hist(u)),ce=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,dl=h-ce,au=abs(dl/ex);float mm=max(au.x,max(au.y,au.z));if(mm>1.)h=ce+dl/mm;
 float sp=length(mv/uPx),a=mix(uMix,.2,clamp(sp*.06,0.,1.));gl_FragColor=vec4(fy(mix(h,c,a)),1.);}`);
    this.uF = { ...P, tC: V(null), uFoc: V(3), uAp: V(0), uMax: V(9), uNr: V(0) };
    this.qB = pass(this.uF, `${depth}uniform sampler2D tC;uniform float uFoc,uAp,uMax,uNr;
float coc(vec2 u){float z=-at(u).z;float c=uAp*(z-uFoc)/max(z,.05);if(c<0.)c*=uNr;else c=max(0.,c-uAp*.06);return clamp(c,-uMax,uMax);}
void main(){vec3 c=texture2D(tC,v).rgb;float c0=coc(v),r0=abs(c0),w=1.;vec3 s=min(c,vec3(14.));float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;float R=max(r0,uNr>0.?uMax*.6:r0);
 if(R<.6){gl_FragColor=vec4(c,1.);return;}for(int i=0;i<44;i++){float f=sqrt((float(i)+.5)/44.)*R,a=float(i)*2.399963+j*.15;vec2 u=v+vec2(cos(a),sin(a))*f*uPx;float q=coc(u),k=q<0.?smoothstep(f-1.,f+1.,-q):min(abs(q),r0);if(q>=0.)k=smoothstep(f-1.5,f+.5,k);vec3 x=min(texture2D(tC,u).rgb,vec3(14.));s+=x*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`);
    this.look = { air: 0.012, dof: 0, focus: 3, near: 0, blur: 0, nearCut: 2.6, drunk: 0, adapt: 1 };
    this.uD = { tC: V(null), uPx: V(new THREE.Vector2()), uK: V(0) };
    this.qD = pass(this.uD, `uniform sampler2D tC;uniform vec2 uPx;uniform float uK;vec3 s(float x,float y){vec3 c=texture2D(tC,v+vec2(x,y)*uPx).rgb;c=min(c,vec3(40.));return uK>.5?c/(1.+max(c.r,max(c.g,c.b))*.25):c;}
void main(){vec3 c=s(0.,0.)*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125;if(uK>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.25,1.4,l);}gl_FragColor=vec4(c,1.);}`);
    this.uU = { tC: V(null), tB: V(null), uPx: V(new THREE.Vector2()) };
    this.qU = pass(this.uU, `uniform sampler2D tC,tB;uniform vec2 uPx;vec3 s(float x,float y){return texture2D(tC,v+vec2(x,y)*uPx).rgb;}
void main(){vec3 c=s(0.,0.)*.25+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.0625;gl_FragColor=vec4(c*.82+texture2D(tB,v).rgb,1.);}`);
    this.f = { tC: V(this.main.texture), tO: V(this.ao.texture), tB: V(this.up[0].texture), uT: V(0), uExp: V(1), uBloom: V(0.09), uAO: V(1), uLift: V(new THREE.Color(0, 0, 0)), uGain: V(new THREE.Color(1, 1, 1)), uSat: V(1), uCon: V(1.06), uVig: V(0.28), uGrain: V(0.02), uAsp: V(1), uHurt: V(0), uDbg: V(0), tV: V(this.vol.texture), tE: V(null), uVol: V(1), uAd: V(1), uPx: P.uPx, uSharp: V(0.22), uDrunk: V(0), uKey: V(-2.2) };
    this.qF = pass(this.f, `uniform sampler2D tC,tO,tB,tV,tE;uniform vec2 uPx;uniform float uVol,uAd,uSharp,uDrunk,uKey,uT,uExp,uBloom,uAO,uSat,uCon,uVig,uGrain,uAsp,uHurt,uDbg;uniform vec3 uLift,uGain;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 agx(vec3 c){const mat3 A=mat3(.842479,.0423282,.0423756,.0784336,.878468,.0784336,.0792237,.0791661,.879142);const mat3 I=mat3(1.196879,-.0528968,-.0529716,-.0980208,1.151903,-.0980434,-.0990297,-.0989611,1.151073);
 c=A*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;
 c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
 float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.22));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.32);return clamp(I*c,0.,1.);}
void main(){vec2 u=v;if(uHurt>0.){float b=floor(v.y*(18.+30.*h(vec2(uT,3.))));u.x+=(h(vec2(b,floor(uT*24.)))-.5)*.12*uHurt*step(.6,h(vec2(b,uT)));}
 vec2 d=u-.5;if(uDrunk>0.)u+=vec2(sin(uT*1.1+u.y*5.)*.006,cos(uT*.9+u.x*4.)*.005)*uDrunk;
 vec3 c=texture2D(tC,u).rgb;{vec2 o=d*dot(d,d)*(.0028+.02*uDrunk);c.r=texture2D(tC,u+o).r;c.b=texture2D(tC,u-o).b;}
 if(uSharp>0.){vec3 a=texture2D(tC,u+vec2(uPx.x,0.)).rgb,b=texture2D(tC,u-vec2(uPx.x,0.)).rgb,e=texture2D(tC,u+vec2(0.,uPx.y)).rgb,g=texture2D(tC,u-vec2(0.,uPx.y)).rgb;vec3 lo=min(c,min(min(a,b),min(e,g))),hi=max(c,max(max(a,b),max(e,g)));c=clamp(c+(c*4.-a-b-e-g)*uSharp,lo,hi);}
 if(uDrunk>0.){vec2 o=vec2(.011*sin(uT*.8),.004*cos(uT*.63))*uDrunk;c=mix(c,(texture2D(tC,u+o).rgb+texture2D(tC,u-o).rgb)*.5,.55*min(1.,uDrunk));}
 vec2 oc=texture2D(tO,u).rg;float ao=mix(1.,oc.r*oc.g,uAO);float lum=max(c.r,max(c.g,c.b));c*=mix(ao,1.,smoothstep(.8,3.,lum));
 c=mix(c,texture2D(tB,u).rgb*.19,uBloom);
 c+=texture2D(tV,u).rgb*uVol;
 float ev=clamp((uKey-texture2D(tE,vec2(.5)).r)*.34,-.55,.5)*uAd;
 c*=uExp*exp(ev)*(1.-uVig*dot(d,d)*2.);
 c=agx(c);
 c=pow(c,vec3(2.2));c=c*uGain+uLift*(1.-c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);c*=mix(vec3(.955,.995,1.05),vec3(1.03,1.005,.955),smoothstep(.02,.45,l));c=max(c,0.);
 c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c=(c-.5)*uCon+.5;
 float g=h(gl_FragCoord.xy+fract(uT*7.13)*917.)+h(gl_FragCoord.xy+fract(uT*3.7)*331.)-1.;c+=g*uGrain*(1.-.55*l);
 c=mix(c,vec3(.93,.93,.89),uHurt*.45);if(uDbg>.5)c=vec3(ao);
 gl_FragColor=vec4(c,1.);}`);
  }
  size(w, h) {
    this.main.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.ao.setSize(a, b); this.ao2.setSize(a, b); this.vol.setSize(a, b); this.vol2.setSize(a, b); this.work.setSize(w, h); this.work2.setSize(w, h); this.past.forEach(p => p.setSize(w, h)); this.hasPast = false; this.hasPv = false; this.u.uPx.value.set(1 / w, 1 / h); this.f.uAsp.value = w / h;
    this.down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.up.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  render(scene, cam, t) {
    const r = this.r, go = (q, rt) => { r.setRenderTarget(rt); q.render(r); };
    const pj = cam.projectionMatrix, taa = !this.lite && !this.noTaa, W = this.main.width, H = this.main.height; const PV = (this.pv2 ||= new THREE.Matrix4()).multiplyMatrices(pj, cam.matrixWorldInverse); if (taa) { const i = (this.tick = (this.tick + 1) % 16) + 1; (this.pj0 ||= new THREE.Matrix4()).copy(pj); pj.elements[8] += (halton(i, 2) - 0.5) * 2 / W; pj.elements[9] += (halton(i, 3) - 0.5) * 2 / H; cam.projectionMatrixInverse.copy(pj).invert(); }
    this.u.uP.value.copy(cam.projectionMatrix); this.u.uI.value.copy(cam.projectionMatrixInverse); this.f.uT.value = t % 100;
    r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    const ac = r.autoClear; r.autoClear = false;
    this.f.tO.value = this.lite ? ONE : this.ao.texture; if (this.f.uAO.value > 0 && !this.lite) { go(this.qAO, this.ao); this.bx.material.uniforms.tA.value = this.ao.texture; go(this.bx, this.ao2); this.by.material.uniforms.tA.value = this.ao2.texture; go(this.by, this.ao); }
    const S = this.light, L = this.look, dt = Math.min(0.1, Math.max(0, t - (this.t0 ?? t))); this.t0 = t;
    // 맞닿은 그림자는 다음 화면의 틈새 그늘과 함께 계산한다
    if (S) { this.u.uLd.value.copy(S.dir).transformDirection(cam.matrixWorldInverse); this.u.uCs.value = S.k; }
    const vol = !this.lite && L.air > 0; this.f.uVol.value = vol ? 1 : 0; if (vol) { const q = this.uV, m = S?.light?.shadow?.map?.depthTexture; q.uM.value.copy(cam.matrixWorld); q.uAir.value = L.air; q.uSon.value = m && S.k > 0.01 ? 1 : 0; q.tS.value = m || null; if (m) { q.uSM.value.copy(S.light.shadow.matrix); q.uSC.value.copy(S.light.color).multiplyScalar(S.light.intensity); q.uSD.value.copy(S.dir); } if (m) { go(this.qV, this.vol); this.vx.material.uniforms.tA.value = this.vol.texture; go(this.vx, this.vol2); this.vy.material.uniforms.tA.value = this.vol2.texture; go(this.vy, this.vol); } else this.f.uVol.value = 0; }
    { const a = this.eye[this.eyeN], b = this.eye[(this.eyeN ^= 1)]; this.uE.tP.value = a.texture; this.uE.uK.value = this.eyed ? 1 - Math.exp(-dt * 1.5) : 1; this.eyed = true; go(this.qE, b); this.f.tE.value = b.texture; this.f.uAd.value = L.adapt; }
    let cur = this.main;
    if (taa) {
      pj.copy(this.pj0); cam.projectionMatrixInverse.copy(pj).invert(); const q = this.uA, a = this.past[this.pastN], b = this.past[(this.pastN ^= 1)]; q.uInv.value.copy(PV).invert(); q.uPrev.value.copy(this.hasPv ? this.pv : PV); q.uNear.value = L.far ? 0 : L.nearCut; q.uRc.value.set(0, 0.7, 0, 0); if (L.far) { q.uRc.value.x = L.rig.elements[12]; q.uRc.value.z = L.rig.elements[14]; q.uRc.value.w = L.far; }
      // 손은 카메라에, 차 안은 차에 붙어 움직인다
      if (L.rig) { q.uNp.value.copy(this.hasRig ? this.rig : L.rig).multiply(TM.copy(L.rig).invert()).premultiply(this.hasPv ? this.pv : PV); this.rig.copy(L.rig); this.hasRig = true; } else { q.uNp.value.copy(PV); this.hasRig = false; }
      q.tC.value = cur.texture; q.tH.value = this.hasPast ? a.texture : cur.texture; q.uMix.value = this.hasPast ? 0.09 : 1; go(this.qA, b); this.hasPast = true; cur = b;
    } else this.hasPast = false;
    if (!this.lite && L.blur > 0.01 && this.hasPv) { const q = this.uM; q.tC.value = cur.texture; q.uPrev.value.copy(this.pv); q.uInv.value.copy(PV).invert(); q.uK.value = L.blur * Math.min(2, 0.0167 / Math.max(dt, 0.004)); q.uNear.value = L.nearCut; go(this.qM, this.work); cur = this.work; }
    this.pv.copy(PV); this.hasPv = true;
    if (!this.lite && L.dof > 0.02) { const q = this.uF, to = cur === this.work ? this.work2 : this.work; q.tC.value = cur.texture; q.uFoc.value = L.focus; q.uAp.value = L.dof * this.main.height / 1080; q.uMax.value = Math.min(16, L.dof * 1.1) * this.main.height / 1080; q.uNr.value = L.near; go(this.qB, to); cur = to; }
    this.f.tC.value = cur.texture; this.f.uDrunk.value = L.drunk;
    let src = cur; this.down.forEach((d, i) => { this.uD.tC.value = src.texture; this.uD.uPx.value.set(1 / src.width, 1 / src.height); this.uD.uK.value = i ? 0 : 1; go(this.qD, d); src = d; });
    for (let i = 4; i >= 0; i--) { this.uU.tC.value = src.texture; this.uU.uPx.value.set(1 / src.width, 1 / src.height); this.uU.tB.value = this.down[i].texture; go(this.qU, this.up[i]); src = this.up[i]; }
    go(this.qF, null); r.autoClear = ac;
  }
}
