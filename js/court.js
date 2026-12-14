// Saha geometrisi (FIBA, metre). Koordinat: x 0..15 soldan sağa, y 0..L üst dip çizgiden aşağı.
export const CW = 15;
export const courtLen = t => (t === 'full' ? 28 : 14);
export const RIM_Y = 1.575;

export function baskets(type) {
  const L = courtLen(type);
  const b = [{ x: 7.5, y: RIM_Y, dir: 1 }];
  if (type === 'full') b.push({ x: 7.5, y: L - RIM_Y, dir: -1 });
  return b;
}
export function nearestBasket(type, p) {
  let best = null, bd = 1e9;
  for (const b of baskets(type)) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < bd) { bd = d; best = b; } }
  return best;
}

export function layout(W, H, type, margin = 14) {
  const L = courtLen(type);
  const s = Math.min((W - 2 * margin) / CW, (H - 2 * margin) / L);
  return { s, ox: (W - CW * s) / 2, oy: (H - L * s) / 2, L, W, H };
}
export const toPx = (lay, p) => ({ x: lay.ox + p.x * lay.s, y: lay.oy + p.y * lay.s });
export const toM = (lay, p) => ({ x: (p.x - lay.ox) / lay.s, y: (p.y - lay.oy) / lay.s });

// Parke dokusu (önbellekli)
const floorCache = new Map();
function rand(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function parquet(w, h, plank) {
  const key = w + 'x' + h + 'x' + Math.round(plank * 10);
  if (floorCache.has(key)) return floorCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const r = rand(7);
  g.fillStyle = '#d9a46a'; g.fillRect(0, 0, w, h);
  const pw = Math.max(3, plank);
  for (let x = 0; x < w; x += pw) {
    let y = -r() * 200;
    while (y < h) {
      const len = 60 + r() * 160; const l = 58 + r() * 12;
      g.fillStyle = `hsl(${30 + r() * 6},${52 + r() * 10}%,${l}%)`;
      g.fillRect(x, y, pw - 0.6, len);
      g.fillStyle = 'rgba(120,70,30,0.18)'; g.fillRect(x, y + len - 1, pw, 1);
      y += len;
    }
  }
  const sh = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
  sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(1, 'rgba(0,0,0,0.06)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
  if (floorCache.size > 12) floorCache.clear();
  floorCache.set(key, c);
  return c;
}

// lay: {s, ox, oy}; tüm canvas'ı boyar, sahayı ölçekli çizer
export function drawCourt(g, lay, type, opt = {}) {
  const { s, ox, oy } = lay; const L = courtLen(type);
  const W = opt.W ?? lay.W, H = opt.H ?? lay.H;
  g.save();
  g.fillStyle = opt.apron || '#b9875a'; g.fillRect(0, 0, W, H);
  g.drawImage(parquet(Math.ceil(W), Math.ceil(H), 0.16 * s), 0, 0);
  const P = (x, y) => [ox + x * s, oy + y * s];
  const lw = Math.max(2, 0.05 * s);
  g.lineWidth = lw; g.strokeStyle = '#ffffff'; g.lineCap = 'butt'; g.setLineDash([]);

  const end = (flip) => {
    const by = flip ? L : 0, sg = flip ? -1 : 1;
    const Y = d => by + sg * d;
    // boya alanı
    g.fillStyle = opt.paint || 'rgba(31,122,116,0.82)';
    const [kx, ky] = P(7.5 - 2.45, Math.min(Y(0), Y(5.8)));
    g.fillRect(kx, ky, 4.9 * s, 5.8 * s);
    g.strokeRect(kx, ky, 4.9 * s, 5.8 * s);
    // serbest atış yayı
    const [fx, fy] = P(7.5, Y(5.8));
    g.beginPath(); g.arc(fx, fy, 1.8 * s, flip ? Math.PI : 0, flip ? 2 * Math.PI : Math.PI, false); g.stroke();
    g.setLineDash([0.3 * s, 0.25 * s]);
    g.beginPath(); g.arc(fx, fy, 1.8 * s, flip ? 0 : Math.PI, flip ? Math.PI : 2 * Math.PI, false); g.stroke();
    g.setLineDash([]);
    // üç sayı
    const [bx, byy] = P(7.5, Y(RIM_Y));
    const dy = Math.sqrt(6.75 * 6.75 - 6.6 * 6.6);
    const a = Math.atan2(dy, 6.6);
    g.beginPath();
    g.moveTo(...P(0.9, Y(0))); g.lineTo(...P(0.9, Y(RIM_Y + dy)));
    if (!flip) g.arc(bx, byy, 6.75 * s, Math.PI - a, a, true);
    else g.arc(bx, byy, 6.75 * s, Math.PI + a, -a, false);
    g.lineTo(...P(14.1, Y(0))); g.stroke();
    // yasak bölge yayı
    g.beginPath();
    if (!flip) g.arc(bx, byy, 1.25 * s, 0, Math.PI, false); else g.arc(bx, byy, 1.25 * s, Math.PI, 2 * Math.PI, false);
    g.stroke();
    // pota
    g.strokeStyle = '#1f2937'; g.lineWidth = lw * 1.4;
    g.beginPath(); g.moveTo(...P(6.6, Y(1.2))); g.lineTo(...P(8.4, Y(1.2))); g.stroke();
    g.strokeStyle = '#ea580c'; g.lineWidth = lw * 1.1;
    g.beginPath(); g.arc(bx, byy, 0.24 * s, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = lw;
  };
  g.strokeRect(ox, oy, CW * s, L * s);
  end(false);
  if (type === 'full') {
    end(true);
    g.beginPath(); g.moveTo(...P(0, 14)); g.lineTo(...P(15, 14)); g.stroke();
    g.beginPath(); g.arc(...P(7.5, 14), 1.8 * s, 0, Math.PI * 2); g.stroke();
  } else {
    g.beginPath(); g.arc(...P(7.5, 14), 1.8 * s, Math.PI, 2 * Math.PI); g.stroke();
  }
  g.restore();
}

export function drawArrowHead(g, x1, y1, x2, y2, size) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  g.beginPath(); g.moveTo(x2, y2);
  g.lineTo(x2 - size * Math.cos(a - Math.PI / 6), y2 - size * Math.sin(a - Math.PI / 6));
  g.lineTo(x2 - size * Math.cos(a + Math.PI / 6), y2 - size * Math.sin(a + Math.PI / 6));
  g.closePath(); g.fill();
}

function polyPath(g, pts) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); }

// Taktik çizgisi (metre noktaları)
export function drawLine(g, lay, line, alpha = 1) {
  const pts = (line.points || []).map(p => toPx(lay, p));
  if (pts.length < 2) return;
  const sc = Math.max(0.8 * (lay.k || 1), lay.s / 30);
  const end = pts[pts.length - 1]; let prev = pts[pts.length - 2];
  for (let i = pts.length - 2; i >= 0; i--) { if (Math.hypot(pts[i].x - end.x, pts[i].y - end.y) > 6) { prev = pts[i]; break; } }
  g.save(); g.globalAlpha = alpha;
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 3 * sc;
  const col = line.color || '#0f172a'; g.strokeStyle = col; g.fillStyle = col;
  const t = line.type;
  if (t === 'pass') {
    g.setLineDash([8 * sc, 7 * sc]); polyPath(g, pts); g.stroke(); g.setLineDash([]);
    drawArrowHead(g, prev.x, prev.y, end.x, end.y, 12 * sc);
  } else if (t === 'dribble') {
    // zikzak
    g.beginPath(); let acc = 0; const amp = 4 * sc, wl = 9 * sc;
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]; const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 0.01) continue;
      const nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d;
      for (let u = 2; u <= d; u += 2) {
        acc += 2; const k = Math.sin(acc / wl * Math.PI) * amp;
        const near = Math.min(1, (pts.length - 1 - i + (d - u) / d) * 1.5);
        g.lineTo(a.x + (b.x - a.x) * u / d + nx * k * near, a.y + (b.y - a.y) * u / d + ny * k * near);
      }
    }
    g.stroke(); drawArrowHead(g, prev.x, prev.y, end.x, end.y, 12 * sc);
  } else if (t === 'screen' || t === 'pnr') {
    polyPath(g, pts); g.stroke();
    let at = end, from = prev;
    if (t === 'pnr') { // perde noktası yolun ortası, sonra rol
      const m = pathPointPx(pts, 0.5); at = m.p; from = m.prev;
      drawArrowHead(g, prev.x, prev.y, end.x, end.y, 12 * sc);
    }
    const a = Math.atan2(at.y - from.y, at.x - from.x);
    g.lineWidth = 5 * sc; g.beginPath();
    g.moveTo(at.x - 11 * sc * Math.sin(a), at.y + 11 * sc * Math.cos(a));
    g.lineTo(at.x + 11 * sc * Math.sin(a), at.y - 11 * sc * Math.cos(a)); g.stroke();
  } else if (t === 'dho') {
    // elden teslim: düz çizgi, ucunda iki paralel çubuk (‖)
    polyPath(g, pts); g.stroke();
    const a = Math.atan2(end.y - prev.y, end.x - prev.x), nx = -Math.sin(a), ny = Math.cos(a), ux = Math.cos(a), uy = Math.sin(a);
    g.lineWidth = 3.5 * sc;
    for (const o of [-4 * sc, 4 * sc]) { g.beginPath(); g.moveTo(end.x + ux * o + nx * 11 * sc, end.y + uy * o + ny * 11 * sc); g.lineTo(end.x + ux * o - nx * 11 * sc, end.y + uy * o - ny * 11 * sc); g.stroke(); }
  } else if (t === 'shoot') {
    g.setLineDash([3 * sc, 5 * sc]); polyPath(g, pts); g.stroke(); g.setLineDash([]);
    g.lineWidth = 2.5 * sc;
    g.beginPath(); g.arc(end.x, end.y, 9 * sc, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(end.x, end.y, 4 * sc, 0, Math.PI * 2); g.stroke();
  } else {
    polyPath(g, pts); g.stroke(); drawArrowHead(g, prev.x, prev.y, end.x, end.y, 12 * sc);
  }
  g.restore();
}

function pathPointPx(pts, u) {
  let total = 0; for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let want = total * u;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (want <= d && d > 0) { const k = want / d; return { p: { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k }, prev: pts[i - 1] }; }
    want -= d;
  }
  return { p: pts[pts.length - 1], prev: pts[Math.max(0, pts.length - 2)] };
}

export const POS = ['', 'PG', 'SG', 'SF', 'PF', 'C'];

// Oyuncu jetonu. mode: number | name | ox | circle | figure
export function drawToken(g, lay, tok, o) {
  const { x, y } = toPx(lay, tok);
  const off = tok.team === 'off';
  const col = off ? o.offColor : o.defColor;
  const k = lay.k || 1; const R = Math.max(10 * k, Math.min(19 * k, 0.42 * lay.s));
  g.save();
  if (o.mode === 'figure') {
    const h = tok.heading ?? (off ? -Math.PI / 2 : Math.PI / 2);
    g.translate(x, y); g.rotate(h + Math.PI / 2);
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(2, 3, R * 1.05, R * 0.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d6a77e'; // kollar
    g.beginPath(); g.ellipse(-R * 0.95, R * 0.05, R * 0.22, R * 0.3, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(R * 0.95, R * 0.05, R * 0.22, R * 0.3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 1.5 * k;
    g.beginPath(); g.ellipse(0, 0, R * 0.85, R * 0.48, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#3b2a20'; g.beginPath(); g.arc(0, -R * 0.08, R * 0.32, 0, Math.PI * 2); g.fill();
    g.rotate(-(h + Math.PI / 2));
    g.font = `800 ${Math.round(R * 0.62)}px "Barlow Condensed", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const lbl = off ? String(tok.num) : 'X' + tok.num;
    g.lineWidth = 3 * k; g.strokeStyle = 'rgba(15,23,42,0.85)'; g.strokeText(lbl, 0, R * 1.05); g.fillStyle = '#fff'; g.fillText(lbl, 0, R * 1.05);
    g.restore(); return;
  }
  const empty = o.mode === 'circle';
  g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2);
  if (empty) { g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill(); g.lineWidth = 3 * k; g.strokeStyle = col; g.stroke(); }
  else { g.fillStyle = col; g.fill(); g.lineWidth = 2.5 * k; g.strokeStyle = '#ffffff'; g.stroke(); }
  if (tok.selected) { g.lineWidth = 3 * k; g.strokeStyle = '#facc15'; g.beginPath(); g.arc(x, y, R + 4, 0, Math.PI * 2); g.stroke(); }
  if (!empty) {
    let lbl = off ? String(tok.num) : 'X' + tok.num;
    if (o.mode === 'ox') lbl = off ? 'O' : 'X';
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 ${Math.round(R * 0.95)}px "Barlow Condensed", sans-serif`;
    g.fillText(lbl, x, y + 1);
  }
  if (o.mode === 'name' && tok.name) {
    g.font = `700 ${Math.round(R * 0.8)}px "Barlow Condensed", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'top';
    const w = g.measureText(tok.name).width + 8 * k;
    g.fillStyle = 'rgba(15,23,42,0.85)'; g.fillRect(x - w / 2, y + R + 2, w, R * 0.95);
    g.fillStyle = '#fff'; g.fillText(tok.name, x, y + R + 3);
  }
  g.restore();
}

export function drawBall(g, lay, b, lift = 0) {
  if (!b) return;
  const { x, y } = toPx(lay, b);
  const k = lay.k || 1; const r = Math.max(6 * k, 0.2 * lay.s) * (1 + lift * 0.35);
  g.save();
  if (lift > 0) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y + 2, r * 0.8, r * 0.45, 0, 0, Math.PI * 2); g.fill(); }
  const yy = y - lift * lay.s * 0.9;
  g.beginPath(); g.arc(x, yy, r, 0, Math.PI * 2);
  g.fillStyle = '#f97316'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#1e293b'; g.stroke();
  g.beginPath(); g.moveTo(x - r, yy); g.lineTo(x + r, yy); g.moveTo(x, yy - r); g.lineTo(x, yy + r); g.lineWidth = 1; g.stroke();
  g.restore();
}
