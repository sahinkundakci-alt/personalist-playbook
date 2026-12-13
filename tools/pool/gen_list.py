import json, collections
d = json.load(open('/home/claude/playbook-app/data/pool.json'))
NAMES = {'isinma': 'Isınma', 'kondisyon': 'Kondisyon', 'dripling': 'Dripling', 'pas': 'Pas', 'ribaund': 'Ribaund', 'hucum': 'Hücum',
         'gecis': 'Geçiş (Transition)', 'oyun': 'Küçük Oyunlar / Rekabet', 'savunma': 'Savunma', 'sut': 'Şut',
         'blob': 'Dip Oyunları (BLOB)', 'slob': 'Kenar Oyunları (SLOB)'}
ORDER = ['isinma', 'dripling', 'pas', 'sut', 'hucum', 'savunma', 'ribaund', 'gecis', 'oyun', 'kondisyon', 'blob', 'slob']
drills = [i for i in d['items'] if i['kind'] == 'drill']; sets = [i for i in d['items'] if i['kind'] == 'set']
by = collections.defaultdict(list)
for i in d['items']: by[i['cat']].append(i)
L = []
L.append('PERSONALIST PLAYBOOK – DRILL VE SET HAVUZU')
L.append(f'Tarih: 13.12.2026')
L.append(f'TOPLAM: {len(drills)} drill + {len(sets)} set = {len(d["items"])} öğe')
L.append('')
L.append('KATEGORİ ÖZETİ')
for c in ORDER:
    if by[c]: L.append(f'  {NAMES[c]:<28} {len(by[c]):>4}')
L.append('')
L.append('Not: Metinler kaynaklardan derlenip yeniden yazıldı. Her öğenin diyagramı ve kaynak linkleri programdadır.')
L.append('Durum etiketi programda: Kontrol edilmedi / Onaylandı / Düzeltilecek.')
for c in ORDER:
    if not by[c]: continue
    L.append(''); L.append('=' * 60); L.append(f'{NAMES[c].upper()}  ({len(by[c])})'); L.append('=' * 60)
    for n, i in enumerate(sorted(by[c], key=lambda x: (x.get('level', 1), x['title'])), 1):
        aka = f' ({i["aka"]})' if i.get('aka') and i['aka'] != i['title'] else ''
        meta = ', '.join(x for x in [i.get('age', ''), f'Seviye {i.get("level", 1)}', f'{i["duration"]} dk' if i.get('duration') else '', f'{len(i["frames"])} adım'] if x)
        L.append(f'{n:>3}. {i["title"]}{aka} – {meta}')
open('/home/claude/Playbook_Drill_Havuzu_Listesi.txt', 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print(len(drills), len(sets))
