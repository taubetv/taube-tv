# Taube TV

Vanilla HTML/CSS/JS Smart TV portalı. Framework və build addımı yoxdur. Bütün quraşdırma telefonla edilir.

## Statuslar
- **VERIFIED** – real yayım yoxlanıb və oxudulur (player-də).
- **PAGE** – rəsmi canlı yayım səhifəsi var, birbaşa stream təsdiqlənməyib.
- **UNAVAILABLE** – etibarlı mənbə tapılmayıb.

Hazırkı vəziyyət (2026-12-19): VERIFIED 0. Əsas siyahıda PAGE: AZ 7, TR 5, RU 12, World 1 (+ NatGeo/Discovery üçün rəsmi pulsuz məzmun keçidi). Mənbəsi tapılmayan 23 kanal `data/unavailable.json` faylında saxlanır və göstərilmir.
Araşdırma web axtarışı və səhifə oxuma ilə aparılıb. Yayımı real oxutmaq mümkün olmayıb və səhifə mətnində `.m3u8` ünvanı görünməyib, ona görə heç bir kanal VERIFIED deyil.

## Telefonla GitHub Pages-ə yerləşdirmə
Seçim: GitHub Pages (pulsuz, HTTPS). Alternativ: Cloudflare Pages, Netlify.
1. github.com-da hesab aç, New repository → `taube-tv` → Public.
2. ZIP-i telefonda aç. "Add file → Upload files" ilə `index.html`, `css`, `js`, `data`, `.nojekyll` yüklə. Qovluq yükləmək mümkün olmursa, "Create new file" ilə `js/app.js` kimi yol yazıb məzmunu yapışdır; `js/vendor/hls.light.min.js` faylını ayrıca yüklə.
3. Settings → Pages → Branch `main` / root → Save.
4. URL: `https://<istifadəçi-adın>.github.io/taube-tv/` (1-2 dəqiqə sonra). TV brauzerində aç və bookmark et.

## Kanal əlavə etmək / statusu dəyişmək (`data/channels.json`)
```json
{ "id": "az-aztv", "name": "AzTV", "cat": "az", "status": "PAGE",
  "live": "", "page": "https://aztv.az/az/live", "site": "", "alt": "",
  "note": "...", "logo": "", "checked": "2026-12-19" }
```
- `cat`: `az`, `tr`, `ru`, `world`
- `live`: yalnız yoxlanmış qanuni HLS (.m3u8). Dolduranda `status`-u `VERIFIED` et (TEST_PLAN.md, bölmə G).
- `page`: rəsmi canlı yayım səhifəsi. `site`: rəsmi sayt. `alt`: rəsmi pulsuz məzmun.
- Telefonda GitHub-da faylı aç → qələm ikonu → dəyiş → Commit.

## Rəsmi səhifə rejimi
- "Rəsmi səhifəni aç": tam səhifə keçidi. Pultun BACK düyməsi Taube TV-yə qaytarır və kateqoriya bərpa olunur.
- "Pəncərədə aç (təcrübi)": iframe. Bir çox sayt iframe-i bloklayır (X-Frame-Options/CSP), onda boş qalır.

## Brauzer məhdudiyyətləri
- iframe: sayt icazə verməsə açılmır. Tətbiq bunu avtomatik aşkar edə bilmir, buna görə iki rejim var.
- CORS: birbaşa HLS yalnız serverin CORS icazəsi varsa oxunur. Yoxlanmamış stream VERIFIED olmur.
- DRM və geo-blok: keçilmir. National Geographic və Discovery üçün qanuni pulsuz canlı yayım tapılmayıb, rəsmi pulsuz məzmun linki verilib (əlçatanlığı təsdiqlənməyib).
- Fullscreen: API işləməsə, player bütün viewport-u doldurur.

## Test statusu
- Simulyasiya (jsdom, 12 yoxlama: menyu, kateqoriya, status sıralaması, PAGE/UNAVAILABLE axını, iframe, BACK): keçdi. Bu real cihaz testi deyil.
- Real Taube TV testi: edilməyib. Plan: `TEST_PLAN.md`.

## Kanala basanda birbaşa canlı yayım necə işləyir
- `live` doldurulubsa: kanal tam ekranda birbaşa oynayır. Alınmasa, xəta ekranında "Rəsmi səhifəni aç" çıxır.
- `live` boşdur, `page` var (PAGE): kanala basanda rəsmi səhifə birbaşa açılır. Səhifədəki "canlı" düyməsini özünüz basmalısınız (başqa saytın player-inə tətbiqdən nəzarət etmək olmur). BACK Taube TV-yə qaytarır.
- `live` tapmaq üçün (kompüterdə/notebook-da): rəsmi səhifəni Chrome-da açın, F12 → Network → "m3u8" süzgəci → yayımı başladın → çıxan `.m3u8` ünvanını `live` sahəsinə yazın. Tokenli, geo-bloklu və ya DRM-li ünvanlar işləməyəcək; real TV-də test etmədən VERIFIED etməyin.

## YouTube canlı keçidi
`yt` sahəsi doldurulubsa (məs. TRT Haber, TRT Spor), kanalda həm rəsmi səhifə, həm "YouTube canlı" düyməsi çıxır. Taube brauzerində YouTube-un davranışı yoxlanmayıb.

## Açılış rejimi (ana ekranda "⚙ Açılış")
- **Yeni tab** (standart): rəsmi səhifə yeni tabda açılır. Tabı bağlayanda Taube TV qalır. TV brauzeri yeni tab açmırsa, eyni səhifədə açılır.
- **Eyni səhifə**: tam keçid. BACK sayta görə işləməyə bilər.
- **Pəncərə (iframe)**: səhifə Taube TV daxilində açılır, yuxarıda "Geri" düyməsi qalır. Sayt iframe-i bloklayırsa boş qalır.
Seçim yadda saxlanır.
