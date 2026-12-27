// Nubes volumetricas: raymarching de una capa de cumulos con ruido Perlin-Worley 3D generado en GPU,
// luz del sol con atenuacion de Beer + efecto polvo, y acumulacion temporal con reproyeccion.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { U, CIELO_MUESTRA, NUBES_SOMBRA } from './glsl.js';
const VS = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HASH = /* glsl */`
vec3 h3(vec3 p,float per){ p=mod(p,per); uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z); uvec3 r=n*uvec3(1597334673u,3812015801u,2798796415u); return vec3(r)*(1./4294967295.); }
float worley(vec3 p,float per){ vec3 i=floor(p),f=fract(p); float m=1.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 r=g+h3(i+g,per)-f; m=min(m,dot(r,r)); } return 1.-sqrt(m); }
float grad(vec3 i,vec3 f,float per){ vec3 g=h3(i,per)*2.-1.; return dot(g,f); }
float perlin(vec3 p,float per){ vec3 i=floor(p),f=fract(p); vec3 u=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(grad(i,f,per),grad(i+vec3(1,0,0),f-vec3(1,0,0),per),u.x),mix(grad(i+vec3(0,1,0),f-vec3(0,1,0),per),grad(i+vec3(1,1,0),f-vec3(1,1,0),per),u.x),u.y),
            mix(mix(grad(i+vec3(0,0,1),f-vec3(0,0,1),per),grad(i+vec3(1,0,1),f-vec3(1,0,1),per),u.x),mix(grad(i+vec3(0,1,1),f-vec3(0,1,1),per),grad(i+vec3(1,1,1),f-vec3(1,1,1),per),u.x),u.y),u.z); }`;
const F3D = /* glsl */`precision highp float; precision highp int; varying vec2 vUv; uniform float uZ; ${HASH}
void main(){ vec3 p=vec3(vUv,uZ); float pf=0.,a=.5; for(int i=0;i<4;i++){ float k=4.*exp2(float(i)); pf+=a*perlin(p*k,k); a*=.5; } pf=clamp(pf*.9+.5,0.,1.);
 float w=worley(p*4.,4.)*.625+worley(p*8.,8.)*.25+worley(p*16.,16.)*.125; float pw=clamp((pf-(w-1.))/(1.-(w-1.)),0.,1.);
 float d=worley(p*8.,8.)*.625+worley(p*16.,16.)*.25+worley(p*32.,32.)*.125; gl_FragColor=vec4(pw,d,w,1.); }`;
const FCLI = /* glsl */`precision highp float; precision highp int; varying vec2 vUv; ${HASH}
void main(){ vec3 p=vec3(vUv,.37); float f=0.,a=.5; for(int i=0;i<4;i++){ float k=6.*exp2(float(i)); f+=a*perlin(p*vec3(k,k,1.),k); a*=.5; } f=clamp(f*1.25+.5,0.,1.);
 float w=worley(vec3(vUv*13.,.5),13.)*.7+worley(vec3(vUv*26.,.5),26.)*.3; float c=clamp(f*.52+w*.62-.07,0.,1.);
 float w2=worley(vec3(vUv*19.,2.5),19.)*.6+worley(vec3(vUv*38.,3.5),38.)*.4; gl_FragColor=vec4(c,w2,f,1.); }`;
const FNUBE = /* glsl */`
precision highp float; precision highp sampler3D; varying vec2 vUv;
uniform sampler2D tDepth; uniform sampler3D tR; uniform mat4 uPInv, uCamR; uniform vec3 uCam; uniform float uLog,uFr,uPasos,uCuadroK; uniform vec2 uRes;
${CIELO_MUESTRA}\n${NUBES_SOMBRA}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float dn(vec3 p,bool fino,out float hh){ float h=(p.y-uNubeBase)/(uNubeTope-uNubeBase); hh=h; if(h<=0.||h>=1.) return 0.;
  float c=coberturaN(p.xz); if(c<=.004) return 0.;
  float tope=.22+.78*c; float pf=smoothstep(0.,.07,h)*(1.-smoothstep(tope*.45,tope,h)); float b=c*pf; if(b<=.01) return 0.;
  vec3 q=vec3(p.x+uVientoN.x,p.y*1.15,p.z+uVientoN.y); float n=textureLod(tR,q/2900.,0.).r; float d=(b-(1.-n)*.78)/(1.-(1.-n)*.78); if(d<=0.) return 0.;
  if(fino){ float w=textureLod(tR,(q+vec3(uT*2.,uT*-1.2,0.))/610.,0.).g; float er=mix(1.-w,w,clamp(h*5.,0.,1.)); d=(d-er*.34)/(1.-er*.34); }
  return max(d,0.)*(.45+.55*smoothstep(0.,.5,h)); }
float hg(float c,float g){ return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5); }
float luz(vec3 p){ float o=0.,s=35.,hh; vec3 q=p; for(int i=0;i<5;i++){ q+=uSol*s; o+=dn(q,false,hh)*s; s*=1.75; } return o; }
void main(){
  vec4 v=uPInv*vec4(vUv*2.-1.,.5,1.); vec3 dv=normalize(v.xyz/v.w); vec3 d=normalize((uCamR*vec4(dv,0.)).xyz);
  float z=texture2D(tDepth,vUv).r; float w=exp2(z*uLog)-1.; float dist=z>=.99999?1e7:w/max(-dv.z,.05); if(dist<140.) dist=1e7;
  gl_FragColor=vec4(0.,0.,0.,1.); if(uNubeCob<.02) return;
  float t0,t1; float a=(uNubeBase-uCam.y),b=(uNubeTope-uCam.y);
  // curvatura terrestre aproximada: baja las nubes lejanas al horizonte
  if(abs(d.y)<1e-4) d.y=1e-4; float ta=a/d.y,tb=b/d.y; t0=max(0.,min(ta,tb)); t1=max(ta,tb); if(t1<=0.) return; float lim=52000.; t1=min(min(t1,lim),dist); if(t0>=t1) return;
  float cs=dot(d,uSol); float f1=mix(hg(cs,.62),hg(cs,-.18),.42), f2=mix(hg(cs*.75,.4),.0795775,.4);
  vec3 cAlto=cieloEn(vec3(0.05,.95,0.))*1.25, cBajo=cieloEn(vec3(uSol.x,.12,uSol.z))*.62+vec3(.18,.2,.13)*uSolCol*.06*max(uSol.y,0.);
  float T=1.; vec3 L=vec3(0); float md=0.,mw=0.; float t=t0; float j=ign(gl_FragCoord.xy+5.588238*mod(uFr,64.)); float base=max((t1-t0)/uPasos,28.); float vac=0.; bool prim=true;
  for(int i=0;i<160;i++){ float dt=min(max(base,t*.011),420.); if(prim){ t+=dt*j; prim=false; } if(t>=t1||T<.012||float(i)>uPasos*1.8) break;
    vec3 p=uCam+d*t; float hh; float s=dn(p,t<16000.,hh);
    if(s>.002){ if(vac>0.){ t-=dt*.6; vac=0.; continue; } float ext=s*.046; float o=luz(p)*.046; float bs=1./(1.+0.); 
      vec3 E=uSolCol*(exp(-o)*f1*1.0+exp(-o*.32)*f2*.62+exp(-o*.10)*.0795775*.30)*6.2831853*.62*(1.-exp(-ext*220.)*.55);
      vec3 A=mix(cBajo,cAlto,smoothstep(0.,1.,hh))*.62*(.55+.45*hh);
      vec3 S=(E+A); float at=exp(-ext*dt); L+=T*S*(1.-at); md+=t*T*(1.-at); mw+=T*(1.-at); T*=at; t+=dt; }
    else { vac=1.; t+=dt*1.7; } }
  float al=1.-T; if(al>.003){ float m=md/max(mw,1e-4); vec3 bx=vec3(5.8,13.5,33.1)*1e-6*exp(-uCam.y/8000.)*.75+vec3(1.15)/uVis*.6; vec3 Ta=exp(-bx*m); vec3 h=cieloEn(normalize(vec3(d.x,max(d.y,0.)*.6+.03,d.z))); L=L*Ta+h*(1.-Ta)*al; float fl=1.-smoothstep(34000.,52000.,m); L*=fl; T=1.-al*fl; }
  gl_FragColor=vec4(L,T);
}`;
const FTEMP = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tN,tH; uniform mat4 uPInv,uCamR,uPrev; uniform vec3 uCam; uniform float uAlt,uMez; uniform vec2 uRes; uniform float uNubeBase,uNubeTope;
void main(){ vec4 c=texture2D(tN,vUv); vec4 a=c,b=c,m=c; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ if(x==0&&y==0)continue; vec4 s=texture2D(tN,vUv+vec2(x,y)/uRes); a=min(a,s); b=max(b,s); m+=s; } m/=9.;
 vec4 v=uPInv*vec4(vUv*2.-1.,.5,1.); vec3 d=normalize((uCamR*vec4(normalize(v.xyz/v.w),0.)).xyz); float hm=(uNubeBase+uNubeTope)*.5-uCam.y; float t=abs(d.y)>.004?hm/d.y:20000.; if(t<0.) t=20000.; t=clamp(t,900.,30000.);
 vec4 q=uPrev*vec4(d*t,1.); vec2 pu=q.xy/q.w*.5+.5; float ok=(q.w>0.&&pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.)?uMez:0.; vec4 h=texture2D(tH,pu); vec4 e=(b-a)*.35+.01; h=clamp(h,a-e,b+e); gl_FragColor=mix(mix(c,m,.5),h,ok); }`;
export class Nubes {
  constructor(r) {
    this.r = r; const q = (f, u, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...o }));
    const N = 64; this.rt3 = new THREE.WebGL3DRenderTarget(N, N, N, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false }); const t = this.rt3.texture; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = false;
    const g = q(F3D, { uZ: { value: 0 } }); for (let i = 0; i < N; i++) { g.material.uniforms.uZ.value = (i + .5) / N; r.setRenderTarget(this.rt3, i); g.render(r); } g.dispose();
    this.cli = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); const c = q(FCLI, {}); r.setRenderTarget(this.cli); c.render(r); c.dispose(); r.setRenderTarget(null); U.uClima.value = this.cli.texture;
    this.u = { ...U, tDepth: { value: null }, tR: { value: t }, uPInv: { value: new THREE.Matrix4() }, uCamR: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uLog: { value: 1 }, uFr: { value: 0 }, uPasos: { value: 48 }, uRes: { value: new THREE.Vector2(1, 1) } };
    this.qN = q(FNUBE, this.u); this.uT = { tN: { value: null }, tH: { value: null }, uPInv: this.u.uPInv, uCamR: this.u.uCamR, uCam: this.u.uCam, uPrev: { value: new THREE.Matrix4() }, uMez: { value: .88 }, uRes: this.u.uRes, uNubeBase: U.uNubeBase, uNubeTope: U.uNubeTope }; this.qT = q(FTEMP, this.uT);
    const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.a = mk(); this.h = [mk(), mk()]; this.i = 0; this.corte = true;
  }
  tam(w, h, esc) { this.w = Math.max(8, Math.round(w * esc)); this.al = Math.max(8, Math.round(h * esc)); [this.a, ...this.h].forEach(t => t.setSize(this.w, this.al)); this.u.uRes.value.set(this.w, this.al); this.corte = true; }
  // dibuja y devuelve la textura final de nubes (rgb luz, a transmitancia)
  render(depth, cam, prevRel, logK) {
    const u = this.u; u.tDepth.value = depth; u.uPInv.value.copy(cam.projectionMatrixInverse); u.uCamR.value.extractRotation(cam.matrixWorld); u.uCam.value.setFromMatrixPosition(cam.matrixWorld); u.uLog.value = logK; u.uFr.value++;
    this.r.setRenderTarget(this.a); this.qN.render(this.r); const p = this.h[this.i], n = this.h[this.i ^= 1];
    this.uT.tN.value = this.a.texture; this.uT.tH.value = p.texture; this.uT.uPrev.value.copy(prevRel); this.uT.uMez.value = this.corte ? 0 : .88; this.corte = false; this.r.setRenderTarget(n); this.qT.render(this.r); return n.texture;
  }
}
