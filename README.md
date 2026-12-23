# Taube TV

Vanilla HTML/CSS/JS Smart TV portalı. Framework və build addımı yoxdur.

## İnterfeys (tək pəncərə)
- Yuxarıda **☰ kanal adı ▾** düyməsi: OK basanda bütün kanallar ölkələrə görə (AZ, TR, RU, Dünya) açılan siyahıda görünür.
- Kanal oynayarkən siyahını yenidən açıb başqa kanal seçmək olur, pəncərədən çıxmaq lazım deyil.
- Pult: ▲▼ siyahıda hərəkət, ◀▶ siyahıda ölkə bölməsinə keçid, OK seç, BACK siyahını bağlayır.
- Yuxarı panel gizlidirkən: ◀▶ əvvəlki/növbəti kanal, OK və ya ▲▼ siyahını açır. CH+/CH- və PageUp/PageDown da kanal dəyişir.
- Panel gizlidirkən BACK brauzerdən çıxır. Panel görünəndə BACK əvvəl paneli gizlədir.
- Son baxılan kanal yadda qalır və növbəti açılışda avtomatik başlayır.

## Kanal növləri
- `live` doldurulubsa: HLS birbaşa video elementində oynayır (etiket: HLS).
- `page` doldurulubsa: rəsmi səhifə həmin pəncərədə iframe-də açılır (etiket: Səhifə). Sayt iframe-i bloklayırsa boş qala bilər, onda **↗ Aç** düyməsi səhifəni yeni tabda açır.
- Heç biri yoxdursa: izahat və varsa rəsmi pulsuz məzmun düyməsi.
- Statuslar: VERIFIED yalnız TV-də yoxlanmış yayım üçündür. Hazırda 0 kanal VERIFIED-dir. Siyahıda 27 kanal var.

## Kanal əlavə etmək (`data/channels.json`)
```json
{ "id": "az-atv", "name": "ATV", "cat": "az", "status": "PAGE",
  "live": "", "page": "https://...", "yt": "", "alt": "", "note": "", "logo": "", "checked": "2026-12-23" }
```
`cat`: `az`, `tr`, `ru`, `world`. Mənbəsi tapılmayan kanallar `data/unavailable.json` faylındadır və göstərilmir.

## Məlum məhdudiyyətlər
- İframe-də açılan səhifənin içindəki "Canlı" düyməsinə pultla basmaq mümkün olmaya bilər, çünki pult düymələri bizim interfeysdə qalır. Belə saytlarda ↗ Aç istifadə edin.
- Sayt iframe-i qadağan edirsə (X-Frame-Options/CSP), proqram bunu aşkar edə bilmir.
- Real Taube TV testi edilməyib. Plan: `TEST_PLAN.md`.

## v9 interfeys
- Yuxarı sol küncdə daimi kiçik panel: `☰ Kanal ▾`, ◀ ▶, ↗ Aç, ⛶.
- OK basıb dropdown açılır, kanal seçilir; baxış pəncərəsindən çıxmaq lazım deyil.
- ⛶ düyməsi iki rejim arasında keçir: kompakt (tam ekran + kiçik panel) və zolaq (üstdə 7% panel).
- Sağ aşağıda `v9` yazısı görünür (versiya yoxlaması).
