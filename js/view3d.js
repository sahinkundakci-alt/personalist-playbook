// 3D salon: üstten görünüm, iki parmakla eğme, oyuncu gözünden bakış
import * as THREE from '../vendor/three.module.min.js';
import { CLIPS } from './clips.js';
import { courtLen, nearestBasket, RIM_Y } from './court.js';
import { stateAt, pathLen, MOVE_TYPES, holderOf } from './timeline.js';
import { loadManken, mankenReady, SkinFigure } from './manken.js';

const J = CLIPS.joints; const JI = Object.fromEntries(J.map((n, i) => [n, i])); const NJ = J.length;
const RIM_H = 3.05;
const ARMJ = new Set(['Left', 'Right'].flatMap(sd => ['ForeArm', 'Hand', 'HandMiddleEnd'].map(n => JI[sd + n])));

/* ---------- hareket verisi ---------- */
const clips = {};
for (const [name, c] of Object.entries(CLIPS.clips)) {
  const bin = atob(c.d); const n = bin.length / 2; const a = new Int16Array(n);
  for (let i = 0; i < n; i++) { const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); a[i] = v > 32767 ? v - 65536 : v; }
  const f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = a[i] / 1000;
  clips[name] = { n: c.n, loop: c.loop, rel: c.rel, data: f, dur: c.n / CLIPS.fps };
}
function sampleClip(name, time, out) {
  const c = clips[name]; let fpos = time * CLIPS.fps;
  if (c.loop) fpos = ((fpos % c.n) + c.n) % c.n; else fpos = Math.max(0, Math.min(c.n - 1.001, fpos));
  const i0 = Math.floor(fpos), i1 = c.loop ? (i0 + 1) % c.n : Math.min(c.n - 1, i0 + 1), k = fpos - i0;
  const a = i0 * NJ * 3, b = i1 * NJ * 3;
  for (let j = 0; j < NJ * 3; j++) out[j] = c.data[a + j] * (1 - k) + c.data[b + j] * k;
  return out;
}

/* ---------- prosedürel duruşlar (FK) ---------- */
const rest = sampleClip('pass', 0, new Float32Array(NJ * 3));
const jp = (arr, n) => new THREE.Vector3(arr[JI[n] * 3], arr[JI[n] * 3 + 1], arr[JI[n] * 3 + 2]);
const len = (a, b) => jp(rest, a).distanceTo(jp(rest, b));
const LEN = {
  th: len('LeftLeg', 'LeftShin'), sh: len('LeftShin', 'LeftFoot'), ua: len('LeftArm', 'LeftForeArm'), fa: len('LeftForeArm', 'LeftHand'), hd: len('LeftHand', 'LeftHandMiddleEnd'),
  s12: len('Spine1', 'Spine2'), s23: len('Spine2', 'Chest'), s3n: len('Chest', 'Neck1'), nh: len('Neck1', 'Head'), hh: len('Head', 'HeadEnd')
};
const HIPW = Math.abs(jp(rest, 'LeftLeg').x - jp(rest, 'RightLeg').x) / 2;
const SHW = Math.abs(jp(rest, 'LeftArm').x - jp(rest, 'RightArm').x) / 2;
function setJ(out, n, v) { const i = JI[n] * 3; out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function fk(p, out) {
  const sd = V(0, Math.cos(p.lean), Math.sin(p.lean));
  const s1 = V(0, p.hipY, 0); const s2 = s1.clone().addScaledVector(sd, LEN.s12); const ch = s2.clone().addScaledVector(sd, LEN.s23);
  const nk = ch.clone().addScaledVector(sd, LEN.s3n); const hd = V(0, Math.cos(p.lean * 0.4), Math.sin(p.lean * 0.4));
  const he = nk.clone().addScaledVector(hd, LEN.nh); const hend = he.clone().addScaledVector(hd, LEN.hh);
  setJ(out, 'Spine1', s1); setJ(out, 'Spine2', s2); setJ(out, 'Chest', ch); setJ(out, 'Neck1', nk); setJ(out, 'Head', he); setJ(out, 'HeadEnd', hend);
  setJ(out, 'LeftEye', he.clone().add(V(0.032, 0.06, 0.09))); setJ(out, 'RightEye', he.clone().add(V(-0.032, 0.06, 0.09)));
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    const L = p.legs[side], A = p.arms[side];
    const hip = s1.clone().add(V(s * HIPW, -0.13, L.z || 0));
    const d1 = V(s * Math.sin(L.a), -Math.cos(L.f) * Math.cos(L.a), Math.sin(L.f) * Math.cos(L.a)).normalize();
    const knee = hip.clone().addScaledVector(d1, LEN.th);
    const g = L.f - L.k; const d2 = V(s * Math.sin(L.a) * 0.6, -Math.cos(g), Math.sin(g)).normalize();
    const ank = knee.clone().addScaledVector(d2, LEN.sh);
    ank.y = Math.max(ank.y, 0.08 + (L.lift || 0));
    const tb = ank.clone().add(V(s * 0.01, -0.06, 0.13)); tb.y = Math.max(0.02, tb.y);
    setJ(out, side + 'Leg', hip); setJ(out, side + 'Shin', knee); setJ(out, side + 'Foot', ank); setJ(out, side + 'ToeBase', tb); setJ(out, side + 'ToeEnd', tb.clone().add(V(0, -0.01, 0.065)));
    const sh = nk.clone().addScaledVector(sd, -0.03).add(V(s * SHW, -0.02, 0));
    const ua = V(s * Math.sin(A.ab) * Math.cos(A.fl), -Math.cos(A.ab) * Math.cos(A.fl), Math.sin(A.fl)).normalize();
    const el = sh.clone().addScaledVector(ua, LEN.ua);
    let fu = V(0, 0, 1).addScaledVector(ua, -ua.z); if (fu.lengthSq() < 1e-4) fu = V(0, 1, 0); fu.normalize();
    const fa = ua.clone().multiplyScalar(Math.cos(A.e)).addScaledVector(fu, Math.sin(A.e)).normalize();
    if (A.in) fa.x -= s * A.in, fa.normalize();
    const wr = el.clone().addScaledVector(fa, LEN.fa);
    setJ(out, side + 'Arm', sh); setJ(out, side + 'ForeArm', el); setJ(out, side + 'Hand', wr); setJ(out, side + 'HandMiddleEnd', wr.clone().addScaledVector(fa, LEN.hd));
  }
  return out;
}
const leg = (f, k, a, z = 0, lift = 0) => ({ f, k, a, z, lift });
const arm = (ab, fl, e, inn = 0) => ({ ab, fl, e, in: inn });
function pose(kind, ph, out) {
  const s = Math.sin(ph);
  switch (kind) {
    case 'stance': return fk({ hipY: 0.84 + 0.01 * s, lean: 0.36, legs: { Left: leg(0.55, 1.05, 0.21), Right: leg(0.55, 1.05, 0.21) }, arms: { Left: arm(0.8, 0.35, 0.45), Right: arm(0.8, 0.35, 0.45) } }, out);
    case 'slide': { const w = 0.2 + 0.12 * s; const w2 = 0.2 - 0.12 * s; return fk({ hipY: 0.84 + 0.02 * Math.abs(Math.cos(ph)), lean: 0.36, legs: { Left: leg(0.55, 1.05, w, 0, Math.max(0, s) * 0.06), Right: leg(0.55, 1.05, w2, 0, Math.max(0, -s) * 0.06) }, arms: { Left: arm(0.85, 0.3, 0.45), Right: arm(0.85, 0.3, 0.45) } }, out); }
    case 'dribble': { const e = 0.45 + 0.5 * (0.5 + 0.5 * s); return fk({ hipY: 0.9, lean: 0.3, legs: { Left: leg(0.42, 0.85, 0.15, 0.08), Right: leg(0.38, 0.8, 0.15, -0.06) }, arms: { Left: arm(0.55, 0.6, 1.0), Right: arm(0.3, 0.35, e) } }, out); }
    case 'hold': return fk({ hipY: 0.92, lean: 0.25, legs: { Left: leg(0.35, 0.72, 0.15, 0.05), Right: leg(0.35, 0.72, 0.15, -0.05) }, arms: { Left: arm(0.18, 0.75, 1.25, 0.15), Right: arm(0.15, 0.75, 1.25, 0.15) } }, out);
    case 'screen': return fk({ hipY: 0.92 + 0.004 * s, lean: 0.1, legs: { Left: leg(0.3, 0.6, 0.3), Right: leg(0.3, 0.6, 0.3) }, arms: { Left: arm(0.12, 0.5, 1.75, 0.6), Right: arm(0.12, 0.5, 1.75, 0.6) } }, out);
    case 'handoff': return fk({ hipY: 0.9, lean: 0.32, legs: { Left: leg(0.4, 0.85, 0.18, 0.1), Right: leg(0.35, 0.8, 0.18, -0.06) }, arms: { Left: arm(0.12, 1.2, 0.45, 0.22), Right: arm(0.12, 1.2, 0.45, 0.22) } }, out);
    case 'receive': return fk({ hipY: 0.93, lean: 0.25, legs: { Left: leg(0.3, 0.6, 0.16, 0.06), Right: leg(0.3, 0.6, 0.16, -0.04) }, arms: { Left: arm(0.18, 1.0, 0.6, 0.2), Right: arm(0.18, 1.0, 0.6, 0.2) } }, out);
    case 'bump': return fk({ hipY: 0.88, lean: 0.05 + 0.03 * s, legs: { Left: leg(0.45, 0.95, 0.24, -0.06), Right: leg(0.45, 0.95, 0.24, 0.04) }, arms: { Left: arm(0.5, 0.75, 1.1, 0.2), Right: arm(0.5, 0.75, 1.1, 0.2) } }, out);
    default: return fk({ hipY: 1.0 + 0.005 * s, lean: 0.08, legs: { Left: leg(0.12, 0.25, 0.07), Right: leg(0.12, 0.25, 0.07) }, arms: { Left: arm(0.14, 0.08, 0.35), Right: arm(0.14, 0.08, 0.35) } }, out);
  }
}

/* ---------- eller, top ve ideal hareketler ----------
   Yerel uzay: x sol, y yukarı, z ileri (oyuncunun yüzü). Top yarıçapı 0.12 m.
   Plan: { ball: topun merkezi, hands: { Left/Right: { c: topa temas yönü (merkezden avuca) | w: bilek, f: parmak yönü, palm, grip, pole } }, lift } */
const BR = 0.12;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const N3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const lerpN = (a, b, k) => a.clone().lerp(b, k).normalize();
const lerpV = (a, b, k) => a.clone().lerp(b, k);
const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
function ikArm(L, side, wt, pole) {
  const S = jp(L, side + 'Arm'), a = LEN.ua, b = LEN.fa;
  const d0 = wt.clone().sub(S); let d = d0.length(); const u = d0.divideScalar(d || 1);
  d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 0.02, d));
  const ca = (a * a + d * d - b * b) / (2 * a * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  const pv = pole.clone().addScaledVector(u, -pole.dot(u)); if (pv.lengthSq() < 1e-6) pv.set(0, -1, 0).addScaledVector(u, -u.y); pv.normalize();
  setJ(L, side + 'ForeArm', S.clone().addScaledVector(u, a * ca).addScaledVector(pv, a * sa));
  setJ(L, side + 'Hand', S.clone().addScaledVector(u, d));
}
// planı yerel eklem dizisine uygular; el yönlerini (parmak + avuç) döndürür
function applyPlan(L, plan) {
  const hx = {};
  for (const side of ['Left', 'Right']) {
    const h = plan.hands && plan.hands[side]; if (!h) continue;
    const f = h.f.clone(); let palm, w;
    if (h.c) {
      const c = h.c.clone().normalize(); f.addScaledVector(c, -f.dot(c)).normalize(); palm = c.clone().negate();
      w = plan.ball.clone().addScaledVector(c, BR + 0.03).addScaledVector(f, -0.08);
    } else { palm = h.palm.clone().normalize(); f.addScaledVector(palm, -f.dot(palm)).normalize(); w = h.w.clone(); }
    ikArm(L, side, w, h.pole || V3(side === 'Left' ? 0.45 : -0.45, -1, -0.35));
    setJ(L, side + 'HandMiddleEnd', w.clone().addScaledVector(f, LEN.hd));
    hx[side] = { f, palm, grip: h.grip || 'relax' };
  }
  return hx;
}
function liftJ(out, dy) { if (dy) for (let j = 0; j < NJ; j++) out[j * 3 + 1] += dy; return out; }

// Personalist ideal şut (sağ el): tutuş → çöküş → yükseliş → tetik → bırakış (0.70) → follow-through → iniş
const SHOT_REL = 0.70, SHOT_T = 1.3;
const SHOT_K = [
  { u: 0.00, hip: 0.96, lean: 0.12, f: 0.30, k: 0.62, lift: 0, B: [-0.08, 1.10, 0.30] },
  { u: 0.22, hip: 0.86, lean: 0.22, f: 0.62, k: 1.20, lift: 0, B: [-0.09, 0.98, 0.33] },
  { u: 0.42, hip: 0.97, lean: 0.10, f: 0.26, k: 0.52, lift: 0, B: [-0.11, 1.48, 0.24] },
  { u: 0.58, hip: 1.00, lean: 0.06, f: 0.10, k: 0.20, lift: 0.04, B: [-0.13, 1.96, 0.17] },
  { u: 0.70, hip: 1.02, lean: 0.04, f: 0.03, k: 0.06, lift: 0.17, B: [-0.13, 2.30, 0.33] },
  { u: 0.86, hip: 1.02, lean: 0.05, f: 0.05, k: 0.10, lift: 0.10, B: [-0.13, 2.30, 0.33] },
  { u: 1.00, hip: 0.93, lean: 0.12, f: 0.38, k: 0.78, lift: 0, B: [-0.13, 2.30, 0.33] }
];
function keyAt(K, u) {
  let i = 0; while (i < K.length - 2 && u > K[i + 1].u) i++;
  const a = K[i], b = K[i + 1], k = sstep(0, 1, (u - a.u) / (b.u - a.u));
  const o = {}; for (const key of Object.keys(a)) o[key] = key === 'B' ? a.B.map((v, j) => v + (b.B[j] - v) * k) : a[key] + (b[key] - a[key]) * k;
  return o;
}
function shotPose(u, out) {
  const q = keyAt(SHOT_K, Math.max(0, Math.min(1, u)));
  fk({ hipY: q.hip, lean: q.lean, legs: { Left: leg(q.f, q.k, 0.13, -0.03), Right: leg(q.f, q.k, 0.13, 0.06) }, arms: { Left: arm(0.2, 0.8, 1.0), Right: arm(0.2, 0.8, 1.0) } }, out);
  liftJ(out, q.lift);
  const B = V3(...q.B).add(V3(0, q.lift, 0)); const plan = { ball: B, hands: {}, lift: q.lift };
  // şut eli: önce topun arkasında (W), yükselişte topun altına kayar, tetikte avuç yukarı + parmaklar geri (T)
  const kT = sstep(0.36, 0.56, u);
  if (u < SHOT_REL) {
    plan.hands.Right = { c: lerpN(N3(-0.2, -0.3, -0.93), N3(0, -0.97, -0.24), kT), f: lerpN(N3(0, 1, 0.1), N3(0, 0.24, -1), kT), grip: kT > 0.5 ? 'shoot' : 'ball', pole: lerpN(N3(-0.5, -1, -0.3), N3(-0.05, -0.6, 0.8), kT) };
    if (u > 0.6) { const kr = sstep(0.6, SHOT_REL, u); plan.hands.Right.c = lerpN(N3(0, -0.97, -0.24), N3(0, -0.6, -0.8), kr); plan.hands.Right.f = lerpN(N3(0, 0.24, -1), N3(0, 0.9, 0.42), kr); }
    // destek eli: topun yanında, bırakıştan hemen önce ayrılır
    if (u < SHOT_REL - 0.03) plan.hands.Left = { c: lerpN(N3(1, -0.05, -0.25), N3(1, 0, 0.05), kT), f: lerpN(N3(0, 0.7, 0.7), N3(0, 1, 0.15), kT), grip: 'ball', pole: N3(0.7, -0.8, -0.1) };
    else plan.hands.Left = { w: B.clone().add(V3(0.2, -0.02, -0.03)), f: N3(0, 1, 0.1), palm: N3(-1, 0, 0), grip: 'target' };
  } else {
    // follow-through: kol uzanmış, bilek kırık, parmaklar potaya; destek eli yanda açık
    const kf = sstep(SHOT_REL, 0.8, u), kd = sstep(0.9, 1, u);
    const sh = jp(out, 'RightArm');
    const wR = sh.clone().add(lerpV(V3(0.02, 0.56, 0.24), V3(0.0, 0.5, 0.3), kd));
    plan.hands.Right = { w: wR, f: lerpN(N3(0, 0.9, 0.42), N3(0, -0.55, 0.84), kf), palm: lerpN(N3(0, -0.42, 0.9), N3(0, -0.84, -0.55), kf), grip: kf > 0.5 ? 'flick' : 'shoot', pole: N3(-0.1, -0.5, 0.8) };
    plan.hands.Left = { w: jp(out, 'LeftArm').add(V3(0.08, 0.42, 0.2)).lerp(jp(out, 'LeftArm').add(V3(0.15, -0.1, 0.25)), kd), f: N3(0, 1, 0.2), palm: N3(-1, 0, 0), grip: 'target', pole: N3(0.7, -0.6, -0.2) };
    plan.ball = null;
  }
  return plan;
}
// Göğüs pası (uzaksa baş üstü): tutuş → adım → itiş, bırakış 0.5 → başparmaklar aşağı
const PASS_REL = 0.5, PASS_T = 0.9;
function passPose(u, out, far) {
  const step = sstep(0.15, 0.5, u), push = sstep(0.32, PASS_REL, u), back = sstep(0.8, 1, u);
  fk({ hipY: 0.94 - 0.04 * step, lean: 0.14 + 0.14 * step, legs: { Left: leg(0.25 + 0.25 * step, 0.5 + 0.3 * step, 0.13, 0.04 + 0.22 * step), Right: leg(0.2 + 0.1 * step, 0.45 + 0.2 * step, 0.13, -0.08 * step) }, arms: { Left: arm(0.2, 0.8, 1.0), Right: arm(0.2, 0.8, 1.0) } }, out);
  const plan = { hands: {} };
  if (far) {
    const B = lerpV(V3(0, 2.02, -0.02), V3(0, 2.1, 0.42), push);
    if (u < PASS_REL) { plan.ball = B; for (const [sd, s] of [['Left', 1], ['Right', -1]]) plan.hands[sd] = { c: N3(s, 0.1, -0.45), f: N3(0, 0.8, 0.6), grip: 'ball', pole: N3(s * 0.8, -0.3, -0.4) }; }
    else for (const [sd, s] of [['Left', 1], ['Right', -1]]) plan.hands[sd] = { w: V3(s * 0.13, 1.95 - 0.5 * back, 0.55), f: N3(0, -0.2, 1), palm: N3(s * 0.3, -0.9, 0.2), grip: 'flick', pole: N3(s * 0.6, -0.5, -0.2) };
    return plan;
  }
  const B = lerpV(V3(0, 1.22, 0.27), V3(0, 1.24, 0.6), push);
  if (u < PASS_REL) { plan.ball = B; for (const [sd, s] of [['Left', 1], ['Right', -1]]) plan.hands[sd] = { c: lerpN(N3(s, 0, -0.4), N3(s * 0.75, 0, -0.66), push), f: N3(0, 0.6, 0.8), grip: 'ball', pole: N3(s * 0.8, -1, -0.5) }; }
  else {
    // takip: kollar uzanmış, bilekler içe döner, başparmaklar aşağı, avuçlar dışa
    const k = sstep(PASS_REL, 0.65, u);
    for (const [sd, s] of [['Left', 1], ['Right', -1]]) plan.hands[sd] = { w: lerpV(V3(s * 0.14, 1.22, 0.56), V3(s * 0.2, 1.0, 0.4), back), f: lerpN(N3(0, 0.5, 0.86), N3(-s * 0.1, -0.1, 1), k), palm: lerpN(N3(-s, 0, 0.3), N3(s * 0.75, -0.25, 0.6), k), grip: k > 0.5 ? 'target' : 'ball', pole: N3(s * 0.9, -0.6, -0.2) };
  }
  return plan;
}
// el planları: duruşa göre top nerede, eller nasıl tutuyor
function holdPlan() {   // üçlü tehdit: top şut tarafında kalça-göğüs arası
  return { ball: V3(-0.14, 1.05, 0.3), hands: { Right: { c: N3(-0.15, -0.25, -0.95), f: N3(0, 1, 0.12), grip: 'ball', pole: N3(-0.6, -1, -0.5) }, Left: { c: N3(1, -0.05, -0.2), f: N3(0, 0.65, 0.75), grip: 'ball', pole: N3(0.7, -1, -0.2) } } };
}
function handoffPlan(k) { // veren: top öne uzatılmış, bir el üstte bir el altta
  const B = V3(-0.02, 1.12, 0.36 + 0.12 * k);
  return { ball: B, hands: { Left: { c: N3(0.25, 1, -0.1), f: N3(0, 0.1, 1), grip: 'ball', pole: N3(0.7, -0.6, -0.5) }, Right: { c: N3(-0.55, -0.8, -0.2), f: N3(0, 0.3, 1), grip: 'ball', pole: N3(-0.7, -1, -0.3) } } };
}
function targetPlan(h = 1.3) { // pas bekleyen: eller hedef, avuçlar topa
  const hands = {};
  for (const [sd, s] of [['Left', 1], ['Right', -1]]) hands[sd] = { w: V3(s * 0.12, h, 0.4), f: N3(s * 0.25, 1, 0.1), palm: N3(-s * 0.15, 0, 1), grip: 'target', pole: N3(s * 0.8, -0.8, -0.3) };
  return { hands };
}
function screenPlan() { // perde: kollar göğüste çapraz, yumruk
  return { hands: { Left: { w: V3(-0.06, 1.2, 0.2), f: N3(-1, 0.25, 0), palm: N3(0, 0, -1), grip: 'fist', pole: N3(0.6, -1, 0.2) }, Right: { w: V3(0.06, 1.25, 0.22), f: N3(1, 0.25, 0), palm: N3(0, 0, -1), grip: 'fist', pole: N3(-0.6, -1, 0.2) } } };
}
function dribblePlan(ph, fwd = 0.3) { // top yerden seker, el topun üstünde parmak içleriyle iter
  const k = 0.5 + 0.5 * Math.cos(ph); const by = 0.13 + 0.74 * k;
  const B = V3(-0.3, by, fwd);
  const hy = Math.max(by + BR + 0.04, 0.72 + 0.12 * k);
  return { ball: B, hands: { Right: { w: V3(-0.3, hy, fwd - 0.07), f: N3(0, -0.25, 1), palm: N3(0, -1, 0.1), grip: 'push', pole: N3(-0.8, -0.4, -0.6) } } };
}

/* ---------- yardımcı dokular ---------- */
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const blobTex = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(0,0,0,0.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const ballTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#e8661a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b1608'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); for (const x of [w / 4, 3 * w / 4]) { g.moveTo(x, 0); g.lineTo(x, h); } g.stroke(); g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.18, h * 0.5, 0, 0, 7); g.stroke(); });

/* ---------- manken ---------- */
const GEO = { cyl: new THREE.CylinderGeometry(1, 1, 1, 12, 1), sph: new THREE.SphereGeometry(1, 16, 12), box: new THREE.BoxGeometry(1, 1, 1), ring: new THREE.RingGeometry(0.36, 0.46, 40) };
const SKIN = new THREE.MeshStandardMaterial({ color: 0xd9a77c, roughness: 0.75 });
const JOINT = new THREE.MeshStandardMaterial({ color: 0xb98559, roughness: 0.7 });
const SHOE = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 });
const PICK = new THREE.MeshBasicMaterial({ visible: false });
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _mx = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();

function numberTex(num, color, label) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.font = '800 92px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.strokeText(label, w / 2, h / 2 + 6); g.fillText(label, w / 2, h / 2 + 6);
  });
}
function badgeTex(label, name, color) {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = color; g.beginPath(); g.roundRect(14, 6, w - 28, 74, 37); g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.font = '800 60px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, 46);
    if (name) { g.font = '700 34px "Barlow Condensed", sans-serif'; g.lineWidth = 7; g.strokeStyle = 'rgba(15,23,42,0.9)'; g.strokeText(name, w / 2, 106); g.fillText(name, w / 2, 106); }
  });
}

class Mannequin {
  constructor(tok, color, name) {
    this.id = tok.id; this.team = tok.team; this.num = tok.num;
    this.g = new THREE.Group(); this.rise = 1;
    const lbl0 = tok.team === 'off' ? String(tok.num) : 'X' + tok.num;
    this.ring = new THREE.Mesh(GEO.ring, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 2; this.g.add(this.ring);
    if (mankenReady()) {
      this.fig = new SkinFigure(color, String(tok.num), JI); this.g.add(this.fig.g); this.mats = []; this.parts = [];
      this.head = new THREE.Object3D(); this.headPos = new THREE.Vector3(); this.eyeDir = new THREE.Vector3(0, 0, 1);
      this.common(tok, color, name, lbl0); return;
    }
    const jersey = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
    const shorts = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.72), roughness: 0.7 });
    this.mats = [jersey, shorts];
    this.parts = [];
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); this.g.add(m); return m; };
    const limb = (a, b, r, mat = SKIN, cover = 1) => this.parts.push({ t: 'limb', a: JI[a], b: JI[b], r, m: add(GEO.cyl, mat), cover });
    const ball = (j, r, mat = JOINT) => this.parts.push({ t: 'joint', a: JI[j], r, m: add(GEO.sph, mat) });
    const ell = (a, b, rx, ry, rz, mat, k = 0.5) => this.parts.push({ t: 'ell', a: JI[a], b: JI[b], rx, ry, rz, k, m: add(GEO.sph, mat) });
    for (const s of ['Left', 'Right']) {
      limb(s + 'Arm', s + 'ForeArm', 0.043); limb(s + 'ForeArm', s + 'Hand', 0.036);
      ell(s + 'Hand', s + 'HandMiddleEnd', 0.035, 0.065, 0.022, SKIN);
      limb(s + 'Leg', s + 'Shin', 0.066); limb(s + 'Leg', s + 'Shin', 0.085, shorts, 0.5);
      limb(s + 'Shin', s + 'Foot', 0.048);
      ell(s + 'Foot', s + 'ToeEnd', 0.052, 0.13, 0.045, SHOE, 0.55);
      ball(s + 'Arm', 0.055, SKIN); ball(s + 'ForeArm', 0.042); ball(s + 'Hand', 0.033); ball(s + 'Shin', 0.058); ball(s + 'Foot', 0.044);
    }
    limb('Neck1', 'Head', 0.045);
    // gövde
    this.torso = new THREE.Group(); this.g.add(this.torso);
    const chest = new THREE.Mesh(GEO.sph, jersey); chest.scale.set(0.19, 0.25, 0.12); chest.position.set(0, 0.2, 0); this.torso.add(chest);
    const abd = new THREE.Mesh(GEO.sph, jersey); abd.scale.set(0.155, 0.17, 0.11); abd.position.set(0, 0.0, 0); this.torso.add(abd);
    const pel = new THREE.Mesh(GEO.sph, shorts); pel.scale.set(0.175, 0.13, 0.125); pel.position.set(0, -0.12, 0); this.torso.add(pel);
    const lbl = tok.team === 'off' ? String(tok.num) : 'X' + tok.num;
    const nt = numberTex(tok.num, color, String(tok.num));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({ map: nt, transparent: true }));
    back.position.set(0, 0.22, -0.123); back.rotation.y = Math.PI; this.torso.add(back);
    const front = back.clone(); front.position.set(0, 0.22, 0.123); front.rotation.y = 0; front.scale.setScalar(0.7); this.torso.add(front);
    this.head = new THREE.Mesh(GEO.sph, SKIN); this.g.add(this.head);
    this.common(tok, color, name, lbl);
  }
  common(tok, color, name, lbl) {
    const pick = new THREE.Mesh(GEO.cyl, PICK); pick.scale.set(0.4, 2, 0.4); pick.position.y = 1; pick.userData.man = this; this.pick = pick;
    this.root = new THREE.Group(); this.root.add(pick); this.g.add(this.root);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.scale.set(0.9, 0.9, 1); this.g.add(this.shadow);
    this.badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex(lbl, name, color), depthTest: false, transparent: true }));
    this.badge.scale.set(0.9, 0.45, 1); this.badge.renderOrder = 10; this.g.add(this.badge);
    this.local = pose('idle', 0, new Float32Array(NJ * 3)); this.target = new Float32Array(NJ * 3); this.world = new Float32Array(NJ * 3);
    this.pos = new THREE.Vector2(tok.x, tok.y); this.heading = 0; this.ph = Math.random() * 6; this.clipT = 0; this.kind = 'idle';
  }
  dispose() { if (this.fig) { this.fig.dispose(); this.badge.material.map.dispose(); this.ring.material.dispose(); return; } this.g.traverse(o => { if (o.material?.map) o.material.map.dispose(); }); this.mats.forEach(m => m.dispose()); }
  update(target, dt, X, Z, heading, smooth = 16, plan = null) {
    const hxL = plan ? applyPlan(target, plan) : null;
    const k = 1 - Math.exp(-dt * smooth), ka = plan ? (plan.snap ? 1 : 1 - Math.exp(-dt * 40)) : k;
    for (let j = 0; j < NJ; j++) { const kk = ARMJ.has(j) ? ka : k; for (let q = 0; q < 3; q++) { const i = j * 3 + q; this.local[i] += (target[i] - this.local[i]) * kk; } }
    let dh = heading - this.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); this.heading += dh * (1 - Math.exp(-dt * 9));
    const c = Math.cos(this.heading), s = Math.sin(this.heading), L = this.local, W = this.world;
    for (let j = 0; j < NJ; j++) { const lx = L[j * 3], ly = L[j * 3 + 1], lz = L[j * 3 + 2]; W[j * 3] = X + lx * c + lz * s; W[j * 3 + 1] = ly; W[j * 3 + 2] = Z - lx * s + lz * c; }
    const toW = (v, pos) => pos ? new THREE.Vector3(X + v.x * c + v.z * s, v.y, Z - v.x * s + v.z * c) : new THREE.Vector3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
    this.ballW = plan && plan.ball ? toW(plan.ball, true) : null;
    // el yönleri (dünya), yumuşak
    this.hxW = this.hxW || {};
    for (const sd of ['Left', 'Right']) {
      const h = hxL && hxL[sd];
      if (!h) { this.hxW[sd] = null; continue; }
      const f = toW(h.f), palm = toW(h.palm), o = this.hxW[sd];
      if (o) { o.f.lerp(f, ka).normalize(); o.palm.lerp(palm, ka).normalize(); o.grip = h.grip; } else this.hxW[sd] = { f, palm, grip: h.grip };
    }
    const P = i => _a.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]);
    this.shadow.position.set(W[0], 0.012, W[2]); this.root.position.set(X, 0, Z); this.ring.position.set(X, 0.016, Z);
    if (this.fig) {
      this.fig.update(W, this.rise, X, Z, this.hxW, dt);
      const he = P(JI.Head).clone(), hend = _b.set(W[JI.HeadEnd * 3], W[JI.HeadEnd * 3 + 1], W[JI.HeadEnd * 3 + 2]).clone();
      const hy = hend.clone().sub(he).normalize();
      const eye = _m.set((W[JI.LeftEye * 3] + W[JI.RightEye * 3]) / 2, (W[JI.LeftEye * 3 + 1] + W[JI.RightEye * 3 + 1]) / 2, (W[JI.LeftEye * 3 + 2] + W[JI.RightEye * 3 + 2]) / 2).clone().sub(he);
      eye.addScaledVector(hy, -eye.dot(hy)).normalize();
      this.headPos.copy(he).addScaledVector(hy, 0.02).addScaledVector(eye, 0.03); this.eyeDir.copy(eye);
      this.badge.position.set(he.x, (he.y + 0.55) * this.rise, he.z); this.shadow.scale.setScalar(0.9 * this.rise);
      return;
    }
    for (const p of this.parts) {
      if (p.t === 'joint') { p.m.position.copy(P(p.a)); p.m.scale.setScalar(p.r); continue; }
      const A = P(p.a).clone(); _b.set(W[p.b * 3], W[p.b * 3 + 1], W[p.b * 3 + 2]);
      if (p.t === 'limb') {
        const B = _b.clone(); if (p.cover < 1) B.lerpVectors(A, B, p.cover);
        const d = B.clone().sub(A); const l = d.length() || 0.001;
        p.m.position.copy(A).addScaledVector(d, 0.5); p.m.quaternion.setFromUnitVectors(_up, d.divideScalar(l)); p.m.scale.set(p.r, l, p.r);
      } else {
        const d = _b.clone().sub(A); const l = d.length() || 0.001;
        p.m.position.copy(A).addScaledVector(d, p.k); p.m.quaternion.setFromUnitVectors(_up, d.divideScalar(l)); p.m.scale.set(p.rx, Math.max(p.ry, l * 0.55), p.rz);
      }
    }
    // gövde yönü
    const s1 = P(JI.Spine1).clone(), nk = _b.set(W[JI.Neck1 * 3], W[JI.Neck1 * 3 + 1], W[JI.Neck1 * 3 + 2]).clone();
    _y.copy(nk).sub(s1).normalize();
    _x.set(W[JI.LeftArm * 3] - W[JI.RightArm * 3], W[JI.LeftArm * 3 + 1] - W[JI.RightArm * 3 + 1], W[JI.LeftArm * 3 + 2] - W[JI.RightArm * 3 + 2]);
    _x.addScaledVector(_y, -_x.dot(_y)).normalize(); _z.crossVectors(_x, _y).normalize();
    _mx.makeBasis(_x, _y, _z); this.torso.quaternion.setFromRotationMatrix(_mx);
    this.torso.position.copy(s1).addScaledVector(_y, 0.15);
    // baş
    const he = P(JI.Head).clone(); const hend = _b.set(W[JI.HeadEnd * 3], W[JI.HeadEnd * 3 + 1], W[JI.HeadEnd * 3 + 2]).clone();
    const hy = hend.clone().sub(he).normalize();
    const eye = _m.set((W[JI.LeftEye * 3] + W[JI.RightEye * 3]) / 2, (W[JI.LeftEye * 3 + 1] + W[JI.RightEye * 3 + 1]) / 2, (W[JI.LeftEye * 3 + 2] + W[JI.RightEye * 3 + 2]) / 2).clone().sub(he);
    eye.addScaledVector(hy, -eye.dot(hy)).normalize(); _x.crossVectors(hy, eye).normalize();
    _mx.makeBasis(_x, hy, eye); this.head.quaternion.setFromRotationMatrix(_mx);
    this.head.position.copy(he).addScaledVector(hy, 0.1).addScaledVector(eye, 0.015); this.head.scale.set(0.092, 0.118, 0.105);
    this.headPos = this.head.position; this.eyeDir = eye;
    this.shadow.position.set(W[0], 0.012, W[2]);
    this.badge.position.set(he.x, he.y + 0.5, he.z);
    this.root.position.set(X, 0, Z);
  }
  jointW(n, v = new THREE.Vector3()) { const i = JI[n] * 3; return v.set(this.world[i], this.world[i + 1], this.world[i + 2]); }
}

/* ---------- sahne ---------- */
export function createView3D(pane, api) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  pane.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1b1b); scene.fog = new THREE.Fog(0x1b1b1b, 40, 90);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b4a2b, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(6, 20, 8); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xcfe3ff, 0.5); fill.position.set(-8, 10, -6); scene.add(fill);

  const env = new THREE.Group(); scene.add(env);
  let courtType = null, L = 14, courtMesh = null, courtTex = null, courtCanvas = document.createElement('canvas');
  function buildEnv(type) {
    while (env.children.length) env.remove(env.children[0]);
    courtType = type; L = courtLen(type);
    const ap = 1.6, W = 15 + 2 * ap, H = L + 2 * ap;
    const px = 2048 / W; courtCanvas.width = 2048; courtCanvas.height = Math.round(H * px);
    courtTex?.dispose(); courtTex = new THREE.CanvasTexture(courtCanvas); courtTex.colorSpace = THREE.SRGBColorSpace; courtTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    courtMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.55, metalness: 0.0 }));
    courtMesh.rotation.x = -Math.PI / 2; env.add(courtMesh);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 80), new THREE.MeshStandardMaterial({ color: 0x5b3b24, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.01; env.add(floor);
    // tribünler
    const seat = new THREE.MeshStandardMaterial({ color: 0x3d3d3d, roughness: 0.8 }), seat2 = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.7 });
    for (const side of [-1, 1]) for (let r = 0; r < 6; r++) {
      const b = new THREE.Mesh(GEO.box, r % 3 === 1 ? seat2 : seat); b.scale.set(1.1, 0.45 * (r + 1), L + 4);
      b.position.set(side * (7.5 + ap + 2 + r * 1.1), 0.225 * (r + 1), 0); env.add(b);
    }
    const wallM = new THREE.MeshStandardMaterial({ color: 0x2c2c2c, roughness: 0.9 }), bandM = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.8 });
    const RW = 40, RD = L + 26, RH = 14;
    for (const [w, x, z, ry] of [[RW, 0, -RD / 2, 0], [RW, 0, RD / 2, Math.PI], [RD, -RW / 2, 0, Math.PI / 2], [RD, RW / 2, 0, -Math.PI / 2]]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, RH), wallM); wall.position.set(x, RH / 2, z); wall.rotation.y = ry; env.add(wall);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.2), bandM); band.position.set(x * 0.999, 4.6, z * 0.999); band.rotation.y = ry; env.add(band);
    }
    // potalar
    const bks = type === 'full' ? [{ y: RIM_Y, d: 1 }, { y: L - RIM_Y, d: -1 }] : [{ y: RIM_Y, d: 1 }];
    hoops = []; for (const b of bks) { const h = hoop(b.y - L / 2, b.d); h.userData.z = b.y - L / 2; hoops.push(h); env.add(h); }
    paintCourt();
  }
  function hoop(zr, d) {
    const g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }), dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const zb = zr - d * (RIM_Y - 1.2); // panya
    const pole = new THREE.Mesh(GEO.box, dark); pole.scale.set(0.25, 3.6, 0.25); pole.position.set(0, 1.8, zr - d * (RIM_Y + 1.1)); g.add(pole);
    const armM = new THREE.Mesh(GEO.box, dark); armM.scale.set(0.15, 0.15, Math.abs(zb - pole.position.z)); armM.position.set(0, 3.45, (zb + pole.position.z) / 2); g.add(armM);
    const bb = new THREE.Mesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.1 })); bb.scale.set(1.8, 1.05, 0.04); bb.position.set(0, 3.42, zb); g.add(bb);
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(0.59, 0.45), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })); sq.position.set(0, 3.27, zb + d * 0.025); if (d < 0) sq.rotation.y = Math.PI; g.add(sq);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.012, 8, 32), new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4, metalness: 0.3 }));
    rim.rotation.x = Math.PI / 2; rim.position.set(0, RIM_H, zr); g.add(rim);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.15, 0.42, 12, 3, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.8 }));
    net.position.set(0, RIM_H - 0.21, zr); g.add(net);
    const wrap = new THREE.Mesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0x0e7490 })); wrap.scale.set(0.4, 1.6, 0.4); wrap.position.copy(pole.position); wrap.position.y = 0.8; g.add(wrap);
    return g;
  }
  let paintedFrame = null; var hoops = [];
  function paintCourt(f) {
    f = f || paintedFrame || api.frames()[api.active()];
    paintedFrame = f;
    const g = courtCanvas.getContext('2d'); const ap = 1.6; const s = courtCanvas.width / (15 + 2 * ap);
    const lay = { s, ox: ap * s, oy: ap * s, W: courtCanvas.width, H: courtCanvas.height, k: s / 28 };
    api.paintCourt(g, lay, f);
    if (courtTex) courtTex.needsUpdate = true;
  }

  /* oyuncular & top */
  loadManken().then(() => { if (on) { syncMen(true); } }).catch(() => { });
  const men = new Map(); const manGroup = new THREE.Group(); scene.add(manGroup);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.7 })); scene.add(ball);
  const ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); ballShadow.rotation.x = -Math.PI / 2; scene.add(ballShadow);
  let colorKey = '';
  // sarı odak halkası, yükselme (2D halkadan ayağa kalkma), altyazı, kayıt durumu
  const focusRing = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.58, 48), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92, depthWrite: false }));
  focusRing.rotation.x = -Math.PI / 2; focusRing.renderOrder = 3; focusRing.visible = false; scene.add(focusRing);
  let focusId = null, lastHolder = null, riseK = 1, riseHold = false, gestureMode = false, gestureLast = 0, gesturePref = 'tilt', capText = '', rec = null;
  function screenDir(id, f, fp) {
    for (const fr of [f, fp]) {
      if (!fr) continue; const l = (fr.lines || []).find(l => l.type === 'screen' && l.tokenId === id);
      if (l && l.points.length > 1) { const a = l.points[Math.max(0, l.points.length - 4)], b = l.points[l.points.length - 1]; if (Math.hypot(b.x - a.x, b.y - a.y) > 0.05) return Math.atan2(b.x - a.x, b.y - a.y); }
    }
    return null;
  }
  function refreshCap() { if (playing || rec) return; const f = api.frames()[api.active()]; capText = f?.cap || ''; api.cap?.(capText); }
  /* dikey video kaydı (9:16): sahne + başlık bandı + altyazı + imza */
  function pickMime() { for (const m of ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (window.MediaRecorder?.isTypeSupported?.(m)) return m; return null; }
  function fitText(g, t, x, y, maxW) { let fs = parseInt(g.font.match(/(\d+)px/)[1]); while (g.measureText(t).width > maxW && fs > 18) { fs -= 2; g.font = g.font.replace(/\d+px/, fs + 'px'); } g.fillText(t, x, y); }
  function wrapLines(g, t, maxW) { const w = t.split(/\s+/); const out = []; let cur = ''; for (const x of w) { const c = cur ? cur + ' ' + x : x; if (g.measureText(c).width > maxW && cur) { out.push(cur); cur = x; } else cur = c; } if (cur) out.push(cur); return out.slice(0, 3); }
  function record() {
    if (rec) return;
    const fr = api.frames(); if (fr.length < 2) { api.info('Video için en az 2 adım gerekli'); return; }
    const mime = pickMime(), cv = pane.querySelector('#v3RecView');
    if (!mime || !cv || !cv.captureStream) { api.info('Bu cihaz video kaydını desteklemiyor'); return; }
    const W = 720, H = 1280; cv.width = W; cv.height = H;
    exitPov(); mode = 'orbit'; gestureMode = false; riseK = 1;
    const pr = renderer.getPixelRatio();
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); aspOv = W / H;
    // dikey kadraj: oyunun geçtiği alana yakınlaş (tüm adımlardaki oyuncular + pota)
    const ang = { bc: [Math.PI, 0.95], tilt: [0, 0.82], tv: [Math.PI / 2, 1.1] }[lastPreset] || [Math.PI, 0.95];
    const ap = []; for (const f of fr) for (const t of f.tokens) for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) { ap.push(new THREE.Vector3(t.x - 7.5 + dx, 0, t.y - L / 2 + dz), new THREE.Vector3(t.x - 7.5 + dx, 2.3, t.y - L / 2 + dz)); }
    const bk = nearestBasket(fr[0].courtType, fr[0].tokens[0] || { x: 7.5, y: 2 }); ap.push(new THREE.Vector3(bk.x - 7.5, 3.6, bk.y - L / 2));
    tween = null; Object.assign(cam, fitCam(ang[0], ang[1], ap));
    const chunks = []; let mr;
    try { mr = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 8e6 }); } catch (e) { api.info('Video kaydı başlatılamadı'); aspOv = 0; renderer.setPixelRatio(pr); resize(); return; }
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = () => { const blob = new Blob(chunks, { type: mime.split(';')[0] }); if (blob.size > 2000) api.saveVideo?.(blob, mime.includes('mp4') ? 'mp4' : 'webm'); else api.info('Video kaydedilemedi'); };
    const total = buildSegs();
    rec = { mr, cv, g: cv.getContext('2d'), W, H, pr, end: total - 0.05, title: api.title?.() || {} };
    playing = true; api.playing(true); simT = 0; lastSeg = -1; prevPos.clear();
    api.rec?.(true, 'Kayıt · ' + Math.ceil(total) + ' sn'); api.cap?.('');
    mr.start(500);
  }
  function stopRecord() {
    if (!rec) return; const r = rec; rec = null;
    try { r.mr.stop(); } catch (_) { }
    playing = false; api.playing(false); aspOv = 0;
    renderer.setPixelRatio(r.pr); resize(); goTo(PRESET[lastPreset](), 400);
    api.rec?.(false); lastSeg = -1; paintCourt(api.frames()[api.active()]); refreshCap();
  }
  function composeRec(now, fr, seg) {
    const { g, W, H } = rec; g.drawImage(renderer.domElement, 0, 0, W, H);
    const grd = g.createLinearGradient(0, 0, 0, 190); grd.addColorStop(0, 'rgba(0,0,0,0.78)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, W, 190);
    g.fillStyle = '#F7A61E'; g.fillRect(40, 50, 8, 70);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    g.font = '800 48px "Barlow Condensed", sans-serif'; fitText(g, (rec.title.drill || 'Playbook').toUpperCase(), 64, 92, W - 104);
    g.font = '700 26px "Barlow Condensed", sans-serif'; g.fillStyle = 'rgba(255,255,255,0.82)'; fitText(g, 'PERSONALIST · PLAYBOOK' + (rec.title.team ? '  ·  ' + rec.title.team.toUpperCase() : ''), 64, 126, W - 104);
    if (seg) { const t = `ADIM ${seg.i + 1}/${fr.length}`; g.font = '800 28px "Barlow Condensed", sans-serif'; const w = g.measureText(t).width + 28; g.fillStyle = 'rgba(15,15,15,0.75)'; g.beginPath(); g.roundRect(W - 40 - w, 156, w, 42, 21); g.fill(); g.fillStyle = '#facc15'; g.textAlign = 'center'; g.fillText(t, W - 40 - w / 2, 186); }
    if (capText) {
      g.font = '700 40px "Barlow Condensed", sans-serif'; g.textAlign = 'center';
      const lines = wrapLines(g, capText, W - 120), lh = 48, bh = lines.length * lh + 34, y0 = H - 150 - bh;
      g.fillStyle = 'rgba(10,10,10,0.8)'; g.beginPath(); g.roundRect(36, y0, W - 72, bh, 12); g.fill();
      g.fillStyle = '#facc15'; g.fillRect(36, y0 + bh - 6, W - 72, 6);
      g.fillStyle = '#fff'; lines.forEach((l, i) => g.fillText(l, W / 2, y0 + 50 + i * lh));
    }
    g.font = '700 26px "Barlow Condensed", sans-serif'; g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,0.62)'; g.fillText('@personalist34', W - 40, H - 48);
  }
  function syncMen(force) {
    const frames = api.frames(); const ids = new Map();
    for (const f of frames) for (const t of f.tokens) if (!ids.has(t.id)) ids.set(t.id, t);
    const c = api.colors(); const ck = c.off + c.def;
    if (force || ck !== colorKey) { for (const m of men.values()) { manGroup.remove(m.g); m.dispose(); } men.clear(); colorKey = ck; }
    for (const [id, m] of men) if (!ids.has(id)) { manGroup.remove(m.g); m.dispose(); men.delete(id); }
    for (const [id, t] of ids) if (!men.has(id)) { const m = new Mannequin(t, t.team === 'off' ? c.off : c.def, api.name(t)); men.set(id, m); manGroup.add(m.g); m.heading = t.team === 'off' ? Math.PI : 0; }
  }

  /* zaman çizelgesi */
  let playing = false, simT = 0, segs = [], speed = 1, lastSeg = -1;
  function buildSegs() {
    const fr = api.frames(); segs = []; let t = 0;
    for (let i = 0; i < fr.length - 1; i++) {
      let mx = 0; for (const l of fr[i].lines) if (MOVE_TYPES.includes(l.type)) mx = Math.max(mx, pathLen(l.points));
      for (const a of fr[i].tokens) { const b = fr[i + 1].tokens.find(x => x.id === a.id); if (b) mx = Math.max(mx, Math.hypot(a.x - b.x, a.y - b.y)); }
      const hasBall = fr[i].lines.some(l => l.type === 'pass' || l.type === 'shoot' || l.type === 'dho');
      const dur = Math.max(hasBall ? 2.2 : 1.6, mx / 4.6); segs.push({ i, t0: t, dur, hold: 0.7 }); t += dur + 0.7;
    }
    return t;
  }
  function currentState() {
    const fr = api.frames();
    if (!playing || fr.length < 2) { const f = fr[api.active()] || fr[0]; return { st: stateAt(f, f, 0, f.courtType), f, seg: null, t: 0 }; }
    const total = segs.length ? segs[segs.length - 1].t0 + segs[segs.length - 1].dur + segs[segs.length - 1].hold : 1;
    const tt = simT % total; let sg = segs[0];
    for (const s of segs) if (tt >= s.t0) sg = s;
    const local = tt - sg.t0; const t = Math.min(1, local / sg.dur);
    return { st: stateAt(fr[sg.i], fr[sg.i + 1], t, fr[sg.i].courtType, fr[sg.i - 1]), f: fr[sg.i], seg: sg, t };
  }

  /* kamera */
  const cam = { theta: 0, phi: 0.02, dist: 30, tx: 0, tz: 0, fov: 40 };
  let tween = null, mode = 'orbit', povId = null, look = { yaw: 0, pitch: -0.1 };
  function fitDist(phi) {
    const a = aspOv || renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
    const v = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const needH = (L + 3.2) / 2 / v, needW = (15 + 3.2) / 2 / (v * a);
    return Math.max(needH, needW) * (phi > 0.6 ? 0.82 : 1);
  }
  // Kamerayı alanın şekline göre ayarla: saha köşeleri ve potalar ekrana sığacak en yakın mesafe
  const tmpCam = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  function fitCam(theta, phi, ptsOv) {
    const w = renderer.domElement.clientWidth || 600, h = renderer.domElement.clientHeight || 440;
    tmpCam.fov = cam.fov; tmpCam.aspect = aspOv || w / h; tmpCam.updateProjectionMatrix();
    const hz = (courtType === 'full' ? [RIM_Y, L - RIM_Y] : [RIM_Y]).map(y => y - L / 2);
    const pts = ptsOv || [[-7.8, 0, -L / 2 - 0.3], [7.8, 0, -L / 2 - 0.3], [-7.8, 0, L / 2 + 0.3], [7.8, 0, L / 2 + 0.3], ...hz.map(z => [0, 4.0, z])].map(a => new THREE.Vector3(...a));
    let tx = 0, tz = 0, dist = 20;
    const place = (d) => { const sp = Math.sin(phi); tmpCam.position.set(tx + d * sp * Math.sin(theta), d * Math.cos(phi), tz + d * sp * Math.cos(theta)); tmpCam.lookAt(tx, phi > 0.5 ? 1 : 0, tz); tmpCam.updateMatrixWorld(); };
    const box = d => { place(d); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { const q = p.clone().project(tmpCam); if (q.z > 1) return null; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return { x0, x1, y0, y1 }; };
    for (let it = 0; it < 5; it++) {
      let lo = 3, hi = 90;
      for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; const b = box(m); if (b && b.x0 > -0.94 && b.x1 < 0.94 && b.y0 > -0.9 && b.y1 < 0.86) hi = m; else lo = m; }
      dist = hi; const b = box(dist); if (!b) break;
      const cy = (b.y0 + b.y1) / 2, cx = (b.x0 + b.x1) / 2;
      // ekran merkezine kaydır: ileri yön ve yan yön
      const f = new THREE.Vector3(-Math.sin(theta), 0, -Math.cos(theta)), r = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
      const k = dist * 0.35; tx += f.x * cy * k + r.x * cx * k; tz += f.z * cy * k + r.z * cx * k;
    }
    return { theta, phi, dist, tx, tz };
  }
  let aspOv = 0, lastPreset = 'tilt';
  const PRESET = {
    top: () => ({ theta: 0, phi: 0.02, dist: fitDist(0), tx: 0, tz: 0 }),
    tilt: () => fitCam(0, 0.82),
    tv: () => fitCam(Math.PI / 2, 1.1),
    bc: () => fitCam(Math.PI, 0.95)   // yayın: potanın arkasından, yüksekten
  };
  function goTo(p, ms = 650) { const from = { ...cam }; const t0 = performance.now(); tween = { from, to: p, t0, ms }; }
  function setCam(v) {
    if (v === 'pov') { if (!povId) { api.info('Bakmak istediğin oyuncuya dokun'); mode = 'pickpov'; } return; }
    exitPov(); mode = 'orbit'; lastPreset = v; goTo(PRESET[v]());
  }
  function exitPov() { if (povId && men.get(povId)) { const m = men.get(povId); m.head.visible = true; m.badge.visible = true; } povId = null; camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  function enterPov(id) {
    exitPov(); povId = id; mode = 'pov'; look = { yaw: 0, pitch: -0.12 };
    const m = men.get(id); m.head.visible = false; m.badge.visible = false;
    camera.fov = 72; camera.updateProjectionMatrix();
    api.info(`${m.team === 'off' ? m.num : 'X' + m.num} gözünden · parmakla etrafına bak · Üst/Eğik ile çık`);
  }
  function applyCam(dt) {
    if (tween) {
      const k = Math.min(1, (performance.now() - tween.t0) / tween.ms); const e = k * k * (3 - 2 * k);
      let dth = tween.to.theta - tween.from.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
      cam.theta = tween.from.theta + dth * e;
      for (const key of ['phi', 'dist', 'tx', 'tz']) cam[key] = tween.from[key] + (tween.to[key] - tween.from[key]) * e;
      if (k >= 1) tween = null;
    }
    if (mode === 'pov' && povId && men.get(povId)) {
      const m = men.get(povId); const h = m.heading + look.yaw;
      const p = m.headPos.clone(); p.y += 0.02;
      const dir = new THREE.Vector3(Math.sin(h) * Math.cos(look.pitch), Math.sin(look.pitch), Math.cos(h) * Math.cos(look.pitch));
      p.addScaledVector(dir, 0.1);
      camera.position.lerp(p, 1 - Math.exp(-dt * 20)); camera.up.set(0, 1, 0); camera.lookAt(p.clone().add(dir));
      return;
    }
    const sp = Math.sin(cam.phi);
    const ty = cam.ty != null ? cam.ty : (cam.phi > 0.5 ? 1 : 0);
    camera.position.set(cam.tx + cam.dist * sp * Math.sin(cam.theta), (cam.ty != null ? cam.ty : 0) + cam.dist * Math.cos(cam.phi), cam.tz + cam.dist * sp * Math.cos(cam.theta));
    camera.up.set(0, 1, 0); camera.lookAt(cam.tx, ty, cam.tz);
  }

  /* dokunma */
  const ptrs = new Map(); let g2 = null, g1 = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => {
    try { el.setPointerCapture(e.pointerId); } catch (_) { } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) g1 = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; g2 = { y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), down: 0 }; g1 = null; tween = null; }
  });
  el.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && g2) {
      if (mode === 'pov') { exitPov(); mode = 'orbit'; }
      const [a, b] = [...ptrs.values()]; const y = (a.y + b.y) / 2, d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      const dy = y - g2.y; cam.phi = THREE.MathUtils.clamp(cam.phi - dy * 0.006, 0.02, 1.38); g2.down += dy;
      if (g2.down > 30 && cam.phi < 0.5) { riseK = Math.max(0.03, cam.phi / 0.5); riseHold = true; } else if (riseHold) riseHold = false;
      if (g2.d > 0) cam.dist = THREE.MathUtils.clamp(cam.dist * (g2.d / d), 4, 60);
      let da = ang - g2.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (cam.phi > 0.15 || Math.abs(da) > 0.02) cam.theta -= da;
      Object.assign(g2, { y, d, ang }); return;
    }
    if (g1) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (Math.hypot(e.clientX - g1.x, e.clientY - g1.y) > 8) g1.moved = true;
      if (!g1.moved) return;
      if (mode === 'pov') { look.yaw -= dx * 0.005; look.pitch = THREE.MathUtils.clamp(look.pitch - dy * 0.004, -1.2, 1.0); }
      else { tween = null; cam.theta -= dx * 0.006; cam.phi = THREE.MathUtils.clamp(cam.phi + dy * 0.005, 0.02, 1.38); }
    }
  });
  const up = e => {
    ptrs.delete(e.pointerId);
    if (g2 && ptrs.size < 2) { const wasDown = g2.down > 30; g2 = null; riseHold = false; if (cam.phi < 0.08 && wasDown && mode === 'orbit') { riseK = 0; api.exit(); } g1 = null; return; }
    if (g1 && !g1.moved && performance.now() - g1.t < 400) {
      const r = el.getBoundingClientRect(); const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hits = ray.intersectObjects([...men.values()].filter(m => m.g.visible).map(m => m.pick));
      if (hits.length && mode === 'pickpov') enterPov(hits[0].object.userData.man.id);
      else if (hits.length) { const id = hits[0].object.userData.man.id; focusId = focusId === id ? null : id; api.info(focusId ? 'Sarı halka bu oyuncuda · tekrar dokun: halka topu takip etsin' : 'Sarı halka topu takip ediyor'); }
      else if (mode === 'pickpov') { mode = 'orbit'; api.info('👁 Oyuncu: bakmak istediğin oyuncuya dokun'); }
    }
    g1 = null;
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.08), 4, 60); }, { passive: false });

  /* kare döngüsü */
  let on = false, last = 0, req = 0; const tmp = new Float32Array(NJ * 3), tmp2 = new Float32Array(NJ * 3);
  const prevPos = new Map();
  function tick(now) {
    if (!on) return; req = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (playing) simT += dt * speed;
    if (gestureMode && now - gestureLast > 1600) { gestureMode = false; lastPreset = gesturePref; goTo(PRESET[gesturePref](), 650); }
    const fr = api.frames(); const { st, f, seg, t } = currentState();
    if (seg && seg.i !== lastSeg) { lastSeg = seg.i; paintCourt(f); api.setActive(seg.i); api.step(seg.i, fr.length); capText = f.cap || ''; api.cap(rec ? '' : capText); }
    if (rec && playing && simT >= rec.end) stopRecord();
    if (!seg && paintedFrame !== f) paintCourt(f);
    const Lc = courtLen(st.courtType);
    const holder = st.ball?.holder;
    const ev = st.event;
    const ballXZ = st.ball ? { x: st.ball.x, y: st.ball.y } : null;
    if (!riseHold && !gestureMode && riseK < 1) riseK = Math.min(1, riseK + dt / 0.85);
    const rk = riseK * riseK * (3 - 2 * riseK);
    for (const m of men.values()) { m.g.visible = false; m.rise = Math.max(0.02, rk); m.ring.material.opacity = 0.9 * (1 - rk); m.ring.visible = rk < 0.99; m.badge.material.opacity = rk; }
    for (const tk of st.tokens) {
      const m = men.get(tk.id); if (!m) continue; m.g.visible = true;
      const pp = prevPos.get(tk.id); const sdt = Math.max(1e-3, dt * (playing ? speed : 1));
      let vx = 0, vy = 0; if (pp && playing) { vx = (tk.x - pp.x) / sdt; vy = (tk.y - pp.y) / sdt; }
      prevPos.set(tk.id, { x: tk.x, y: tk.y });
      const sp = Math.hypot(vx, vy); m.spd = (m.spd || 0) + (sp - (m.spd || 0)) * Math.min(1, dt * 8);
      const X = tk.x - 7.5, Z = tk.y - Lc / 2;
      // yön
      const faceTo = (tx, ty) => Math.atan2(tx - tk.x, ty - tk.y);
      const bk = nearestBasket(st.courtType, tk);
      let heading = m.heading; let kind = 'idle';
      const isHolder = holder === tk.id;
      if (m.spd > 0.7 && playing) heading = Math.atan2(vx, vy);
      else if (tk.team === 'off') heading = isHolder ? faceTo(bk.x, bk.y) : (ballXZ ? faceTo(ballXZ.x, ballXZ.y) : faceTo(bk.x, bk.y));
      else heading = ballXZ ? faceTo(ballXZ.x, ballXZ.y) : faceTo(7.5, Lc / 2);
      // hareket türü + el planı (top, eller, parmaklar)
      let target, plan = null;
      const evMine = ev && ev.from === tk.id && seg;
      if (evMine && (ev.type === 'shot' || ev.type === 'pass')) {
        const sec = (t - ev.w0) * seg.dur;
        if (ev.type === 'shot') {
          const layup = Math.hypot(bk.x - tk.x, bk.y - tk.y) < 2.8;
          if (layup) {
            const c = clips.layup; const ct = c.rel * c.dur + sec;
            if (ct >= 0 && ct <= c.dur) { target = sampleClip('layup', ct, tmp); kind = 'layup'; heading = faceTo(bk.x, bk.y); }
          } else {
            const u = SHOT_REL + sec / SHOT_T;
            if (u >= 0 && u <= 1.15) { plan = shotPose(Math.min(1, u), tmp); target = tmp; kind = 'shot'; heading = faceTo(bk.x, bk.y) + 0.12; m.shotU = u; }
          }
        } else {
          const to = ev.to ? st.tokens.find(x => x.id === ev.to) : null; const far = to ? Math.hypot(to.x - tk.x, to.y - tk.y) > 8.5 : false;
          const u = PASS_REL + sec / PASS_T;
          if (u >= 0 && u <= 1) { plan = passPose(u, tmp, far); target = tmp; kind = 'pass'; if (to) heading = faceTo(to.x, to.y); }
        }
      }
      // pas bekleyen: eller hedef
      const catching = ev && ev.type === 'pass' && ev.to === tk.id && seg && t >= ev.w0 - 0.12 && t < ev.w1 + 0.02;
      // elden teslim (DHO): veren topu uzatır (bir el üstte, bir el altta), alan alttan alır
      if (!target && ev?.type === 'dho' && seg) {
        if (ev.from === tk.id && t >= ev.w0 - 0.08 && t < ev.tw) { kind = 'handoff'; const r = st.tokens.find(x => x.id === ev.to); if (r) heading = faceTo(r.x, r.y); m.ph += dt; target = pose('handoff', m.ph, tmp); plan = handoffPlan(ev.u); }
        else if (ev.to === tk.id && t >= ev.w0 - 0.15 && t < ev.tw && m.spd < 3) { kind = 'receive'; const gv = st.tokens.find(x => x.id === ev.from); if (gv) heading = faceTo(gv.x, gv.y); m.ph += dt; target = pose('receive', m.ph, tmp); plan = targetPlan(1.15); }
      }
      // perdeye takılan savunmacı
      if (!target && tk.stuck) { kind = 'bump'; const sc = st.tokens.find(x => x.id === tk.stuckOn); if (sc) heading = faceTo(sc.x, sc.y); m.ph += dt * 6; target = pose('bump', m.ph, tmp); }
      if (!target) {
        if (m.spd > 0.7 && playing) {
          const slide = tk.team === 'def' && m.spd < 3.2 && ballXZ;
          if (slide) { m.ph += dt * speed * m.spd * 2.6; target = pose('slide', m.ph, tmp); kind = 'slide'; heading = faceTo(ballXZ.x, ballXZ.y); }
          else {
            m.clipT += dt * speed * (m.spd / 5.2); target = sampleClip('run', m.clipT, tmp); kind = 'run';
            if (isHolder && !st.ball.air) { m.ph += dt * speed * 9; plan = dribblePlan(m.ph, 0.5); plan.snap = true; kind = 'rundribble'; }
            else if (catching) { const to = st.tokens.find(x => x.id === ev.from); if (to) heading = faceTo(to.x, to.y); plan = targetPlan(1.25); }
          }
        } else {
          const nextLine = tk.line;
          if (isHolder && !st.ball.air) { const dribbling = (f.lines || []).some(l => l.tokenId === tk.id && l.type === 'dribble'); kind = dribbling && playing ? 'dribble' : 'hold'; }
          else if (catching) { kind = 'receive'; const gv = st.tokens.find(x => x.id === ev.from); if (gv) heading = faceTo(gv.x, gv.y); }
          else if (tk.team === 'def') kind = 'stance';
          else if (tk.screening || (nextLine && (nextLine.type === 'screen' || nextLine.type === 'pnr') && t > 0.9) || (!playing && (f.lines || []).some(l => l.type === 'screen' && l.tokenId === tk.id))) {
            kind = 'screen'; const sd = screenDir(tk.id, f, seg ? fr[seg.i - 1] : null); if (sd != null) heading = sd;
          }
          m.ph += dt * (kind === 'dribble' ? 9 : 1.5); target = pose(kind, m.ph, tmp);
          if (kind === 'hold') plan = holdPlan();
          else if (kind === 'dribble') { plan = dribblePlan(m.ph, 0.32); plan.snap = true; }
          else if (kind === 'receive') plan = targetPlan(1.28);
          else if (kind === 'screen') plan = screenPlan();
        }
      }
      m.kind = kind;
      if (kind === 'shot' && m.shotU < SHOT_REL && plan?.ball) m.relLocal = plan.ball.clone();
      m.update(target, dt, X, Z, heading, kind === 'run' || kind === 'rundribble' ? 22 : kind === 'shot' || kind === 'pass' ? 30 : 12, plan);
      if (kind === 'shot' && m.shotU < SHOT_REL && m.ballW) m.relBall = m.ballW.clone();
      if (kind === 'pass' && m.ballW) m.relBall = m.ballW.clone();
    }
    // top
    if (st.ball) {
      ball.visible = true; ballShadow.visible = true;
      const b = st.ball; let p = new THREE.Vector3(b.x - 7.5, 0.12, b.y - Lc / 2);
      const hm = b.holder && men.get(b.holder);
      if (b.air != null) {
        const u = b.air; const sm = ev && men.get(ev.from); const from = sm && sm.relBall;
        if (ev?.type === 'shot') {
          const bk = nearestBasket(st.courtType, b); const y0 = from ? from.y : 2.4;
          p.y = y0 + (RIM_H + 0.15 - y0) * u + 1.35 * Math.sin(Math.PI * u);
          if (from) { const rx = bk.x - 7.5, rz = bk.y - Lc / 2; p.x = from.x + (rx - from.x) * u; p.z = from.z + (rz - from.z) * u; }
        } else {
          const rm = ev && men.get(ev.to);
          const to = rm && rm.g.visible ? rm.jointW('LeftHand').add(rm.jointW('RightHand', new THREE.Vector3())).multiplyScalar(0.5).add(new THREE.Vector3(Math.sin(rm.heading) * 0.12, 0, Math.cos(rm.heading) * 0.12)) : null;
          if (from && to) { p.lerpVectors(from, to, u); p.y += 0.25 * Math.sin(Math.PI * u); }
          else p.y = 1.25 + 0.55 * Math.sin(Math.PI * u);
        }
      } else if (b.drop != null) { p.y = RIM_H - b.drop * (RIM_H - 0.12); p.y = Math.max(0.12, p.y); }
      else if (hm && hm.g.visible && hm.ballW) p.copy(hm.ballW);
      else if (hm && hm.g.visible) {
        if (hm.kind === 'pass' || hm.kind === 'shot' || hm.kind === 'layup' || hm.kind === 'hold' || hm.kind === 'handoff' || hm.kind === 'receive') {
          const l = hm.jointW('LeftHand'), r = hm.jointW('RightHand', new THREE.Vector3()); p.copy(l).add(r).multiplyScalar(0.5);
          const fw = new THREE.Vector3(Math.sin(hm.heading), 0, Math.cos(hm.heading)); p.addScaledVector(fw, hm.kind === 'handoff' ? 0.16 : hm.kind === 'receive' ? 0.12 : 0.1);
          if (hm.kind === 'hold') p.y = Math.max(p.y, 1.0);
        } else if (hm.kind === 'dribble' || hm.kind === 'rundribble') {
          const r = hm.jointW('RightHand'); const fw = new THREE.Vector3(Math.sin(hm.heading), 0, Math.cos(hm.heading));
          p.set(r.x, 0, r.z).addScaledVector(fw, 0.12);
          const k = 0.5 + 0.5 * Math.sin(hm.ph); p.y = 0.12 + (r.y - 0.14) * k;
        } else { const r = hm.jointW('RightHand'); p.copy(r); }
      }
      ball.position.copy(p); ball.rotation.x += dt * 6;
      ballShadow.position.set(p.x, 0.013, p.z); const sc = THREE.MathUtils.clamp(1 - p.y / 6, 0.3, 1); ballShadow.scale.set(sc, sc, 1);
    } else { ball.visible = false; ballShadow.visible = false; }
    // sarı halka: seçilen oyuncu ya da top kimdeyse
    if (st.ball?.holder) lastHolder = st.ball.holder;
    const fid = focusId && men.get(focusId)?.g.visible ? focusId : (st.ball?.holder || lastHolder);
    const fm = fid && men.get(fid);
    focusRing.visible = !!(fm && fm.g.visible && rk > 0.6 && mode !== 'pov');
    if (focusRing.visible) { focusRing.position.set(fm.root.position.x, 0.018, fm.root.position.z); const sc = 1 + 0.05 * Math.sin(now / 170); focusRing.scale.set(sc, sc, 1); }
    applyCam(dt);
    for (const h of hoops) {
      const near = mode !== 'pov' && cam.phi > 0.35 && (camera.position.z - cam.tz) * (h.userData.z - cam.tz) > 0 && Math.abs(h.userData.z - cam.tz) > 2 && Math.abs(Math.sin(cam.theta)) < 0.7;
      if (h.userData.near !== near) { h.userData.near = near; h.traverse(o => { if (o.material) { o.material.userData.op ??= o.material.opacity; o.material.transparent = true; o.material.opacity = near ? 0.18 : o.material.userData.op; o.material.depthWrite = !near; o.material.needsUpdate = true; } }); }
    }
    renderer.render(scene, camera);
    if (rec) composeRec(now, fr, seg);
  }

  function resize() {
    if (rec) return;
    const w = pane.clientWidth, h = pane.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(pane);

  return {
    show(start, pref) {
      on = true; resize();
      const f = api.frames()[api.active()];
      if (f.courtType !== courtType) buildEnv(f.courtType);
      syncMen(); buildSegs(); paintCourt(f); prevPos.clear();
      Object.assign(cam, PRESET.top()); mode = 'orbit'; exitPov();
      api.step(api.active(), api.frames().length);
      riseK = 0; riseHold = false; gestureMode = start === 'gesture'; gestureLast = performance.now(); gesturePref = pref || 'tilt';
      if (!gestureMode && start && start !== 'top' && PRESET[start]) { lastPreset = start; goTo(PRESET[start](), 900); }
      last = 0; cancelAnimationFrame(req); req = requestAnimationFrame(tick);
      refreshCap();
      api.info('Oyuncuya dokun: sarı halka · 👁 Oyuncu: onun gözünden · iki parmakla aşağı: 2D');
    },
    hide() { if (rec) stopRecord(); on = false; cancelAnimationFrame(req); playing = false; api.playing(false); api.cap?.(''); },
    // 2D'den gelen iki parmak hareketi: kamera parmağı izler, oyuncular yerden kalkar
    gestureTilt(dy) {
      if (!gestureMode) return; gestureLast = performance.now(); tween = null;
      cam.phi = THREE.MathUtils.clamp(0.02 + dy * 0.0055, 0.02, 1.25); riseK = THREE.MathUtils.clamp((cam.phi - 0.02) / 0.6, 0, 1);
    },
    gestureEnd(pref) {
      if (!gestureMode) return; gestureMode = false;
      if (cam.phi < 0.16) { riseK = 0; api.exit(); return; }
      lastPreset = pref || gesturePref; goTo(PRESET[lastPreset](), 650);
    },
    playFrom(i) {
      if (api.frames().length < 2) return;
      playing = true; api.playing(true); buildSegs(); const sg = segs.find(x => x.i === i); simT = sg ? sg.t0 : 0; lastSeg = -1; prevPos.clear();
    },
    refreshCap,
    record, stopRecord,
    recording: () => !!rec,
    refresh(force) {
      if (playing) { playing = false; api.playing(false); }
      simT = 0; prevPos.clear();
      const f = api.frames()[api.active()];
      if (f.courtType !== courtType) buildEnv(f.courtType);
      syncMen(force); buildSegs(); paintCourt(f); lastSeg = -1;
      if (!playing) api.step(api.active(), api.frames().length);
      refreshCap();
    },
    resize,
    setCam,
    togglePlay() {
      if (api.frames().length < 2) { api.info('Oynatmak için en az 2 adım gerekli'); return; }
      playing = !playing; api.playing(playing);
      if (playing) { const tot = buildSegs(); const s = segs.find(x => x.i === api.active()); simT = s ? s.t0 : 0; lastSeg = -1; prevPos.clear(); }
      else { lastSeg = -1; paintCourt(api.frames()[api.active()]); refreshCap(); }
    },
    setSpeed(v) { speed = v; },
    debugCam(o) { tween = null; mode = 'orbit'; cam.ty = null; Object.assign(cam, o); },
    debugSeek(t) { buildSegs(); playing = true; api.playing(true); simT = t; },
    _api: api, _segs: () => segs,
    debug() { return { on, playing, simT, segs: segs.map(x => [x.i, +x.t0.toFixed(2), +x.dur.toFixed(2)]), lastSeg, men: men.size, active: api.active(), nframes: api.frames().length }; }
  };
}
