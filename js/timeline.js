// Adımlar arası hareket hesabı: hem 2D animasyon hem 3D görünüm bunu kullanır.
import { nearestBasket, RIM_Y } from './court.js';

export const MOVE_TYPES = ['cut', 'dribble', 'screen', 'pnr'];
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
  if (pass) {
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
export function stateAt(fA, fB, t, courtType) {
  fB = fB || fA;
  const k = ease(Math.max(0, Math.min(1, t)));
  const tokens = fA.tokens.map((a, idx) => {
    const b = fB.tokens.find(x => x.id === a.id) || a;
    const l = moveLine(fA, a.id);
    let p;
    if (l && fB !== fA) {
      const q = pathAt(l.points, k); const e = l.points[l.points.length - 1];
      p = { x: q.x + (b.x - e.x) * k, y: q.y + (b.y - e.y) * k };
    } else p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    return { id: a.id, team: a.team, num: a.num, x: p.x, y: p.y, lineType: l ? l.type : null, line: l || null };
  });
  // yeni eklenen oyuncular (B'de var A'da yok)
  if (fB !== fA) for (const b of fB.tokens) if (!fA.tokens.find(a => a.id === b.id)) tokens.push({ ...b, appear: k });
  const hA = holderOf(fA), hB = holderOf(fB);
  const pos = id => tokens.find(x => x.id === id);
  let ball = null, event = null;
  if (fA.ball || fB.ball) {
    const pass = fB !== fA ? ballLine(fA, 'pass') : null;
    const shot = fB !== fA ? ballLine(fA, 'shoot') : null;
    if (pass || shot) {
      const L = pass || shot;
      const w0 = pass ? 0.18 : 0.3, w1 = pass ? 0.62 : 0.78;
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
