// Terreno infinito por anillos (clipmap) con un solo material PBR: lotes de la pampa, trama urbana real, monte y agua con olas de Gerstner.
import * as THREE from 'three';
import { U, parchar } from './glsl.js'; import { NA, MA, DAT } from './mundo.js';
export const OLAS = /* glsl */`
uniform vec2 uVientoS;
vec2 oD(int i){ float a=atan(uVientoS.y,uVientoS.x)+(fract(float(i)*.618034)-.5)*2.3; return vec2(cos(a),sin(a)); }
float oL(int i){ return 52.*pow(.665,float(i)); }
vec3 gerstner(vec2 p,float amp,float px,out vec3 n){ vec3 o=vec3(0); n=vec3(0,1,0); for(int i=0;i<9;i++){ float L=oL(i); float f=smoothstep(2.2,5.,L/max(px,.01)); if(f<=0.) continue; vec2 d=oD(i); float k=6.2831853/L; float w=sqrt(9.81*k); float A=amp*.0135*L*pow(.9,float(i))*f; float ph=k*dot(d,p)-w*uT+float(i)*1.7; float s=sin(ph),c=cos(ph); float q=.75; o+=vec3(q*A*d.x*c,A*s,q*A*d.y*c); n.xz-=d*k*A*c; n.y-=q*k*A*s; } n=normalize(n); return o; }`;
export const MASC = /* glsl */`
uniform sampler2D tMu,tMe,tCh; uniform vec4 rMu,rMe,rCh;
vec4 masc(vec2 p){ vec2 a=(p-rMe.xy)/rMe.zw, b=(p-rCh.xy)/rCh.zw; vec4 m; 
 if(a.x>0.&&a.x<1.&&a.y>0.&&a.y<1.){ m=vec4(textureLod(tMe,a,0.).rgb,rMe.z/3072.); } else if(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.){ m=vec4(textureLod(tCh,b,0.).rgb,rCh.z/1024.); } else { a=(p-rMu.xy)/rMu.zw; if(a.x<0.||a.x>1.||a.y<0.||a.y>1.) return vec4(0.,a.x>1.&&a.y<.55?2000.:-999.,0.,1.); m=vec4(textureLod(tMu,a,0.).rgb,rMu.z/3072.); }
 m.y=(m.y*255.-127.5)/16.*m.w; return m; }`;
export const ALTURA = /* glsl */`
uniform highp sampler2D tAl; uniform vec4 rAl; uniform vec4 uAer[6];
float alturaS(vec2 p){ vec2 g=clamp((p-rAl.xy)/rAl.zw,vec2(0),vec2(${NA - 1}.,${MA - 1}.)-.001); ivec2 i=ivec2(g); vec2 f=g-vec2(i); float h=mix(mix(texelFetch(tAl,i,0).r,texelFetch(tAl,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tAl,i+ivec2(0,1),0).r,texelFetch(tAl,i+ivec2(1,1),0).r,f.x),f.y);
 for(int k=0;k<6;k++){ float r=distance(p,uAer[k].xy); if(r<6640.){ float s=clamp((6600.-r)/3400.,0.,1.); s=s*s*(3.-2.*s); h+=(uAer[k].z-h)*s; break; } } return h; }`;
const F = /* glsl */`
${OLAS}\n${MASC}
uniform vec4 uPis[9]; uniform float uPix; float gAgua,gRug; vec3 gN,gEmi;
float az(ivec2 c,int k){ return texelFetch(uRuido,(c+ivec2(k*37,k*91))&511,0).b; }
vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x+s*p.y,-s*p.x+c*p.y); }
float sdS(vec2 p,vec4 s){ vec2 a=p-s.xy,b=s.zw-s.xy; return length(a-b*clamp(dot(a,b)/dot(b,b),0.,1.)); }
vec3 campo(vec2 p,float px,vec4 n1,out float arb){
  vec2 q=rot(p,.74); vec2 C=vec2(1500.,1100.); vec2 id=floor(q/C); vec2 f=q-id*C; vec2 bm=min(f,C-f); float camino=min(bm.x,bm.y); ivec2 I=ivec2(id);
  float r0=az(I,0); vec2 sz=C; ivec2 sub=ivec2(0); float sx=C.x*(.32+.36*r0); if(f.x<sx) sz.x=sx; else { f.x-=sx; sz.x=C.x-sx; sub.x=1; }
  float r1=az(I*2+sub,1); float sy=C.y*(.3+.4*r1); if(f.y<sy) sz.y=sy; else { f.y-=sy; sz.y=C.y-sy; sub.y=1; }
  ivec2 J=I*4+sub; float r2=az(J,2); if(r2>.45&&sz.x>420.){ float s2=sz.x*(.4+.2*r1); if(f.x<s2) sz.x=s2; else { f.x-=s2; sz.x-=s2; J+=ivec2(2,0); } } else if(r2<.2&&sz.y>420.){ float s2=sz.y*.5; if(f.y<s2) sz.y=s2; else { f.y-=s2; sz.y-=s2; J+=ivec2(0,2); } }
  vec2 b2=min(f,sz-f); float bd=min(b2.x,b2.y); float t=az(J,3), t2=az(J,4), t3=az(J,5);
  vec3 c; float surco=1.; 
  if(t<.24) c=vec3(.052,.098,.022); else if(t<.38) c=vec3(.040,.076,.018); else if(t<.53){ c=vec3(.33,.245,.098); } else if(t<.64){ c=vec3(.245,.19,.105);} else if(t<.88){ c=vec3(.098,.122,.040); surco=0.; } else if(t<.96){ c=vec3(.105,.074,.048);} else c=vec3(.075,.115,.024);
  c*=.80+.42*t2; c=mix(c,c.grb*vec3(1.05,.97,1.),.10*t3);
  c*=1.+(n1.r-.5)*.55+(n1.a-.5)*.35; 
  if(surco>.5&&px<9.){ float d=t3<.5?f.x:f.y; float s=sin(d*6.2831853/ (px<1.2?1.4:9.)); c*=1.+s*.10*(1.-smoothstep(3.,9.,px)); }
  float w=max(px,1.); float al=1.-smoothstep(1.8,1.8+w,bd-.8); c=mix(c,vec3(.085,.092,.036),al*.75); 
  float ca=1.-smoothstep(6.,6.+w*1.2,camino); c=mix(c,vec3(.215,.165,.108)*(.85+.3*n1.g),ca*.92);
  arb=0.; float fila=az(J,6); if(fila<.30){ float e=fila<.15?abs(f.x-9.):abs(f.y-9.); arb=(1.-smoothstep(5.,7.+w,e))*(.55+.45*smoothstep(.35,.6,n1.g)); }
  c=mix(c,vec3(.024,.040,.013),arb*.9); return c; }
float zonaU(vec2 p,out float ang){ vec2 g=p/2400.; vec2 i=floor(g),f=g-i; float m=9.; ivec2 b=ivec2(0); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ ivec2 k=ivec2(i)+ivec2(x,y); vec2 r=vec2(x,y)+vec2(az(k,7),az(k,8))-f; float d=dot(r,r); if(d<m){m=d;b=k;} } ang=az(b,9)*1.5708; return m; }
vec3 ciudad(vec2 p,float px,float den,vec4 n1,out float luz){
  float a; zonaU(p,a); vec2 q=rot(p,a); vec2 C=vec2(112.,104.); vec2 id=floor(q/C),f=q-id*C; vec2 b=min(f,C-f); float ca=min(b.x,b.y); ivec2 I=ivec2(id);
  vec3 med=mix(vec3(.105,.098,.070),vec3(.150,.140,.125),den); float lod=smoothstep(2.5,16.,px);
  vec2 L=vec2(11.,26.); vec2 g=f; if(b.y>26.||b.x<b.y){ g=f.yx; } vec2 li=floor(g/L), lf=g-li*L; ivec2 K=I*13+ivec2(li)+ivec2(b.x<b.y?7:0,0); float t=az(K,1),t2=az(K,2),t3=az(K,3);
  vec3 te=t<.30?vec3(.225,.215,.20):t<.52?vec3(.235,.105,.062):t<.70?vec3(.13,.125,.12):t<.84?vec3(.38,.375,.36):vec3(.19,.12,.08); te*=.72+.5*t2; float ed=step(1.-(.25+.7*den),t3)*smoothstep(450.,1100.,length(vRel)); 
  vec3 pt=vec3(.062,.088,.028)*(.7+.7*n1.g); vec3 c=mix(pt,te,ed*step(1.2,lf.x)*step(3.,lf.y)*.96); float cen=smoothstep(30.,40.,ca); c=mix(c,pt*1.1,cen*.7);
  float plaza=step(.955,az(I,5)); c=mix(c,vec3(.055,.090,.026)*(.8+.5*n1.g),plaza*step(8.,ca));
  float w=max(px,.5); float ve=1.-smoothstep(7.5,7.5+w,ca), as=1.-smoothstep(4.6,4.6+w,ca); c=mix(c,vec3(.20,.195,.18),ve); c=mix(c,vec3(.088,.088,.090),as); float ab=smoothstep(.53,.68,n1.g+.10*(1.-den)); c=mix(c,vec3(.030,.052,.016),ab*(1.-smoothstep(9.,11.,ca))*smoothstep(4.5,6.,ca)*.9);
  c=mix(c,med*(.72+.56*n1.a),lod); 
  float dl=32.; vec2 u=vec2(mod(b.x<b.y?f.y:f.x,dl)-dl*.5,ca-5.5); float ra=max(2.4,px*1.1); luz=exp(-dot(u,u)/(ra*ra*2.))*min(1.,9./(ra*ra))*1.0; float hz=exp(-dot(u,u)/150.)*.030; luz=mix(luz*3.+hz,.020*(.55+.9*n1.a),smoothstep(3.,14.,px)); luz*=.55+.45*step(.06,az(K,6)); return c; }
`;
const FC = /* glsl */`{
 vec2 p=vMundo.xz; float dist=length(vRel); vec3 vd=-vRel/max(dist,.01); float px=dist*uPix/max(vd.y,.035); gEmi=vec3(0); gRug=1.; gN=vec3(0,1,0);
 vec4 m=masc(p); vec4 n1=texture2D(uRuido,p/1900.), n2=texture2D(uRuido,p/173.), n3=texture2D(uRuido,p/19.), n4=texture2D(uRuido,p/3.1);
 vec4 nn=vec4(n1.r,n2.g,n3.g,n1.a); nn.g=mix(n3.g,n2.g,smoothstep(.2,3.,px)); 
 float sd=m.y+(n2.r-.5)*min(m.w*.35,14.); float ag=smoothstep(-px*.4-.4,px*.4+.4,sd); vec3 c; float arb=0.;
 if(ag<1.){
   c=campo(p,px,vec4(n1.r,nn.g,n3.g,n2.a),arb);
   float ur=smoothstep(.035,.30,m.x+(n1.a-.5)*.06); if(ur>.004){ float lz; float den=smoothstep(.12,.75,m.x); vec3 u=ciudad(p,px,den,vec4(n1.r,nn.g,n3.g,n2.a),lz); float k=smoothstep(.12,.6,ur+(n2.g-.5)*.3); c=mix(c,u,k); gEmi+=vec3(1.,.62,.27)*lz*uNoche*k*(.5+.9*den)*1.15; }
   float pd=1e9; for(int i=0;i<9;i++) pd=min(pd,sdS(p,uPis[i])); float ae=1.-smoothstep(300.,420.,pd+(n2.r-.5)*120.); vec3 cesp=vec3(.082,.118,.034)*(.75+.5*n2.r)*(1.+.35*(n3.r-.5)); cesp=mix(cesp,vec3(.165,.145,.066),smoothstep(.5,.78,n2.a)*.55); c=mix(c,cesp,ae*(1.-smoothstep(.2,.5,m.x))); if(ae>.5) arb=0.;
   float vz=smoothstep(.35,.7,m.z+(n2.r-.5)*.5)*(1.-ae); vec3 mo=mix(vec3(.030,.050,.016),vec3(.070,.095,.030),smoothstep(.35,.65,nn.g))*(.8+.5*n3.r); c=mix(c,mo,vz*.88);
   float cer=1.-smoothstep(.3,9.,px); c*=1.+cer*((n3.g-.5)*.7+(n4.g-.5)*.8); 
   float hum=smoothstep(-26.,-2.,sd); c=mix(c,vec3(.085,.072,.045)*(.8+.5*n2.g),hum*.75);
   float am=(1.-smoothstep(.15,3.5,px)); vec2 g=(vec2(texture2D(uRuido,p/3.1+vec2(.004,0)).g,texture2D(uRuido,p/3.1+vec2(0,.004)).g)-n4.g)*am*5.+(vec2(texture2D(uRuido,p/19.+vec2(.004,0)).g,texture2D(uRuido,p/19.+vec2(0,.004)).g)-n3.g)*(1.-smoothstep(1.,12.,px))*3.; gN=normalize(vec3(-g.x,1.,-g.y));
 }
 gAgua=ag; if(ag>0.){ vec3 nw; float amp=clamp(length(uVientoS)/6.,.12,1.5)*mix(.28,1.,smoothstep(150.,3000.,sd)); gerstner(p,amp,px,nw); vec2 r=(texture2D(uRuido,p/7.3+uVientoS*uT*.011).ga+texture2D(uRuido,p.yx/11.7-uVientoS.yx*uT*.008).ag-1.)*(1.-smoothstep(.05,2.2,px)); nw=normalize(nw+vec3(r.x,0.,r.y)*.20*min(amp+.25,1.)); 
   float gr=smoothstep(900.,6000.,sd); vec3 rio=mix(vec3(.105,.094,.058),vec3(.165,.112,.062),gr)*(.82+.36*n1.r); float cr=smoothstep(.5,.9,n2.r)*.10; rio*=1.+cr; c=ag<1.?mix(c,rio,ag):rio; gN=normalize(mix(gN,nw,ag)); float rl=clamp(.045+.06*amp+smoothstep(.4,60.,px)*.24*sqrt(amp),.04,.42); gRug=mix(1.,rl,ag);
   float esp=smoothstep(.012,.05,1.-nw.y)*smoothstep(.55,.85,n3.g)*smoothstep(.7,1.3,amp)*(1.-smoothstep(1.,8.,px)); c=mix(c,vec3(.6),esp*.7*ag); gEmi*=1.-ag; }
 diffuseColor.rgb=c; }`;
export class Suelo {
  constructor(escena, mundo, r) {
    this.m = mundo; const tex = (im, i) => { const m = mundo.masks[i], t = new THREE.DataTexture(new Uint8Array(m.d.buffer), m.w, m.h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    const re = k => { const m = mundo.masks[k]; return new THREE.Vector4(m.x0, m.z0, m.x1 - m.x0, m.z1 - m.z0); }; const al = new THREE.DataTexture(mundo.alt, NA, MA, THREE.RedFormat, THREE.FloatType); al.minFilter = al.magFilter = THREE.NearestFilter; al.needsUpdate = true;
    this.u = { tMu: { value: tex(0, 0) }, tMe: { value: tex(0, 1) }, tCh: { value: tex(0, 2) }, rMu: { value: re(0) }, rMe: { value: re(1) }, rCh: { value: re(2) }, tAl: { value: al }, rAl: { value: new THREE.Vector4(mundo.x0, mundo.z0, mundo.dx, mundo.dz) }, uAer: { value: mundo.aer.map(a => new THREE.Vector4(a.x, a.z, a.h, 0)) }, uPis: { value: [...mundo.aer.flatMap(a => a.pistas.map(p => new THREE.Vector4(p.A.x, p.A.z, p.B.x, p.B.z))), new THREE.Vector4(1e7, 0, 1e7, 1)].slice(0, 9) }, uPix: { value: .001 } }; while (this.u.uPis.value.length < 9) this.u.uPis.value.push(new THREE.Vector4(1e7, 0, 1e7, 1));
    const mat = this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    parchar(mat, { clave: 'suelo', uniforms: this.u, vPars: `uniform float uT; ${OLAS}\n${MASC}\n${ALTURA}`,
      vCuerpo: `{ vec2 w=(modelMatrix*vec4(position,1.)).xz; transformed.y+=alturaS(w); float dc=length(w-cameraPosition.xz); if(dc<900.){ vec4 mk=masc(w); if(mk.y>2.){ vec3 nn; vec3 o=gerstner(w,clamp(length(uVientoS)/6.,.12,1.5)*mix(.28,1.,smoothstep(150.,3000.,mk.y)),3.,nn); transformed+=o*(1.-smoothstep(300.,850.,dc))*smoothstep(2.,30.,mk.y); } } }`,
      fPars: F, fColor: FC, fRug: 'roughnessFactor=gRug;', fNormal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);', fEmi: 'totalEmissiveRadiance+=gEmi;' });
    this.grupo = new THREE.Group(); escena.add(this.grupo); this.niv = []; const N = 64;
    const geo = hueco => { const g = new THREE.BufferGeometry(), v = [], ix = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) v.push(i - N / 2, 0, j - N / 2); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (hueco && i >= 18 && i < 46 && j >= 18 && j < 46) continue; const a = j * (N + 1) + i; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((N + 1) ** 2 * 2), 2)); g.setIndex(ix); return g; };
    const g0 = geo(false), g1 = geo(true); for (let L = 0; L < 12; L++) { const m = new THREE.Mesh(L ? g1 : g0, mat); const c = 2.5 * 2 ** L; m.scale.set(c, 1, c); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = L; this.grupo.add(m); this.niv.push([m, c]); }
  }
  actualizar(cam, alto) { const p = cam.position; for (const [m, c] of this.niv) { m.position.set(Math.round(p.x / (2 * c)) * 2 * c, 0, Math.round(p.z / (2 * c)) * 2 * c); m.updateMatrixWorld(); } this.u.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / alto; }
}
