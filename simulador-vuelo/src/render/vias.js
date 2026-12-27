// Autopistas, rutas, vias de tren y rios reales, como cintas con ancho minimo en pantalla y transito animado en GPU.
import * as THREE from 'three';
import { U, parchar } from './glsl.js'; import { DAT } from './mundo.js';
const TIPOS = { autopista: [0, 12.5], troncal: [1, 10.5], primaria: [2, 9], secundaria: [3, 7.5], tren: [4, 5], rio: [5, 18], arroyo: [6, 7] };
export class Vias {
  constructor(escena, mundo, u) {
    const T = 9000, tiles = new Map(); this.puntos = {};
    for (const [k, [tipo, ancho]] of Object.entries(TIPOS)) for (const l of DAT.vias[k]) {
      let x = l[0] * 2, z = l[1] * 2; const P = [[x, z]]; for (let i = 2; i < l.length; i += 2) { const nx = x + l[i] * 2, nz = z + l[i + 1] * 2, d = Math.hypot(nx - x, nz - z), n = Math.max(1, Math.ceil(d / 350)); for (let j = 1; j <= n; j++) P.push([x + (nx - x) * j / n, z + (nz - z) * j / n]); x = nx; z = nz; }
      let u0 = Math.random() * 5000; const N = P.length, nor = []; for (let i = 0; i < N; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; nor.push([-dz / L, dx / L]); }
      for (let i = 0; i < N - 1; i++) { const a = P[i], b = P[i + 1], key = Math.floor(a[0] / T) + ',' + Math.floor(a[1] / T); let t = tiles.get(key); if (!t) { t = { p: [], n: [], d: [], i: [], ox: (Math.floor(a[0] / T) + .5) * T, oz: (Math.floor(a[1] / T) + .5) * T }; tiles.set(key, t); }
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), v = t.p.length / 3; for (const [q, m, uu] of [[a, nor[i], u0], [b, nor[i + 1], u0 + L]]) for (const s of [-1, 1]) { t.p.push(q[0] - t.ox, mundo.suelo(q[0], q[1]) + (tipo > 4 ? .03 : tipo === 4 ? .05 : .09 - tipo * .008), q[1] - t.oz); t.n.push(m[0] * s, m[1] * s); t.d.push(ancho, tipo, uu, s); } t.i.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); u0 += L; }
    }
    const mat = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }); this.grupo = new THREE.Group(); escena.add(this.grupo);
    parchar(mat, { clave: 'vias', sesgo: .0011, uniforms: { uPix: u.uPix }, vPars: 'attribute vec2 aN; attribute vec4 aD; varying vec4 vD; varying float vAl; varying vec2 vDir; uniform float uPix;',
      vCuerpo: '{ float w=length((modelViewMatrix*vec4(position,1.)).xyz)*uPix; float an=max(aD.x,w*(aD.y<2.?1.7:1.25)); vAl=min(1.,aD.x/an); transformed.xz+=aN*an*.5; vD=vec4(aD.w*an*.5,aD.y,aD.z,aD.x); vDir=vec2(aN.y,-aN.x)*aD.w; }',
      fPars: `varying vec4 vD; varying float vAl; varying vec2 vDir; uniform float uPix; float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }`,
      fColor: `{ float t=floor(vD.y+.5), y=vD.x, s=vD.z, W=vD.w*.5; float px=max(length(vRel)*uPix,.01); vec3 c; float a=1.; vec3 em=vec3(0); vec4 r=texture2D(uRuido,vMundo.xz/37.);
        if(t<3.5){ c=vec3(.072,.072,.075)*(.85+.3*r.g); float aa=max(px*.8,.06); float bor=1.-smoothstep(.07,.07+aa,abs(abs(y)-(W-.9))); float carr=t<.5?3.6:3.4; float dash=step(fract(s/12.),.42);
            float lin=0.; if(t<.5){ lin=(1.-smoothstep(.07,.07+aa,abs(abs(y)-1.8)))*dash; } else lin=(1.-smoothstep(.07,.07+aa,abs(y)))*(t<1.5?1.:dash); float k=1.-smoothstep(.3,1.6,px); vec3 li=t<.5||t>1.5?vec3(.6):vec3(.62,.45,.08); c=mix(c,li,lin*k); c=mix(c,vec3(.6),bor*k*(t<2.5?1.:0.)); 
            float car=0.; float vis=1.-smoothstep(2.5,9.,px); float n=t<.5?3.:2.; float ln=floor((y+W-.0)/(2.*W)*n); float cy=(ln+.5)/n*2.*W-W; float dir=t<.5?1.:(y>0.?1.:-1.); float vel=(t<.5?27.:t<1.5?24.:15.)*(.85+.1*ln); float S=t<.5?64.:t<1.5?120.:150.; float x=s-dir*vel*uT; float id=floor(x/S); float h=hh(vec2(id,ln+t*7.)); float f=x-id*S-h*(S-14.); if(dir<0.) f=5.-f; float lar=h>.88?12.:4.5; float pres=step(hh(vec2(id+3.,ln)),.62);
            float cu=pres*step(0.,f)*step(f,lar)*(1.-smoothstep(.85,.95,abs(y-cy))); vec3 cc=h<.3?vec3(.55):h<.5?vec3(.03):h<.65?vec3(.25,.26,.28):h<.8?vec3(.32,.03,.02):vec3(.03,.07,.2); c=mix(c,cc,cu*vis); c=mix(c,vec3(.02,.025,.03),cu*vis*step(.28,f/lar)*step(f/lar,.44)*step(h,.88)); 
            if(uNoche>.02){ float hacia=step(dot(vDir*dir,vRel.xz),0.); vec2 q=vec2(f-(hacia>.5?lar:0.),y-cy); float ra=max(.55,px*.9); float g=exp(-dot(q,q)/(ra*ra))*pres*min(1.,2.2/ra); em+=uNoche*g*(hacia>.5?vec3(1.,.93,.75)*9.:vec3(1.,.05,.02)*4.); float fl=pres*exp(-max(0.,f-lar)/9.)*step(lar,f)*(1.-smoothstep(1.,2.4,abs(y-cy))); em+=uNoche*fl*vec3(.12,.11,.08); 
              if(t<2.5){ float d=mod(s,42.)-21.; float rb=max(1.4,px); float lz=exp(-d*d/(rb*rb))*min(1.,3./rb); float hz=exp(-d*d/110.); em+=uNoche*(vec3(1.,.63,.28)*(lz*2.2*smoothstep(W-2.5,W,abs(y))+hz*.055+ .03*smoothstep(4.,20.,px))); } } }
        else if(t<4.5){ c=vec3(.125,.108,.092)*(.8+.4*r.g); float k=1.-smoothstep(.15,.9,px); float ri=1.-smoothstep(.05,.09+px,abs(abs(y)-.84)); float du=step(fract(s/.62),.4)*step(abs(y),1.4); c=mix(c,vec3(.075,.06,.05),du*k*.8); c=mix(c,vec3(.32,.28,.25),ri*k); a=1.-smoothstep(1.7,2.5,abs(y)); a=mix(a,.75,smoothstep(1.,4.,px)); }
        else { c=t<5.5?vec3(.105,.085,.052):vec3(.075,.078,.048); float e=abs(y)/W+ (r.r-.5)*.5; a=1.-smoothstep(.72,.98,e); }
        diffuseColor.rgb=c; diffuseColor.a=a*vAl; gE=em; gW=step(4.5,t); }`,
      fRug: 'roughnessFactor=mix(.88,.16,gW);', fEmi: 'totalEmissiveRadiance+=gE;', luego: s => { s.fragmentShader = s.fragmentShader.replace('void main() {', 'vec3 gE; float gW;\nvoid main() {'); } });
    for (const t of tiles.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(t.n, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(t.d, 4)); g.setIndex(t.i); g.computeBoundingSphere(); g.boundingSphere.radius += 60; const m = new THREE.Mesh(g, mat); m.position.set(t.ox, 0, t.oz); m.renderOrder = 20; m.userData = { x: t.ox, z: t.oz }; m.receiveShadow = false; this.grupo.add(m); }
  }
  actualizar(p) { const R = 55000 + p.y * 12; for (const m of this.grupo.children) m.visible = Math.hypot(m.userData.x - p.x, m.userData.z - p.z) < R; }
}
