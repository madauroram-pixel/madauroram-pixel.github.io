# Ayşen · 4 Ay

Dört aylık için küçük bir sürpriz sayfası. Vite + React, tek sayfa, on bölüm.

## Yayına almadan önce mutlaka yap

`src/config.js` içindeki tarihi düzelt — sayaç bunu kullanıyor:

```js
export const START_DATE = new Date(2026, 3, 1) // aylar 0'dan başlar: 3 = Nisan
```

Yazıların hepsi `src/data/content.js` içinde. Mektup, notlar, cümleler — hepsini
oradan değiştirebilirsin.

## Çalıştırmak

```bash
yarn install
```

```bash
yarn dev
```

## GitHub Pages'e yüklemek

1. GitHub'da yeni bir repo aç (public olsun, Pages ücretsiz çalışsın).
2. Bu klasörü oraya gönder:

```bash
git remote add origin https://github.com/KULLANICI_ADIN/REPO_ADI.git
```

```bash
git push -u origin main
```

3. Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.

`.github/workflows/deploy.yml` her `main` push'unda otomatik build alıp yayınlar.
`vite.config.js` içinde `base: './'` olduğu için repo adı ne olursa olsun çalışır.

## Bölümler

| # | Bölüm | Ne var |
|---|-------|--------|
| 1 | Açılış | İsim, süzülen taç yaprakları |
| 2 | Sayaç | Canlı gün/saat/dakika/saniye |
| 3 | Çiçekler | `images/phone_flowers` + sırayla netleşen cümleler |
| 4 | Notlar | Senin cümlelerin |
| 5 | Labirent | Oyun — aşağıya bak |
| 6 | Panondan | `images/quote_images` + onun alıntıları |
| 7 | Mektup | Zarfa dokun, mektup açılır |
| 8 | Karanfil | `images/random_carnation` |
| 9 | Final | "Seni çok seviyorum" + yaprak patlaması |

Sayfada hiç ses yok.

`images/phone_wallpaper` fotoğrafları ayrı bir sayfa değil: sayaç, notlar,
labirent, panondan ve mektup bölümlerinin arkasında bulanık ve karartılmış
şekilde, rastgele sırayla yavaşça değişerek dönüyorlar (`src/components/Backdrop.jsx`).

## Labirent nasıl çalışıyor

- **Ayşen** → labirentte köşeden kalbe doğru düz bir koridor açılır, duvarlar
  solar, nokta kendi kendine kalbe yürür, kalp çiçeğe dönüşür.
- **Başka biri** → kalbin dört duvarı da kapatılır, yani **matematiksel olarak
  çözümü yoktur**. Üstüne labirent her 2.8 saniyede bir kendini yeniden karar,
  kalp titrer. "Pes ediyorum"a basınca asıl mesaj çıkar.

## Görseller

`images/` klasöründeki dosya adlarında boşluk, parantez ve emoji var. Vite build
sırasında bunları `assets/img-<hash>.jpg` gibi sade adlara çeviriyor, o yüzden
sorun çıkmıyor. Yeni görsel eklemek için ilgili klasöre atman yeterli, kod
değişikliği gerekmiyor.
