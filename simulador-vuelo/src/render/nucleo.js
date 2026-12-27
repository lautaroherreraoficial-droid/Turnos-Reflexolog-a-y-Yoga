// Pipeline de imagen: escena HDR -> nubes volumetricas -> motion blur por velocidad -> bloom -> lente y pelicula (ACES).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Cielo } from './cielo.js'; import { Nubes } from './nubes.js'; import { U } from './glsl.js'; import { ruidoTex } from './texturas.js';
const VS = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const CALIDADES = {
  baja: { px: .7, msaa: 0, nubes: .33, pasos: 22, sombra: 1024, bloom: true, mblur: 0, ciudad: 3200, arboles: .35, reflejo: false },
  media: { px: .85, msaa: 2, nubes: .4, pasos: 32, sombra: 2048, bloom: true, mblur: 6, ciudad: 4800, arboles: .65 },
  alta: { px: 1, msaa: 4, nubes: .5, pasos: 44, sombra: 2048, bloom: true, mblur: 8, ciudad: 6500, arboles: 1 },
  ultra: { px: 1.5, msaa: 4, nubes: .75, pasos: 64, sombra: 4096, bloom: true, mblur: 12, ciudad: 9000, arboles: 1.4 },
};
const FCOMP = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tC,tN,tD; uniform float uLog; uniform bool uHay;
void main(){ vec4 c=texture2D(tC,vUv); if(uHay){ float z=texture2D(tD,vUv).r; float w=exp2(z*uLog)-1.; vec4 n=texture2D(tN,vUv); if(w<140.&&z<.99999){ n=vec4(0.,0.,0.,1.);} c.rgb=c.rgb*n.a+n.rgb; } if(!(c.r>=0.&&c.r<1e5)) c.rgb=vec3(0); gl_FragColor=vec4(min(c.rgb,vec3(400.)),1.); }`;
const FMB = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tC,tD; uniform float uLog,uK,uR2; uniform int uN; uniform mat4 uPInv,uCamR,uPrev,uPrevAv; uniform vec3 uAv; uniform vec2 uRes;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ float z=texture2D(tD,vUv).r; vec4 v=uPInv*vec4(vUv*2.-1.,.5,1.); vec3 dv=normalize(v.xyz/v.w); float w=z>=.99999?60000.:exp2(z*uLog)-1.; vec3 p=(uCamR*vec4(dv*(w/max(-dv.z,.05)),0.)).xyz;
 vec3 q=p-uAv; vec4 a=dot(q,q)<uR2?uPrevAv*vec4(p,1.):uPrev*vec4(p,1.); vec2 vel=(vUv-(a.xy/a.w*.5+.5))*uK; float l=length(vel*uRes); if(a.w<=0.||l<1.){ gl_FragColor=texture2D(tC,vUv); return; } vel*=min(1.,uRes.y*.045/l);
 vec3 s=vec3(0); float j=ign(gl_FragCoord.xy)-.5; for(int i=0;i<16;i++){ if(i>=uN) break; float t=(float(i)+.5+j)/float(uN)-.5; s+=min(texture2D(tC,vUv+vel*t).rgb,vec3(60.)); } gl_FragColor=vec4(s/float(uN),1.); }`;
const FFIN = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D tC; uniform float uExp,uT,uAsp,uVin,uGr,uCA,uSat,uFun,uRojo,uGris; uniform vec3 uFl; uniform vec3 uFlC; uniform vec2 uRes;
vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; v=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
float disco(vec2 p,vec2 c,float r,float s){ return smoothstep(r,r*(1.-s),length((p-c)*vec2(uAsp,1.))); }
void main(){ vec2 c=vUv-.5; float r2=dot(c,c); vec2 k=c*r2*uCA; vec3 x=vec3(texture2D(tC,vUv+k).r,texture2D(tC,vUv).g,texture2D(tC,vUv-k).b);
 // nitidez suave
 vec2 e=1./uRes; vec3 n=(texture2D(tC,vUv+vec2(e.x,0)).rgb+texture2D(tC,vUv-vec2(e.x,0)).rgb+texture2D(tC,vUv+vec2(0,e.y)).rgb+texture2D(tC,vUv-vec2(0,e.y)).rgb)*.25; vec3 dn=x-n; x+=clamp(dn,-.25*x,.25*x)*.45;
 // destellos de lente
 if(uFl.z>.001){ vec2 s=uFl.xy; vec2 d=.5-s; float g=0.; vec3 f=vec3(0); f+=vec3(1.,.55,.25)*disco(vUv,s+d*1.55,.045,.6)*.10; f+=vec3(.35,.8,.6)*disco(vUv,s+d*2.15,.085,.35)*.05; f+=vec3(.5,.6,1.)*disco(vUv,s+d*2.6,.03,.8)*.12; f+=vec3(1.,.7,.4)*disco(vUv,s+d*.62,.02,.8)*.12; float L=length((vUv-s)*vec2(uAsp,1.)); f+=uFlC*(.10*exp(-L*5.)+.05*exp(-L*1.6)); vec2 q=(vUv-s)*vec2(uAsp,1.); float an=atan(q.y,q.x); f+=uFlC*pow(abs(cos(an*3.)),60.)*exp(-L*7.)*.35; x+=f*uFl.z/max(uExp,.2); }
 x*=uExp; float v=1.-uVin*smoothstep(.12,.62,r2); x*=v; x=aces(x*1.12); float l=dot(x,vec3(.2126,.7152,.0722)); x=mix(vec3(l),x,uSat*(1.-uGris));
 x=mix(x*12.92,1.055*pow(max(x,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,x)); float g=fract(sin(dot(gl_FragCoord.xy+fract(uT)*vec2(61.7,37.3),vec2(12.9898,78.233)))*43758.5453); x+=(g-.5)*uGr*(1.-.6*l); x=mix(x,vec3(.45,.02,.0)*l,uRojo); gl_FragColor=vec4(x*uFun,1.); }`;
export class Nucleo {
  constructor(lienzo, calidad = 'alta') {
    const r = this.r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = false;
    this.escena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .06, 170000); U.uRuido.value = ruidoTex(); this.cielo = new Cielo(r, this.escena); this.nubes = new Nubes(r);
    const q = (f, u) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false }));
    const uLog = this.uLog = { value: Math.log2(this.cam.far + 1) }; this.uC = { tC: { value: null }, tN: { value: null }, tD: { value: null }, uLog, uHay: { value: true } }; this.qC = q(FCOMP, this.uC);
    this.uM = { tC: { value: null }, tD: { value: null }, uLog, uK: { value: .5 }, uR2: { value: 40 }, uN: { value: 8 }, uPInv: this.nubes.u.uPInv, uCamR: this.nubes.u.uCamR, uPrev: { value: new THREE.Matrix4() }, uPrevAv: { value: new THREE.Matrix4() }, uAv: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2() } }; this.qM = q(FMB, this.uM);
    this.uF = { tC: { value: null }, uExp: { value: .6 }, uT: { value: 0 }, uAsp: { value: 1 }, uVin: { value: .34 }, uGr: { value: .022 }, uCA: { value: .0026 }, uSat: { value: 1.06 }, uFun: { value: 1 }, uRojo: { value: 0 }, uGris: { value: 0 }, uFl: { value: new THREE.Vector3() }, uFlC: { value: new THREE.Color(1, .9, .7) }, uRes: this.uM.uRes }; this.qF = q(FFIN, this.uF);
    this.prevVP = new THREE.Matrix4(); this.prevAv = new THREE.Matrix4(); this.m1 = new THREE.Matrix4(); this.m2 = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.flare = 0; this.fijarCalidad(calidad);
  }
  fijarCalidad(c) { this.cal = c; this.q = CALIDADES[c]; this.cielo.sol.shadow.mapSize.set(this.q.sombra, this.q.sombra); this.cielo.sol.shadow.map?.dispose(); this.cielo.sol.shadow.map = null; this.nubes.u.uPasos.value = this.q.pasos; if (this.anchoC) this.tam(this.anchoC, this.altoC, true); }
  tam(w, h, forzar) {
    if (!forzar && w === this.anchoC && h === this.altoC) return; this.anchoC = w; this.altoC = h; const e = this.q.px * Math.min(window.devicePixelRatio || 1, 1.5) * (this.escalaDin ?? 1); this.r.setPixelRatio(1); this.r.setSize(Math.round(w * Math.max(e, .3)), Math.round(h * Math.max(e, .3)), false); const W = this.r.domElement.width, H = this.r.domElement.height;
    [this.rtE, this.rtA, this.rtB].forEach(t => { t?.depthTexture?.dispose(); t?.dispose(); }); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rtE = new THREE.WebGLRenderTarget(W, H, { ...o, samples: this.q.msaa }); this.rtE.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType); this.rtE.depthTexture.minFilter = this.rtE.depthTexture.magFilter = THREE.NearestFilter;
    this.rtA = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: false }); this.rtB = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: false }); this.nubes.tam(W, H, this.q.nubes); this.bloom?.dispose(); this.bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .30, .62, 1.0); this.bloom.setSize(W / 2 * 2, H / 2 * 2);
    this.uM.uRes.value.set(W, H); this.uF.uAsp.value = W / H; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.corte = true;
  }
  // av: Object3D del avion (o null), radio: esfera que lo contiene
  dibujar(dt, av, radio = 6.5) {
    const r = this.r, cam = this.cam; r.info.reset(); cam.updateMatrixWorld(); const cp = this.v.setFromMatrixPosition(cam.matrixWorld); U.uCamAlt.value = cp.y; this.cielo.domo.position.copy(cp);
    r.setRenderTarget(this.rtE); r.setClearColor(0x000000, 1); r.clear(true, true, false); r.render(this.escena, cam);
    const VP = this.m1.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (this.corte) { this.prevVP.copy(VP); if (av) this.prevAv.copy(av.matrixWorld); this.nubes.corte = true; this.corte = false; }
    const T = new THREE.Matrix4().makeTranslation(cp.x, cp.y, cp.z), prevRel = this.uM.uPrev.value.copy(this.prevVP).multiply(T);
    if (av) { this.uM.uPrevAv.value.copy(this.prevVP).multiply(this.prevAv).multiply(this.m2.copy(av.matrixWorld).invert()).multiply(T); this.uM.uAv.value.setFromMatrixPosition(av.matrixWorld).sub(cp); this.uM.uR2.value = radio * radio; } else this.uM.uR2.value = 0;
    this.nubes.u.uPInv.value.copy(cam.projectionMatrixInverse); this.nubes.u.uCamR.value.extractRotation(cam.matrixWorld); const D = this.rtE.depthTexture; const hay = this.uC.uHay.value = U.uNubeCob.value > .02 && !this.sinNubes; if (hay) this.uC.tN.value = this.nubes.render(D, cam, prevRel, this.uLog.value);
    this.uC.tC.value = this.rtE.texture; this.uC.tD.value = D; r.setRenderTarget(this.rtA); this.qC.render(r); let act = this.rtA, otro = this.rtB;
    if (this.q.mblur && this.mblur !== false && dt > 0) { this.uM.tC.value = act.texture; this.uM.tD.value = D; this.uM.uN.value = this.q.mblur; this.uM.uK.value = Math.min(1, (1 / 60) / dt) * .55; r.setRenderTarget(otro); this.qM.render(r); [act, otro] = [otro, act]; }
    if (this.q.bloom) { this.bloom.threshold = 1.15 / this.exp * 2.3; this.bloom.strength = .26 + .30 * U.uNoche.value; this.bloom.render(r, otro, act, dt, false); }
    // destello del sol: visible si esta en cuadro y nada lo tapa
    const s = this.v.copy(U.uSol.value).multiplyScalar(1000).add(cp).project(cam); let ob = 0; if (s.z < 1 && Math.abs(s.x) < 1.1 && Math.abs(s.y) < 1.1 && U.uSol.value.y > 0 && !this.solTapado) ob = 1 - Math.max(Math.abs(s.x), Math.abs(s.y)) ** 6 * .6; this.flare += (ob - this.flare) * Math.min(1, dt * 9); this.uF.uFl.value.set(s.x * .5 + .5, s.y * .5 + .5, Math.max(0, this.flare) * (1 - this.cielo.ultCub));
    this.uF.tC.value = act.texture; this.uF.uExp.value = this.exp; this.uF.uT.value = (this.uF.uT.value + dt) % 10; r.setRenderTarget(null); this.qF.render(r); this.prevVP.copy(VP); if (av) this.prevAv.copy(av.matrixWorld);
  }
}
