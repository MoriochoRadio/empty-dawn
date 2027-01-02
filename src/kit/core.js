import * as THREE from "three";
import { U, common } from "../materials.js";
import LAYERS from "../../public/kit/tex/layers.json";

/** 사진 재질 묶음. 이름으로 번호를 찾는다. */
export const L = { asphalt: 0, paver: 1, brick: 2, darkbrick: 3, orangebrick: 4, paint: 5, plaster: 6, concrete: 7, ribbed: 8, granite: 9, tile: 10, shutter: 11, oldshutter: 12, floortile: 13, laminate: 14, rooftile: 15, rust: 16, wood: 17, dirt: 18, bark: 19 };
export const MEAN = LAYERS.map(l => l.mean);
const n = LAYERS.length;

export const K = {
  tA: { value: null }, tN: { value: null }, uSize: { value: LAYERS.map(l => l.size) },
  tMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 },
  tSign: { value: null }, uIn: { value: 0 }, tGoods: { value: null }, uGlass: { value: null },
  tLamp: { value: null }, tGrid: { value: null }, uGrid: { value: new THREE.Vector3(0, 0, 5) }, uLampK: { value: 1 },
  /** 전조등과 손전등: 자리, 방향, 두 등 사이의 반쪽, (세기, 바깥 각의 cos, 닿는 거리, 등이 둘이면 1) */
  uBeam: { value: new THREE.Vector3() }, uBeamD: { value: new THREE.Vector3(0, 0, -1) }, uBeamR: { value: new THREE.Vector3() }, uBeamK: { value: new THREE.Vector4(0, 0.9, 40, 0) },
  /** 위에서 내려다볼 때 건물 위쪽을 잘라 낸다 */
  uCut: { value: 1e4 },
  /** 비치는 면의 높이와 물결 무늬 세기 */
  /** 밤 차 안에 도는 계기판 빛 */
  uCab: { value: 0 },
  uMirrorY: { value: 0 }, uCaus: { value: 0 },
  /** 베어 문 자리: 둥근 구멍 둘, 몇 입인지, 속살 색 */
  uBite: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uBiteN: { value: 0 }, uBiteC: { value: new THREE.Vector3(0.9, 0.86, 0.76) },
};

/** 위에서 보는 판(잔상)이 덧붙이는 조각. 켜지 않으면 1편 화면은 그대로다. */
export const TOP = { on: false, pre: "", head: "", u: {} };
const LK = () => (TOP.on ? "#define LEAFD 150.\n#define LEAFS 3.6\n#define LEAFN .13\n" + TOP.pre : "#define LEAFD 34.\n#define LEAFS 7.\n#define LEAFN .62\n#define LAMPK(p,w,q) 1.\n#define SIGNK(p,l) 1.\n#define WINK(p,q) 1.\n#define DOORCUT");

const load = url => fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.blob(); }).then(b => createImageBitmap(b, { colorSpaceConversion: "none" }));
const base = import.meta.env?.BASE_URL || "./";
export const asset = p => `${base}kit/${p}`;

export async function loadTextures(renderer, S = 1024, progress = () => {}) {
  const N = 512, A = new Uint8Array(S * S * 4 * n), B = new Uint8Array(N * N * 4 * n);
  const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true });
  let done = 0;
  await Promise.all(LAYERS.map(async (_, i) => {
    const [a, b] = await Promise.all([load(asset(`tex/a${i}.webp`)), load(asset(`tex/n${i}.webp`))]);
    cv.width = cv.height = S; g.drawImage(a, 0, 0, S, S); A.set(g.getImageData(0, 0, S, S).data, S * S * 4 * i);
    cv.width = cv.height = 1024; g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, 1024, 1024).data, o = N * N * 4 * i;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = o + (y * N + x) * 4, q = (y * 1024 + x) * 4; B[p] = d[q]; B[p + 1] = d[q + 2048]; B[p + 2] = d[q + 2097152]; B[p + 3] = d[q + 2099200]; }
    a.close(); b.close(); progress(++done / n);
  }));
  const mk = (data, s, srgb) => {
    const t = new THREE.DataArrayTexture(data, s, s, n);
    t.format = THREE.RGBAFormat; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.needsUpdate = true;
    t.onUpdate = () => { t.image.data = null; t.source.data.data = null; };
    return t;
  };
  K.tA.value = mk(A, S, true); K.tN.value = mk(B, N, false);
}

export const LAMP = /* glsl */ `
uniform sampler2D tLamp,tGrid;uniform vec3 uGrid;uniform float uLampK,uIn;uniform vec3 uBeam,uBeamD,uBeamR;uniform vec4 uBeamK;uniform float uCab;
float flick(float f){return f>.93?(.35+.65*step(.18,h11(floor(uTime*9.)+f*99.)))*(.7+.3*step(.5,h11(floor(uTime*1.3)+f*31.))):1.;}
/** 전조등이나 손전등 한 줄기 */
void beamSum(vec3 P,vec3 N,vec3 V,float rough,vec3 dc,vec3 sc,inout vec3 dif,inout vec3 spe){
 for(int s=0;s<2;s++){vec3 L=uBeam+uBeamR*(s==0?1.:-1.)-P;float d2=dot(L,L),d=sqrt(d2);if(d<uBeamK.z&&(s==0||uBeamK.w>.5)){L/=d;float c=-dot(L,uBeamD);
  float e=smoothstep(uBeamK.y,mix(uBeamK.y,1.,.75),c);if(e>0.){float x=d/uBeamK.z,at=(1.-x*x);at=at*at/(1.+d2*.011)*e*(.55+.45*smoothstep(mix(uBeamK.y,1.,.6),1.,c));float up=dot(-L,vec3(0.,1.,0.));at*=mix(1.,1.-smoothstep(.0,.07,up)*.86,uBeamK.w);
   float nl=max(dot(N,L),0.);vec3 E=vec3(1.,.93,.80)*uBeamK.x*at*nl;dif+=E*dc*.3183;vec3 h=normalize(L-V);float al=max(rough*rough,.02),nh=max(dot(N,h),0.),t=nh*nh*(al*al-1.)+1.;spe+=E*sc*min(al*al/(3.1416*t*t)*.25/max(nl*.5+.5,.1),6.);}}}}
/** 가까운 등불 여덟 개의 빛을 더한다 */
void lampSum(vec3 P,vec3 N,vec3 V,float rough,vec3 dc,vec3 sc,inout vec3 dif,inout vec3 spe){
 if(uBeamK.x>.001)beamSum(P,N,V,rough,dc,sc,dif,spe);
 if(uCab>0.){float cb=uCab*smoothstep(2.3,.25,length(P-cameraPosition));dif+=dc*vec3(.62,.8,1.)*cb*(.45+.55*max(0.,dot(N,normalize(vec3(0.,.35,0.)+cameraPosition-P))));}
 vec2 g=(P.xz-uGrid.xy)/uGrid.z;if(g.x<0.||g.y<0.||g.x>=64.||g.y>=64.)return;ivec2 c=ivec2(g);
 for(int k=0;k<2;k++){vec4 id=texelFetch(tGrid,c+ivec2(k*64,0),0)*255.;for(int i=0;i<4;i++){int q=int(id[i]+.5)-1;if(q<0)return;
  vec4 a=texelFetch(tLamp,ivec2(q,0),0),b=texelFetch(tLamp,ivec2(q,1),0);vec3 L=a.xyz-P;float d2=dot(L,L),d=sqrt(d2);if(d>a.w)continue;L/=d;
  float x=d2/(a.w*a.w),at=(1.-x*x);at=at*at/(d2+.6);float om=step(1.5,b.w);at*=mix(max(smoothstep(-.02,.5,L.y),.13*uIn),1.,om)*flick(fract(b.w));
  at*=mix(1.,1.-smoothstep(16.,34.,length(a.xz-uPlayer.xz)),uFollow)*LAMPK(a.xz,P.xz,q);
  float nl=dot(N,L);nl=max(mix(nl,nl*.8+.2,om*.6),0.);if(nl<=0.)continue;vec3 E=b.rgb*at*nl*uLampK;dif+=E*dc*.3183;
  vec3 h=normalize(L-V);float al=max(rough*rough,.012),nh=max(dot(N,h),0.),t=nh*nh*(al*al-1.)+1.;float D=al*al/(3.1416*t*t),kk=al*.5+.01,nv=max(-dot(N,V),.05);
  spe+=E*sc*min(D*.25/((nl*(1.-kk)+kk)*(nv*(1.-kk)+kk)),24.);}}}
`;

/** 실내에서는 둘레 빛이 벽 색에 너무 물들지 않게 한다. */
const AMB = `#include <lights_fragment_maps>\nif(uIn>.5)irradiance=mix(vec3(dot(irradiance,vec3(.3,.6,.1))),irradiance,.55)*1.4;`;
export const KIT = LAMP + /* glsl */ `
uniform mediump sampler2DArray tA,tN;uniform float uSize[${n}];
uniform sampler2D tMirror;uniform mat4 uMirrorM;uniform float uMirrorOn,uCut,uMirrorY,uCaus;
varying vec3 vW,vGN;
vec3 sN;float sR,sAO,sM;vec3 sE;
/** 재질 한 장을 읽는다. uv 는 미터, T 는 오른쪽, B 는 위쪽 */
vec3 layer(int l,vec2 uv,vec3 T,vec3 B,vec3 N,float bump){
 vec2 q=vec2(uv.x,-uv.y)/uSize[l];
 vec4 a=texture(tA,vec3(q,float(l))),b=texture(tN,vec3(q,float(l)));
 vec2 nn=(b.xy*2.-1.)*bump;sN=normalize(T*nn.x+B*nn.y+N*sqrt(max(1.-dot(nn,nn),.05)));sR=b.z;sAO=b.w;return a.rgb;}
void frameOf(vec3 N,out vec3 T,out vec3 B,out vec2 uv){
 if(abs(N.y)>.72){T=vec3(1,0,0);B=vec3(0,0,-1);uv=vec2(vW.x,-vW.z);}
 else{T=normalize(cross(vec3(0,1,0),N));B=normalize(cross(N,T));uv=vec2(dot(vW,T),vW.y);}}
/** 젖은 바닥에 비친 풍경. 거칠수록 세로로 길게 번진다. */
vec3 mirror(vec3 n,float r){
 vec4 p=uMirrorM*vec4(vW.x,uMirrorY,vW.z,1.);vec2 uv=p.xy/p.w+n.xz*vec2(.05,.10);
 float d=length(vW-cameraPosition),s=r*.12*(1.+4./max(d,1.));vec3 c=vec3(0.);float w=0.;
 for(int i=-3;i<=3;i++){float k=exp(-float(i*i)*.16);c+=min(textureLod(tMirror,uv+vec2(0.,float(i)*s*.3),r*5.).rgb,vec3(6.))*k;w+=k;}
 return c/w;}
/** 유리와 차 도장에 비치는 거리: 하늘, 구름, 건너편 건물과 켜진 창. P 는 자리, R 은 튕긴 시선 */
vec3 street(vec3 P,vec3 R,float fine){
 float h=max(length(R.xz),.001);vec2 a=R.xz/h;float y=max(R.y,0.);vec3 sky=mix(skyHor(R),uTop,smoothstep(0.,.6,y));
 vec2 q=R.xz/(y+.16);float cl=vnoise(q*1.1+uTime*.004)*.6+vnoise(q*2.7+5.)*.3+vnoise(q*6.3)*.1;sky=mix(sky,mix(uHor,uSunCol,.35)*(1.15-.9*uNight),smoothstep(.48,.78,cl)*.55*smoothstep(.02,.2,y));
 float W=17.,s=atan(a.y,a.x)*W*1.5+dot(P.xz,vec2(-a.y,a.x)),Y=P.y+R.y/h*W;float b=floor(s/13.),k=h11(b*.37+3.1),H=7.+21.*k*k+6.*h11(b*.71);
 float sf=mix(1.6,.3,fine),in1=smoothstep(sf,-sf,Y-H);if(in1<=0.)return sky;
 vec3 am=(uHor*.42+uTop*.3)*uAmb+uSunCol*.10*(1.-uNight);vec3 wall=mix(vec3(.50,.48,.43),vec3(.36,.24,.19),step(.72,h11(b*.53)))*am*(.75+.4*k);
 vec2 g=vec2(s/2.6,Y/3.1),c=floor(g),f=fract(g);float aw=clamp(fwidth(s)*.5,.03,.5),win=smoothstep(.16-aw,.16+aw,f.x)*smoothstep(.84+aw,.84-aw,f.x)*smoothstep(.28,.34,f.y)*smoothstep(.84,.78,f.y);
 vec3 gl=mix(vec3(.05,.06,.065)*am*1.5,vec3(1.,.72,.42)*.55,uNight*step(.86,h21(c+b*7.)));wall=mix(wall,gl,mix(.42,win,fine)*step(0.,Y));
 if(Y<0.)wall=vec3(.11,.11,.105)*am*1.2;float e=smoothstep(.03,.0,min(fract(s/13.),1.-fract(s/13.)));wall*=1.-.5*e*fine;
 return mix(sky,mix(wall,skyHor(R),.22),in1);}
/** 물결에 꺾인 빛 */
float ripple(vec2 u){vec2 p=mod(u*6.2832,6.2832)-250.,i=p;float c=1.,T=uTime*.45;for(int n=0;n<4;n++){float t=T*(1.-3.5/float(n+1));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}c=1.17-pow(c/4.,1.4);return min(pow(abs(c),8.),1.6);}
vec3 wave(vec3 n){float up=smoothstep(uMirrorY+4.6,uMirrorY,vW.y),dn=step(vW.y,uMirrorY);vec2 u=abs(n.y)>.6?vW.xz:vec2(dot(vW.xz,vec2(n.z,-n.x)),vW.y*.8);return vec3(.75,1.,.92)*uCaus*(dn*ripple(vW.xz*.16+vW.y*.05)*.9+(1.-dn)*ripple(u*.11)*(.10+.32*up*up));}
`;

/** 쌓인 눈: 위를 보는 면부터 덮인다. 집 안에는 쌓이지 않는다. */
const SNOW = () => /* glsl */ `
vec3 snowLump(vec2 p){mat2 A=mat2(.8,-.6,.6,.8),B=mat2(.6,.8,-.8,.6);vec2 q=A*p;vec3 a=vnoised(q*.62),b=vnoised(B*p*1.45+3.),c=vnoised(q*3.7+9.);return vec3(a.x+.42*b.x+.16*c.x,(a.yz*.62+c.yz*.45)*A+b.yz*.61*B);}
float snowAt(vec3 w,vec3 n,float k){if(uSnow<.002||uIn>.5)return 0.;float up=smoothstep(.42,.78,n.y);if(up<=0.)return 0.;
 vec2 p=mat2(.8,-.6,.6,.8)*w.xz;float q=vnoise(p*.29)*.62+vnoise(p*1.3+w.y)*.28+vnoise(p*4.7+w.zx*.6)*.10,s=up*smoothstep(q-.08,q+.24,uSnow*k);${TOP.on ? "if(w.y<2.7)s*=1.-smoothstep(.25,.6,ft(w.xz));" : ""}return s;}
void snowOn(vec3 w,vec3 n,float s,inout vec3 c,inout vec3 N,inout float r){
 vec2 p=w.xz;vec3 u=snowLump(p);float a=u.x*.63,b=vnoise(p*31.);vec3 g=vec3(-u.y*.12,.62,-u.z*.12)+vec3(vnoise(p*17.)-.5,0.,vnoise(p.yx*17.+7.)-.5)*.045;
 c=mix(c,${TOP.on ? "vec3(.79,.82,.865)" : "vec3(.97,.89,.805)"}*(.86+.14*a)*(.95+.07*b),s);N=normalize(mix(N,normalize(mix(n,normalize(g),step(.9,n.y))),s));r=mix(r,mix(.82,.12,step(.992,h21(floor(p*46.)))),s);}
`;

/** three 의 물리 재질에 우리 표면 계산을 끼워 넣는다. body 는 diffuseColor.rgb, sN, sR, sAO, sM, sE 를 정한다. */
export function kitMaterial({ uniforms2 = {}, bld = false, snow = 1, ...o }, { vHead = "", vBody = "", vMove = "", fHead = "", body, end = "" }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, K, TOP.u, uniforms2);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW,vGN;${vHead}`)
      .replace("#include <fog_vertex>", `mat4 kM=modelMatrix;\n#ifdef USE_INSTANCING\nkM=modelMatrix*instanceMatrix;\n#endif\nvW=(kM*vec4(transformed,1.)).xyz;vGN=normalize(mat3(kM)*objectNormal);${vBody}`);
    if (vMove) s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvec3 kP=position;moveBody(kP,objectNormal);").replace("#include <begin_vertex>", "vec3 transformed=kP;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${LK()}\n${common}\n${KIT}\n${TOP.on ? TOP.head : ""}\n${SNOW()}\n${fHead}`)
      .replace("#include <map_fragment>", `if(vW.y>uCut)discard;${TOP.on ? `if(topCut(vW,${bld ? 1 : 0}))discard;` : ""}sN=normalize(vGN);sR=.8;sAO=1.;sM=0.;sE=vec3(0.);\n${body}\n${snow ? `{float kS=snowAt(vW,normalize(vGN),${snow.toFixed(2)});if(kS>.002){snowOn(vW,normalize(vGN),kS,diffuseColor.rgb,sN,sR);sAO=mix(sAO,1.,kS*.7);sM*=1.-kS;sE*=1.-kS;}}` : ""}`)
      .replace("#include <color_fragment>", "")
      .replace("#include <roughnessmap_fragment>", "vec3 kNx=dFdx(sN),kNy=dFdy(sN);float kR=clamp(sR+fwidth(sR)*.9,.03,1.),kV=min(.16,.3*(dot(kNx,kNx)+dot(kNy,kNy)));float roughnessFactor=pow(min(1.,kR*kR*kR*kR+kV),.25);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor=sM;")
      .replace("#include <normal_fragment_maps>", "normal=normalize((viewMatrix*vec4(sN,0.)).xyz);")
      .replace("#include <emissivemap_fragment>", `totalEmissiveRadiance+=sE${TOP.on ? "*topOn(vW.xz)" : ""};if(uCaus>0.)totalEmissiveRadiance+=diffuseColor.rgb*wave(normalize(vGN));`)
      .replace("#include <lights_fragment_maps>", AMB)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(7.));lampSum(vW,sN,normalize(vW-cameraPosition),material.roughness,material.diffuseContribution,material.specularColorBlended,reflectedLight.directDiffuse,reflectedLight.directSpecular);" + (TOP.on ? "topLight(vW,sN,normalize(vW-cameraPosition),material.roughness,material.diffuseContribution,material.specularColorBlended,reflectedLight.directDiffuse,reflectedLight.directSpecular);" : ""))
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse*=sAO;reflectedLight.indirectSpecular*=sAO;reflectedLight.directDiffuse*=mix(1.,sAO,.5);")
      .replace("#include <opaque_fragment>", `${end}\n#include <opaque_fragment>\ngl_FragColor.rgb=fogged(gl_FragColor.rgb,vW);${TOP.on ? `gl_FragColor.rgb=topEnd(gl_FragColor.rgb,vW,${bld ? 1 : 0});` : ""}`);
  };
  m.customProgramCacheKey = () => body + end + fHead + vMove + bld + snow;
  return m;
}
/** 내려받은 모형도 같은 안개를 쓰게 한다. */
const dot1 = (r, g, b, sr) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (sr) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const WHITE = dot1(255, 255, 255, true), ONE = dot1(255, 255, 255), FLAT = dot1(128, 128, 255);
export function kitModel(m) {
  // 모형마다 셰이더가 달라지지 않게 빈 그림을 채워 넣는다. 준비 시간이 크게 준다.
  m.map ||= WHITE; m.normalMap ||= FLAT; m.roughnessMap ||= ONE; m.metalnessMap ||= ONE; m.side = THREE.DoubleSide; m.forceSinglePass = true;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, K, TOP.u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <fog_vertex>", "mat4 kM=modelMatrix;\n#ifdef USE_INSTANCING\nkM=modelMatrix*instanceMatrix;\n#endif\nvW=(kM*vec4(transformed,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${LK()}\n${common}\n${LAMP}\nvarying vec3 vW;uniform float uCut,uBiteN;uniform vec4 uBite[2];uniform vec3 uBiteC;\n${TOP.on ? TOP.head : ""}\n${SNOW()}`).replace("#include <lights_fragment_maps>", AMB).replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nlampSum(vW,normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(vW-cameraPosition),material.roughness,material.diffuseContribution,material.specularColorBlended,reflectedLight.directDiffuse,reflectedLight.directSpecular);" + (TOP.on ? "topLight(vW,normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(vW-cameraPosition),material.roughness,material.diffuseContribution,material.specularColorBlended,reflectedLight.directDiffuse,reflectedLight.directSpecular);" : "")).replace("#include <map_fragment>", `if(vW.y>uCut)discard;${TOP.on ? "if(topCut(vW,2))discard;" : ""}\n#include <map_fragment>\nif(uBiteN>.5){for(int i=0;i<2;i++){if(float(i)>=uBiteN)break;float q=distance(vW,uBite[i].xyz)+(vnoise(vW.xy*420.)+vnoise(vW.zy*310.)-1.)*.0035;if(q<uBite[i].w){discard;}if(!gl_FrontFacing&&q<uBite[i].w+.14){diffuseColor.rgb=uBiteC*(.72+.5*vnoise(vW.xy*900.)*vnoise(vW.zy*700.+3.));}}}`).replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif(uSnow>.002){vec3 kWn=normalize((vec4(normal,0.)*viewMatrix).xyz);float kS=snowAt(vW,kWn,.62);if(kS>.002){float kR=roughnessFactor;snowOn(vW,kWn,kS,diffuseColor.rgb,kWn,kR);roughnessFactor=kR;metalnessFactor*=1.-kS;normal=normalize((viewMatrix*vec4(kWn,0.)).xyz);}}").replace("#include <opaque_fragment>", `#include <opaque_fragment>\ngl_FragColor.rgb=fogged(gl_FragColor.rgb,vW);${TOP.on ? "gl_FragColor.rgb=topEnd(gl_FragColor.rgb,vW,2);" : ""}`);
  };
  m.customProgramCacheKey = () => "kitmodel";
  return m;
}

/** 상자, 기둥, 물건. aMat = (재질 번호 또는 -1, 거칠기), 1보다 큰 거칠기는 금속 */
const SOLID = {
  vHead: "attribute vec3 color;attribute float aEmi;attribute vec2 aMat;varying vec3 vC;varying float vE;flat varying vec2 vM;",
  vBody: "vC=color;vE=aEmi;vM=aMat;",
  fHead: "varying vec3 vC;varying float vE;flat varying vec2 vM;",
  body: /* glsl */ `
 vec3 kNn=normalize(vGN),kT,kB;vec2 kUv;frameOf(kNn,kT,kB,kUv);
 if(vE<0.){float q=vnoise(vW.xz*5.+vW.y*3.)*.6+vnoise(vW.xy*11.+vW.z*7.)*.5;diffuseColor.rgb=vC*(.45+q);sR=.9;sN=kNn;}
 else if(vM.x>=0.){diffuseColor.rgb=layer(int(vM.x+.5),kUv,kT,kB,kNn,1.)*vC;sR=clamp(sR*vM.y,.04,1.);}
 else{float m=step(1.,vM.y);float r=m>.5?vM.y-1.:vM.y;
  vec3 g=layer(6,kUv*1.7,kT,kB,kNn,.12);float gr=g.r/.24;float st=texture(tA,vec3(kUv*vec2(.9,.07),6.)).r/.24;
  diffuseColor.rgb=vC*mix(1.,gr*st,.55);sR=clamp(r*mix(1.,gr,.5),.05,1.);sAO=1.;sM=m;}
 sE=vC*max(vE,0.)*mix(.35,1.,max(uNight,uIn))*1.6;
 if(vM.x<-1.5){float g=vnoise(vec2(kUv.x*5.,kUv.y*2.2)+floor(vW.x)*3.)*.5+vnoise(kUv*vec2(1.6,.7)+9.)*.5;float band=smoothstep(.55,.2,abs(fract(kUv.y*.42)-.5));sE*=(.25+1.1*g*g)*(.45+.55*band);diffuseColor.rgb=vC*.25;sR=.18;sM=0.;}`,
};
export const solidMat = kitMaterial({ side: THREE.DoubleSide }, SOLID);
/** 건물에 붙은 것. 위에서 볼 때 길을 가리지 않게 잘린다. */
export const solidBld = kitMaterial({ side: THREE.DoubleSide, bld: true }, SOLID);
/** 뼈대 없이 움직이는 몸. moveBody(p, n) 을 넘긴다. */
export const movingMat = (o, v) => kitMaterial({ side: THREE.DoubleSide, ...o }, { ...SOLID, ...v, vHead: SOLID.vHead + (v.vHead || ""), vBody: SOLID.vBody + (v.vBody || ""), fHead: SOLID.fHead + (v.fHead || ""), body: SOLID.body + (v.body || "") });

/** 유리판 */
export const glassMat = kitMaterial({ snow: 0, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }, {
  vHead: "attribute vec3 color;varying vec3 vC;", vBody: "vC=color;", fHead: "varying vec3 vC;",
  body: `vec3 kv=normalize(vW-cameraPosition);if(dot(sN,kv)>0.)sN=-sN;float kf=pow(1.-max(-dot(sN,kv),0.),4.),kd=vnoise(vW.xz*2.+vW.y*3.)*.6+vnoise(vW.xz*13.+vW.y*11.)*.4;kd=smoothstep(.45,.95,kd)*.35+smoothstep(1.,.3,vW.y)*.16;diffuseColor=vec4(mix(vC*.05,vec3(.22,.22,.2),kd),clamp(.16+kd*.6+kf*.75,0.,.95));sR=.05+kd*.5;`,
});

/** 간판. 밤에는 스스로 빛난다. */
const signKit = (o, u) => kitMaterial({ side: THREE.DoubleSide, bld: true, uniforms2: u, ...o }, {
  vHead: "attribute vec2 aUv;attribute float aLit;varying vec2 vU;flat varying float vL;", vBody: "vU=aUv;vL=aLit;", fHead: "uniform sampler2D tSign;varying vec2 vU;flat varying float vL;",
  body: `vec3 t=texture2D(tSign,vU).rgb;float q=vnoise(vW.xz*3.+vW.y*4.);diffuseColor.rgb=t*(.55+.3*q);sR=.38;sN=normalize(vGN);if(dot(sN,vW-cameraPosition)>0.)sN=-sN;
 float fl=vL<0.?-vL:vL>1.2?.9*(.4+.6*step(.16,h11(floor(uTime*10.)+vL*57.))):vL;float lm=dot(t,vec3(.3,.6,.1));sE=t*fl*SIGNK(vW.xz,vL)*mix(.06,mix(.75,1.9,smoothstep(.35,.9,lm)),uNight);`,
});
export const signMat = signKit();
/** 그 칸에만 쓰는 간판 그림 */
export const signWith = tex => signKit({}, { tSign: { value: tex } });

/** 카메라 뒤집어 한 번 더 그린다. 바닥(레이어 1)은 빼고. */
export class Mirror {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(0); K.tMirror.value = this.rt.texture;
    this.flip = new THREE.Matrix4().makeScale(1, -1, 1);
  }
  size(w, h) { this.rt.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); }
  render(renderer, scene, cam) {
    const c = this.cam; this.flip.makeScale(1, -1, 1).setPosition(0, 2 * K.uMirrorY.value, 0); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    // 카메라를 바닥 아래로 뒤집는다. 좌우가 뒤집히지 않게 x 축도 함께 뒤집어 오른손 좌표를 지킨다.
    c.matrixWorld.copy(cam.matrixWorld).premultiply(this.flip).multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
    K.uMirrorM.value.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const su = renderer.shadowMap.autoUpdate, on = K.uMirrorOn.value; renderer.shadowMap.autoUpdate = false; K.uMirrorOn.value = 0; K.tMirror.value = null;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = su; K.uMirrorOn.value = on; K.tMirror.value = this.rt.texture;
  }
}
