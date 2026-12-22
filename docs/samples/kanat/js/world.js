// Мир: ночной город, застройка квартала, дом-макет с разрезом грунта и узел связи в подвале.
// Единицы — метры. Дом стоит в центре города; квартал — 3 × 3 участка вокруг него.
import * as THREE from 'three';
import * as T from './tex.js';
import { clamp, range, smooth, ease, rng, track } from './timeline.js';

export const P = 116, RW = 20, FL = 3.6, NF = 22, TH = NF * FL, LIFT = 44;

const fogU = extra => Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), extra);
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true };
const FOG_ADD = `
#ifdef USE_FOG
  c *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
#endif
`;

// ——— шейдеры ———
const SKY_V = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_F = `
uniform vec3 uTop;
uniform vec3 uHor;
uniform vec3 uGlow;
uniform float uTime;
varying vec3 vDir;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHor, uTop, smoothstep(-0.04, 0.5, h));
  float az = atan(d.z, d.x);
  float side = pow(0.5 + 0.5 * cos(az + 1.0), 3.0);
  col += uGlow * exp(-abs(h - 0.01) * 16.0) * (0.12 + 0.8 * side);
  col += uGlow * 0.22 * exp(-abs(h) * 4.0) * side;
  col = mix(col, uHor * 0.4, smoothstep(0.0, -0.3, h));
  vec3 sp = d * 150.0;
  float r = h3(floor(sp));
  float star = step(0.985, r) * smoothstep(0.2, 0.0, length(fract(sp) - 0.5)) * smoothstep(0.08, 0.4, h);
  col += vec3(0.7, 0.78, 1.0) * star * (0.55 + 0.45 * sin(uTime * 1.3 + r * 60.0)) * 1.3;
  gl_FragColor = vec4(col, 1.0);
}`;

const GROUND_V = `
#include <fog_pars_vertex>
varying vec2 vP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const GROUND_F = `
#include <fog_pars_fragment>
uniform float uTime;
uniform float uDim;
uniform float uCity;
uniform float uOutline;
uniform float uPlot;
uniform float uHole;
varying vec2 vP;
const float P = 116.0;
const float RW = 20.0;
float line(float d, float w) { float f = fwidth(d) * 1.2; return 1.0 - smoothstep(w - f, w + f, d); }
void main() {
  vec2 p = vP;
  float edge = max(abs(p.x), abs(p.y));
  if (uHole > 0.5 && edge < 30.0) discard;
  float city = 1.0 - smoothstep(uCity - 30.0, uCity + 90.0, edge);
  vec2 dr = abs(fract(p / P) - 0.5) * P;
  float roadX = 1.0 - smoothstep(RW * 0.5 - 0.3, RW * 0.5 + 0.3, dr.x);
  float roadZ = 1.0 - smoothstep(RW * 0.5 - 0.3, RW * 0.5 + 0.3, dr.y);
  float road = max(roadX, roadZ) * city;
  vec3 col = mix(vec3(0.006, 0.0075, 0.011), vec3(0.011, 0.013, 0.019), city);
  col = mix(col, vec3(0.004, 0.005, 0.007), road);
  float curb = max(line(abs(dr.x - RW * 0.5), 0.18), line(abs(dr.y - RW * 0.5), 0.18)) * city;
  col += vec3(0.03, 0.032, 0.036) * curb;
  float dashX = line(dr.x, 0.12) * step(0.5, fract(p.y / 9.0)) * (1.0 - roadZ);
  float dashZ = line(dr.y, 0.12) * step(0.5, fract(p.x / 9.0)) * (1.0 - roadX);
  col += vec3(0.05, 0.045, 0.035) * max(dashX, dashZ) * city;
  float lx = abs(dr.x - (RW * 0.5 + 0.8)), lz = abs(fract(p.y / 26.0) - 0.5) * 26.0;
  float mx = abs(dr.y - (RW * 0.5 + 0.8)), mz = abs(fract(p.x / 26.0) - 0.5) * 26.0;
  float pool = exp(-(lx * lx + lz * lz) / 40.0) + exp(-(mx * mx + mz * mz) / 40.0);
  col += vec3(0.30, 0.15, 0.06) * pool * city * (1.0 - 0.85 * uDim);
  vec2 g = abs(fract(p / 12.0 + 0.5) - 0.5) * 12.0;
  float fw = max(fwidth(p.x), fwidth(p.y));
  float grid = max(line(g.x, 0.05), line(g.y, 0.05)) * (1.0 - smoothstep(0.4, 1.6, fw)) * (1.0 - road);
  float inD = 1.0 - step(166.0, edge);
  col += mix(vec3(0.012, 0.016, 0.024), vec3(0.1, 0.05, 0.022), inD * uOutline) * grid * (0.6 + 2.5 * inD * uOutline);
  float s = abs(p.x) > abs(p.y) ? p.y : p.x;
  col += vec3(1.6, 0.75, 0.32) * line(abs(edge - 166.0), 0.6) * step(0.45, fract(s / 8.0 - uTime * 0.35)) * uOutline;
  col += vec3(1.6, 0.75, 0.32) * line(abs(edge - 30.0), 0.35) * step(0.4, fract(s / 4.0 - uTime * 0.5)) * uPlot;
  col *= 1.0 - 0.55 * uDim;
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`;

const BLD_V = `
#include <fog_pars_vertex>
attribute vec4 aB;
uniform float uBuild;
varying vec3 vW;
varying vec3 vN;
varying vec3 vL;
varying vec3 vS;
varying float vSeed;
varying float vProg;
float eio(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(2.0 - 2.0 * t, 3.0) * 0.5; }
void main() {
  vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  float prog = aB.y > 0.5 ? clamp((uBuild - aB.z) / 0.4, 0.0, 1.0) : 1.0;
  float e = max(eio(prog), 0.3 / s.y);
  vec3 lp = position;
  lp.y *= e;
  vec4 wp = modelMatrix * instanceMatrix * vec4(lp, 1.0);
  vW = wp.xyz;
  vN = normal;
  vL = position;
  vS = vec3(s.x, s.y * e, s.z);
  vSeed = aB.x;
  vProg = prog;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const BLD_F = `
#include <fog_pars_fragment>
uniform float uTime;
uniform float uDim;
varying vec3 vW;
varying vec3 vN;
varying vec3 vL;
varying vec3 vS;
varying float vSeed;
varying float vProg;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 n = normalize(vN);
  float built = smoothstep(0.97, 1.0, vProg);
  vec3 col;
  float ed;
  if (n.y > 0.5) {
    col = vec3(0.016, 0.018, 0.024);
    ed = min((0.5 - abs(vL.x)) * vS.x, (0.5 - abs(vL.z)) * vS.z);
  } else {
    bool sx = abs(n.x) > 0.5;
    float u = sx ? vW.z : vW.x;
    float v = vW.y;
    ed = min((0.5 - abs(sx ? vL.z : vL.x)) * (sx ? vS.z : vS.x), (1.0 - vL.y) * vS.y);
    vec2 g = vec2(u / 3.2, v / 3.3);
    vec2 cell = floor(g);
    vec2 f = fract(g);
    // Целые входы хеша: нормаль и семя после интерполяции дрожат в последних битах — окно рябит пикселями.
    float r = h2(cell + vec2(floor(vSeed * 113.0 + 0.5), floor(n.x + 0.5) * 7.0 + floor(n.z + 0.5) * 13.0));
    float tw = step(0.985, h2(cell + 17.0)) * (0.5 + 0.5 * sin(uTime * 0.9 + r * 50.0));
    float lit = max(step(0.6, r), tw) * built;
    vec3 warm = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.78, 0.5), h2(cell + 3.7));
    warm = mix(warm, vec3(0.6, 0.75, 1.0), step(0.92, h2(cell + 9.1)));
    float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.3, f.y) * step(f.y, 0.85);
    vec3 wall = vec3(0.02, 0.022, 0.028);
    vec3 glass = vec3(0.012, 0.017, 0.028);
    vec3 nearC = mix(wall, mix(glass, warm * 1.5, lit), win);
    float px = max(fwidth(g.x), fwidth(g.y));
    vec3 farC = wall * 0.66 + glass * 0.2 + vec3(1.0, 0.62, 0.3) * 1.5 * 0.34 * 0.4 * built;
    col = mix(nearC, farC, smoothstep(0.25, 0.7, px));
    vec3 site = vec3(0.05, 0.048, 0.045) * (0.6 + 0.4 * step(0.5, fract(v / 3.3 + 0.08)));
    col = mix(site, col, built);
  }
  float edge = 1.0 - smoothstep(0.0, fwidth(ed) * 1.5 + 0.12, ed);
  col += vec3(0.05, 0.06, 0.08) * edge;
  float building = step(0.001, vProg) * (1.0 - step(0.999, vProg));
  float top = (1.0 - smoothstep(0.0, 1.6, (1.0 - vL.y) * vS.y)) * (n.y > 0.5 ? 0.22 : 1.0);
  col += vec3(1.4, 0.6, 0.24) * top * building;
  col *= 1.0 - 0.72 * uDim;
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`;

const GHOST_V = `
#include <fog_pars_vertex>
attribute vec4 aB;
uniform float uBuild;
varying vec3 vW;
varying vec3 vN;
varying vec3 vL;
varying vec3 vS;
varying float vProg;
void main() {
  vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vProg = clamp((uBuild - aB.z) / 0.4, 0.0, 1.0);
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vN = normal;
  vL = position;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const GHOST_F = `
#include <fog_pars_fragment>
uniform float uGhost;
uniform float uTime;
varying vec3 vW;
varying vec3 vN;
varying vec3 vL;
varying vec3 vS;
varying float vProg;
void main() {
  vec3 n = normalize(vN);
  float ed;
  if (abs(n.y) > 0.5) ed = min((0.5 - abs(vL.x)) * vS.x, (0.5 - abs(vL.z)) * vS.z);
  else if (abs(n.x) > 0.5) ed = min((0.5 - abs(vL.z)) * vS.z, min(vL.y, 1.0 - vL.y) * vS.y);
  else ed = min((0.5 - abs(vL.x)) * vS.x, min(vL.y, 1.0 - vL.y) * vS.y);
  float edge = 1.0 - smoothstep(0.0, fwidth(ed) * 1.5 + 0.1, ed);
  float fl = abs(fract(vW.y / 3.3 + 0.5) - 0.5) * 3.3;
  float floors = (1.0 - smoothstep(0.0, fwidth(vW.y) * 1.5 + 0.02, fl)) * (1.0 - step(0.5, abs(n.y)));
  float scan = smoothstep(0.6, 1.0, 1.0 - abs(fract(vW.y / 60.0 - uTime * 0.12) - 0.5) * 2.0);
  vec3 c = vec3(1.15, 0.55, 0.25) * (edge + floors * 0.2 + 0.014 + scan * 0.06) * (1.0 - vProg) * uGhost;
  ${FOG_ADD}
  gl_FragColor = vec4(c, 1.0);
}`;

const CAR_V = `
#include <fog_pars_vertex>
attribute vec4 aC;
attribute vec2 aV;
uniform float uTime;
uniform float uL;
varying float vT;
varying float vW;
varying float vSide;
void main() {
  float s = mod(aV.y + uTime * aV.x * aC.z, uL) - uL * 0.5;
  float along = s + position.x * 16.0 * aC.z;
  float across = aC.y + position.z * 0.9;
  vec3 p = aC.x < 0.5 ? vec3(along, 0.6, across) : vec3(across, 0.6, along);
  vT = position.x + 0.5;
  vW = position.z;
  vSide = aC.z;
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const CAR_F = `
#include <fog_pars_fragment>
uniform float uDim;
varying float vT;
varying float vW;
varying float vSide;
void main() {
  float a = pow(vT, 3.0) * (1.0 - smoothstep(0.2, 0.5, abs(vW)));
  vec3 c = (vSide > 0.0 ? vec3(1.0, 0.82, 0.55) * 2.2 : vec3(1.0, 0.09, 0.03) * 2.0) * a * (1.0 - 0.85 * uDim);
  ${FOG_ADD}
  gl_FragColor = vec4(c, 1.0);
}`;

const STRIP_V = `
#include <fog_pars_vertex>
attribute float aS;
attribute float aV;
attribute float aK;
varying float vS;
varying float vV;
varying float vK;
void main() {
  vS = aS;
  vV = aV;
  vK = aK;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const BACKBONE_F = `
#include <fog_pars_fragment>
uniform float uTime;
uniform float uOn;
uniform float uDim;
varying float vS;
varying float vV;
varying float vK;
void main() {
  float core = 1.0 - smoothstep(0.0, 1.0, abs(vV));
  float pulse = pow(fract(vS / 140.0 - uTime * 0.5 + vK * 0.37), 10.0);
  vec3 c = vec3(1.3, 0.6, 0.25) * core * (0.12 + 2.4 * pulse) * uOn * (1.0 - 0.7 * uDim);
  ${FOG_ADD}
  gl_FragColor = vec4(c, 1.0);
}`;

const FIBER_V = `
#include <fog_pars_vertex>
attribute float aS;
attribute float aV;
attribute float aL;
attribute float aD;
varying float vS;
varying float vV;
varying float vL;
varying float vD;
void main() {
  vS = aS;
  vV = aV;
  vL = aL;
  vD = aD;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FIBER_F = `
#include <fog_pars_fragment>
uniform float uTime;
uniform float uFiber;
uniform float uDim;
varying float vS;
varying float vV;
varying float vL;
varying float vD;
void main() {
  float rv = clamp(uFiber * 1.7 - vD, 0.0, 1.0) * vL;
  if (vS > rv) discard;
  float core = 1.0 - smoothstep(0.1, 1.0, abs(vV));
  float head = exp(-abs(vS - rv) * 0.25) * step(rv, vL - 0.5);
  float pulse = pow(fract(vS / 28.0 - uTime * 1.1), 8.0);
  vec3 c = vec3(1.4, 0.62, 0.26) * core * (0.35 + 1.6 * pulse + 4.0 * head) * (1.0 - 0.6 * uDim);
  ${FOG_ADD}
  gl_FragColor = vec4(c, 1.0);
}`;

const FLOW_V = `
#include <fog_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FLOW_F = `
#include <fog_pars_fragment>
uniform float uTime;
uniform float uOn;
uniform vec3 uColor;
uniform float uLen;
uniform float uSpeed;
uniform float uReveal;
varying vec2 vUv;
void main() {
#ifdef ALONG_X
  float t = vUv.x;
#else
  float t = vUv.y;
#endif
  if (t > uReveal) discard;
  float s = t * uLen;
  float pulse = pow(fract(s / 6.0 - uTime * uSpeed), 6.0);
  float head = exp(-abs(t - uReveal) * uLen * 0.6) * step(uReveal, 0.999);
  vec3 c = uColor * (0.35 + 2.2 * pulse + 3.0 * head) * uOn;
  ${FOG_ADD}
  gl_FragColor = vec4(c, 1.0);
}`;

const GLASS_V = `
#include <fog_pars_vertex>
attribute float aFade;
attribute float aSeed;
varying vec2 vUv;
varying float vFade;
varying float vSeed;
varying float vFace;
varying vec3 vNw;
varying vec3 vWp;
void main() {
  vUv = uv;
  vFade = aFade;
  vSeed = aSeed;
  mat4 im = modelMatrix * instanceMatrix;
  vec4 wp = im * vec4(position, 1.0);
  vWp = wp.xyz;
  vNw = normalize(mat3(im) * normal);
  vec3 fo = normalize(mat3(im) * vec3(0.0, 0.0, 1.0));
  vec3 pc = (im * vec4(0.0, -1.8, 0.0, 1.0)).xyz;
  vFace = dot(fo, normalize(cameraPosition - pc));
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const GLASS_F = `
#include <fog_pars_fragment>
uniform float uLit;
varying vec2 vUv;
varying float vFade;
varying float vSeed;
varying float vFace;
varying vec3 vNw;
varying vec3 vWp;
void main() {
  if (vFade > 0.995 || vFace < -0.02) discard;
  vec3 V = normalize(cameraPosition - vWp);
  float fr = pow(1.0 - clamp(abs(dot(normalize(vNw), V)), 0.0, 1.0), 4.0);
  vec2 e = min(vUv, 1.0 - vUv);
  float frame = max(step(e.x, 0.018), step(e.y, 0.02));
  float mull = step(abs(vUv.x - 0.5), 0.008);
  float spand = step(vUv.y, 0.12);
  float lit = step(0.5, fract(vSeed * 7.31)) * uLit;
  vec3 warm = mix(vec3(1.0, 0.6, 0.3), vec3(1.0, 0.8, 0.55), fract(vSeed * 3.7));
  vec3 inside = warm * (0.3 + 0.9 * smoothstep(0.35, 0.98, vUv.y)) * lit;
  vec3 col = vec3(0.018, 0.026, 0.045) + vec3(0.1, 0.12, 0.17) * fr + vec3(0.12, 0.06, 0.03) * fr * vUv.y + inside;
  float a = mix(0.6, 0.92, lit);
  float fm = max(frame, mull);
  col = mix(col, vec3(0.05, 0.042, 0.036) + vec3(0.25, 0.16, 0.1) * fr, fm);
  col = mix(col, vec3(0.03, 0.03, 0.032) + vec3(0.06) * fr, spand * (1.0 - frame));
  a = mix(a, 1.0, max(fm, spand));
  gl_FragColor = vec4(col, a * (1.0 - vFade) * smoothstep(-0.02, 0.15, vFace));
  #include <fog_fragment>
}`;

const PTS_V = `
#include <fog_pars_vertex>
attribute vec3 aCol;
attribute float aPh;
attribute float aGate;
uniform float uSize;
uniform float uViewH;
uniform float uTime;
uniform float uBlink;
uniform float uGate;
varying vec3 vC;
varying float vA;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = clamp(uSize * projectionMatrix[1][1] * uViewH * 0.5 / max(-mvPosition.z, 0.001), 1.5, 64.0);
  float b = uBlink > 0.5 ? 0.1 + 0.9 * step(0.55, fract(uTime * 0.6 + aPh)) : 0.82 + 0.18 * sin(uTime * 2.0 + aPh * 6.283);
  float g = clamp((uGate * 1.7 - aGate) * 8.0, 0.0, 1.0);
  vA = b * mix(1.0, g, step(0.0, aGate));
  vC = aCol;
  #include <fog_vertex>
}`;
const PTS_F = `
#include <fog_pars_fragment>
uniform float uOn;
uniform float uDim;
varying vec3 vC;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  vec3 c = vC * a * a * vA * uOn * (1.0 - 0.8 * uDim);
  ${FOG_ADD}
  gl_FragColor = vec4(c, 1.0);
}`;

export function createWorld(renderer, env, { mobile = false } = {}) {
  const N = mobile ? 7 : 9;
  const CITY = (N + 0.5) * P;
  const R = rng(20261221);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x090d15, 0.00052);
  scene.environment = env;
  scene.environmentIntensity = 0.12;
  const camera = new THREE.PerspectiveCamera(40, 1, 2, 9000);
  const U = { uTime: { value: 0 }, uDim: { value: 0 } };
  const viewH = { value: 900 }, fiberU = { value: 0 }, noDim = { value: 0 };
  const tex = (w, h, fn, o) => T.canvasTex(renderer, w, h, fn, o);
  const mtx = new THREE.Matrix4();
  const toggles = [];

  // Светящиеся точки: фонари, огни, светодиоды.
  function glow(pos, col, { size = 2, blink = 0, gate = null, dim = U.uDim, on = { value: 1 } } = {}) {
    const n = pos.length / 3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const c = col.length === 3 ? new Float32Array(n * 3).map((_, i) => col[i % 3]) : new Float32Array(col);
    g.setAttribute('aCol', new THREE.BufferAttribute(c, 3));
    g.setAttribute('aPh', new THREE.BufferAttribute(new Float32Array(n).map(() => R()), 1));
    g.setAttribute('aGate', new THREE.BufferAttribute(gate ? new Float32Array(gate) : new Float32Array(n).fill(-1), 1));
    const m = new THREE.ShaderMaterial({
      uniforms: fogU({ uSize: { value: size }, uViewH: viewH, uTime: U.uTime, uBlink: { value: blink }, uGate: fiberU, uOn: on, uDim: dim }),
      vertexShader: PTS_V, fragmentShader: PTS_F, ...ADD
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    return pts;
  }

  // ——— небо и горы ———
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color(0x03060c) }, uHor: { value: new THREE.Color(0x141c2b) }, uGlow: { value: new THREE.Color(0x9a582c) }, uTime: U.uTime },
    vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false
  }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);

  const ring = (() => {
    const seg = 360, R0 = 3300, pos = [], col = [], idx = [];
    const ph = [R() * 6, R() * 6, R() * 6, R() * 6];
    const cFog = new THREE.Color(0x090d15), cBase = new THREE.Color(0x0c111b), cTop = new THREE.Color(0x182031), cSnow = new THREE.Color(0x3c475c);
    const ridge = x => 1 - Math.abs(Math.sin(x));
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2;
      const front = Math.pow(0.5 + 0.5 * Math.cos(a + 1.0), 1.6);
      let h = 150 * ridge(a * 3 + ph[0]) ** 2 + 90 * ridge(a * 8 + ph[1]) ** 2 + 36 * ridge(a * 21 + ph[2]) + 12 * Math.sin(a * 53 + ph[3]);
      h = 40 + h * (0.35 + 1.25 * front) + 260 * front;
      const x = Math.cos(a) * R0, z = Math.sin(a) * R0;
      pos.push(x, -900, z, x, -30, z, x, h, z);
      const top = cTop.clone().lerp(cSnow, clamp((h - 330) / 170));
      col.push(cFog.r, cFog.g, cFog.b, cBase.r, cBase.g, cBase.b, top.r, top.g, top.b);
      if (i < seg) { const k = i * 3; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    m.renderOrder = -9; m.frustumCulled = false;
    scene.add(m);
    return m;
  })();

  // ——— земля ———
  const groundMat = new THREE.ShaderMaterial({
    uniforms: fogU({ uTime: U.uTime, uDim: U.uDim, uCity: { value: CITY }, uOutline: { value: 0 }, uPlot: { value: 0 }, uHole: { value: 0 } }),
    vertexShader: GROUND_V, fragmentShader: GROUND_F, fog: true
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), groundMat));

  // ——— город ———
  const blds = [];
  const lot = (x, z, w, d, h, dist = false, delay = 0) => blds.push({ x, z, w, d, h: Math.max(2, Math.round(h / 3.3)) * 3.3, dist, delay, seed: R() });
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    if (i === 0 && j === 0) continue;
    const cx = i * P, cz = j * P, dist = Math.abs(i) <= 1 && Math.abs(j) <= 1;
    const r = Math.hypot(i, j) / N, down = Math.exp(-r * r * 3.2);
    const dl = () => clamp(Math.hypot(i, j) * 0.18 + R() * 0.22, 0, 0.6);
    if (dist) {
      if (R() < 0.5) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { if (R() < 0.15) continue; lot(cx + sx * 22, cz + sz * 22, 20 + R() * 10, 20 + R() * 10, 36 + R() * 30, true, dl()); }
      } else {
        const al = R() < 0.5;
        for (const k of [-28, 0, 28]) { const h = 30 + R() * 30; if (al) lot(cx, cz + k, 74, 13, h, true, dl()); else lot(cx + k, cz, 13, 74, h, true, dl()); }
      }
      continue;
    }
    const H0 = 12 + 60 * down, L = Math.floor(R() * 4);
    if (L === 0) {
      const h = H0 * (0.45 + R() * 0.5);
      lot(cx, cz + 37, 86, 12, h); lot(cx, cz - 37, 86, 12, h * (0.8 + R() * 0.4));
      lot(cx - 37, cz, 12, 60, h); if (R() < 0.6) lot(cx + 37, cz, 12, 60, h);
    } else if (L === 1) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { if (R() < 0.12) continue; lot(cx + sx * 22 + (R() - 0.5) * 6, cz + sz * 22 + (R() - 0.5) * 6, 18 + R() * 16, 18 + R() * 16, H0 * (0.4 + R())); }
    } else if (L === 2) {
      lot(cx, cz, 78, 78, 7 + R() * 6);
      lot(cx + (R() - 0.5) * 20, cz + (R() - 0.5) * 20, 24 + R() * 8, 24 + R() * 8, (40 + 130 * down) * (0.7 + R() * 0.6));
    } else {
      const al = R() < 0.5;
      for (const k of [-28, 0, 28]) { const h = H0 * (0.45 + R() * 0.8); if (al) lot(cx, cz + k, 78, 13, h); else lot(cx + k, cz, 13, 78, h); }
    }
  }
  const dB = blds.filter(b => b.dist);

  const instanced = (list, mat) => {
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const data = new Float32Array(list.length * 4);
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((b, k) => { mtx.makeScale(b.w, b.h, b.d).setPosition(b.x, 0, b.z); mesh.setMatrixAt(k, mtx); data.set([b.seed, b.dist ? 1 : 0, b.delay, 0], k * 4); });
    geo.setAttribute('aB', new THREE.InstancedBufferAttribute(data, 4));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const bMat = new THREE.ShaderMaterial({ uniforms: fogU({ uTime: U.uTime, uDim: U.uDim, uBuild: { value: 0 } }), vertexShader: BLD_V, fragmentShader: BLD_F, fog: true });
  instanced(blds, bMat);
  const gMat = new THREE.ShaderMaterial({ uniforms: fogU({ uTime: U.uTime, uBuild: { value: 0 }, uGhost: { value: 0 } }), vertexShader: GHOST_V, fragmentShader: GHOST_F, side: THREE.DoubleSide, ...ADD });
  const gMesh = instanced(dB, gMat);
  toggles.push(gMesh);

  // Огни высоток, фонари, машины.
  const avPos = [];
  for (const b of blds) if (b.h > 60) avPos.push(b.x + b.w / 2 - 0.8, b.h + 1, b.z + b.d / 2 - 0.8, b.x - b.w / 2 + 0.8, b.h + 1, b.z - b.d / 2 + 0.8);
  const avia = glow(avPos, [3.0, 0.15, 0.08], { size: 2.6, blink: 1 });
  scene.add(avia);

  const lampPos = [];
  for (let k = -N - 1; k <= N; k++) {
    const road = (k + 0.5) * P;
    for (let s = 13 + 26 * Math.ceil((-CITY - 13) / 26); s <= CITY; s += 26) {
      if (Math.abs(s / P - Math.floor(s / P) - 0.5) * P < RW * 0.5 + 2) continue;
      for (const side of [-1, 1]) { const off = road + side * (RW * 0.5 + 0.8); lampPos.push(s, 7.5, off, off, 7.5, s); }
    }
  }
  const lamps = glow(lampPos, [2.4, 1.25, 0.5], { size: 2.4 });
  scene.add(lamps);

  const cars = (() => {
    const n = mobile ? 260 : 420;
    const geo = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    geo.index = base.index;
    geo.setAttribute('position', base.getAttribute('position'));
    const a = new Float32Array(n * 4), b = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const dir = R() < 0.5 ? 1 : -1;
      a.set([R() < 0.5 ? 0 : 1, (Math.floor(R() * (2 * N + 2)) - N - 0.5) * P + dir * (2.2 + Math.floor(R() * 2) * 3), dir, 0], i * 4);
      b.set([8 + R() * 10, R() * 5000], i * 2);
    }
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(a, 4));
    geo.setAttribute('aV', new THREE.InstancedBufferAttribute(b, 2));
    geo.instanceCount = n;
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: fogU({ uTime: U.uTime, uDim: U.uDim, uL: { value: CITY * 2 } }), vertexShader: CAR_V, fragmentShader: CAR_F, side: THREE.DoubleSide, ...ADD }));
    m.frustumCulled = false;
    scene.add(m);
    return m;
  })();

  // Ленты: магистраль NLS по проспектам и оптика квартала.
  const strip = (o, ax, az, bx, bz, y, half, s0, extra) => {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    if (l < 0.01) return s0;
    const nx = -dz / l * half, nz = dx / l * half;
    const V = [[ax - nx, az - nz, s0, -1], [ax + nx, az + nz, s0, 1], [bx + nx, bz + nz, s0 + l, 1], [bx - nx, bz - nz, s0 + l, -1]];
    for (const q of [0, 1, 2, 0, 2, 3]) {
      const v = V[q];
      o.pos.push(v[0], y, v[1]); o.aS.push(v[2]); o.aV.push(v[3]);
      for (const k in extra) o[k].push(extra[k]);
    }
    return s0 + l;
  };
  const stripGeo = o => {
    const g = new THREE.BufferGeometry();
    for (const k in o) g.setAttribute(k === 'pos' ? 'position' : k, new THREE.Float32BufferAttribute(o[k], k === 'pos' ? 3 : 1));
    return g;
  };
  const bb = { pos: [], aS: [], aV: [], aK: [] };
  for (const k of [-10, -7, -4, -1, 0, 3, 6, 9]) {
    const c = (k + 0.5) * P + 6;
    if (Math.abs(c) > CITY) continue;
    strip(bb, -CITY, c, CITY, c, 0.3, 0.6, 0, { aK: R() * 9 });
    strip(bb, c, -CITY, c, CITY, 0.3, 0.6, 0, { aK: R() * 9 });
  }
  const bbMat = new THREE.ShaderMaterial({ uniforms: fogU({ uTime: U.uTime, uDim: U.uDim, uOn: { value: 1 } }), vertexShader: STRIP_V, fragmentShader: BACKBONE_F, side: THREE.DoubleSide, ...ADD });
  const ribbons = new THREE.Mesh(stripGeo(bb), bbMat);
  ribbons.frustumCulled = false;
  scene.add(ribbons);

  const fb = { pos: [], aS: [], aV: [], aL: [], aD: [] };
  const entryPos = [], entryGate = [];
  let distM = 0;
  for (const b of dB) {
    const sz = b.z >= 0 ? 54 : -54, bi = Math.round(b.x / P);
    const rx = bi === 0 ? b.x : bi > 0 ? (bi - 0.5) * P + 3 : (bi + 0.5) * P - 3;
    const pts = [[0, 0], [0, sz], [rx, sz], [rx, b.z], [b.x, b.z]];
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let s = 0;
    for (let i = 1; i < pts.length; i++) s = strip(fb, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 0.35, 0.45, s, { aL: len, aD: b.delay });
    distM += len;
    entryPos.push(b.x + Math.sign(rx - b.x || 1) * (b.w / 2 + 0.6), 1.2, b.z);
    entryGate.push(b.delay + 1);
  }
  const fiberMesh = new THREE.Mesh(stripGeo(fb), new THREE.ShaderMaterial({ uniforms: fogU({ uTime: U.uTime, uDim: U.uDim, uFiber: fiberU }), vertexShader: FIBER_V, fragmentShader: FIBER_F, side: THREE.DoubleSide, ...ADD }));
  fiberMesh.frustumCulled = false;
  scene.add(fiberMesh);
  const entries = glow(entryPos, [2.6, 1.2, 0.5], { size: 3.2, gate: entryGate });
  scene.add(entries);

  // ——— дом-макет ———
  const dio = new THREE.Group(); scene.add(dio);
  const under = new THREE.Group(); dio.add(under);
  const tower = new THREE.Group(); dio.add(tower);
  const std = o => new THREE.MeshStandardMaterial(o);
  const box = (w, h, d, mat, x, y, z, parent, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const M = {
    conc: std({ color: 0x8e8c88, roughness: 0.9 }),
    pile: std({ color: 0xa09d97, roughness: 0.85 }),
    concD: std({ color: 0x5e5d5a, roughness: 0.95 }),
    steel: std({ color: 0x8a919a, metalness: 0.8, roughness: 0.36 }),
    dark: std({ color: 0x1a1e24, metalness: 0.55, roughness: 0.5 }),
    crane: std({ color: 0xc9824e, metalness: 0.3, roughness: 0.55, emissive: 0x2a1206 }),
    tree: std({ color: 0x1e3730, roughness: 0.95 }),
    trunk: std({ color: 0x3a2c22, roughness: 1 })
  };

  // Каркас: плиты, колонны, ядро.
  const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(28.2, 0.3, 28.2), M.conc, NF + 1);
  for (let k = 0; k <= NF; k++) { mtx.makeTranslation(0, k * FL, 0); if (k === 0) mtx.makeScale(32 / 28.2, 2, 32 / 28.2).setPosition(0, 0.1, 0); slabs.setMatrixAt(k, mtx); }
  slabs.castShadow = slabs.receiveShadow = true;
  tower.add(slabs);
  const cols = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, FL - 0.3, 0.7).translate(0, FL / 2, 0), M.conc, NF * 16);
  let ci = 0;
  for (let f = 0; f < NF; f++) for (const x of [-12, -4, 4, 12]) for (const z of [-12, -4, 4, 12]) { mtx.makeTranslation(x, f * FL, z); cols.setMatrixAt(ci++, mtx); }
  cols.castShadow = cols.receiveShadow = true;
  tower.add(cols);
  const core = box(8, TH, 8, M.concD, 0, 0, 0, tower);
  core.geometry.translate(0, TH / 2, 0);

  // Фасад: 616 стеклянных кассет; при снятии отлетают наружу.
  const NP = NF * 28;
  const panGeo = new THREE.BoxGeometry(3.96, FL - 0.04, 0.1).translate(0, -FL / 2, 0);
  const fadeA = new Float32Array(NP), seedA = new Float32Array(NP);
  panGeo.setAttribute('aFade', new THREE.InstancedBufferAttribute(fadeA, 1));
  panGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedA, 1));
  const fac = new THREE.InstancedMesh(panGeo, new THREE.ShaderMaterial({ uniforms: fogU({ uLit: { value: 1 } }), vertexShader: GLASS_V, fragmentShader: GLASS_F, fog: true, transparent: true }), NP);
  fac.frustumCulled = false;
  const facD = [];
  for (let f = 0; f < NF; f++) for (let s = 0; s < 4; s++) for (let j = 0; j < 7; j++) {
    const ry = s * Math.PI / 2, nx = Math.sin(ry), nz = Math.cos(ry), a = -12 + j * 4;
    seedA[facD.length] = R();
    facD.push({ x: nx * 14.25 + Math.cos(ry) * a, y: (f + 1) * FL, z: nz * 14.25 - Math.sin(ry) * a, ry, nx, nz, o: (1 - f / NF) * 0.72 + R() * 0.28 });
  }
  const dummy = new THREE.Object3D();
  const setPanels = pe => {
    for (let i = 0; i < NP; i++) {
      const q = facD[i], e = ease(clamp((pe - q.o * 0.75) / 0.25));
      dummy.position.set(q.x + q.nx * e * 11, q.y + e * 3, q.z + q.nz * e * 11);
      dummy.rotation.set(-e * 1.3, q.ry, 0, 'YXZ');
      dummy.scale.setScalar(e > 0.995 ? 0.0001 : 1);
      dummy.updateMatrix();
      fac.setMatrixAt(i, dummy.matrix);
      fadeA[i] = e;
    }
    fac.instanceMatrix.needsUpdate = true;
    panGeo.attributes.aFade.needsUpdate = true;
  };
  setPanels(0);
  tower.add(fac);

  // Стояк: оптика, питание, связь — потоки вверх по зданию.
  const flowMat = (color, k, len, speed, alongX = false, reveal = null) => new THREE.ShaderMaterial({
    uniforms: fogU({ uTime: U.uTime, uOn: { value: 0 }, uColor: { value: new THREE.Color(color).multiplyScalar(k) }, uLen: { value: len }, uSpeed: { value: speed }, uReveal: reveal || { value: 1 } }),
    defines: alongX ? { ALONG_X: '' } : {},
    vertexShader: FLOW_V, fragmentShader: FLOW_F, ...ADD
  });
  const riserMats = [];
  [[0xffb36b, 1.6, 1.05], [0xff5a3c, 1.0, 1.2], [0x7fc8ff, 1.3, 1.35]].forEach(([c, k, z], i) => {
    const m = flowMat(c, k, TH + 6, 0.6 + i * 0.25);
    riserMats.push(m);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, TH + 6, 8, 1, true).translate(0, (TH + 6) / 2 - 6, 0), m);
    tube.position.set(4.6, 0, z);
    tower.add(tube);
  });
  const brPos = [], brLed = [];
  for (let f = 0; f < NF; f++) { const y = f * FL + 3.0; brPos.push(4.6, y, 1.2, 11.8, y, 1.2, 4.6, y, 1.2, 4.6, y, -9); brLed.push(11.8, y, 1.2, 4.6, y, -9); }
  const branchMat = new THREE.LineBasicMaterial({ color: new THREE.Color(1.4, 0.68, 0.3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  tower.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(brPos, 3)), branchMat));
  const brOn = { value: 0 };
  tower.add(glow(brLed, [2.4, 1.1, 0.45], { size: 0.9, dim: noDim, on: brOn }));

  // Кровля и мачта.
  const roof = new THREE.Group(); roof.position.y = TH; tower.add(roof);
  box(9, 3, 9, M.concD, 0, 1.5, 0, roof);
  for (const [w, d, x, z] of [[28.2, 0.3, 0, 13.95], [28.2, 0.3, 0, -13.95], [0.3, 28.2, 13.95, 0], [0.3, 28.2, -13.95, 0]]) box(w, 1.1, d, M.conc, x, 0.7, z, roof);
  const mast = new THREE.Group(); roof.add(mast);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 9, 10), M.steel);
  pole.position.y = 7.5; pole.castShadow = true; mast.add(pole);
  for (let k = 0; k < 3; k++) { const a = k * 2.094, ant = box(0.36, 1.7, 0.14, M.steel, Math.cos(a) * 0.42, 10, Math.sin(a) * 0.42, mast); ant.rotation.y = Math.PI / 2 - a; }
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.4, 0.2, 20), M.steel);
  dish.rotation.z = Math.PI / 2; dish.position.set(0.6, 8.2, 0); mast.add(dish);
  mast.add(glow([0, 12.3, 0], [3.0, 0.2, 0.1], { size: 1.6, blink: 1, dim: noDim }));
  toggles.push(mast);

  // Чертёж будущего дома — светящиеся линии до начала стройки.
  const gl = [], hw = 14.1;
  for (let f = 0; f <= NF; f++) { const y = f * FL; gl.push(-hw, y, -hw, hw, y, -hw, hw, y, -hw, hw, y, hw, hw, y, hw, -hw, y, hw, -hw, y, hw, -hw, y, -hw); }
  for (const [x, z] of [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]]) gl.push(x, 0, z, x, TH, z);
  for (let k = 1; k < 7; k++) { const a = -hw + k * 28.2 / 7; gl.push(a, 0, hw, a, TH, hw, a, 0, -hw, a, TH, -hw, hw, 0, a, hw, TH, a, -hw, 0, a, -hw, TH, a); }
  gl.push(0, TH, 0, 0, TH + 12, 0);
  const ghostLineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(1.3, 0.62, 0.28), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  tower.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gl, 3)), ghostLineMat));

  // Участок и слои грунта. Вырезана четверть x > 0, z > 0 — в ней виден узел в подвале.
  const pav = tex(512, 512, T.pavers, { repeat: true });
  const soilT = tex(256, 256, T.soil, { repeat: true });
  const topMat = (w, d) => { const t = pav.clone(); t.repeat.set(w / 8, d / 8); t.needsUpdate = true; return std({ map: t, roughness: 0.85 }); };
  const LAY = [{ t: 0.12, b: -1.2, c: 0x56412f }, { t: -1.2, b: -7.5, c: 0x77583b }, { t: -7.5, b: -18, c: 0x8f7853 }, { t: -18, b: -34, c: 0x5f5a52 }];
  const RING = [[-30, -16, -30, 30], [-16, 30, -30, -16], [16, 30, -16, 0], [-16, 0, 16, 30]];
  const ELL = [[-30, 0, -30, 30], [0, 30, -30, 0]];
  LAY.forEach((L, li) => {
    const sm = std({ color: L.c, map: soilT, roughness: 1 });
    for (const [x0, x1, z0, z1] of li < 2 ? RING : ELL) {
      const w = x1 - x0, d = z1 - z0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, L.t - L.b, d), li === 0 ? [sm, sm, topMat(w, d), sm, sm, sm] : sm);
      m.position.set((x0 + x1) / 2, (L.t + L.b) / 2, (z0 + z1) / 2);
      m.receiveShadow = true;
      (li === 0 ? dio : under).add(m);
    }
  });
  const cap = box(30, 0.12, 30, topMat(30, 30), 15, 0.06, 15, dio, false);
  cap.receiveShadow = true;
  toggles.push(cap);

  // Медные кромки разреза.
  const E = [];
  const seg = (a, b) => E.push(...a, ...b);
  for (const y of [0.12, -1.2, -7.5, -18, -34]) {
    const c0 = y > -7.4 ? 16 : 0;
    seg([-30, y, -30], [30, y, -30]); seg([30, y, -30], [30, y, 0]); seg([0, y, 30], [-30, y, 30]); seg([-30, y, 30], [-30, y, -30]);
    seg([30, y, 0], [c0, y, 0]); seg([0, y, 30], [0, y, c0]);
  }
  for (const [x, z] of [[-30, -30], [30, -30], [-30, 30], [30, 0], [0, 30]]) seg([x, 0.12, z], [x, -34, z]);
  seg([16, 0.12, 0], [16, -7.5, 0]); seg([0, 0.12, 16], [0, -7.5, 16]); seg([0, -7.5, 0], [0, -34, 0]);
  under.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(E, 3)), new THREE.LineBasicMaterial({ color: new THREE.Color(1.5, 0.72, 0.34) })));

  // Фундамент, сваи, стены подвала.
  box(32, 1.5, 32, M.conc, 0, -6.75, 0, under);
  const piles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.31, 0.31, 22, 14).translate(0, -11, 0), M.pile, 36);
  let pi = 0;
  for (const x of [-13.5, -8.1, -2.7, 2.7, 8.1, 13.5]) for (const z of [-13.5, -8.1, -2.7, 2.7, 8.1, 13.5]) { mtx.makeTranslation(x, -7.5, z); piles.setMatrixAt(pi++, mtx); }
  piles.castShadow = piles.receiveShadow = true;
  under.add(piles);
  const wallM = std({ color: 0xc4c6c9, map: tex(512, 256, T.concrete), roughness: 0.9 });
  box(0.4, 6, 32, M.conc, -15.8, -3, 0, under); box(32, 6, 0.4, M.conc, 0, -3, -15.8, under);
  box(0.4, 6, 16, M.conc, 15.8, -3, -8, under); box(16, 6, 0.4, M.conc, -8, -3, 15.8, under);
  box(0.3, 6, 15.2, wallM, 0.8, -3, 8.4, under); box(15.2, 6, 0.3, wallM, 8.4, -3, 0.8, under);

  // Котлован в городе, когда макет поднят.
  const pit = new THREE.Group(); scene.add(pit);
  const pitBox = new THREE.Mesh(new THREE.BoxGeometry(60, 40, 60), new THREE.MeshBasicMaterial({ color: 0x07090d, side: THREE.BackSide }));
  pitBox.position.y = -20.02; pit.add(pitBox);
  pit.add(new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-30, 0.1, -30, 30, 0.1, -30, 30, 0.1, 30, -30, 0.1, 30], 3)), new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 0.75, 0.32) })));
  toggles.push(under, pit);

  // Узел связи в подвале.
  const rf = new THREE.Mesh(new THREE.PlaneGeometry(15.05, 15.05).rotateX(-Math.PI / 2), std({ map: tex(1024, 1024, T.epoxy), roughness: 0.55, metalness: 0.1 }));
  rf.position.set(8.475, -5.99, 8.475); rf.receiveShadow = true; under.add(rf);
  const lampM = std({ color: 0x222222, emissive: 0xfff2dc, emissiveIntensity: 0 });
  for (const [x, z] of [[5.5, 4.5], [11, 4.5], [5.5, 10.5], [11, 10.5]]) box(2.4, 0.06, 0.35, lampM, x, -0.21, z, under, false);
  const roomL = new THREE.PointLight(0xfff0dc, 0, 0, 2);
  roomL.position.set(7.5, -2.2, 7.5); under.add(roomL);
  const signTex = tex(1024, 256, T.sign);
  const signM = std({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0, roughness: 0.6 });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), signM);
  sg.position.set(9, -2.9, 0.96); under.add(sg);
  const grey = std({ color: 0x9fa4aa, metalness: 0.3, roughness: 0.6 });
  box(0.22, 1.1, 0.75, [std({ map: tex(256, 384, T.panelFront), roughness: 0.6 }), grey, grey, grey, grey, grey], 1.06, -4.3, 6, under);
  box(8.8, 0.05, 0.32, M.steel, 5.6, -3.4, 1.7, under);
  box(8.8, 0.09, 0.02, M.steel, 5.6, -3.37, 1.54, under); box(8.8, 0.09, 0.02, M.steel, 5.6, -3.37, 1.86, under);
  const ductM = std({ color: 0xc8571f, roughness: 0.5, transparent: true, opacity: 0.5 });
  for (const z of [1.25, 1.5]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 20.2, 14).rotateZ(Math.PI / 2), ductM); d.position.set(20, -1.3, z); under.add(d); }
  box(0.4, 0.5, 0.7, M.concD, 16, -1.3, 1.38, under);
  const roomReveal = { value: 0 };
  const roomFiberMat = flowMat(0xffb36b, 1.7, 27, 0.9, true, roomReveal);
  const fpts = [[30, -1.3, 1.25], [10.1, -1.3, 1.25], [9.75, -1.5, 1.45], [9.65, -3.25, 1.68], [9.2, -3.36, 1.7], [6.0, -3.36, 1.7], [5.65, -3.55, 1.75], [5.6, -3.98, 1.85], [5.6, -4.15, 2.05]].map(v => new THREE.Vector3(...v));
  under.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fpts, false, 'centripetal'), 260, 0.022, 8), roomFiberMat));

  // Шкаф 42U с оборудованием.
  const cab = new THREE.Group(); cab.position.set(5.6, -6, 2.0); under.add(cab);
  const cabM = std({ color: 0x14171c, metalness: 0.6, roughness: 0.45 });
  box(0.02, 2.05, 1.0, cabM, -0.39, 1.025, 0, cab); box(0.02, 2.05, 1.0, cabM, 0.39, 1.025, 0, cab);
  box(0.8, 0.05, 1.0, cabM, 0, 2.025, 0, cab); box(0.8, 0.1, 1.0, cabM, 0, 0.05, 0, cab);
  box(0.76, 1.95, 0.02, cabM, 0, 1.075, -0.49, cab);
  const railM = std({ map: tex(32, 512, T.rail, { repeat: true }), metalness: 0.7, roughness: 0.4 });
  box(0.03, 1.9, 0.015, railM, -0.235, 1.07, 0.415, cab); box(0.03, 1.9, 0.015, railM, 0.235, 1.07, 0.415, cab);
  const U1 = 0.04445, Y0 = 0.12;
  const devSide = std({ color: 0x15181c, metalness: 0.5, roughness: 0.5 });
  const front = (draw, n) => std({ map: tex(1024, Math.round(1024 * n * U1 / 0.4826), draw), roughness: 0.55, metalness: 0.25 });
  const F = { odf: front(T.odfFront, 2), patch: front(T.patchFront, 1), sw: front(T.switchFront, 1), b1: front(T.blank, 1), b2: front(T.blank, 2), srv: front(T.serverFront, 2) };
  const dev = (u, n, fm) => box(0.4826, n * U1 - 0.002, 0.55, [devSide, devSide, devSide, devSide, fm, devSide], 0, Y0 + (u - 1) * U1 + n * U1 / 2, 0.43 - 0.275, cab);
  const odf = dev(38, 2, F.odf); dev(37, 1, F.patch); dev(36, 1, F.b1);
  const swA = dev(34, 1, F.sw); dev(33, 1, F.b1); const swB = dev(32, 1, F.sw);
  for (let u = 26; u <= 31; u++) dev(u, 1, F.b1);
  const srv = dev(24, 2, F.srv);
  for (let u = 4; u <= 22; u += 2) dev(u, 2, F.b2);
  const cordM = std({ color: 0xe0b52c, roughness: 0.5 });
  for (let k = 0; k < 6; k++) {
    const x0 = -0.08 + k * 0.026, x1 = -0.13 + k * 0.03, ya = odf.position.y - U1 * 0.45, yb = (k < 3 ? swA : swB).position.y, z = 0.435;
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x0, ya, z), new THREE.Vector3(x0, ya - 0.02, z + 0.05), new THREE.Vector3((x0 + x1) / 2 + 0.06, (ya + yb) / 2, z + 0.1), new THREE.Vector3(x1, yb + 0.02, z + 0.05), new THREE.Vector3(x1, yb, z)]);
    cab.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.003, 6), cordM));
  }
  const led = [], ledC = [];
  for (const sw of [swA, swB]) for (let i = 0; i < 16; i++) { led.push(-0.1 + i * 0.016, sw.position.y + 0.012, 0.432); ledC.push(0.25, 2.6, 0.7); }
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { led.push(-0.205 + c * 0.104, srv.position.y - 0.03 + r * 0.028, 0.432); ledC.push(0.3, 2.4, 0.8); }
  cab.add(glow(led, ledC, { size: 0.004, blink: 1, dim: noDim }));
  const door = new THREE.Group(); door.position.set(-0.4, 0, 0.5); cab.add(door);
  box(0.78, 1.96, 0.01, std({ color: 0x0d1a24, metalness: 0.2, roughness: 0.08, transparent: true, opacity: 0.3 }), 0.39, 1.05, 0.01, door, false);
  for (const [w, h, x, y] of [[0.03, 2.0, 0.015, 1.05], [0.03, 2.0, 0.765, 1.05], [0.78, 0.03, 0.39, 2.035], [0.78, 0.03, 0.39, 0.065]]) box(w, h, 0.025, cabM, x, y, 0.01, door);
  box(0.02, 0.18, 0.03, M.steel, 0.74, 1.1, 0.03, door);
  const ups = box(0.6, 1.2, 0.9, [devSide, devSide, devSide, devSide, std({ map: tex(512, 1024, T.upsFront), roughness: 0.6 }), devSide], 6.7, -5.4, 2.0, under);

  // Деревья и фонари участка.
  const treePos = [];
  while (treePos.length < 18) { const x = (R() - 0.5) * 54, z = (R() - 0.5) * 54; if (Math.max(Math.abs(x), Math.abs(z)) < 19 || (x > -2 && z > -2)) continue; treePos.push([x, z]); }
  const canopy = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 1), M.tree, treePos.length);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.18, 2.4, 6).translate(0, 1.2, 0), M.trunk, treePos.length);
  treePos.forEach(([x, z], i) => { const s = 0.8 + R() * 0.5; mtx.makeScale(s, s * 1.2, s).setPosition(x, 2.4 + 1.6 * s, z); canopy.setMatrixAt(i, mtx); mtx.makeTranslation(x, 0.12, z); trunks.setMatrixAt(i, mtx); });
  canopy.castShadow = trunks.castShadow = true;
  dio.add(canopy, trunks);
  const plotLamp = [];
  for (const [x, z] of [[-24, -24], [-24, 0], [-24, 24], [0, -24], [24, -24], [-8, 24], [24, -8]]) { box(0.08, 4, 0.08, M.dark, x, 2.12, z, dio); plotLamp.push(x, 4.25, z); }
  dio.add(glow(plotLamp, [2.6, 1.4, 0.6], { size: 1.4, dim: noDim }));

  // Краны: на участке и в квартале.
  const crane = h => {
    const g = new THREE.Group();
    const mst = box(1.5, 1, 1.5, M.crane, 0, 0.5, 0, g);
    const top = new THREE.Group(); g.add(top);
    box(48, 1.1, 1.2, M.crane, 12, 0.55, 0, top);
    box(6, 2.6, 2.4, M.dark, -10, -0.7, 0, top);
    box(2.3, 2.2, 2.2, M.dark, 0, -1.6, 1.8, top);
    box(0.08, 22, 0.08, M.dark, 24, -11, 0, top);
    top.add(glow([36, 0.6, 0, 0, 3.4, 0], [3.0, 0.15, 0.08], { size: 1.8, blink: 1, dim: noDim }));
    const set = hh => { mst.scale.y = hh; mst.position.y = hh / 2; top.position.y = hh; };
    set(h);
    return { g, top, set };
  };
  const cr1 = crane(30); cr1.g.position.set(-22, 0, -24); dio.add(cr1.g);
  const cr2 = crane(78); cr2.g.position.set(-130, 0, 70); scene.add(cr2.g);
  const cr3 = crane(66); cr3.g.position.set(120, 0, -96); scene.add(cr3.g);
  toggles.push(cr1.g, cr2.g, cr3.g, cars, lamps, ribbons, fiberMesh, entries, avia);

  // Свет.
  scene.add(new THREE.HemisphereLight(0x34425f, 0x1b130d, 0.8));
  const moon = new THREE.DirectionalLight(0x9fb4e0, 0.5);
  moon.position.set(-300, 420, 260); scene.add(moon);
  const key = new THREE.DirectionalLight(0xffc690, 0);
  key.position.set(150, 170, 210); dio.add(key, key.target);
  if (!mobile) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -70, right: 70, top: 78, bottom: -78, near: 60, far: 620 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.05;
  }
  const rim = new THREE.DirectionalLight(0x7d9be0, 0);
  rim.position.set(-180, 90, -220); dio.add(rim, rim.target);

  // ——— выноски ———
  const A = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
  const distKm = distM / 1000;
  const kmTxt = distKm.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
  const labels = [
    { title: 'Участок под дом', sub: '0,36 га · 60 × 60 м', at: A(dio, 0, 2, 0), a: -1, b: 0.058, off: [80, -70] },
    { title: 'Квартал', sub: `${dB.length + 1} домов на 9 участках`, part: 'district', at: A(scene, -166, 4, 166), a: 0.09, b: 0.25, off: [-40, 50] },
    { title: 'Магистральная оптика', sub: `${kmTxt} км в квартале`, part: 'fiber', at: A(scene, -30, 0.5, 54), a: 0.15, b: 0.25, off: [70, 70] },
    { title: 'Узел агрегации', sub: 'в подвале дома', part: 'node', at: A(dio, 0, 1.5, 14.6), a: 0.17, b: 0.25, off: [80, -70] },
    { title: 'Антенная мачта', sub: 'резервный радиоканал', part: 'mast', at: A(tower, 0, TH + 12, 0), a: 0.3, b: 0.47, off: [70, -20] },
    { title: 'Фасадная кассета', sub: '616 шт. на дом', part: 'facade', at: A(tower, -6, TH * 0.62, 14.3), a: 0.3, b: 0.39, off: [-80, -30] },
    { title: 'Монолитный каркас', sub: '8 100 м³ бетона B30', part: 'frame', at: A(tower, -12, TH * 0.42, 12), a: 0.405, b: 0.49, off: [-80, -20] },
    { title: 'Слаботочный стояк', sub: 'оптика на каждый этаж', part: 'riser', at: A(tower, 4.6, TH * 0.7, 1.2), a: 0.41, b: 0.49, off: [90, -40] },
    { title: 'Плита перекрытия', sub: '220 мм, бетон B25', part: 'slab', at: A(tower, 10, 8 * FL + 0.15, 14.1), a: 0.415, b: 0.49, off: [90, 30] },
    { title: 'Сваи ⌀ 620 мм', sub: '36 шт. по 22 м', part: 'piles', at: A(under, 8.1, -20, 13.5), a: 0.335, b: 0.49, off: [80, 20] },
    { title: 'Разрез грунта', sub: '4 слоя до −34 м', part: 'soil', at: A(under, 24, -12, 0.1), a: 0.335, b: 0.49, off: [70, 50] },
    { title: 'Канализация связи', sub: '2 трубы ПНД 63 мм', part: 'duct', at: A(under, 21, -1.3, 1.4), a: 0.525, b: 0.6, off: [60, -50] },
    { title: 'Шкаф 42U', sub: 'со стеклянной дверью', part: 'cabinet', at: A(cab, -0.35, 2.0, 0.5), a: 0.565, b: 0.625, off: [-70, -40] },
    { title: 'Оптический кросс', sub: '48 портов LC', part: 'odf', at: A(cab, 0.15, odf.position.y, 0.44), a: 0.6, b: 0.652, off: [90, -40] },
    { title: 'Коммутаторы 25G', sub: '2 шт. в паре', part: 'switch', at: A(cab, -0.15, swA.position.y, 0.44), a: 0.605, b: 0.652, off: [-90, -10] },
    { title: 'ИБП 10 кВА', sub: '4 часа без электричества', part: 'ups', at: A(ups, 0, 0.55, 0.46), a: 0.58, b: 0.645, off: [80, 10] },
    { title: 'Сервер 2U', sub: 'дальше разберём до винта', part: 'server', at: A(cab, 0.12, srv.position.y, 0.44), a: 0.615, b: 0.658, off: [80, 40] }
  ];

  // Цифры для первого экрана считаются по сгенерированному городу.
  const area = blds.reduce((s, b) => s + b.w * b.d * (b.h / 3.3), 0) + 28.2 * 28.2 * NF;
  const stats = {
    buildings: blds.length + 1,
    district: dB.length + 1,
    area,
    fiberKm: Math.round((2 * N + 2) * 2 * 2 * CITY * 2 / 1000 + blds.length * 0.12),
    nodes: Math.ceil(((2 * N + 1) ** 2) / 4),
    distKm
  };

  // ——— камера ———
  const camTrack = track([
    { p: 0.0, pos: [-560, 380, 820], tgt: [30, 150, -60], fov: 42 },
    { p: 0.06, pos: [-470, 330, 690], tgt: [10, 70, -20], fov: 40 },
    { p: 0.14, pos: [-330, 235, 470], tgt: [0, 20, 0], fov: 38 },
    { p: 0.22, pos: [-215, 155, 305], tgt: [0, 22, 0], fov: 38 },
    { p: 0.27, pos: [-165, 118, 240], tgt: [0, 32, 0], fov: 38 },
    { p: 0.33, pos: [-120, 104, 214], tgt: [0, LIFT + 26, 0], fov: 36 },
    { p: 0.39, pos: [45, 110, 228], tgt: [0, LIFT + 24, 0], fov: 36 },
    { p: 0.45, pos: [178, 96, 178], tgt: [0, LIFT + 20, 0], fov: 36 },
    { p: 0.5, pos: [160, 66, 150], tgt: [3, LIFT + 6, 3], fov: 36 },
    { p: 0.545, pos: [48, LIFT + 3, 50], tgt: [4, LIFT - 3, 4], fov: 40 },
    { p: 0.585, pos: [17, LIFT - 2, 18], tgt: [5, LIFT - 4, 4], fov: 44 },
    { p: 0.625, pos: [8.6, LIFT - 3.9, 8.4], tgt: [5.6, LIFT - 4.6, 2.6], fov: 46 },
    { p: 0.655, pos: [5.75, LIFT - 4.72, 3.7], tgt: [5.6, LIFT - 4.8, 2.4], fov: 42 },
    { p: 0.665, pos: [5.66, LIFT - 4.79, 2.98], tgt: [5.6, LIFT - 4.81, 2.4], fov: 40 }
  ]);
  const cpos = new THREE.Vector3(), ctgt = new THREE.Vector3();
  let lastPe = -1, lastDist = 1000, saved = [];

  // fit > 1 на узком экране отодвигает камеру от цели, чтобы шкаф и сервер помещались по ширине.
  function update(p, t, mx = 0, my = 0, still = false, fit = 1) {
    U.uTime.value = t;
    const fov = camTrack(p, cpos, ctgt);
    const hero = 1 - range(p, 0, 0.06), par = 1 - range(p, 0.5, 0.6);
    if (!still) { cpos.x += Math.sin(t * 0.07) * 14 * hero; cpos.y += Math.sin(t * 0.11) * 5 * hero; }
    cpos.x += mx * 10 * par * (hero * 2 + 0.3);
    cpos.y -= my * 5 * par * (hero * 2 + 0.3);
    const f = 1 + (fit - 1) * range(p, 0.55, 0.64);
    if (f !== 1) cpos.sub(ctgt).multiplyScalar(f).add(ctgt);
    camera.position.copy(cpos);
    camera.lookAt(ctgt);
    lastDist = cpos.distanceTo(ctgt);
    camera.fov = fov;
    camera.near = clamp(lastDist * 0.008, 0.02, 4);
    camera.far = clamp(lastDist * 700, 2500, 9000);
    camera.updateProjectionMatrix();
    sky.position.copy(cpos);
    ring.position.copy(cpos);

    // Квартал строится, к домам приходит оптика.
    const build = range(p, 0.075, 0.225);
    bMat.uniforms.uBuild.value = build;
    gMat.uniforms.uBuild.value = build;
    const ghost = (0.45 + 0.55 * range(p, 0.03, 0.09)) * (1 - range(p, 0.24, 0.27));
    gMat.uniforms.uGhost.value = ghost;
    gMesh.visible = ghost > 0.002;
    groundMat.uniforms.uOutline.value = range(p, 0.07, 0.1) * (1 - range(p, 0.2, 0.26));
    groundMat.uniforms.uPlot.value = 1 - range(p, 0.04, 0.07);
    fiberU.value = range(p, 0.13, 0.245);

    // Дом растёт по этажам.
    const tb = range(p, 0.09, 0.215), fl = tb * NF;
    slabs.count = Math.min(NF + 1, Math.floor(fl) + 1);
    cols.count = Math.floor(fl) * 16;
    core.scale.y = Math.max(0.001, fl / NF);
    fac.count = clamp(Math.floor(fl * 1.12 - 2.2), 0, NF) * 28;
    mast.visible = tb > 0.98;
    ghostLineMat.opacity = ghost * (1 - tb) * 0.9;
    const cv = p > 0.065 && p < 0.255;
    cr1.g.visible = cr2.g.visible = cr3.g.visible = cv;
    if (cv) { cr1.set(Math.max(20, fl * FL + 14)); cr1.top.rotation.y = t * 0.12; cr2.top.rotation.y = 1 - t * 0.09; cr3.top.rotation.y = 2 + t * 0.1; }

    // Макет поднимается из города, под ним — разрез.
    dio.position.y = LIFT * ease(range(p, 0.268, 0.335));
    const ug = p > 0.264;
    under.visible = pit.visible = ug;
    cap.visible = !ug;
    groundMat.uniforms.uHole.value = ug ? 1 : 0;
    U.uDim.value = smooth(range(p, 0.27, 0.33));
    const lit = range(p, 0.27, 0.34);
    key.intensity = 2.8 * lit; rim.intensity = 1.2 * lit;
    scene.environmentIntensity = 0.12 + 0.3 * lit;

    // Фасад снимается, виден каркас и стояк.
    const pe = clamp(range(p, 0.345, 0.47) * 1.15);
    if (Math.abs(pe - lastPe) > 1e-4) { setPanels(pe); lastPe = pe; }
    const ro = range(p, 0.3, 0.37);
    riserMats.forEach(m => { m.uniforms.uOn.value = ro; });
    branchMat.opacity = ro * 0.8 * range(p, 0.38, 0.44);
    brOn.value = range(p, 0.38, 0.44);

    // Подвал: свет, оптика от улицы до шкафа, дверь шкафа.
    door.rotation.y = -1.9 * ease(range(p, 0.595, 0.625));
    const rl = range(p, 0.48, 0.53);
    roomL.intensity = 26 * rl;
    lampM.emissiveIntensity = 2.2 * rl;
    signM.emissiveIntensity = 0.45 * rl;
    roomFiberMat.uniforms.uOn.value = rl;
    roomReveal.value = range(p, 0.5, 0.585);

    const cityOn = p < 0.52;
    cars.visible = lamps.visible = ribbons.visible = fiberMesh.visible = entries.visible = avia.visible = cityOn;
  }

  // Перед первой отрисовкой показать всё, чтобы шейдеры собрались заранее.
  function warm(on) {
    if (on) { saved = toggles.map(o => o.visible); toggles.forEach(o => { o.visible = true; }); }
    else toggles.forEach((o, i) => { o.visible = saved[i]; });
  }

  return { scene, camera, labels, stats, update, warm, setViewH: h => { viewH.value = h; }, dist: () => lastDist };
}
