# Hazır düzenler

Sayfadaki **Düzenler > Bu düzeni indir (.zip)** ile indirdiğin dosyayı buraya koy.
Kod değiştirmeye gerek yok: dosya adı, sayfadaki **Hazır düzenler** listesinde
görünür (`masa-pencerede.zip` -> "masa pencerede").

- `varsayilan.zip`: kaydı olmayan biri sayfayı ilk açtığında bu düzen yüklenir.
- Aynı adla bir `.jpg` koyarsan listede küçük resim, `.txt` koyarsan kısa açıklama olur
  (`masa-pencerede.jpg`, `masa-pencerede.txt`). İkisi de isteğe bağlı.
- GitHub 100 MB üstü dosyayı reddeder, 50 MB üstünde uyarı verir.

`bizim-yatak-odamiz-king.json` ve `-queen.json` hazır tasarımlardır. İçinde model ya
da fotoğraf olmadığı için zip yerine düz JSON olarak duruyorlar; görünen adları
dosyanın içindeki `name` alanından gelir.

`yasam-odamiz.json` aynı odanın sıkı yerleşimli hali: yatak, iki kişilik masa, TV, makyaj
masası, koltuk köşesi ve açık kıyafet askısı bir arada.

`pencere-alti.json` yatağı pencerenin altına çeviren hal: iki yanı açık, odanın ortası boş.

`dolapli-yatak.json` yatağı kapıya doğru kaydırıp etrafını dolapla çevirir; klima ve çalışma
masası pencere tarafında kalır.

Dosyaları elle değiştirirken öğe kimliklerini benzersiz tut. Hepsi metreyle ölçülen odaya (300 × 525 × 250 cm) göre yerleştirildi. Ölçü alınmadan önce
kaydedilmiş eski düzenler açılırken duvarlar gerçek ölçülere çekilir, eşyalar en yakın
duvarlarına taşınır.

## Plan - 1

`plan-1.json` üzerinde çalışılan plan: listede en üstte durur. Kısa adresi hep aynıdır,
dosya güncellenince aynı bağlantı yeni halini açar:

    https://madauroram-pixel.github.io/#room&plan=plan-1

Güncellemek için sayfada **Düzenler > Bağlantı** ile kopyalanan adres dosyaya yazılır:

    node tools/plan-from-link.mjs plan-1 "https://.../#room&d=..."

Araç adı korur, eklenen, çıkan ve değişen eşyaları yazar. Bağlantı bozuksa dosyaya dokunmaz.
Banyo görünümü değiştiyse `plan-1.jpg` (416 x 286) ile `plan-1.txt` de yenilenmeli.
Başka bir plan için `plan-2` gibi yeni bir ad ver; `#room&plan=<dosya adı>` her düzende çalışır.
Planı açık olan biri sayfayı yenilediğinde yeni hali kendiliğinden gelir; kendi değişikliği
varsa önce sorulur.
