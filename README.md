# Personalist Playbook

Basketbol antrenörü için antrenman planlama ve drill defteri.

- Antrenman günleri, bölümler ve süreli driller (saat planı ve anlatım/geçiş süreleri)
- Ölçekli taktik tahtası: koşu, dripling, pas, perde, P&R, şut; adım adım animasyon
- 3D salon: üstten görünüm, iki parmakla eğme, oyuncu gözünden bakış
- Drill kütüphanesi, yoklama, 1v1–5v5 eşleşmeler
- Canlı mod (telefon/tablet), antrenman sonu verim raporu
- İnternetsiz çalışır, ana ekrana uygulama olarak eklenebilir

Kayıtlar cihazın tarayıcısında tutulur. Cihaz değiştirmeden önce Menü → Yedekle.

3D hareketler: Motifect Sports & Athletics paketi temel alınarak dönüştürülmüştür.

## Drill ve Set Havuzu

`tools/pool/` içindeki dosyalar havuzu üretir: her drill/set isimli saha noktaları ve eylemlerle tarif edilir,
`python3 tools/pool/build.py` bunları programın adım formatına çevirir, otomatik kontrol eder ve `data/pool.json` dosyasını yazar.
Metinler kaynaklardan derlenip yeniden yazılmıştır; kaynak linkleri her öğede not olarak durur.

## Android APK

Her `main` güncellemesinde GitHub Actions APK'yı derler ve **Releases** sayfasına koyar
(`.github/workflows/apk.yml`). APK, program dosyalarını içinde taşır; internetsiz çalışır.
`android-config/playbook-debug.keystore` sadece bu kişisel uygulamanın sürümlerinin üst üste
kurulabilmesi için sabit tutulan hata ayıklama (debug) imzasıdır; mağaza yayını için kullanılmaz.
