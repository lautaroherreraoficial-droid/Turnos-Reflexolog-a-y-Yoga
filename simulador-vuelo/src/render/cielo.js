// Cielo fisico: dispersion de Rayleigh + Mie + ozono (dispersion simple con aproximacion de rebotes), en una tabla
// de 256x192 que usan el fondo, la niebla, el agua, las nubes y los reflejos PBR.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { U, CIELO_MUESTRA, AEREA } from './glsl.js';
export const E_SOL = 20;
const bR = [5.8e-6, 13.5e-6, 33.1e-6], bO = [.65e-6, 1.88e-6, .085e-6];
// transmitancia hacia el sol (en CPU, para el color de la luz direccional)
export function transmitancia(solY, alt = 0, turb = 1) {
  const R = 6360e3, H = 60e3; const mu = solY, r0 = R + alt + 2; if (mu < -.12) return [0, 0, 0];
  const b = r0 * mu, disc = b * b + (R + H) ** 2 - r0 * r0, L = -b + Math.sqrt(disc), N = 40; let od = [0, 0, 0];
  for (let i = 0; i < N; i++) { const t = (i + .5) / N; const s = L * t * t, ds = L * 2 * t / N, h = Math.max(0, Math.sqrt(r0 * r0 + s * s + 2 * r0 * s * mu) - R), dr = Math.exp(-h / 8000), dm = Math.exp(-h / 1200) * 21e-6 * 1.1 * turb, dz = Math.max(0, 1 - Math.abs(h - 25e3) / 15e3); for (let c = 0; c < 3; c++) od[c] += (bR[c] * dr + dm + bO[c] * dz) * ds; }
  const oc = mu < 0 ? Math.max(0, 1 + mu / .02) : 1; return od.map(o => Math.exp(-o) * oc);
}
const FRAG = /* glsl */`
precision highp float; varying vec2 vUv; uniform vec3 uS; uniform vec3 uL; uniform float uAlt,uTurb,uE,uCubierto;
const float R=6360e3, TOP=6420e3; const vec3 bR=vec3(5.8,13.5,33.1)*1e-6, bO=vec3(.65,1.88,.085)*1e-6; 
vec2 esf(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; if(h<0.)return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h);}
vec3 dens(float h){ return vec3(exp(-h/8000.), exp(-h/1200.), max(0.,1.-abs(h-25e3)/15e3)); }
vec3 odSol(vec3 p,vec3 s){ float L=esf(p,s,TOP).y; vec3 o=vec3(0); for(int i=0;i<7;i++){ float t=(float(i)+.5)/7.; float d=L*t*t; o+=dens(max(0.,length(p+s*d)-R))*L*2.*t/7.; } return o; }
void main(){
  float a=vUv.x*6.2831853, v=(vUv.y-.5)*2., e=sign(v)*v*v*1.5707963; if(e<0.) e=max(e,-.0001);
  vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)), o=vec3(0,R+uAlt+5.,0);
  float L=esf(o,d,TOP).y; vec2 g=esf(o,d,R-400.); if(g.x>0.&&g.x<1e8) L=min(L,g.x);
  float mM=21e-6*uTurb; float cs=dot(d,uS); float fR=.0596831*(1.+cs*cs); float gg=.78; float fM=.0795775*(1.-gg*gg)/pow(1.+gg*gg-2.*gg*cs,1.5); float fMi=mix(fM,.0795775,.35);
  vec3 I=vec3(0), od=vec3(0), ms=vec3(0); const int N=28; float ant=0.;
  for(int i=0;i<N;i++){ float t=(float(i)+1.)/float(N); float s1=L*t*t; float ds=s1-ant; float s=(s1+ant)*.5; ant=s1;
    vec3 p=o+d*s; float h=max(0.,length(p)-R); vec3 q=dens(h); od+=q*ds*.5; 
    float mu=dot(normalize(p),uS); float osc=smoothstep(-.115-sqrt(h)*.00035,-.02-sqrt(h)*.00035,mu);
    vec3 os=odSol(p,uS); vec3 tau=bR*(od.x+os.x)+mM*1.1*(od.y+os.y)+bO*(od.z+os.z); vec3 T=exp(-tau)*osc;
    vec3 tv=exp(-(bR*od.x+mM*1.1*od.y+bO*od.z));
    I+=T*(bR*q.x*fR+mM*q.y*fMi)*ds; ms+=tv*(bR*q.x+mM*q.y*.8)*ds*osc*(.045+.05*max(mu,0.)); od+=q*ds*.5; }
  vec3 c=uE*(I+ms*vec3(.75,.9,1.1));
  c+=vec3(.0011,.0016,.0032)*(1.+2.*max(0.,d.y)) ; // brillo nocturno
  float lum=dot(c,vec3(.25,.6,.15)); c=mix(c,vec3(lum)*vec3(.93,.98,1.05)*mix(.75,1.15,smoothstep(0.,.8,d.y)),uCubierto);
  if(v<0.) c*=mix(1.,.55,smoothstep(0.,.45,-v));
  gl_FragColor=vec4(c,1.);
}`;
const DOMO_F = /* glsl */`
precision highp float; varying vec3 vD; uniform vec3 uLuna; uniform float uDisco,uCub2; ${CIELO_MUESTRA}
float h31(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){ vec3 d=normalize(vD); vec3 c=cieloEn(d);
  float s=dot(d,uSol); if(uDisco>.5){ float ex=smoothstep(.999955,.99998,s); c+=uSolCol*ex*900.*(1.-uCub2*.97); c+=uSolCol*(pow(max(s,0.),900.)*.9+pow(max(s,0.),90.)*.05)*(1.-uCub2*.9);
    if(uNoche>.02&&d.y>0.){ vec3 g=d*210.; vec3 i=floor(g); float r=h31(i); if(r>.9935){ vec3 f=fract(g)-.5; float b=smoothstep(.32,0.,length(f)); float m=pow(fract(r*917.),5.)*1.7+.12; c+=b*m*uNoche*vec3(1.,.95,.88+.3*fract(r*77.))*.55*smoothstep(0.,.22,d.y)*(1.-uCub2); }
      float l=dot(d,uLuna); c+=vec3(1.,.95,.85)*smoothstep(.99994,.99997,l)*6.*uNoche*(1.-uCub2); c+=vec3(.5,.6,.8)*pow(max(l,0.),600.)*.12*uNoche; } }
  gl_FragColor=vec4(c,1.); }`;
export class Cielo {
  constructor(renderer, escena) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(256, 192, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FRAG, uniforms: { uS: { value: new THREE.Vector3() }, uL: { value: new THREE.Vector3() }, uAlt: { value: 0 }, uTurb: { value: 1 }, uE: { value: E_SOL }, uCubierto: { value: 0 } }, depthTest: false, depthWrite: false });
    this.quad = new FullScreenQuad(this.mat); U.uCielo.value = this.rt.texture;
    const vs = 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }';
    const mk = d => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: DOMO_F, side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, uDisco: { value: d }, uCub2: { value: 0 } } });
    this.domo = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mk(1)); this.domo.frustumCulled = false; this.domo.renderOrder = -1000; escena.add(this.domo);
    this.envEsc = new THREE.Scene(); this.envDomo = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), mk(0)); this.envDomo.frustumCulled = false; this.envEsc.add(this.envDomo);
    this.pmrem = new THREE.PMREMGenerator(renderer); this.escena = escena; escena.environmentIntensity = 1.75; this.ultSol = new THREE.Vector3(9, 9, 9); this.ultAlt = -999;
    this.sol = new THREE.DirectionalLight(0xffffff, 3); this.sol.castShadow = true; escena.add(this.sol, this.sol.target);
    const s = this.sol.shadow; s.mapSize.set(2048, 2048); s.camera.left = s.camera.bottom = -24; s.camera.right = s.camera.top = 24; s.camera.near = 1; s.camera.far = 260; s.bias = -.0004; s.normalBias = .025;
    this.luna = new THREE.DirectionalLight(0x9fb6ff, 0); escena.add(this.luna, this.luna.target);
  }
  // hora solar local (0-24) -> direccion del sol, latitud -34.7, 21 de diciembre aprox
  fijarHora(hora, dia = 350) {
    const dec = -23.44 * Math.cos((dia + 10) / 365 * 2 * Math.PI) * Math.PI / 180, lat = -34.7 * Math.PI / 180, H = (hora - 12.9) * 15 * Math.PI / 180; // mediodia solar ~12:54 en Bs. As.
    const y = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), este = -Math.cos(dec) * Math.sin(H), norte = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(H);
    U.uSol.value.set(este, y, -norte).normalize(); U.uNoche.value = THREE.MathUtils.smoothstep(-y, .02, .16); this.hora = hora;
  }
  actualizar(centro, alt, cubierto, forzar) {
    const S = U.uSol.value, u = this.mat.uniforms; const cambia = forzar || S.distanceTo(this.ultSol) > .004 || Math.abs(alt - this.ultAlt) > 150 || Math.abs(cubierto - (this.ultCub ?? -1)) > .02;
    const T = transmitancia(S.y, alt, u.uTurb.value), nub = 1 - .93 * cubierto; U.uSolCol.value.setRGB(T[0], T[1], T[2]).multiplyScalar(E_SOL * nub);
    const I = Math.max(T[0], T[1], T[2], 1e-4); this.sol.color.setRGB(T[0] / I, T[1] / I, T[2] / I); this.sol.intensity = E_SOL * I * nub; this.sol.visible = this.sol.intensity > .02;
    const d = S.y > .02 ? S : S.clone().setY(.02).normalize(); this.sol.position.copy(centro).addScaledVector(d, 120); this.sol.target.position.copy(centro);
    U.uLuna.value.set(-.45, .62, .64).normalize(); this.luna.position.copy(centro).addScaledVector(U.uLuna.value, 100); this.luna.target.position.copy(centro); this.luna.intensity = .055 * U.uNoche.value * (1 - .7 * cubierto);
    if (cambia) {
      u.uS.value.copy(S); u.uAlt.value = Math.max(0, alt); u.uCubierto.value = cubierto * .9; this.r.setRenderTarget(this.rt); this.quad.render(this.r); this.r.setRenderTarget(null);
      this.domo.material.uniforms.uCub2.value = cubierto; const act = forzar || S.distanceTo(this.ultEnv ?? this.ultSol) > .02 || Math.abs(cubierto - (this.ultCub ?? -1)) > .02; this.ultSol.copy(S); this.ultAlt = alt; this.ultCub = cubierto;
      if (act) { const old = this.env; this.env = this.pmrem.fromScene(this.envEsc, 0, .1, 20); this.escena.environment = this.env.texture; old?.dispose(); (this.ultEnv ??= new THREE.Vector3()).copy(S); }
    }
    // exposicion automatica segun la altura del sol
    const lum = .30 + 2.0 * Math.max(0, S.y) ** .55 * nub + .9 * THREE.MathUtils.smoothstep(S.y, -.12, .12); this.exposicion = S.y > .12 ? .66 / Math.max(.75, lum * .55) : THREE.MathUtils.lerp(4.2, .82, THREE.MathUtils.smoothstep(S.y, -.17, .12));
  }
}
