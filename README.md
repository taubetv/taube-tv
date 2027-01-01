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

## v29: dekoder məhdudiyyəti
Taube TV-nin aparat dekoderi 1080p H.264 (High@4.0) axınlarında `MediaCodec 4003` xətası verir. Buna görə `hls.js` istifadə olunur və keyfiyyət 720p-dən yuxarı qalxmır (`maxh` sahəsi ilə kanal üçün dəyişmək olar). Real TV-də yoxlanıb: İTV artıq donmur.

## v36: sevimlilər, ehtiyat link, sağlamlıq yoxlaması
- **Sevimlilər (v37):** kanal siyahısında hər sətrin sağında ☆ var (pultda sağ ▶ ilə ulduza keçib OK; və ya sarı düymə / klaviaturada `F`). Bölmələr arası keçid CH+/CH−. Panel 15 saniyədən sonra sola yığılır, yalnız saat qalır; saatın üzərinə kursor gətirəndə və ya pultda istənilən düyməyə basanda geri açılır. Menyunun yuxarısında "★ SEVİMLİLƏR" bölməsi çıxır, CH+/CH- sevimlilər içində dolaşır. Sevimlilər və son baxılan kanal brauzerin `localStorage`-ində saxlanır.
- **Ehtiyat link:** `channels.json`-da kanalda `"live2": ["https://..."]` olarsa, əsas link açılmadıqda və ya təkrar donduqda tətbiq avtomatik növbəti linkə keçir. «Yenidən cəhd» düyməsi yenə əsas linkdən başlayır.
- **Sağlamlıq yoxlaması:** `.github/workflows/health.yml` hər gün `tools/healthcheck.py` işlədir (playlist → alt playlist → ilk seqment) və `data/health.json` yazır. Ardıcıl 2 gün uğursuz olan kanalın yanında menyuda «Offline?» görünür. Yoxlama GitHub serverindən (ABŞ) aparılır: görüntünü yoxlamır, geo-bloku keçmir, yəni geo-məhdud kanal yanlış «Offline?» ola bilər. Əl ilə işə salmaq: GitHub → Actions → "Stream health check" → Run workflow.
