# Personalist Playbook

Basketbol antrenörü için antrenman planlama ve drill defteri.

- Antrenman günleri, bölümler ve süreli driller (saat planı ve anlatım/geçiş süreleri)
- Ölçekli taktik tahtası: koşu, dripling, pas, elden teslim (DHO), perde, P&R, şut; adım adım animasyon ve adım notları (altyazı)
- 3D salon: Personalist mankeni (forma, numara), iki parmakla 2D'den 3D'ye geçiş, Üst/Eğik/Yan/Yayın kameraları, oyuncu gözünden bakış,
  sarı odak halkası, perdeye takılan savunmacı, dikey (9:16) video kaydı
- Eller ve top: Personalist PRO ideal şutu (tutuş → çöküş → yükseliş → tetik → bırakış → follow-through → iniş),
  tutuş kalıplarıyla parmaklar (W, T, bırakış, açık el, yumruk), göğüs/baş üstü pas, pas alma, DHO, perde, dripling
- Drill kütüphanesi, yoklama, 1v1–5v5 eşleşmeler
- Canlı mod (telefon/tablet), antrenman sonu verim raporu
- İnternetsiz çalışır, ana ekrana uygulama olarak eklenebilir

Kayıtlar cihazın tarayıcısında tutulur. Cihaz değiştirmeden önce Menü → Yedekle.

3D hareketler: Motifect Sports & Athletics paketi temel alınarak dönüştürülmüştür.
Manken: Personalist PRO'daki figür (`tools/manken/convert.py` ile `data/manken.*` dosyalarına çevrilir).

## Drill ve Set Havuzu

`tools/pool/` içindeki dosyalar havuzu üretir: her drill/set isimli saha noktaları ve eylemlerle tarif edilir,
`python3 tools/pool/build.py` bunları programın adım formatına çevirir, otomatik kontrol eder ve `data/pool.json` dosyasını yazar.
Metinler kaynaklardan derlenip yeniden yazılmıştır; kaynak linkleri her öğede not olarak durur.

## Android APK

Her `main` güncellemesinde GitHub Actions APK'yı derler ve **Releases** sayfasına koyar
(`.github/workflows/apk.yml`). APK, program dosyalarını içinde taşır; internetsiz çalışır.
`android-config/playbook-debug.keystore` sadece bu kişisel uygulamanın sürümlerinin üst üste
kurulabilmesi için sabit tutulan hata ayıklama (debug) imzasıdır; mağaza yayını için kullanılmaz.
