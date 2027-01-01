/* Sea, sky, light, weather and land. Units are about one metre; y=0 is the calm water line.
   Land lives on one height grid that the mesh, the water shader (depth, surf) and the game rules all read. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { PI, sin, cos, abs, min, max, hypot, floor, round, random, exp, sqrt } = Math;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rnd = (a = 1, b) => b === undefined ? random() * a : a + random() * (b - a);
export const C = h => new THREE.Color(h);

/* seeded noise, so a map is the same coast every time */
let seed = 1;
const srand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const hash = (i, j, s) => { let n = (i * 374761393 + j * 668265263 + s * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, s) => { const a = floor(x), b = floor(y), u = x - a, v = y - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return lerp(lerp(hash(a, b, s), hash(a + 1, b, s), p), lerp(hash(a, b + 1, s), hash(a + 1, b + 1, s), p), q); };
const fbm = (x, y, s, o = 4) => { let h = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { h += a * vnoise(x * f, y * f, s + i); a *= .5; f *= 2.03; } return h; };

/* ---------- time of day and weather ---------- */
export const TIMES = {
  day:    { n: 'יום',    top: '#2F86C9', hor: '#C4DEEA', sunC: '#FFF1D0', deep: '#07476E', shal: '#1F8FA8', hemi: '#D6E9F6', gnd: '#5A6E6C', hi: 1.55, si: 3.1, el: .8,  az: .7,   star: 0, lit: 1 },
  dawn:   { n: 'זריחה',  top: '#5B7FB4', hor: '#F6CDB0', sunC: '#FFD0A0', deep: '#13415F', shal: '#3B8092', hemi: '#E3D2D0', gnd: '#57616A', hi: 1.45, si: 2.7, el: .3,  az: 2.5,  star: 0, lit: .85 },
  sunset: { n: 'שקיעה',  top: '#40507F', hor: '#F0A070', sunC: '#FFB27A', deep: '#112F4B', shal: '#356A7C', hemi: '#D9B2A6', gnd: '#434A5C', hi: 1.35, si: 2.8, el: .17, az: -2.3, star: .15, lit: .72 },
  night:  { n: 'לילה',   top: '#0B1834', hor: '#2B4766', sunC: '#B9D2F2', deep: '#061A2D', shal: '#164559', hemi: '#86A9D0', gnd: '#1C2B3C', hi: 1.15, si: 1.5, el: .5,  az: 2.7,  star: 1, lit: .36 } };
export const WEATHERS = {
  clear: { n: 'בהיר',  amp: 1.0, chop: .55, cloud: .35, fog: .00027, rain: 0,  wind: .15, sun: 1,   gray: 0,   foam: .25, see: 1 },
  rain:  { n: 'גשם',   amp: 2.0, chop: .9,  cloud: .95, fog: .00042, rain: .7, wind: .4,  sun: .4,  gray: .55, foam: .5,  see: .8 },
  storm: { n: 'סופה',  amp: 5.6, chop: 1.3, cloud: 1,   fog: .00050, rain: 1,  wind: 1,   sun: .22, gray: .86,  foam: 1,   see: .75 },
  fog:   { n: 'ערפל',  amp: .7,  chop: .4,  cloud: .8,  fog: .00115, rain: 0,  wind: .06, sun: .45, gray: .4,  foam: .15, see: .5 } };
export const env = { time: 'day', weather: 'clear', amp: 1, wind: 0, rain: 0, see: 1, lit: 1, night: 0 };

/* ---------- waves: the same numbers in JS (ships ride them) and in GLSL ---------- */
/* dir x, dir z, wave number, height, speed */
const WV = [[.35, .94, .031, .62, .55], [-.6, .8, .052, .36, .74], [.86, .5, .083, .2, .95], [-.2, -.98, .13, .11, 1.25]];
export const U = { uT: { value: 0 }, uAmp: { value: 1 }, uTop: { value: C('#2F86C9') }, uHor: { value: C('#C4DEEA') }, uSunC: { value: C('#fff') }, uSun: { value: new THREE.Vector3(0, 1, 0) },
  uFog: { value: .0002 }, uCloud: { value: .4 }, uStar: { value: 0 }, uLit: { value: 1 }, uN: { value: null }, uMir: { value: 0 }, uWet: { value: 0 }, uTer: { value: null }, uCs: { value: 0 } };
/* air between the eye and a thing: blue thickens first, so far land turns pale and blue, and warm towards the sun.
   shade: long shadows of the hills (baked in the height map) and clouds drifting over, 1 is full sun */
const AIR = `vec3 air(vec3 c,vec3 w){vec3 E=w-cameraPosition;float D=length(E);vec3 d=E/max(D,1.);float s=max(dot(d,uSun),0.);vec3 h=uHor+uSunC*pow(s,8.)*.14*(1.-uCloud*.7);vec3 k=vec3(.84,1.,1.24)*uFog*D*mix(1.,.72,clamp(w.y/420.,0.,1.));return mix(h,c,exp(-k*k));}
float shade(vec2 p){vec2 u=(p-vec2(-2800.,-3400.))/5600.;float h=(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)?texture2D(uTer,u).g:1.;if(uCs<.01)return h;return h*(1.-uCs*smoothstep(.49,.61,texture2D(uN,p*.00045+uT*vec2(.0011,.0006)).a));}
`;
const AIRU = 'uniform vec3 uHor,uSunC,uSun;uniform float uFog,uCloud,uCs,uT;uniform sampler2D uTer,uN;\n' + AIR;
/* picture grade: colour of the shadows, colour of the lights, saturation, contrast */
export const grade = { lo: new THREE.Vector3(1, 1, 1), hi: new THREE.Vector3(1, 1, 1), sat: 1.1, con: 1 };
const GRADE = { day: [[.95, 1, 1.05], [1.03, 1.01, .97], 1.14, 1.06], dawn: [[.95, .97, 1.08], [1.05, 1, .95], 1.1, 1.03], sunset: [[.97, .98, 1.06], [1.06, .99, .9], .98, 1.06], night: [[.9, .99, 1.12], [1, 1.01, 1.02], 1.02, 1.04],
  rain: [[.99, 1.02, 1.01], [.98, 1.01, 1.02], .76, 1.02], storm: [[1.02, 1.03, .98], [.97, 1.01, 1.02], .52, 1.05], fog: [[1, 1.01, 1.02], [1, 1, 1], .88, .97] };
const wave1 = (x, z) => { let h = 0; const t = U.uT.value; for (const w of WV) { const s = sin((x * w[0] + z * w[1]) * w[2] + t * w[4]) + 1; h += w[3] * (s * s * .5 - .75); } return h * U.uAmp.value; };
const g4 = v => v.toFixed(4);
const WGL = `uniform float uAmp,uT;
float wav(vec2 p){float h=0.,s;${WV.map(w => `s=sin(dot(p,vec2(${g4(w[0])},${g4(w[1])}))*${g4(w[2])}+uT*${g4(w[4])})+1.;h+=${g4(w[3])}*(s*s*.5-.75);`).join('')}return h*uAmp;}
vec2 slope(vec2 p){vec2 g=vec2(0.);float a;${WV.map(w => `a=dot(p,vec2(${g4(w[0])},${g4(w[1])}))*${g4(w[2])}+uT*${g4(w[4])};g+=vec2(${g4(w[0] * w[2] * w[3])},${g4(w[1] * w[2] * w[3])})*(sin(a)+1.)*cos(a);`).join('')}return g*uAmp;}`;

/* one tiling texture: ripple slopes in rg, height in b, soft clouds/foam in a */
const noiseT = (() => {
  const N = 256, d = new Uint8Array(N * N * 4), K = []; seed = 77;
  for (let i = 0; i < 44; i++) { const r = 2 + 14 * srand() ** 1.5, a = srand() * 2 * PI, x = round(r * cos(a)), z = round(r * sin(a)); if (x || z) K.push([x, z, floor(srand() * N), 1 / hypot(x, z) ** .9]); }
  const S = Float32Array.from({ length: N }, (_, i) => sin(i / N * 2 * PI)), Q = Float32Array.from({ length: N }, (_, i) => cos(i / N * 2 * PI));
  const oct = [4, 8, 16, 32, 64].map(P => { const L = Array.from({ length: P * P }, srand); return (x, y) => { const u = x / N * P, v = y / N * P, a = floor(u), b = floor(v), s = t => t * t * (3 - 2 * t), g = (i, j) => L[i % P + P * (j % P)], p = s(u - a), q = s(v - b); return lerp(lerp(g(a, b), g(a + 1, b), p), lerp(g(a, b + 1), g(a + 1, b + 1), p), q); }; });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let h = 0, gx = 0, gy = 0;
    for (const k of K) { const i = ((k[0] * x + k[1] * y + k[2]) % N + N) % N; h += k[3] * S[i]; gx += k[3] * k[0] * Q[i]; gy += k[3] * k[1] * Q[i]; }
    const o = 4 * (x + N * y);
    d[o] = clamp(128 + gx * 9, 0, 255); d[o + 1] = clamp(128 + gy * 9, 0, 255); d[o + 2] = clamp(128 + h * 34, 0, 255);
    d[o + 3] = 255 * (oct[0](x, y) * .42 + oct[1](x, y) * .26 + oct[2](x, y) * .16 + oct[3](x, y) * .1 + oct[4](x, y) * .06);
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
U.uN.value = noiseT;

const SKY = `uniform vec3 uTop,uHor,uSunC,uSun;uniform float uCloud,uStar;uniform sampler2D uN;
vec3 grad(vec3 d){float y=clamp(d.y,0.,1.);vec3 c=mix(uHor,uTop,pow(y,.5));float s=max(dot(d,uSun),0.);return c+uSunC*pow(s,8.)*.14*(1.-uCloud*.7);}
vec3 sky(vec3 d,float t){vec3 c=grad(d);if(d.y>.015){vec2 q=d.xz/(d.y+.16);float a=texture2D(uN,q*.075+t*.0011).a,b=texture2D(uN,q*.21+t*.002).a;float n=a*.68+b*.32;
  float k=smoothstep(.62-uCloud*.32,.86-uCloud*.18,n)*smoothstep(.015,.16,d.y);float s=max(dot(d,uSun),0.);
  vec3 cl=mix(uHor*1.05+uSunC*(.10+.22*s*s),uTop*.55+uHor*.28,smoothstep(.45,.85,n));c=mix(c,cl,k*.85);}return c;}`;

/* ---------- scene ---------- */
export const scene = new THREE.Scene();
export const hemi = new THREE.HemisphereLight(0xffffff, 0x446655, 1.5), sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0008; sun.shadow.normalBias = .35;
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 1100 });
scene.add(hemi, sun, sun.target);
scene.fog = new THREE.FogExp2(0xffffff, .0002);
/* two fire lights that always exist, so an explosion never recompiles a material */
export const fires = [0, 1].map(() => { const l = new THREE.PointLight('#FF9A4A', 0, 420, 1.4); l.userData = { p: 0 }; scene.add(l); return l; });
export function glow(x, y, z, p) { const l = fires[0].userData.p <= fires[1].userData.p ? fires[0] : fires[1]; l.position.set(x, y + 12, z); l.userData.p = max(l.userData.p, p); }

/* solid materials are drawn twice, once for the mirror image in the water: that pass drops what is under the surface */
/* extra: colour. shape: bends the normal and changes the shine. more: uniforms of this material alone */
export function patch(m, extra, shape, more) {
  m.onBeforeCompile = s => {
    for (const k of ['uMir', 'uHor', 'uSunC', 'uSun', 'uFog', 'uCloud', 'uCs', 'uT', 'uTer', 'uN']) s.uniforms[k] = U[k]; if (shape) { s.uniforms.uWet = U.uWet; s.uniforms.uNz = U.uN; Object.assign(s.uniforms, more); }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWy;varying vec3 vOb,vOn,vWp;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvec4 wpp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwpp=instanceMatrix*wpp;\n#endif\nvWp=(modelMatrix*wpp).xyz;vWy=vWp.y;vOb=position;vOn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMir;varying float vWy;varying vec3 vOb,vOn,vWp;\n' + AIRU).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float sh=shade(vWp.xz);reflectedLight.directDiffuse*=sh;reflectedLight.directSpecular*=sh;}').replace('#include <fog_fragment>', 'gl_FragColor.rgb=air(gl_FragColor.rgb,vWp);').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(uMir>.5&&vWy<-.4)discard;');
    if (shape) s.fragmentShader = shape.head + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (shape.rough || '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + shape.normal);
    if (extra) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + extra);
  };
  m.customProgramCacheKey = () => 'raid' + (extra || '') + (shape ? shape.normal + shape.rough : '');
  return m;
}

const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U },
  vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `precision highp float;uniform float uT;varying vec3 vD;${SKY}
  void main(){vec3 d=normalize(vD);vec3 c=sky(d,uT);float s=dot(d,uSun);float cl=1.-uCloud*.8;
   c+=uSunC*(smoothstep(.9994,.9997,s)*.9+pow(max(s,0.),350.)*.35)*cl*mix(1.,.6,uStar);
   if(uStar>.05&&d.y>0.){vec3 q=d*170.;vec3 i=floor(q);float h=fract(sin(dot(i,vec3(12.9898,78.233,37.719)))*43758.5453);float r=length(fract(q)-.5);c+=vec3(.8,.9,1.)*step(.9955,h)*smoothstep(.32,.05,r)*uStar*cl*smoothstep(0.,.25,d.y)*.8;}
   gl_FragColor=vec4(c,1.);}` });
export const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), skyM); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

/* ---------- foam map: every wake and splash is a soft stamp drawn into one texture around the player ---------- */
const FN = 700, FS = 1500, foam = [];
export const foamRT = new THREE.WebGLRenderTarget(768, 768, { depthBuffer: false, generateMipmaps: false });
const foamScene = new THREE.Scene(), foamCam = new THREE.OrthographicCamera(-FS / 2, FS / 2, FS / 2, -FS / 2, 0, 10); foamCam.position.y = 5; foamCam.rotation.x = -PI / 2;
const fg = new THREE.InstancedBufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); fg.setIndex([0, 1, 2, 0, 2, 3]);
const fA = new THREE.InstancedBufferAttribute(new Float32Array(FN * 4), 4); fA.setUsage(THREE.DynamicDrawUsage); fg.setAttribute('aS', fA);
const foamMesh = new THREE.Mesh(fg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor,
  uniforms: { uN: U.uN }, vertexShader: 'attribute vec4 aS;varying vec2 vP;varying float vA;varying vec2 vQ;void main(){vP=position.xz;vA=aS.w;vec3 w=vec3(position.x*aS.z+aS.x,0.,position.z*aS.z+aS.y);vQ=w.xz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: 'uniform sampler2D uN;varying vec2 vP,vQ;varying float vA;void main(){float r=length(vP);float n=texture2D(uN,vQ*.021).a*.7+texture2D(uN,vQ*.06).a*.5;gl_FragColor=vec4(vec3(clamp(smoothstep(1.,.15,r)*vA*(.35+n),0.,1.)),1.);}' }));
foamMesh.frustumCulled = false; foamScene.add(foamMesh);
export function stamp(x, z, s0, s1, life, a, vx = 0, vz = 0) { if (foam.length >= FN) foam.shift(); foam.push({ x, z, s0, s1, life, t: 0, a, vx, vz }); }

/* ---------- water ---------- */
const lights = [new THREE.Vector4(), new THREE.Vector4()];
export const wU = { ...U, uDeep: { value: C('#07476E') }, uShal: { value: C('#1F8FA8') }, uChop: { value: .5 }, uFoamK: { value: .3 }, uRain: { value: 0 }, uFT: { value: foamRT.texture }, uFC: { value: new THREE.Vector2() },
  uMT: { value: null }, uMM: { value: new THREE.Matrix4() }, uMK: { value: 0 }, uHull: { value: new THREE.Vector4() }, uHullS: { value: new THREE.Vector4(1, 1, 0, 0) }, uFl: { value: lights }, uSi: { value: 1 } };
const waterG = (() => {
  const seg = 144, rings = 120, P = [0, 0, 0], I = [];
  for (let r = 1; r <= rings; r++) { const R = 3 * (Math.pow(1.0715, r) - 1) / .0715 * .55; for (let s = 0; s < seg; s++) { const a = s / seg * 2 * PI; P.push(cos(a) * R, 0, sin(a) * R); } }
  for (let s = 0; s < seg; s++) I.push(0, 1 + (s + 1) % seg, 1 + s);
  for (let r = 0; r < rings - 1; r++) for (let s = 0; s < seg; s++) { const a = 1 + r * seg + s, b = 1 + r * seg + (s + 1) % seg, c = a + seg, d = b + seg; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
})();
export const SIZE = 5600, X0 = -2800, Z0 = -3400;
const waterM = new THREE.ShaderMaterial({ uniforms: wU,
  vertexShader: `${WGL}varying vec3 vW;varying float vK;uniform sampler2D uTer;void main(){vec4 w=modelMatrix*vec4(position,1.);float d=length(position.xz);
   vec2 tu=(w.xz-vec2(${g4(X0)},${g4(Z0)}))/${g4(SIZE)};float bed=texture2D(uTer,tu).r*60.-50.;if(tu.x<0.||tu.x>1.||tu.y<0.||tu.y>1.)bed=-50.;
   vK=smoothstep(2600.,900.,d)*mix(.12,1.,smoothstep(-1.,-22.,bed));w.y=wav(w.xz)*vK;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `precision highp float;${WGL}${SKY}uniform sampler2D uTer;uniform float uFog,uCs;${AIR}varying vec3 vW;varying float vK;uniform sampler2D uFT,uMT;uniform mat4 uMM;uniform vec3 uDeep,uShal;uniform vec2 uFC;uniform vec4 uFl[2],uHull,uHullS;uniform float uChop,uFoamK,uRain,uLit,uMK,uSi;
  void main(){vec2 p=vW.xz;
   /* no water inside the player's hull: a crest may not wash through the deck */
   {vec2 r=p-uHull.xy;vec2 q=vec2(dot(r,uHull.zw),r.x*uHull.w-r.y*uHull.z)/uHullS.xy;if(vW.y>uHullS.z&&abs(q.x)<1.&&abs(q.y)<1.-.6*pow(max(q.x,0.),3.))discard;}
   vec3 E=cameraPosition-vW;float D=length(E);vec3 V=E/D;float far=1./(1.+D*.0022);
   vec4 a=texture2D(uN,p*.0052+uT*vec2(.004,.003)),b=texture2D(uN,p.yx*.017+uT*vec2(-.011,.009)),c=texture2D(uN,p*.052+uT*vec2(.021,-.024));
   vec2 rip=((a.rg-.5)*.5+(b.rg-.5)*.62+(c.rg-.5)*.5)*uChop*far;
   if(uRain>.01&&D<260.){vec2 g=p*.42,i=floor(g);vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9))))*43758.5);float k=fract(uT*1.4+h.z);vec2 q=fract(g)-.3-.4*h.xy;float r=length(q);float w=(1.-smoothstep(.0,.07,abs(r-k*.34)))*(1.-k)*step(h.y,uRain);rip+=normalize(q+1e-4)*w*.45*far;}
   vec2 s=slope(p)*vK*1.15+rip;vec3 N=normalize(vec3(-s.x,1.,-s.y));
   vec2 tu=(p-vec2(${g4(X0)},${g4(Z0)}))/${g4(SIZE)};float bed=-50.;if(tu.x>0.&&tu.x<1.&&tu.y>0.&&tu.y<1.)bed=texture2D(uTer,tu).r*60.-50.;
   float hi=vW.y/max(uAmp,.4);
   vec3 col=mix(uDeep,uShal,clamp(.18+hi*.3+(a.b-.5)*.5+(b.b-.5)*.3-dot(s,uSun.xz)*.55,0.,1.));
   float sh=smoothstep(-26.,-1.,bed+(a.b-.5)*5.);col=mix(col,uShal*1.45+vec3(.05,.09,.06)*uLit,sh*.8);
   /* light through thin crests */
   col+=uShal*uSunC*smoothstep(.15,1.1,hi)*pow(max(dot(-V,normalize(vec3(uSun.x,.05,uSun.z))),0.),3.)*.35*uSi;
   float sd=shade(p);col*=mix(.6,1.,sd);
   float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);F*=.88;vec3 R=reflect(-V,N);R.y=abs(R.y)+.02;vec3 rf=grad(normalize(R));
   if(uMK>.5){vec4 m=uMM*vec4(vW.x,0.,vW.z,1.);vec2 mu=m.xy/m.w+N.xz*vec2(.09,.16)*(.35+far);vec4 t=texture2D(uMT,clamp(mu,.002,.998));rf=mix(rf,t.rgb,t.a);F=max(F,t.a*.16);}
   col=mix(col,rf,clamp(F,0.,1.));
   vec3 H=normalize(uSun+V);float sp=pow(max(dot(N,H),0.),140.);col+=uSunC*min(sp*1.1,.75)*sd*uSi*(.35+.65*far);
   for(int i=0;i<2;i++){vec3 L=uFl[i].xyz-vW;float d2=dot(L,L);col+=vec3(1.,.42,.12)*uFl[i].w*(.25*max(dot(N,normalize(L)),0.)+pow(max(dot(N,normalize(normalize(L)+V)),0.),30.)*.8)/(1.+d2*.0006);}
   /* foam: crests, surf, wakes */
   float n=b.a*.5+c.a*.5,fo=0.;
   fo+=smoothstep(.55,1.25,hi*.8+n*.9-.35)*uFoamK*smoothstep(.35,.7,n)*vK;
   float surf=smoothstep(-9.,-.5,bed);float line=sin(bed*1.25-uT*1.1+a.b*6.)*.5+.5;fo+=surf*(smoothstep(.62,.95,line)*.75+smoothstep(-2.4,-.3,bed)*.6)*(.35+n*.9);
   vec2 fu=(p-uFC)/${g4(FS)};if(abs(fu.x)<.5&&abs(fu.y)<.5){float w=texture2D(uFT,vec2(fu.x+.5,.5-fu.y)).r*smoothstep(.5,.44,max(abs(fu.x),abs(fu.y)));fo+=smoothstep(.06,.75,w*(.55+n*.95))*.95;}
   vec3 fc=(uHor*.55+uSunC*.3*uSi+.12)*mix(.75,1.,uLit)*mix(.9,1.1,n);fc*=mix(.72,1.,sd);col=mix(col,fc,clamp(fo,0.,.92));
   fc=air(col,vW);gl_FragColor=vec4(fc,1.);}` });
export const dry = o => { wU.uHull.value.set(o.x, o.z, sin(o.h), cos(o.h)); wU.uHullS.value.set(o.L * .47, o.B * .4, (o.y || 0) + o.ves.H.D * o.ves.s * .6, 0); };
export const water = new THREE.Mesh(waterG, waterM); water.frustumCulled = false; scene.add(water);

/* ---------- rain ---------- */
const rainN = 1100, rP = new Float32Array(rainN * 6), rE = new Float32Array(rainN * 2);
for (let i = 0; i < rainN; i++) { const x = random(), y = random(), z = random(); rP.set([x, y, z, x, y, z], i * 6); rE[i * 2 + 1] = 1; }
const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rP, 3)); rainG.setAttribute('e', new THREE.BufferAttribute(rE, 1));
const rainU = { uT: U.uT, uC: { value: new THREE.Vector3() }, uA: { value: 0 }, uW: { value: 0 }, uCol: { value: C('#C9D8E2') } };
export const rain = new THREE.LineSegments(rainG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: rainU,
  vertexShader: 'attribute float e;uniform float uT,uW;uniform vec3 uC;varying float vA;void main(){vec3 B=vec3(110.,80.,110.);vec3 v=vec3(uW*26.,-95.,uW*12.);vec3 q=position*B+v*uT;q=mod(q-uC+B*.5,B)-B*.5+uC+v*e*.028;vA=(1.-e*.6)*smoothstep(4.,16.,distance(q,cameraPosition));gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}',
  fragmentShader: 'uniform float uA;uniform vec3 uCol;varying float vA;void main(){gl_FragColor=vec4(uCol,uA*vA);}' })); rain.frustumCulled = false; rain.renderOrder = 5; scene.add(rain);

/* ---------- land ---------- */
const GN = 281, CELL = SIZE / (GN - 1), HG = new Float32Array(GN * GN).fill(-50), terD = new Uint8Array(GN * GN * 4);
const terT = new THREE.DataTexture(terD, GN, GN); terT.magFilter = terT.minFilter = THREE.LinearFilter; terT.needsUpdate = true; U.uTer.value = terT;
/* long shadows: from every grid point walk towards the sun and see what stands in the way */
function bakeShade() { const u = U.uSun.value, f = hypot(u.x, u.z) || 1, dx = u.x / f, dz = u.z / f, tan = u.y / f; for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const k = i + j * GN, h0 = max(HG[k], 0) + 1.5; let s = 1; for (let n = 1; n < 46 && s > 0; n++) { const r = n < 12 ? n * 1.4 : n * 2.3 - 11, x = round(i + dx * r), z = round(j + dz * r); if (x < 0 || z < 0 || x >= GN || z >= GN) break; const ray = h0 + tan * r * CELL; if (ray > 620) break; s = min(s, clamp((ray - HG[x + z * GN]) / (r * CELL * .05 + 3) + .5)); } terD[k * 4 + 1] = s * 255; } terT.needsUpdate = true; }
export function ground(x, z) { const u = clamp((x - X0) / CELL, 0, GN - 1.001), v = clamp((z - Z0) / CELL, 0, GN - 1.001), a = floor(u), b = floor(v), p = u - a, q = v - b, i = a + b * GN; return lerp(lerp(HG[i], HG[i + 1], p), lerp(HG[i + GN], HG[i + GN + 1], p), q); }
export const sea = (x, z) => { const b = ground(x, z); return wave1(x, z) * lerp(.12, 1, smooth(-1, -22, b)); };

/* sharp crests: folded noise */
const ridge = (x, y, s) => { let h = 0, a = .5, f = 1, w = 1; for (let i = 0; i < 6; i++) { let v = 1 - abs(2 * vnoise(x * f, y * f, s + i) - 1); v *= v * w; w = clamp(v * 1.8); h += a * v; a *= .5; f *= 2.07; } return h; };
/* rain that runs downhill and cuts gullies; only where the mask allows, so targets and beaches stay as they are */
function erode(mask, drops) { for (let n = 0; n < drops; n++) { let x = 2 + floor(srand() * (GN - 4)), y = 2 + floor(srand() * (GN - 4)), i = x + y * GN, load = 0, v = 1; if (!mask[i]) continue; for (let k = 0; k < 40; k++) { let b = i, bh = HG[i]; for (const q of [1, -1, GN, -GN, GN + 1, GN - 1, -GN + 1, -GN - 1]) if (HG[i + q] < bh) { bh = HG[i + q]; b = i + q; } if (b === i) { HG[i] += load * .6 * mask[i]; break; } const dh = HG[i] - bh, cap = min(dh * .12 * v, 1.6); if (load > cap) { const q = (load - cap) * .3; HG[i] += q * mask[i]; load -= q; } else { const q = min((cap - load) * .35, dh * .3) * mask[i]; HG[i] -= q; load += q; } v = min(2.2, v * .9 + dh * .03); i = b; const cx = i % GN, cy = floor(i / GN); if (cx < 2 || cy < 2 || cx > GN - 3 || cy > GN - 3) break; } } }
const PAL = {
  desert: { sand: '#DCC596', low: '#C4A36C', mid: '#A9804F', high: '#8A6545', rock: '#7D6450', tree: 'palm', trees: 260, wall: ['#E6D6B8', '#D8C09A', '#EFE6D2', '#C9AE88'] },
  green:  { sand: '#D9CBA0', low: '#7E9650', mid: '#5C7F45', high: '#6E7A5C', rock: '#7B776C', tree: 'pine', trees: 700, wall: ['#EDE6D8', '#D9A88A', '#E3CFA8', '#C9D2D4'] },
  cliff:  { sand: '#C9BCA0', low: '#86885E', mid: '#6C7359', high: '#8B8779', rock: '#6A655E', tree: 'pine', trees: 480, wall: ['#D6D3CB', '#B9B2A4', '#C7A58E', '#E1DDD2'] } };
/* d: how far inland a point is (negative = at sea). lift: how steep the land rises behind the beach */
export const MAPS = {
  isles:  { pal: 'desert', s: 11, lift: 1,   coast: x => -1350 + 260 * (fbm(x * .0011, 3, 5) - .5) * 2, isl: [[-700, 250, 210, 60], [820, -250, 260, 85], [-1500, -500, 300, 70], [1700, 700, 260, 50], [250, -780, 130, 30]] },
  desert: { pal: 'desert', s: 21, lift: 1,   coast: x => -850 + 330 * (fbm(x * .0012, 1, 9) - .5) * 2, isl: [[-1250, 60, 200, 42], [1350, 260, 220, 50]] },
  green:  { pal: 'green',  s: 31, lift: 1.5, coast: x => -820 + 420 * (fbm(x * .0013, 7, 3) - .5) * 2, isl: [[900, 160, 190, 65], [-1450, 350, 260, 80]] },
  cliff:  { pal: 'cliff',  s: 41, lift: 3,   coast: x => -800 + 380 * (fbm(x * .0016, 2, 4) - .5) * 2, isl: [[-620, -140, 90, 60], [700, 60, 120, 75], [1300, -200, 140, 90], [-1400, 200, 190, 70]] },
  harbor: { pal: 'desert', s: 51, lift: .8,  coast: x => -760 - 330 * exp(-((x / 620) ** 2)) + 160 * (fbm(x * .0014, 5, 8) - .5) * 2, isl: [[1500, 200, 240, 60]] },
  strait: { pal: 'cliff',  s: 61, lift: 2.4, mid: z => 230 * sin(z * .0021 + .6), wid: z => 400 + 90 * sin(z * .0037) - 110 * smooth(-200, -700, z), isl: [[-90, 420, 70, 40]] } };
export let map = null;

let land = null, cityLit = null;
const rockU = { value: C('#7D6450') };
const landM = patch(new THREE.MeshLambertMaterial({ vertexColors: true }),
  `float nz=texture2D(uNz,vOb.xz*.004).a*.35+texture2D(uNz,vOb.xz*.021).a*.4+texture2D(uNz,vOb.xz*.11).a*.4;float gr=texture2D(uNz,vOb.xz*.31).b-.5;diffuseColor.rgb*=.5+nz*.88+gr*.3;diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.62,.6,.55),diffuseColor.rgb,smoothstep(-.6,2.6,vOb.y));
  {float bare=smoothstep(.88,.68,vOn.y+(nz-.5)*.22)*smoothstep(5.,14.,vOb.y);if(bare>.01){vec2 tq=abs(vOn.x)>abs(vOn.z)?vOb.zy:vOb.xy;float k1=texture2D(uNz,tq*vec2(.006,.03)).a,k2=texture2D(uNz,tq*vec2(.05,.019)).a;float band=sin(vOb.y*.42+k1*7.)*.5+.5,crack=smoothstep(.06,.0,abs(k2-.5))*smoothstep(.35,.6,k1);vec3 rk=mix(uRock*.72,uRock*1.22,band)*(.72+k2*.55)*(1.-crack*.45);diffuseColor.rgb=mix(diffuseColor.rgb,rk,bare*.9);}}diffuseColor.rgb*=1.-uWet*.22;`,
  /* bumps and ripples in the ground, fading with distance */
  { head: 'uniform sampler2D uNz;uniform float uWet;uniform vec3 uRock;\n', normal: `{float st=smoothstep(.88,.68,vOn.y);if(st>.01){float fr=1.-smoothstep(300.,1900.,length(vViewPosition));float k1=texture2D(uNz,(abs(vOn.x)>abs(vOn.z)?vOb.zy:vOb.xy)*vec2(.006,.03)).a;normal=normalize(normal+(viewMatrix*vec4(0.,cos(vOb.y*.42+k1*7.)*.5,0.,0.)).xyz*st*fr);}}{float fd=1.-smoothstep(160.,520.,length(vViewPosition));if(fd>.01){vec2 g=(texture2D(uNz,vOb.xz*.021).rg-.5)*.55+(texture2D(uNz,vOb.zx*.083).rg-.5)*.6+(texture2D(uNz,vOb.xz*.27).rg-.5)*.4;normal=normalize(normal-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*fd*1.1);}}` }, { uRock: rockU });
export const plain = patch(new THREE.MeshLambertMaterial({ vertexColors: true }));

/* facade texture for the towns; windows glow at night */
const facade = lit => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, 128, 128); seed = 5; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const on = srand() < .45; g.fillStyle = lit ? (on ? '#FFC77A' : '#000') : '#5D6B78'; g.fillRect(i * 32 + 9, j * 32 + 8, 14, 16); if (!lit) { g.fillStyle = '#0002'; g.fillRect(i * 32 + 7, j * 32 + 25, 18, 3); } } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const cityM = patch(new THREE.MeshLambertMaterial({ vertexColors: true, map: facade(false), emissiveMap: facade(true), emissive: '#ffffff', emissiveIntensity: 0 }));

export const tint = (g, col) => { const c = C(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

/* sites: [{x,z,r,y?}] places that must be flat. beach: [{x,z}] landing zones with a gentle slope */
export function buildLand(name, sites = [], beaches = [], towns = []) {
  dropLand(); map = MAPS[name]; const M = map, P = PAL[M.pal], s = M.s;
  const cS = new Float32Array(GN); for (let i = 0; i < GN; i++) cS[i] = M.coast ? M.coast(X0 + i * CELL) : 0;
  const hAt = (x, z, i) => {
    let d = M.coast ? cS[i] - z : abs(x - M.mid(z)) - M.wid(z);
    let lift = M.lift, hills = 1;
    for (const b of beaches) { const k = exp(-(((x - b.x) / 150) ** 2 + ((z - b.z) / 260) ** 2)); lift = lerp(lift, .55, k); hills *= 1 - .9 * k; }
    const n = fbm(x * .0021, z * .0021, s, 5), big = fbm(x * .00075, z * .00075, s + 40, 3);
    let h = d < 0 ? max(-50, d * .11 * (1 + (n - .5) * .5) - .4) : -0.4 + min(d * .075 * lift, 7 * lift + d * .012) + hills * (smooth(40, 420, d) * (n - .22) * 58 * sqrt(lift) + smooth(560, 1500, d) * big * big * 760 * (.3 + ridge(x * .0017, z * .0017, s + 60) * 1.25));
    /* ledges in the high rock */
    if (h > 60) { const st = 26, t = h / st, fl = floor(t), fr = t - fl; h = lerp(h, (fl + smooth(.3, .8, fr)) * st, .55 * smooth(60, 110, h)); }
    if (d >= 0 && h < 1 && d > 25) h = 1 + d * .004;
    for (const q of M.isl) { const r = hypot(x - q[0], z - q[1]) / (q[2] * (.72 + .56 * fbm(x * .006, z * .006, s + 9, 3))); if (r < 2.6) h = max(h, r < 1 ? (1 - r * r) * q[3] * (.35 + ridge(x * .0062, z * .0062, s + 70) * 1.15) - .3 : -(r - 1) * 34 - .3); }
    return h;
  };
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) HG[i + j * GN] = hAt(X0 + i * CELL, Z0 + j * CELL, i);
  { const mask = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const d = M.coast ? cS[i] - (Z0 + j * CELL) : abs(X0 + i * CELL - M.mid(Z0 + j * CELL)) - M.wid(Z0 + j * CELL); mask[i + j * GN] = HG[i + j * GN] > 12 ? smooth(560, 800, d) + (d < -60 ? .6 : 0) : 0; } seed = s * 13 + 5; erode(mask, 70000); }
  for (const q of [...sites, ...towns]) { const y = q.y ?? clamp(ground(q.x, q.z), 3.5, q.max ?? 60); q.y = y; const R = q.r; for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, r = hypot(x - q.x, z - q.z); if (r < R * 2) { const k = q.sea ? smooth(R * 1.25, R * .9, r) : smooth(R * 2, R * 1.05, r); if (q.sea || HG[i + j * GN] > -2) HG[i + j * GN] = lerp(HG[i + j * GN], y, k); } } }
  for (let i = 0; i < GN * GN; i++) terD[i * 4] = clamp((HG[i] + 50) / 60) * 255; terT.needsUpdate = true;

  /* land mesh: only cells that show */
  rockU.value.set(P.rock);
  const cols = ['sand', 'low', 'mid', 'high', 'rock'].map(k => C(P[k])), pos = [], col = [], idx = [], id = new Int32Array(GN * GN).fill(-1), t = new THREE.Color();
  const vert = i => { if (id[i] >= 0) return id[i]; const x = i % GN, y = floor(i / GN), h = HG[i], sl = hypot(HG[min(i + 1, GN * GN - 1)] - HG[max(i - 1, 0)], HG[min(i + GN, GN * GN - 1)] - HG[max(i - GN, 0)]) / (2 * CELL), n = hash(x, y, 3) * 6;
    t.copy(cols[0]).lerp(cols[1], smooth(3, 7, h + n * .4)).lerp(cols[2], smooth(14, 52, h + n)).lerp(cols[3], smooth(90, 230, h + n * 3)).lerp(cols[4], smooth(.42, .85, sl) * smooth(4, 9, h)); pos.push(X0 + x * CELL, h, Z0 + y * CELL); col.push(t.r, t.g, t.b); return id[i] = pos.length / 3 - 1; };
  for (let j = 0; j < GN - 1; j++) for (let i = 0; i < GN - 1; i++) { const a = i + j * GN; if (max(HG[a], HG[a + 1], HG[a + GN], HG[a + GN + 1]) < -9) continue; const p = vert(a), q = vert(a + 1), r = vert(a + GN), u = vert(a + GN + 1); if (abs(HG[a] - HG[a + GN + 1]) < abs(HG[a + 1] - HG[a + GN])) idx.push(p, r, u, p, u, q); else idx.push(p, r, q, q, r, u); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  land = new THREE.Group(); const lm = new THREE.Mesh(g, landM); lm.receiveShadow = true; land.add(lm);

  /* towns */
  seed = s * 7 + 1; const walls = [], roofs = [], solid = [];
  for (const q of towns) for (let k = 0; k < (q.n ?? 40); k++) { const a = srand() * 2 * PI, r = sqrt(srand()) * q.r * 1.15, x = round((q.x + cos(a) * r) / 26) * 26 + srand() * 5, z = round((q.z + sin(a) * r) / 26) * 26 + srand() * 5;
    if (ground(x, z) < 2.5 || solid.some(o => abs(o.x - x) < 21 && abs(o.z - z) < 21) || sites.some(o => hypot(o.x - x, o.z - z) < o.r + 16)) continue;
    const w = 12 + srand() * 9, l = 12 + srand() * 9, tall = srand() < .16 && r < q.r * .6, h = tall ? 34 + srand() * 34 : 8 + srand() * 14, y = ground(x, z) - 2, cl = P.wall[floor(srand() * 4)];
    const b = new THREE.BoxGeometry(w, h, l), uv = b.attributes.uv, no = b.attributes.normal; for (let i = 0; i < uv.count; i++) if (abs(no.getY(i)) < .5) uv.setXY(i, uv.getX(i) * round(w / 5) / 4, uv.getY(i) * round(h / 5) / 4); else uv.setXY(i, 0, 0);
    b.translate(x, y + h / 2, z); walls.push(tint(b, cl)); solid.push({ x, z, r: max(w, l) * .62 });
    const e = new THREE.BoxGeometry(w * .35, 3, l * .35); e.translate(x + w * .15, y + h + 1.4, z); roofs.push(tint(e, '#9AA3A8'));
    if (!tall && srand() < .3) { const m = new THREE.CylinderGeometry(1.6, 1.6, 3.4, 8); m.translate(x - w * .25, y + h + 1.7, z + l * .2); roofs.push(tint(m, '#E9EEF0')); } }
  if (walls.length) { const m = new THREE.Mesh(mergeGeometries(walls), cityM); m.castShadow = m.receiveShadow = true; land.add(m); land.add(new THREE.Mesh(mergeGeometries(roofs), plain)); cityLit = m; }

  /* trees */
  const tr = P.tree === 'palm' ? palm() : pine(), inst = new THREE.InstancedMesh(tr, plain, P.trees), mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); let n = 0;
  for (let k = 0; k < P.trees * 14 && n < P.trees; k++) { const x = -2200 + srand() * 4400, z = Z0 + 700 + srand() * 3600, h = ground(x, z); if (h < 4 || h > 95 || srand() > fbm(x * .004, z * .004, 77, 3) * 1.7 - .25) continue; if (solid.some(o => hypot(o.x - x, o.z - z) < o.r + 4) || sites.some(o => hypot(o.x - x, o.z - z) < o.r)) continue; const sc = 1.1 + srand() * .9; mm.compose(new THREE.Vector3(x, h - .5, z), qq.setFromAxisAngle(up, srand() * 6), new THREE.Vector3(sc, sc * (.85 + srand() * .4), sc)); inst.setMatrixAt(n++, mm); }
  inst.count = n; inst.computeBoundingSphere(); land.add(inst); scene.add(land); lightCity();
  return { solid };
}
const lightCity = () => { cityM.emissiveIntensity = env.night * .85; };
export function dropLand() { if (!land) return; scene.remove(land); land.traverse(o => { o.geometry?.dispose(); o.dispose?.(); }); land = null; HG.fill(-50); for (let i = 0; i < GN * GN; i++) terD[i * 4] = 0; terT.needsUpdate = true; }
let palmG, pineG;
function palm() { if (palmG) return palmG.clone(); const a = [], t = new THREE.CylinderGeometry(.35, .6, 11, 5); t.translate(0, 5.5, 0); a.push(tint(t.toNonIndexed(), '#8A6B47')); for (let i = 0; i < 7; i++) { const l = new THREE.ConeGeometry(.9, 6.4, 3); l.scale(1, 1, .25); l.rotateX(PI / 2 + .45); l.translate(0, 10.2, 2.7); l.rotateY(i / 7 * 2 * PI); a.push(tint(l.toNonIndexed(), i % 2 ? '#5E8444' : '#6F9550')); } palmG = mergeGeometries(a); return palmG.clone(); }
function pine() { if (pineG) return pineG.clone(); const a = [], t = new THREE.CylinderGeometry(.5, .7, 4, 5); t.translate(0, 2, 0); a.push(tint(t.toNonIndexed(), '#6B5138')); for (const [y, r, h, c] of [[5.5, 3.6, 7, '#3F6136'], [9, 2.7, 6, '#4A7040'], [12, 1.7, 5, '#587F4A']]) { const k = new THREE.ConeGeometry(r, h, 7); k.translate(0, y, 0); a.push(tint(k.toNonIndexed(), c)); } pineG = mergeGeometries(a); return pineG.clone(); }

/* ---------- set the hour and the weather ---------- */
let pmrem, envRT;
export function setEnv(time, weather, renderer) {
  const t = TIMES[time], w = WEATHERS[weather], k = w.gray, gr = C('#8E9CA6').multiplyScalar((.22 + t.lit * .78) * (weather === 'storm' ? .6 : 1));
  Object.assign(env, { time, weather, amp: w.amp, wind: w.wind, rain: w.rain, see: w.see * (time === 'night' ? .86 : 1), lit: t.lit * lerp(1, .72, k), night: time === 'night' ? 1 : time === 'sunset' ? .7 : 0 });
  U.uTop.value.copy(C(t.top)).lerp(gr.clone().multiplyScalar(.62), k); U.uHor.value.copy(C(t.hor)).lerp(gr, k * (time === 'sunset' || time === 'dawn' ? .6 : .85));
  U.uSunC.value.copy(C(t.sunC)).multiplyScalar(t.lit * .9 + .1); U.uSun.value.setFromSphericalCoords(1, PI / 2 - t.el, t.az); U.uAmp.value = w.amp; U.uFog.value = w.fog * (time === 'night' ? 1.15 : 1); U.uCloud.value = w.cloud; U.uStar.value = t.star; U.uLit.value = env.lit;
  wU.uDeep.value.copy(C(t.deep)).lerp(gr.clone().multiplyScalar(.2), k * .5); wU.uShal.value.copy(C(t.shal)).lerp(gr.clone().multiplyScalar(.45), k * .55); wU.uChop.value = w.chop; wU.uFoamK.value = w.foam; wU.uRain.value = w.rain; wU.uSi.value = w.sun; U.uWet.value = w.rain;
  { const a = GRADE[time], b = GRADE[weather]; grade.lo.fromArray(a[0]); grade.hi.fromArray(a[1]); grade.sat = a[2]; grade.con = a[3]; if (b) { const v = new THREE.Vector3(); grade.lo.multiply(v.fromArray(b[0])); grade.hi.multiply(v.fromArray(b[1])); grade.sat *= b[2]; grade.con *= b[3]; } }
  hemi.color.set(t.hemi); hemi.groundColor.set(t.gnd); hemi.intensity = t.hi * lerp(1, .95, k); sun.color.set(t.sunC); sun.intensity = t.si * w.sun;
  scene.fog.color.copy(U.uHor.value); scene.fog.density = U.uFog.value; rainU.uA.value = w.rain * .34; rainU.uW.value = w.wind; rainU.uCol.value.copy(U.uHor.value).lerp(C('#fff'), .35); rain.visible = w.rain > 0; lightCity();
  U.uCs.value = { clear: .5, rain: .3, storm: .22, fog: 0 }[weather] * (time === 'night' ? .5 : 1); bakeShade();
  /* the sky lights the steel */
  if (renderer) { pmrem ||= new THREE.PMREMGenerator(renderer); const s = new THREE.Scene(), m = new THREE.Mesh(sky.geometry, skyM); m.frustumCulled = false; s.add(m); const old = envRT; envRT = pmrem.fromScene(s, 0, .1, 10); scene.environment = envRT.texture; scene.environmentIntensity = .55; old?.dispose(); }
}

/* ---------- mirror image of ships and coast, drawn small ---------- */
const mirCam = new THREE.PerspectiveCamera(), mirRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType });
wU.uMT.value = mirRT.texture; const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), clr = new THREE.Color();
function mirror(renderer, cam, hide) {
  cam.updateMatrixWorld(); v1.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(v2); mirCam.position.set(v1.x, -v1.y, v1.z);
  const e = cam.matrixWorld.elements; mirCam.up.set(e[4], -e[5], e[6]); mirCam.lookAt(v1.x + v2.x, -v1.y - v2.y, v1.z + v2.z); mirCam.projectionMatrix.copy(cam.projectionMatrix); mirCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mirCam.updateMatrixWorld();
  wU.uMM.value.copy(bias).multiply(mirCam.projectionMatrix).multiply(mirCam.matrixWorldInverse);
  const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; U.uMir.value = 1;
  renderer.getClearColor(clr); renderer.setClearColor(0, 0); renderer.setRenderTarget(mirRT); renderer.clear(); renderer.render(scene, mirCam); renderer.setClearColor(clr, 1); U.uMir.value = 0; renderer.shadowMap.autoUpdate = sh; hide.forEach((o, i) => o.visible = vis[i]);
}

export function tickWorld(dt) {
  U.uT.value += dt;
  for (let i = foam.length - 1; i >= 0; i--) { const f = foam[i]; f.t += dt; if (f.t > f.life) { foam.splice(i, 1); continue; } f.x += f.vx * dt; f.z += f.vz * dt; const q = exp(-1.2 * dt); f.vx *= q; f.vz *= q; }
  for (const l of fires) { l.userData.p *= exp(-2.6 * dt); if (l.userData.p < .02) l.userData.p = 0; }
}
export const clearFoam = () => { foam.length = 0; fires.forEach(l => l.userData.p = 0); };
let skip = 0;
/* everything that has to be ready before the main picture */
export function preDraw(renderer, cam, fx, fz, hide, useMirror) {
  let n = 0; for (const f of foam) { if (abs(f.x - fx) > FS / 2 + 60 || abs(f.z - fz) > FS / 2 + 60) continue; const k = f.t / f.life; fA.setXYZW(n++, f.x, f.z, lerp(f.s0, f.s1, sqrt(k)), f.a * (1 - k) * min(1, k * 12 + .3)); }
  fg.instanceCount = n; fA.clearUpdateRanges(); fA.addUpdateRange(0, n * 4); fA.needsUpdate = true;
  foamCam.position.set(fx, 5, fz); wU.uFC.value.set(fx, fz); clr.set(0); renderer.setRenderTarget(foamRT); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(foamScene, foamCam);
  fires.forEach((l, i) => { l.intensity = l.userData.p * 700; lights[i].set(l.position.x, l.position.y, l.position.z, l.userData.p * .8); });
  water.position.set(cam.position.x, 0, cam.position.z); rainU.uC.value.copy(cam.position);
  useMirror &&= !!sun.shadow.map; wU.uMK.value = useMirror ? 1 : 0; if (useMirror) mirror(renderer, cam, [water, sky, rain, ...hide]);
  renderer.setRenderTarget(null);
}
