// Trozos de GLSL y uniforms compartidos por todos los materiales.
import * as THREE from 'three';
export const U = {
  uSol: { value: new THREE.Vector3(0, 1, 0) }, uSolCol: { value: new THREE.Color(1, 1, 1) }, uLuna: { value: new THREE.Vector3(0, .5, -.8) },
  uCielo: { value: null }, uVis: { value: 60000 }, uT: { value: 0 }, uNoche: { value: 0 }, uRuido: { value: null },
  uClima: { value: null }, uNubeBase: { value: 1300 }, uNubeTope: { value: 2300 }, uNubeCob: { value: .4 }, uVientoN: { value: new THREE.Vector2() }, uSombraN: { value: 1 },
  uCamAlt: { value: 0 }, uVientoS: { value: new THREE.Vector2(3, 1) },
};
export const CIELO_MUESTRA = /* glsl */`
uniform sampler2D uCielo; uniform vec3 uSol, uSolCol; uniform float uVis, uT, uNoche;
vec3 cieloEn(vec3 d){
  float e = asin(clamp(d.y,-1.,1.)); float v = .5+.5*sign(e)*sqrt(abs(e)/1.5707963);
  float a = atan(d.z,d.x)/6.2831853; return textureLod(uCielo, vec2(a, clamp(v,.003,.997)), 0.).rgb;
}`;
// perspectiva aerea: extincion espectral + luz dispersada tomada del propio cielo
export const AEREA = /* glsl */`
vec3 aerea(vec3 col, vec3 rel, float camY){
  float d = length(rel); vec3 dir = rel/max(d,.001);
  float y1 = max(camY,0.), y2 = max(camY+rel.y,0.);
  float dy = y2-y1; float H = 1500.;
  float dm = abs(dy)<1. ? exp(-y1/H) : (exp(-y1/H)-exp(-y2/H))*H/dy;
  float dr = abs(dy)<1. ? exp(-y1/8000.) : (exp(-y1/8000.)-exp(-y2/8000.))*8000./dy;
  vec3 b = vec3(5.8,13.5,33.1)*1e-6*dr + vec3(3.0,3.05,3.1)/uVis*dm;
  vec3 T = exp(-b*d);
  vec3 dh = normalize(vec3(dir.x, max(dir.y,0.)*.6+.018, dir.z));
  vec3 L = cieloEn(dh);
  return col*T + L*(1.-T);
}`;
export const NUBES_SOMBRA = /* glsl */`
uniform sampler2D uClima; uniform float uNubeBase,uNubeTope,uNubeCob,uSombraN; uniform vec2 uVientoN;
float coberturaN(vec2 xz){
  vec2 q=(xz+uVientoN)/30000.; float a=textureLod(uClima,q,0.).r, b=textureLod(uClima,q.yx*2.7+.37,0.).g;
  float c=a*.78+b*.22; return clamp((c-(1.-uNubeCob))/(.22+.1*uNubeCob),0.,1.);
}
float sombraNubes(vec3 p){
  if(uNubeCob<.02||uSol.y<.03) return 1.;
  float t=(uNubeBase+150.-p.y)/uSol.y; if(t<0.) return 1.;
  float c=coberturaN(p.xz+uSol.xz*t); return mix(1., .28, smoothstep(.02,.45,c)*uSombraN);
}`;
let n = 0;
// Agrega a cualquier material estandar: perspectiva aerea, sombra de nubes y sesgo de profundidad.
export function parchar(mat, o = {}) {
  const id = o.clave ?? 'p' + (n++), previo = mat.onBeforeCompile; mat.fog = false;
  mat.onBeforeCompile = (s, r) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying vec3 vRel;\nuniform vec3 uCamPos;\n${o.vPars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vCuerpo || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 mw=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mw=instanceMatrix*mw;
        #endif
        vMundo=(modelMatrix*mw).xyz; vRel=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz; }\n${o.vFin || ''}`)
      .replace('#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>\n${o.sesgo ? `#ifdef USE_LOGARITHMIC_DEPTH_BUFFER\n vFragDepth=1.0+gl_Position.w*${(1 - o.sesgo).toFixed(6)};\n#endif` : ''}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying vec3 vRel;\n${CIELO_MUESTRA}\n${AEREA}\n${NUBES_SOMBRA}\nuniform sampler2D uRuido;\n${o.fPars || ''}`)
      .replace('#include <opaque_fragment>', `${o.fAntes || ''}\n#include <opaque_fragment>\n${o.sinAerea ? '' : 'gl_FragColor.rgb=aerea(gl_FragColor.rgb,vRel,cameraPosition.y);'}`);
    if (o.nubes !== false) f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=sombraNubes(vMundo);'));
    if (o.fColor) f = f.replace('#include <map_fragment>', `#include <map_fragment>\n${o.fColor}`);
    if (o.fRug) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.fRug}`);
    if (o.fMetal) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.fMetal}`);
    if (o.fNormal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fNormal}`);
    if (o.fEmi) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.fEmi}`);
    s.fragmentShader = f; previo?.call(mat, s, r); if (o.luego) o.luego(s);
  };
  mat.customProgramCacheKey = () => id; return mat;
}
