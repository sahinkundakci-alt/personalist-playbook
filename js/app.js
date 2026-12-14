import { courtLen, layout, toPx, toM, drawCourt, drawLine, drawToken, drawBall, drawArrowHead, POS, nearestBasket } from './court.js';
import { stateAt, smartNext, holderOf, MOVE_TYPES } from './timeline.js';

/* ---------- temel ---------- */
const KEY = 'personalist_playbook_v18';
const OLD_KEYS = ['personalist_playbook_pro_v17', 'personalist_playbook_pro_v16'];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad2 = n => String(n).padStart(2, '0');
const fmt = sec => { sec = Math.max(0, Math.round(sec)); return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60); };
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const todayTR = () => { const d = new Date(); return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear(); };

export const CATS = [
  { k: 'isinma', n: 'Isınma', c: '#f59e0b' }, { k: 'savunma', n: 'Savunma', c: '#2563eb' }, { k: 'hucum', n: 'Hücum', c: '#dc2626' },
  { k: 'sut', n: 'Şut', c: '#ea580c' }, { k: 'gecis', n: 'Geçiş', c: '#0891b2' }, { k: 'kondisyon', n: 'Kondisyon', c: '#16a34a' },
  { k: 'oyun', n: 'Oyun', c: '#7c3aed' }, { k: 'dripling', n: 'Dripling', c: '#db2777' }, { k: 'pas', n: 'Pas', c: '#65a30d' }, { k: 'ribaund', n: 'Ribaund', c: '#a16207' },
  { k: 'blob', n: 'Dip oyunu (BLOB)', c: '#0f766e' }, { k: 'slob', n: 'Kenar oyunu (SLOB)', c: '#9333ea' }, { k: 'yarisaha', n: 'Yarı saha seti', c: '#be123c' },
  { k: 'diger', n: 'Diğer', c: '#64748b' }];
const catOf = k => CATS.find(c => c.k === k) || CATS[CATS.length - 1];
const VESTS = [['Turuncu', '#fb923c'], ['Mavi', '#60a5fa'], ['Beyaz', '#f1f5f9'], ['Yeşil', '#4ade80'], ['Sarı', '#fde047'], ['Kırmızı', '#f87171'], ['Mor', '#c4b5fd']];
const DISPLAY = { number: 'Görünüm: 1-5', name: 'Görünüm: İsim', ox: 'Görünüm: O / X', circle: 'Görünüm: Boş ○', figure: 'Görünüm: Figür' };
const DISPLAY_ORDER = ['number', 'name', 'ox', 'circle', 'figure'];

/* ---------- veri ---------- */
const emptyFrame = t => ({ u: 'm', courtType: t || 'half', tokens: [], ball: null, lines: [] });
function newDrill(o = {}) {
  return Object.assign({ id: uid('d'), title: 'Yeni Drill', duration: 10, transition: 1, autoStart: false, desc: '', points: '', cat: 'diger', players: '', equip: '', intensity: 3, success: '', frames: [emptyFrame('half')], matchup: null, videoAnn: [] }, o);
}
const P = (name, pos = '') => ({ name, pos, level: 3, status: 'geldi' });
function defaultSession() {
  return {
    id: uid('ses'), brand: 'GENÇ İSTANBUL • PERSONALIST 34', mainTitle: 'YÜKSEK YOĞUNLUKLU SAVUNMA PLAYBOOK', metaTeam: 'U16 / A TAKIM - Mehmet Şahin Kundakcı',
    lblDate: 'TARİH:', metaDate: '22.10.2026', lblNo: 'ANT. NO:', metaNo: '42', lblTime: 'SÜRE:', startTime: '17:00',
    lblTarget: 'HEDEF:', metaTarget: 'Tam Saha Baskı, Close-Out, Help & Recover ve Yorgunluk Altında Savunma Direnci',
    lblEquip: 'MALZEME:', metaEquip: '12 Top, 16 Koni, Düdük, Kronometre', lblSecHeader: 'BÖLÜMLER & DRİLLER', lblRoster: 'KATILANLAR',
    players: ['Deniz Sar', 'Alper Gülgüner', 'Sarp Demir', 'Bahadır Emir Soysal', 'Tarık Doğan', 'Doruk Koca', 'Uras Ayçiçek', 'Erdil', 'Yiğit Tolga Yurdakan', 'Yağız Ali Akyüz', 'Tarık Hüseyin Rençber', 'Rüzgar', 'Çınar'].map(n => P(n)),
    lblMatchups: 'EŞLEŞMELER', matchupsText: '', splitRatio: 49, canvasHeight: 440, canvasHeightFull: 860,
    notes: { good: '', repeat: '', fatigue: 0 }, log: { events: [] }, report: null,
    sections: [{
      id: uid('s'), title: 'METABOLİK ISINMA & AYAK ÇABUKLUĞU', open: true, drills: [newDrill({
        title: 'Dinamik Mobilite & Defansif Slide', duration: 5, cat: 'isinma', desc: 'Düdükle yön değiştirme, yer tokatlama ve patlayıcı sıçrama.', points: 'Kalça alçak, sırt dik\nAyaklar birbirine değmez\nEller aktif',
        frames: [{ courtType: 'half', tokens: [{ id: 'def_1', team: 'def', num: 1, x: 170, y: 290 }, { id: 'def_2', team: 'def', num: 2, x: 300, y: 290 }, { id: 'def_3', team: 'def', num: 3, x: 430, y: 290 }], ball: null,
          lines: [{ type: 'cut', tokenId: 'def_1', points: [{ x: 170, y: 290 }, { x: 120, y: 220 }, { x: 210, y: 150 }] }, { type: 'cut', tokenId: 'def_2', points: [{ x: 300, y: 290 }, { x: 250, y: 220 }, { x: 340, y: 150 }] }, { type: 'cut', tokenId: 'def_3', points: [{ x: 430, y: 290 }, { x: 380, y: 220 }, { x: 470, y: 150 }] }] }]
      })]
    }]
  };
}
function blankSession(from) {
  const s = defaultSession();
  Object.assign(s, { mainTitle: 'BASKETBOL ANTRENMAN PLAYBOOK', metaTarget: '', metaEquip: '', metaDate: todayTR(), metaNo: String((parseInt(from?.metaNo) || 0) + 1) });
  ['brand', 'metaTeam', 'lblDate', 'lblNo', 'lblTime', 'lblTarget', 'lblEquip', 'lblSecHeader', 'lblRoster', 'lblMatchups', 'startTime'].forEach(k => { if (from && from[k] != null) s[k] = from[k]; });
  s.players = from ? from.players.map(p => ({ ...p, status: 'geldi' })) : s.players;
  s.sections = [{ id: uid('s'), title: 'ISINMA', open: true, drills: [newDrill({ title: 'Isınma', cat: 'isinma' })] }];
  return s;
}
const seedLibrary = () => [
  newDrill({ title: '1v1 ZigZag Savunma', cat: 'savunma', duration: 8, players: '2 kişilik gruplar', equip: '6 koni', desc: 'Dip çizgiden orta sahaya zikzak dripling, savunma önünü keser.', points: 'Burun topa\nAdım kapat, kesme\nGeri koşu ile ön al' }),
  newDrill({ title: '4v4 Shell Drill', cat: 'savunma', duration: 12, players: '8', equip: '1 top', desc: 'Top dışarıda döner, savunma her paste yardım/topa pozisyon alır.', points: 'Top tarafı: inkâr\nYardım tarafı: boyalı alanda\nClose-out: kısa adım, eller yukarı' }),
  newDrill({ title: 'Close-Out 1v1', cat: 'savunma', duration: 8, players: '2 kişilik gruplar', desc: 'Pas sonrası close-out, hücum tek dripling ile bitirir.', points: 'Son 2 adım kısa\nSürücü eli kapat\nŞutu rahatsız et' }),
  newDrill({ title: '3 Kişi Weave', cat: 'gecis', duration: 8, players: '3 kişilik gruplar', desc: 'Tam saha üç kişi örgü, turnike ile bitir.', points: 'Pası at, arkasından dolaş\nGeniş koridor\nTopu yere düşürme' }),
  newDrill({ title: 'Mikan Drill', cat: 'sut', duration: 5, players: 'Bireysel', desc: 'Pota altında sağ-sol hook/turnike.', points: 'Top yüksekte\nAyak ritmi\nTahtayı kullan' }),
  newDrill({ title: 'Su Molası', cat: 'diger', duration: 2, transition: 0, autoStart: true, desc: 'Kısa mola.' })
];

let db = { sessions: [], lastActiveId: null, ui: {}, library: [], pool: {}, poolEdits: {}, customPool: [] };
const UI_DEFAULT = { zoom: 0.92, fontScale: 0.88, thumbWidth: 140, displayMode: 'number', offColor: '#dc2626', defColor: '#1e3a8a', showLevels: false, hintSeen: 0 };
let ui = { ...UI_DEFAULT };
let curId = null;
const S = () => db.sessions.find(s => s.id === curId) || db.sessions[0];

function migrateFrame(f, sess) {
  f.courtType = f.courtType || 'half';
  f.tokens = f.tokens || []; f.lines = f.lines || [];
  if (f.u !== 'm') {
    const H = sess.canvasHeight || 440, L = courtLen(f.courtType);
    const cv = p => ({ x: (p.x - 18) / 564 * 15, y: (p.y - 18) / (H - 36) * L });
    f.tokens = f.tokens.map(t => ({ ...t, ...cv(t) }));
    if (f.ball) f.ball = { ...f.ball, ...cv(f.ball) };
    f.lines = f.lines.map(l => ({ ...l, color: undefined, points: (l.points || []).map(cv) }));
    f.u = 'm';
  }
  return f;
}
function migrateSession(s) {
  const d = defaultSession();
  for (const k of ['startTime', 'lblSecHeader', 'lblRoster', 'lblMatchups', 'matchupsText', 'canvasHeightFull']) if (s[k] == null) s[k] = d[k];
  s.notes = Object.assign({ good: '', repeat: '', fatigue: 0, day: '' }, s.notes || {});
  s.log = s.log || { events: [] }; s.log.events = s.log.events || [];
  s.players = (s.players || []).map(p => typeof p === 'string' ? P(p) : Object.assign(P(''), p));
  s.sections = (s.sections || []).map(sec => ({ ...sec, id: sec.id || uid('s'), drills: (sec.drills || []).map(dr => { const n = newDrill(dr); n.frames = (n.frames && n.frames.length ? n.frames : [emptyFrame()]).map(f => migrateFrame(f, s)); return n; }) }));
  if (!s.sections.length) s.sections = [{ id: uid('s'), title: 'YENİ BÖLÜM', open: true, drills: [newDrill()] }];
  return s;
}
function load() {
  let raw = lsGet(KEY), old = false;
  if (!raw) for (const k of OLD_KEYS) { raw = lsGet(k); if (raw) { old = true; break; } }
  if (raw) {
    try {
      const p = JSON.parse(raw);
      db.sessions = p.sessions || [];
      db.library = p.library || [];
      db.pool = p.poolState || {};
      db.poolEdits = p.poolEdits || {};
      db.customPool = p.customPool || [];
      curId = p.lastActiveId;
      ui = Object.assign({ ...UI_DEFAULT }, p.uiSettings || p.ui || {});
    } catch (e) { db.sessions = []; }
  }
  if (!db.sessions.length) db.sessions = [defaultSession()];
  db.sessions = db.sessions.map(migrateSession);
  db.library = (db.library.length || raw && !old ? db.library : seedLibrary()).map(d => { const n = newDrill(d); n.frames = n.frames.map(f => migrateFrame(f, {})); return n; });
  if (!db.library.length && !raw) db.library = seedLibrary();
  if (!db.sessions.find(s => s.id === curId)) curId = db.sessions[0].id;
  if (!DISPLAY[ui.displayMode]) ui.displayMode = 'number';
}
let saveTimer = null;
function save(now) {
  clearTimeout(saveTimer);
  const go = () => { if (!lsSet(KEY, JSON.stringify({ lastActiveId: curId, uiSettings: ui, sessions: db.sessions, library: db.library, poolState: db.pool, poolEdits: db.poolEdits, customPool: db.customPool }))) toast('⚠ Kayıt yapılamadı (depolama dolu olabilir)'); };
  if (now) go(); else saveTimer = setTimeout(go, 250);
}

/* ---------- seçili drill/adım ---------- */
let aS = 0, aD = 0, aF = 0, editId = null;
const sections = () => S().sections;
function drill() { if (pv) return pv.drill; const secs = sections(); if (!secs[aS]) aS = 0; const sec = secs[aS]; if (!sec.drills.length) sec.drills.push(newDrill()); if (!sec.drills[aD]) aD = 0; return sec.drills[aD]; }
function frame() { const d = drill(); if (!d.frames.length) d.frames.push(emptyFrame()); if (!d.frames[aF]) aF = 0; return d.frames[aF]; }

/* ---------- bildirim & pencere ---------- */
function toast(m) { const t = $('toastMsg'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => (t.style.display = 'none'), 2000); }
let modalClose = null;
function openModal(html, onBind) {
  $('modalCard').innerHTML = html; $('modal').hidden = false;
  if (onBind) onBind($('modalCard'));
  const f = $('modalCard').querySelector('[autofocus]'); if (f) f.focus();
}
function closeModal(v) { $('modal').hidden = true; $('modal').classList.remove('top'); $('modalCard').innerHTML = ''; const c = modalClose; modalClose = null; if (c) c(v); }
function dialog(title, text, buttons) {
  return new Promise(res => {
    if (pv) $('modal').classList.add('top');
    modalClose = res;
    openModal(`<h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}<div class="m-actions">${buttons.map((b, i) => `<button class="m-btn ${b.cls || ''}" data-mv="${i}">${esc(b.t)}</button>`).join('')}</div>`, card => {
      card.querySelectorAll('[data-mv]').forEach(btn => btn.onclick = () => closeModal(buttons[+btn.dataset.mv].v));
    });
  });
}
const confirmBox = (title, text, ok = 'Evet', cls = 'danger') => dialog(title, text, [{ t: 'Vazgeç', v: false }, { t: ok, v: true, cls }]);
const alertBox = (title, text) => dialog(title, text, [{ t: 'Tamam', v: true, cls: 'primary' }]);
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('modal').hidden) closeModal(false); });

/* ---------- UI ayarları ---------- */
function applyTheme() {
  const dark = ui.theme === 'dark' || (ui.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#1c1c1c' : '#1e293b');
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => ui.theme === 'auto' && applyTheme()); } catch (e) { }
function applyUI() {
  applyTheme();
  const r = document.documentElement.style;
  r.setProperty('--ui-zoom', ui.zoom); r.setProperty('--font-scale', ui.fontScale); r.setProperty('--thumb-width', (ui.thumbWidth || 118) + 'px');
  $('zoomLabel').textContent = `Sayfa %${Math.round(ui.zoom * 100)}`;
  $('fontLabel').textContent = `Yazı %${Math.round(ui.fontScale * 100)}`;
  $('displayModeBtn').textContent = DISPLAY[ui.displayMode];
  $('offColorPicker').value = ui.offColor; $('defColorPicker').value = ui.defColor;
  $('levelBtn').classList.toggle('accent', !!ui.showLevels);
}

/* ---------- oturum <-> arayüz ---------- */
const getPath = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => (a[k] ??= {}), o)[last] = v; };
function populateArchive() {
  const sel = $('sessionSelect');
  sel.innerHTML = db.sessions.map(s => `<option value="${esc(s.id)}" ${s.id === curId ? 'selected' : ''}>Gün #${esc(s.metaNo || '?')} · ${esc(s.metaDate || '')} · ${esc((s.mainTitle || '').slice(0, 14))}</option>`).join('');
}
function loadSessionToUI(id) {
  if (id) curId = id;
  const s = S();
  document.querySelectorAll('[data-bind]').forEach(el => { el.value = getPath(s, el.dataset.bind) ?? ''; });
  document.documentElement.style.setProperty('--left-width', (s.splitRatio || 49) + '%');
  aS = 0; aD = 0; aF = 0; editId = null;
  renderRoster(); renderSections(); loadDrillToBoard(); populateArchive(); renderFatigue();
}
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.bind) {
    setPath(S(), el.dataset.bind, el.value);
    if (el.dataset.refresh === 'archive') populateArchive();
    if (el.dataset.refresh === 'sections') updateClocks();
    save();
  }
});
$('sessionSelect').addEventListener('change', e => { save(true); stopAnim(); loadSessionToUI(e.target.value); toast('Yüklendi'); });

/* ---------- saha çizimi ---------- */
const canvas = $('courtCanvas'), ctx = canvas.getContext('2d');
const wrap = $('canvasWrapperBox');
let dpr = 1, lay = null;
const aspectOf = f => { const s = S(); return (f.courtType === 'full' ? (s.canvasHeightFull || 860) : (s.canvasHeight || 440)) / 600; };
function sizeCanvas() {
  const w = wrap.clientWidth || 600; const f = frame();
  let h = Math.round(w * aspectOf(f));
  if (pv) h = Math.min(h, Math.max(300, Math.round(innerHeight * (innerWidth <= 760 ? 0.5 : 0.62))));
  canvas.style.height = h + 'px';
  dpr = Math.min(2.5, (window.devicePixelRatio || 1) * (ui.zoom || 1));
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
}
function mkLayout(W, H, type, k) { const l = layout(W, H, type, 22 * k); l.k = k; return l; }
function tokenName(tok, d = drill()) {
  const s = S(); const m = d.matchup;
  let idx = null;
  if (m && m.teams && m.teams.length) {
    const team = m.teams[tok.team === 'off' ? 0 : 1]; if (team) idx = team[tok.num - 1];
  } else idx = (tok.num - 1) + (tok.team === 'off' ? 0 : 5);
  const p = idx != null ? s.players[idx] : null;
  return p && p.name ? p.name.split(' ')[0].slice(0, 9) : '';
}
function headingFor(f, t) {
  const l = (f.lines || []).find(l => l.tokenId === t.id && MOVE_TYPES.includes(l.type));
  if (l && l.points.length > 1) { const a = l.points[0], b = l.points[Math.min(3, l.points.length - 1)]; return Math.atan2(b.y - a.y, b.x - a.x); }
  const bk = nearestBasket(f.courtType, t);
  const a = Math.atan2(bk.y - t.y, bk.x - t.x);
  return t.team === 'off' ? a : a + Math.PI;
}
function tokenOpts() { return { mode: ui.displayMode, offColor: ui.offColor, defColor: ui.defColor }; }
export function paintFrame(g, l, f, opt = {}) {
  drawCourt(g, l, f.courtType);
  if (opt.lines !== false) (opt.linesFrame || f).lines.forEach(ln => drawLine(g, l, withColor(ln, opt.linesFrame || f), opt.lineAlpha ?? 1));
  const o = tokenOpts();
  const toks = opt.state ? opt.state.tokens : f.tokens;
  for (const t of toks) {
    const tt = { ...t, name: o.mode === 'name' ? tokenName(t, opt.drill) : '', heading: t.heading ?? headingFor(f, t), selected: opt.sel === t.id };
    drawToken(g, l, tt, o);
  }
  if (opt.state) { const b = opt.state.ball; if (b) { let lift = 0; if (b.air != null) lift = Math.sin(Math.PI * b.air) * (opt.state.event?.type === 'shot' ? 1.3 : 0.6); drawBall(g, l, offsetBall(b, l), lift); } }
  else if (f.ball) drawBall(g, l, offsetBall(f.ball, l));
}
function offsetBall(b, l) { return b.holder ? { x: b.x + 0.32, y: b.y - 0.28 } : b; }
function withColor(ln, f) {
  if (ln.color) return ln;
  const t = ln.tokenId && f.tokens.find(x => x.id === ln.tokenId);
  return { ...ln, color: t ? (t.team === 'off' ? shade(ui.offColor) : shade(ui.defColor)) : '#0f172a' };
}
function shade(hex) { // çizgiler için biraz koyu ton
  const n = parseInt(hex.slice(1), 16); const f = 0.8;
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * f).toString(16).padStart(2, '0')).join('');
}
let selTok = null, activeLine = null;
function render() {
  if (isAnim) return;
  sizeCanvas();
  const f = frame();
  lay = mkLayout(canvas.width, canvas.height, f.courtType, dpr);
  paintFrame(ctx, lay, f, { sel: selTok });
  const ci = $('capInput'); if (ci && document.activeElement !== ci) ci.value = f.cap || ''; const cn = $('capNo'); if (cn) cn.textContent = `Adım ${aF + 1}`;
  if (activeLine) drawLine(ctx, lay, withColor(activeLine, f));
}
new ResizeObserver(() => { render(); if (v3 && v3on) v3.resize(); }).observe(wrap);

function thumbURL(f) {
  const w = 300, h = Math.round(300 * aspectOf(f));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); paintFrame(g, mkLayout(w, h, f.courtType, 0.6), f);
  return c.toDataURL('image/jpeg', 0.8);
}

function loadDrillToBoard() {
  stopAnim(); selTok = null;
  const sec = pv ? { title: pv.edit ? 'DÜZENLEME' : 'ÖNİZLEME', drills: [drill()] } : sections()[aS], d = drill(), f = frame();
  const secTotal = sec.drills.reduce((a, x) => a + (+x.duration || 0), 0);
  $('activeSectionLabel').textContent = `${aS + 1}. ${sec.title} (${secTotal} DK)`;
  $('activeDrillLabel').textContent = `${aS + 1}.${aD + 1} ${d.title} · Adım ${aF + 1}/${d.frames.length}`;
  $('btnFullCourt').classList.toggle('active', f.courtType === 'full');
  $('btnHalfCourt').classList.toggle('active', f.courtType !== 'full');
  render(); renderThumbs(); updateTotal(); renderMatchSummary();
  if (v3 && v3on) v3.refresh();
}

function renderThumbs() {
  const d = drill();
  $('trayTitleLabel').textContent = `DİYAGRAM ADIMLARI (${d.frames.length})`;
  $('thumbsList').innerHTML = d.frames.map((f, i) => `<div class="thumb-card ${i === aF ? 'active' : ''}" data-act="frame-pick" data-v="${i}">
    <div class="thumb-top"><span>Adım ${i + 1}</span><span><button data-act="frame-left" data-v="${i}" title="Sola">‹</button><button data-act="frame-dup" data-v="${i}" title="Kopyala">⧉</button><button data-act="frame-del" data-v="${i}" title="Sil">✕</button></span></div>
    <div class="thumb-img-wrap"><img src="${thumbURL(f)}" alt="Adım ${i + 1}"></div>${i === d.frames.length - 1 ? '<div class="thumb-resizer" id="thumbResizer">↘</div>' : ''}</div>`).join('');
  initThumbResizer();
}
function initThumbResizer() {
  const h = $('thumbResizer'); if (!h) return;
  h.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId);
    const sx = e.clientX, sw = ui.thumbWidth;
    const mv = ev => { ui.thumbWidth = clamp(Math.round(sw + (ev.clientX - sx) / ui.zoom), 80, 300); document.documentElement.style.setProperty('--thumb-width', ui.thumbWidth + 'px'); };
    const up = () => { h.removeEventListener('pointermove', mv); save(); };
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up, { once: true });
  });
  h.addEventListener('click', e => e.stopPropagation());
}

/* ---------- geri al ---------- */
let undoStack = [];
function snap() { undoStack.push({ k: drill().id + ':' + aF, f: clone(frame()) }); if (undoStack.length > 40) undoStack.shift(); }
function undo() {
  const k = drill().id + ':' + aF;
  for (let i = undoStack.length - 1; i >= 0; i--) if (undoStack[i].k === k) { const it = undoStack.splice(i, 1)[0]; drill().frames[aF] = it.f; changed(); return; }
  toast('Geri alınacak bir şey yok');
}
function changed() { render(); renderThumbs(); save(); if (v3 && v3on) v3.refresh(); }

/* ---------- saha etkileşimi ---------- */
let tool = 'cut';
const pointers = new Map();
let gesture = null, drag = null;
function posM(e) {
  const r = canvas.getBoundingClientRect();
  return toM(lay, { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height });
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function hitToken(f, p, r = 0.7) { let best = null, bd = r; for (const t of f.tokens) { const d = dist(t, p); if (d < bd) { bd = d; best = t; } } return best; }
function segDist(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy; let t = L ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / L : 0; t = clamp(t, 0, 1); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); }
function hitLine(f, p) { let best = -1, bd = 0.5; f.lines.forEach((l, i) => { for (let k = 1; k < l.points.length; k++) { const d = segDist(p, l.points[k - 1], l.points[k]); if (d < bd) { bd = d; best = i; } } }); return best; }
function nextNum(f, team) { for (let n = 1; n <= 5; n++) if (!f.tokens.some(t => t.team === team && t.num === n)) return n; return f.tokens.filter(t => t.team === team).length + 1; }

canvas.addEventListener('pointerdown', e => {
  if (pv && !pv.edit) return;
  if (isAnim) stopAnim();
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) { // iki parmak: 3D hareketi
    if (activeLine) activeLine = null;
    if (drag?.snapped) undoStack.pop();
    drag = null;
    const ps = [...pointers.values()];
    gesture = { y0: (ps[0].y + ps[1].y) / 2, fired: false };
    render(); return;
  }
  if (pointers.size > 2) return;
  const f = frame(); const p = posM(e);
  if (tool === 'addOff' || tool === 'addDef') {
    snap(); const team = tool === 'addOff' ? 'off' : 'def'; const n = nextNum(f, team);
    f.tokens.push({ id: uid(team + n), team, num: n, x: p.x, y: p.y }); changed(); return;
  }
  if (tool === 'addBall') { snap(); const h = hitToken(f, p, 0.9); f.ball = h ? { x: h.x, y: h.y, holder: h.id } : { x: p.x, y: p.y, holder: null, free: true }; changed(); return; }
  if (tool === 'erase') {
    const li = hitLine(f, p); const t = hitToken(f, p, 0.6);
    if (t) { snap(); f.tokens = f.tokens.filter(x => x !== t); f.lines = f.lines.filter(l => l.tokenId !== t.id); if (f.ball?.holder === t.id) f.ball = { ...f.ball, holder: null, free: true }; changed(); }
    else if (li >= 0) { snap(); f.lines.splice(li, 1); changed(); }
    else if (f.ball && dist(f.ball, p) < 0.6) { snap(); f.ball = null; changed(); }
    return;
  }
  const t = hitToken(f, p);
  if (tool === 'move') {
    const onBall = f.ball && !f.ball.holder && dist(f.ball, p) < 0.55;
    if (onBall) { snap(); drag = { ball: true, snapped: true }; return; }
    if (t) { snap(); drag = { tok: t, snapped: true }; selTok = t.id; render(); }
    return;
  }
  const ts = t || hitToken(f, p, 0.95); let tokenId = ts ? ts.id : null; let start = ts ? { x: ts.x, y: ts.y } : p;
  if (tool === 'pass' || tool === 'shoot' || tool === 'dho') { const h = holderOf(f); if (h && dist(h, p) < 1.2) { tokenId = h.id; start = { x: h.x, y: h.y }; } }
  activeLine = { type: tool, tokenId, points: [start] };
});
canvas.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (gesture) {
    const ps = [...pointers.values()]; if (ps.length < 2) return;
    const y = (ps[0].y + ps[1].y) / 2;
    if (!gesture.fired && gesture.y0 - y > 40) { gesture.fired = true; gesture.y1 = y; enter3D(true); }
    else if (gesture.fired && v3 && v3on) v3.gestureTilt(gesture.y1 - y);
    return;
  }
  const f = frame(); const p = posM(e);
  if (drag) {
    if (drag.ball) { f.ball.x = p.x; f.ball.y = p.y; }
    else { drag.tok.x = p.x; drag.tok.y = p.y; if (f.ball?.holder === drag.tok.id) { f.ball.x = p.x; f.ball.y = p.y; } }
    render(); return;
  }
  if (activeLine) {
    const last = activeLine.points[activeLine.points.length - 1];
    if (dist(last, p) > 0.12) { activeLine.points.push(p); render(); }
  }
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (gesture) { if (gesture.fired && !gesture.done) { gesture.done = true; v3?.gestureEnd(ui.cam3d || 'tilt'); } if (pointers.size === 0) gesture = null; return; }
  const f = frame();
  if (drag) {
    if (drag.ball) { const h = hitToken(f, f.ball, 0.8); f.ball = h ? { x: h.x, y: h.y, holder: h.id } : { ...f.ball, holder: null, free: true }; }
    drag = null; changed(); return;
  }
  if (activeLine) {
    const l = activeLine; activeLine = null;
    let len = 0; for (let i = 1; i < l.points.length; i++) len += dist(l.points[i], l.points[i - 1]);
    if (len > 0.4) {
      if (l.type === 'pass') { const end = l.points[l.points.length - 1]; const r = hitToken(f, end, 1); if (r && r.id !== l.tokenId) l.points[l.points.length - 1] = { x: r.x, y: r.y }; }
      if (l.type === 'dho') { // elden teslim: alıcıyı kaydet, çizgi alıcının yarım metre önünde biter
        const me = f.tokens.find(t => t.id === l.tokenId); const end = l.points[l.points.length - 1];
        const r = f.tokens.filter(t => t.id !== l.tokenId && (!me || t.team === me.team)).map(t => ({ t, d: dist(t, end) })).sort((a, b) => a.d - b.d)[0];
        if (r && r.d < 1.6) {
          l.to = r.t.id; const from = l.points.length > 2 ? l.points[l.points.length - 3] : l.points[0];
          const dx = r.t.x - from.x, dy = r.t.y - from.y, dd = Math.hypot(dx, dy) || 1;
          l.points[l.points.length - 1] = { x: r.t.x - dx / dd * 0.55, y: r.t.y - dy / dd * 0.55 };
        } else toast('DHO: çizgiyi topu alacak oyuncuya kadar çiz');
      }
      if (l.points.length > 3) l.points = simplify(l.points, 0.08);
      snap(); f.lines.push(l); changed();
    } else {
      const t = hitToken(f, l.points[0]); selTok = t ? t.id : null; render();
    }
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
function simplify(pts, tol) {
  const keep = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) if (dist(pts[i], keep[keep.length - 1]) > tol * 3) keep.push(pts[i]);
  keep.push(pts[pts.length - 1]); return keep;
}
function showHint() {
  if ((ui.hintSeen || 0) > 3) return;
  const h = $('gestureHint'); h.classList.add('show'); setTimeout(() => h.classList.remove('show'), 3500);
  ui.hintSeen = (ui.hintSeen || 0) + 1; save();
}

/* ---------- köşe boyutlandırma ---------- */
(function initCorner() {
  const h = $('cornerResizer');
  h.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId);
    const f = frame(); const key = f.courtType === 'full' ? 'canvasHeightFull' : 'canvasHeight';
    const sy = e.clientY, sh = S()[key] || 440, w = wrap.clientWidth;
    const mv = ev => {
      const phone = window.innerWidth <= 760;
      if (!phone && !document.body.classList.contains('coach-board-mode')) {
        const r = $('workspaceSplit').getBoundingClientRect();
        const pct = clamp((ev.clientX - r.left) / r.width * 100, 28, 72);
        document.documentElement.style.setProperty('--left-width', pct.toFixed(1) + '%');
        S().splitRatio = Math.round(pct);
      }
      const dy = (ev.clientY - sy) / ui.zoom;
      S()[key] = clamp(Math.round(sh + dy * 600 / w), 260, 1100);
      render();
    };
    const up = () => { h.removeEventListener('pointermove', mv); renderThumbs(); save(); if (v3 && v3on) v3.resize(); };
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up, { once: true });
  });
})();

/* ---------- adımlar ---------- */
function placeOff(f) {
  const L = courtLen(f.courtType);
  const pts = [[7.5, 8.6], [2.2, 5.6], [12.8, 5.6], [4.6, 2.2], [10.4, 2.2]];
  f.tokens = f.tokens.filter(t => t.team !== 'off');
  pts.forEach(([x, y], i) => f.tokens.push({ id: uid('off' + (i + 1)), team: 'off', num: i + 1, x, y: Math.min(y, L - 1) }));
  const pg = f.tokens.find(t => t.team === 'off' && t.num === 1); f.ball = { x: pg.x, y: pg.y, holder: pg.id };
}
function placeDef(f) {
  f.tokens = f.tokens.filter(t => t.team !== 'def');
  const bk = nearestBasket(f.courtType, { x: 7.5, y: 0 });
  f.tokens.filter(t => t.team === 'off').forEach(o => {
    const dx = bk.x - o.x, dy = bk.y - o.y, d = Math.hypot(dx, dy) || 1;
    f.tokens.push({ id: uid('def' + o.num), team: 'def', num: o.num, x: o.x + dx / d * 1.2, y: o.y + dy / d * 1.2 });
  });
}
function addNextStep() {
  const d = drill(), cur = frame();
  d.frames.splice(aF + 1, 0, { u: 'm', ...smartNext(cur, cur.courtType) });
  aF++; renderSections(); loadDrillToBoard(); save();
  toast(`Adım ${aF + 1} oluşturuldu: çizgilere göre oyuncular taşındı`);
}

/* ---------- 2D animasyon ---------- */
let isAnim = false, animReq = null;
function stopAnim() {
  isAnim = false; if (animReq) cancelAnimationFrame(animReq); animReq = null;
  const b = $('playAnimBtn'); if (b) { b.textContent = '▶ Oynat'; b.classList.remove('playing'); }
}
function startAnim() {
  const d = drill();
  if (d.frames.length < 2) { toast('Oynatmak için en az 2 adım ekleyin'); return; }
  isAnim = true; const b = $('playAnimBtn'); b.textContent = '■ Durdur'; b.classList.add('playing');
  const t0 = performance.now();
  const step = now => {
    if (!isAnim) return;
    const sp = +$('animSpeed').value || 1;
    const seg = 1600 / sp, hold = 500 / sp, cyc = seg + hold;
    const nSeg = d.frames.length - 1; const el = (now - t0) % (cyc * nSeg);
    const i = Math.floor(el / cyc); const t = Math.min(1, (el - i * cyc) / seg);
    sizeCanvas();
    const fA = d.frames[i], fB = d.frames[i + 1];
    const l = mkLayout(canvas.width, canvas.height, fA.courtType, dpr);
    animStep = i; paintFrame(ctx, l, fA, { state: stateWithHeading(fA, fB, t, d.frames[i - 1]), linesFrame: fA, lineAlpha: 0.35 });
    animReq = requestAnimationFrame(step);
  };
  animReq = requestAnimationFrame(step);
}
const lastPos = new Map();
let animStep = 0;
function stateWithHeading(fA, fB, t, fPrev) {
  const st = stateAt(fA, fB, t, fA.courtType, fPrev);
  for (const tk of st.tokens) {
    const lp = lastPos.get(tk.id);
    if (lp && dist(lp, tk) > 0.01) tk.heading = Math.atan2(tk.y - lp.y, tk.x - lp.x); else tk.heading = lp?.h ?? headingFor(fA, tk);
    lastPos.set(tk.id, { x: tk.x, y: tk.y, h: tk.heading });
  }
  return st;
}

/* ---------- bölümler & driller ---------- */
const toMin = s => { const [h, m] = String(s || '17:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const hhmm = m => pad2(Math.floor(((m % 1440) + 1440) % 1440 / 60)) + ':' + pad2(Math.round(m) % 60);
function schedule() {
  let t = toMin(S().startTime); const out = {}; let trans = 0, work = 0;
  for (const sec of sections()) for (const d of sec.drills) { const tr = +d.transition || 0, du = +d.duration || 0; out[d.id] = { start: t + tr, end: t + tr + du }; t += tr + du; trans += tr; work += du; }
  return { map: out, work, trans, end: t };
}
function updateTotal() {
  const sc = schedule();
  $('totalTimeDisplay').value = `${sc.work} dk${sc.trans ? ' + ' + sc.trans + ' geçiş' : ''}`;
}
function updateClocks() {
  const sc = schedule().map;
  document.querySelectorAll('.clock-badge[data-id]').forEach(el => { const r = sc[el.dataset.id]; if (r) el.textContent = hhmm(r.start) + '–' + hhmm(r.end); });
  sections().forEach((sec, i) => { const el = document.querySelector(`.sec-meta[data-s="${i}"]`); if (el) el.textContent = sec.drills.reduce((a, d) => a + (+d.duration || 0), 0) + ' dk'; });
  updateTotal();
}
function dots(n, act, extra = '') { return `<span class="dots">${[1, 2, 3, 4, 5].map(i => `<button class="dot ${i <= n ? 'on' : ''}" data-act="${act}" data-v="${i}" ${extra}>${i}</button>`).join('')}</span>`; }
function renderSections() {
  const sc = schedule().map;
  $('sectionsList').innerHTML = sections().map((sec, sIdx) => {
    const tot = sec.drills.reduce((a, d) => a + (+d.duration || 0), 0);
    const drills = sec.open ? sec.drills.map((d, dIdx) => {
      const sel = sIdx === aS && dIdx === aD; const c = catOf(d.cat); const r = sc[d.id];
      const sub = [[c.n, d.players].filter(Boolean).join(' · '), d.desc].filter(Boolean).join('\n');
      return `<div class="drill-item ${sel ? 'selected' : ''}" style="--cat:${c.c}" data-act="drill-pick" data-s="${sIdx}" data-d="${dIdx}">
        <div class="drill-top">
          <div class="drill-name-wrap"><span class="drill-code">${sIdx + 1}.${dIdx + 1}</span><input class="drill-title-input" value="${esc(d.title)}" data-df="title" data-s="${sIdx}" data-d="${dIdx}" aria-label="Drill adı"></div>
          <div class="drill-badges">
            <span class="clock-badge" data-id="${esc(d.id)}">${r ? hhmm(r.start) + '–' + hhmm(r.end) : ''}</span>
            ${d.frames.length > 1 ? `<span class="frame-count-badge">${d.frames.length} adım</span>` : ''}
            <button class="drill-btn" data-act="drill-timer" data-s="${sIdx}" data-d="${dIdx}" title="Sayaç">⏱</button>
            <button class="drill-btn live" data-act="live-start" data-s="${sIdx}" data-d="${dIdx}" title="Canlı mod buradan">●</button>
            <button class="drill-btn edit ${editId === d.id ? 'on' : ''}" data-act="drill-edit" data-s="${sIdx}" data-d="${dIdx}" title="Düzenle">✎</button>
            <span class="time-badge" data-stop="1"><input type="number" min="0" value="${+d.duration || 0}" data-df="duration" data-s="${sIdx}" data-d="${dIdx}" aria-label="Süre">dk</span>
          </div>
        </div>
        ${editId === d.id ? drillDetail(d, sIdx, dIdx) : (sub ? `<div class="drill-sub">${esc(sub)}</div>` : '')}
      </div>`;
    }).join('') + `<div class="add-row"><div class="add-drill-btn" data-act="add-drill" data-s="${sIdx}">+ Yeni Drill</div><div class="add-drill-btn" data-act="library" data-s="${sIdx}">📚 Kütüphaneden</div></div>` : '';
    return `<div class="section-card"><div class="section-bar">
      <div class="sec-left"><span class="sec-num" data-act="sec-toggle" data-s="${sIdx}">${sIdx + 1}</span><input class="sec-title-input" value="${esc(sec.title)}" data-sf="title" data-s="${sIdx}" aria-label="Bölüm adı"></div>
      <span class="sec-meta" data-s="${sIdx}">${tot} dk</span>
      <button class="mini-ctrl" data-act="sec-up" data-s="${sIdx}" title="Yukarı">↑</button><button class="mini-ctrl" data-act="sec-down" data-s="${sIdx}" title="Aşağı">↓</button>
      <button class="mini-ctrl" data-act="sec-toggle" data-s="${sIdx}">${sec.open ? '▾' : '▸'}</button><button class="mini-ctrl" data-act="sec-del" data-s="${sIdx}" title="Bölümü sil">✕</button>
    </div>${sec.open ? `<div class="drills-container">${drills}</div>` : ''}</div>`;
  }).join('');
  updateTotal();
}
function drillDetail(d, s, i) {
  const a = `data-s="${s}" data-d="${i}"`;
  const m = d.matchup?.teams?.length ? `${d.matchup.format} · ${d.matchup.teams.length} takım` : 'yok';
  return `<div class="drill-detail" data-stop="1">
    <label>Açıklama / organizasyon<textarea data-df="desc" ${a}>${esc(d.desc)}</textarea></label>
    <label>Öğretim noktaları (her satır bir madde)<textarea data-df="points" ${a}>${esc(d.points)}</textarea></label>
    <div class="dd-row">
      <label>Kategori<select data-df="cat" ${a}>${CATS.map(c => `<option value="${c.k}" ${c.k === d.cat ? 'selected' : ''}>${c.n}</option>`).join('')}</select></label>
      <label>Oyuncu sayısı<input data-df="players" value="${esc(d.players)}" ${a}></label>
      <label>Malzeme<input data-df="equip" value="${esc(d.equip)}" ${a}></label>
    </div>
    <label>Başarı kriteri<input data-df="success" value="${esc(d.success)}" ${a}></label>
    <div class="dd-row">
      <label>Anlatım / geçiş (dk)<input type="number" min="0" data-df="transition" value="${+d.transition || 0}" ${a}></label>
      <label class="chk"><input type="checkbox" data-df="autoStart" ${d.autoStart ? 'checked' : ''} ${a}>Anlatımsız, otomatik başlasın</label>
    </div>
    <div class="note-lbl" style="flex-direction:row;align-items:center;gap:6px">Yoğunluk ${dots(d.intensity || 0, 'intensity', a)}</div>
    <div class="dd-actions">
      <button class="mini-action-btn accent" data-act="matchup-open">👥 Eşleşme: ${esc(m)}</button>
      <button class="mini-action-btn" data-act="drill-to-lib" ${a}>📚 Kütüphaneye kaydet</button>
      <button class="mini-action-btn" data-act="drill-to-pool" ${a}>⇪ Havuza gönder</button>
      <button class="mini-action-btn" data-act="drill-dup" ${a}>⧉ Kopyala</button>
      <button class="mini-action-btn" data-act="drill-up" ${a}>↑</button>
      <button class="mini-action-btn" data-act="drill-down" ${a}>↓</button>
      <button class="mini-action-btn danger" data-act="drill-del" ${a}>🗑 Sil</button>
    </div></div>`;
}
$('sectionsList').addEventListener('input', e => {
  const el = e.target; const s = +el.dataset.s, i = +el.dataset.d;
  if (el.dataset.sf) { sections()[s].title = el.value; save(); return; }
  if (!el.dataset.df) return;
  const d = sections()[s].drills[i]; const k = el.dataset.df;
  if (k === 'autoStart') d.autoStart = el.checked;
  else if (k === 'duration' || k === 'transition') { d[k] = Math.max(0, parseInt(el.value) || 0); updateClocks(); }
  else d[k] = el.value;
  if (k === 'title' && s === aS && i === aD) $('activeDrillLabel').textContent = `${aS + 1}.${aD + 1} ${d.title} · Adım ${aF + 1}/${d.frames.length}`;
  save();
});
$('sectionsList').addEventListener('change', e => { if (e.target.dataset.df === 'cat') renderSections(); });
function selectDrill(s, d) { if (s === aS && d === aD) return; aS = s; aD = d; aF = 0; renderSections(); loadDrillToBoard(); }

/* ---------- kadro ---------- */
const ST_NEXT = { geldi: 'yok', yok: 'sakat', sakat: 'geldi' };
const ST_ICON = { geldi: '✓', yok: '–', sakat: '✚' };
function renderRoster() {
  const s = S();
  $('playersGrid').innerHTML = s.players.map((p, i) => `<div class="player-chip ${p.status}">
    <span class="player-num">${i + 1}</span>
    <input class="player-name-in" value="${esc(p.name)}" placeholder="Oyuncu…" data-pf="name" data-p="${i}" aria-label="Oyuncu adı">
    <select class="pos-sel" data-pf="pos" data-p="${i}" aria-label="Pozisyon">${POS.map(x => `<option value="${x}" ${x === p.pos ? 'selected' : ''}>${x || '—'}</option>`).join('')}</select>
    ${ui.showLevels ? `<select class="lvl-sel" data-pf="level" data-p="${i}" aria-label="Seviye">${[1, 2, 3, 4, 5].map(l => `<option ${l == p.level ? 'selected' : ''}>${l}</option>`).join('')}</select>` : ''}
    <button class="att-btn ${p.status}" data-act="att" data-p="${i}" title="${p.status}">${ST_ICON[p.status]}</button>
    <button class="p-del" data-act="p-del" data-p="${i}" title="Sil">×</button></div>`).join('');
  const n = s.players.filter(p => p.status === 'geldi').length;
  $('attCount').textContent = `${n}/${s.players.length} geldi`;
}
$('playersGrid').addEventListener('input', e => {
  const el = e.target; if (!el.dataset.pf) return; const p = S().players[+el.dataset.p];
  p[el.dataset.pf] = el.dataset.pf === 'level' ? +el.value : el.value;
  if (el.dataset.pf === 'name') { if (ui.displayMode === 'name') render(); renderMatchSummary(); }
  save();
});
$('playersGrid').addEventListener('change', e => { if (e.target.dataset.pf) { save(); } });
function renderFatigue() { $('fatigueDots').innerHTML = [1, 2, 3, 4, 5].map(i => `<button class="dot ${i <= (S().notes.fatigue || 0) ? 'on' : ''}" data-act="fatigue" data-v="${i}">${i}</button>`).join(''); }

/* ---------- eşleşmeler ---------- */
function teamLabel(i) { return VESTS[i % VESTS.length]; }
function renderMatchSummary() {
  const m = drill().matchup; const el = $('matchupSummary'); if (!el) return;
  if (!m || !m.teams?.length) { el.innerHTML = `<span class="roster-hint">Seçili drill için eşleşme yok.</span>`; return; }
  const pl = S().players;
  el.innerHTML = m.teams.map((t, i) => { const [n, c] = teamLabel(i); return `<span class="team-chip" style="background:${c}">${n}: ${t.map(x => esc(pl[x]?.name?.split(' ')[0] || '?')).join(', ')}</span>`; }).join('') +
    (m.bench?.length ? `<span class="team-chip" style="background:#e2e8f0">Bekleyen: ${m.bench.map(x => esc(pl[x]?.name?.split(' ')[0] || '?')).join(', ')}</span>` : '');
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const POS_ORDER = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4, '': 2.5 };
function buildTeams(present, size, method, leftover, history) {
  const n = Math.floor(present.length / size);
  if (n < 1) return null;
  const pl = S().players;
  const deal = list => {
    const teams = Array.from({ length: n }, () => []);
    let k = 0, dir = 1;
    for (const x of list.slice(0, n * size)) { teams[k].push(x); k += dir; if (k === n || k < 0) { dir = -dir; k += dir; } }
    let extra = list.slice(n * size), bench = [];
    if (leftover === 'merge') extra.forEach((x, i) => teams[i % n].push(x)); else bench = extra;
    return { teams, bench };
  };
  const score = r => { let c = 0; for (const t of r.teams) for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if (history.has([t[i], t[j]].sort().join('-'))) c++; return c; };
  let best = null, bs = 1e9;
  for (let tries = 0; tries < 160; tries++) {
    let list = shuffle(present);
    if (method === 'pos') list.sort((a, b) => POS_ORDER[pl[a].pos || ''] - POS_ORDER[pl[b].pos || ''] + (Math.random() - 0.5) * 0.4);
    if (method === 'level') list.sort((a, b) => (pl[b].level || 3) - (pl[a].level || 3) + (Math.random() - 0.5) * 0.6);
    const r = deal(list); const sc = score(r);
    if (sc < bs) { bs = sc; best = r; } if (!sc) break;
  }
  return best;
}
function openMatchup() {
  const d = drill(); const s = S();
  const st = { format: d.matchup?.format || '2v2', method: d.matchup?.method || 'random', leftover: d.matchup?.leftover || 'bench', teams: clone(d.matchup?.teams || []), bench: clone(d.matchup?.bench || []), sel: null };
  const present = () => s.players.map((p, i) => p.status === 'geldi' && p.name ? i : -1).filter(i => i >= 0);
  const hist = () => new Set(d.matchup?.history || []);
  const draw = () => {
    const pl = s.players;
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, t]) => `<button class="${st[key] === v ? 'on' : ''}" data-k="${key}" data-v="${v}">${t}</button>`).join('')}</div>`;
    const card = (list, i, name, col) => `<div class="team-card" style="border-color:${col}"><h4 style="background:${col}">${esc(name)}</h4><ul>${list.map((x, j) => `<li class="${st.sel && st.sel.t === i && st.sel.j === j ? 'sel' : ''}" data-t="${i}" data-j="${j}">${esc(pl[x]?.name || '?')} <small>${esc(pl[x]?.pos || '')}${ui.showLevels ? ' · ' + (pl[x]?.level || 3) : ''}</small></li>`).join('')}</ul></div>`;
    const sizeN = +st.format[0];
    const info = st.teams.length > 2 && sizeN >= 4 ? `<p>${st.teams.length} takım: iki takım oynar, ${st.teams.length - 2} takım sırada bekler (kazanan kalır).</p>` : '';
    openModal(`<h3>👥 Eşleşme · ${esc(d.title)}</h3>
      <p>${present().length} oyuncu geldi olarak işaretli. Bir oyuncuya, sonra başka bir oyuncuya dokunarak yer değiştir.</p>
      <div class="m-label">Format</div>${seg('format', [['1v1', '1v1'], ['2v2', '2v2'], ['3v3', '3v3'], ['4v4', '4v4'], ['5v5', '5v5']])}
      <div class="m-label">Dağıtım</div>${seg('method', [['random', 'Rastgele'], ['pos', 'Pozisyona göre'], ['level', 'Seviyeye göre dengeli']])}
      <div class="m-label">Artan oyuncu</div>${seg('leftover', [['bench', 'Bekler, sırayla döner'], ['merge', 'Gruplara eklenir']])}
      <div class="m-actions" style="justify-content:flex-start"><button class="m-btn primary" data-a="gen">🎲 Dağıt</button><button class="m-btn" data-a="round">↻ Yeni tur</button><button class="m-btn" data-a="clear">Temizle</button></div>
      ${info}<div class="teams">${st.teams.map((t, i) => { const [n, c] = teamLabel(i); return card(t, i, `${n} (${t.length})`, c); }).join('')}${st.bench.length ? card(st.bench, -1, 'Bekleyen', '#cbd5e1') : ''}</div>
      <div class="m-actions"><button class="m-btn" data-a="cancel">Vazgeç</button><button class="m-btn green" data-a="save">Kaydet</button></div>`, card => {
      card.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { st[b.dataset.k] = b.dataset.v; draw(); });
      card.querySelectorAll('li[data-t]').forEach(li => li.onclick = () => {
        const t = +li.dataset.t, j = +li.dataset.j;
        if (!st.sel) { st.sel = { t, j }; draw(); return; }
        const A = st.sel.t < 0 ? st.bench : st.teams[st.sel.t], B = t < 0 ? st.bench : st.teams[t];
        [A[st.sel.j], B[j]] = [B[j], A[st.sel.j]]; st.sel = null; draw();
      });
      card.querySelector('[data-a="gen"]').onclick = card.querySelector('[data-a="round"]').onclick = () => {
        const r = buildTeams(present(), +st.format[0], st.method, st.leftover, hist());
        if (!r) { alertBox('Yeterli oyuncu yok', `${st.format} için en az ${+st.format[0]} oyuncu "geldi" olmalı.`).then(draw); return; }
        st.teams = r.teams; st.bench = r.bench; st.sel = null; draw();
      };
      card.querySelector('[data-a="clear"]').onclick = () => { st.teams = []; st.bench = []; draw(); };
      card.querySelector('[data-a="cancel"]').onclick = () => closeModal();
      card.querySelector('[data-a="save"]').onclick = () => {
        const h = new Set(d.matchup?.history || []);
        st.teams.forEach(t => { for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) h.add([t[i], t[j]].sort().join('-')); });
        d.matchup = st.teams.length ? { format: st.format, method: st.method, leftover: st.leftover, teams: st.teams, bench: st.bench, history: [...h].slice(-300) } : null;
        closeModal(); save(); renderSections(); renderMatchSummary(); render(); toast('Eşleşme kaydedildi');
      };
    });
  };
  draw();
}

/* ---------- kütüphane ---------- */
/* ---------- kütüphane & havuz ---------- */
let POOL = null;
async function loadPool() {
  if (POOL) return POOL;
  try { const r = await fetch('data/pool.json'); POOL = await r.json(); } catch (e) { POOL = { items: [] }; toast('Havuz yüklenemedi'); }
  return POOL;
}
const pst = id => (db.pool[id] ||= { st: 'new', uses: 0, last: 0 });
const ST_LBL = { new: 'Kontrol edilmedi', ok: 'Onaylandı', fix: 'Düzeltilecek' };
const ST_CLR = { new: '#94a3b8', ok: '#16a34a', fix: '#f59e0b' };
function poolToDrill(it) {
  const extra = [it.use ? 'Kullanım: ' + it.use : '', it.mistakes ? 'Sık hata: ' + it.mistakes : '', it.variation ? 'Varyasyon: ' + it.variation : ''].filter(Boolean).join('\n');
  return newDrill({ title: it.title, cat: it.cat, duration: it.duration || (it.kind === 'set' ? 5 : 8), transition: 1, intensity: it.intensity || 3, players: it.players || '', equip: it.equip || '',
    desc: it.desc + (extra ? '\n' + extra : ''), points: it.points || '', frames: clone(it.frames), poolId: it.id });
}
const SET_CATS = ['blob', 'slob', 'yarisaha'];
const effItem = it => { const e = db.poolEdits[it.id]; return e ? { ...it, ...e, _edited: true } : it; };
async function allPool() { const P = await loadPool(); return [...db.customPool.map(x => ({ ...x, _mine: true })), ...P.items.map(effItem)]; }
function addDrillToDay(d, secIdx) {
  const sec = sections()[secIdx] || sections()[0]; const si = sections().indexOf(sec); const at = si === aS ? aD + 1 : sec.drills.length;
  sec.drills.splice(at, 0, d); aS = si; aD = at; aF = 0; sec.open = true;
  renderSections(); loadDrillToBoard(); save(); toast(`"${d.title}" antrenmana eklendi`);
}
let libCtx = null;
function openLibrary(targetSec = aS, tab = ui.libTab || 'lib') {
  let q = '', cat = '', st = '', sort = 'use';
  const thumbCache = new Map();
  const draw = async () => {
    ui.libTab = tab; libCtx = { targetSec, draw };
    const isPool = tab !== 'lib';
    let list, cats;
    if (!isPool) { list = db.library.map(d => ({ ...d, _id: d.id })); }
    else { list = (await allPool()).filter(it => it.kind === (tab === 'set' ? 'set' : 'drill')).map(it => ({ ...it, _id: it.id })); }
    cats = CATS.filter(c => list.some(d => d.cat === c.k));
    const lq = q.toLocaleLowerCase('tr');
    list = list.filter(d => (!cat || d.cat === cat) && (!st || (st === 'mine' ? d._mine : st === 'edited' ? d._edited : pst(d._id).st === st)) && (!lq || [d.title, d.aka, d.desc, d.points].join(' ').toLocaleLowerCase('tr').includes(lq)));
    const byUse = (a, b) => (pst(b._id).uses - pst(a._id).uses) || (pst(b._id).last - pst(a._id).last) || a.title.localeCompare(b.title, 'tr');
    list.sort(sort === 'use' ? byUse : sort === 'level' ? ((a, b) => (a.level || 1) - (b.level || 1) || a.title.localeCompare(b.title, 'tr')) : ((a, b) => a.title.localeCompare(b.title, 'tr')));
    list = [...list.filter(d => d.pin && !pst(d._id).uses), ...list.filter(d => !(d.pin && !pst(d._id).uses))];
    const total = list.length; const shown = list.slice(0, 150);
    const ids = list.map(d => d._id);
    const item = d => {
      const ps = pst(d._id); const c = catOf(d.cat);
      const meta = [c.n, d.age, d.level ? 'Seviye ' + d.level : '', d.players, (+d.duration ? +d.duration + ' dk' : ''), d.frames?.length > 1 ? d.frames.length + ' adım' : ''].filter(Boolean).join(' · ');
      return `<div class="lib-item pool" style="--cat:${c.c}" data-open="${esc(d._id)}">
        <img class="lib-thumb" data-thumb="${esc(d._id)}" alt="" src="data:,">
        <div class="lib-main"><b>${esc(d.title || '(adsız)')}</b>${d.aka && d.aka !== d.title ? ` <small class="aka">${esc(d.aka)}</small>` : ''}${d.pin ? '<span class="mine-tag" style="background:#facc15;color:#111">YENİ · 3D DENEME</span>' : ''}${d._mine ? '<span class="mine-tag">Benim</span>' : ''}${d._edited ? '<span class="edit-tag">Düzenlendi</span>' : ''}
          <div class="lib-meta">${esc(meta)}${isPool || ps.uses ? ` · <span class="st-dot" style="background:${ST_CLR[ps.st]}"></span>${isPool ? ST_LBL[ps.st] : ''}${ps.uses ? ' · ' + ps.uses + '× kullanıldı' : ''}` : ''}</div>
          <p class="lib-desc">${esc(d.desc)}</p></div>
        <div class="lib-act"><button class="m-btn green" data-add="${esc(d._id)}">+ Güne</button><button class="m-btn" data-open-btn="${esc(d._id)}">👁 Önizle</button></div>
      </div>`;
    };
    openModal(`<h3>📚 ${tab === 'lib' ? 'Kütüphanem' : tab === 'set' ? 'Set Havuzu' : 'Drill Havuzu'}</h3>
      <div class="seg tabs"><button class="${tab === 'lib' ? 'on' : ''}" data-tab="lib">Kütüphanem</button><button class="${tab === 'drill' ? 'on' : ''}" data-tab="drill">Drill Havuzu</button><button class="${tab === 'set' ? 'on' : ''}" data-tab="set">Set Havuzu</button></div>
      <p>Eklenecek bölüm: <b>${esc(sections()[targetSec]?.title || '')}</b> · Bir öğeye dokun: önizleme açılır, oradan inceler, düzenler veya eklersin.</p>
      ${isPool ? `<div class="row-gap"><button class="m-btn primary" data-new="${tab}">+ Yeni ${tab === 'set' ? 'Set' : 'Drill'} (havuza)</button></div>` : ''}
      <input class="m-input" id="libQ" placeholder="Ara (ad, açıklama, öğretim noktası)…" value="${esc(q)}">
      <div class="seg"><button class="${!cat ? 'on' : ''}" data-c="">Tümü</button>${cats.map(c => `<button class="${cat === c.k ? 'on' : ''}" data-c="${c.k}">${c.n}</button>`).join('')}</div>
      <div class="lib-filters">${isPool ? `<select id="libSt" class="m-input"><option value="">Tüm durumlar</option>${Object.entries(ST_LBL).map(([k, v]) => `<option value="${k}" ${st === k ? 'selected' : ''}>${v}</option>`).join('')}<option value="mine" ${st === 'mine' ? 'selected' : ''}>Benim eklediklerim</option><option value="edited" ${st === 'edited' ? 'selected' : ''}>Düzenlediklerim</option></select>` : ''}
        <select id="libSort" class="m-input"><option value="use" ${sort === 'use' ? 'selected' : ''}>Sık kullanılanlar başta</option><option value="name" ${sort === 'name' ? 'selected' : ''}>Ada göre</option>${isPool ? `<option value="level" ${sort === 'level' ? 'selected' : ''}>Seviyeye göre</option>` : ''}</select>
        <span class="lib-count">${total} sonuç</span></div>
      <div class="lib-list">${shown.map(item).join('') || '<p>Sonuç yok.</p>'}${total > shown.length ? `<p>İlk ${shown.length} gösteriliyor, aramayı daralt.</p>` : ''}</div>
      <div class="m-actions">${tab === 'lib' ? '<button class="m-btn" data-a="savecur">Seçili drill\'i kaydet</button>' : ''}<button class="m-btn primary" data-a="close">Kapat</button></div>`, card => {
      const scrollEl = card.querySelector('.lib-list'); if (draw.scroll) scrollEl.scrollTop = draw.scroll;
      scrollEl.addEventListener('scroll', () => { draw.scroll = scrollEl.scrollTop; });
      const findP = async id => tab === 'lib' ? db.library.find(x => x.id === id) : (await allPool()).find(x => x.id === id);
      const qi = card.querySelector('#libQ'); qi.oninput = () => { q = qi.value; draw.scroll = 0; const p = qi.selectionStart; draw().then(() => { const n = $('libQ'); n.focus(); n.setSelectionRange(p, p); }); };
      card.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; cat = ''; st = ''; draw.scroll = 0; draw(); });
      card.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { cat = b.dataset.c; draw.scroll = 0; draw(); });
      const ss = card.querySelector('#libSt'); if (ss) ss.onchange = () => { st = ss.value; draw.scroll = 0; draw(); };
      card.querySelector('#libSort').onchange = e => { sort = e.target.value; draw(); };
      const open = id => openPreview({ src: tab === 'lib' ? 'lib' : 'pool', id, list: ids, onClose: draw });
      card.querySelectorAll('[data-open]').forEach(el => el.onclick = e => { if (e.target.closest('button,a')) return; open(el.dataset.open); });
      card.querySelectorAll('[data-open-btn]').forEach(b => b.onclick = () => open(b.dataset.openBtn));
      const nb = card.querySelector('[data-new]'); if (nb) nb.onclick = () => openPreview({ src: 'pool', isNew: true, kind: tab === 'set' ? 'set' : 'drill', list: [], onClose: draw });
      card.querySelectorAll('[data-add]').forEach(b => b.onclick = async () => {
        const src = await findP(b.dataset.add);
        const nd = tab === 'lib' ? (() => { const c = clone(src); c.id = uid('d'); c.matchup = null; return c; })() : poolToDrill(src);
        const ps = pst(b.dataset.add); ps.uses++; ps.last = Date.now(); addDrillToDay(nd, targetSec); draw();
      });
      const sc = card.querySelector('[data-a="savecur"]'); if (sc) sc.onclick = () => { saveToLib(drill()); draw(); };
      card.querySelector('[data-a="close"]').onclick = () => closeModal();
      const io = new IntersectionObserver(ents => ents.forEach(async en => {
        if (!en.isIntersecting) return; const img = en.target; io.unobserve(img);
        const it = await findP(img.dataset.thumb); const f = it?.frames?.[it.frames.length > 1 ? 1 : 0]; if (!f) { img.remove(); return; }
        if (!thumbCache.has(img.dataset.thumb)) thumbCache.set(img.dataset.thumb, thumbURL(f));
        img.src = thumbCache.get(img.dataset.thumb);
      }), { root: scrollEl });
      card.querySelectorAll('[data-thumb]').forEach(i => io.observe(i));
    });
  };
  draw();
}

/* ---------- önizleme / düzenleme ---------- */
let pv = null;
const PV_FIELDS = ['title', 'aka', 'cat', 'age', 'level', 'players', 'equip', 'duration', 'intensity', 'desc', 'points', 'mistakes', 'variation', 'use'];
async function openPreview(o) {
  let item;
  if (o.isNew) item = { id: null, kind: o.kind, cat: o.kind === 'set' ? 'yarisaha' : 'diger', title: '', aka: '', age: 'U12+', level: 1, players: '', equip: '', duration: o.kind === 'set' ? 5 : 8, intensity: 3, desc: '', points: '', mistakes: '', variation: '', use: '', sources: [], frames: [emptyFrame('half')], _mine: true };
  else if (o.src === 'lib') item = db.library.find(x => x.id === o.id);
  else item = (await allPool()).find(x => x.id === o.id);
  if (!item) return;
  if (!pv) {
    stopAnim(); if (v3on) exit3D(); if (videoOn) toggleVideo();
    $('pvBoard').appendChild($('leftPane')); $('pv').hidden = false;
    pv = { savedAF: aF };
  }
  Object.assign(pv, o, { item: clone(item), edit: !!o.isNew, isNew: !!o.isNew, confirm: null });
  pv.drill = { ...newDrill(), ...clone(item), id: 'pv_' + (item.id || 'new'), matchup: null };
  if (!pv.drill.frames?.length) pv.drill.frames = [emptyFrame('half')];
  aF = 0; document.body.classList.toggle('pv-ro', !pv.edit);
  loadDrillToBoard(); renderPv();
}
function closePreview() {
  if (!pv) return;
  const cb = pv.onClose, back = pv.savedAF;
  if (v3on) exit3D(); stopAnim();
  $('workspaceSplit').insertBefore($('leftPane'), $('rightPane'));
  pv = null; aF = back; $('pv').hidden = true; document.body.classList.remove('pv-ro');
  loadDrillToBoard(); if (cb) cb();
}
function pvStep(dir) {
  if (!pv || !pv.list?.length || pv.edit) return;
  const i = pv.list.indexOf(pv.id) + dir; if (i < 0 || i >= pv.list.length) return;
  openPreview({ src: pv.src, id: pv.list[i], list: pv.list, onClose: pv.onClose });
}
function renderPv() {
  const it = pv.item, isPool = pv.src === 'pool', c = catOf(it.cat);
  const i = pv.list?.indexOf(pv.id) ?? -1;
  $('pvPos').textContent = i >= 0 ? `${i + 1} / ${pv.list.length}` : '';
  $('pvPrev').disabled = pv.edit || i <= 0; $('pvNext').disabled = pv.edit || i < 0 || i >= pv.list.length - 1;
  const secOpts = sections().map((s, k) => `<option value="${k}" ${k === (libCtx?.targetSec ?? aS) ? 'selected' : ''}>${k + 1}. ${esc(s.title)}</option>`).join('');
  const el = $('pvInfo');
  if (!pv.edit) {
    const pts = (it.points || '').split('\n').filter(Boolean); const ps = isPool && it.id ? pst(it.id) : null;
    el.innerHTML = `<h2>${esc(it.title || '(adsız)')}${it._mine ? '<span class="mine-tag">Benim</span>' : ''}${it._edited ? '<span class="edit-tag">Düzenlendi</span>' : ''}</h2>${it.aka ? `<div class="aka">${esc(it.aka)}</div>` : ''}
      <div class="pv-meta">${[c.n, it.age, it.level ? 'Seviye ' + it.level : '', it.players, +it.duration ? +it.duration + ' dk' : '', it.intensity ? 'Yoğunluk ' + it.intensity + '/5' : '', it.equip].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
      ${it.desc ? `<p>${esc(it.desc)}</p>` : ''}
      ${pts.length ? `<div class="m-label">${it.kind === 'set' ? 'Okuma opsiyonları' : 'Öğretim noktaları'}</div><ul class="warn-list">${pts.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${it.use ? `<p><b>Kullanım:</b> ${esc(it.use)}</p>` : ''}${it.mistakes ? `<p><b>Sık hata:</b> ${esc(it.mistakes)}</p>` : ''}${it.variation ? `<p><b>Varyasyon:</b> ${esc(it.variation)}</p>` : ''}
      ${it.sources?.length ? `<p class="src">Kaynaklar (konu sayfaları): ${it.sources.map(s => `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a>`).join(' · ')}</p>` : ''}
      ${ps ? `<div class="m-label">Durum: ${ST_LBL[ps.st]}${ps.uses ? ' · ' + ps.uses + '× kullanıldı' : ''}</div><div class="row-gap"><button class="m-btn" data-pst="ok">✓ Onayla</button><button class="m-btn" data-pst="fix">⚠ Düzeltilecek</button><button class="m-btn" data-pst="new">↺ Kontrol edilmedi</button></div>` : ''}
      <div class="pv-actions">
        <div class="pv-add"><select id="pvSec" aria-label="Bölüm">${secOpts}</select><button class="m-btn green" data-pva="add">+ Antrenmana ekle</button></div>
        ${isPool ? '<button class="m-btn" data-pva="fav">⭐ Kütüphaneme</button>' : ''}
        <button class="m-btn primary" data-pva="edit">✎ Düzenle</button>
        ${isPool && it._edited ? `<button class="m-btn" data-pva="orig">${pv.confirm === 'orig' ? 'Emin misin? Tekrar dokun' : '↺ Orijinale dön'}</button>` : ''}
        ${(it._mine && it.id) || pv.src === 'lib' ? `<button class="m-btn danger" data-pva="del">${pv.confirm === 'del' ? 'Emin misin? Tekrar dokun' : '🗑 Sil'}</button>` : ''}
      </div>`;
  } else {
    const catList = CATS.filter(x => it.kind === 'set' ? SET_CATS.includes(x.k) : !SET_CATS.includes(x.k) || pv.src === 'lib');
    const f = (k, l, t = 'text') => `<label>${l}<input ${t === 'number' ? 'type="number" min="0"' : ''} data-pf="${k}" value="${esc(it[k] ?? '')}"></label>`;
    const ta = (k, l) => `<label>${l}<textarea data-pf="${k}">${esc(it[k] ?? '')}</textarea></label>`;
    el.innerHTML = `<h2>${pv.isNew ? 'Yeni ' + (it.kind === 'set' ? 'set' : 'drill') : 'Düzenle'}</h2>
      <p class="roster-hint">Diyagramı soldaki araçlarla çiz. Yeni adım için "+ Sonraki Adım". Kaydedince ${isPool && !it._mine ? 'havuzdaki orijinal korunur, senin versiyonun kullanılır' : 'değişiklik saklanır'}.</p>
      ${f('title', 'Başlık')}${f('aka', 'Bilinen adı (İngilizce vb.)')}
      <div class="pv-grid"><label>Kategori<select data-pf="cat">${catList.map(x => `<option value="${x.k}" ${x.k === it.cat ? 'selected' : ''}>${x.n}</option>`).join('')}</select></label>
      ${f('age', 'Yaş (ör. U12+)')}${f('level', 'Seviye (1-3)', 'number')}${f('duration', 'Süre (dk)', 'number')}${f('intensity', 'Yoğunluk (1-5)', 'number')}${f('players', 'Oyuncu')}</div>
      ${f('equip', 'Malzeme')}${ta('desc', 'Açıklama / organizasyon')}${ta('points', it.kind === 'set' ? 'Okuma opsiyonları (her satır bir madde)' : 'Öğretim noktaları (her satır bir madde)')}
      ${ta('mistakes', 'Sık hata')}${ta('variation', 'Varyasyon')}${it.kind === 'set' ? ta('use', 'Kullanım') : ''}
      <div class="pv-actions"><button class="m-btn green" data-pva="save">💾 Kaydet</button><button class="m-btn" data-pva="cancel">Vazgeç</button></div>`;
  }
  el.querySelectorAll('[data-pst]').forEach(b => b.onclick = () => { pst(it.id).st = b.dataset.pst; save(); renderPv(); });
  el.querySelectorAll('[data-pva]').forEach(b => b.onclick = () => pvAction(b.dataset.pva));
}
function pvAction(a) {
  const it = pv.item, isPool = pv.src === 'pool';
  if (a !== pv.confirm) pv.confirm = null;
  if (a === 'add') {
    const sec = +$('pvSec').value;
    const nd = isPool ? poolToDrill(it) : (() => { const c = clone(it); c.id = uid('d'); c.matchup = null; return c; })();
    if (it.id) { const ps = pst(it.id); ps.uses++; ps.last = Date.now(); }
    const keep = pv.onClose; pv.onClose = null; closePreview(); closeModal(); addDrillToDay(nd, sec); return;
  }
  if (a === 'fav') { const d = poolToDrill(it); d.id = uid('lib'); db.library.unshift(d); save(); toast('⭐ Kütüphanene eklendi'); return; }
  if (a === 'edit') { pv.edit = true; document.body.classList.remove('pv-ro'); loadDrillToBoard(); renderPv(); return; }
  if (a === 'cancel') { if (pv.isNew) { closePreview(); return; } pv.edit = false; pv.drill.frames = clone(it.frames || [emptyFrame()]); aF = 0; document.body.classList.add('pv-ro'); loadDrillToBoard(); renderPv(); return; }
  if (a === 'orig' || a === 'del') {
    if (pv.confirm !== a) { pv.confirm = a; renderPv(); return; }
    if (a === 'orig') { delete db.poolEdits[it.id]; save(); toast('Orijinal haline döndü'); openPreview({ src: pv.src, id: it.id, list: pv.list, onClose: pv.onClose }); return; }
    if (pv.src === 'lib') db.library = db.library.filter(x => x.id !== it.id); else db.customPool = db.customPool.filter(x => x.id !== it.id);
    save(); toast('Silindi'); pv.list = (pv.list || []).filter(x => x !== it.id); closePreview(); return;
  }
  if (a === 'save') {
    const v = {}; $('pvInfo').querySelectorAll('[data-pf]').forEach(x => { v[x.dataset.pf] = ['level', 'duration', 'intensity'].includes(x.dataset.pf) ? (parseInt(x.value) || 0) : x.value; });
    if (!v.title?.trim()) { toast('Başlık gerekli'); return; }
    v.frames = clone(pv.drill.frames);
    let id = it.id;
    if (pv.src === 'lib') { const d = db.library.find(x => x.id === id); Object.assign(d, v); }
    else if (it._mine) {
      if (!id) { id = uid('my'); db.customPool.unshift({ id, kind: it.kind, sources: [], ...v }); }
      else Object.assign(db.customPool.find(x => x.id === id), v);
    } else { db.poolEdits[id] = v; pst(id).st = 'ok'; }
    save(); toast('💾 Kaydedildi');
    openPreview({ src: pv.src, id, list: pv.list?.length ? pv.list : [id], onClose: pv.onClose });
  }
}
function saveToLib(d) {
  const ex = db.library.find(x => x.title.trim().toLocaleLowerCase('tr') === d.title.trim().toLocaleLowerCase('tr'));
  const c = clone(d); c.matchup = null; c.videoAnn = [];
  if (ex) { c.id = ex.id; db.library[db.library.indexOf(ex)] = c; toast('Kütüphanedeki drill güncellendi'); }
  else { c.id = uid('lib'); db.library.unshift(c); toast('Kütüphaneye kaydedildi'); }
  save();
}

/* ---------- sayaç (tek drill) ---------- */
let timerSec = 300, timerInit = 300, timerInt = null;
function timerUI() {
  const f = fmt(timerSec); $('timerDisplay').textContent = f; const h = $('hudDigits'); h.textContent = f;
  h.classList.toggle('danger', timerSec <= 15); h.classList.toggle('warning', timerSec > 15 && timerSec <= 45);
  $('hudProgressFill').style.width = clamp(timerInit ? timerSec / timerInit * 100 : 0, 0, 100) + '%';
}
function timerStop() { clearInterval(timerInt); timerInt = null; $('timerToggleBtn').textContent = '▶'; $('timerToggleBtn').classList.remove('active'); $('hudToggleBtn').textContent = '▶ Başlat'; $('hudToggleBtn').className = 'hud-btn play'; }
function timerToggle() {
  if (timerInt) return timerStop();
  $('digitalClockHud').classList.add('visible');
  $('timerToggleBtn').textContent = '⏸'; $('timerToggleBtn').classList.add('active'); $('hudToggleBtn').textContent = '⏸ Duraklat'; $('hudToggleBtn').className = 'hud-btn pause';
  timerInt = setInterval(() => { if (timerSec > 0) { timerSec--; timerUI(); } else { timerStop(); buzzer(); toast('SÜRE BİTTİ!'); } }, 1000);
}
let actx = null;
function beep(freq = 880, dur = 0.18, type = 'square', vol = 0.25) {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = freq; g.gain.value = vol; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur); } catch (e) { }
}
const buzzer = () => beep(185, 1.2, 'sawtooth', 0.4);
(function hudDrag() {
  const hud = $('digitalClockHud'), bar = $('hudDragBar'); let ox = 0, oy = 0;
  bar.addEventListener('pointerdown', e => {
    if (e.target.tagName === 'BUTTON') return; bar.setPointerCapture(e.pointerId);
    const r = hud.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top;
    hud.style.transform = 'none'; hud.style.left = r.left + 'px'; hud.style.top = r.top + 'px';
    const mv = ev => { hud.style.left = clamp(ev.clientX - ox, 5, innerWidth - 220) + 'px'; hud.style.top = clamp(ev.clientY - oy, 10, innerHeight - 120) + 'px'; };
    bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', () => bar.removeEventListener('pointermove', mv), { once: true });
  });
})();

/* ---------- canlı mod ---------- */
const live = { on: false, s: 0, d: 0, phase: 'expl', t0: 0, remain: 0, paused: false, pauseAt: 0, warned: false, int: null, wake: null, animT0: 0, animReq: null };
function flat() { const out = []; sections().forEach((sec, s) => sec.drills.forEach((d, i) => out.push({ s, i, d }))); return out; }
function logEv(e, d) { S().log.events.push({ t: Date.now(), e, d: d?.id || null }); save(); }
async function liveStart(s, i) {
  if (live.on && !(await confirmBox('Canlı mod zaten açık', 'Bu drill\'den yeniden başlatılsın mı? Önceki kayıtlar korunur.', 'Buradan başlat', 'primary'))) { liveOpen(); return; }
  const ev = S().log.events;
  if (ev.length && !live.on) {
    const r = await dialog('Önceki kayıt var', 'Bu günün canlı mod kaydı var. Ne yapalım?', [{ t: 'Vazgeç', v: 0 }, { t: 'Kayda devam et', v: 1, cls: 'primary' }, { t: 'Sıfırdan başla', v: 2, cls: 'danger' }]);
    if (!r) return; if (r === 2) S().log.events = [];
  }
  Object.assign(live, { on: true, s, d: i, paused: false });
  liveEnterExpl(true);
  try { live.wake = await navigator.wakeLock?.request('screen'); } catch (e) { }
  try { if (NATIVE) await NP().KeepAwake?.keepAwake(); } catch (e) { }
  clearInterval(live.int); live.int = setInterval(liveTick, 250);
  liveOpen();
}
const liveDrill = () => sections()[live.s]?.drills[live.d];
function liveEnterExpl(first) {
  const d = liveDrill(); if (!d) return liveFinish();
  live.warned = false;
  if (d.autoStart && !first) return liveStartDrill();
  live.phase = 'expl'; live.t0 = Date.now(); logEv('expl', d); liveRender();
}
function liveStartDrill() {
  const d = liveDrill(); live.phase = 'drill'; live.t0 = Date.now(); live.remain = (+d.duration || 0) * 60; live.warned = false;
  logEv('start', d); beep(1200, 0.12); liveRender();
}
function liveEndDrill(auto) {
  const d = liveDrill(); logEv('end', d); if (auto) buzzer(); else beep(600, 0.2);
  liveAdvance(1);
}
function liveAdvance(dir) {
  const L = flat(); const idx = L.findIndex(x => x.s === live.s && x.i === live.d) + dir;
  if (idx >= L.length) return liveFinish();
  if (idx < 0) return;
  live.s = L[idx].s; live.d = L[idx].i; liveEnterExpl(false);
}
function liveFinish() {
  live.phase = 'done'; logEv('finish', null); liveRender();
  setTimeout(() => { liveClose(true); openReport(); }, 600);
}
function liveClose(stop) {
  $('live').hidden = true; cancelAnimationFrame(live.animReq);
  if (stop) { live.on = false; clearInterval(live.int); try { live.wake?.release(); } catch (e) { } try { if (NATIVE) NP().KeepAwake?.allowSleep(); } catch (e) { } $('liveDock').hidden = true; }
  else $('liveDock').hidden = !live.on;
}
function liveOpen() { $('live').hidden = false; $('liveDock').hidden = true; liveRender(); liveAnim(); }
function liveElapsed() { return ((live.paused ? live.pauseAt : Date.now()) - live.t0) / 1000; }
function liveTick() {
  if (!live.on || live.paused) { liveClockUI(); return; }
  if (live.phase === 'drill') {
    const left = live.remain - liveElapsed();
    if (left <= 30 && !live.warned && live.remain > 45) { live.warned = true; beep(880, 0.15); setTimeout(() => beep(880, 0.15), 250); }
    if (left <= 0) { liveEndDrill(true); return; }
  }
  liveClockUI();
}
function liveClockUI() {
  const c = $('lvClock'); let txt;
  if (live.phase === 'drill') { const left = live.remain - liveElapsed(); txt = fmt(left); c.className = 'lv-clock' + (left <= 15 ? ' danger' : left <= 45 ? ' warn' : ''); }
  else if (live.phase === 'expl') { txt = fmt(liveElapsed()); c.className = 'lv-clock expl'; }
  else { txt = '✓'; c.className = 'lv-clock'; }
  c.textContent = txt; $('liveDockTime').textContent = txt;
}
function liveRender() {
  const d = liveDrill(); if (!d) return;
  const tag = $('lvPhaseTag'), big = $('lvBig');
  tag.className = 'live-tag ' + (live.phase === 'drill' ? 'drill' : live.phase === 'done' ? 'done' : '');
  tag.textContent = live.phase === 'drill' ? 'DRİLL' : live.phase === 'done' ? 'BİTTİ' : 'ANLATIM / TOPLANMA';
  $('lvCode').textContent = `${live.s + 1}.${live.d + 1} · ${catOf(d.cat).n}`;
  $('lvTitle').textContent = d.title;
  $('lvSub').textContent = live.phase === 'expl' ? `Anlatım süresi ileri sayıyor · Drill ${+d.duration} dk` : live.phase === 'drill' ? (d.success ? 'Başarı: ' + d.success : `${+d.duration} dk`) : '';
  big.textContent = live.phase === 'expl' ? 'BAŞLA' : live.phase === 'drill' ? 'BİTİR' : 'RAPOR';
  big.className = 'lv-big' + (live.phase === 'drill' ? ' stop' : live.phase === 'done' ? ' next' : '');
  $('lvPause').textContent = live.paused ? '▶ Devam' : '⏸ Duraklat';
  const pts = (d.points || '').split('\n').map(x => x.trim()).filter(Boolean);
  $('lvPoints').innerHTML = (d.desc ? `<p>${esc(d.desc)}</p>` : '') + (pts.length ? `<ul>${pts.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : '');
  const m = d.matchup, pl = S().players;
  $('lvGroups').innerHTML = m?.teams?.length ? m.teams.map((t, i) => { const [n, c] = teamLabel(i); return `<span class="lv-group" style="background:${c}">${n}: ${t.map(x => esc(pl[x]?.name?.split(' ')[0] || '?')).join(', ')}</span>`; }).join('') + (m.bench?.length ? `<span class="lv-group" style="background:#cbd5e1">Bekleyen: ${m.bench.map(x => esc(pl[x]?.name?.split(' ')[0] || '?')).join(', ')}</span>` : '') : '';
  const L = flat(); const idx = L.findIndex(x => x.s === live.s && x.i === live.d); const nx = L[idx + 1];
  $('lvNext').textContent = nx ? `Sıradaki: ${nx.d.title} (${+nx.d.duration} dk)` : 'Son drill';
  liveClockUI(); live.animT0 = performance.now();
}
function liveAnim() {
  cancelAnimationFrame(live.animReq);
  const c = $('lvCanvas'), g = c.getContext('2d');
  const step = now => {
    if ($('live').hidden) return;
    const d = liveDrill(); if (!d) return;
    const fr = d.frames; const k = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round((c.clientWidth || 360) * k), h = Math.round(w * aspectOf(fr[0]));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const l = mkLayout(w, h, fr[0].courtType, k * 0.8);
    if (fr.length < 2) paintFrame(g, l, fr[0], { drill: d });
    else {
      const seg = 1700, hold = 600, cyc = seg + hold, n = fr.length - 1; const el = (now - live.animT0) % (cyc * n);
      const i = Math.floor(el / cyc), t = Math.min(1, (el - i * cyc) / seg);
      paintFrame(g, l, fr[i], { state: stateAt(fr[i], fr[i + 1], t, fr[i].courtType, fr[i - 1]), linesFrame: fr[i], lineAlpha: 0.4, drill: d });
    }
    live.animReq = requestAnimationFrame(step);
  };
  live.animReq = requestAnimationFrame(step);
}

/* ---------- rapor ---------- */
function computeReport(s) {
  const ev = s.log.events; if (!ev.length) return null;
  const all = []; s.sections.forEach((sec, si) => sec.drills.forEach((d, di) => all.push({ d, code: `${si + 1}.${di + 1}` })));
  const rows = all.map(({ d, code }) => ({ code, title: d.title, plan: (+d.duration || 0) * 60, expl: 0, active: 0, logged: false, id: d.id }));
  const byId = Object.fromEntries(rows.map(r => [r.id, r]));
  let cur = null; // {type, id, t}
  for (const e of ev) {
    if (cur && byId[cur.id]) { const dt = (e.t - cur.t) / 1000; if (cur.type === 'expl') byId[cur.id].expl += dt; if (cur.type === 'start') byId[cur.id].active += dt; }
    if (e.e === 'expl' || e.e === 'start') { cur = { type: e.e, id: e.d, t: e.t }; if (byId[e.d]) byId[e.d].logged = true; }
    else if (e.e === 'pause') cur = cur ? { ...cur, type: 'pause-' + cur.type } : null;
    else if (e.e === 'resume') cur = cur ? { ...cur, type: cur.type.replace('pause-', ''), t: e.t } : null;
    else if (e.e === 'end' || e.e === 'finish') cur = null;
    else if (cur) cur = { ...cur, t: e.t };
  }
  const first = ev[0].t, last = ev[ev.length - 1].t;
  const total = (last - first) / 1000;
  const active = rows.reduce((a, r) => a + r.active, 0), expl = rows.reduce((a, r) => a + r.expl, 0);
  return { rows, total, active, expl, eff: total > 0 ? active / total : 0, date: s.metaDate, at: Date.now() };
}
const mm = s => (s < 0 ? '-' : '') + fmt(Math.abs(s));
function openReport() {
  const s = S(); const r = computeReport(s);
  if (r) s.report = { eff: r.eff, active: r.active, total: r.total, expl: r.expl, date: r.date, at: r.at };
  save();
  const hist = db.sessions.filter(x => x.report).slice().sort((a, b) => (a.report.at || 0) - (b.report.at || 0)).slice(-10);
  const logged = r ? r.rows.filter(x => x.logged) : [];
  const longest = logged.slice().sort((a, b) => b.expl - a.expl).slice(0, 3).filter(x => x.expl > 60);
  const dev = logged.filter(x => x.active > 0).map(x => ({ ...x, diff: x.active - x.plan })).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).slice(0, 3).filter(x => Math.abs(x.diff) > 60);
  openModal(`<h3>📊 Antrenman Raporu · ${esc(s.metaDate)}</h3>
    ${!r ? '<p>Bu gün için canlı mod kaydı yok. Canlı modu kullandığında her drill\'in anlatım ve aktif süresi burada görünür.</p>' : `
    <div class="rep-big">
      <div class="rep-kpi accent"><b>%${Math.round(r.eff * 100)}</b><span>Verim (aktif / toplam)</span></div>
      <div class="rep-kpi"><b>${mm(r.active)}</b><span>Aktif çalışma</span></div>
      <div class="rep-kpi"><b>${mm(r.expl)}</b><span>Anlatım / bekleme</span></div>
      <div class="rep-kpi"><b>${mm(r.total)}</b><span>Toplam süre</span></div>
    </div>
    <div style="overflow-x:auto"><table class="rep-table"><thead><tr><th>Drill</th><th class="n">Plan</th><th class="n">Anlatım</th><th class="n">Aktif</th><th class="n">Fark</th></tr></thead><tbody>
    ${r.rows.map(x => `<tr><td>${x.code} ${esc(x.title)}</td><td class="n">${mm(x.plan)}</td>${x.logged ? `<td class="n">${mm(x.expl)}</td><td class="n">${mm(x.active)}</td><td class="n">${x.active ? (x.active - x.plan >= 0 ? '+' : '') + mm(x.active - x.plan) : '–'}</td>` : '<td class="n" colspan="3">kayıt yok</td>'}</tr>`).join('')}
    </tbody></table></div>
    ${longest.length ? `<div class="m-label">En uzun anlatım / bekleme</div><ul class="warn-list">${longest.map(x => `<li>${x.code} ${esc(x.title)}: ${mm(x.expl)}</li>`).join('')}</ul>` : ''}
    ${dev.length ? `<div class="m-label">Plandan en çok sapan</div><ul class="warn-list">${dev.map(x => `<li>${x.code} ${esc(x.title)}: ${x.diff > 0 ? '+' : ''}${mm(x.diff)}</li>`).join('')}</ul>` : ''}`}
    ${hist.length > 1 ? `<div class="m-label">Günlere göre verim</div><div class="bars">${hist.map(x => `<div class="bar-row"><span>${esc(x.metaDate)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round(x.report.eff * 100)}%"></div></div><span>%${Math.round(x.report.eff * 100)}</span></div>`).join('')}</div>` : ''}
    <label class="note-lbl">Ne iyi gitti?<textarea class="matchups-textarea" id="repGood">${esc(s.notes.good)}</textarea></label>
    <label class="note-lbl">Ne tekrar edilmeli?<textarea class="matchups-textarea" id="repRepeat">${esc(s.notes.repeat)}</textarea></label>
    <div class="m-actions">${r ? '<button class="m-btn danger" data-a="reset">Kaydı sıfırla</button>' : ''}<button class="m-btn primary" data-a="close">Kaydet ve kapat</button></div>`, card => {
    card.querySelector('[data-a="close"]').onclick = () => {
      s.notes.good = $('repGood').value; s.notes.repeat = $('repRepeat').value; save(); closeModal();
      document.querySelectorAll('[data-bind^="notes."]').forEach(el => el.value = getPath(s, el.dataset.bind) ?? '');
    };
    const rs = card.querySelector('[data-a="reset"]');
    if (rs) rs.onclick = async () => { closeModal(); if (await confirmBox('Canlı mod kaydı silinsin mi?', 'Bu günün süre kayıtları silinecek.')) { s.log.events = []; s.report = null; save(); toast('Kayıt sıfırlandı'); } };
  });
}

/* ---------- dışa aktarma / yedek ---------- */
let lastImg = null;
function frameEmpty(f) { return !f.tokens.length && !f.lines.length && !f.ball; }
function boardURL(f, w, d) {
  const h = Math.round(w * aspectOf(f)); const c = document.createElement('canvas'); c.width = w; c.height = h;
  paintFrame(c.getContext('2d'), mkLayout(w, h, f.courtType, w / 600), f, { drill: d }); return c.toDataURL('image/jpeg', 0.88);
}
function buildSheet() {
  const s = S(), d = drill(), sc = schedule();
  const pl = s.players; const nm = i => esc(pl[i]?.name || '?');
  const total = `${sc.work} dk${sc.trans ? ' + ' + sc.trans + ' geçiş' : ''} · ${hhmm(toMin(s.startTime))}–${hhmm(sc.end)}`;
  const drills = s.sections.map((sec, si) => `<div class="sh-sec"><h3><span>${si + 1}. ${esc(sec.title)}</span><span>${sec.drills.reduce((a, x) => a + (+x.duration || 0), 0)} dk</span></h3>${sec.drills.map((x, di) => {
    const r = sc.map[x.id]; const f0 = x.frames[0]; const img = f0 && !frameEmpty(f0);
    const pts = (x.points || '').split('\n').map(t => t.trim()).filter(Boolean);
    const m = x.matchup?.teams?.length ? x.matchup.teams.map((t, i) => `${teamLabel(i)[0]}: ${t.map(nm).join(', ')}`).join(' · ') : '';
    return `<div class="sh-dr ${img ? '' : 'noimg'}" style="--cat:${catOf(x.cat).c}">${img ? `<img src="${thumbURL(f0)}" alt="">` : ''}<div>
      <div class="r1"><b>${si + 1}.${di + 1} ${esc(x.title)}</b><span class="tm">${r ? hhmm(r.start) + '–' + hhmm(r.end) : ''} · ${+x.duration || 0} dk</span></div>
      ${x.desc ? `<div class="ds">${esc(x.desc)}</div>` : ''}${pts.length ? `<ul>${pts.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      ${m ? `<div class="gr">👥 ${m}</div>` : ''}</div></div>`;
  }).join('')}</div>`).join('');
  const roster = pl.map((p, i) => p.name ? `<span class="${p.status}">${i + 1}. ${esc(p.name)}${p.pos ? ' (' + p.pos + ')' : ''}</span>` : '').filter(Boolean).join(' · ');
  const steps = d.frames.length > 1 ? `<div class="sh-steps">${d.frames.map((f, i) => `<figure><figcaption>Adım ${i + 1}</figcaption><img src="${thumbURL(f)}" alt=""></figure>`).join('')}</div>` : '';
  const el = document.createElement('div'); el.className = 'sheet';
  el.innerHTML = `<div class="sh-head"><div><div class="b">${esc(s.brand)}</div><h1>${esc(s.mainTitle)}</h1><div class="t">${esc(s.metaTeam)}</div></div>
    <div class="sh-meta"><span>${esc(s.lblDate)} ${esc(s.metaDate)}</span><span>${esc(s.lblNo)} ${esc(s.metaNo)}</span><span>${esc(s.lblTime)} ${esc(total)}</span><span>Katılım: ${pl.filter(p => p.status === 'geldi' && p.name).length}/${pl.filter(p => p.name).length}</span></div></div>
    ${s.metaTarget || s.metaEquip ? `<div class="sh-info"><div><b>${esc(s.lblTarget)}</b> ${esc(s.metaTarget)}</div><div><b>${esc(s.lblEquip)}</b> ${esc(s.metaEquip)}</div></div>` : ''}
    <div class="sh-body"><div class="sh-left"><div class="sh-cap"><small>${aS + 1}.${aD + 1}</small> ${esc(d.title)}</div><img class="sh-board" src="${boardURL(frame(), 1200, d)}" alt="">${steps}</div>
    <div class="sh-right">${drills}<div class="sh-roster"><h4>${esc(s.lblRoster)}</h4>${roster}</div>
    ${s.notes.day ? `<div class="sh-roster"><h4>NOTLAR</h4><div class="sh-notes">${esc(s.notes.day)}</div></div>` : ''}</div></div>`;
  document.body.appendChild(el);
  for (const t of ['t1', 't2', 't3']) { if (el.scrollHeight <= 1131) break; el.classList.add(t); }
  return el;
}
async function exportImg(mode) {
  toast('⏳ Tek sayfa çıktı hazırlanıyor…');
  let sheet = null;
  try {
    sheet = buildSheet();
    await Promise.all([...sheet.querySelectorAll('img')].map(i => i.decode?.().catch(() => { })));
    if (!window.html2canvas) throw new Error('html2canvas yok');
    const h = Math.max(1131, sheet.scrollHeight);
    const c = await window.html2canvas(sheet, { scale: 1.5, backgroundColor: '#ffffff', width: 1600, height: h, windowWidth: 1600, x: 0, y: 0, scrollX: 0, scrollY: 0, onclone: doc => { const sh = doc.querySelector('.sheet'); if (sh) { sh.style.left = '0px'; sh.style.position = 'absolute'; } } });
    lastImg = c.toDataURL('image/jpeg', 0.92);
  } catch (e) { console.error(e); lastImg = canvas.toDataURL('image/jpeg', 0.92); }
  sheet?.remove();
  $('exportPreviewImg').src = lastImg; $('exportOverlay').classList.add('open');
  if (mode === 'pdf') pdfOut(); else download(lastImg, `Playbook_${S().metaNo || '1'}.jpg`);
}
const NATIVE = !!window.Capacitor?.isNativePlatform?.();
const NP = () => window.Capacitor?.Plugins || {};
async function nativeSave(href, name) { // APK içinde: dosyayı yaz, paylaş menüsünü aç
  try {
    let b64;
    if (href.startsWith('data:')) b64 = href.split(',')[1];
    else { const blob = await (await fetch(href)).blob(); b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); }); }
    const w = await NP().Filesystem.writeFile({ path: name, data: b64, directory: 'CACHE' });
    await NP().Share.share({ title: name, dialogTitle: 'Kaydet veya paylaş', files: [w.uri] });
  } catch (e) { if (!String(e?.message || e).includes('cancel')) toast('Paylaşılamadı: ' + (e?.message || e)); }
}
function download(href, name) {
  if (NATIVE) { nativeSave(href, name); return; }
  const a = document.createElement('a'); a.download = name; a.href = href; document.body.appendChild(a); a.click(); a.remove();
}
function pdfOut() {
  if (!lastImg) return;
  if (window.jspdf?.jsPDF) {
    const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight();
    const img = $('exportPreviewImg'); const r = img.naturalHeight / img.naturalWidth || 0.6;
    let w = W - 10, h = w * r; if (h > H - 10) { h = H - 10; w = h / r; }
    pdf.addImage(lastImg, 'JPEG', (W - w) / 2, 5, w, h); const pn = `Playbook_${S().metaNo || '1'}.pdf`; if (NATIVE) nativeSave(pdf.output('datauristring'), pn); else { pdf.save(pn); toast('📄 PDF indirildi'); }
  } else window.print();
}
async function shareImg() {
  if (!lastImg) return;
  if (NATIVE) return nativeSave(lastImg, `Playbook_${S().metaNo || '1'}.jpg`);
  try { const b = await (await fetch(lastImg)).blob(); const f = new File([b], 'Playbook.jpg', { type: 'image/jpeg' }); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ title: 'Playbook', files: [f] }); return; } } catch (e) { }
  alertBox('Paylaşım desteklenmiyor', 'Görselin üzerine basılı tutarak kaydedebilirsin.');
}
function backup() {
  const json = JSON.stringify({ app: 'personalist-playbook', v: 18, at: new Date().toISOString(), lastActiveId: curId, uiSettings: ui, sessions: db.sessions, library: db.library, poolState: db.pool, poolEdits: db.poolEdits, customPool: db.customPool });
  const d = new Date(); const name = `Playbook_yedek_${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}.json`;
  try { download(URL.createObjectURL(new Blob([json], { type: 'application/json' })), name); } catch (e) { }
  openModal(`<h3>💾 Yedek</h3><p>Yedek dosyası indirildi (${esc(name)}). İndirme engellendiyse aşağıdaki metni kopyalayıp bir yere sakla.</p><textarea class="m-code" readonly>${esc(json)}</textarea>
    <div class="m-actions"><button class="m-btn" data-a="copy">Kopyala</button><button class="m-btn primary" data-a="close">Kapat</button></div>`, c => {
    c.querySelector('[data-a="copy"]').onclick = () => navigator.clipboard?.writeText(json).then(() => toast('Kopyalandı'), () => toast('Kopyalanamadı'));
    c.querySelector('[data-a="close"]').onclick = () => closeModal();
  });
}
async function restoreFrom(text) {
  let p; try { p = JSON.parse(text); } catch (e) { return alertBox('Dosya okunamadı', 'Bu bir Playbook yedeği değil.'); }
  if (!p.sessions) { // tek oturum şablonu
    if (p.sections) { const s = migrateSession({ ...p, id: uid('ses_imp') }); db.sessions.unshift(s); curId = s.id; save(true); loadSessionToUI(); toast('✅ Şablon yüklendi'); return; }
    return alertBox('Dosya okunamadı', 'Bu bir Playbook yedeği değil.');
  }
  const r = await dialog('Yedek geri yüklensin mi?', `${p.sessions.length} antrenman günü ve ${(p.library || []).length} kütüphane drill'i bulundu.`, [{ t: 'Vazgeç', v: 0 }, { t: 'Birleştir', v: 1, cls: 'primary' }, { t: 'Hepsini değiştir', v: 2, cls: 'danger' }]);
  if (!r) return;
  const ss = p.sessions.map(migrateSession);
  if (r === 2) { db.sessions = ss; db.library = p.library || []; db.pool = p.poolState || {}; db.poolEdits = p.poolEdits || {}; db.customPool = p.customPool || []; }
  else {
    db.pool = Object.assign({}, p.poolState || {}, db.pool); db.poolEdits = Object.assign({}, p.poolEdits || {}, db.poolEdits); for (const c of (p.customPool || [])) if (!db.customPool.find(x => x.id === c.id)) db.customPool.push(c); for (const s of ss) if (!db.sessions.find(x => x.id === s.id)) db.sessions.push(s); for (const d of (p.library || [])) if (!db.library.find(x => x.id === d.id)) db.library.push(d); }
  db.library = db.library.map(d => newDrill(d));
  curId = db.sessions[0].id; save(true); loadSessionToUI(); toast('✅ Yedek yüklendi');
}
function openMenu() {
  openModal(`<h3>☰ Menü</h3><div class="menu-list">
    <button class="m-btn" data-a="backup">💾 Tüm arşivi yedekle (dosya)</button>
    <button class="m-btn" data-a="restore">📂 Yedekten geri yükle</button>
    <button class="m-btn" data-a="code">⧉ Bu günü kod olarak kopyala / kod yapıştır</button>
    <button class="m-btn" data-a="report">📊 Rapor ve verim geçmişi</button>
    <button class="m-btn" data-a="install">📲 Telefona / tablete uygulama olarak kur</button>
    <div class="m-label">Tema</div><div class="seg">${[['light', '☀ Açık'], ['dark', '◐ Koyu'], ['auto', '⚙ Cihaza göre']].map(([k, t]) => `<button class="${(ui.theme || 'light') === k ? 'on' : ''}" data-theme-set="${k}">${t}</button>`).join('')}</div>
    </div><p style="font-size:12px">Personalist Playbook v19 · Kayıtlar bu cihazda tutulur. Cihaz değiştirmeden önce yedek al.</p>
    <div class="m-actions"><button class="m-btn primary" data-a="close">Kapat</button></div>`, c => {
    c.querySelector('[data-a="backup"]').onclick = backup;
    c.querySelector('[data-a="restore"]').onclick = () => { closeModal(); $('restoreInput').click(); };
    c.querySelector('[data-a="report"]').onclick = openReport;
    c.querySelector('[data-a="close"]').onclick = () => closeModal();
    c.querySelectorAll('[data-theme-set]').forEach(b => b.onclick = () => { ui.theme = b.dataset.themeSet; applyTheme(); save(); c.querySelectorAll('[data-theme-set]').forEach(x => x.classList.toggle('on', x === b)); });
    c.querySelector('[data-a="install"]').onclick = () => {
      if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; closeModal(); return; }
      alertBox('Uygulama olarak kur', 'Chrome menüsünden (⋮) "Ana ekrana ekle" veya "Uygulamayı yükle" seç. iPhone\'da Safari\'de Paylaş → "Ana Ekrana Ekle".');
    };
    c.querySelector('[data-a="code"]').onclick = () => {
      const json = JSON.stringify(S());
      openModal(`<h3>⧉ Antrenman kodu</h3><p>Kodu kopyalayıp başka cihaza yapıştırabilirsin. Yeni bir kod yapıştırıp "Yükle" dersen yeni gün olarak eklenir.</p><textarea class="m-code" id="codeArea">${esc(json)}</textarea>
        <div class="m-actions"><button class="m-btn" data-a="copy">Kopyala</button><button class="m-btn green" data-a="load">📥 Yükle</button><button class="m-btn primary" data-a="close">Kapat</button></div>`, c2 => {
        c2.querySelector('[data-a="copy"]').onclick = () => navigator.clipboard?.writeText($('codeArea').value).then(() => toast('Kopyalandı'), () => toast('Kopyalanamadı'));
        c2.querySelector('[data-a="load"]').onclick = () => { const v = $('codeArea').value; closeModal(); restoreFrom(v); };
        c2.querySelector('[data-a="close"]').onclick = () => closeModal();
      });
    };
  });
}
$('restoreInput').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; restoreFrom(await f.text()); e.target.value = ''; });
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });

/* ---------- video analiz ---------- */
const vCanvas = $('videoOverlayCanvas'), vCtx = vCanvas.getContext('2d'), videoEl = $('mainVideo');
let videoOn = false, vMode = 'demo', vTool = 'cut', vColor = '#dc2626', vLine = null, vReq = null;
const vAnn = () => (drill().videoAnn ||= []);
function toggleVideo() {
  if (v3on) exit3D();
  videoOn = !videoOn;
  $('videoModeBtn').textContent = videoOn ? '🏀 Tahta' : '🎥 Video'; $('videoModeBtn').classList.toggle('active', videoOn);
  $('videoContainerPane').classList.toggle('active', videoOn); $('videoToolBar').classList.toggle('active', videoOn);
  $('playbookToolbar').style.display = videoOn ? 'none' : ''; $('courtToggleContainer').style.display = videoOn ? 'none' : '';
  if (videoOn) { $('videoLoadLauncher').classList.remove('hidden'); vLoop(); } else { cancelAnimationFrame(vReq); render(); }
}
function vLoop() {
  const W = vCanvas.width = Math.round(vCanvas.clientWidth * dpr) || 600, H = vCanvas.height = Math.round(vCanvas.clientHeight * dpr) || 440;
  vCtx.clearRect(0, 0, W, H);
  if (vMode === 'demo') { const l = mkLayout(W, H, frame().courtType, dpr); drawCourt(vCtx, l, frame().courtType); }
  const k = dpr;
  for (const a of [...vAnn(), ...(vLine ? [vLine] : [])]) {
    vCtx.save(); vCtx.strokeStyle = a.color; vCtx.fillStyle = a.color; vCtx.lineWidth = 3.2 * k; vCtx.lineCap = 'round'; vCtx.lineJoin = 'round';
    if (a.type === 'spotlight') { vCtx.globalAlpha = 0.25; vCtx.beginPath(); vCtx.arc(a.x * W, a.y * H, a.r * k, 0, 7); vCtx.fill(); vCtx.globalAlpha = 1; vCtx.lineWidth = 3.5 * k; vCtx.stroke(); }
    else if (a.points.length > 1) {
      const pts = a.points.map(p => ({ x: p.x * W, y: p.y * H })); const e = pts[pts.length - 1], pr = pts[Math.max(0, pts.length - 4)];
      if (a.type === 'pass' || a.type === 'shoot') vCtx.setLineDash([8 * k, 7 * k]);
      vCtx.beginPath(); pts.forEach((p, i) => i ? vCtx.lineTo(p.x, p.y) : vCtx.moveTo(p.x, p.y)); vCtx.stroke(); vCtx.setLineDash([]);
      if (a.type === 'screen') { const an = Math.atan2(e.y - pr.y, e.x - pr.x); vCtx.lineWidth = 5 * k; vCtx.beginPath(); vCtx.moveTo(e.x - 11 * k * Math.sin(an), e.y + 11 * k * Math.cos(an)); vCtx.lineTo(e.x + 11 * k * Math.sin(an), e.y - 11 * k * Math.cos(an)); vCtx.stroke(); }
      else drawArrowHead(vCtx, pr.x, pr.y, e.x, e.y, 12 * k);
    }
    vCtx.restore();
  }
  if (videoOn) vReq = requestAnimationFrame(vLoop);
}
function vPos(e) { const r = vCanvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
vCanvas.addEventListener('pointerdown', e => {
  try { vCanvas.setPointerCapture(e.pointerId); } catch (_) { } const p = vPos(e);
  if (vTool === 'spotlight') { vAnn().push({ type: 'spotlight', x: p.x, y: p.y, r: +$('spotlightRadiusRange').value, color: vColor }); save(); }
  else vLine = { type: vTool, color: vColor, points: [p] };
});
vCanvas.addEventListener('pointermove', e => { if (vLine) vLine.points.push(vPos(e)); });
vCanvas.addEventListener('pointerup', () => { if (vLine && vLine.points.length > 1) { vAnn().push(vLine); save(); } vLine = null; });
$('videoFileInput').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return; vMode = 'local';
  $('videoLoadLauncher').classList.add('hidden'); $('youtubePlayerWrap').style.display = 'none';
  videoEl.style.display = 'block'; videoEl.src = URL.createObjectURL(f); videoEl.play().catch(() => { });
});
function loadYT() {
  const raw = $('ytUrlInput').value.trim(); if (!raw) return alertBox('Link gerekli', 'Lütfen bir YouTube linki yapıştır.');
  let id = ''; const m = raw.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{6,})/); id = m ? m[1] : raw;
  vMode = 'youtube'; $('videoLoadLauncher').classList.add('hidden'); videoEl.style.display = 'none';
  const w = $('youtubePlayerWrap'); w.style.display = 'block';
  w.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
}

/* ---------- 3D ---------- */
let v3 = null, v3on = false;
async function enter3D(fromGesture) {
  if (videoOn) toggleVideo();
  const wasAnim = isAnim, fromStep = animStep; stopAnim();
  $('view3dPane').hidden = false; v3on = true; $('btn3d').classList.add('active');
  if (!v3) {
    $('v3Loading').hidden = false;
    try {
      const mod = await import('./view3d.js');
      v3 = mod.createView3D($('view3dPane'), {
        frames: () => drill().frames, active: () => aF, setActive: i => { aF = i; document.querySelectorAll('.thumb-card').forEach((c, j) => c.classList.toggle('active', j === i)); $('activeDrillLabel').textContent = `${aS + 1}.${aD + 1} ${drill().title} · Adım ${aF + 1}/${drill().frames.length}`; },
        colors: () => ({ off: ui.offColor, def: ui.defColor }), name: t => tokenName(t), paintCourt: (g, l, f) => { drawCourt(g, l, f.courtType); f.lines.forEach(ln => drawLine(g, l, withColor(ln, f))); },
        exit: () => exit3D(), info: t => { $('v3Info').textContent = t; }, step: (i, n) => { $('v3Step').textContent = `Adım ${i + 1}/${n}`; }, playing: p => { $('v3Play').textContent = p ? '⏸ Durdur' : '▶ Oynat'; },
        cap: txt => { const c = $('v3Cap'); c.textContent = txt || ''; c.hidden = !txt; },
        title: () => ({ drill: drill().title || '', team: [S().metaTeam, S().metaCoach].filter(Boolean).join(' · ') }),
        rec: (on, txt) => { $('v3RecBar').hidden = !on; $('v3RecView').hidden = !on; if (txt) $('v3RecTxt').textContent = txt; },
        saveVideo: (blob, ext) => { const name = `Playbook_${(drill().title || 'oyun').replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 40)}.${ext}`; const url = URL.createObjectURL(blob); if (NATIVE) nativeSave(url, name); else { download(url, name); toast('🎬 Video indirildi'); } setTimeout(() => URL.revokeObjectURL(url), 60000); }
      });
    } catch (e) { console.error(e); $('v3Loading').textContent = '3D açılamadı: ' + e.message; return; }
    $('v3Loading').hidden = true; window.__pbv3 = v3;
  }
  v3.show(fromGesture ? 'gesture' : (ui.cam3d || 'tilt'), ui.cam3d || 'tilt');
  document.querySelectorAll('[data-act="v3-cam"]').forEach(b => b.classList.toggle('on', b.dataset.v === (ui.cam3d || 'tilt')));
  if (wasAnim && drill().frames.length > 1) v3.playFrom(fromStep);
}
function exit3D() { if (!v3on) return; v3on = false; $('btn3d').classList.remove('active'); $('view3dPane').hidden = true; v3?.hide(); render(); }

/* ---------- tıklama yönlendirici ---------- */
document.addEventListener('click', async e => {
  const tb = e.target.closest('[data-tool]');
  if (tb) { tool = tb.dataset.tool; document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b === tb)); return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  if (e.target.closest('[data-stop]') && el.dataset.act === 'drill-pick') return;
  const a = el.dataset.act, v = el.dataset.v, s = +el.dataset.s, d = +el.dataset.d, p = +el.dataset.p;
  switch (a) {
    case 'save': save(true); populateArchive(); toast('Kaydedildi'); break;
    case 'new-day': { const n = blankSession(S()); db.sessions.unshift(n); curId = n.id; save(true); loadSessionToUI(); toast('Yeni gün açıldı'); break; }
    case 'dup-day': { const n = clone(S()); n.id = uid('ses'); n.metaDate = todayTR(); n.metaNo = String((parseInt(S().metaNo) || 0) + 1); n.log = { events: [] }; n.report = null; n.notes = { good: '', repeat: '', fatigue: 0 }; db.sessions.unshift(n); curId = n.id; save(true); loadSessionToUI(); toast('Gün kopyalandı'); break; }
    case 'del-day':
      if (db.sessions.length <= 1) { alertBox('Silinemez', 'En az 1 antrenman günü kalmalı.'); break; }
      if (await confirmBox('Bu gün silinsin mi?', `Gün #${S().metaNo} · ${S().metaDate} kalıcı olarak silinecek.`)) { db.sessions = db.sessions.filter(x => x.id !== curId); curId = db.sessions[0].id; save(true); loadSessionToUI(); toast('Silindi'); }
      break;
    case 'library': openLibrary(isNaN(s) ? aS : s); break;
    case 'menu': openMenu(); break;
    case 'zoom': ui.zoom = clamp(+(ui.zoom + +v).toFixed(2), 0.45, 1.4); applyUI(); render(); save(); break;
    case 'font': ui.fontScale = clamp(+(ui.fontScale + +v).toFixed(2), 0.5, 1.4); applyUI(); save(); break;
    case 'export': exportImg(v); break;
    case 'pdf-export': pdfOut(); break;
    case 'share-export': shareImg(); break;
    case 'close-export': $('exportOverlay').classList.remove('open'); break;
    case 'hud-open': $('digitalClockHud').classList.add('visible'); break;
    case 'hud-close': $('digitalClockHud').classList.remove('visible'); break;
    case 'timer-toggle': timerToggle(); break;
    case 'timer-reset': timerStop(); timerSec = timerInit; timerUI(); break;
    case 'timer-add': timerSec += 60; timerInit = Math.max(timerInit, timerSec); timerUI(); break;
    case 'drill-timer': { selectDrill(s, d); const dr = sections()[s].drills[d]; timerStop(); timerInit = timerSec = Math.max(1, +dr.duration || 1) * 60; $('hudDrillName').textContent = dr.title; timerUI(); timerToggle(); break; }
    case 'fullscreen': document.body.classList.toggle('coach-board-mode'); el.textContent = document.body.classList.contains('coach-board-mode') ? '✕ Normal' : '⛶ Tam Ekran'; setTimeout(render, 50); break;
    case 'view3d': v3on ? exit3D() : enter3D(false); break;
    case 'view2d': exit3D(); break;
    case 'v3-cam': v3?.setCam(v); document.querySelectorAll('[data-act="v3-cam"]').forEach(b => b.classList.toggle('on', b === el)); if (v !== 'pov') { ui.cam3d = v; save(); } break;
    case 'v3-rec': v3?.record(); break;
    case 'v3-rec-stop': v3?.stopRecord(); break;
    case 'v3-play': v3?.togglePlay(); break;
    case 'video': toggleVideo(); break;
    case 'video-launcher': $('videoLoadLauncher').classList.remove('hidden'); break;
    case 'video-demo': vMode = 'demo'; $('videoLoadLauncher').classList.add('hidden'); videoEl.style.display = 'none'; $('youtubePlayerWrap').style.display = 'none'; break;
    case 'video-yt': loadYT(); break;
    case 'vtool': vTool = v; $('videoContainerPane').classList.toggle('passthrough', v === 'hand'); document.querySelectorAll('[data-act="vtool"]').forEach(b => b.classList.toggle('active', b === el)); break;
    case 'vcolor': vColor = v; document.querySelectorAll('.v-color-btn').forEach(b => b.classList.toggle('active', b === el)); break;
    case 'court': {
      const dr = drill(); if (frame().courtType === v) break;
      const L1 = courtLen(v); const lost = v === 'half' && dr.frames.some(f => f.tokens.some(t => t.y > L1));
      if (lost && !(await confirmBox('Yarım sahaya geçilsin mi?', 'Orta çizginin altındaki oyuncular ve çizgiler silinecek.', 'Geç', 'primary'))) break;
      snap();
      for (const f of dr.frames) { if (v === 'half') { const cut = q => q.y <= L1; f.tokens = f.tokens.filter(cut); f.lines = f.lines.filter(l => l.points.every(cut)); if (f.ball && !cut(f.ball)) f.ball = null; } f.courtType = v; }
      loadDrillToBoard(); save(); break;
    }
    case 'undo': videoOn ? (vAnn().pop(), save()) : undo(); break;
    case 'clear':
      if (videoOn) { drill().videoAnn = []; save(); break; }
      if (await confirmBox('Adım temizlensin mi?', 'Bu adımdaki tüm oyuncular, top ve çizgiler silinecek.')) { snap(); const f = frame(); f.tokens = []; f.lines = []; f.ball = null; changed(); }
      break;
    case 'place5': snap(); placeOff(frame()); changed(); break;
    case 'place55': snap(); { const f = frame(); if (!f.tokens.some(t => t.team === 'off')) placeOff(f); placeDef(f); } changed(); break;
    case 'display-mode': ui.displayMode = DISPLAY_ORDER[(DISPLAY_ORDER.indexOf(ui.displayMode) + 1) % DISPLAY_ORDER.length]; applyUI(); render(); renderThumbs(); save(); break;
    case 'play': isAnim ? (stopAnim(), render()) : startAnim(); break;
    case 'step-next': addNextStep(); break;
    case 'step-blank': { const dr = drill(); dr.frames.splice(aF + 1, 0, emptyFrame(frame().courtType)); aF++; renderSections(); loadDrillToBoard(); save(); break; }
    case 'frame-pick': aF = +v; loadDrillToBoard(); break;
    case 'frame-dup': { e.stopPropagation(); const dr = drill(); dr.frames.splice(+v + 1, 0, clone(dr.frames[+v])); aF = +v + 1; renderSections(); loadDrillToBoard(); save(); break; }
    case 'frame-left': { e.stopPropagation(); const i = +v; if (i > 0) { const fr = drill().frames; [fr[i - 1], fr[i]] = [fr[i], fr[i - 1]]; aF = i - 1; loadDrillToBoard(); save(); } break; }
    case 'frame-del': {
      e.stopPropagation(); const dr = drill();
      if (dr.frames.length <= 1) { if (await confirmBox('Adım temizlensin mi?', 'Tek adım kaldı, içi boşaltılsın mı?')) { dr.frames[0] = emptyFrame(dr.frames[0].courtType); aF = 0; loadDrillToBoard(); save(); } break; }
      if (await confirmBox(`Adım ${+v + 1} silinsin mi?`, '')) { dr.frames.splice(+v, 1); aF = Math.min(aF, dr.frames.length - 1); renderSections(); loadDrillToBoard(); save(); }
      break;
    }
    case 'drill-pick': selectDrill(s, d); break;
    case 'drill-edit': { const dr = sections()[s].drills[d]; editId = editId === dr.id ? null : dr.id; if (s !== aS || d !== aD) { aS = s; aD = d; aF = 0; loadDrillToBoard(); } renderSections(); break; }
    case 'add-drill': { const sec = sections()[s]; const nd = newDrill({ frames: [emptyFrame(frame().courtType)] }); sec.drills.push(nd); editId = nd.id; aS = s; aD = sec.drills.length - 1; aF = 0; renderSections(); loadDrillToBoard(); save(); break; }
    case 'drill-dup': { const sec = sections()[s]; const n = clone(sec.drills[d]); n.id = uid('d'); n.title += ' (kopya)'; sec.drills.splice(d + 1, 0, n); aD = d + 1; renderSections(); loadDrillToBoard(); save(); break; }
    case 'drill-up': case 'drill-down': {
      const L = flat(); const idx = L.findIndex(x => x.s === s && x.i === d); const to = idx + (a === 'drill-up' ? -1 : 1);
      const sec = sections()[s]; const [dr] = sec.drills.splice(d, 1);
      if (to < 0 || to >= L.length) { sec.drills.splice(d, 0, dr); break; }
      const tgt = L[to];
      if (tgt.s === s) { sec.drills.splice(tgt.i, 0, dr); aS = s; aD = tgt.i; }
      else { const ts = sections()[tgt.s]; const at = a === 'drill-up' ? ts.drills.length : 0; ts.drills.splice(at, 0, dr); ts.open = true; aS = tgt.s; aD = at; if (!sec.drills.length) sec.drills.push(newDrill()); }
      renderSections(); loadDrillToBoard(); save(); break;
    }
    case 'drill-del': {
      const sec = sections()[s];
      if (!(await confirmBox('Drill silinsin mi?', `"${sec.drills[d].title}" silinecek.`))) break;
      sec.drills.splice(d, 1); if (!sec.drills.length) sec.drills.push(newDrill()); aD = Math.max(0, d - 1); aF = 0; renderSections(); loadDrillToBoard(); save(); break;
    }
    case 'drill-to-lib': saveToLib(sections()[s].drills[d]); break;
    case 'drill-to-pool': { const dr = sections()[s].drills[d]; const isSet = SET_CATS.includes(dr.cat); db.customPool.unshift({ id: uid('my'), kind: isSet ? 'set' : 'drill', cat: dr.cat, title: dr.title, aka: '', age: '', level: 1, players: dr.players, equip: dr.equip, duration: dr.duration, intensity: dr.intensity, desc: dr.desc, points: dr.points, mistakes: '', variation: '', use: '', sources: [], frames: clone(dr.frames) }); save(); toast(`⇪ "${dr.title}" havuza eklendi (Benim)`); break; }
    case 'tool-more': $('toolMore').hidden = !$('toolMore').hidden; break;
    case 'pv-close': closePreview(); break;
    case 'pv-prev': pvStep(-1); break;
    case 'pv-next': pvStep(1); break;
    case 'intensity': sections()[s].drills[d].intensity = +v; renderSections(); save(); break;
    case 'add-section': sections().push({ id: uid('s'), title: 'YENİ BÖLÜM', open: true, drills: [newDrill({ frames: [emptyFrame(frame().courtType)] })] }); aS = sections().length - 1; aD = 0; aF = 0; renderSections(); loadDrillToBoard(); save(); break;
    case 'sec-toggle': sections()[s].open = !sections()[s].open; renderSections(); save(); break;
    case 'sec-up': case 'sec-down': { const L = sections(); const to = s + (a === 'sec-up' ? -1 : 1); if (to < 0 || to >= L.length) break; [L[s], L[to]] = [L[to], L[s]]; if (aS === s) aS = to; else if (aS === to) aS = s; renderSections(); loadDrillToBoard(); save(); break; }
    case 'sec-del':
      if (sections().length <= 1) { alertBox('Silinemez', 'En az bir bölüm kalmalı.'); break; }
      if (await confirmBox('Bölüm silinsin mi?', `"${sections()[s].title}" ve içindeki ${sections()[s].drills.length} drill silinecek.`)) { sections().splice(s, 1); aS = 0; aD = 0; aF = 0; renderSections(); loadDrillToBoard(); save(); }
      break;
    case 'att': { const pl = S().players[p]; pl.status = ST_NEXT[pl.status] || 'geldi'; renderRoster(); save(); break; }
    case 'p-del': { const pl = S().players[p]; if (pl.name && !(await confirmBox('Oyuncu silinsin mi?', `${pl.name} listeden çıkarılacak.`))) break; S().players.splice(p, 1); for (const sec of sections()) for (const dr of sec.drills) dr.matchup = null; renderRoster(); renderMatchSummary(); save(); break; }
    case 'add-player': S().players.push(P('')); renderRoster(); save(); { const ins = $('playersGrid').querySelectorAll('.player-name-in'); ins[ins.length - 1]?.focus(); } break;
    case 'toggle-levels': ui.showLevels = !ui.showLevels; applyUI(); renderRoster(); save(); break;
    case 'toggle-roster': $('rosterBody').classList.toggle('closed'); break;
    case 'matchup-open': openMatchup(); break;
    case 'fatigue': S().notes.fatigue = S().notes.fatigue === +v ? 0 : +v; renderFatigue(); save(); break;
    case 'report': openReport(); break;
    case 'live-start': liveStart(s, d); break;
    case 'live-start-sel': live.on ? liveOpen() : liveStart(aS, aD); break;
    case 'live-open': liveOpen(); break;
    case 'live-hide': liveClose(false); break;
    case 'live-end': if (await confirmBox('Canlı mod bitirilsin mi?', 'Kayıt korunur ve rapor açılır.', 'Bitir', 'primary')) { if (live.phase === 'drill') logEv('end', liveDrill()); logEv('finish', null); liveClose(true); openReport(); } break;
    case 'live-big': if (live.phase === 'expl') liveStartDrill(); else if (live.phase === 'drill') liveEndDrill(false); else { liveClose(true); openReport(); } break;
    case 'live-pause':
      if (live.paused) { live.t0 += Date.now() - live.pauseAt; live.paused = false; logEv('resume', liveDrill()); }
      else { live.paused = true; live.pauseAt = Date.now(); logEv('pause', liveDrill()); }
      liveRender(); break;
    case 'live-ext': if (live.phase === 'drill') { live.remain += 60; logEv('ext', liveDrill()); toast('+1 dk eklendi'); } break;
    case 'live-next': if (live.phase === 'drill') logEv('end', liveDrill()); liveAdvance(1); break;
    case 'live-prev': if (live.phase === 'drill') logEv('end', liveDrill()); liveAdvance(-1); break;
  }
});
$('v3Speed').addEventListener('change', e => v3?.setSpeed(+e.target.value));
$('capInput').addEventListener('input', e => {
  if (pv && !pv.edit) return;
  const f = frame(); const v = e.target.value.trim(); if (v) f.cap = v; else delete f.cap;
  clearTimeout(capT); capT = setTimeout(save, 600); if (v3 && v3on) v3.refreshCap();
});
let capT = 0;
$('offColorPicker').addEventListener('input', e => { ui.offColor = e.target.value; render(); });
$('defColorPicker').addEventListener('input', e => { ui.defColor = e.target.value; render(); });
['offColorPicker', 'defColorPicker'].forEach(id => $(id).addEventListener('change', () => { renderThumbs(); save(); if (v3 && v3on) v3.refresh(true); }));
document.addEventListener('visibilitychange', async () => { if (!document.hidden && live.on) { try { live.wake = await navigator.wakeLock?.request('screen'); } catch (e) { } } if (document.hidden) save(true); });
window.addEventListener('pagehide', () => save(true));

/* ---------- başlat ---------- */
load(); applyUI(); loadSessionToUI(curId); timerUI();
document.fonts?.ready?.then(() => { render(); renderThumbs(); });
setTimeout(showHint, 1500);
if (!NATIVE && 'serviceWorker' in navigator && location.protocol === 'https:' && !location.hostname.endsWith('claude.ai') && !location.hostname.includes('claudeusercontent')) navigator.serviceWorker.register('sw.js').catch(() => { });
window.__pbt = { frame: () => frame(), lay: () => lay };
