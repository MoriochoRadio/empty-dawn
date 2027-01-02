import { kitMaterial, K, L } from "./core.js";

/** 건물 벽. 창은 벽 두께만큼 안으로 들어가 있고, 유리 너머로 방이 보인다. */
export const wallMat = kitMaterial({ bld: true }, {
  vHead: "attribute vec3 color;attribute vec2 aUv;attribute vec4 aData;attribute vec3 aWall;varying vec3 vC;varying vec2 vU;flat varying vec4 vD;flat varying vec3 vK;",
  vBody: "vC=color;vU=aUv;vD=aData;vK=aWall;",
  fHead: /* glsl */ `
varying vec3 vC;varying vec2 vU;flat varying vec4 vD;flat varying vec3 vK;uniform sampler2D tGoods;uniform float uHide;
float box2(vec2 p,vec4 r,vec2 w){vec2 a=smoothstep(r.xy-w,r.xy+w,p)*(1.-smoothstep(r.zw-w,r.zw+w,p));return a.x*a.y;}
float bar(float d,float h,float w){return 1.-smoothstep(h-w,h+w,abs(d));}
/** 유리 너머의 방. p: 유리 위 자리(칸 안 m), r: 시선, kind 0 집 1 사무실 2 가게 */
vec3 room(vec2 p,vec3 r,float ww,float fh,float D,float kind,float s,float lit){
 float X0=-.35,X1=ww+.35;vec3 iv=1./max(abs(r),vec3(1e-4));
 float tx=(r.x>0.?X1-p.x:p.x-X0)*iv.x,ty=(r.y>0.?fh-.12-p.y:p.y)*iv.y,tz=D*iv.z;float t=min(tx,min(ty,tz));vec3 h=vec3(p,0.)+r*t;float dp=-h.z;
 vec3 wl=mix(vec3(.72,.62,.46),vec3(.55,.62,.6),step(.6,h11(s*91.)));vec3 c;
 if(kind>1.5)wl=vec3(.5,.51,.49);if(kind>2.5)wl=mix(vec3(.5,.4,.28),vec3(.42,.44,.36),step(.5,h11(s*53.)));if(kind>.5&&kind<1.5)wl=kind>1.2?mix(vec3(.44,.36,.25),vec3(.26,.34,.34),step(.5,h11(s*71.)))*(.9+.2*h11(s*19.)):vec3(.6,.64,.62);
 if(t==ty)c=r.y>0.?wl*1.05+(kind>.5?step(abs(fract(dp*.55)-.5),.07)*step(abs(fract(h.x*.4)-.5),.36)*4.*lit:smoothstep(.42,.3,length(vec2(h.x-ww*.5,dp-1.5)))*5.*lit):(kind>2.5?vec3(.16,.1,.06):kind>.5?vec3(.2,.2,.19):vec3(.34,.21,.11))*(.8+.2*step(.06,fract(h.x*5.)));
 else if(t==tz){c=wl;vec2 q=vec2(h.x,h.y);
  if(kind>2.5){c=mix(wl,vec3(.2,.11,.05)*(.8+.3*step(.04,fract(q.x*4.))),step(q.y,1.05));float mb=fract(q.x/.62);float m=step(.1,mb)*step(mb,.9)*step(1.55,q.y)*step(q.y,2.15);c=mix(c,vec3(.78,.72,.58)*(1.-.75*step(.5,h21(floor(vec2(mb*9.,q.y*16.))+floor(q.x/.62)+s*9.))*step(.2,mb)*step(mb,.8)*step(fract(q.y*16.),.55)),m);}
  else if(kind>1.5)c=texture2D(tGoods,vec2(q.x*.33+floor(s*7.)*.31,clamp(q.y/2.3,0.,1.))).rgb*step(q.y,2.3)+wl*step(2.3,q.y);
  else if(kind>.5){c*=.75+.25*step(.04,fract(q.x*1.1));if(kind>1.2){float n=q.x/1.45+s*7.,u=fract(n)*1.45;c=mix(c,vec3(.16,.11,.07),box2(vec2(u,q.y),vec4(.17,.97,1.25,2.07),vec2(.012)));c=mix(c,mix(vec3(.50,.60,.62),vec3(.80,.74,.58),step(.5,h21(vec2(floor(n),s*31.))))*(.75+.25*q.y*.5),box2(vec2(u,q.y),vec4(.22,1.02,1.2,2.02),vec2(.012)));c=mix(c,vec3(.19,.13,.09),step(q.y,.86));}}
  else{float a=h11(s*37.);c=mix(c,vec3(.32,.2,.12),box2(q,vec4(ww*a-.5,0.,ww*a+.5,2.05),vec2(.01)));c=mix(c,vec3(.75,.7,.6)*(.4+.6*h21(floor(q*7.)+s)),box2(q,vec4(ww*(1.-a)-.4,1.35,ww*(1.-a)+.45,1.95),vec2(.01)));}}
 else{c=wl*.8;if(kind>2.5)c=mix(c,vec3(.2,.11,.05)*.8,step(h.y,1.05));else if(kind>1.5)c=texture2D(tGoods,vec2(dp*.33+.17,clamp(h.y/2.3,0.,1.))).rgb*step(h.y,2.3)+wl*.8*step(2.3,h.y);}
 if(kind>2.5){for(int k=0;k<2;k++){float zt=2.9-float(k)*1.5,tm=zt*iv.z;if(tm<t){vec2 q=p+r.xy*tm;float u=fract((q.x+s*3.+float(k)*.7)/1.7)*1.7;float tb=step(abs(q.y-.72),.02)*step(u,1.05)+step(abs(u-.52),.03)*step(q.y,.72)+step(abs(u-1.32),.17)*step(abs(q.y-.45),.022)+step(abs(abs(u-1.32)-.14),.014)*step(q.y,.45)+step(abs(u-1.47),.014)*step(q.y,.9)*step(.45,q.y);if(tb>.5)c=mix(vec3(.24,.13,.06),vec3(.3,.05,.03),step(1.1,u));float ld=length((q-vec2(q.x-u+.52,1.95))*vec2(1.,1.6));c+=vec3(1.,.8,.5)*(1.6*smoothstep(.14,.1,ld)+.10/(1.+ld*ld*9.))*lit;}}}
 else if(kind>1.5&&t<20.){float tm=1.6*iv.z;if(tm<t){vec2 q=p+r.xy*tm;if(q.y<1.38&&q.y>0.)c=texture2D(tGoods,vec2(q.x*.33+.6,q.y/2.3+.02)).rgb;}}
 else if(kind>1.2){float tm=2.3*iv.z;if(tm<t){vec2 q=p+r.xy*tm;float u=fract(q.x/3.1+s*5.)*3.1;if(q.y>0.&&q.y<1.02&&u<1.5)c=mix(vec3(.36,.25,.16)*(.85+.15*step(.05,fract(u*2.))),vec3(.66,.63,.57),step(.95,q.y));else if(q.y>0.&&u>1.9&&u<2.45&&(q.y<.46&&q.y>.38||q.y<.9&&q.y>.52||(abs(u-1.93)<.025||abs(u-2.42)<.025)&&q.y<.9))c=vec3(.13,.22,.24);}}
 float fall=1.25/(1.+.16*dp*dp)*(.6+.4*smoothstep(0.,2.4,h.y));return c*fall;}
`,
  body: /* glsl */ `
 vec3 kNn=normalize(vGN);float seed=vD.x,H=vD.y,style=vD.z,shop=vD.w;
 if(uHide>0.&&abs(uHide-seed)<1e-6&&vW.y>.02)discard;
 DOORCUT
 vec3 V=normalize(vW-cameraPosition);float dist=length(vW-cameraPosition);
 if(kNn.y>.5||vU.x<-1.){
  vec3 kT,kB;vec2 uv;frameOf(kNn,kT,kB,uv);
  vec3 a=layer(int(vK.x+.5),uv,kT,kB,kNn,1.);diffuseColor.rgb=a*vC;
  if(kNn.y>.5){float n=vnoise(vW.xz*.5+seed*30.),m=vnoise(vW.xz*3.1);diffuseColor.rgb*=.62+.55*n;float w=smoothstep(.62,.72,n+.12*m);sR=mix(sR,.09,w*(.35+uWet*.6));sN=normalize(mix(sN,vec3(0,1,0),w));}
  else{float st=vnoise(vec2(uv.x*1.3+seed*9.,uv.y*.12));diffuseColor.rgb*=(.78+.36*st)*mix(.62,1.,smoothstep(0.,.8,vW.y));}
 }else{
  vec3 T=normalize(vec3(kNn.z,0.,-kNn.x)),up=vec3(0,1,0);vec3 r=vec3(dot(V,T),V.y,dot(V,kNn));r.z=min(r.z,-.04);vec2 sl=r.xy/-r.z;sl=clamp(sl,-6.,6.);
  float ww=vK.y,fh=vK.z;vec2 g=vec2(vU.x/ww,vU.y/fh),c=floor(g);c.y=min(c.y,floor(H/fh+.01)-1.);vec2 p=vec2(g.x-c.x,g.y-c.y)*vec2(ww,fh);
  vec2 aa=max(fwidth(vU)*.8,vec2(.0025));float q=h21(c+seed*917.),q2=h21(c.yx+seed*311.),qc=h21(vec2(c.x,seed*77.));
  bool gf=shop>.5&&c.y<.5;float kind=style<1.5?0.:1.,dp=.13,D=4.;vec4 R;float top=1.;
  if(style<.5){float w=qc<.18?.45:qc<.6?.72:.98;R=vec4(ww*.5-w,qc<.18?1.55:.95,ww*.5+w,2.3);}
  else if(style<1.5){R=vec4(.14,.98,ww-.14,2.52);dp=.2;}
  else{float t=fract(seed*13.7);R=t<.34?vec4(.05,.85,ww-.05,2.75):t<.67?vec4(.28,.9,ww-.28,2.6):vec4(.03,.28,ww-.03,fh-.12);dp=.1;D=6.;}
  if(gf){R=vec4(.07,.0,ww-.07,2.62);dp=.22;D=4.6;q=h21(vec2(floor(c.x*.5),1.)+seed*517.);q2=h21(vec2(floor(c.x*.5),2.)+seed*217.);kind=shop>2.5?3.:shop>1.5?2.:shop>1.3?1.4:shop>1.1?2.:3.;if(shop>1.5)q=.9;}
  int l=int(vK.x+.5);vec3 a=layer(l,vU,T,up,kNn,1.)*vC;vec3 wN=sN;float wR=sR,wA=sAO;
  // 벽의 때: 창 아래 빗물 자국, 땅에 가까운 곳의 튄 흙
  float st=vnoise(vec2(vU.x*.5+seed*50.,vU.y*.13))*.6+vnoise(vec2(vU.x*3.7,vU.y*.3)+seed*9.)*.4;a*=.62+.62*st;
  float drip=vnoise(vec2(vU.x*9.+seed*99.,vU.y*.35))*smoothstep(R.y,R.y-1.1,p.y)*step(p.y,R.y)*box2(p,vec4(R.x-.05,-1.,R.z+.05,9.),vec2(.05));a*=1.-.5*drip*(1.-float(gf));
  a*=mix(.5+.2*vnoise(vU*2.3),1.,smoothstep(0.,.75,vU.y));
  float bandY=style<.5?.16:style<1.5?.22:.0;if(bandY>0.&&c.y>.5){float b=bar(p.y-.1,bandY*.5,aa.y);vec3 bc=layer(6,vU,T,up,kNn,.6)*2.6*vec3(.62,.6,.55);a=mix(a,bc*(.7+.4*st),b*(style<.5?step(.45,fract(seed*7.3)):1.));wA*=1.-.35*smoothstep(.12,.0,abs(p.y-.1+bandY*.62))*(1.-b);}
  float ow=box2(p,R,aa);if(H-vU.y<.55)ow=0.;
  diffuseColor.rgb=a;sN=wN;sR=wR;sAO=wA*(gf?1.:mix(.72,1.,smoothstep(0.,.05,max(max(R.x-p.x,p.x-R.z),max(R.y-p.y,p.y-R.w)))));
  if(ow>.002){
   float nearK=1.-smoothstep(60.,110.,dist);vec2 pp=p+sl*dp*nearK;float in2=box2(pp,R,aa);
   vec3 rev=a*.62;vec3 revN=pp.x<R.x?T:pp.x>R.z?-T:pp.y<R.y?up:-up;
   float lit=step(gf?.42:style<.5?.8:style<1.5?.86:.9,q);
   for(int i=0;i<4;i++)if(abs(uBase[i]-seed)<1e-5)lit=step(.35,q);
   lit=max(lit,step(1.-uAll*.93,q2));
   float on=lit*max(uNight,.16)*WINK(vW.xz,q);if(gf&&shop<1.5)on*=.3+.7*step(.6,q);if(q>.993)on*=step(.35,fract(uTime*.07+q2))*(.8+.2*sin(uTime*9.));
   vec3 warm=kind>2.5?vec3(1.,.8,.52):kind>1.5?(shop>1.5?vec3(.94,1.,.98):vec3(1.,.92,.78)):kind>.5?vec3(.88,1.,.95):q2<.6?vec3(1.,.68,.36):q2<.85?vec3(.95,.93,.78):vec3(.5,.82,1.);
   vec3 gc=vec3(0.),ge=vec3(0.);float gr=.045,frame=0.;vec3 fc=style<.5?vec3(.62,.62,.58):style<1.5?vec3(.5,.52,.52):vec3(.06,.07,.075);
   vec2 e=min(pp-R.xy,R.zw-pp);float ed=min(e.x,e.y);
   if(gf&&q<.42){ // 내려진 셔터
    vec3 s=layer(q2<.55?11:12,vec2(vU.x,pp.y),T,up,kNn,1.);vec3 tn=q2<.18?vec3(.55,.8,.72):q2<.36?vec3(.85,.78,.6):vec3(1.);gc=s*tn*(q2<.55?.9:1.7);gr=sR;wN=sN;wA=sAO*mix(.45,1.,smoothstep(0.,.35,R.w-pp.y));frame=2.;
    float tag=h21(vec2(floor(c.x*.5),9.)+seed*61.);if(tag<.4){vec2 t=(vec2(mod(vU.x,ww*2.)-ww*.8,pp.y-1.35));float b=box2(t,vec4(-.21,-.15,.21,.15),aa);gc=mix(gc,vec3(.75,.72,.62)*(1.-.65*step(.55,h21(floor(t*vec2(26.,16.))+tag))*step(abs(t.x),.17)*step(abs(t.y),.1)),b*.95);}
   }else{
    if(gf){float m=min(abs(pp.x-ww*.5),min(e.x,e.y));frame=max(1.-smoothstep(.035,.035+aa.x,m),bar(pp.y-2.15,.03,aa.y));fc=q2<.4?vec3(.42,.44,.44):vec3(.05,.055,.06);}
    else if(style<.5){frame=max(1.-smoothstep(.05,.05+aa.x,ed),bar(pp.x-(R.x+R.z)*.5,.03,aa.x));}
    else if(style<1.5){float k=(R.z-R.x)/4.;frame=max(1.-smoothstep(.045,.045+aa.x,ed),bar(mod(pp.x-R.x+k*.5,k)-k*.5,.022,aa.x));float rail=max(bar(pp.y-1.62,.018,aa.y),bar(fract(pp.x*7.)-.5,.1,aa.x*7.)*step(pp.y,1.62)*.0);frame=max(frame,rail);}
    else frame=max(1.-smoothstep(.025,.025+aa.x,ed),bar(pp.y-(R.w-.55),.015,aa.y)*step(.34,fract(seed*13.7)));
    float cs=gf?floor(c.x*.5):c.x;vec2 rp=gf?vec2(pp.x+mod(c.x,2.)*ww,pp.y):pp;float rw=gf?ww*2.:ww;
    vec3 in3=room(rp,normalize(vec3(sl,-1.)),rw,fh,D,kind,h21(vec2(cs,c.y)+seed*3.),lit);
    if(kind<1.5){ // 커튼, 블라인드
     float cv=q2<.35?1.:q2<.75?step(pp.x,mix(R.x,R.z,.18+.35*qc))+step(mix(R.z,R.x,.12+.3*q2),pp.x):0.;cv=min(cv,1.);
     if(kind>.5)cv=step(R.w-(R.w-R.y)*(q2<(gf?.22:.5)?q2*(gf?3.:1.8):.12),pp.y);
     float fold=kind>.5?.75+.25*step(.25,fract(pp.y*18.)):.72+.28*sin(pp.x*34.+sin(pp.x*7.)*3.);vec3 cc=mix(vec3(.75,.68,.55),vec3(.5,.55,.5),step(.5,fract(q2*9.)));
     in3=mix(in3,cc*fold*(gf?.7:1.)*(lit>.5?.62+.3*smoothstep(R.y,R.w,pp.y):.8),cv);
    }
    ge=in3*warm*on*(kind>1.5&&kind<2.5?1.5:1.25);gc=in3*.10+vec3(.004,.007,.008);
    float wv=(vnoise(vU*vec2(1.7,1.1)+seed*40.)-.5)*.035;wN=normalize(kNn+T*wv+up*(vnoise(vU*1.3+7.)-.5)*.03);wA=1.;
    {vec2 pn=vec2(h21(vec2(cs*3.+step((R.x+R.z)*.5,pp.x),c.y)+seed*13.)-.5,h21(vec2(c.y,cs)+seed*29.)-.5);vec3 gn=normalize(kNn+T*(pn.x*.05+wv*.8)+up*(pn.y*.035+(vnoise(vU*1.3+7.)-.5)*.02)),rf=reflect(V,gn);float ct=max(dot(-V,gn),0.),fz=mix(.14,.27,step(.5,kind)*step(kind,1.1))+.9*pow(1.-ct,5.);fz*=(1.-.45*on)*nearK*.6+.4;vec3 sr=street(vW,rf,1.);ge=ge*(1.-fz)+sr*fz;gc*=1.-fz;}
    if(gf&&q<.6&&q2>.5){vec2 t=vec2(mod(vU.x,ww*2.)-ww*.5,pp.y-1.45);float b=box2(t,vec4(-.3,-.42,.3,.42),aa);vec3 pc=mix(vec3(.8,.78,.7),vec3(.72,.18,.1),step(.1,t.y)*step(t.y,.3));gc=mix(gc,pc*.7,b);ge*=1.-b*.8;}
    // 낮은 층 창살
    if(style<.5&&!gf&&c.y<1.5&&fract(seed*31.)<.6){float gb=max(bar(fract(p.x/.13)*.13-.065,.009,aa.x),bar(mod(p.y-R.y,.55)-.02,.012,aa.y))*box2(p,R,aa);frame=max(frame,gb);}
   }
   vec3 fcol=frame>1.5?gc:mix(gc,fc,frame);float fk=min(frame,1.)*step(frame,1.5);
   vec3 ic=mix(rev,fcol,in2);sE=ge*(1.-fk)*in2*ow;float sh=mix(.55,1.,smoothstep(-.02,.22,min(e.y+.0,R.w-pp.y)*1.));
   diffuseColor.rgb=mix(a,ic*mix(1.,sh,1.-fk*.5),ow);vec3 iN=normalize(mix(revN,mix(wN,kNn,fk),step(.5,in2)));sN=normalize(mix(sN,iN,step(.5,ow)));
   float ir=mix(.8,mix(gr,.45,fk),in2);sR=mix(wR,ir,ow);sAO=mix(sAO,mix(.55,wA*sh,in2),ow);
  }
 }`,
});
wallMat.onBeforeRender = () => {};
K.uHide = { value: 0 };
export const WL = L;
