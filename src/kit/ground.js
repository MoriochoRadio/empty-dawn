import * as THREE from "three";
import { kitMaterial, K, L } from "./core.js";

const N = 256, LAYERS = 40;
const tex = new THREE.DataArrayTexture(new Uint16Array(N * N * 4 * LAYERS), N, N, LAYERS);
Object.assign(tex, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); tex.needsUpdate = true;
K.tSdf = { value: tex };
const free = Array.from({ length: LAYERS }, (_, i) => LAYERS - 1 - i);

/* 물가까지 거리(R, 물 쪽이 +)와 모래밭까지 거리(G) */
const SN = 128, shoreTex = new THREE.DataArrayTexture(new Uint16Array(SN * SN * 2 * LAYERS), SN, SN, LAYERS);
Object.assign(shoreTex, { format: THREE.RGFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); shoreTex.needsUpdate = true;
K.tShore = { value: shoreTex };

const PUD = /* glsl */ `
uniform highp sampler2DArray tSdf;
float puddle(vec2 p,float h){float n=vnoise(p*.21+7.)*.62+vnoise(p*.83+3.)*.28+vnoise(p*3.7)*.1;return smoothstep(.565-uWet*.16,.64-uWet*.12,n+(1.-h)*.05);}
`;
/** 젖은 바닥: 거울에 비친 풍경을 물기만큼 섞는다. */
const WET_END = `
 {vec3 v=normalize(vW-cameraPosition);float fr=.02+.98*pow(1.-max(-v.y,0.),5.);float sh=exp(-roughnessFactor*3.2);
 vec3 mr=mix(reflectedLight.indirectSpecular,mirror(sN,roughnessFactor)*max(fr,.03+.05*kWet)*sh*1.25,uMirrorOn*sh);
 outgoingLight+=(mr-reflectedLight.indirectSpecular)*step(.001,uMirrorOn);}`;

export const groundMat = kitMaterial({}, {
  vHead: "attribute vec3 aS;varying vec3 vS;", vBody: "vS=aS;",
  fHead: `varying vec3 vS;${PUD}`,
  body: /* glsl */ `
 vec4 s=vS.z<0.?vec4(9.,9.,9.,4.):texture(tSdf,vec3(vS.xy,floor(vS.z+.5)));float big=s.r,sm=s.g,path=s.b;
 vec3 kT=vec3(1,0,0),kB=vec3(0,0,-1),kN=vec3(0,1,0);vec2 p=vec2(vW.x,-vW.z);float dist=length(vW-cameraPosition);
 float aw=max(fwidth(big),.004),as=max(fwidth(sm),.004),n1=vnoise(vW.xz*.17),n2=vnoise(vW.xz*1.9),n3=vnoise(vW.xz*7.);
 float road=1.-smoothstep(-aw,aw,big),lane=(1.-smoothstep(-.05,.07,sm+(n2-.5)*.12+(n3-.5)*.07))*(1.-road);
 vec3 aN,c;float r,ao,h=.5;
 if(max(road,lane)>.99||max(road,lane)>.01){
  // 아스팔트: 큰 무늬가 되풀이되어 보이지 않게 두 배율을 섞는다.
  vec3 a1=layer(0,p,kT,kB,kN,1.);vec3 N1=sN;float r1=sR,o1=sAO;vec3 a2=layer(0,p.yx*.37+vec2(3.1,7.7),kT,kB,kN,.6);
  c=mix(a1,a2,.35);aN=normalize(N1+sN*.5);r=mix(r1,sR,.3);ao=o1;h=dot(a1,vec3(.6))/.2;
  // 덧댄 자리와 오래된 자리
  vec2 pg=p/vec2(5.3,3.1);vec2 pi=floor(pg),pf=fract(pg);float pr=h21(pi+3.);vec4 pb=vec4(.12+.2*pr,.15,.55+.4*h11(pr*9.),.8);vec2 pa=fwidth(pg)+.004;
  float patch_=step(.86,pr)*smoothstep(pb.x-pa.x,pb.x+pa.x,pf.x)*(1.-smoothstep(pb.z-pa.x,pb.z+pa.x,pf.x))*smoothstep(pb.y-pa.y,pb.y+pa.y,pf.y)*(1.-smoothstep(pb.w-pa.y,pb.w+pa.y,pf.y));
  c*=mix(.62+.5*n1+.16*n2,.52+.1*n2,patch_);c*=mix(1.,.86,lane);
  // 배수구 쪽 콘크리트 띠
  float gut=smoothstep(-.42-aw,-.42+aw,big)*road;vec3 gc=layer(7,p,kT,kB,kN,.8);c=mix(c,gc*.8*(.6+.5*n2),gut);aN=normalize(mix(aN,sN,gut));r=mix(r,sR,gut);
  // 맨홀
  vec2 mg=p/14.;vec2 mi=floor(mg);float mr=h21(mi+11.);vec2 mc=(mi+.5+(vec2(mr,h11(mr*77.))-.5)*.7)*14.;float md=length(p-mc);
  if(mr>.45&&md<.5){float ma=fwidth(md)+.003,rim=1.-smoothstep(.34-ma,.34+ma,md);vec3 mt=layer(16,p*1.3,kT,kB,kN,.4);float pt=step(.5,fract((p.x-mc.x)*14.))*step(.5,fract((p.y-mc.y)*14.));vec3 mcx=vec3(.14,.13,.125)*(.55+dot(mt,vec3(.35)))*(.75+.35*pt);mcx*=1.-.7*bar1(md-.31,.012,ma);c=mix(c,mcx,rim);c*=1.-.45*(1.-smoothstep(.34,.43,md))*(1.-rim);r=mix(r,.42,rim);aN=normalize(mix(aN,normalize(kN+vec3(pt-.5,0.,pt-.5)*.12),rim));}
 }else{c=vec3(.1);aN=kN;r=.8;ao=1.;}
 float cov=max(road,lane),gk=0.;
 if(cov<.99){
  // 보도블록, 마당 콘크리트, 흙길
  float walk=1.-smoothstep(4.2,4.5,big);vec3 g;vec3 gN;float gr,go;
  if(walk>.5){g=layer(1,p,kT,kB,kN,1.);gN=sN;gr=sR;go=sAO;float hh=g.r;g*=mix(vec3(1.02,.94,.9),vec3(.86,.95,1.),step(.5,fract(floor(p.x/8.)*.37+floor(p.y/8.)*.61)));g*=.62+.5*n1+.12*n2;
   // 점자블록
   float tac=bar1(big-1.6,.15,aw);vec2 tp=fract(p*6.6)-.5;g=mix(g,vec3(.62,.44,.10)*(.6+.35*n2)*(.8+.3*smoothstep(.34,.22,length(tp))),tac*step(.3,sm));}
  else{vec3 a=layer(7,p*.8,kT,kB,kN,1.);gN=sN;gr=sR;go=sAO;vec3 b=layer(6,p*.6,kT,kB,kN,.8);g=mix(a*.82,b*1.25*vec3(1.,.98,.94),smoothstep(.35,.65,n1));g*=.52+.55*n1+.18*n2;
   vec3 d=layer(18,p.yx*.171+4.,kT,kB,kN,.6);d=mix(d,layer(18,p*.7,kT,kB,kN,1.),.42);float dk=smoothstep(.60,.90,n1*.7+n2*.3+.12*n3);dk*=.35+.65*smoothstep(.3,.6,vnoise(vW.xz*.045+20.));g=mix(g,mix(d*.7,vec3(dot(d,vec3(.36))),.45),dk*.8);gN=normalize(mix(gN,sN,dk));gr=mix(gr,.95,dk);
   // 판마다 색이 조금씩 다르고, 줄눈과 실금에 때가 낀다.
   vec2 sl=p/vec2(3.4,2.9),si=floor(sl),sf=abs(fract(sl)-.5);float sr=h21(si+5.),ja=max(fwidth(sl.x),fwidth(sl.y)),jn=max(smoothstep(.5-.0035-ja,.5-.0035,sf.x),smoothstep(.5-.004-ja,.5-.004,sf.y));g*=mix(1.,.80+.36*sr,1.-dk);g*=1.-.55*jn*(1.-dk);
   float cw=abs(vnoise(p*.55+3.7)+.35*vnoise(p*2.3)+.12*vnoise(p*9.)-.74),ca=fwidth(cw)+.002,ck=(1.-smoothstep(.004,.004+ca,cw))*step(.42,h21(floor(p*.13)+2.))*(1.-dk);g*=1.-.62*ck;
   float wd=smoothstep(.62,.9,vnoise(p*3.1+8.))*max(jn,smoothstep(.05,.0,cw))*(1.-dk);g=mix(g,vec3(.045,.06,.022)*(.6+.8*n3),wd*.75);gr=mix(gr,.95,wd);
   // 기름 자국
   vec2 og=p/7.3,oi=floor(og);float o_=h21(oi+41.);float od=length((fract(og)-.5-(vec2(o_,h11(o_*31.))-.5)*.5)*7.3+(n2-.5)*.5);g*=1.-.42*step(.7,o_)*smoothstep(.75,.1,od);}
  // 들: 길가에서 몇 걸음 떨어지면 흙이 드러나고 풀이 덮인다.
  float wl=clamp((s.a-4.)/20.,0.,1.);if(wl>.02){float rd=min(big-4.4*step(big,8.),sm)+(n2-.5)*1.7+(n3-.5)*.5,k0=smoothstep(.30,.62,wl+(n1-.5)*.45);float dk=k0*smoothstep(.25,1.3,rd);gk=k0*smoothstep(.9,2.6,rd);
   if(dk>.01){vec3 d1=layer(18,p*.62,kT,kB,kN,1.);vec3 dN=sN;d1=mix(d1,layer(18,p.yx*.171+4.,kT,kB,kN,.6),.45)*(.62+.6*n2);vec2 q=vW.xz*19.;float bl=vnoise(q+vec2(vnoise(vW.xz*3.)*4.))*.6+vnoise(q*2.3)*.4,gm=vnoise(vW.xz*.11+8.);vec3 gc=mix(vec3(.036,.056,.017),vec3(.135,.142,.046),bl)*(.6+.8*n2);gc=mix(gc,vec3(.19,.15,.062)*(.55+.9*bl),smoothstep(.42,.75,gm*.7+n2*.3)*.8);gk*=smoothstep(.12,.34,n2*.6+n1*.4);
    vec3 w0=mix(d1,gc,gk);g=mix(g,w0,dk);gN=normalize(mix(gN,normalize(mix(dN,kN+vec3(bl-.5,0.,vnoise(q.yx+5.)-.5)*1.1,gk)),dk));gr=mix(gr,.94,dk);go=mix(go,mix(1.,.45+.55*bl,gk),dk);gk=dk;}}
  float ap=max(fwidth(path),.004),pk=(1.-smoothstep(-ap,ap,path+(n3-.5)*.03))*(1.-walk);if(pk>.01){vec3 d=layer(1,p.yx*1.1,kT,kB,kN,.9);d*=.6+.5*n1;float kb=1.-smoothstep(.10-ap,.10+ap,abs(path+.12));d=mix(d,vec3(.30,.29,.27)*(.7+.4*n2),kb);d*=1.-.5*(1.-smoothstep(.0,.012+ap,abs(abs(path+.12)-.10)));g=mix(g,d,pk);gN=normalize(mix(gN,sN,pk*(1.-kb)));gr=mix(gr,sR,pk);}
  c=mix(g,c,cov);aN=normalize(mix(gN,aN,cov));r=mix(gr,r,cov);ao=mix(go,1.,cov);
 }
 // 연석 그늘
 ao*=1.-.55*(1.-smoothstep(0.,.35,abs(big+.02)))*step(.3,sm);
 float pud=puddle(vW.xz,clamp(h,0.,1.6))*mix(.55,1.,cov)*(1.-gk*(1.-cov)*.96),damp=clamp(smoothstep(.3,.75,n1*.8+n2*.25)*.75+uWet,0.,1.)*(1.-gk*(1.-cov)*.9);
 c*=mix(1.,.55,max(damp*.8,pud));r=mix(r,mix(r*.52,.34,.4),damp);r=mix(r,.05,pud);aN=normalize(mix(aN,kN,pud*.93));
 if(uWet>.01){vec2 rg=vW.xz*3.;vec2 ri=floor(rg);float rr=h21(ri),rt=fract(uTime*1.1+rr*9.),rd=length(fract(rg)-.5);aN=normalize(aN+vec3(fract(rg).x-.5,0.,fract(rg).y-.5)*sin((rd-rt*.5)*60.)*smoothstep(.09,.0,abs(rd-rt*.45))*(1.-rt)*uWet*.8);}
 // 바람에 몰린 낙엽
 if(dist<LEAFD){float lz=smoothstep(.50,.78,vnoise(vW.xz*.23+13.)*.7+vnoise(vW.xz*1.1)*.3+.16*smoothstep(1.1,.0,abs(big-.1)));if(lz>.01){vec2 lp=vW.xz*LEAFS;for(int i=0;i<2;i++){vec2 li=floor(lp);float lr=h21(li+float(i)*17.);if(lr<lz*LEAFN*uLeaf){float la=h11(lr*431.)*6.28,cs=cos(la),sn=sin(la);vec2 lq=fract(lp)-.5-(vec2(h11(lr*953.),h11(lr*697.))-.5)*.45;lq=vec2(lq.x*cs-lq.y*sn,lq.x*sn+lq.y*cs);float ll=length(lq*vec2(1.,1.9))-.25*(.7+.5*h11(lr*707.)),lw=max(fwidth(lp.x)+fwidth(lp.y),.02);float lf=smoothstep(lw,-lw,ll)*(1.-.35*smoothstep(.012,.0,abs(lq.y)));vec3 lc=mix(vec3(.42,.27,.045),mix(vec3(.24,.10,.03),vec3(.16,.13,.05),step(.7,h11(lr*919.))),step(.55,h11(lr*541.)))*(.6+.6*h11(lr*303.));lf*=smoothstep(LEAFD,LEAFD*.6,dist);c=mix(c,lc,lf);r=mix(r,.7,lf);pud*=1.-lf*.8;aN=normalize(mix(aN,vec3(lq.x,1.,lq.y),lf*.6));}lp=lp*1.31+vec2(3.7,9.1);}}}
 float kWet=max(pud,damp*.45)*(1.-snowAt(vW,kN,.9));
 diffuseColor.rgb=c;sN=aN;sR=r;sAO=ao;`,
  end: WET_END,
});
/** 차선·횡단보도. 도로 위에 얇게 얹는다. aData=(너비, 종류, 칸 번호) */
export const markMat = kitMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, {
  vHead: "attribute vec2 aUv;attribute vec4 aData;attribute vec3 aS;varying vec2 vU;flat varying vec4 vD;varying vec3 vS;", vBody: "vU=aUv;vD=aData;vS=aS;",
  fHead: `varying vec2 vU;flat varying vec4 vD;varying vec3 vS;${PUD}`,
  body: /* glsl */ `
 vec4 s=texture(tSdf,vec3(vS.xy,floor(vS.z+.5)));float w=vD.x,k=vD.y,a=0.,ax=max(fwidth(vU.x),.004),ay=max(fwidth(vU.y),.004);vec3 c=vec3(.62,.63,.6);
 float n2=vnoise(vW.xz*1.9),wear=smoothstep(.12,.5,vnoise(vW.xz*2.7)*.55+vnoise(vW.xz*11.)*.45)*(.55+.45*n2);
 if(k>8.5){a=(1.-smoothstep(.25-ax*.7,.25+ax*.7,abs(fract(vU.x)-.5)));if(k>9.5)a=1.;}
 else{float out_=smoothstep(0.,.4,s.a);
  float dash=step(fract(vU.y/8.),.375),x=abs(vU.x);
  if(k>1.5){a=max(a,bar1(x-.13,.06,ax)*step(9.4,w));}
  float lw=w>16.?w*.25:99.;float la=bar1(x-lw,.055,ax)*dash;a=max(a,la);
  float ya=bar1(x-(w*.5-.62),.055,ax);float cy=step(max(a,la),ya+.001)*ya;if(k>1.5&&bar1(x-.13,.06,ax)>.0)cy=1.;
  a=max(a,ya*step(9.4,w));c=mix(c,vec3(.62,.40,.07),max(cy,step(.01,ya)));a*=out_*step(s.r,-.05);}
 a*=wear*.92;if(a<.01)discard;
 vec3 b=layer(0,vec2(vW.x,-vW.z),vec3(1,0,0),vec3(0,0,-1),vec3(0,1,0),.7);float pud=puddle(vW.xz,1.);
 diffuseColor=vec4(c*(.55+2.2*b.r)*mix(1.,.6,pud),a*(1.-pud*.35));sR=mix(.62,.08,pud);sN=normalize(mix(sN,vec3(0,1,0),pud));float kWet=pud;`,
  end: WET_END,
});
/** 잔디밭, 숲 바닥, 모래. color.a 대신 색조로 구분한다 */
export const landMat = kitMaterial({}, {
  vHead: "attribute vec3 color,aS;varying vec3 vC,vS;", vBody: "vC=color;vS=aS;", fHead: "varying vec3 vC,vS;uniform highp sampler2DArray tSdf;",
  body: /* glsl */ `vec3 kT=vec3(1,0,0),kB=vec3(0,0,-1),kN=vec3(0,1,0);vec2 p=vec2(vW.x,-vW.z);float d=length(vW-cameraPosition),n1=vnoise(vW.xz*.13),n2=vnoise(vW.xz*.9),n3=vnoise(vW.xz*6.);
 // 길과 보도 위로는 풀이 덮이지 않는다. 가장자리는 들쭉날쭉하게
 if(vS.z>=0.){vec3 s=texture(tSdf,vec3(vS.xy,floor(vS.z+.5))).rgb;if(min(min(s.r-4.45,s.g-.12),s.b-.05)+(n3*.6+n2*.4-.5)*.34<0.)discard;}
 vec3 a=layer(18,p*.62,kT,kB,kN,1.);vec3 N1=sN;vec3 b=layer(18,p.yx*.171+4.,kT,kB,kN,.6);vec3 g=mix(a,b,.45);float yard=step(1.8,vC.r),sand=step(1.,vC.r)*(1.-yard);
 float gr=smoothstep(.3,.62,n1*.55+n2*.45+n3*.1)*(1.-sand);vec2 q=vW.xz*vec2(19.,19.);float bl=vnoise(q+vec2(vnoise(vW.xz*3.)*4.))*.6+vnoise(q*2.3)*.4;
 vec3 gc=mix(vec3(.035,.055,.016),vec3(.13,.14,.045),bl)*(.6+.8*n2);gc=mix(gc,vec3(.16,.125,.05),smoothstep(.55,.85,n2*.6+n1*.4)*.7);
 diffuseColor.rgb=mix(g*vC*(.6+.6*n2),gc,gr*.92);sN=normalize(mix(N1,normalize(kN+vec3(bl-.5,0.,vnoise(q.yx+5.)-.5)*1.1),gr));sR=mix(sR,.93,gr);sAO=mix(sAO,.45+.55*bl,gr);
 if(yard>.5){float gn=vnoise(vW.xz*42.),gm=vnoise(vW.xz*vec2(3.1,7.7)+n1*4.),pb=smoothstep(.83,.92,vnoise(vW.xz*15.+7.));vec3 yc=mix(vec3(.335,.262,.178),vec3(.235,.176,.116),smoothstep(.25,.75,n1*.55+n2*.45))*(.80+.34*gn)*(.84+.3*gm)*mix(1.,.72,pb);float wd=smoothstep(.66,.82,n1*.5+n2*.5+n3*.06)*.8;diffuseColor.rgb=mix(yc,gc,wd*smoothstep(.25,.5,bl));sN=normalize(kN+vec3(gn-.5,0.,vnoise(vW.zx*42.)-.5)*.3/(1.+d*.12)+vec3(n3-.5,0.,vnoise(vW.zx*6.+4.)-.5)*.14);sR=.96;sAO=1.;}
 if(sand>.5){float rp=sin(p.x*7.+n2*9.+p.y*2.)*.5+.5,gn=vnoise(vW.xz*42.),st=smoothstep(.80,.9,vnoise(vW.xz*9.+31.))*smoothstep(.45,.7,n2);diffuseColor.rgb=vec3(.34,.29,.21)*(.72+.4*n2)*(.9+.12*rp)*(.86+.28*gn)*mix(1.,.62,st);sN=normalize(kN+vec3(rp-.5,0,0)*.12+vec3(n3-.5,0.,vnoise(vW.zx*6.+4.)-.5)*.22+vec3(gn-.5,0.,vnoise(vW.zx*42.)-.5)*.25/(1.+d*.12));sR=.95;sAO=1.;}`,
});
/** 바다, 강, 밀물. 물가에는 파도가 밀려오고 밤에는 발밑이 푸르게 빛난다. */
const water = (uAlpha, sea) => kitMaterial({ snow: 0, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, uniforms2: { uAlpha } }, {
  ...(sea ? { vHead: "attribute vec3 aS;varying vec3 vS;", vBody: "vS=aS;" } : {}),
  fHead: `uniform float uAlpha;${sea ? "varying vec3 vS;uniform highp sampler2DArray tShore;" : ""}`,
  body: /* glsl */ `vec2 p=vW.xz;float t=uTime*.32,d0=length(vW-cameraPosition),k=1./(1.+d0*.03);
 vec2 g=vec2(vnoise(p*.35+vec2(t,t*.6))-vnoise(p*.35+vec2(t+.35,t*.6)),vnoise(p*.35+vec2(t,t*.6))-vnoise(p*.35+vec2(t,t*.6+.35)))*1.2+vec2(vnoise(p*1.7-vec2(t*1.3,t))-vnoise(p*1.7-vec2(t*1.3-.4,t)),vnoise(p*1.7-vec2(t*1.3,t))-vnoise(p*1.7-vec2(t*1.3,t-.4)))*.7+vec2(vnoise(p*6.+t*2.)-.5,vnoise(p*6.-t*2.+9.)-.5)*.16;
 float pd=length(p-uPlayer.xz),rip=sin(pd*7.-uTime*5.)*exp(-pd*.8);g+=normalize(p-uPlayer.xz+1e-4)*rip*.35;
 float foam=0.,wetS=0.,shal=0.,lace=0.,edge=9.;vec3 glow=vec3(0.);
 ${sea ? `vec2 sh=texture(tShore,vec3(vS.xy,floor(vS.z+.5))).rg;float wob=(vnoise(p*.11)-.5)*5.+(vnoise(p*.6+3.)-.5)*1.2,beach=1.-smoothstep(3.,9.,sh.g-sh.r),d=sh.r+wob*beach-2.6*beach;
 float sw=sin(uTime*.55+vnoise(p*.05)*7.)*1.5*beach;edge=d-sw;
 wetS=beach*(1.-smoothstep(-.1,.12,edge));shal=1.-smoothstep(0.,16.,max(edge,0.));
 lace=vnoise(p*2.2+vec2(0.,t))*.42+vnoise(p*6.-t)*.3+vnoise(p*17.+t*2.)*.28;
 float w1=1.-smoothstep(0.,.9,abs(edge-.25));
 float ph=d*.17+uTime*.11+vnoise(p*.07)*1.4,fr1=fract(ph),band=smoothstep(.80,.97,fr1)*(1.-smoothstep(.97,1.,fr1)*.4)*smoothstep(17.,3.,edge)*step(0.,edge);
 foam=clamp(beach*(w1*smoothstep(.36,.62,lace)*1.15+band*smoothstep(.42,.64,lace+band*.12)),0.,1.)*(1.-wetS*.6);
 g+=vec2(cos(ph*6.28),sin(ph*6.28))*.18*beach*smoothstep(20.,2.,edge);` : "shal=1.;"}
 {vec2 q=p*7.;vec2 qi=floor(q);float r1=h21(qi),tw=pow(max(sin(uTime*(1.+r1*2.)+r1*40.),0.),6.),dt=1.-smoothstep(.05,.2,length(fract(q)-.5));
 float near=exp(-pd*.42);glow=vec3(.05,.62,.58)*uNight*(pow(max(rip,0.),2.)*1.6*exp(-pd*.2)+step(.93,r1)*tw*dt*near*3.+near*near*.10);}
 glow+=vec3(.05,.45,.5)*uNight*foam*.05;
 vec3 deep=vec3(.006,.02,.022),lite=${sea ? "vec3(.03,.085,.08)" : "vec3(.012,.04,.045)"};
 diffuseColor=vec4(mix(deep,lite,shal*shal),mix(uAlpha*${sea ? ".92" : ".42"},1.,smoothstep(2.,30.,d0)));
 sN=normalize(vec3(g.x*k*.55,1.,g.y*k*.55));sR=.045;
 if(wetS>.01){float n=vnoise(p*.9),rp=sin(p.x*7.+n*9.-p.y*2.)*.5+.5,gn=vnoise(p*42.);float dry=smoothstep(0.,3.4,-edge);vec3 sand=vec3(.34,.29,.21)*(.72+.4*n)*(.9+.12*rp)*(.86+.28*gn)*mix(.42,1.,dry);diffuseColor=mix(diffuseColor,vec4(sand,1.),wetS);sN=normalize(mix(sN,vec3((rp-.5)*.08,1.,0.),wetS));sR=mix(sR,mix(.16,.95,dry),wetS);}
 if(foam>.01){diffuseColor=mix(diffuseColor,vec4(vec3(.74,.77,.76)*(.7+.4*lace),1.),foam*.88);sR=mix(sR,.8,foam);sN=normalize(mix(sN,vec3(0.,1.,0.),foam*.6));}
 float kFoam=max(foam,wetS*smoothstep(0.,3.4,-${sea ? "edge" : "1."}));`,
  end: "{vec3 v=normalize(vW-cameraPosition);float fr=.03+.97*pow(1.-max(dot(-v,sN),0.),5.);fr*=1.-kFoam*.9;vec3 mr=mirror(sN*1.6,.06)*fr*1.15;outgoingLight+=(mr-reflectedLight.indirectSpecular*(1.-kFoam))*step(.001,uMirrorOn)+glow;diffuseColor.a=max(diffuseColor.a,max(fr,min(1.,glow.g*2.)));}",
});
export const tideAlpha = { value: 0 };
export const waterMat = water({ value: 1 }, true), tideMat = water(tideAlpha, false);
for (const m of [groundMat, markMat]) { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace("varying vec3 vW,vGN;", "varying vec3 vW,vGN;float bar1(float d,float h,float w){return 1.-smoothstep(h-w,h+w,abs(d));}"); }; }

/** 칸 하나의 '길까지 거리' 지도를 만든다. R 큰길 G 골목 B 오솔길 A 교차로 */
export function bakeField(cell, tile) {
  const layer = free.pop(); if (layer == null) return null;
  const S = cell.size, st = S / (N - 1), X = cell.ix * S, Z = cell.iy * S, F = [0, 1, 2, 3].map(i => new Float32Array(N * N).fill(i === 3 ? 30 : 12));
  const put = (f, ax, az, bx, bz, off, pad) => {
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - pad) / st)), x1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + pad) / st)), z0 = Math.max(0, Math.floor((Math.min(az, bz) - pad) / st)), z1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + pad) / st));
    const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const px = i * st - ax, pz = j * st - az, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / l)), d = Math.hypot(px - dx * t, pz - dz * t) - off, o = j * N + i; if (d < f[o]) f[o] = d; }
  };
  for (const s of tile.segsIn(X - 24, Z - 24, X + S + 24, Z + S + 24)) if (s.cls !== "rail") put(F[s.drive ? (s.w > 9 ? 0 : 1) : 2], s.ax - X, s.az - Z, s.bx - X, s.bz - Z, s.w / 2, s.w / 2 + 11);
  for (const j of tile.nodes) if (j.x > X - 40 && j.z > Z - 40 && j.x < X + S + 40 && j.z < Z + S + 40) put(F[3], j.x - X, j.z - Z, j.x - X, j.z - Z, j.r, 34);
  // 모퉁이를 둥글린다.
  const blur = (f, n, times) => { const t = new Float32Array(f.length); for (let q = 0; q < times; q++) for (const [a, b, sx, sy] of [[f, t, 1, 0], [t, f, 0, 1]]) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (let k = -n; k <= n; k++) { let x = i + k * sx, y = j + k * sy, e = 0; if (x < 0) { e = -x; x = 0; } if (x > N - 1) { e = x - N + 1; x = N - 1; } if (y < 0) { e = -y; y = 0; } if (y > N - 1) { e = y - N + 1; y = N - 1; } if (e) { const x2 = Math.min(N - 1, Math.max(0, i - k * sx)), y2 = Math.min(N - 1, Math.max(0, j - k * sy)); s += 2 * a[j * N + i] - a[y2 * N + x2]; } else s += a[y * N + x]; } b[j * N + i] = s / (2 * n + 1); } };
  blur(F[0], 2, 2); blur(F[1], 1, 1);
  // 교차로 거리는 가까운 곳에서만 쓰므로, 먼 값 자리에 '들' 정도를 4~24 로 담는다.
  const o = layer * N * N * 4, d = tex.image.data; for (let i = 0; i < N * N; i++) { for (let c = 0; c < 3; c++) d[o + i * 4 + c] = THREE.DataUtils.toHalfFloat(F[c][i]); const a = F[3][i]; d[o + i * 4 + 3] = THREE.DataUtils.toHalfFloat(a < 3 ? a : 4 + 20 * (tile.wild ? tile.wild(X + (i % N) * st, Z + Math.floor(i / N) * st) : 0)); }
  tex.addLayerUpdate(layer); tex.needsUpdate = true;
  return { layer, F, st, n: N, S };
}
/** 물가 거리 지도. 타일이 잘린 변은 물가로 치지 않는다. */
export function bakeShore(cell, tile, layer) {
  const S = cell.size, st = S / (SN - 1), X = cell.ix * S, Z = cell.iy * S, M = S * 8, W = new Float32Array(SN * SN).fill(60), B = new Float32Array(SN * SN).fill(60), PAD = 34;
  const cut = (a, b) => (Math.abs(a[0] - b[0]) < 0.05 && (a[0] < 0.5 || a[0] > M - 0.5)) || (Math.abs(a[1] - b[1]) < 0.05 && (a[1] < 0.5 || a[1] > M - 0.5));
  const put = (f, a, b) => {
    const ax = a[0] - X, az = a[1] - Z, dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; if (l < 1e-4) return;
    const x0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - PAD) / st)), x1 = Math.min(SN - 1, Math.ceil((Math.max(ax, ax + dx) + PAD) / st)), z0 = Math.max(0, Math.floor((Math.min(az, az + dz) - PAD) / st)), z1 = Math.min(SN - 1, Math.ceil((Math.max(az, az + dz) + PAD) / st));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const px = i * st - ax, pz = j * st - az, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / l)), d = Math.hypot(px - dx * t, pz - dz * t), o = j * SN + i; if (d < f[o]) f[o] = d; }
  };
  const near = l => l.filter(w => w.outer.some(p => p[0] > X - PAD && p[0] < X + S + PAD && p[1] > Z - PAD && p[1] < Z + S + PAD) || w.outer.length < 400);
  const all = (f, l) => { for (const w of near(l)) for (const r of [w.outer, ...w.holes]) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; if (!cut(a, b)) put(f, a, b); } };
  all(W, tile.shore.water); all(B, tile.shore.sand);
  const o = layer * SN * SN * 2, d = shoreTex.image.data; for (let i = 0; i < SN * SN; i++) { d[o + i * 2] = THREE.DataUtils.toHalfFloat(W[i]); d[o + i * 2 + 1] = THREE.DataUtils.toHalfFloat(B[i]); }
  shoreTex.addLayerUpdate(layer); shoreTex.needsUpdate = true;
}
export const shoreUV = 0.5 / SN;
export const freeField = f => f && free.push(f.layer);

/** 연석: 큰길 경계선을 따라 낮은 턱을 세운다. */
export function kerbs(f, P) {
  const { F, st } = f, A = F[0], B = F[1];
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const o = j * N + i, v = [A[o], A[o + 1], A[o + N + 1], A[o + N]]; if (Math.min(...v) > 0 || Math.max(...v) < 0 || B[o] < 0.35) continue;
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], pts = [];
    for (let k = 0; k < 4; k++) { const a = v[k], b = v[(k + 1) % 4]; if (a > 0 !== b > 0) { const t = a / (a - b), p = c[k], q = c[(k + 1) % 4]; pts.push([(p[0] + (q[0] - p[0]) * t) * st, (p[1] + (q[1] - p[1]) * t) * st]); } }
    if (pts.length !== 2) continue; // 갈림이 겹친 자리는 건너뛴다
    const gx = v[1] + v[2] - v[0] - v[3], gz = v[2] + v[3] - v[0] - v[1], gl = Math.hypot(gx, gz) || 1, nx = gx / gl, nz = gz / gl, h = 0.1, w = 0.17, [p, q] = pts;
    const a = [p[0], h, p[1]], b = [q[0], h, q[1]], c2 = [q[0] + nx * w, h, q[1] + nz * w], d = [p[0] + nx * w, h, p[1] + nz * w], col = [1.15, 1.12, 1.05];
    P.quad(a, b, c2, d, [0, 1, 0], col); P.quad([a[0], 0, a[2]], [b[0], 0, b[2]], b, a, [-nx, 0, -nz], col); P.quad([d[0], 0, d[2]], [c2[0], 0, c2[2]], c2, d, [nx, 0, nz], col);
  }
}
