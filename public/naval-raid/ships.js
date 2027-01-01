/* Every vessel, gun, building and figure, built from code. Forward is +z, starboard is -x seen from the bow (x is right when looking at the stern).
   Static parts of a vessel are merged into one mesh with vertex colours; guns stay separate so they can turn. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, tint, C, clamp, lerp, smooth, plain } from './world.js';
const { PI, sin, cos, abs, min, max, floor, sqrt, pow } = Math;

/* panel seams, streaks, rivets, dents and wet decks are drawn in the shader, in the vessel's own space.
   Each vessel also has a small map seen from above: r is the height of its top, g is how closed in that spot is. */
const noAO = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; })();
const COAT = `{vec3 an=abs(vOn);vec2 q=an.x>an.z?vOb.zy:vOb.xy;if(an.y>.8)q=vOb.xz;vec2 w=fwidth(q);float fade=1.-smoothstep(.25,1.1,max(w.x,w.y));
   vec2 g=abs(fract(q/vec2(4.6,2.3))-.5)*vec2(4.6,2.3);float ln=1.-min(smoothstep(0.,.09+w.x,g.x),smoothstep(0.,.07+w.y,g.y));
   float gr=fract(sin(dot(floor(q/vec2(4.6,2.3)),vec2(12.98,78.23)))*43758.5);diffuseColor.rgb*=1.-fade*(ln*.085-(gr-.5)*.07);
   float st=fract(sin(floor(q.x*1.7)*91.7)*4375.5);if(an.y<.5)diffuseColor.rgb*=1.-.1*step(.72,st)*smoothstep(1.,6.,vOb.y);
   if(uAH>0.){vec2 u=(vOb.xz-uAB.xy)*uAB.zw;float oc=0.;if(vOn.y>.6){vec4 m=texture2D(uAO,u);oc=m.g*smoothstep(-1.2,-.3,vOb.y-m.r*uAH);}else if(an.y<.6&&vOb.y>1.){float h=texture2D(uAO,u+normalize(vOn.xz)*.9*uAB.zw).r*uAH,d=vOb.y-h;if(h>1.)oc=.55*smoothstep(2.6,0.,d)*step(-1.5,d);}diffuseColor.rgb*=1.-oc*.62;}
   float up=smoothstep(.75,.95,vOn.y);diffuseColor.rgb*=1.-uWet*(.06+.08*up);}`;
const SHAPE = { head: 'uniform sampler2D uNz,uAO;uniform float uWet,uAH;uniform vec4 uAB;uniform mat3 normalMatrix;\n',
  rough: `{float up=smoothstep(.75,.95,vOn.y);vec2 q=up>.5?vOb.xz:vOb.zy+vOb.xx;float n=texture2D(uNz,q*.016).a*.65+texture2D(uNz,q*.07).a*.35;
   roughnessFactor=clamp(.66+(n-.5)*.5,.45,.9);float pud=smoothstep(.5,.6,n)*up;roughnessFactor=mix(roughnessFactor,mix(.56,.48,pud),uWet);}`,
  normal: `{vec3 an=abs(vOn);vec3 tx,ty;vec2 q;if(an.y>.8){q=vOb.xz;tx=vec3(1.,0.,0.);ty=vec3(0.,0.,1.);}else if(an.x>an.z){q=vOb.zy;tx=vec3(0.,0.,1.);ty=vec3(0.,1.,0.);}else{q=vOb.xy;tx=vec3(1.,0.,0.);ty=vec3(0.,1.,0.);}
   vec2 w=fwidth(q);float fd=1.-smoothstep(.12,.6,max(w.x,w.y));if(fd>.01){float up=step(.8,an.y);float n=texture2D(uNz,vOb.xz*.016).a*.65+texture2D(uNz,vOb.xz*.07).a*.35;float still=1.-uWet*up*smoothstep(.5,.6,n)*.85;
   vec2 P=vec2(4.6,2.3);vec2 c=(fract(q/P)-.5)*P;vec2 e=P*.5-abs(c);vec2 b=-sign(c)*(1.-smoothstep(0.,.16,e))*.5;
   vec2 rv=(fract(q/.58)-.5)*.58;float near=1.-smoothstep(.02,.09,max(w.x,w.y));float ra=length(rv);if(min(e.x,e.y)>.2&&min(e.x,e.y)<.78)b+=rv/max(ra,.02)*(1.-smoothstep(.05,.12,ra))*.5*near;
   b+=(texture2D(uNz,q*.03).rg-.5)*.34*(1.-up*.6);normal=normalize(normal+normalMatrix*(tx*b.x+ty*b.y)*fd*still*.55);}
   /* wet decks carry a soft image of the sky, never brighter than the sky itself */
   float u2=smoothstep(.75,.95,vOn.y)*uWet;if(u2>.01){float n=texture2D(uNz,vOb.xz*.016).a*.65+texture2D(uNz,vOb.xz*.07).a*.35;float f=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);totalEmissiveRadiance+=uHor*u2*(.03+.36*f)*(.7+.3*smoothstep(.4,.65,n));}}` };
const steelWith = (ao, box, h) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .18 }), COAT, SHAPE, { uAO: { value: ao }, uAB: { value: box }, uAH: { value: h } });
export const steel = steelWith(noAO, new THREE.Vector4(), 0);
/* looks down on the finished model once and works out where the light is blocked */
function shaded(geom, turrets) {
  geom.computeBoundingBox(); const b = geom.boundingBox, S = .6, M = 3, x0 = b.min.x - M, z0 = b.min.z - M, W = Math.ceil((b.max.x - b.min.x + 2 * M) / S), D = Math.ceil((b.max.z - b.min.z + 2 * M) / S), top = b.max.y, h = new Float32Array(W * D), p = geom.attributes.position.array;
  for (let i = 0; i < p.length; i += 9) { const ax = (p[i] - x0) / S - .5, ay = p[i + 1], az = (p[i + 2] - z0) / S - .5, bx = (p[i + 3] - x0) / S - .5, by = p[i + 4], bz = (p[i + 5] - z0) / S - .5, cx = (p[i + 6] - x0) / S - .5, cy = p[i + 7], cz = (p[i + 8] - z0) / S - .5, dt = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (abs(dt) < 1e-6) continue;
    for (let z = max(0, Math.ceil(min(az, bz, cz))); z <= min(D - 1, max(az, bz, cz)); z++) for (let x = max(0, Math.ceil(min(ax, bx, cx))); x <= min(W - 1, max(ax, bx, cx)); x++) { const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / dt, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / dt; if (u < -.001 || v < -.001 || u + v > 1.001) continue; const y = u * ay + v * by + (1 - u - v) * cy, k = x + z * W; if (y > h[k]) h[k] = y; } }
  const R = []; for (let i = 0; i < 20; i++) { const r = 1 + i % 4 * 1.25, a = i * 2.4; R.push([Math.round(cos(a) * r / S), Math.round(sin(a) * r / S), r]); }
  const d = new Uint8Array(W * D * 4); for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const k = x + z * W, y = h[k]; let o = 0; for (const [i, j, r] of R) { const X = x + i, Z = z + j; if (X >= 0 && Z >= 0 && X < W && Z < D) o += clamp((h[X + Z * W] - y - .25) / (r * 1.1)); }
    o = min(1, o / 20 * 1.7); for (const t of turrets) { const r = { iowa: 9, foe3: 8, ags: 5.5 }[t.t] || (t.small ? 1.7 : 3.4), q = t.g.position; if (abs(y - q.y) < 2.5) { const e = Math.hypot(x0 + (x + .5) * S - q.x, z0 + (z + .5) * S - q.z); o = max(o, .85 * (1 - smooth(r * .7, r * 1.5, e))); } }
    d[k * 4] = clamp(y / top) * 255; d[k * 4 + 1] = o * 255; d[k * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, W, D); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return steelWith(t, new THREE.Vector4(x0, z0, 1 / (W * S), 1 / (D * S)), top);
}
export const dark = new THREE.MeshBasicMaterial({ color: '#111820' });

/* ---------- a small kit of parts ---------- */
class Kit {
  constructor() { this.a = []; }
  add(g, col) { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); this.a.push(tint(g, col)); return this; }
  /* box with a base at y; top can be narrower and shorter, and slide forward */
  box(x, y, z, w, h, l, col, tw = 1, tl = 1, dz = 0, ry = 0) { const g = new THREE.BoxGeometry(w, h, l).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * tw); p.setZ(i, p.getZ(i) * tl + dz); } g.computeVertexNormals(); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); return this.add(g, col); }
  cyl(x, y, z, r, h, col, rt = r, n = 12, rx = 0, rz = 0) { const g = new THREE.CylinderGeometry(rt, r, h, n); g.translate(0, h / 2, 0); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return this.add(g, col); }
  ball(x, y, z, r, col, half) { const g = new THREE.SphereGeometry(r, 14, 9, 0, 2 * PI, 0, half ? PI / 2 : PI); g.translate(x, y, z); return this.add(g, col); }
  tri(pts, y, h, col) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))), g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-PI / 2); g.translate(0, y, 0); return this.add(g, col); }
  ring(x, y, z, r0, r1, col) { const g = new THREE.RingGeometry(r0, r1, 28); g.rotateX(-PI / 2); g.translate(x, y, z); return this.add(g, col); }
  quad(a, b, c, d, col) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return this.add(g, col); }
  geo() { const g = mergeGeometries(this.a); g.computeBoundingSphere(); return g; }
}

/* ---------- hulls ---------- */
function hullOf(p) {
  p = { dr: p.D * .7, stern: .84, mid: .56, pw: 2.1, rake: p.L * .07, flare: .55, sheer: .32, ...p };
  const bow = t => clamp((t - p.mid) / (1 - p.mid)), beam = t => p.B / 2 * lerp(p.stern, 1, smooth(0, .28, t)) * (1 - pow(bow(t), p.pw));
  const deck = t => p.D * (1 + p.sheer * max(0, (t - .45) / .55) ** 2);
  const half = (t, y) => { const w = 1 - p.flare * bow(t) * (1 - bow(t) * .35) - .05; if (y >= 0) { const u = clamp(y / deck(t)); return beam(t) * (p.tum ? lerp(1.06, p.tum, u) : lerp(w, 1, pow(u, 1.25))) + (t > .999 ? .12 : 0); } return beam(t) * (p.tum ? 1.06 : w) * (1 - .75 * (y / p.dr) ** 2); };
  const zAt = (t, y) => (t - .5) * p.L + p.rake * (y / p.D - .55) * pow(t, 5);
  return { ...p, half, deck, zAt };
}
function putHull(k, H, col, deckCol, bottom = '#6E2F28') {
  const N = 34, ts = Array.from({ length: N + 1 }, (_, i) => 1 - (1 - i / N) ** 1.25);
  const strip = (lv, c) => { const P = [], I = [], R = lv.length; for (const t of ts) for (const s of [1, -1]) for (const f of lv) { const y = f <= 0 ? f * H.dr : f >= 1 ? H.deck(t) : f * H.deck(t); P.push(s * H.half(t, y), y, H.zAt(t, y)); } const row = 2 * R; for (let i = 0; i < N; i++) for (let s = 0; s < 2; s++) for (let r = 0; r < R - 1; r++) { const a = i * row + s * R + r, b = a + row; s ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); k.add(g, c); };
  strip([-1, -.6, -.2, 0], bottom); strip([0, .13], '#23282D'); strip([.13, .4, .7, 1], col);
  for (let i = 0; i < N; i++) { const a = ts[i], b = ts[i + 1], ya = H.deck(a), yb = H.deck(b), xa = H.half(a, ya), xb = H.half(b, yb), za = H.zAt(a, ya), zb = H.zAt(b, yb); k.quad([xa, ya, za], [-xa, ya, za], [-xb, yb, zb], [xb, yb, zb], deckCol); }
  { const y = H.deck(0), x = H.half(0, y), x0 = H.half(0, 0), z = -H.L / 2; k.quad([-x0, -H.dr * .6, z], [x0, -H.dr * .6, z], [x0, 0, z], [-x0, 0, z], bottom); k.quad([x0, 0, z], [x, y, z], [-x, y, z], [-x0, 0, z], col); k.quad([x0, 0, z], [-x0, 0, z], [-x, y, z], [x, y, z], col); }
}
/* low rails and their posts along the deck edge */
function rails(k, H, a, b, col = '#C7D0D6', h = 1.1) { const n = floor((b - a) * H.L / 3.4); for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const t = lerp(a, b, i / n), y = H.deck(t), x = s * (H.half(t, y) - .25), z = H.zAt(t, y); k.box(x, y, z, .1, h, .1, col); if (i < n) { const u = lerp(a, b, (i + 1) / n), y2 = H.deck(u), x2 = s * (H.half(u, y2) - .25), z2 = H.zAt(u, y2); for (const q of [h, h * .5]) k.quad([x, y + q, z], [x2, y2 + q, z2], [x2, y2 + q + .09, z2], [x, y + q + .09, z], col).quad([x, y + q, z], [x, y + q + .09, z], [x2, y2 + q + .09, z2], [x2, y2 + q, z2], col); } } }

const G = '#8F9BA4', G2 = '#7D8992', GD = '#59646D', GL = '#A9B4BB', WIN = '#17232E', WH = '#E6ECEF', DK = '#2A3138';
const windows = (k, y, z, w, l, h = 1.3) => k.box(0, y, z, w, h, l, WIN, .97, .97);
function vls(k, x, y, z, nx, nz, s = 1.7) { k.box(x, y, z, nx * s + .8, .35, nz * s + .8, GD); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.box(x + (i - (nx - 1) / 2) * s, y + .35, z + (j - (nz - 1) / 2) * s, s * .8, .18, s * .8, GL); }
function pad(k, y, z, r) { k.ring(0, y + .14, z, r - .5, r, WH); for (const s of [1, -1]) k.box(s * r * .3, y + .08, z, .5, .08, r * .85, WH); k.box(0, y + .08, z, r * .6, .08, .5, WH); }
function mast(k, y, z, h, col = G2) { k.cyl(0, y, z, .9, h, col, .3, 6); k.box(0, y + h * .55, z, 6.4, .3, .5, col).box(0, y + h * .78, z, 4, .25, .4, col); k.box(0, y + h * .4, z, 2.6, .5, 2.2, col); k.ball(0, y + h * .45 + .6, z + .8, .9, WH).cyl(-2.8, y + h * .55, z, .08, 3, col, .05, 4).cyl(2.8, y + h * .55, z, .08, 3, col, .05, 4); }
/* flat radar faces on a pyramid mast */
function phased(k, y, z, w, h, col = G) { k.box(0, y, z, w, h, w, col, .55, .55); for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(w * .48, h * .42, .25); g.rotateX(-.42 * (w / h)); g.translate(0, y + h * .56, w * .405); g.rotateY(i * PI / 2); g.translate(0, 0, z); k.add(g, '#C9D2D8'); } }
function funnel(k, y, z, w, h, l, col = G2) { k.box(0, y, z, w, h, l, col, .72, .78, -.6); k.box(0, y + h, z - .6, w * .6, .5, l * .66, DK); }
function boatRack(k, x, y, z) { const g = new THREE.CapsuleGeometry(.8, 4.4, 3, 8); g.rotateX(PI / 2); g.scale(1, .7, 1); g.translate(x, y + .8, z); k.add(g, '#D9622B'); k.box(x, y, z, 1.8, .4, 4, GD); }
function crew(k, H, list) { for (const [t, f] of list) { const y = H.deck(t), x = f * H.half(t, y), z = H.zAt(t, y); k.box(x, y, z, .5, .9, .4, '#26384D').box(x, y + .9, z, .62, .8, .42, '#4A6C93').ball(x, y + 2, z, .3, '#E2B48F'); } }
function heli(k, x, y, z, s = 1, col = '#6D7880') { const g = new THREE.CapsuleGeometry(1.25, 4.4, 4, 10); g.rotateX(PI / 2); g.scale(s, s, s); g.translate(x, y + 1.9 * s, z); k.add(g, col); k.box(x, y + 2 * s, z - 5.4 * s, .5 * s, .6 * s, 5.6 * s, col, .7, 1).box(x, y + 2.4 * s, z - 8 * s, .25 * s, 2.2 * s, 1.1 * s, col).box(x, y + 1.9 * s, z + 2.6 * s, 1.7 * s, .8 * s, 1.5 * s, WIN); for (let i = 0; i < 4; i++) { const b = new THREE.BoxGeometry(.4 * s, .08, 6.6 * s); b.translate(0, 0, 3.3 * s); b.rotateY(i * PI / 2 + .5); b.translate(x, y + 3.5 * s, z); k.add(b, DK); } for (const q of [1, -1]) k.cyl(x + q * 1.1 * s, y, z + .6 * s, .3 * s, .9 * s, DK, .3 * s, 6); }

/* fighter jet, nose at +z */
function jetInto(k, x, y, z, s, ry = 0, col = '#87929A') { const q = new Kit(); q.box(0, .6, 0, 1.5, 1.1, 11, col, .7, .9).box(0, .7, 7, 1.3, .9, 4, col, .3, .5, -.9); q.box(0, 1.5, 3, .9, .8, 3.2, WIN, .5, .5, -.3); q.tri([[-.6, 3], [-6, -2.6], [-6, -4], [-.6, -3.4]], .9, .16, col).tri([[.6, 3], [.6, -3.4], [6, -4], [6, -2.6]], .9, .16, col); q.tri([[-.6, -3.6], [-3.4, -6], [-3.4, -7], [-.6, -5.8]], .9, .14, col).tri([[.6, -3.6], [.6, -5.8], [3.4, -7], [3.4, -6]], .9, .14, col); for (const e of [1, -1]) q.box(e * .9, 1.4, -4.4, .16, 2.4, 2.6, col, 1, .5, -.7).cyl(e * .5, 1.1, -5.4, .5, 1, DK, .45, 8, -PI / 2); const g = q.geo(); g.scale(s, s, s); g.rotateY(ry); g.translate(x, y, z); const c = g.attributes.color.clone(); k.add(g, col); k.a[k.a.length - 1].setAttribute('color', c); }
export const jetG = (() => { const k = new Kit(); jetInto(k, 0, -1, 0, 1.25); return k.geo(); })();

/* ---------- guns ---------- */
function gun(type) {
  const h = new Kit(), b = new Kit(); let len = 8, py = 1.6, pz = 1.2, n = 1;
  if (type === 'oto') { h.cyl(0, 0, 0, 2.1, .5, GD, 2, 14).box(0, .5, 0, 3.6, 2.7, 4.6, G, .62, .55, -.5); b.cyl(0, 0, 0, .26, 7, DK, .2, 8, PI / 2).cyl(0, 0, 0, .4, 2.2, G2, .34, 8, PI / 2); len = 7.5; }
  if (type === 'mk45') { h.cyl(0, 0, 0, 2.4, .5, GD, 2.3, 14).box(0, .5, -.2, 3.8, 3, 5.4, G, .56, .62, -.6); b.cyl(0, 0, 0, .34, 9.4, G2, .24, 8, PI / 2).cyl(0, 0, 0, .55, 2.6, G, .45, 8, PI / 2); len = 9.4; }
  if (type === 'ags') { h.box(0, 0, -.6, 5, 3.4, 9, '#8A8F8E', .45, .5, -.8); b.cyl(0, 0, 0, .42, 11, '#7A807F', .32, 8, PI / 2).box(0, -.7, 1, 1.4, 1.4, 4, '#8A8F8E', .7, .8); len = 11; pz = 2.4; }
  if (type === 'iowa') { h.cyl(0, -1.4, 0, 6.4, 1.6, GD, 6.4, 20).box(0, 0, -1.6, 13, 4, 15, G, .9, .86, -.4).box(0, 1, 5.4, 11, 2, 2.6, G2, .9, .6); for (const s of [1, -1]) h.box(s * 6.2, 2.4, -4, 2.6, 1.2, 1.6, G2); for (const s of [-1, 0, 1]) b.cyl(s * 3.4, 0, 0, .85, 19, G2, .55, 10, PI / 2).cyl(s * 3.4, 0, 18.4, .62, .8, DK, .62, 10, PI / 2).cyl(s * 3.4, 0, 0, 1.15, 3, '#4B4038', 1.05, 10, PI / 2); len = 19; py = 2; pz = 5.6; n = 3; }
  if (type === 'ciws') { h.cyl(0, 0, 0, 1.2, .5, GD, 1.1, 10).box(0, .5, 0, 1.7, 1.5, 1.5, WH).cyl(0, 2, -.1, .82, 1.7, WH, .82, 12).ball(0, 3.7, -.1, .82, WH, true); b.cyl(0, 0, 0, .24, 3, DK, .2, 6, PI / 2).cyl(0, 0, 0, .42, 1.1, GD, .42, 6, PI / 2); len = 3; py = 1.5; pz = .6; }
  if (type === 'ram') { h.cyl(0, 0, 0, 1.4, .9, GD, 1, 10); for (const s of [1, -1]) h.box(s * 1.5, .7, -.2, .5, 1.6, 1.5, G2); b.box(0, -.9, -.4, 2.4, 1.9, 4, WH).box(0, -.8, 1.7, 2.1, 1.6, .1, DK); len = 2; py = 2; pz = 0; }
  if (type === 'mg') { h.cyl(0, 0, 0, .8, 1.2, '#4B5449', .5, 8); b.cyl(0, 0, 0, .14, 3, DK, .12, 6, PI / 2).box(0, -.3, 0, .6, .6, 1.5, '#4B5449'); len = 3; py = 1.5; pz = .2; }
  if (type === 'foe') { h.cyl(0, 0, 0, 2, .5, '#3A4038', 1.9, 12).box(0, .5, 0, 3.4, 2.3, 4, '#666E5E', .7, .7, -.2); b.cyl(0, 0, 0, .3, 7, DK, .22, 8, PI / 2); len = 7; }
  if (type === 'foe3') { h.cyl(0, -1, 0, 5, 1.4, '#3A4038', 5, 18).box(0, 0, -1, 10, 3.6, 12, '#5E6657', .86, .84, -.3); for (const s of [-1, 1]) b.cyl(s * 2.2, 0, 0, .75, 15, '#454B40', .5, 10, PI / 2); len = 15; py = 1.8; pz = 4.6; n = 2; }
  if (type === 'coast') { h.cyl(0, 0, 0, 4, 1, '#6B6558', 3.8, 14).box(0, 1, -.6, 5.6, 3.2, 6.4, '#74705C', .75, .7, -.3); b.cyl(0, 0, 0, .55, 12, '#3B3D34', .4, 10, PI / 2).cyl(0, 0, 11.4, .6, 1, DK, .6, 10, PI / 2); len = 12; py = 2.8; pz = 2; }
  return { house: h.geo(), barrel: b.geo(), len, py, pz, n };
}
const guns = {}; const gunOf = t => guns[t] ||= gun(t);
export function mountGun(t, x, y, z, base = 0, s = 1) { const d = gunOf(t), g = new THREE.Group(), h = new THREE.Mesh(d.house, steel), b = new THREE.Mesh(d.barrel, steel); h.castShadow = b.castShadow = true; b.position.set(0, d.py, d.pz); g.add(h, b); g.position.set(x, y, z); g.rotation.y = base; g.scale.setScalar(s); return { t, g, b, len: d.len * s, base, kick: 0, n: d.n, small: t === 'ciws' || t === 'ram' }; }

/* ---------- flags and hull numbers ---------- */
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const flagT = {
  il: cv(110, 80, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 110, 80); g.fillStyle = '#0B4DA2'; g.fillRect(0, 9, 110, 13); g.fillRect(0, 58, 110, 13); g.strokeStyle = '#0B4DA2'; g.lineWidth = 2.6; for (const s of [1, -1]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 - s * PI / 2; g.lineTo(55 + cos(a) * 14, 40 + sin(a) * 14); } g.closePath(); g.stroke(); } }),
  us: cv(110, 80, g => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#B22234'; g.fillRect(0, i * 80 / 13, 110, 80 / 13 + 1); } g.fillStyle = '#3C3B6E'; g.fillRect(0, 0, 46, 43); g.fillStyle = '#fff'; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) g.fillRect(4 + x * 7, 4 + y * 8, 2.6, 2.6); }),
  foe: cv(110, 80, g => { g.fillStyle = '#2B2B2E'; g.fillRect(0, 0, 110, 80); g.fillStyle = '#A83226'; g.beginPath(); g.moveTo(0, 0); g.lineTo(48, 40); g.lineTo(0, 80); g.fill(); g.fillStyle = '#D8C9A0'; g.fillRect(56, 34, 46, 12); }) };
export function flag(kind, s = 1) { const g = new THREE.PlaneGeometry(6 * s, 4 * s, 8, 1); g.translate(3 * s, 0, 0); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: flagT[kind], side: THREE.DoubleSide })); m.rotation.y = PI / 2; m.userData.p0 = g.attributes.position.array.slice(); return m; }
export const waveFlag = (m, t) => { const p = m.geometry.attributes.position, o = m.userData.p0; for (let i = 0; i < p.count; i++) { const x = o[i * 3]; p.setZ(i, sin(x * 1.1 - t * 7) * x * .13); } p.needsUpdate = true; };
function number(H, txt, at = .8, h = .5) { const W = 64 + txt.length * 44, m = new THREE.MeshBasicMaterial({ transparent: true, map: cv(W, 96, g => { g.font = '700 86px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#23282D'; g.fillText(txt, W / 2 + 4, 54); g.fillStyle = '#F3F6F7'; g.fillText(txt, W / 2, 50); }), polygonOffset: true, polygonOffsetFactor: -2 });
  m.color.set('#ffffff'); const P = [], UV = [], I = [], y0 = H.D * (h - .27), y1 = H.D * (h + .33), wt = (y1 - y0) * W / 96 / H.L; for (const s of [1, -1]) { const b = P.length / 3; for (let i = 0; i <= 6; i++) for (const v of [0, 1]) { const t = at - wt / 2 + wt * i / 6, y = lerp(y0, y1, v); P.push(s * (H.half(t, y) + .12), y, H.zAt(t, y)); UV.push(s > 0 ? i / 6 : 1 - i / 6, v); } for (let i = 0; i < 6; i++) { const a = b + i * 2; s > 0 ? I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.userData.dim = true; return o; }

/* ---------- the player's fleet ---------- */
/* hp, v (speed), turn; gun: rate and damage per shell; mis: salvo size, reload; dome: interceptors held, seconds for one more; sp: special weapon */
export const FLEET = [
  { id: 'magen', n: 'אח״י מגן', cls: 'סער 6', nat: 'il', txt: 'קורבטת הטילים החדשה של חיל הים, עם כיפת ברזל ימית', hp: 1000, v: 56, turn: .62, rate: .5, dmg: 25, mis: 4, misT: 2.6, dome: 10, domeT: 2.2, sp: 'dome', hero: 1.15, build: magen },
  { id: 'lahav', n: 'אח״י להב', cls: 'סער 5', nat: 'il', txt: 'קטנה, זריזה ומהירה, עם מטח רקטות על החוף', hp: 820, v: 68, turn: .85, rate: .32, dmg: 17, mis: 4, misT: 2.2, dome: 8, domeT: 2.6, sp: 'rockets', hero: 1.2, build: lahav },
  { id: 'burke', n: 'ארלי ברק', cls: 'משחתת אמריקאית', nat: 'us', txt: 'משחתת איג׳יס: מטח טומהוק לעומק השטח', hp: 1250, v: 52, turn: .5, rate: .75, dmg: 40, mis: 6, misT: 2.3, dome: 9, domeT: 2.4, sp: 'tomahawk', hero: 1, build: burke },
  { id: 'zumwalt', n: 'זאמוולט', cls: 'משחתת חמקן', nat: 'us', txt: 'כמעט לא נראית במכ״ם. האויב מגלה אותה מאוחר', hp: 1100, v: 54, turn: .52, rate: .62, dmg: 36, mis: 5, misT: 2.4, dome: 8, domeT: 2.5, sp: 'stealth', hero: 1, stealth: .6, build: zumwalt },
  { id: 'iowa', n: 'איווה', cls: 'ספינת מערכה', nat: 'us', txt: 'תשעה תותחים של 16 אינץ׳ ושריון כבד', hp: 1900, v: 45, turn: .36, rate: 1.9, dmg: 135, mis: 4, misT: 3, dome: 6, domeT: 3.2, sp: 'broadside', hero: .92, build: iowa },
  { id: 'ford', n: 'ג׳רלד פורד', cls: 'נושאת מטוסים', nat: 'us', txt: 'משגרת מהסיפון גל של מטוסי קרב על המטרה', hp: 2100, v: 43, turn: .3, rate: .22, dmg: 11, mis: 4, misT: 2.8, dome: 10, domeT: 2.4, sp: 'jets', hero: .82, build: ford }];

const make = (k, H, turrets, flagAt, extra = []) => ({ k, H, turrets, flagAt, extra });
function magen() {
  const H = hullOf({ L: 92, B: 14, D: 6.4, stern: .88, mid: .58 }), k = new Kit(), d = H.D; putHull(k, H, G, GD); rails(k, H, .02, .3); rails(k, H, .74, .97);
  k.box(0, d, 2, 12.6, 5, 34, G, .84, .95, -.6).box(0, d + 5, 11, 10, 4.4, 14, G, .82, .8, -1); windows(k, d + 6.9, 10.7, 9.4, 13.3); k.box(0, d + 9.4, 9, 7.6, 1.2, 9, G2, .9, .9);
  phased(k, d + 10.4, 8, 7.4, 9.5); mast(k, d + 19.5, 8, 7); funnel(k, d + 5, -7, 7, 4.4, 8); k.ball(-2.6, d + 6.6, -1.5, 1.6, WH).ball(2.6, d + 6.6, -1.5, 1.6, WH);
  k.box(0, d, -20, 11.4, 5.4, 11, G, .88, .96); k.box(0, d + .3, -25.7, 7.4, 4.4, .3, GL); pad(k, d, -36, 5.6); heli(k, 0, d + .2, -35.4, .95);
  vls(k, 0, d + 5, 21.5 - 4.2, 5, 2, 1.5); k.box(0, d + 5.4, -19, 6.6, 1.3, 6.6, G2); vls(k, 0, d + 6.7, -19, 4, 4, 1.45); for (const s of [1, -1]) { boatRack(k, s * 5, d + .1, -11.6); for (let i = 0; i < 2; i++) k.cyl(s * .6 - s * 3, d + 5.6, -1.6 - i * 2.4 + 3, .7, 5, G2, .7, 8, PI / 2 * .85, 0); }
  crew(k, H, [[.06, .5], [.09, -.6], [.77, .4], [.8, -.5]]);
  return make(k, H, [mountGun('oto', 0, H.deck(.83), 30, 0), mountGun('ciws', -4.6, d + 5, -3.6, PI / 2, .85), mountGun('ciws', 4.6, d + 5, -3.6, -PI / 2, .85), mountGun('ram', 0, d + 9.4, -7.6, PI, .9)], [0, d + 24, 6.6], [number(H, '51', .84)]);
}
function lahav() {
  const H = hullOf({ L: 86, B: 12.4, D: 5.8, stern: .86, mid: .52, pw: 1.9 }), k = new Kit(), d = H.D; putHull(k, H, '#96A2AA', GD); rails(k, H, .02, .26); rails(k, H, .72, .97);
  k.box(0, d, 4, 11, 4.6, 24, '#96A2AA', .86, .94, -.4).box(0, d + 4.6, 9, 8.8, 3.8, 11, '#96A2AA', .84, .82, -.8); windows(k, d + 6.2, 8.8, 8.3, 10.4, 1.2);
  k.box(0, d + 8.4, 6, 5, 6, 5, G2, .6, .6).ball(0, d + 15.4, 6, 1.9, WH); mast(k, d + 14, 5, 7.5); funnel(k, d + 4.6, -4, 6, 4.6, 7); k.box(0, d, -17, 10, 5, 13, '#96A2AA', .88, .96).box(0, d + 5, -14, 4, 3, 4, G2, .6, .6).ball(0, d + 9, -14, 1.5, WH);
  pad(k, d, -32, 5.2); heli(k, 0, d + .2, -31.4, .85); vls(k, 0, d + .1, 21, 4, 3, 1.4); for (const s of [1, -1]) for (let i = 0; i < 3; i++) k.cyl(s * (1 + i * 1.3), d + 1.4, -7.4, .62, 5.4, GL, .62, 8, 0, -s * 1.15); boatRack(k, 4.5, d + .1, 17.2);
  k.box(-2.8, d + 5, -19.6, 3.4, 2.4, 4.4, DK, 1, 1).box(2.8, d + 5, -19.6, 3.4, 2.4, 4.4, DK); crew(k, H, [[.07, .5], [.1, -.6], [.78, .3]]);
  return make(k, H, [mountGun('oto', 0, H.deck(.8), 26, 0, .92), mountGun('ciws', 0, d + 5, -10, PI, .8), mountGun('ciws', 0, d + 8.4, 10.6, 0, .7)], [0, d + 20.5, 3.8], [number(H, '502', .84)]);
}
function burke() {
  const H = hullOf({ L: 138, B: 19, D: 8.4, stern: .86, mid: .55, sheer: .36 }), k = new Kit(), d = H.D, c = '#9AA4A9'; putHull(k, H, c, '#58626A'); rails(k, H, .02, .2); rails(k, H, .76, .97);
  k.box(0, d, 12, 16.6, 5.4, 40, c, .88, .96, -.8).box(0, d + 5.4, 19, 14.6, 6.4, 19, c, .74, .74, -1.4); windows(k, d + 9.6, 18.2, 11.9, 15.6, 1.4);
  for (const s of [1, -1]) { const g = new THREE.CylinderGeometry(2.5, 2.5, .3, 8); g.rotateX(PI / 2 - .26); g.rotateY(s * PI / 4); g.translate(s * 5.2, d + 8, 26.2); k.add(g, '#C9D2D8'); const e = new THREE.CylinderGeometry(2.3, 2.3, .3, 8); e.rotateX(PI / 2 - .26); e.rotateY(s * PI * .75); e.translate(s * 5.4, d + 8, 11); k.add(e, '#C9D2D8'); }
  k.box(0, d + 11.8, 17, 8, 1.6, 9, c, .9, .9); mast(k, d + 13, 14, 16); k.cyl(0, d + 13, 9, .5, 14, c, .3, 6, .34);
  funnel(k, d + 5.4, 2, 9, 7.4, 9, c); funnel(k, d + 5.4, -17, 9, 7, 9, c); k.box(0, d, -21, 16, 5.4, 26, c, .9, .96).ball(0, d + 9, -26.4, 1.9, WH).ball(0, d + 14.8, 20.4, 1.6, WH);
  pad(k, d, -53, 7); heli(k, 0, d + .2, -52.4, 1.15); vls(k, 0, d + .15, 37.6, 6, 4, 1.7); vls(k, 0, d + 5.4, -29.5, 8, 4, 1.5); for (const s of [1, -1]) { boatRack(k, s * 7, d + .1, -5); for (let i = 0; i < 4; i++) k.cyl(s * 1.2, d + 5.8 + (i > 1 ? 1.4 : 0), -10 + (i % 2) * 1.6 + 1, .62, 5, GL, .62, 8, 0, -s * 1.1); }
  crew(k, H, [[.05, .5], [.08, -.6], [.11, .7], [.79, .4], [.82, -.4]]);
  return make(k, H, [mountGun('mk45', 0, H.deck(.84), 46, 0, 1.15), mountGun('ciws', 0, d + 11.8, 23.4, 0, 1), mountGun('ciws', 0, d + 5.4, -36.4, PI, 1), mountGun('ram', 0, d + 5.4, -23.4, PI, 1)], [0, d + 28, 12], [number(H, '51', .86)]);
}
function zumwalt() {
  const c = '#7F8685', H = hullOf({ L: 150, B: 21, D: 8.2, stern: .8, mid: .42, pw: 1.7, rake: -13, flare: 0, tum: .74, sheer: 0 }), k = new Kit(), d = H.D; putHull(k, H, c, '#6B7271', '#4A2E2A');
  k.box(0, d, -8, 14.4, 11, 46, c, .7, .78, -1).box(0, d + 11, -8, 10, 8, 32, c, .72, .74, -1.6); k.box(0, d + 14.2, -8.6, 8.95, 1.5, 28.4, WIN, .96, .97); k.box(0, d + 19, -10, 5.4, 1.8, 14, '#6F7675', .7, .7); for (const s of [1, -1]) { k.box(s * 6.05, d + 3.4, -2, .4, 5, 8, '#949B9A', 1, .9); k.box(s * 6.05, d + 3.4, -20, .4, 5, 8, '#949B9A', 1, .9); }
  k.box(0, d + 11.6, 9.2, 4.4, 4, .4, '#949B9A'); pad(k, d, -56, 6); heli(k, 0, d + .2, -55.4, 1); vls(k, 5, d + .1, 18.4, 2, 5, 1.7); vls(k, -5, d + .1, 18.4, 2, 5, 1.7); k.cyl(0, d + 20.4, -9, .3, 6, c, .15, 6); crew(k, H, [[.06, .4], [.09, -.5]]);
  return make(k, H, [mountGun('ags', 0, d - .1, 40, 0, 1), mountGun('ags', 0, d - .1, 26.6, 0, 1), mountGun('ciws', -3, d + 11, -29, PI, .85), mountGun('ciws', 3, d + 11, -29, PI, .85)], [0, d + 25.5, -9.4], [number(H, '1000', .74, .55)]);
}
function iowa() {
  const c = '#8D969B', H = hullOf({ L: 196, B: 28, D: 9.6, stern: .66, mid: .5, pw: 1.65, sheer: .55, flare: .6 }), k = new Kit(), d = H.D; putHull(k, H, c, '#8A7A60'); rails(k, H, .02, .16); rails(k, H, .84, .97);
  k.box(0, d, -4, 21, 5, 66, c, .94, .98).box(0, d + 5, 0, 15, 4.6, 48, c, .92, .96); k.box(0, d + 9.6, 15, 10, 7, 12, c, .84, .84).box(0, d + 16.6, 14.6, 7.6, 7, 8, c, .8, .8); windows(k, d + 14, 15, 9.1, 10.9, 1.4); windows(k, d + 21, 14.6, 6.8, 7.2, 1.2); k.cyl(0, d + 23.6, 14, 2.6, 9, c, 2.1, 10).box(0, d + 32.6, 14, 9, 1.8, 2.4, G2); mast(k, d + 34, 12, 11);
  for (const z of [3, -14]) { k.cyl(0, d + 9.6, z, 4.4, 12, c, 3.7, 16, -.1).cyl(0, d + 21.4, z - 1.2, 3.8, .8, DK, 3.8, 16, -.1); } k.box(0, d + 9.6, -24, 6, 9, 6, c, .7, .7).cyl(0, d + 18.6, -24, 1.8, 6, c, 1.4, 10).ball(0, d + 25.6, -24, 1.9, WH); k.cyl(0, d + 9.6, -5.5, 1.3, 12, c, .9, 8); mast(k, d + 21.4, -5.5, 12);
  for (const s of [1, -1]) { for (let i = 0; i < 4; i++) { const z = 17 - i * 11.4; k.box(s * 10.4, d + 5, z, 4.4, 2.6, 5, c, .8, .8); for (const e of [.7, -.7]) k.cyl(s * 11.8, d + 6.4, z + e, .26, 6, DK, .2, 6, 0, -s * 1.45); } boatRack(k, s * 9, d + 5, -35); for (let i = 0; i < 3; i++) k.box(s * 5.5, d + 9.6, -30 + i * 3, 3, 2, 2.2, GL); }
  crew(k, H, [[.05, .5], [.07, -.5], [.09, .7], [.88, .4], [.86, -.5]]); pad(k, d, -84, 6.5);
  return make(k, H, [mountGun('iowa', 0, H.deck(.79) + 1.2, 56, 0), mountGun('iowa', 0, d + 7, 37.4, 0), mountGun('iowa', 0, d + 1.2, -57, PI), mountGun('ciws', -7.6, d + 9.6, 7, PI / 2, 1), mountGun('ciws', 7.6, d + 9.6, 7, -PI / 2, 1), mountGun('ciws', -7.6, d + 9.6, -18, PI / 2, 1), mountGun('ciws', 7.6, d + 9.6, -18, -PI / 2, 1)], [0, d + 44, 11], [number(H, '61', .88)]);
}
function ford() {
  const c = '#8F999F', H = hullOf({ L: 232, B: 30, D: 14, stern: .9, mid: .6, pw: 2.4, sheer: 0, flare: .5, rake: 15 }), k = new Kit(), d = H.D; putHull(k, H, c, '#4B545B');
  const out = [[-13, 118], [10, 118], [17, 104], [21, 60], [21, -64], [15, -112], [-15, -112], [-19, -70], [-34, -46], [-34, 34], [-19, 74], [-16, 100]]; k.tri(out, d + .4, 2.2, '#5B666D'); k.tri(out.map(p => [p[0] * .82, p[1] * .96]), d - 4, 4.4, c);
  const X = 25, y = d + 2.6; k.box(-X + 4 + 38, y, -30, 7, 7, 21, c, .92, .94).box(-X + 4 + 38, y + 7, -29, 6, 5, 13, c, .9, .9); k.box(17, y + 8.4, -29, 5.95, 1.5, 12.4, WIN); phased(k, y + 12, -29, 6, 9, c); k.a.splice(-5).forEach(g => { g.translate(17, 0, 0); k.a.push(g); }); k.cyl(17, y + 21, -29, .5, 11, G2, .2, 6).box(17, y + 25, -29, 5, .3, .4, G2);
  /* deck lines: the angled landing strip, catapults, elevators */
  const line = (x0, z0, x1, z1, w, col, h = .08) => { const l = Math.hypot(x1 - x0, z1 - z0), g = new THREE.BoxGeometry(w, h, l); g.rotateY(Math.atan2(x1 - x0, z1 - z0)); g.translate((x0 + x1) / 2, y + h / 2 + .04, (z0 + z1) / 2); k.add(g, col); };
  line(4, -108, -28, 38, .7, WH); line(-14, -108, -33, 0, .7, WH); for (let i = 0; i < 9; i++) line(-4.6 - i * 2.7, -104 + i * 16, -5.8 - i * 2.7, -95.5 + i * 16, .9, '#E8C547'); for (let i = 0; i < 4; i++) line(-14 - i * 1.5, -84 + i * 7, 3 - i * 1.5, -80 + i * 7, .25, DK, .2);
  line(-5, 40, -7, 114, .6, '#C9D1D5'); line(9, 40, 5, 114, .6, '#C9D1D5'); for (const [x, z] of [[17, 14], [17, -8], [17, -56]]) { line(x - 4, z - 7, x + 3.4, z - 7, .35, '#E8C547'); line(x - 4, z + 7, x + 3.4, z + 7, .35, '#E8C547'); }
  for (const [x, z, r] of [[14, 40, -1.9], [14.5, 52, -1.9], [15, 64, -1.9], [13, 76, -1.9], [15, 10, -1.7], [15, -62, -1.4], [14, -74, -1.4], [12, -86, -1.4], [-24, 22, 1.7], [-26, 8, 1.7], [2, 30, -.05]]) jetInto(k, x, y + .3, z, .95, r); heli(k, 13, y, -10, 1);
  for (let i = 0; i < 14; i++) { const x = [-8, -3, 11, 7, -20][i % 5] + (i * 7 % 5), z = -60 + i * 11, col = ['#D9B13B', '#3B8F4E', '#B23A30', '#EDEDED'][i % 4]; k.box(x, y, z, .55, .9, .4, '#26384D').box(x, y + .9, z, .66, .85, .45, col).ball(x, y + 2.05, z, .32, col); }
  /* drawn with the island on +x; starboard is -x, so flip it over */
  for (const g of k.a) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); } for (const a of [p, n]) for (let i = 0; i < a.count; i += 3) { const t = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)]; a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, ...t); } }
  const o = make(k, H, [mountGun('ciws', -17.5, y - 1.4, 88, -.4, 1.25), mountGun('ciws', 17.5, y - 1.4, 86, .4, 1.25), mountGun('ciws', 16, y - 1.6, -106, PI - .4, 1.25), mountGun('ram', -17, y - 1.6, -104, PI + .4, 1.25)], [-17, y + 33, -30], []); o.deckY = y; return o;
}

/* ---------- enemy vessels ---------- */
const E = '#717A6C', E2 = '#5A6356', ED = '#454C43', ER = '#8E3B2C';
const foeB = {
  boat: { L: 30, B: 7.4, D: 2.8, f(k, H) { const d = H.D; k.box(0, d, -1, 4.8, 2.6, 8, E, .8, .75, -.6); k.box(0, d + 1.1, -.9, 4.5, .9, 7.3, WIN, .94, .94); k.box(0, d + 2.6, -2, 3, .5, 3, E2).cyl(0, d + 3, -2.6, .16, 4, ED, .1, 5); for (const s of [1, -1]) k.cyl(s * 2.3, d + .8, -8, .6, 5, ED, .6, 8, PI / 2 - .25); }, g: [['mg', 0, 7.6, 1.35, 0, 1.5]], fl: [0, 6.4, -2.6] },
  corv: { L: 62, B: 11, D: 4.8, f(k, H) { const d = H.D; rails(k, H, .74, .96, '#9AA392'); k.box(0, d, 3, 9, 4, 20, E, .84, .92, -.4).box(0, d + 4, 7, 7, 3.4, 9, E, .82, .8, -.6); k.box(0, d + 5.4, 6.8, 6.6, 1.1, 8.4, WIN, .95, .95); mast(k, d + 7.4, 4, 9, E2); funnel(k, d + 4, -4, 4.8, 3.4, 5, E2); for (const s of [1, -1]) for (let i = 0; i < 2; i++) k.box(s * 2.7, d + .8 + i * 1.9, -14, 1.7, 1.7, 8, i ? ED : E2, 1, 1, 0); k.box(0, d, -24, 7, 2, 5, E2); }, g: [['foe', 0, 20.5, .74 + .1, 0, .9]], fl: [0, 21, 3.4] },
  frig: { L: 112, B: 16, D: 7, f(k, H) { const d = H.D; rails(k, H, .77, .97, '#9AA392'); k.box(0, d, 6, 14, 5, 40, E, .88, .95, -.6).box(0, d + 5, 16, 11, 5, 15, E, .8, .8, -1); windows(k, d + 8, 15.6, 9.6, 12.8); k.box(0, d + 10, 12, 6, 8, 6, E2, .55, .55).ball(0, d + 19.6, 12, 2.1, '#CFCBB6'); mast(k, d + 17, 10, 10, E2); funnel(k, d + 5, -6, 7, 6, 8, E2); k.box(0, d, -24, 12, 5, 14, E, .9, .96); for (const s of [1, -1]) for (let i = 0; i < 3; i++) k.cyl(s * (2 + i * .2), d + 6 + i * .1, -14 + i * 2.1, .8, 7, ED, .8, 8, 0, -s * 1.2); pad(k, d, -42, 6); vls(k, 0, d, 31, 4, 3, 1.6); k.box(0, d - 2.2, -30, 16.1, .8, 40, ER); }, g: [['foe', 0, 40.6, .86, 0, 1.2], ['foe', 0, -23, 0, PI, 1, 12]], fl: [0, 34, 8.6] },
  boss: { L: 206, B: 30, D: 10.4, f(k, H) { const d = H.D; rails(k, H, .86, .98, '#9AA392'); k.box(0, d, -4, 23, 6, 72, E, .92, .97).box(0, d + 6, 2, 17, 6, 46, E, .88, .94).box(0, d + 12, 18, 13, 9, 15, E, .78, .78, -1); windows(k, d + 17.6, 17.6, 11, 12.6, 1.7); k.box(0, d + 21, 16, 7, 14, 7, E2, .5, .5).ball(0, d + 37, 16, 3, '#CFCBB6'); mast(k, d + 33, 13, 13, E2); phased(k, d + 12, -21, 12, 16, E2); for (const z of [2, -8]) funnel(k, d + 12, z, 9, 8, 8, ED); vls(k, 0, d + 12, 7.4 - 14.6, 5, 2, 1.6); for (const s of [1, -1]) { for (let i = 0; i < 5; i++) k.cyl(s * 9.6, d + 6, 22 - i * 9, 1.2, 9, ED, 1.2, 8, 1.1); k.box(s * 15.02, d - 3.4, -10, .3, 1.2, 120, ER); } pad(k, d, -88, 8); }, g: [['foe3', 0, 62, .84, 0, 1.1, 1.4], ['foe3', 0, 42, 0, 0, 1.1, 17.4 - 8], ['foe3', 0, -56, 0, PI, 1.1, 11.6], ['foe', 9.6, -34, 0, PI, 1.1, 16.4], ['foe', -9.6, -34, 0, PI, 1.1, 16.4]], fl: [0, 60, 11] },
  cargo: { L: 120, B: 20, D: 9, f(k, H) { const d = H.D, cl = ['#9E4A35', '#3F6C8C', '#5E7A4C', '#C2A24B', '#7B7F84']; k.box(0, d, -46, 17, 16, 13, '#D7D5CB', .96, .96); k.box(0, d + 11.6, -45.6, 16.8, 1.6, 12.8, WIN); k.cyl(0, d + 16, -49, 2, 5, ER, 1.8, 10); for (let z = 0; z < 6; z++) for (let x = 0; x < 4; x++) { const n = 1 + (z * 3 + x * 5) % 3; for (let q = 0; q < n; q++) k.box((x - 1.5) * 4.3, d + q * 4.1, -30 + z * 13, 4, 4, 12, cl[(z * 2 + x + q * 3) % 5]); } }, g: [], fl: [0, 36, -46], hull: '#4A5963' } };
const cache = {};
/* a ready vessel: { g, turrets, H, flag } */
export function vessel(id) {
  const my = FLEET.find(f => f.id === id), root = new THREE.Group();
  let c = cache[id];
  if (my) { const o = c || (cache[id] = my.build()); o.geom ||= o.k.geo(); o.mat ||= shaded(o.geom, o.turrets); const m = new THREE.Mesh(o.geom, o.mat); m.castShadow = m.receiveShadow = true; root.add(m); const ts = o.turrets.map(t => mountGun(t.t, t.g.position.x, t.g.position.y, t.g.position.z, t.base, t.g.scale.x)); ts.forEach(t => root.add(t.g)); const fl = flag(my.nat, .8); fl.position.set(...o.flagAt); root.add(fl); o.extra.forEach(e => root.add(e.clone())); root.scale.setScalar(my.hero); return { g: root, turrets: ts, H: o.H, flag: fl, L: o.H.L * my.hero, B: o.H.B * my.hero, s: my.hero, deckY: o.deckY, topY: o.flagAt[1] * my.hero }; }
  const F = foeB[id]; if (!c) { const H = hullOf({ L: F.L, B: F.B, D: F.D }), k = new Kit(); putHull(k, H, F.hull || E, ED, '#5A2A22'); F.f(k, H); c = cache[id] = { geom: k.geo(), H }; }
  const ts = F.g.map(([t, x, z, at, b, s, y]) => mountGun(t, x, y ?? c.H.deck(at), z, b, s)); c.mat ||= shaded(c.geom, ts); const m = new THREE.Mesh(c.geom, c.mat); m.castShadow = true; root.add(m); ts.forEach(t => root.add(t.g)); const fl = flag('foe', id === 'boss' ? 1.6 : id === 'boat' ? .5 : .8); fl.position.set(...F.fl); root.add(fl);
  return { g: root, turrets: ts, H: c.H, flag: fl, L: F.L, B: F.B, s: 1, topY: F.fl[1] };
}

/* ---------- targets on land, mines, crates ---------- */
const SND = '#C2AE8A', CON = '#A8A79C', CD = '#7C7B71', OL = '#6A6E50';
const siteB = {
  battery(k) { k.cyl(0, -3, 0, 9, 4.2, CON, 8.4, 18); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + .26; if (abs(sin(a / 2)) < .2) continue; k.box(sin(a) * 9.4, -1, cos(a) * 9.4, 4.6, 3.4, 2, SND, .8, .7, 0, a); } return { gun: ['coast', 0, 1.2, 0, 0, 1], r: 13, h: 7 }; },
  launcher(k) { k.box(0, 1.3, 0, 3.4, 1.2, 13, OL).box(0, 1.2, 7.4, 3.4, 3.4, 3, OL, .9, .8, .1).box(0, 3, 7.8, 3, 1.1, 2.6, WIN); for (const s of [1, -1]) for (const z of [-5, -2.4, 2.4, 6.6]) k.cyl(s * 1.9 + (s > 0 ? 0 : 0), 1, z, 1, .8, DK, 1, 10, 0, PI / 2 * -s); for (const x of [-1, 1]) for (const y of [0, 1]) { const g = new THREE.BoxGeometry(1.7, 1.7, 9.4); g.rotateX(-.62); g.translate(x * .95, 5.4 + y * 1.8, -1.4); k.add(g, y ? '#7A7E5C' : '#62664A'); } return { r: 11, h: 9 }; },
  radar(k) { k.box(0, -1, 0, 12, 6, 10, CON, .95, .95).box(0, 1.4, 5, 3, 3, .3, DK).cyl(0, 5, 0, 1.6, 11, CD, 1, 10).box(8, -1, -3, 5, 4, 5, OL); return { dish: [0, 16, 0], r: 13, h: 22 }; },
  dome(k) { k.cyl(0, -1, 0, 8, 6, CON, 7.4, 18).ball(0, 9, 0, 7.6, '#E3E6E2').box(9, -1, 0, 6, 5, 8, CON); return { r: 14, h: 17 }; },
  hq(k) { k.box(0, -2, 0, 34, 12, 20, SND, .97, .97).box(0, 10, 0, 22, 6, 14, SND, .97, .97).box(0, 16, 0, 9, 4, 8, CON); for (let i = 0; i < 6; i++) for (const s of [1, -1]) k.box(-13 + i * 5.2, 3, s * 10.1, 2.4, 2.8, .3, WIN); k.box(0, -1, 10.4, 5, 5, .8, DK).cyl(3, 20, 0, .3, 13, CD, .1, 6).cyl(-9, 10, 6, 1.5, 3, WH, 1.5, 10); const g = new THREE.SphereGeometry(3, 12, 6, 0, 2 * PI, 0, 1.1); g.rotateX(1.1); g.translate(-3, 21, 0); k.add(g, WH); return { r: 24, h: 24 }; },
  fuel(k) { for (const [x, z, r, c] of [[-9, -5, 7, WH], [8, -7, 6.4, '#D9DDD9'], [1, 9, 7.4, '#CBD1CF']]) { k.cyl(x, -1, z, r, 11, c, r, 22).cyl(x, 10, z, r, 1.6, '#B9C0BE', r * .3, 22).cyl(x, 8.8, z, r + .15, .7, ER, r + .15, 22); } k.box(0, .6, 0, 20, .7, .7, CD).box(-1, .6, 2, .7, .7, 14, CD); return { r: 19, h: 12, boom: 2.2 }; },
  ammo(k) { for (const [x, z] of [[-9, 0], [0, 3], [9, 0]]) { const g = new THREE.CylinderGeometry(4.4, 4.4, 15, 14, 1, false, 0, PI); g.rotateZ(PI / 2); g.rotateY(PI / 2); g.translate(x, -.2, z); k.add(g, '#8C8E6E'); k.box(x, 0, z + 7.6, 3, 3, .3, DK); } for (let i = 0; i < 6; i++) k.box(-8 + i * 3.2, 0, 13, 2.2, 1.6, 1.6, i % 2 ? OL : '#8A7650'); return { r: 17, h: 7, boom: 1.9 }; },
  crane(k) { const c = '#D08A2C'; for (const x of [-8, 8]) for (const z of [-7, 7]) k.box(x, -2, z, 1.5, 30, 1.5, c); for (const z of [-7, 7]) k.box(0, 14, z, 17, 1.4, 1.4, c); k.box(0, 28, 6, 3, 2.4, 62, c).box(0, 30, -4, 5, 5, 8, CD).box(0, 24, 24, 2.4, 3, 2.4, WH).cyl(0, 30, 0, .8, 13, c, .4, 5); return { r: 16, h: 32 }; },
  bunker(k) { k.box(0, -2, 0, 12, 6, 10, CON, .84, .82).box(0, 1.6, 4.7, 8, 1, .8, DK).box(0, 4, 0, 11, .8, 9, CD); for (let i = 0; i < 5; i++) k.box(-5.6 + i * 2.8, -.4, 7.4, 2.6, 1.7, 1.5, SND, .85, .7); return { gun: ['mg', 0, 4.8, 1, 0, 1.4], r: 9, h: 6 }; },
  tower(k) { for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) k.box(x, -2, z, .5, 15, .5, '#7A6448'); k.box(0, 12.6, 0, 7, .5, 7, '#7A6448').box(0, 13, 0, 6.4, 1.6, 6.4, '#8B7555').box(0, 17, 0, 7.4, .5, 7.4, OL, .7, .7); return { gun: ['mg', 0, 13, 0, 0, 1.2], r: 7, h: 18 }; },
  fort(k) { k.cyl(0, -4, 0, 24, 14, CON, 21, 10).cyl(0, 10, 0, 15, 8, SND, 13.4, 10); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; k.box(sin(a) * 20.4, 10, cos(a) * 20.4, 6, 2.4, 2, CON, 1, 1, 0, a); k.box(sin(a) * 14.7, 13, cos(a) * 14.7, 3, 1, 1, DK, 1, 1, 0, a); } k.cyl(0, 18, 0, .5, 12, CD, .2, 6); return { gun: ['foe3', 0, 18.6, 0, 0, 1.1], r: 30, h: 26 }; },
  camp(k) { for (const [x, z] of [[-10, -4], [9, -6]]) { k.box(x, -1, z, 9, 4.4, 7, '#8C8A66', .1, 1).box(x, -1, z + 3.6, 2, 2.6, .3, DK); } k.box(0, -1, 7, 8, 4.6, 7, CON).box(0, 0, 10.6, 2.2, 3, .3, DK).cyl(7, 0, 6, .2, 9, CD, .15, 5); for (let i = 0; i < 6; i++) k.box(-12 + i * 1.8, 0, 9, 1.6, 1.2, 1.2, SND, .8, .7); return { r: 18, h: 8 }; },
  mine(k) { k.ball(0, 0, 0, 2.1, '#2E3338'); for (let i = 0; i < 14; i++) { const y = 1 - 2 * (i + .5) / 14, r = sqrt(1 - y * y), a = i * 2.4; const g = new THREE.CylinderGeometry(.16, .24, .9, 5); g.translate(0, 2.4, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(cos(a) * r, y, sin(a) * r))); k.add(g, ER); } return { r: 5, h: 3 }; },
  pier(k) { k.box(0, -14, 0, 16, 17.2, 130, CON); for (let i = 0; i < 9; i++) for (const s of [1, -1]) k.cyl(s * 7.2, 3.2, -60 + i * 15, .5, 1.1, DK, .6, 8); for (let i = 0; i < 5; i++) k.box(0, 3.2, -50 + i * 24, 3, 3, 8, ['#9E4A35', '#3F6C8C', '#C2A24B'][i % 3]); return { r: 60, h: 4 }; },
  light(k) { k.cyl(0, -3, 0, 4.4, 26, WH, 2.8, 14); for (const y of [4, 12]) k.cyl(0, y, 0, 4.1 - y * .06, 4, ER, 3.8 - y * .06, 14); k.cyl(0, 23, 0, 3.6, .7, DK, 3.6, 14).cyl(0, 23.6, 0, 1.9, 3.4, '#FFE7A8', 1.9, 10).cyl(0, 27, 0, 2.6, 2, ER, .2, 12); return { r: 8, h: 28 }; },
  crate(k) { k.box(0, -.6, 0, 5, 3, 5, '#C9762B').box(0, 1, 0, 5.2, .7, 5.2, '#F0F9FF'); for (const s of [1, -1]) k.box(s * 2.7, -.9, 0, .8, 1.4, 6, '#2C6FA3'); k.box(0, 2.4, 0, .9, .25, 3, WH).box(0, 2.4, 0, 3, .25, .9, WH); return { r: 6, h: 4 }; } };
const sc = {};
const dishG = (() => { const k = new Kit(), g = new THREE.SphereGeometry(5.4, 16, 6, 0, 2 * PI, 0, 1.05); g.rotateX(PI / 2); g.scale(1.25, .7, .8); g.translate(0, 0, -2); k.add(g, '#D8DDDC'); const i = g.clone(); { const x = i.index; if (x) for (let q = 0; q < x.count; q += 3) { const t = x.getX(q); x.setX(q, x.getX(q + 1)); x.setX(q + 1, t); } } k.box(0, -1, -.4, 1.4, 2, 1.4, CD).cyl(0, 0, 0, .18, 5, DK, .1, 5, PI / 2); return k.geo(); })();
export const dishM = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
export function site(type) { let c = sc[type]; if (!c) { const k = new Kit(), o = siteB[type](k); c = sc[type] = { o, geom: k.geo() }; } const g = new THREE.Group(), m = new THREE.Mesh(c.geom, plain); m.castShadow = m.receiveShadow = true; g.add(m); const r = { g, r: c.o.r, h: c.o.h, boom: c.o.boom || 1, turrets: [] }; if (c.o.gun) { const t = mountGun(...c.o.gun); g.add(t.g); r.turrets.push(t); } if (c.o.dish) { r.dish = new THREE.Mesh(dishG, dishM); r.dish.position.set(...c.o.dish); g.add(r.dish); } return r; }
/* black skeleton left where a building stood */
export const ruinG = (() => { const k = new Kit(); let q = 3; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 16; i++) { const a = r() * 6.3, d = r() * .85, s = .1 + r() * .2; k.box(cos(a) * d, -.08, sin(a) * d, s, .08 + r() * .34 * (1.1 - d), s * (1 + r()), ['#2B2927', '#3A3632', '#4A443D'][i % 3], .7, .8, 0, r() * 3); } return k.geo(); })();

/* ---------- landing boat and people ---------- */
export const rhibG = (() => { const k = new Kit(), c = '#2D3338'; for (const s of [1, -1]) { const g = new THREE.CapsuleGeometry(.75, 8.4, 4, 9); g.rotateX(PI / 2); g.translate(s * 1.9, .7, -.6); k.add(g, c); const b = new THREE.CapsuleGeometry(.72, 3.2, 4, 9); b.rotateX(PI / 2); b.rotateY(-s * .5); b.rotateX(-.16); b.translate(s * 1.05, 1, 5.2); k.add(b, c); } k.box(0, .1, -.4, 3, .5, 9.4, '#4B5359').box(0, .6, -1.4, 1.5, 1.7, 1.6, '#3D454B', .8, .7).box(0, 2, -.9, 1.4, .8, .2, WIN).box(0, .8, -5.4, 2.4, 1.5, 1, '#1B1F23').cyl(0, .6, -4.2, .12, 3.4, DK, .12, 5).box(0, 3.9, -4.2, 2.6, .16, .3, DK); return k.geo(); })();
const person = (u, v, h, sk) => { const b = new Kit(); b.box(0, 1.5, 0, .82, 1.15, .5, u, 1.12, 1).box(0, 1.62, .02, .92, .9, .68, v, 1, .95).box(0, 1.7, -.42, .6, .8, .32, v).ball(0, 3, .02, .32, sk).ball(0, 3.08, -.02, .4, h, true); for (const s of [1, -1]) { const g = new THREE.BoxGeometry(.26, .95, .28); g.translate(0, -.4, 0); g.rotateX(-1.05 - (s > 0 ? .1 : 0)); g.rotateY(-s * .35); g.translate(s * .56, 2.55, .05); b.add(g, u); } b.box(.12, 2.02, .75, .13, .22, 1.7, '#15181B').box(.12, 1.75, .5, .11, .35, .2, '#15181B').box(.12, 2.24, .5, .1, .14, .34, '#15181B'); const l = new Kit(); l.box(0, -1.5, 0, .36, 1.5, .4, u).box(0, -1.56, .1, .38, .3, .62, '#1C1F1E'); return { body: b.geo(), leg: l.geo() }; };
export const MEN = { ours: person('#5E6748', '#454D38', '#4C543E', '#D8A680'), foe: person('#8A7350', '#4B3F33', '#2B2B2B', '#C99570'), free: person('#D8743A', '#E08A4E', '#5B4030', '#D8A680') };
export function man(kind) { const m = MEN[kind], g = new THREE.Group(), b = new THREE.Mesh(m.body, plain), l = [1, -1].map(s => { const q = new THREE.Mesh(m.leg, plain); q.position.set(s * .23, 1.52, 0); g.add(q); return q; }); b.castShadow = true; g.add(b); return { g, b, l, ph: Math.random() * 6 }; }
export const walk = (m, v, dt) => { m.ph += v * dt * .62; const a = sin(m.ph) * min(1, v / 9) * .8; m.l[0].rotation.x = a; m.l[1].rotation.x = -a; m.b.position.y = abs(cos(m.ph)) * .12 * min(1, v / 9); };
/* missile, nose at +z */
export const misG = (() => { const k = new Kit(); k.cyl(0, 0, -3, .42, 5.4, '#E9EEF0', .42, 8, PI / 2).cyl(0, 0, 2.4, .42, 1.3, '#B5462F', .04, 8, PI / 2); for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(.08, 1.1, 1.2); g.translate(0, .85, -2.4); g.rotateZ(i * PI / 2); k.add(g, '#5B666D'); } return k.geo(); })();
