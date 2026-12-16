# MINI GES — sayt

Ulug'nor GES (600 kVt, 2024-yil avgustdan) va Baliqchi GES (1 000 kVt, 2026-yil kuzidan) — ikkalasi ham ishlab turibdi
mini gidroelektrostansiyalarini tanishtiruvchi va mini-GES qurish xizmatini sotuvchi sayt.

**Jonli sayt:** https://linverno.uz/mini-ges-site/ (16.12.2026 dan; GitHub Pages o'chirilgan, sayt portfolio-sayt/tools/loyihalar.sh orqali Cloudflare'ga chiqadi)

[![CI / Deploy](https://github.com/linverno-tm/mini-ges-site/actions/workflows/deploy.yml/badge.svg)](https://github.com/linverno-tm/mini-ges-site/actions/workflows/deploy.yml)

## Dizayn g'oyasi (22.11.2026 redizayn: «yorug' va haqiqiy»)

Egasi 01.11 dagi qorong'i dizaynni yoqtirmadi: qorong'i ranglar, keng shrift, ortiqcha harakat va «shablon» ko'rinishi.
Yangi yo'nalish: **kunduzgi beton va haqiqiy suratlar**. Oq va kanal-beton kulrang fon, yagona rang — ikkala stansiya
binosidagi ko'k (`#004AAD`, logodagi tomchi ham shu), ikkinchi daraja — kanal suvi (`#0E6F7C`), yashil faqat «Ishlab turibdi».
Shrift bitta: IBM Plex Sans (variable, eni 85–100%). Sarlavha va raqamlar tor, matn odatiy enida. Lotin, kirill va ʻ to'liq.
Xitoycha sahifada tizimdagi CJK shriftlari ishlatiladi.
Sahifaning yagona «baland ovozli» joyi — ko'k «Aloqa» bloki. Hech narsa o'z-o'zidan harakatlanmaydi: video faqat
«Videoni ko'rish» tugmasi bosilganda o'ynaydi. Menyu, savollar va forma faqat bosilganda o'zgaradi.
Bo'limlar: bosh ekran (surat, taklif, 3 ta raqam) → qanday ishlaydi (5 qadam, haqiqiy suratlar) → ikki obyekt → yilnoma →
hisob-kitob → aloqa → savollar va yangiliklar. Tillar: o'zbekcha, ruscha, inglizcha, xitoycha.

## 16.12.2026: kino bosh ekran

Hokimga ko'rsatish uchun. Bosh ekran endi butun eni bo'ylab Baliqchi GES kanali videosi (Google Flow, Veo/Omni,
haqiqiy kadrdan; beton qiyalikdagi yozuv va axlat Nano Banana bilan tozalangan, bino o'zgartirilmagan).
«Qanday ishlaydi» (16.12 kech): matn o'rniga animatsion SVG sxema — sahifa surilganda kamera suv yo'li bo'ylab yuradi
(kanal → zatvor → napor H → turbina aylanadi → generator → LEP → uylar yonadi, suv kanalga qaytadi), har bosqichda 1 qator.
«Stansiya ichida»: 4 ta qisqa video (kran, turbinalar, chiqish, havza); Ulug'nor kartasida generator videosi. Fayllar: `assets/film/` (1080p ≈ 2–3 MB,
telefon ≈ 0,5–1 MB, oxiri boshiga xfade bilan ulangan aylanma).

## Texnik qarorlar

| Qaror | Sabab |
|---|---|
| Framework'siz statik HTML/CSS/JS | Bitta sahifali marketing sayti: server ham, build zanjiri ham minimal. Istalgan statik hostingda ishlaydi |
| Animatsiyasiz (22.11 redizayn) | O'z-o'zidan harakatlanadigan narsa yo'q: aylantirishda ravon (telefonda >50 ms kadrlar 8 → 3), egasi «ortiqcha harakat»ni yoqtirmadi |
| "Qanday ishlaydi" — 5 qadam, har birida Baliqchi GES'ning haqiqiy surati (`assets/steps/`) | Sticky sahna va AI kadrlar o'rniga oddiy ro'yxat: telefonda 112 px kichik rasm, kompyuterda 5 ustun |
| 3D turbina va AI videolar olib tashlandi (22.11) | Fayllari repoda qoldi (`js/vendor/`, `assets/3d/`, `assets/real/real-0…4*`), sahifada ishlatilmaydi |
| Rasmlar WebP, 2 o'lcham (`srcset`), `loading="lazy"` | Birinchi ochilishda rasm yuklanmaydi, telefon kichik nusxani oladi. `sizes` telefonda `88vw`: 2,6x ekranli telefon 1440w emas, 960w faylni oladi (bosh rasm 122 → 67 KB) |
| Footer yuklanishda o'tkazib yuboriladi (`content-visibility`), sahifa ochilgach bo'sh vaqtda chiziladi | Yangiliklardagi kirill va ş/ğ harflari qo'shimcha shrift fayllarini chaqiradi; ular bosh rasm bilan talashmaydi. Faqat ekranga kelganda chizish telefonda ~0,3 s qotish berardi (22.11 tuzatildi) |
| Yuklanish ekrani yo'q, sarlavha darhol ko'rinadi | LCP elementi (sarlavha yoki kanal kadri) hech qachon opacity:0 dan boshlanmaydi; video kadr yuklangandan keyin ustiga chiqadi |
| `prefers-reduced-motion` | Harakatni kamaytirishni yoqqan foydalanuvchilarga animatsiyasiz versiya |
| "Soha yangiliklari" build vaqtida HTML'ga yoziladi | Sahifa ochilganda begona saytga so'rov ketmaydi: tez, CSP buzilmaydi, oflaynda ham ko'rinadi |
| Til almashtirish (UZ/RU/EN/中文) yuklanish ekranisiz | `js/boot.js` birinchi kadrdan oldin ishlaydi: til almashganda o'sha bo'limga qaytaradi |
| Ariza: avval bizning bot, bo'lmasa Telegram chat | `LEAD_API` (Cloudflare Worker, `tools/ariza/`) bo'lsa, ariza to'g'ridan-to'g'ri Telegram botga ketadi; Worker ishlamasa yoki sozlanmagan bo'lsa, mijozda Telegram chat ariza matni bilan ochiladi |

**Performance budjeti** (telefon, birinchi ochilish): HTML+CSS+JS+shriftlar gzip bilan ≈ 60 KB, birinchi ekran rasmi ≈ 67 KB (telefon), video sahifa yuklangandan keyin.
22.11 o'lchov (`tools/perf`, sekin 4G + CPU 4x, lokal build): LCP mediani 2,4 s → 1,6 s; bosh rasm bilan parallel yuklanadigan narsa ~700 KB → ~110 KB.

## Tuzilishi

```
mini-ges-site/
  index.html            sahifa: barcha matnlar, SEO/OG meta, JSON-LD, CSP
  css/style.css         dizayn tizimi (tokenlar :root da, brendbuk ranglari va shriftlari)
  js/main.js            interaktivlik: qadamlar, video, 3D, kalkulyator, forma (kutubxonasiz)
  js/vendor/            turbine3d.min.js (three.js + Kaplan modeli, faqat kerak bo'lganda yuklanadi)
  assets/               logotiplar, ikonkalar, og-image, galereya, yilnoma, jamoa (WebP); manbalar: assets/MANBALAR.md
  404.html  robots.txt  sitemap.xml  manifest.webmanifest  .htaccess
  build.py              production build -> dist/
tools/check_site.py     statik sifat tekshiruvi (CI'da ishlaydi)
tools/i18n.py           tarjima: o'zbekcha manbadan /ru/, /en/, /zh/ sahifalari (lug'at: mini-ges-site/i18n/*.json)
tools/gen_iso.py        'Qanday ishlaydi' izometrik maketini yaratadi (SVG)
tools/fetch_news.py     'Soha yangiliklari': RSS'dan GES xabarlarini yig'adi -> mini-ges-site/data/news.json
tools/lqip.py           lazy rasmlar uchun 16 px xira oldindan ko'rinish -> mini-ges-site/data/lqip.json (rasm qo'shilsa ishga tushiring)
tools/ariza/            arizani Telegram botga yuboruvchi Cloudflare Worker (sozlash: tools/ariza/README.md)
.github/workflows/      CI: tekshiruv -> build -> GitHub Pages
```

## O'zgartirish kiritish va saytga chiqarish

```bash
# 1. mini-ges-site/ ichidagi fayllarni tahrirlang
# 2. lokal tekshiring
python -m http.server 5173 --directory mini-ges-site      # http://localhost:5173
python tools/check_site.py
# 3. yuklang
git add . && git commit -m "O'zgarish tavsifi" && git push
```

Push'dan keyin GitHub Actions ketma-ket ishlaydi:

1. **Quality checks:** JS sintaksisi, HTML validatsiya (`html-validate`), buzilgan havola va rasm,
   takroriy `id`, `alt`siz rasm, yorlig'siz forma maydoni, `rel="noopener"`siz tashqi havola.
2. **Build:** CSS/JS siqiladi, fayllarga versiya qo'shiladi (`?v=hash`), `%SITE_URL%` o'rniga haqiqiy manzil yoziladi.
3. **Deploy:** 1–2 daqiqada jonli saytda.

Tekshiruv o'tmasa, sayt **chiqmaydi**: eski versiya ishlashda davom etadi. Pull request ochilsa, faqat tekshiruv va build ishlaydi.

## Soha yangiliklari

Qo'lda hech narsa qilish shart emas: GitHub Actions **har soatda** `tools/fetch_news.py` ni ishga tushiradi
(RSS lentalar har soat, Kun.uz va Daryo qidiruvi har 3 soatda: manbalarga ortiqcha yuk tushmasin).
Yangi xabar bo'lmasa, repoga commit qilinmaydi.
Skript GES haqidagi xabarlarni yig'adi:
- o'zbekcha: Kun.uz va Daryo.uz qidiruvi, Gazeta.uz, UZA, Xabar.uz, UzDaily, Spot, Review, Aniq, Zamin RSS lentalari;
- ruscha: shu nashrlarning ruscha lentalari va Google News.

Xabarlar saralanadi (chet el va yirik mintaqaviy loyihalar chiqariladi) va `mini-ges-site/data/news.json` ga qo'shiladi,
keyin sayt qayta yig'ilib chiqariladi. O'zbekcha sahifada ikkala tildagi xabarlar chiqadi (bir kunda o'zbekchasi oldin),
ruscha sahifada faqat ruschasi. Faqat sarlavha, manba, sana va havola saqlanadi, havola asl maqolaga olib boradi.

- «GES/ГЭС» faqat alohida so'z sifatida (yoki «mikro» bilan) hisoblanadi: «Родригес», «Кенгес», «Gesellschaft» ichidagi harflar GES emas (22.11 gacha shular sabab saytga sport va boshqa xabarlar tushgan).
- O'zbekcha sahifada kirill o'zbekcha sarlavhalar lotinga o'giriladi (`build.py`, `uz_latin`); bitta xabarning lotin, kirill va ruscha nusxalaridan faqat bittasi qoladi.

- Hozir yangilash: repo → **Actions → CI / Deploy → Run workflow**.
- Manbalar, kalit so'zlar va mavzular (`TAGS`) — `tools/fetch_news.py` boshida.
- Bitta manba ishlamasa, qolganlari bilan davom etadi; birortasi ham ochilmasa, eski ro'yxat qoladi.

## Domen ulash (domen sotib olingandan keyin)

1. `mini-ges-site/build.py` dagi `SITE_URL` ni yangi manzilga o'zgartiring, masalan: `https://miniges.uz/`.
   Canonical, Open Graph, JSON-LD, sitemap, robots va 404 sahifasi shundan o'zi yangilanadi.
2. Domen panelida (DNS):
   - `@` uchun 4 ta `A` yozuvi: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `www` uchun `CNAME` yozuvi: `linverno-tm.github.io`
3. Repo → **Settings → Pages → Custom domain** ga domenni yozing, **Enforce HTTPS** ni yoqing.

`robots.txt` va `sitemap.xml` qidiruv tizimlari uchun faqat domen ildizida ishlaydi, shuning uchun to'liq kuchga domen ulangandan keyin kiradi.

## Boshqa hostingga yuklash

```bash
python mini-ges-site/build.py          # Node.js va Python kerak
```

`mini-ges-site/dist/` ichidagi hamma narsani (`.htaccess` bilan) hosting ildiziga yuklang.
`.htaccess` gzip, kesh va xavfsizlik sarlavhalarini sozlaydi (Apache).

## Muhim sozlamalar

- **Kalkulyator koeffitsiyentlari:** `js/main.js` dagi `CALC` (FIK, yillik yuklama, xonadon iste'moli, CO₂).
- **Ariza qabul qiluvchi Telegram:** `js/main.js` dagi `t.me/ozodbekov` (zaxira yo'l) va `LEAD_API` (bot orqali, `tools/ariza/README.md`).
- **Yandex Metrika:** `js/main.js` dagi `YM_ID` ga hisoblagich raqamini yozing (0 — o'chiq). Maqsadlar: `call`, `telegram`, `lead`, `lead_bot`.

## Litsenziya

Barcha huquqlar MINI GES'ga tegishli, batafsil — [LICENSE](LICENSE).
