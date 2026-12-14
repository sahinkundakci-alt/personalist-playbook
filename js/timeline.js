// Adımlar arası hareket hesabı: hem 2D animasyon hem 3D görünüm bunu kullanır.
import { nearestBasket, RIM_Y } from './court.js';

export const MOVE_TYPES = ['cut', 'dribble', 'screen', 'pnr', 'dho'];
export const ease = t => t * t * (3 - 2 * t);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function pathLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i], pts[i - 1]); return L; }
export function pathAt(pts, u) {
  if (!pts.length) return { x: 0, y: 0 };
  if (pts.length === 1 || u <= 0) return { x: pts[0].x, y: pts[0].y };
  let want = pathLen(pts) * Math.min(1, u);
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i], pts[i - 1]);
    if (want <= d && d > 0) { const k = want / d; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k }; }
    want -= d;
  }
  const e = pts[pts.length - 1]; return { x: e.x, y: e.y };
}

export function holderOf(frame) {
  const b = frame.ball; if (!b) return null;
  if (b.holder) { const t = frame.tokens.find(t => t.id === b.holder); if (t) return t; }
  if (b.free) return null;
  let best = null, bd = 1.1;
  for (const t of frame.tokens) { const d = dist(t, b); if (d < bd) { bd = d; best = t; } }
  return best;
}
export const moveLine = (frame, id) => (frame.lines || []).find(l => l.tokenId === id && MOVE_TYPES.includes(l.type));
export function ballLine(frame, type) {
  const h = holderOf(frame);
  return (frame.lines || []).find(l => l.type === type && (l.tokenId ? (h && l.tokenId === h.id) : (frame.ball && dist(l.points[0], h || frame.ball) < 1.6)));
}

function nearestToken(tokens, p, max) {
  let best = null, bd = max;
  for (const t of tokens) { const d = dist(t, p); if (d < bd) { bd = d; best = t; } }
  return best;
}

// Elden teslim (hand-off): alıcı çizimde kaydedilir; yoksa çizgi sonuna en yakın takım arkadaşı
export function dhoReceiver(frame, l, h) {
  if (l.to) { const t = frame.tokens.find(x => x.id === l.to); if (t) return t; }
  const e = l.points[l.points.length - 1];
  return nearestToken(frame.tokens.filter(t => t.id !== (h && h.id) && (!h || t.team === h.team)), e, 2.2);
}

// Perde noktaları: önceki adımda perde koyup bu adımda duran oyuncular + bu adımda perdeye varanlar
function screenPoints(fA, fPrev) {
  const out = [];
  if (fPrev) for (const l of fPrev.lines || []) {
    if (l.type !== 'screen' || !l.tokenId) continue;
    const t = fA.tokens.find(x => x.id === l.tokenId); if (!t || moveLine(fA, t.id)) continue;
    out.push({ x: t.x, y: t.y, id: t.id, from: 0 });
  }
  for (const l of fA.lines || []) if (l.type === 'screen' && l.tokenId) { const e = l.points[l.points.length - 1]; out.push({ x: e.x, y: e.y, id: l.tokenId, from: 0.55 }); }
  return out;
}
// Savunmacının yolu perdeden geçiyorsa: perdeye çarpar, kısa süre takılır, sonra devam eder
function stuckPlan(pts, scr) {
  let best = null;
  for (const s of scr) for (let i = 0; i <= 50; i++) {
    const u = i / 50, q = pathAt(pts, u), d = dist(q, s);
    if (d < 0.85 && u >= s.from && u > 0.08 && u < 0.97 && (!best || d < best.d)) best = { u, d, s };
  }
  return best;
}

// Akıllı sonraki adım: çizgilere göre oyuncuları ve topu taşır
export function smartNext(frame, courtType) {
  const tokens = frame.tokens.map(t => ({ ...t }));
  for (const t of tokens) {
    const l = moveLine(frame, t.id);
    if (l) { const e = l.points[l.points.length - 1]; t.x = e.x; t.y = e.y; }
  }
  let ball = frame.ball ? { ...frame.ball } : null;
  const h = holderOf(frame);
  const pass = ballLine(frame, 'pass'), shot = ballLine(frame, 'shoot');
  const dho = h ? (frame.lines || []).find(l => l.type === 'dho' && l.tokenId === h.id) : null;
  if (dho) {
    const rec = dhoReceiver(frame, dho, h);
    const nt = rec && tokens.find(t => t.id === rec.id);
    ball = nt ? { x: nt.x, y: nt.y, holder: nt.id } : { ...ball };
  } else if (pass) {
    const e = pass.points[pass.points.length - 1];
    const rec = nearestToken(tokens.filter(t => !h || t.id !== h.id), e, 2);
    ball = rec ? { x: rec.x, y: rec.y, holder: rec.id } : { x: e.x, y: e.y, holder: null, free: true };
  } else if (shot) {
    const b = nearestBasket(courtType, shot.points[shot.points.length - 1]);
    ball = { x: b.x, y: b.y + (b.dir || 1) * 0.6, holder: null, free: true };
  } else if (h) {
    const nt = tokens.find(t => t.id === h.id);
    ball = { x: nt.x, y: nt.y, holder: h.id };
  }
  return { courtType: frame.courtType, tokens, ball, lines: [] };
}

// fA -> fB arası t (0..1) anındaki durum
export function stateAt(fA, fB, t, courtType, fPrev) {
  fB = fB || fA;
  const k = ease(Math.max(0, Math.min(1, t)));
  const scr = fB !== fA ? screenPoints(fA, fPrev) : [];
  const tokens = fA.tokens.map((a, idx) => {
    const b = fB.tokens.find(x => x.id === a.id) || a;
    const l = moveLine(fA, a.id);
    let p, stuck = false, screener = null;
    if (l && fB !== fA) {
      let kk = k;
      if (a.team === 'def' && scr.length) {
        const sp = stuckPlan(l.points, scr.filter(s => s.id !== a.id));
        if (sp) {
          const S = 0.3, A = sp.u * (1 - S);
          if (k < A) kk = k * sp.u / A; else if (k < A + S) { kk = sp.u; stuck = true; screener = sp.s.id; } else kk = sp.u + (k - A - S) / (1 - A - S) * (1 - sp.u);
        }
      }
      const q = pathAt(l.points, kk); const e = l.points[l.points.length - 1];
      p = { x: q.x + (b.x - e.x) * kk, y: q.y + (b.y - e.y) * kk };
      if (stuck) { const s = scr.find(x => x.id === screener); const d = dist(p, s); if (d < 0.6 && d > 1e-3) { p.x = s.x + (p.x - s.x) * 0.6 / d; p.y = s.y + (p.y - s.y) * 0.6 / d; } }
    } else p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    const scrMe = scr.find(s => s.id === a.id && k >= s.from);
    return { id: a.id, team: a.team, num: a.num, x: p.x, y: p.y, lineType: l ? l.type : null, line: l || null, stuck, stuckOn: screener, screening: !!scrMe };
  });
  // yeni eklenen oyuncular (B'de var A'da yok)
  if (fB !== fA) for (const b of fB.tokens) if (!fA.tokens.find(a => a.id === b.id)) tokens.push({ ...b, appear: k });
  const hA = holderOf(fA), hB = holderOf(fB);
  const pos = id => tokens.find(x => x.id === id);
  let ball = null, event = null;
  const dho = fB !== fA && hA ? (fA.lines || []).find(l => l.type === 'dho' && l.tokenId === hA.id) : null;
  const dRec = dho ? dhoReceiver(fA, dho, hA) : null;
  if (dho && dRec) {
    const TW = 0.7; const hid = t < TW ? hA.id : dRec.id; const p = pos(hid);
    ball = { x: p.x, y: p.y, holder: hid, air: null };
    event = { type: 'dho', from: hA.id, to: dRec.id, w0: 0.48, w1: 0.86, tw: TW, u: Math.max(0, Math.min(1, (t - 0.48) / 0.38)) };
  } else if (fA.ball || fB.ball) {
    const pass = fB !== fA ? ballLine(fA, 'pass') : null;
    const shot = fB !== fA ? ballLine(fA, 'shoot') : null;
    if (pass || shot) {
      const L = pass || shot;
      const w0 = pass ? 0.22 : 0.42, w1 = pass ? 0.62 : 0.84;
      const from = hA ? pos(hA.id) : (fA.ball || L.points[0]);
      let to;
      if (pass) to = hB ? pos(hB.id) : L.points[L.points.length - 1];
      else { const bk = nearestBasket(courtType, L.points[L.points.length - 1]); to = { x: bk.x, y: bk.y }; }
      event = { type: pass ? 'pass' : 'shot', from: hA ? hA.id : null, to: pass && hB ? hB.id : null, w0, w1 };
      if (t < w0) ball = { x: from.x, y: from.y, holder: hA ? hA.id : null, air: null };
      else if (t < w1) {
        const u = (t - w0) / (w1 - w0);
        const pts = L.points.slice(); pts[0] = { x: from.x, y: from.y }; pts[pts.length - 1] = { x: to.x, y: to.y };
        const q = pathAt(pts, u);
        ball = { x: q.x, y: q.y, holder: null, air: u };
      } else if (pass) ball = { x: to.x, y: to.y, holder: hB ? hB.id : null, air: null };
      else {
        const bk = nearestBasket(courtType, to); const u = Math.min(1, (t - w1) / 0.15);
        ball = { x: bk.x, y: bk.y, holder: null, air: null, drop: u };
      }
      event.u = Math.max(0, Math.min(1, (t - w0) / (w1 - w0)));
    } else if (hB && (!hA || hA.id === hB.id)) {
      const p = pos(hB.id); ball = { x: p.x, y: p.y, holder: hB.id, air: null };
    } else {
      const a = fA.ball || fB.ball, b = fB.ball || a;
      ball = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, holder: null, air: null, free: true };
    }
  }
  return { tokens, ball, event, courtType };
}

export const RIM_HEIGHT = 3.05;
export { RIM_Y };
