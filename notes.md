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

## Odamız (3B oda sayfası)

`#room` adresinde (ya da üstteki **Aylar** menüsünden **Odamız**). Ofisin
koridoru, odası ve banyosu üç boyutlu; fotoğraflardan ve eldeki krokiden çıkarıldı.

### Nasıl geziliyor

- **Sürükle / iki parmak**: etrafında dön, yakınlaş.
- **İçinde gez**: birinci şahıs. Bilgisayarda `W A S D`, tıklayıp fareyle ya da
  sürükleyerek bak; telefonda soldaki yuvarlak çubukla yürü.
- Alttaki **saat kaydıracı** gündüzü/geceyi değiştirir. Hava kararınca lambalar
  kendiliğinden yanar. **Işıklar** sekmesinde "Güneş pencereye saat kaçta
  vuruyor" ayarı var; pencerenin gerçek yönüne göre bunu düzelt.

### Düzenleme (sağ üstteki ⚙ Düzenle)

| Sekme | Ne yapıyor |
|-------|-----------|
| Eşyalar | Seç, taşı, döndür, büyüt, kopyala, sil, yenisini ekle, ışık kaynağı yap |
| Işıklar | Saat, güneş yönü, her lambanın durumu, parlaklığı ve rengi |
| Ölçüler | Oda/koridor/banyo/dolap ölçüleri, kapı ve pencere |
| Görsel | Tavan, duvar kesiti, toz, bloom, gölge kalitesi, ölçü ızgarası |
| Stüdyo | **3B model yükle**, fotoğraftan eşya üret |
| Düzenler | Kaydet, yükle, dışa/içe aktar, hazır düzenler |

Ölçüler şu an **fotoğraflardan tahmin**. Ölçüler sekmesinden düzeltince eşyalar en
yakın duvarlarına yapışık kalır.

### 3B model yükleme

Stüdyo sekmesinden seç ya da dosyayı sayfanın üstüne sürükle bırak.

- Desteklenen: GLB, glTF, OBJ (+MTL), FBX, STL, PLY, DAE, 3MF, 3DS, USDZ/USD, WRL, AMF, KMZ.
- Birden çok dosyalı modeller (.gltf + .bin + dokular, .obj + .mtl + dokular):
  hepsini birlikte seç ya da tek bir **.zip** olarak ver.
- Draco ve Meshopt sıkıştırmalı GLB açılır. KTX2 dokuların dekoderi de
  `public/room-decoders/` içinde.
- `.blend`, `.skp`, `.max` doğrudan açılmaz; önce GLB olarak dışa aktar.
- Ölçü dosyadan tahmin edilir (mm/cm/m). Eşyalar sekmesinde gerçek ölçüyü yaz,
  yan yatık geldiyse X/Z ile 90° çevir.

Yüklenen dosyalar tarayıcının IndexedDB'sinde durur, sayfayı kapatınca kaybolmaz
ama **başka cihaza geçmez**. Taşımak için düzeni dışa aktar.

### Düzenler (konfigürasyon)

Bir "düzen"; ölçüler, eşyalar, ışıklar, görsel ayarlar, kamera açısı ve
kütüphanenin tamamıdır.

- **Kaydet**: bu tarayıcıya isimli kayıt (küçük resimli).
- **Dışa aktar (.zip)**: tek dosya. İçinde `config.json` + kullanılan modeller ve
  fotoğraflar var; başka bilgisayarda **İçe aktar** deyince aynen açılır.
- **Hazır düzenler**: indirdiğin zip'i `src/room/configs/` klasörüne koy, kod
  değiştirmeye gerek yok, sayfada listelenir. Adı `varsayilan.zip` olursa kaydı
  olmayan biri siteyi ilk açtığında o yüklenir.

GitHub tek dosyada 100 MB'ı reddeder, 50 MB'ta uyarır. Sayfa dışa aktarırken
bunu söyler. Ağır modelleri Blender'da küçültmek ya da Draco ile sıkıştırmak iyi olur.

Yeni bir eşya tipi için `src/room/lib/assets.js` içindeki `ASSETS` listesine giriş
eklenir; fotoğrafı `images/room/` klasörüne atınca Stüdyo'da kendiliğinden görünür.

### Dosyalar

```
src/room/
  RoomPage.jsx        sayfa
  room.css            stiller
  data/defaults.js    kat planı + ilk yerleşim
  configs/            repodaki hazır düzenler (.zip)
  lib/shell.js        duvar, kapı, pencere, zemin
  lib/assets.js       eşya kütüphanesi
  lib/textures.js     kodla çizilen dokular
  lib/lighting.js     güneş, gece, lambalar
  lib/engine.js       three.js sahnesi, kamera, seçme, yürüme
  lib/modelLoader.js  3B model içe aktarma
  lib/assetStore.js   model/foto deposu (IndexedDB)
  lib/configs.js      düzen kaydetme, zip dışa/içe aktarma
  lib/store.js        o anki yerleşimin otomatik kaydı
  ui/                 sağ paneldeki sekmeler
public/room-decoders/ Draco ve KTX2 çözücüleri
```

### Boyut / GitHub Pages

3B bölüm ayrı parça olarak yüklenir, ana sayfa açılırken inmez:

| Parça | Boyut (gzip) |
|-------|--------------|
| ana sayfa | 93 KB |
| three.js | 153 KB (3B bölüm açılınca) |
| Odamız | 152 KB (bu sayfa açılınca) |

Model yükleyicileri ve çözücüler sadece gerektiğinde iner. Sitenin kendisi için
sınır derdi yok; GitHub Pages sınırı yayımlanan site için 1 GB, trafik için ayda
100 GB. Boyutu asıl büyütecek şey `src/room/configs/` içine koyacağın modellerdir.

### Bizim Yatak Odamız (hazır tasarım)

**Düzenler > Hazır düzenler** içinde King ve Queen olarak durur; **Odanın şu anki
hali** ile geri dönülür. Renkler düzenin parçasıdır (`plan.finish`), Görsel
sekmesinden değişir.

Yerleşim mantığı: yatak başı uzun duvarda çünkü TV tam karşıya geliyor ve kolon başlık
panelinin arkasında kayboluyor. Makyaj masası pencerenin yanında, gün ışığı yandan
gelsin diye. Klima dış duvarda ve yatağa doğrudan üflemiyor. Dolap kapı duvarında,
sürgülü, ortası ayna. Işık katmanları sıcak: hasır avize, başucu lambaları, başlık
LED'i, masa lambası.

### Yaşam Odamız (hazır tasarım)

Her şeyin tek odada yaşandığı sıkı yerleşim. Yatak nişini bölücü küp raf ayırıyor, nişin
dışında koltuk köşesi ve açık askı var. Depolama duvarın üst yarısına taşındı:

- 12.8 m duvar rafı (ikisi 2.2 m üstünde, nadir kullanılan eşya için)
- 16 gözlü iki yönlü küp raf, 4 baza çekmecesi, 2 tekerlekli çekmece
- Delikli pano, plan panosu, mandallı askı, takı panosu, çamaşır sepeti

Bilerek kabul edilen sıkışıklık: King bu yerleşime sığmıyor, Queen kullanıldı. Yatağın iki
yanında yaklaşık 35 cm kalıyor, ayak ucunda sandalye içerideyken en dar geçiş yaklaşık
40 cm. Sandalye dışarı çekilince TV ve makyaj tarafına geçiş kapanır. Baza çekmeceleri de
bu boşluğa ancak açılır; gerçek ölçü alınmadan satın alınmamalı.

Yeni eşyalar `src/room/lib/assetsStorage.js` içinde. Bir düzen değişince gezilebilirliği
yalnız görüntüden değil, `_canStand` ile de kontrol et: ilk yerleşimde TV tarafı kapıdan
hiç ulaşılamıyordu ve bu ekranda görünmüyordu.

### Hız

Işık sayısı asla değişmez (söndürmek parlaklığı 0 yapmaktır), yoksa Windows + Intel
grafikte tüm gölgelendiriciler yeniden derlenir ve sayfa saniyelerce donar. Eşya
parçaları `lib/merge.js` ile birleştirilir, gölgeler sadece bir şey değişince
yenilenir, kamera durunca kare hızı düşer, cihaz yetişemezse çözünürlük iner.
