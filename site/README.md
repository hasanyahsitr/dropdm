# DropDM tanıtım sitesi

Bu dizin Türkçe ve İngilizce tanıtım sayfalarını, panel önizlemelerini, üç seçenekli kurulum merkezini ve MCP rehberini içerir. Worker, D1, Meta hesabı veya gizli değişken gerektirmez.

## Yerel önizleme

Depo kökünde Node.js 22 ile `node site/preview.mjs` çalıştır. Ek paket kurulumu gerekmez. [Türkçe](http://127.0.0.1:4173/), [İngilizce](http://127.0.0.1:4173/en/) ve [gizlilik](http://127.0.0.1:4173/privacy/) sayfalarını açabilirsin.

Kaynakları değiştirdikten sonra `node site/check.mjs` ile çıktıyı yeniden üret ve doğrula. Metinler `views.mjs`, stiller `public/theme.css`, etkileşimler `public/ui.js` içinde.

Derleme, sürüm bilgisini depo kökündeki `package.json` dosyasından, açık temadaki gelen kutusu görüntülerini `docs/inbox-tr.png` ve `docs/inbox-en.png` dosyalarından alır. Rehber görüntülerini yalnızca örnek verilerle çek. PNG dosyaları değiştiğinde bağlantılar içerik özetine göre yenilenir. Paylaşım kartları `public/assets/share-tr.jpg` ve `public/assets/share-en.jpg` dosyalarındadır.

## Cloudflare Pages

Canlı proje `dropdm-site` doğrudan yükleme kullanır. GitHub’a yapılan değişiklikler otomatik yayımlanmaz. Güncellerken `node site/check.mjs` sonrası yalnızca `site/dist` içeriğini aynı Pages projesine gönder. Depo kökündeki Wrangler dosyası Instagram Worker’ına aittir. Siteye Worker sırlarını aktarma.

### Git bağlantısıyla yeni bir Pages projesi için

1. Bu dizini GitHub'a ekle. Cloudflare'da ayrı bir Pages projesi oluştur ve depoyu bağla.
2. Kök dizin olarak `site`, derleme komutu olarak `node check.mjs`, çıktı dizini olarak `dist` seç. Framework seçimini boş bırak. D1 veya Worker parolası ekleme.
3. Önce Pages önizleme adresinde iki dili, rehber görsellerini, GitHub Sponsors ve kurulum bağlantılarını dene. Projenin ana sayfasında hazır olma durumuna göre Meta izinlerini ve kotaları yeniden kontrol et.
4. Pages projesinin [Custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) bölümünden `dropdm.aeonavis.io` adresini ekle. HTTPS etkinleşince ana sayfayı ve `/privacy/` yolunu kontrol et. Mevcut panel ve Meta webhook adresini koru.

Gizlilik metni tanıtım sitesini ve metne bağlantı veren proje sahibinin otomasyonunu kapsar. Yayına almadan önce iletişim hesabını, işlenen verileri ve saklama sürelerini doğrula. Her işletmeci kendi verileri, saklama süreleri ve silme talepleri için ayrı bir bildirim hazırlamalıdır. Görseller DropDM’in örnek verilerle çalışan yerel kurulumundan alınmıştır.

## Görsel kaynakları

- [Fang Guo, Positano](https://unsplash.com/photos/c38UuCHNv4A) fotoğrafı [Unsplash lisansı](https://unsplash.com/license) kapsamındadır.
- DM Sans ve Instrument Serif yerel olarak sunulur. SIL Open Font License metinleri `public/assets` içindedir.
- Site kodu deponun MIT lisansını kullanır.
