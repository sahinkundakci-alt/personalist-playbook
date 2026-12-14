"""Drill/Set havuzu derleyici.
Her öğe isimli saha noktaları ve eylemlerle tarif edilir; bu araç onları
programın adım (frame) formatına çevirir ve otomatik kontrol yapar.
Koordinat: metre, x 0..15 soldan sağa, y 0 = dip çizgi (pota üstte)."""
import json, math, re, sys, importlib.util, pathlib

SP = {  # yarı saha noktaları
    'top': (7.5, 8.6), 'deep': (7.5, 10.5), 'half': (7.5, 13.6),
    'lsl': (5.0, 7.8), 'rsl': (10.0, 7.8),            # guard slotları
    'lw': (2.0, 5.6), 'rw': (13.0, 5.6),              # kanatlar
    'lc': (0.9, 0.9), 'rc': (14.1, 0.9),              # köşeler
    'lsc': (2.9, 1.1), 'rsc': (12.1, 1.1),            # kısa köşe
    'le': (5.1, 5.8), 're': (9.9, 5.8),               # dirsekler
    'ft': (7.5, 5.8), 'hp': (7.5, 5.0), 'mid': (7.5, 3.4), 'rim': (7.5, 1.575), 'ra': (7.5, 2.3),
    'lb': (4.7, 2.0), 'rb': (10.3, 2.0),              # bloklar
    'lml': (4.7, 3.6), 'rml': (10.3, 3.6),            # orta post
    'lwd': (1.2, 3.0), 'rwd': (13.8, 3.0),            # kanat derin (45 alt)
    'lhw': (3.2, 7.4), 'rhw': (11.8, 7.4),            # yüksek kanat
    'l3': (1.5, 4.2), 'r3': (13.5, 4.2),
    # dip dışı (BLOB): pota sağı/solu
    'obr': (9.2, -0.35), 'obl': (5.8, -0.35),
    # kenar dışı (SLOB): sağ çizgi
    'sob': (15.35, 9.0), 'sobh': (15.35, 12.5), 'sobl': (15.35, 6.5),
    'coach': (7.5, 9.6),
}

def P(s):
    if isinstance(s, (tuple, list)): return (float(s[0]), float(s[1]))
    m = re.match(r'^([a-z0-9]+)([+-][0-9.]+)?(?:,([+-]?[0-9.]+))?$', s)
    if s in SP: return SP[s]
    if m and m.group(1) in SP:  # 'lw+0.5,-1' gibi kaydırma
        x, y = SP[m.group(1)]
        return (x + float(m.group(2) or 0), y + float(m.group(3) or 0))
    raise ValueError('bilinmeyen nokta: ' + s)

def tid(n): return ('x' + n[1:]) if n.startswith('X') else ('o' + n)

def build_frames(play, court='half'):
    pos = {n: P(s) for n, s in play['pos'].items()}
    holder = play.get('ball')
    frames = []
    steps = play.get('steps', [])
    def tok_list():
        out = []
        for n, (x, y) in pos.items():
            team = 'def' if n.startswith('X') else 'off'
            num = int(re.sub(r'\D', '', n) or 0)
            out.append({'id': tid(n), 'team': team, 'num': num, 'x': round(x, 2), 'y': round(y, 2)})
        return out
    def ball_obj():
        if holder is None: return None
        if isinstance(holder, (tuple, list)) or holder in SP:
            x, y = P(holder); return {'x': x, 'y': y, 'holder': None, 'free': True}
        x, y = pos[holder]; return {'x': round(x, 2), 'y': round(y, 2), 'holder': tid(holder)}
    for st in steps + [None]:
        fr = {'u': 'm', 'courtType': court, 'tokens': tok_list(), 'ball': ball_obj(), 'lines': []}
        if st is None:
            frames.append(fr); break
        ends = {}
        for a in st:
            kind = a[0]
            if kind in ('cut', 'drib', 'screen', 'pnr'):
                n, path = a[1], [P(s) for s in a[2]]
                pts = [pos[n]] + path
                fr['lines'].append({'type': {'cut': 'cut', 'drib': 'dribble', 'screen': 'screen', 'pnr': 'pnr'}[kind], 'tokenId': tid(n), 'points': [{'x': round(x, 2), 'y': round(y, 2)} for x, y in pts]})
                ends[n] = path[-1]
        for a in st:
            kind = a[0]
            if kind == 'pass':
                f, t = a[1], a[2]
                if holder != f: raise ValueError(f'pas atan topu tutmuyor: {f} (top: {holder}) in {play.get("_t")}')
                a0 = pos[f]; b0 = ends.get(t, pos[t])
                fr['lines'].append({'type': 'pass', 'tokenId': tid(f), 'points': [{'x': round(a0[0], 2), 'y': round(a0[1], 2)}, {'x': round(b0[0], 2), 'y': round(b0[1], 2)}]})
            elif kind == 'shoot':
                f = a[1]
                if holder != f: raise ValueError(f'şut atan topu tutmuyor: {f} in {play.get("_t")}')
                a0 = pos[f]
                fr['lines'].append({'type': 'shoot', 'tokenId': tid(f), 'points': [{'x': round(a0[0], 2), 'y': round(a0[1], 2)}, {'x': 7.5, 'y': 1.575}]})
        frames.append(fr)
        for n, e in ends.items(): pos[n] = e
        for a in st:
            if a[0] == 'pass': holder = a[2]
            if a[0] == 'shoot': holder = 'rim'
            if a[0] == 'move':  # çizgisiz yer değiştirme (yeni dizilişe geçiş)
                pos[a[1]] = P(a[2])
    return frames

# Paralel yazımda iki kez girmiş drill'ler: diğer kategorideki kopya kalır
EXCLUDE = {'Boyalı Alan Kayma Testi', 'Weave ve 2v1 Dönüş', 'Yıldız Pas Isınması', 'Dört Köşe Pas Isınması', 'Arkadan Kovalama Lay-up', '3 Dripling Sınırlı 1v1', '1v1 Sınırlı Dripling'}

CATS_DRILL = {'isinma', 'savunma', 'hucum', 'sut', 'gecis', 'kondisyon', 'oyun', 'diger', 'dripling', 'pas', 'ribaund'}
CATS_SET = {'blob', 'slob', 'yarisaha', 'ato', 'motion', 'zon', 'baski', 'macsonu', 'savsistem'}

def validate(items, sources_ok):
    errs = []; seen = set()
    for it in items:
        t = it['title']
        key = re.sub(r'\W', '', t.lower())
        if key in seen: errs.append('tekrar: ' + t)
        seen.add(key)
        if it['kind'] == 'drill' and it['cat'] not in CATS_DRILL: errs.append(f'kategori? {t}')
        if it['kind'] == 'set' and it['cat'] not in CATS_SET: errs.append(f'kategori? {t}')
        for f in ('desc', 'points'):
            if not it.get(f): errs.append(f'{f} boş: {t}')
        if len(it.get('desc', '')) > 420: errs.append(f'açıklama çok uzun: {t}')
        for s in it.get('sources', []):
            if s['u'] not in sources_ok: errs.append(f'kaynak listede yok: {t} {s["u"]}')
        if not it['frames']: errs.append('diyagram yok: ' + t)
        Ly = 28.2 if it.get('court') == 'full' else 14.2
        for i, fr in enumerate(it['frames']):
            ids = {k['id'] for k in fr['tokens']}
            for k in fr['tokens']:
                if not (-0.7 <= k['x'] <= 15.7 and -0.7 <= k['y'] <= Ly): errs.append(f'saha dışı {t} adım {i+1} {k["id"]} {k["x"]},{k["y"]}')
            for ln in fr['lines']:
                if ln['tokenId'] and ln['tokenId'] not in ids: errs.append(f'çizgi sahibi yok {t}')
                for p in ln['points']:
                    if not (-0.7 <= p['x'] <= 15.7 and -0.7 <= p['y'] <= Ly): errs.append(f'çizgi saha dışı {t} adım {i+1}')
            offs = [k for k in fr['tokens'] if k['team'] == 'off']; nums = [k['num'] for k in offs]
            if len(nums) != len(set(nums)): errs.append(f'aynı numara iki kez: {t}')
        if it['kind'] == 'set' and len(it['frames']) < 2: errs.append('set tek adım: ' + t)
        if it['kind'] == 'set' and it['cat'] in ('blob',) and not any(k['y'] < 0 for k in it['frames'][0]['tokens']): errs.append('BLOB: dip dışında oyuncu yok: ' + t)
        if it['kind'] == 'set' and it['cat'] in ('slob',) and not any(k['x'] > 15 for k in it['frames'][0]['tokens']): errs.append('SLOB: kenar dışında oyuncu yok: ' + t)
    return errs

def main():
    base = pathlib.Path(__file__).parent
    src = json.load(open(base / 'sources.json'))
    for extra in sorted(base.glob('sources_*.json')):
        try: src.update(json.load(open(extra)))
        except Exception as e: print('HATA kaynak dosyası okunamadı', extra.name, e); sys.exit(1)
    ok = {s['u'] for v in src.values() for s in v}
    items = []
    only = [a for a in sys.argv[1:] if a.endswith('.py')]
    files = [base / o for o in only] if only else sorted(base.glob('data_*.py'))
    existing = set()
    if only:  # başka dosyalardaki başlıklarla çakışma kontrolü
        for f in sorted(base.glob('data_*.py')):
            if f.name in only: continue
            spec = importlib.util.spec_from_file_location(f.stem, f); m = importlib.util.module_from_spec(spec)
            try: spec.loader.exec_module(m); existing |= {re.sub(r'\W', '', r['title'].lower()) for r in m.ITEMS}
            except Exception: pass
    for f in files:
        spec = importlib.util.spec_from_file_location(f.stem, f); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
        for raw in m.ITEMS:
            if raw['title'] in EXCLUDE: continue
            it = dict(raw); it['kind'] = m.KIND; it.setdefault('cat', m.CAT)
            play = it.pop('play'); play['_t'] = it['title']
            it['frames'] = build_frames(play, it.get('court', 'half'))
            cs = src[it.pop('src', m.SRC)]; idx = it.pop('si', [0, 1])
            it['sources'] = [cs[i] for i in idx if i < len(cs)]
            it['id'] = 'pool_' + re.sub(r'[^a-z0-9]+', '_', (m.CAT + '_' + it['title']).lower().translate(str.maketrans('çğıöşüâî', 'cgiosuai')))[:60]
            items.append(it)
    errs = validate(items, ok)
    for it in items:
        if re.sub(r'\W', '', it['title'].lower()) in existing: errs.append('başka dosyada aynı başlık var: ' + it['title'])
    for e in errs: print('HATA:', e)
    from collections import Counter
    print('toplam', len(items), dict(Counter((i['kind'], i['cat']) for i in items)))
    if errs and '--force' not in sys.argv: sys.exit(1)
    if only: print('KONTROL TAMAM (dosya yazılmadı)'); return
    # elle tarif edilmiş öğeler (program biçiminde, başa)
    man = base / 'manual_items.json'
    if man.exists(): items = json.load(open(man)) + items
    out = {'v': 1, 'built': '2026-12-14', 'items': items}
    p = base.parent.parent / 'data' / 'pool.json'; p.parent.mkdir(exist_ok=True)
    json.dump(out, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
    print('yazıldı', p, p.stat().st_size, 'bayt')

if __name__ == '__main__': main()
