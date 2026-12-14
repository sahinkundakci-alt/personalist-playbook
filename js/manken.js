// Personalist mankeni (Personalist PRO ile aynı figür): deri-iskelet örgü, forma, ayakkabı, numara.
// Kemikler bizim eklem konumlarımızdan (Motifect iskeleti) her karede hesaplanır.
import * as THREE from '../vendor/three.module.min.js';

let DATA = null, loading = null;
export function mankenReady() { return !!DATA; }
export function loadManken(base = './data/') {
  if (DATA) return Promise.resolve(DATA);
  if (loading) return loading;
  loading = (async () => {
    const [meta, bin] = await Promise.all([
      fetch(base + 'manken.json').then(r => { if (!r.ok) throw new Error('manken.json'); return r.json(); }),
      fetch(base + 'manken.bin').then(r => { if (!r.ok) throw new Error('manken.bin'); return r.arrayBuffer(); })
        .catch(() => fetch(base + 'manken_bin.json').then(r => r.json()).then(j => Uint8Array.from(atob(j.b64), c => c.charCodeAt(0)).buffer))
    ]);
    const o = meta.off, n = meta.n, cn = meta.cn;
    const i16 = (k, len) => new Int16Array(bin, o[k], len), i8 = (k, len) => new Int8Array(bin, o[k], len), u8 = (k, len) => new Uint8Array(bin, o[k], len), u16 = (k, len) => new Uint16Array(bin, o[k], len);
    const f3 = (a, sc) => { const f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = a[i] * sc; return f; };
    // gövde
    const g = new THREE.BufferGeometry();
    const pos = f3(i16('pos', n * 3), 0.001);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(f3(i8('nrm', n * 3), 1 / 127), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(u16('uv', n * 2), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(u8('si', n * 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(u8('sw', n * 4), 4, true));
    const band = u8('band', n), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = band[i] ? 0.30 : 0.085; col[i * 3] = v; col[i * 3 + 1] = v * 1.02; col[i * 3 + 2] = v * 1.08; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(u16('idx', meta.ni), 1));
    meta.groups.forEach(([s, c], k) => { if (c) g.addGroup(s, c, k); });
    // forma
    const c = new THREE.BufferGeometry();
    const cpos = f3(i16('cpos', cn * 3), 0.001);
    c.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
    c.setAttribute('normal', new THREE.BufferAttribute(f3(i8('cnrm', cn * 3), 1 / 127), 3));
    c.setAttribute('skinIndex', new THREE.BufferAttribute(u8('csi', cn * 4), 4));
    c.setAttribute('skinWeight', new THREE.BufferAttribute(u8('csw', cn * 4), 4, true));
    c.setAttribute('hm', new THREE.BufferAttribute(f3(i16('chm', cn), 0.01), 1));
    c.setAttribute('ck', new THREE.BufferAttribute(f3(u8('ckind', cn), 1), 1));
    c.setIndex(new THREE.BufferAttribute(u16('cidx', meta.cni), 1));
    // forma üstünde numara yeri: sırt ve göğüs (dinlenme konumunda)
    let zb = 9, zf = -9, xs = 0;
    for (let i = 0; i < cn; i++) { const x = cpos[i * 3], y = cpos[i * 3 + 1], z = cpos[i * 3 + 2]; if (Math.abs(x) < 0.05 && y > 1.22 && y < 1.34) { if (z < zb) zb = z; if (z > zf) zf = z; xs++; } }
    const tex = await new Promise(res => { const t = new THREE.TextureLoader().load(base + 'manken.jpg', () => res(t), undefined, () => res(null)); });
    if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
    const R = {}; for (const b of meta.bones) R[b] = new THREE.Vector3(...meta.rest[b]);
    const mats = {
      suit: new THREE.MeshStandardMaterial({ map: tex, color: tex ? 0xffffff : 0x1d1f24, roughness: 0.72, metalness: 0.0 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x26272b, roughness: 0.6 }),
      mark: new THREE.MeshStandardMaterial({ color: 0x9aa2ac, roughness: 0.4 }),
      shoe: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.55 })
    };
    DATA = { meta, body: g, cloth: c, R, mats, back: { y: 1.26, z: zb - 0.014 }, front: { y: 1.3, z: zf + 0.012 } };
    return DATA;
  })().catch(e => { console.warn('manken yüklenemedi', e); loading = null; throw e; });
  return loading;
}

/* ten rengi: açık–buğday tonları, numaraya göre hafif farklı */
const TONES = [0xe3b48f, 0xd9a47c, 0xeac2a0, 0xcf9a72, 0xe0ac86];
const skinCache = new Map();
function skinMat(label) {
  const n = parseInt(String(label).replace(/\D/g, ''), 10) || 0, c = TONES[n % TONES.length];
  if (!skinCache.has(c)) skinCache.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.66, metalness: 0 }));
  return skinCache.get(c);
}

/* forma malzemesi: takım rengi, etek/kol kenarında şerit, şort bir ton koyu */
const clothCache = new Map();
function clothMat(color) {
  if (clothCache.has(color)) return clothCache.get(color);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.62, side: THREE.DoubleSide });
  const lum = new THREE.Color(color).getHSL({}).l;
  m.onBeforeCompile = sh => {
    sh.uniforms.uTrim = { value: lum > 0.55 ? 0.62 : 1.0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float hm; attribute float ck; varying float vHm; varying float vCk;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHm = hm; vCk = ck;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHm; varying float vCk; uniform float uTrim;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vHm < 0.0) discard;
      vec3 base = diffuseColor.rgb * (vCk > 1.5 ? 0.86 : 1.0);
      vec3 trim = uTrim < 0.9 ? base * uTrim : min(base + vec3(0.32), vec3(1.0));
      base = mix(base, trim, 1.0 - smoothstep(0.9, 1.25, vHm));
      base *= 1.0 - 0.2 * (1.0 - smoothstep(0.0, 0.3, vHm));
      diffuseColor.rgb = base;`);
  };
  m.customProgramCacheKey = () => 'cloth' + (lum > 0.55 ? 'L' : 'D');
  clothCache.set(color, m); return m;
}

function numberTex(label, color) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  const lum = new THREE.Color(color).getHSL({}).l; const ink = lum > 0.6 ? '#111827' : '#ffffff', edge = lum > 0.6 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.35)';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 24px "Barlow Condensed", sans-serif'; g.fillStyle = ink; g.globalAlpha = 0.92; g.fillText('PERSONALIST', 128, 26); g.globalAlpha = 1;
  g.font = '800 200px "Barlow Condensed", sans-serif'; g.lineWidth = 12; g.strokeStyle = edge; g.strokeText(label, 128, 150); g.fillStyle = ink; g.fillText(label, 128, 150);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _s = new THREE.Matrix4(), _t = new THREE.Matrix4();
function basis(out, y, ref) {   // y ekseni = segment, x = referansın dik bileşeni
  _y.copy(y).normalize(); _x.copy(ref).addScaledVector(_y, -ref.dot(_y));
  if (_x.lengthSq() < 1e-6) { _x.set(1, 0, 0).addScaledVector(_y, -_y.x); }
  _x.normalize(); _z.crossVectors(_x, _y).normalize(); return out.makeBasis(_x, _y, _z);
}

// Kemik eşlemesi: [mixamo kemiği, bizim başlangıç eklemi, bizim bitiş eklemi, mixamo başlangıç, mixamo bitiş, referans, ölçek]
// Gövde kemikleri ('T') bizim omurga çizgimiz üzerinde, Mixamo'daki yüksekliklerine göre yerleşir.
function boneMap() {
  const L = [
    ['Hips', 'T', null, 'Hips', null, 'hipLat', 1],
    ['Spine', 'T', null, 'Spine', null, 'hipLat', 1],
    ['Spine1', 'T', null, 'Spine1', null, 'shLat', 1],
    ['Spine2', 'T', null, 'Spine2', null, 'shLat', 1],
    ['Neck', 'Neck1', 'Head', 'Neck', 'Head', 'shLat', 'neck'],
    ['Head', 'H', 'HeadEnd', 'Head', 'HeadTop_End', 'eyeLat', 0],
    ['HeadTop_End', 'H', 'HeadEnd', 'Head', 'HeadTop_End', 'eyeLat', 0]
  ];
  // bizim "Left" (+x) = verideki "Right" (+x): konuma göre eşlenir
  for (const [our, mx] of [['Left', 'Right'], ['Right', 'Left']]) {
    L.push([mx + 'Shoulder', 'T', null, 'Spine2', null, 'shLat', 1]);
    L.push([mx + 'Arm', our + 'Arm', our + 'ForeArm', mx + 'Arm', mx + 'ForeArm', 'fwdArm', 1]);
    L.push([mx + 'ForeArm', our + 'ForeArm', our + 'Hand', mx + 'ForeArm', mx + 'Hand', 'fwdArm', 1]);
    L.push([mx + 'Hand', our + 'Hand', our + 'HandMiddleEnd', mx + 'Hand', mx + 'HandMiddle4', 'fwdArm', 0]);
    L.push([mx + 'UpLeg', our + 'Leg', our + 'Shin', mx + 'UpLeg', mx + 'Leg', 'hipLat', 1]);
    L.push([mx + 'Leg', our + 'Shin', our + 'Foot', mx + 'Leg', mx + 'Foot', 'hipLat', 1]);
    L.push([mx + 'Foot', our + 'Foot', our + 'ToeBase', mx + 'Foot', mx + 'ToeBase', 'hipLat', 0]);
    L.push([mx + 'ToeBase', our + 'ToeBase', our + 'ToeEnd', mx + 'ToeBase', mx + 'Toe_End', 'hipLat', 0]);
    L.push([mx + 'Toe_End', our + 'ToeBase', our + 'ToeEnd', mx + 'ToeBase', mx + 'Toe_End', 'hipLat', 0]);
  }
  return L;
}
const NECK_K = 1.35;
// Tutuş kalıpları (derece): c = parmak eklemleri (taban, orta, uç), sp = parmak açıklığı, to = başparmak karşıtlığı, tc = başparmak kıvrımı
// Personalist PRO'daki W / Geçiş / T / T-bırakış / Serbest kalıplarının sahaya uyarlanmış hali
export const GRIPS = {
  relax: { c: [16, 24, 14], sp: 2, to: 12, tc: [8, 14, 8] },
  ball: { c: [18, 22, 13], sp: 10, to: -6, tc: [4, 6, 4] },      // W: top iki elde
  shoot: { c: [14, 18, 10], sp: 11, to: -8, tc: [4, 4, 2] },     // T: top parmak yastıklarında
  flick: { c: [30, 34, 18], sp: 7, to: 6, tc: [10, 14, 10] },    // bırakış sonrası: parmaklar potaya, bilek kırık
  target: { c: [5, 7, 4], sp: 13, to: -14, tc: [0, 2, 0] },      // pas bekleme: açık el
  push: { c: [10, 14, 8], sp: 13, to: 0, tc: [4, 6, 4] },        // dripling: parmak içleriyle itiş
  fist: { c: [80, 90, 60], sp: 0, to: 38, tc: [22, 40, 30] }     // perde: yumruk, kollar göğüste
};
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
// çizgi üzerinde yay uzunluğuna göre nokta
function polyAt(pts, f, out) {
  let tot = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = pts[i].distanceTo(pts[i - 1]); seg.push(d); tot += d; }
  let want = Math.max(0, Math.min(1, f)) * tot;
  for (let i = 1; i < pts.length; i++) { if (want <= seg[i - 1] || i === pts.length - 1) return out.lerpVectors(pts[i - 1], pts[i], seg[i - 1] > 0 ? Math.min(1, want / seg[i - 1]) : 0); want -= seg[i - 1]; }
  return out.copy(pts[pts.length - 1]);
}
function polyLen(pts) { let t = 0; for (let i = 1; i < pts.length; i++) t += pts[i].distanceTo(pts[i - 1]); return t; }

export class SkinFigure {
  constructor(color, label, JI) {
    const D = DATA; this.JI = JI;
    const bones = D.meta.bones.map(() => new THREE.Bone());
    this.skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
    const mk = (geo, mat) => { const m = new THREE.SkinnedMesh(geo, mat); m.bindMode = 'detached'; m.bind(this.skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = false; return m; };
    const skin = skinMat(label);
    this.body = mk(D.body, [skin, skin, D.mats.mark, D.mats.shoe]);
    this.cloth = mk(D.cloth, clothMat(color));
    this.g = new THREE.Group(); this.g.add(this.body, this.cloth);
    this.numTex = numberTex(label, color);
    const nm = new THREE.MeshBasicMaterial({ map: this.numTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.numBack = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.27), nm); this.numFront = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), nm);
    for (const p of [this.numBack, this.numFront]) { p.matrixAutoUpdate = false; this.g.add(p); }
    const bi = Object.fromEntries(D.meta.bones.map((b, i) => [b, i]));
    const R = D.R;
    // Mixamo omurga çizgisi: kalça eklemlerinin ortası → kemikler → boyun
    this.mPoly = [R.LeftUpLeg.clone().add(R.RightUpLeg).multiplyScalar(0.5), R.Hips, R.Spine, R.Spine1, R.Spine2, R.Neck];
    this.mLen = polyLen(this.mPoly);
    const fOf = v => { let best = 0, bd = 9; for (let k = 0; k <= 200; k++) { const p = polyAt(this.mPoly, k / 200, _v); const d = p.distanceTo(v); if (d < bd) { bd = d; best = k / 200; } } return best; };
    this.map = boneMap().filter(r => bi[r[0]] !== undefined).map(r => {
      const e = { i: bi[r[0]], name: r[0], kind: r[1] === 'T' ? 'T' : r[1] === 'H' ? 'H' : 'J', a: JI[r[1]], b: JI[r[2]], ra: R[r[3]], rb: r[4] ? R[r[4]] : null, ref: r[5], sc: r[6] };
      if (e.kind === 'T') { e.f = fOf(R[r[3]]); e.rd = polyAt(this.mPoly, Math.min(1, e.f + 0.1), new THREE.Vector3()).sub(polyAt(this.mPoly, Math.max(0, e.f - 0.1), new THREE.Vector3())); }
      if (e.kind === 'H') e.a = JI.Neck1;
      return e;
    });
    this.restRot = this.map.map(r => { const m = new THREE.Matrix4(); if (r.kind === 'T') _v.copy(r.rd); else _v.subVectors(r.rb, r.ra); basis(m, _v, RREF[r.ref]); return m.transpose(); });
    this.headOff = R.Head.distanceTo(R.Neck) * NECK_K;
    // eller: dinlenmede avuç aşağı (-y), parmaklar kol boyunca
    this.hands = {};
    for (const [our, mx] of [['Left', 'Right'], ['Right', 'Left']]) {
      const H = R[mx + 'Hand'], dir = R[mx + 'HandMiddle4'].clone().sub(H).normalize(), palm = new THREE.Vector3(0, -1, 0);
      const restRot = new THREE.Matrix4(); basis(restRot, dir, palm); restRot.transpose();
      const side = palm.clone().cross(dir);   // avuç × parmak: açıklık yönü
      const chains = [];
      for (const F of [...FINGERS, 'Thumb']) {
        const ids = [1, 2, 3, 4].map(k => bi[mx + 'Hand' + F + k]); if (ids.some(x => x === undefined)) continue;
        const piv = [1, 2, 3, 4].map(k => R[mx + 'Hand' + F + k]);
        const fd = piv[3].clone().sub(piv[0]).normalize();
        const axis = fd.clone().cross(palm).normalize();      // kıvrım: parmak avuca doğru
        const off = piv[0].clone().sub(R[mx + 'HandMiddle1']).dot(side);
        const spSign = F === 'Middle' ? 0.25 : Math.sign(off) * (F === 'Index' ? 1 : F === 'Ring' ? 0.55 : 1.15);
        let oppSign = 1; if (F === 'Thumb') { const t = dir.clone().cross(fd); oppSign = t.dot(palm) > 0 ? 1 : -1; }
        chains.push({ F, ids, piv, axis, spSign, oppSign });
      }
      this.hands[our] = { mx, H, dir, palm, restRot, side, chains, iHand: bi[mx + 'Hand'], cur: null };
    }
    this.mats = []; this.spine2 = new THREE.Matrix4();
  }
  dispose() { this.numTex.dispose(); this.numBack.material.dispose(); this.numBack.geometry.dispose(); this.numFront.geometry.dispose(); }
  // W: dünya eklemleri (Float32Array, JI düzeninde), k: yükselme (0..1), root: ayak noktası
  update(W, k = 1, rx = 0, rz = 0, hx = null, dt = 0.016) {
    const J = i => _w.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]);
    const JI = this.JI, P = n => new THREE.Vector3(W[JI[n] * 3], W[JI[n] * 3 + 1], W[JI[n] * 3 + 2]);
    const up = P('Neck1').sub(P('Spine1')).normalize();
    const shLat = P('LeftArm').sub(P('RightArm')), hipLat = P('LeftLeg').sub(P('RightLeg'));
    const fwd = new THREE.Vector3().crossVectors(shLat.clone().normalize(), up).normalize();
    const eye = P('LeftEye').add(P('RightEye')).multiplyScalar(0.5).sub(P('Head'));
    const headUp = P('HeadEnd').sub(P('Head')).normalize();
    const eyeLat = new THREE.Vector3().crossVectors(headUp, eye).normalize();
    const refs = { shLat, hipLat, eyeLat, fwdArm: fwd.clone().addScaledVector(up, -0.35) };
    const pre = k < 0.999 ? _t.makeTranslation(rx, 0, rz).multiply(_s.makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-rx, 0, -rz)) : null;
    const bones = this.skel.bones;
    const hipMid = P('LeftLeg').add(P('RightLeg')).multiplyScalar(0.5);
    const poly = [hipMid, P('Spine1'), P('Spine2'), P('Chest'), P('Neck1')];
    const tk = Math.min(1.15, Math.max(0.85, polyLen(poly) / this.mLen));
    const neckDir = P('Head').sub(P('Neck1')).normalize();
    for (let q = 0; q < this.map.length; q++) {
      const r = this.map[q]; let a, sy = 1;
      if (r.kind === 'T') {
        a = polyAt(poly, r.f, new THREE.Vector3());
        _v.copy(polyAt(poly, Math.min(1, r.f + 0.1), new THREE.Vector3())).sub(polyAt(poly, Math.max(0, r.f - 0.1), new THREE.Vector3()));
        sy = tk;
      } else if (r.kind === 'H') {
        a = P('Neck1').addScaledVector(neckDir, this.headOff);
        _v.set(W[r.b * 3], W[r.b * 3 + 1], W[r.b * 3 + 2]).sub(P('Head'));
      } else {
        a = J(r.a).clone(); _v.set(W[r.b * 3], W[r.b * 3 + 1], W[r.b * 3 + 2]).sub(a);
        if (r.sc === 'neck') sy = NECK_K;
        else if (r.sc) { sy = _v.length() / r.ra.distanceTo(r.rb); sy = Math.min(1.25, Math.max(0.8, sy)); }
      }
      basis(_r, _v, refs[r.ref]);
      const M = bones[r.i].matrixWorld;
      M.makeTranslation(a.x, a.y, a.z).multiply(_r).multiply(_s.makeScale(1, sy, 1)).multiply(this.restRot[q]).multiply(_m.makeTranslation(-r.ra.x, -r.ra.y, -r.ra.z));
      if (pre) M.premultiply(pre);
      if (r.i === this.iSpine2 || (this.iSpine2 === undefined && DATA.meta.bones[r.i] === 'Spine2')) { this.iSpine2 = r.i; this.spine2.copy(M); }
    }
    // eller ve parmaklar
    for (const side of ['Left', 'Right']) this.posHand(side, W, hx && hx[side], pre, dt);
    const D = DATA;
    this.numBack.matrix.copy(this.spine2).multiply(_m.makeTranslation(0, D.back.y, D.back.z)).multiply(_r.makeRotationY(Math.PI)); this.numBack.matrixWorldNeedsUpdate = true;
    this.numFront.matrix.copy(this.spine2).multiply(_m.makeTranslation(0, D.front.y, D.front.z)); this.numFront.matrixWorldNeedsUpdate = true;
  }
}
const _q1 = new THREE.Matrix4(), _q2 = new THREE.Matrix4(), _q3 = new THREE.Matrix4();
SkinFigure.prototype.posHand = function (side, W, h, pre, dt) {
  const H = this.hands[side]; const bones = this.skel.bones; const JI = this.JI;
  const M = bones[H.iHand].matrixWorld;
  if (h) {  // el yönü planla verilir: parmak doğrultusu + avuç içi
    const w = new THREE.Vector3(W[JI[side + 'Hand'] * 3], W[JI[side + 'Hand'] * 3 + 1], W[JI[side + 'Hand'] * 3 + 2]);
    basis(_r, h.f, h.palm);
    M.makeTranslation(w.x, w.y, w.z).multiply(_r).multiply(H.restRot).multiply(_m.makeTranslation(-H.H.x, -H.H.y, -H.H.z));
    if (pre) M.premultiply(pre);
  }
  // tutuş: kıvrımlar yumuşak geçiş
  const g = GRIPS[(h && h.grip) || 'relax'] || GRIPS.relax;
  const tgt = [g.c[0], g.c[1], g.c[2], g.sp, g.to, g.tc[0], g.tc[1], g.tc[2]];
  if (!H.cur) H.cur = tgt.slice(); else { const kk = 1 - Math.exp(-dt * 14); for (let i = 0; i < tgt.length; i++) H.cur[i] += (tgt[i] - H.cur[i]) * kk; }
  const c = H.cur, D2R = Math.PI / 180;
  for (const ch of H.chains) {
    const th = ch.F === 'Thumb';
    const ang = th ? [c[5], c[6], c[7]] : [c[0], c[1], c[2]];
    const Lm = _q1.identity();
    for (let k = 0; k < 4; k++) {
      if (k < 3) {
        const p = ch.piv[k];
        _q2.makeTranslation(p.x, p.y, p.z);
        if (k === 0) {
          if (th) _q2.multiply(_q3.makeRotationAxis(H.dir, ch.oppSign * c[4] * D2R));
          else _q2.multiply(_q3.makeRotationAxis(H.palm, ch.spSign * c[3] * D2R));
        }
        _q2.multiply(_q3.makeRotationAxis(ch.axis, ang[k] * D2R)).multiply(_q3.makeTranslation(-p.x, -p.y, -p.z));
        Lm.multiply(_q2);
      }
      bones[ch.ids[k]].matrixWorld.copy(M).multiply(Lm);
    }
  }
};
const RREF = { shLat: new THREE.Vector3(1, 0, 0), hipLat: new THREE.Vector3(1, 0, 0), eyeLat: new THREE.Vector3(1, 0, 0), fwdArm: new THREE.Vector3(0, -0.35, 1) };
