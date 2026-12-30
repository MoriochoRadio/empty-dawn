import * as THREE from "three";

/** 바깥 세계의 모든 재질이 함께 쓰는 값 */
export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uTop: { value: new THREE.Color() },
  uHor: { value: new THREE.Color() },
  uAmb: { value: 1 },
  uDens: { value: 0.006 },
  uSun: { value: new THREE.Vector3(0.6, 0.4, -0.7).normalize() },
  uSunCol: { value: new THREE.Color("#ffd9b0") },
  uMoon: { value: new THREE.Vector3(0.3, 0.45, -0.8).normalize() },
  uMoon2: { value: 0 },
  uPlayer: { value: new THREE.Vector3() },
  /** 1이면 가로등이 플레이어 둘레만 켜진다 */
  uFollow: { value: 0 },
  uBase: { value: new THREE.Vector4(-1, -1, -1, -1) },
  uWet: { value: 0 },
};

const common = /* glsl */ `
uniform float uTime,uNight,uAmb,uDens,uFollow,uWet,uMoon2;
uniform vec3 uTop,uHor,uSun,uSunCol,uMoon,uPlayer;
uniform vec4 uBase;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 skyHor(vec3 d){
 float s=pow(max(dot(normalize(vec3(d.x,0.,d.z)+1e-5),normalize(vec3(uSun.x,0.,uSun.z))),0.),4.);
 float m=pow(max(dot(normalize(vec3(d.x,0.,d.z)+1e-5),normalize(vec3(uMoon.x,0.,uMoon.z))),0.),6.);
 return mix(uHor,uSunCol,s*.45*(1.-uNight))+vec3(.05,.09,.1)*m*uNight;}
vec3 fogged(vec3 c,vec3 w){
 vec3 v=w-cameraPosition;float d=length(v);
 float f=1.-exp(-pow(d*uDens,1.5));
 f*=mix(1.,.72,smoothstep(12.,90.,w.y));
 return mix(c,skyHor(v/d),clamp(f,0.,1.));}
vec3 light(vec3 n){
 float up=n.y*.5+.5;
 vec3 a=mix(uHor*.55,uTop*1.15+.04,up)*uAmb;
 a+=uSunCol*max(dot(n,uSun),0.)*.55*(1.-uNight)*uAmb;
 a+=vec3(.35,.5,.55)*max(dot(n,uMoon),0.)*.22*uNight;
 return a;}
`;

const vert = (attrs, body) => /* glsl */ `
${attrs}
varying vec3 vW,vN;
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 vN=normalize(mat3(modelMatrix)*normal);
 ${body}
 vW=w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;
}`;

const make = (o, vs, fs) =>
  new THREE.ShaderMaterial({
    uniforms: { ...U, ...(o.uniforms || {}) },
    vertexShader: vs,
    fragmentShader: common + "varying vec3 vW,vN;\n" + fs,
    ...o,
    ...{ uniforms: { ...U, ...(o.uniforms || {}) } },
  });

export const propMat = make(
  { side: THREE.DoubleSide },
  vert("attribute vec3 color;attribute float aEmi;varying vec3 vC;varying float vE;", "vC=color;vE=aEmi;"),
  `varying vec3 vC;varying float vE;
void main(){
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
 float e=vE>0.?vE*mix(.25,1.,uNight):0.;
 vec3 k=vC;if(vE<0.){float q=vnoise(vW.xz*5.+vW.y*3.)*.6+vnoise(vW.xy*11.+vW.z*7.)*.5;k*=.5+q*.95;}
 vec3 c=k*light(n)+k*e;
 gl_FragColor=vec4(fogged(c,vW),1.);
}`
);

export const buildingMat = make(
  {},
  vert("attribute vec3 color;attribute vec2 aUv;attribute vec4 aData;varying vec3 vC;varying vec2 vU;flat varying vec4 vD;", "vC=color;vU=aUv;vD=aData;"),
  `varying vec3 vC;varying vec2 vU;flat varying vec4 vD;
float band(float a,float b,float x,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
void main(){
 vec3 n=normalize(vN);
 float seed=vD.x,H=vD.y,style=vD.z,shop=vD.w;
 vec3 lit=light(n);
 vec3 col=vC;vec3 glow=vec3(0.);
 float d=length(vW-cameraPosition);
 if(n.y>.5||vU.x<0.){
  col*=n.y>.5?.55:.92;
  col*=.9+.1*vnoise(vW.xz*.7+vW.y);
  col*=lit;
 }else{
  float fh=3.2;float ww=style<.5?2.8:style<1.5?3.8:1.7;
  vec2 c=vec2(floor(vU.x/ww),floor(vU.y/fh)),f=fract(vec2(vU.x/ww,vU.y/fh));
  vec2 fw=min(fwidth(vec2(vU.x/ww,vU.y/fh)),.5)+.004;
  float r=h21(c+seed*917.),r2=h21(c.yx+seed*311.);
  float ax=style<.5?.27:style<1.5?.1:.05,bx=style<.5?.73:style<1.5?.9:.95;
  float ay=style<.5?.34:style<1.5?.3:.14,by=style<.5?.8:style<1.5?.86:.93;
  float w=band(ax,bx,f.x,fw.x)*band(ay,by,f.y,fw.y);
  float top=step(vU.y,H-.9);
  float mid=1.-smoothstep(.0,fw.x+.012,abs(f.x-.5)-.006);
  // 벽: 얼룩, 층 사이 띠, 빗물 자국
  float stain=vnoise(vec2(vU.x*.35+seed*50.,vU.y*.09))*.5+vnoise(vec2(vU.x*2.2,vU.y*.25)+seed*9.)*.25;
  col*=.72+.4*stain;
  if(style<.5){vec2 b=vec2(vU.x*4.+step(.5,fract(vU.y*6.))*.5,vU.y*12.);float g=min(step(.09,fract(b.x)),step(.16,fract(b.y)));col*=mix(1.,.86+.14*g,exp(-d*.06));}
  if(style>.5&&style<1.5){float rail=band(.0,.28,f.y,fw.y);col*=1.-.16*rail;}
  vec3 glass=mix(uTop,uHor,.35+.3*r2)*(.35+.25*uAmb)+.01;
  vec3 warm=r2<.55?vec3(1.,.72,.4):r2<.82?vec3(.85,.95,.8):vec3(.45,.85,.95);
  float isBase=0.;
  for(int i=0;i<4;i++){if(abs(uBase[i]-seed)<1e-5)isBase=1.;}
  float p=.055;
  float on=step(1.-p,r)*uNight;
  float curtain=.55+.45*step(r2*.8,f.x)*step(f.x,1.-h11(r*77.)*.5);
  if(isBase>.5){on=step(.45,r)*max(uNight,.25);warm=vec3(1.,.66,.32);}
  float blink=r>.985?step(.35,fract(uTime*.07+r2))*(.8+.2*sin(uTime*9.)):1.;
  vec3 win=glass*(1.-.55*mid)+warm*on*curtain*blink*1.25;
  if(shop>.5&&c.y<.5){
   // 1층 가게: 유리, 셔터, 켜진 채 남은 가게
   float sw=band(.03,.97,f.x,fw.x)*step(f.y,.86);
   float closed=step(.62,r);
   float sh=.75+.25*step(.5,fract(vU.y*7.));
   vec3 shut=vec3(.34,.36,.35)*sh*lit;
   float open=step(r,.2);
   vec3 inn=mix(vec3(1.,.86,.62),vec3(.78,.95,.92),step(.5,r2))*(.35+.65*smoothstep(.0,.9,f.y))*(.62+.38*step(.3,fract(vU.x*.9+r*9.)));
   // 유리 너머 진열대가 비친다.
   float sh2=fract(f.y*4.6),bx2=h21(vec2(floor(vU.x*5.5),floor(f.y*4.6))+r*40.);
   inn*=step(.72,f.y)>.5?1.:mix(1.,.28+.5*bx2,step(sh2,.25+.6*bx2)*step(.12,fract(vU.x*5.5)));inn*=1.-.6*step(.93,sh2)*step(f.y,.72);
   vec3 g2=glass*.8+inn*open*mix(.18,.95,uNight);
   vec3 s=mix(g2,shut,closed);
   col=mix(col*lit,s,sw);
  }else col=mix(col*lit,win,w*top);
  col*=mix(.7,1.,smoothstep(0.,2.5,vU.y));
 }
 gl_FragColor=vec4(fogged(col,vW),1.);
}`
);

export const roadMat = make(
  { side: THREE.DoubleSide },
  vert("attribute vec2 aUv;attribute vec2 aData;varying vec2 vU;flat varying vec2 vD;", "vU=aUv;vD=aData;"),
  `varying vec2 vU;flat varying vec2 vD;
void main(){
 float w=vD.x,k=vD.y;float e=w*.5-abs(vU.x);
 float n=vnoise(vW.xz*3.)*.5+vnoise(vW.xz*.18)*.7;
 vec3 c=k<.5?vec3(.33,.32,.29):vec3(.115,.125,.13);
 c*=.65+.5*n;
 float near=exp(-length(vW-cameraPosition)*.09);
 c*=1.+(vnoise(vW.xz*42.)-.5)*.55*near;
 float cr=abs(vnoise(vW.xz*.6)-.5)+.02*vnoise(vW.xz*9.);c*=1.-.35*(1.-smoothstep(.0,.014,cr))*near;
 float aa=fwidth(vU.x)+.01;
 if(k>.5){
  float edge=1.-smoothstep(.06,.06+aa,abs(e-.45));
  float dash=step(fract(vU.y/8.),.45);
  float cen=1.-smoothstep(.07,.07+aa,abs(abs(vU.x)-.14));
  float lane=0.;
  if(w>12.)lane=(1.-smoothstep(.06,.06+aa,abs(abs(vU.x)-w*.25)))*dash;
  float wear=.55+.45*vnoise(vW.xz*1.7);
  c=mix(c,vec3(.72,.73,.7),max(edge*step(8.,w),lane)*wear*.8);
  if(k>1.5)c=mix(c,vec3(.8,.58,.16),cen*wear*.9);
 }
 vec3 v=normalize(vW-cameraPosition);
 vec3 col=c*light(vec3(0,1,0));
 float fr=pow(1.-max(-v.y,0.),5.);
 float pud=smoothstep(.62,.78,vnoise(vW.xz*.23+7.))*(.5+uWet);
 col=mix(col,skyHor(vec3(v.x,.1,v.z)),fr*(.16+pud*.6));
 gl_FragColor=vec4(fogged(col,vW),1.);
}`
);

export const groundMat = make(
  {},
  vert("", ""),
  `uniform vec2 uOff;
void main(){
 vec2 p=vW.xz+uOff;float d=length(vW-cameraPosition);
 float n=vnoise(p*.05)*.6+vnoise(p*.9)*.3;
 vec3 c=vec3(.24,.245,.23)*(.6+.55*n);
 vec2 g=abs(fract(p/1.2)-.5);float l=smoothstep(.47,.5,max(g.x,g.y));
 c*=1.-.22*l*exp(-d*.05);
 vec3 v=normalize(vW-cameraPosition);
 vec3 col=c*light(vec3(0,1,0));
 col=mix(col,skyHor(v),pow(1.-max(-v.y,0.),5.)*(.12+uWet*.4));
 gl_FragColor=vec4(fogged(col,vW),1.);
}`
);
groundMat.uniforms.uOff = { value: new THREE.Vector2() };

/** 숲·공원·논 같은 땅 */
export const landMat = make(
  { side: THREE.DoubleSide },
  vert("attribute vec3 color;varying vec3 vC;", "vC=color;"),
  `varying vec3 vC;void main(){
 float n=vnoise(vW.xz*1.6)*.5+vnoise(vW.xz*.11);
 gl_FragColor=vec4(fogged(vC*(.55+.5*n)*light(vec3(0,1,0)),vW),1.);}`
);

export const waterMat = make(
  { side: THREE.DoubleSide, transparent: true, uniforms: { uAlpha: { value: 1 } } },
  vert("", ""),
  `uniform float uAlpha;
void main(){
 vec2 p=vW.xz;float t=uTime*.35;
 float a=vnoise(p*.35+vec2(t,t*.6))+vnoise(p*1.1-vec2(t*.8,t))*.5;
 float b=vnoise(p*.35+vec2(9.-t*.7,t))+vnoise(p*1.2+vec2(t,-t))*.5;
 vec3 n=normalize(vec3((a-.75)*.16,1.,(b-.75)*.16));
 vec3 v=normalize(vW-cameraPosition);
 vec3 r=reflect(v,n);r.y=abs(r.y);
 vec3 sky=mix(skyHor(r),uTop,smoothstep(0.,.6,r.y));
 float fr=.12+.88*pow(1.-max(dot(-v,n),0.),4.);
 vec3 deep=mix(vec3(.05,.13,.14),uTop*.5,.4)*uAmb+vec3(.0,.02,.025);
 vec3 c=mix(deep,sky,fr);
 c+=vec3(.9,1.,.95)*pow(max(dot(r,uMoon),0.),260.)*1.6*uNight;
 c+=uSunCol*pow(max(dot(r,uSun),0.),200.)*1.1*(1.-uNight);
 // 발밑에서 번지는 동그란 물결
 float pd=length(p-uPlayer.xz);
 c+=.10*smoothstep(.9,1.,sin(pd*5.-uTime*4.))*exp(-pd*.55);
 gl_FragColor=vec4(fogged(c,vW),mix(uAlpha,1.,fr*.6));
}`
);

export const signMat = make(
  { side: THREE.DoubleSide, uniforms: { uMap: { value: null } } },
  vert("attribute vec2 aUv;attribute float aLit;varying vec2 vU;flat varying float vL;", "vU=aUv;vL=aLit;"),
  `uniform sampler2D uMap;varying vec2 vU;flat varying float vL;
void main(){
 vec3 t=texture2D(uMap,vU).rgb;
 float fl=vL>1.?(.55+.45*step(.12,fract(sin(floor(uTime*11.)*12.98+vL*78.)*437.))):vL;
 vec3 c=t*light(normalize(vN))*.95+t*fl*mix(.12,1.25,uNight);
 gl_FragColor=vec4(fogged(c,vW),1.);
}`
);

/** 가로등 아래 번진 빛. 바닥에 얹는다. */
export const poolMat = make(
  { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
  vert("attribute vec2 aUv;attribute vec4 aData;varying vec2 vU;flat varying vec4 vD;varying float vF;uniform vec3 uPlayer;uniform float uFollow;", "vU=aUv;vD=aData;vec3 ctr=(modelMatrix*vec4(aData.x,0.,aData.y,1.)).xyz;vF=mix(1.,1.-smoothstep(16.,34.,length(ctr.xz-uPlayer.xz)),uFollow);"),
  `varying vec2 vU;flat varying vec4 vD;varying float vF;
void main(){
 float r=length(vU);float a=pow(max(1.-r,0.),2.2);
 float f=vD.w>.93?(.4+.6*step(.2,h11(floor(uTime*8.)+vD.w*99.))):1.;
 vec3 c=vD.z<.5?vec3(1.,.62,.28):vD.z<1.5?vec3(.62,.92,.95):vec3(1.,.86,.66);
 float d=length(vW-cameraPosition);
 gl_FragColor=vec4(c*a*f*vF*uNight*.5*exp(-d*.012),1.);
}`
);

/** 등불의 번짐. 화면 쪽을 보는 둥근 점 */
export const glowMat = new THREE.ShaderMaterial({
  uniforms: U,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 color;attribute vec2 aData;uniform vec3 uPlayer;uniform float uFollow,uNight,uTime;varying vec3 vC;varying float vA;
void main(){vec4 w=modelMatrix*vec4(position,1.);vec4 m=viewMatrix*w;float d=-m.z;
 float f=mix(1.,1.-smoothstep(16.,34.,length(w.xz-uPlayer.xz)),uFollow);
 float bl=aData.y>.93?(.4+.6*step(.2,fract(sin(floor(uTime*8.)*12.98+aData.y*78.)*437.))):1.;
 vC=color;vA=uNight*f*bl*exp(-d*.006);
 gl_Position=projectionMatrix*m;gl_PointSize=min(aData.x*620./max(d,1.),420.);}`,
  fragmentShader: `varying vec3 vC;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;
 float a=pow(max(1.-r,0.),2.6)*.55+smoothstep(.13,.05,r)*.9;gl_FragColor=vec4(vC*a*vA,1.);}`,
});

export const skyMat = new THREE.ShaderMaterial({
  uniforms: U,
  side: THREE.BackSide,
  depthWrite: false,
  depthTest: false,
  vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:
    common +
    `varying vec3 vD;
float ridge(float a,float s,float o){return vnoise(vec2(a*s,o))*.6+vnoise(vec2(a*s*2.7,o+4.))*.28+vnoise(vec2(a*s*7.,o+9.))*.12;}
vec3 moon(vec3 d,vec3 m,float rad,vec3 tint,vec3 col){
 float a=acos(clamp(dot(d,m),-1.,1.));
 vec3 r=normalize(cross(m,vec3(0,1,0))),u=cross(r,m);vec2 q=vec2(dot(d,r),dot(d,u))/rad;
 float disc=1.-smoothstep(.97,1.,a/rad);
 float s=.86+.14*vnoise(q*2.3+3.)-.16*smoothstep(.45,.75,vnoise(q*1.5+8.));
 col=mix(col,tint*s*(.92+.08*sqrt(max(1.-dot(q,q),0.))),disc);
 col+=tint*.20*exp(-max(a-rad,0.)*7.)*(1.-disc);return col;}
void main(){
 vec3 d=normalize(vD);float y=max(d.y,0.);
 vec3 c=mix(skyHor(d),uTop,pow(smoothstep(0.,.75,y),.62));
 // 얇게 흐르는 구름
 vec2 cp=d.xz/(d.y+.22);float cl=vnoise(cp*1.1+uTime*.006)*.6+vnoise(cp*2.9-uTime*.009)*.3+vnoise(cp*7.)*.1;
 c=mix(c,skyHor(d)*1.08+.015,smoothstep(.45,.85,cl)*smoothstep(.02,.3,d.y)*.42);
 // 별
 vec3 sq=d*95.,sp=floor(sq);float st=h21(sp.xy+sp.z*17.);
 float sr=length(fract(sq)-.5);
 c+=vec3(.8,.95,1.)*step(.988,st)*smoothstep(.17,.03,sr)*1.5*smoothstep(.12,.5,d.y)*uNight*(.35+.45*sin(uTime*1.3+st*900.))*(1.-smoothstep(.45,.8,cl));
 float az=atan(d.z,d.x);
 // 해: 안개에 번진 원
 float sa=acos(clamp(dot(d,uSun),-1.,1.));
 c+=uSunCol*(exp(-sa*9.)*.5+(1.-smoothstep(.028,.034,sa))*.8)*(1.-uNight);
 if(uNight>.01){vec3 b=c;b=moon(d,uMoon,.105,vec3(1.,.95,.82)*1.05,b);
  if(uMoon2>.01){vec3 m2=normalize(uMoon+vec3(uMoon.z*.62,.17,-uMoon.x*.62));vec3 b2=moon(d,m2,.07,vec3(.45,.95,.92),b);b=mix(b,b2,uMoon2);}
  c=mix(c,b,uNight);}
 // 먼 산줄기 두 겹
 float sx=az*3.;
 float r1=.035+.095*ridge(sin(az)*2.+cos(az)*3.,2.1,1.),r2=.012+.06*ridge(sin(az)*3.-cos(az)*2.,3.,7.);
 c=mix(c,mix(skyHor(d),uTop,.30),(1.-smoothstep(r1-.004,r1+.004,d.y))*.55);
 c=mix(c,mix(skyHor(d),uTop,.5)*.92,(1.-smoothstep(r2-.004,r2+.004,d.y))*.5);
 c=mix(c,skyHor(d),1.-smoothstep(-.01,.05,d.y));
 gl_FragColor=vec4(c,1.);
}`,
});

export { common, make, vert };
