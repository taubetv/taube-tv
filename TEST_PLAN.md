# Taube TV – Real cihaz test planı (pult + tam ekran)

Hər addımı Taube TV-də Open Browser ilə yoxla. Nəticəni PASS / FAIL / qeyd kimi yaz.

## A. Açılış və menyu
1. URL-i aç. Ana menyu 3 saniyədən tez görünürmü? 4 kart görünürmü?
2. Kartların tam ekrana sığması: kənarlarda kəsilmə və ya boş zolaq varmı? (overscan yoxlaması)
3. Yazılar 3 metr məsafədən oxunurmu?

## B. Pult düymələri
| Düymə | Gözlənilən | Nəticə |
|---|---|---|
| ◀ ▶ | Kartlar arasında hərəkət | |
| ▲ ▼ | Grid-də sətirlər arasında hərəkət | |
| OK / ENTER | Seçim, kateqoriya və ya kanal açılır | |
| BACK | Player → grid → ana menyu | |
| BACK ana menyuda | Brauzerdən çıxır (normaldır) | |
Əgər BACK işləmirsə: hansı düymə kodu gəldiyini bildir (dəstəklənir: 4, 8, 27, 461, 10009).

## C. Statuslar
1. AZ kateqoriyasında AzTV (PAGE) ən yuxarıda, qalanlar UNAVAILABLE görünürmü?
2. UNAVAILABLE kanal açıldıqda yalnız məlumat mesajı çıxırmı, yayım cəhdi edilmirmi?
3. NatGeo / Discovery açıldıqda "Pulsuz məzmun" düyməsi görünürmü?

## D. Rəsmi səhifə rejimi (PAGE)
1. "Rəsmi səhifəni aç": səhifə tam açılırmı? Video player görünürmü? Yayım işləyirmi? (Bu, ayrıca VERIFIED yoxlamasıdır; işləyirsə, bildir.)
2. Səhifədə pultla video start etmək mümkündürmü (OK/kursor)?
3. BACK: Taube TV-yə qayıdırmı və həmin kateqoriya grid-i bərpa olunurmu?
4. "Pəncərədə aç (təcrübi)": səhifə iframe-də açılırmı? Boş/ağ qalırsa, sayt iframe-ə icazə vermir (X-Frame-Options); bu normaldır, "Rəsmi səhifəni aç" istifadə et.
5. iframe-də pult düymələri səhifəyə gedir, tətbiqə yox. Geri qayıtmaq üçün OSD-dəki "Geri" düyməsi fokusdadır.

## E. Tam ekran
1. Player-də "Tam ekran" düyməsi: brauzer çubuqları yox olurmu?
2. Yox olmursa, fallback: player bütün viewport-u doldurur. Çubuqlar qalırsa, brauzerin öz tam ekran menyusunu yoxla.
3. 16:9 video kənarlarda qara zolaq yaradırmı?

## F. Sabitlik
1. 30 dəqiqə açıq saxla, yavaşlama varmı?
2. Wi-Fi-ı söndür/yandır: tətbiq donurmu?
3. 10 dəfə kanal və ya menyu arasında keç, RAM səbəbilə səhifə yenidən yüklənirmi?

## G. VERIFIED qaydası
Kanalı `VERIFIED` etmək üçün: real TV-də yayım ≥ 2 dəqiqə fasiləsiz işləməlidir. Yalnız bundan sonra `channels.json`-da `"status":"VERIFIED"` və `"live":"https://...m3u8"` yazılır.
