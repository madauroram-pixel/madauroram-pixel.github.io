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
koridoru, odası ve banyosu üç boyutlu; metreyle alınan ölçülerden kuruldu, metrenin
değmediği yerler fotoğrafların perspektifinden hesaplandı.

### Nasıl geziliyor

- **Sürükle / iki parmak**: etrafında dön, yakınlaş.
- **İçinde gez**: birinci şahıs. Bilgisayarda `W A S D`, tıklayıp fareyle ya da
  sürükleyerek bak; telefonda soldaki yuvarlak çubukla yürü,
  öteki parmakla aynı anda etrafa bak. Çubuğu ne kadar itersen o kadar hızlı.
- **Kapıya dokun**: açılır, kapanır (yürürken 2,6 m yakından). Aşağıda **Kapılar**.
- **Ölçüler** düğmesi duvar, kolon ve pencere ölçülerini sahnede gösterir. Kolonlar
  turuncu. Başında `≈` olan ölçü metreyle değil fotoğraftan geldi.
- Alttaki **saat kaydıracı** gündüzü/geceyi değiştirir. Hava kararınca lambalar
  kendiliğinden yanar. **Işıklar** sekmesinde "Güneş pencereye saat kaçta
  vuruyor" ayarı var; pencerenin gerçek yönüne göre bunu düzelt.

### Bakmak ve düzenlemek ayrı

Sayfa **kilitli** açılır: parmakla ya da fareyle sürüklemek yalnızca kamerayı çevirir,
eşyaya dokunmak adını, boyunu ve çevresindeki boşlukları gösterir.

Taşımak için **✏️ Düzenle** (klavyede `E`). Çerçeve sarı olur, altta düzenleme çubuğu çıkar:

- Telefonda önce eşyaya dokun, sonra sürükle. Seçili olmayan eşya yerinden oynamaz, ikinci
  parmak değerse taşıma iptal olur.
- Oklar 1, 5 ya da 10 cm kaydırır, basılı tutunca devam eder.
- **Vazgeç** düzenlemeye başlamadan önceki hale döndürür, **Bitti** kilitler.

### Kapılar

Üç kapı da menteşesinden döner. Önünde eşya varsa ona dayanıp durur, içinden geçmez; eşyayı
açık kapıya doğru sürüklersen kapıyı da iter. Kaç derece açıldığı ve kaç cm geçiş kaldığı
eşyanın kartında ve **Görsel > Kapılar** altında yazar. Geçiş 60 cm'nin altına inerse
çakışma sayılır ve kırmızı olur. Fizik motoru yok: `lib/doors.js` kanadı kapalıdan başlayıp
ilk değdiği eşyaya kadar çevirir, `engine.js` o açıya küçük bir yayla götürür.
Kapıların açık ya da kapalı olması yerleşim değişikliği sayılmaz.

### Menü (sağ üstteki ☰)

| Sekme | Ne yapıyor |
|-------|-----------|
| Eşyalar | Ekle, gerçek ölçüsünü cm yaz, duvara uzaklığını yaz, yasla, ortala, döndür, çakışmaları gör |
| Işıklar | Saat, güneş yönü, her lambanın durumu, parlaklığı ve rengi |
| Ölçüler | Oda, kolon, pencere, banyo, koridor ölçüleri; hangisi ölçüldü, hangisi fotoğraftan |
| Görsel | Kapılar, tavan, duvar kesiti, toz, bloom, gölge kalitesi, ölçü ızgarası |
| Stüdyo | **3B model yükle**, fotoğraftan eşya üret |
| Düzenler | Kaydet, bağlantıyla paylaş, geçişleri gör, hazır düzenler, zip ve yedek |

### Yeni bir eşya denemek

1. **Eşyalar > + Eşya ekle**. Hazır boylardan birini seç (yatakta 90×200 ... 180×200) ya da
   mağazadaki ölçüyü cm olarak yaz. Eşya boş bir yere konur.
2. Sürükle (düzenleme kendiliğinden açılır). Duvara, **kolonun yüzüne** ve komşu eşyaya kendiliğinden yapışır; seçiliyken
   dört yana kalan boşluk cm olarak yazar.
3. Çakışma varsa kutu kırmızı olur ve neyle kaç cm iç içe olduğu yazar. Kapının açılma
   alanı da hesaba katılır.

Düzenleme açıkken ok tuşları 1 cm, `Shift` ile 10 cm kaydırır. `R` 90° çevirir, `Ctrl+Z` geri alır. Masanın
üstündekiler masayla birlikte gider.

### Ölçüler (cm)

| Yer | Metreyle ölçüldü | Fotoğraftan (≈, ±2-5 cm) |
|-----|------------------|--------------------------|
| Oda | 300 × 525, tavan 250 | |
| Kanepe duvarındaki kolon | 102 geniş, 8 çıkıyor, pencere duvarına 130 | |
| Siyah rafın arkasındaki çıkıntı | | 87,5 geniş, 7 çıkıyor |
| Pencere | 160 geniş, kanepe duvarına 70 | yerden 70, yükseklik 150 |
| Pencere duvarındaki perdelik | | duvardan 20 çıkıyor |
| Banyo | kapı yüzünden karşı duvara 180, kolona kadar 130, girinti 87 × 73 | tavan 207 |
| Banyo kolonu | 23 × 55,5 | |
| Küvet | 150 uzunluk, kenarı 67, yanındaki çıkıntı 60 | |
| Koridor | | 111 × 255, kapı 80 |

Eşyaların boyu ve yeri de odanın beş fotoğrafından birlikte hesaplandı (birkaç cm oynayabilir).
Kolonun pencere duvarına uzaklığı metreyle 130, fotoğraflarda 120-129 çıkıyor; model 130'u
kullanıyor. Oraya kolon hizasında bir şey düşünürsen bir kez daha ölç.

Metreyle ölçtükçe Ölçüler sekmesine yaz: duvarlar yeniden kurulur, eşyalar dayandıkları
duvarda kalır. Kalıcı olsun istersen `src/room/data/defaults.js` içindeki `DEFAULT_PLAN`
değerini de değiştir.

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

- **Kaydet**: bu tarayıcıya isimli kayıt (küçük resimli). En üstteki kart ekrandaki düzenin
  hangi kayda ait olduğunu ve kaydedilmemiş değişiklik olup olmadığını söyler.
- **Otomatik yedek**: kaydetmeden başka düzene geçersen eskisi saklanır (son 3).
- **Bağlantı**: düzen adresin içine sıkıştırılır (yaklaşık 2 KB), sunucuya bir şey gitmez.
  Açan kişi aynı odayı görür. Yüklenen model ya da fotoğraf varsa bağlantıya sığmaz, zip kullan.
- **Geçişler**: kapıdan yatağa, dolaba, pencereye giderken en dar yer kaç cm. Satıra
  dokununca yol ve dar nokta odada çizilir. 68 cm üstü rahat, 50 cm altı sıkışık.
- **Bu düzeni indir (.zip)**: tek dosya. İçinde `config.json` + kullanılan modeller ve
  fotoğraflar var; başka bilgisayarda **Dosyadan aç** deyince aynen açılır.
- **Bütün kayıtlarımı yedekle**: kayıtların hepsi tek zip. Geri almak için yine **Dosyadan aç**.
- **Plan - 1**: üzerinde çalışılan plan. `#room&plan=plan-1` adresi hep son halini açar;
  güncellemek için `node tools/plan-from-link.mjs plan-1 "<bağlantı>"` (`src/room/configs/README.md`).
- **Hazır düzenler**: indirdiğin zip'i `src/room/configs/` klasörüne koy, kod
  değiştirmeye gerek yok, sayfada listelenir. Adı `varsayilan.zip` olursa kaydı
  olmayan biri siteyi ilk açtığında o yüklenir. Yanına aynı adla `.jpg` (küçük resim) ve
  `.txt` (kısa açıklama) koyabilirsin.

GitHub tek dosyada 100 MB'ı reddeder, 50 MB'ta uyarır. Sayfa dışa aktarırken
bunu söyler. Ağır modelleri Blender'da küçültmek ya da Draco ile sıkıştırmak iyi olur.

Yeni bir eşya tipi için `src/room/lib/assets.js` içindeki `ASSETS` listesine giriş
eklenir; fotoğrafı `images/room/` klasörüne atınca Stüdyo'da kendiliğinden görünür.

### Dosyalar

```
src/room/
  RoomPage.jsx        sayfa
  room.css            stiller
  data/defaults.js    ölçüler + ilk yerleşim
  data/sizes.js       eşya tiplerinin cm alanları ve hazır boyları
  configs/            repodaki hazır düzenler (.zip, .json)
  lib/plan.js         ölçülerden duvar, kolon, kapı koordinatları ve ölçü etiketleri
  lib/fit.js          yapışma, çakışma, boş yer bulma
  lib/doors.js        kapı nereye kadar açılır, kaç cm geçiş kalır
  lib/obb.js          döndürülmüş dikdörtgenlerin çakışması ve uzaklığı
  lib/overlay.js      sahnedeki ölçü çizgileri
  lib/passage.js      geçişler: en dar yer ve oraya giden yol
  lib/shell.js        duvar, kapı, pencere, zemin
  lib/assets*.js      eşya kütüphanesi (ortak parçalar assetKit.js);
                      assetsProducts.js: almayı düşündüğümüz gerçek ürünler,
                      assetsFitted.js: ölçüye dolap takımı
  lib/materials.js    malzemeler
  lib/textures.js     kodla çizilen dokular
  lib/lighting.js     güneş, gece, lambalar
  lib/engine.js       three.js sahnesi, kamera, seçme, yürüme
  lib/modelLoader.js  3B model içe aktarma
  lib/assetStore.js   model/foto deposu (IndexedDB)
  lib/configs.js      düzen kaydetme, zip, bağlantı, yedek, dosya doğrulama
  lib/store.js        o anki yerleşimin otomatik kaydı
  ui/                 sağ paneldeki sekmeler, düzenleme çubuğu, geçiş karnesi
public/room-decoders/ Draco ve KTX2 çözücüleri
```

### Boyut / GitHub Pages

3B bölüm ayrı parça olarak yüklenir, ana sayfa açılırken inmez:

| Parça | Boyut (gzip) |
|-------|--------------|
| ana sayfa | 96 KB |
| three.js | 159 KB (3B bölüm açılınca) |
| Odamız | 212 KB (bu sayfa açılınca) |

Model yükleyicileri ve çözücüler sadece gerektiğinde iner. Sitenin kendisi için
sınır derdi yok; GitHub Pages sınırı yayımlanan site için 1 GB, trafik için ayda
100 GB. Boyutu asıl büyütecek şey `src/room/configs/` içine koyacağın modellerdir.

### Bizim Yatak Odamız (hazır tasarım)

**Düzenler > Hazır düzenler** içinde King ve Queen olarak durur; **Odanın şu anki
hali** ile geri dönülür. Renkler düzenin parçasıdır (`plan.finish`), Görsel
sekmesinden değişir.

**Boya:** Görsel sekmesinde oda duvarları, vurgu duvarı, tavan, kartonpiyer (ortadaki
göbek dahil) ve kapı ayrı ayrı boyanır. Her rengin yanında HEX kodu yazar: 📋 kopyalar,
kutuya yapıştırınca uygulanır (`161,192,140` gibi RGB de olur). Tavan üstten bakarken
gizlidir, **Tavana bak** içeriye çevirir. Yeni bir boya alanı eklenirse
`configs.js` içindeki `LATE_PAINTS` listesine de yaz, yoksa eski kayıtlar değişmiş görünür.

Yerleşim mantığı: yatak başı kanepe duvarında, 102 cm'lik kolona ortalı. Başlık paneli
kolonu sardığı için 8 cm'lik çıkıntı kayboluyor. TV tam karşıda, duvara düz asılı.
Makyaj masası pencerenin yanında, gün ışığı yandan gelsin diye. Dolap kapı duvarında,
sürgülü, ortası ayna; duvardaki 7 cm'lik çıkıntının önünde duruyor ve elektrik anahtarını
kapatmıyor.

Gerçek ölçülerle modelde kalan boşluklar (cm):

| | King (180×200) | Queen (160×200) |
|-|----------------|-----------------|
| Yatağın ayak ucu ile TV | 72 | 72 |
| Yatağın pencere tarafı | 81 | 91 |
| Pencere tarafına geçerken en dar yer (makyaj masasının köşesi) | 46 | 55 |
| Yatak ile çalışma masası | 59 | 59 |
| Çalışma masası | 105 geniş | 115 geniş |

Oda sanılandan dar çıktığı için eski tasarıma göre değişenler: TV altındaki 36 cm'lik konsol
kalktı, dolap 192 yerine 174 cm geniş ve 236 cm yüksek, makyaj masası 95 yerine 60 cm geniş ve 36 cm derin (King'de pencere tarafına
geçiş 36 cm kalıyordu, bu yüzden küçüldü).

### Pencere Altı (hazır tasarım)

Diğerlerinden farkı yönü: yatak (Queen) odanın kısa kenarında, pencereye ortalı. İki yanından
da inilir (kolon tarafı 56, karşı taraf 54 cm) ve odanın ortası boş kalır; ayak ucu, dolap,
makyaj masası ve iki kişilik masa kapıdan kesintisiz 80 cm. 160 cm'lik dolap ve makyaj masası
kanepe duvarında, masa karşısında, TV kapı duvarında yatağa bakıyor.

Bedeli: pencereye yatağın üstünden uzanılır, yani açmak zahmetli. Dolap King/Queen düzeninden
14 cm dar. Başlık paneli camın alt 22 cm'ini kapatır. TV, duvardaki 7 cm'lik çıkıntı yüzünden
kollu askı ister.

### Dolaplı Yatak (hazır tasarım)

Yatak (Queen) kapıya doğru kaydı, etrafı ölçüye dolap: iki yanda 64'er cm boy dolabı,
komodinlerin ve yatağın üstünde kemerli kapaklı üst dolaplar, altlarında LED. Takım kapı
duvarından kolonun öbür kenarına kadar 388 cm; kolon tarafındaki parçalar 8 cm daha sığ, yani
ön yüz tek hizada kalıyor ve kolon görünmüyor. Pencere tarafındaki 130 cm boş: klima yerinde,
altında çalışma masası.

Modelde en dar yer yatağın ayak ucuyla TV arası, 77 cm. Yatak üstü dolabın altı yerden 150 cm:
yatakta oturunca baş değmesin diye. Komodinler 40 cm geniş, pencere tarafındaki 37 cm derin.
Parçalar tek tek eşya (`lib/assetsFitted.js`), ölçüleri Eşyalar sekmesinden ayrı ayrı değişir.

### Klimanın yeri

Tesisatı kanepe duvarında, kolon ile pencere duvarı arasındaki 130 cm'lik parçada. Odanın şu
anki hali dışındaki bütün düzenlerde klima orada (`x -5.275, y 2.15`). Önüne sarkıt lamba ya da
raf koyma: bu yüzden King, Queen ve Pencere Altı'nda başucu sarkıtları abajura döndü, Yaşam'da
yüksek raf 120 cm'ye kısaldı. Plan - 1'de çiçek tablosu kolona taşındı.

### Banyo köşesi: makine, termosifon, ısıtıcı

Odanın şu anki hali dışındaki bütün düzenlerde aynı. Kolon ile lavabo arası 72 cm; ortasında
60 × 55 × 84,5 cm çamaşır makinesi (arkasında 5 cm hortum payı), üstünde kapaklı, altı açık
dolap (71 × 50 × 83 cm, altı yerden 122), içinde 65 litrelik termosifon. Xiaomi ısıtıcı
desenli duvarın önünde, kolonun yanında; banyo kapısı bu yüzden 74 derecede duruyor.

- Termosifonun altı yerden 135 cm: makinenin üstüyle arası 50,5 cm (kılavuz en az 50 ister),
  tavana 4 cm kalır. Tavan ölçüsü (207) fotoğraftan, montajdan önce ölçülmeli.
- Eski banyo dolabı ve üstündeki tablo kalktı, havlu kapının yanındaki dar duvara geçti.
- `heaterCabinet` eşyasında kapaklar Ölçü bölümünden açılıp kapanır (`open`). Açık kapak
  yer kaplıyor sayılmaz (`noBox`).

### Yaşam Odamız (hazır tasarım)

Her şeyin tek odada yaşandığı sıkı yerleşim. Yatak nişini bölücü küp raf ayırıyor, nişin
dışında koltuk köşesi ve açık askı var. Depolama duvarın üst yarısına taşındı: yaklaşık
11 m duvar rafı (6 m kadarı 2 m'nin üstünde, nadir kullanılan eşya için), 12 gözlü iki
yönlü küp raf, baza çekmeceleri, 2 tekerlekli çekmece, delikli pano, plan panosu ve
çamaşır sepeti.

Bilerek kabul edilen sıkışıklık: King sığmıyor, Queen kullanıldı. Yatağın pencere tarafında
37, bölücü tarafında 34 cm kalıyor; pencere tarafına yan yan geçilir, yandaki baza
çekmeceleri tam açılmaz. Ayak ucunda en dar yer çamaşır sepetinin yanı, 42 cm. Sandalyeler
çekilince geçiş kapanır.

Yeni eşyalar `src/room/lib/assetsStorage.js` içinde. Bir düzen değişince gezilebilirliği
yalnız görüntüden değil, `_canStand` ile de kontrol et; konsolda `__room.audit()` (yalnız
geliştirme sunucusunda) çakışmaları listeler.

Satın almadan önce geçişleri metreyle bir kez daha ölç: süpürgelik, kalorifer ve priz gibi
küçük şeyler modelde yok ya da yaklaşık.

### Hız

Işık sayısı asla değişmez (söndürmek parlaklığı 0 yapmaktır), yoksa Windows + Intel
grafikte tüm gölgelendiriciler yeniden derlenir ve sayfa saniyelerce donar. Eşya
parçaları `lib/merge.js` ile birleştirilir, gölgeler sadece bir şey değişince
yenilenir, kamera durunca kare hızı düşer, cihaz yetişemezse çözünürlük iner.
