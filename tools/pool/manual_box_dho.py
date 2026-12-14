# Elle tarif edilmiş deneme seti (DHO + perdeciye perde). Çıktı: tools/pool/manual_items.json
import json, copy
O = {'o1': (7.5, 8.8), 'o4': (5.4, 5.8), 'o5': (9.6, 5.8), 'o2': (5.4, 2.0), 'o3': (9.6, 2.0)}
X = {'x1': (7.5, 7.9), 'x4': (5.7, 5.1), 'x5': (9.3, 5.1), 'x2': (5.9, 2.4), 'x3': (9.1, 2.4)}
pos = {**O, **X}; holder = 'o1'
def P(*a): return [{'x': x, 'y': y} for x, y in a]
steps = [
  ("Kutu (box) dizilişi: 3 numara bloktan kanada çıkar", [
    ('cut', 'o3', [(9.6, 2.0), (11.6, 3.6), (12.4, 5.8)]), ('cut', 'x3', [(9.1, 2.4), (11.0, 3.6), (11.8, 5.4)])]),
  ("1 kanada pas verir ve topun arkasından gelir", [
    ('pass', 'o1', [(7.5, 8.8), (12.4, 5.8)]), ('cut', 'o1', [(7.5, 8.8), (9.4, 8.6), (10.6, 8.0)]), ('cut', 'x1', [(7.5, 7.9), (9.6, 7.7), (10.3, 7.3)])]),
  ("Kanatta elden teslim (DHO): 1 topu geri alır", [
    ('dho', 'o3', [(12.4, 5.8), (11.8, 6.8), (10.99, 7.61)], 'o1'), ('cut', 'x3', [(11.8, 5.4), (11.6, 6.8)])]),
  ("1 ortaya sürer, 5 numara 4'ün adamına perde koyar", [
    ('dribble', 'o1', [(10.6, 8.0), (9.6, 8.9), (8.6, 8.9)]), ('cut', 'x1', [(10.3, 7.3), (9.4, 8.0), (8.6, 8.1)]),
    ('screen', 'o5', [(9.6, 5.8), (7.6, 5.7), (6.2, 5.7)]), ('cut', 'x5', [(9.3, 5.1), (8.0, 5.0), (7.0, 5.0)])]),
  ("4 perdeden açılır · perdeciye perde: 2 numara 5'in adamına perde koyar", [
    ('cut', 'o4', [(5.4, 5.8), (5.0, 7.0), (4.6, 8.0)]), ('cut', 'x4', [(5.7, 5.1), (5.65, 6.2), (5.0, 7.4)]),
    ('screen', 'o2', [(5.4, 2.0), (5.9, 3.4), (6.7, 4.3)]), ('cut', 'x2', [(5.9, 2.4), (6.0, 3.4)])]),
  ("Uzun serbest: 5 potaya dalar, X5 perdede kalır", [
    ('cut', 'o5', [(6.2, 5.7), (7.6, 4.4), (7.6, 2.6)]), ('cut', 'x5', [(7.0, 5.0), (7.05, 4.2), (7.2, 3.6)])]),
  ("1 içeri pas verir", [('pass', 'o1', [(8.6, 8.9), (7.6, 2.6)])]),
  ("5 rahat sayı", [('shoot', 'o5', [(7.6, 2.6), (7.5, 1.575)])]),
]
frames = []
for cap, lines in steps:
    toks = [{'id': i, 'team': 'off' if i[0] == 'o' else 'def', 'num': int(i[1]), 'x': pos[i][0], 'y': pos[i][1]} for i in ['o1', 'o2', 'o3', 'o4', 'o5', 'x1', 'x2', 'x3', 'x4', 'x5']]
    fr = {'u': 'm', 'courtType': 'half', 'tokens': toks, 'ball': {'x': pos[holder][0], 'y': pos[holder][1], 'holder': holder}, 'lines': [], 'cap': cap}
    nh = holder
    for ln in lines:
        t, tid, pts = ln[0], ln[1], ln[2]
        l = {'type': t, 'tokenId': tid, 'points': P(*pts)}
        if t == 'dho': l['to'] = ln[3]; nh = ln[3]
        if t == 'pass': nh = min(O, key=lambda k: (pos[k][0] - pts[-1][0]) ** 2 + (pos[k][1] - pts[-1][1]) ** 2) if False else None
        fr['lines'].append(l)
    # sonraki konumlar
    for ln in lines:
        t, tid, pts = ln[0], ln[1], ln[2]
        if t in ('cut', 'dribble', 'screen', 'dho'): pos[tid] = pts[-1]
    for ln in lines:
        if ln[0] == 'pass':
            end = ln[2][-1]; nh = min([k for k in pos if k[0] == 'o'], key=lambda k: (pos[k][0] - end[0]) ** 2 + (pos[k][1] - end[1]) ** 2)
        if ln[0] == 'dho': nh = ln[3]
    if nh: holder = nh
    frames.append(fr)
# son kare: şut sonrası
toks = [{'id': i, 'team': 'off' if i[0] == 'o' else 'def', 'num': int(i[1]), 'x': pos[i][0], 'y': pos[i][1]} for i in ['o1', 'o2', 'o3', 'o4', 'o5', 'x1', 'x2', 'x3', 'x4', 'x5']]
frames.append({'u': 'm', 'courtType': 'half', 'tokens': toks, 'ball': {'x': 7.5, 'y': 1.575, 'holder': None}, 'lines': []})
item = {
  'id': 'pool_yarisaha_box_dho_uzunu_serbest_birak', 'pin': True,
  'title': 'Box · Uzunu Serbest Bırak (DHO + Perdeciye Perde)', 'aka': 'Box Handoff · Screen the Screener',
  'age': 'U14+', 'level': 2, 'players': '5', 'equip': '', 'duration': 6, 'intensity': 2,
  'desc': "Kutu dizilişinden kanada pas, kanatta elden teslimle (DHO) top guard'a geri döner. 5 numara 4'ün adamına perde koyar, ardından 2 numara perdeciye (5'in adamına) perde koyar; uzun potaya serbest kalır ve içeri pas alır.",
  'points': "DHO'da omuz omuza geçiş, top elden ele\nPerdeci yere sabit, kollar göğüste\n5 perdeden hemen sonra perde alır (zamanlama)\nPas, 5 dalışa geçtiği anda gelir",
  'use': "Deneme seti: 3D oynatma, altyazı ve video kaydı için örnek. Kaynak: e2a_basketball ('free the big man') videosundan uyarlandı",
  'kind': 'set', 'cat': 'yarisaha', 'frames': frames, 'sources': []
}
json.dump([item], open(__file__.replace('manual_box_dho.py', 'manual_items.json'), 'w'), ensure_ascii=False, indent=0)
print(len(frames), 'kare')
