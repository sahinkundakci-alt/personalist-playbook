# Drill havuzu yazım rehberi (Personalist Playbook)

Bir basketbol antrenörünün planlama programı için Türkçe drill havuzu yazıyorsun. Çıktın bir Python veri dosyası olacak, `build.py` onu programın diyagram formatına çevirir ve kontrol eder.

## Önce oku
- `/home/claude/pool/build.py`: saha noktaları (`SP` sözlüğü) ve eylem motoru.
- `/home/claude/pool/data_def.py` ve `/home/claude/pool/data_sut.py`: örnek dosyalar. Aynı biçimi ve kaliteyi kullan.
- `/home/claude/pool/existing_titles.txt`: mevcut başlıklar. Aynı drill'i tekrar yazma.

## Dosya biçimi
```python
KIND = 'drill'; CAT = '<kategori>'; SRC = '<kategori>'
D = dict
ITEMS = [ D(title=..., aka=..., age='U12+', level=1, players=..., equip=..., duration=8, intensity=3,
            desc=..., points='madde\nmadde\nmadde', mistakes=..., variation=..., si=[0, 1],
            court='half',  # tam saha gerekiyorsa 'full'
            play=D(pos={...}, ball='1', steps=[[...], [...]])), ... ]
```
Kategori anahtarları: isinma, kondisyon, dripling, pas, ribaund, hucum, gecis, oyun, savunma, sut.

## Metin kuralları
- Türkçe, kendi cümlelerinle. Kaynaklardan cümle kopyalama, cümleyi sadece kelime değiştirerek de yeniden üretme. Drill fikri ortak bilgi, anlatım senin.
- Yerleşik İngilizce terimler korunabilir (close-out, crossover, pick & roll, shell, closeout, euro step, vb.).
- `title`: Türkçe ad (bilinen İngilizce ad varsa `aka` alanına). Başlıklar benzersiz olsun.
- `desc`: organizasyon ve akış, en fazla 420 karakter.
- `points`: 3-4 öğretim noktası, her satır bir madde.
- `mistakes`: sık hata (1 cümle). `variation`: bir varyasyon (1 cümle).
- age: 'U8+','U10+','U12+','U14+','U16+'. level 1-3. duration dakika. intensity 1-5.
- Gerçek, sahada kullanılan drill'ler yaz. Uydurma ad ya da anlamsız drill yok. Yaygın ve sık kullanılan drill'ler önce gelsin.

## Diyagram kuralları
- Koordinat metre: x 0..15 soldan sağa, y 0 = dip çizgi (pota yukarıda, y=1.575). Yarı saha y 0..14. Tam saha y 0..28 (`court='full'`, koordinatları tuple ver: `(7.5, 20)`).
- `pos`: oyuncu adı -> nokta. Hücum '1','2',... (en fazla 9), savunma 'X1','X2',... Nokta adları `SP` içinde; kaydırma: `'lw+1,-0.5'` (x+1, y-0.5). Tuple da olur: `(3.2, 6.0)`.
- `ball`: topu tutan oyuncu adı ya da None.
- `steps`: her adım aynı anda olan eylemlerin listesi:
  - `('cut', ad, [nokta, ...])` koşu, `('drib', ad, [...])` dripling, `('screen', ad, [nokta])` perde, `('pnr', ad, [...])`
  - `('pass', veren, alan)` sadece topu tutan atabilir. Alan aynı adımda koşuyorsa koşu sonuna gider.
  - `('shoot', ad)` sadece topu tutan. Şuttan sonra top potadadır, başkası pas/şut yapamaz (yeni top için `('move', ...)` ile değil, yeni drill adımı yerine 1-3 adımla sınırlı tut).
  - `('move', ad, nokta)` çizgisiz yer değiştirme.
- 1-4 adım yeterli. Diyagram drill'in özünü göstersin (dizilim + ana hareket). Saha dışına taşma yok (x -0.7..15.7).
- Koç pasör gerekiyorsa bir hücum numarası kullan ve `players` alanında belirt.

## Kaynaklar
- Kendi kategorin için WebSearch ile 5-8 güvenilir kaynak sayfası bul (Breakthrough Basketball, Coach's Clipboard, Jr. NBA, USA Basketball, FIBA, Coaching Toolbox, Hoops Geek, FastModel, Human Kinetics, Basketball for Coaches vb.).
- Sadece aramada gerçekten dönen URL'leri kullan. URL uydurma.
- `/home/claude/pool/sources_<kategori>.json` dosyasına yaz: `{"<kategori>": [{"t": "Site – sayfa adı", "u": "https://..."}, ...]}`
- Her drill'de `si` ile o drill'e en uygun 1-2 kaynağın sırasını ver.

## Kontrol
- `cd /home/claude/pool && python3 -I build.py data_<kategori>.py` hatasız "KONTROL TAMAM" demeli. Hata varsa düzelt.
- Başka dosyalara dokunma. `build.py`'yi değiştirme. `pool.json` yazma (kontrol modu yazmaz).

## Bitiş raporu
Kısa: dosya adı, drill sayısı, kaynak sayısı, başlık listesi.
