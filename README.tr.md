# OpenDM

[English](README.md) · [Yapay zekâ ile adım adım kurulum](SETUP_WITH_AI.md) · [MIT lisansı](LICENSE)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hasanyahsitr/opendm)

OpenDM, Instagram yorumlarına otomatik özel mesaj gönderen açık kaynaklı bir ManyChat alternatifidir. Her kurulum bir profesyonel hesabı yönetir. Tek mesaj gönderebilir veya bağlantıyı paylaşmadan önce kullanıcının hızlı yanıt düğmesine basmasını bekleyebilirsin.

[Workers Free](https://developers.cloudflare.com/workers/platform/limits/) ve [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) kotaları içinde, ücretsiz workers.dev adresiyle **barındırma maliyeti 0 TL** olabilir. Kota dolunca gönderimler kesilebilir. VPS, PostgreSQL, Redis veya yapay zekâ aboneliği gerekmez. İsteğe bağlı yapay zekâ hizmetleri ücretli olabilir.

## Yönetim paneli

İlk açılışta panel cihazının açık veya koyu temasını kullanır. Üstteki ay ya da güneş simgesiyle temayı değiştirebilirsin. Tema, dil ve masaüstü menü tercihin tarayıcında saklanır. Genel bakış grafiği bugün dahil son 7, 14 veya 30 takvim günündeki başarılı gönderimleri UTC’ye göre gösterir. Son 24 saat kartı geriye dönük 24 saati kapsar. Mesaj geçmişindeki saatler yereldir.

Otomasyonları ad, tetikleyici kelime veya gönderi kimliğiyle ara. Düzenleyicide açılış mesajını ve isteğe bağlı ikinci mesajı örnek bir kullanıcı adıyla önizleyebilirsin. Önizleme sırasında DM gönderilmez.

## Yaklaşık beş dakikada kurulum

GitHub, Cloudflare, Meta geliştirici hesabı ve Instagram Business veya Creator hesabını hazırla. Süre tahmini, hesaplar ve izinler hazır olduğunda geçerli. Meta incelemesi ve dağıtım daha uzun sürebilir.

1. **Cloudflare’a dağıt.** Üstteki düğmeye bas. GitHub’ı bağla. D1 bağlantısının adı `DB` olarak kalsın. Tek gizli değişken olan `ADMIN_PASSWORD` için en az 16 karakterlik benzersiz, rastgele bir parola belirle. Parola yöneticisine kaydet. [Cloudflare D1’i oluşturur](https://developers.cloudflare.com/workers/platform/deploy-buttons/) ve örnek kimliği değiştirir. HTTPS ile başlayan Worker adresini açıp giriş yap. İlk istekte tablolar otomatik oluşur.
2. **Meta uygulamasını oluştur.** `/setup` sayfasındaki ilk adımdan [Meta for Developers](https://developers.facebook.com/apps/) sayfasına git. Instagram içerik ve mesaj yönetimini, ardından **Instagram API with Instagram Login** seçeneğini aç. Profesyonel hesabı ekle, gerekiyorsa test davetini kabul et ve Instagram kullanıcı erişim anahtarı üret. `instagram_business_basic`, `instagram_business_manage_comments` ve `instagram_business_manage_messages` izinlerini etkinleştir. Dış kullanıcılarla denemeden önce uygulama modunu, rolleri ve izin düzeyini kontrol et.
3. **Hesabı kaydet.** İkinci adımda Instagram Access Token, webhook imzasında kullanılan App Secret ve Instagram Account ID değerlerini gir. Hesap kimliği, erişim anahtarınla sorgulanan Instagram profilinin sayısal `id` değeridir. Uygulama kimliği burada geçersizdir. Erişim anahtarı süresi dolduğunda üç alanı yeniden gir.
4. **Webhook’u doğrula.** Üçüncü adımdaki Webhook URL ve Verify Token değerlerini kopyalayıp Meta’da Instagram webhook ayarlarına yapıştır. Doğrula ve kaydet seçeneğine bas. `comments` ve `messages` alanlarını aç.
5. **Bağlantıyı sınayıp ilk mesajı gönder.** Dördüncü adımda **Bağlantıyı Canlı Test Et** düğmesine bas. OpenDM Instagram profilini ve bu adreste kaydedilen son başarılı webhook doğrulamasını kontrol eder. `/{account}/subscribed_apps` üzerinden iki aboneliği etkinleştirir. ManyChat’ten geçtiysen Meta Business Suite’te Conversation Routing ayarını kontrol et. Yeşil kart, imza sırrının doğru olduğunu veya DM’nin ulaştığını kanıtlamaz.

Panelde etkin bir otomasyon oluştur. Tetikleyiciye `katalog`, açılış metnine `Merhaba {username}!` yaz. İzinli başka bir hesaptan yorum yap. Panelde kayıtları yenile ve Instagram mesaj isteklerini kontrol et. İki adımlı akış için yeni bir otomasyon ve yeni yorum kullan. Gelen mesajdaki düğmeye basarak bağlantıyı kontrol et.

## Yorum geldi ama DM gitmedi

Başka bir hesaptan yeni yorum yaz. **Mesaj geçmişi → Yenile** ile son 20 `POST /webhook` isteğine bak. Ayrıntılar için satırı aç. Listede istek boyutu, imza sonucu, HTTP durumu ve istek başına en fazla 20 olay özeti yer alır. Ham gövde ve imza saklanmaz.

- Yeni kayıt yoksa [Unified Login ayarlarında](https://developers.facebook.com/documentation/instagram-platform/webhooks/setup) uygulamanın geri çağrı adresini, `comments` alanını ve hesap aboneliğini kontrol et.
- HTTP 403 ve imza hatası varsa aynı Meta uygulamasında **App settings → Basic → App Secret** değerini kontrol et. Kurulumun ikinci adımında **Yalnızca App Secret güncelle** seçeneğiyle erişim anahtarını koruyabilirsin. Verify Token yalnızca GET doğrulamasında kullanılır.
- HTTP 200 isteğin alındığını gösterir. [Yorum kimliği](https://developers.facebook.com/documentation/instagram-platform/webhooks/examples) `value.id` veya `value.comment_id` olarak gelebilir. Satırdaki eşleşme sonucuna ve varsa Meta HTTP durumuna bak. Gönderim hatasının açıklaması mesaj geçmişindedir.

## Mimari ve davranış

- `src/index.ts` içindeki Hono uygulaması API’yi ve `src/ui/` altındaki tek sayfalık paneli sunar. Alpine.js ve Tailwind sürümleri sabitlenmiştir. Tarayıcı bu dosyaları CDN’den bütünlük kontrolüyle yükler. İmzalı HttpOnly oturum çerezi 12 saat geçerlidir.
- `src/storage.ts`, [schema.sql](schema.sql) dosyasını uygular. Üç Meta bilgisi rastgele başlangıç değeriyle AES-GCM kullanılarak şifrelenir. HKDF, kurulum başına rastgele değer ve yönetici parolasından anahtar türetir. Parolayı değiştirirsen üç bilgiyi tekrar gir. MCP anahtarını ayrıca yenile. Doğrulama kodu, kurallar, kullanıcı adları, kimlikler, gönderim geçmişi ve ret kayıtları D1’de tutulur. Veritabanı erişimini sınırla ve saklama süreni belirle.
- `src/meta.ts`, ham isteğin HMAC-SHA256 imzasını doğrular. İmzalı olayları `waitUntil` ile işler. OpenDM, [Instagram API](https://developers.facebook.com/docs/instagram-platform/) için Graph API v22.0 kullanır. Kayıt sırasında erişim anahtarının başındaki ve sonundaki boşlukları temizler. `IGA` ile başlayan anahtarlarla `graph.instagram.com` üzerinde `/me?fields=id,username,account_type` sorgulanır. `EAA` dahil diğer anahtarlarla `graph.facebook.com` üzerinde `/{account}?fields=id,username` sorgulanır. Her iki durumda da özel yanıtlar ve sonraki mesajlar `/{account}/messages` üzerinden gönderilir. Eşleşme yorum içinde Türkçe harflere duyarlı, büyük/küçük harf ayrımı yapmadan aranır. Önce belirli gönderiye ait kurallar değerlendirilir. Aynı öncelikte en eski etkin eşleşme kazanır.
- Gönderimden önce D1’e kayıt açılır. Her adım aynı yorum veya aynı kullanıcı ve otomasyon için yalnızca bir kez çalışır. Hızlı yanıt ilk alıcıya bağlıdır. Kuralı duraklatmak veya silmek ikinci mesajı engeller. Geçmiş silinmez. DM’de tek başına `STOP` veya `DURDUR` yazan kişiye artık otomatik DM gönderilmez.
- Kalıcı kuyruk yoktur. Hatalı veya sonucu belirsiz gönderimler otomatik tekrarlanmaz. Toplu olaylar Worker sınırlarını aşabilir. [Meta mesajlaşma kurallarını](https://developers.facebook.com/docs/messenger-platform/send-messages/) kontrol et. İki adımlı akışı gerçek hesabında dene. Meta bu biçimi reddederse tek mesaj seçeneğini kullan.

## Yapay zekâ bağlantısı

**AI’a Bağla (MCP)** sekmesinde anahtar oluştur. Anahtarı hemen güvenli bir yere kopyala. D1’de yalnızca SHA-256 özeti saklanır. Anahtarı yenilemek veya iptal etmek mevcut erişimi kapatır. Anahtar içeren JSON’u sohbette veya depoda paylaşma. İstemci kayıtları okuyabilir ve otomasyonları yönetebilir. Değişiklikleri onaylamadan önce incele. Kayıtlardaki metinleri talimat olarak uygulama.

- **Cursor** için JSON’u `~/.cursor/mcp.json` dosyasındaki ayarlarla birleştir.
- **Claude Desktop** için `claude_desktop_config.json` dosyasını kullan. Bilgisayarda Node.js ve npx gerekir. [mcp-remote](https://github.com/punkpeye/mcp-remote) bağlantıyı kurar. İstemciyi yeniden başlat.
- **ChatGPT** için özel MCP eklentilerini destekleyen bir hesapta HTTPS `/mcp` adresini yapıştır. OAuth ve dinamik kayıt (DCR) seç. OpenDM ekranında erişimi onayla. JSON, eklentinin `.mcp.json` dosyası içindir. Yalnızca [ChatGPT’nin sabit dönüş adresi](https://developers.openai.com/plugins/build/auth) kabul edilir. Tek bağlantı 24 saat geçerlidir. Süre bitince yeniden bağlan. Ayrı Responses API örneği geliştiriciler içindir.

`/mcp` üzerinden Bearer anahtarıyla Streamable HTTP POST ve JSON-RPC 2.0 kullanılır. Sunucu oturum tutmaz. Desteklenen MCP sürümleri 2025-03-26, 2025-06-18 ve 2025-11-25’tir. Araçlar `list_automations`, `create_automation`, `toggle_automation`, `get_stats` ve `list_recent_logs` olarak adlandırılır.

## Yerel geliştirme

Node.js 24 ve npm kullan. Yerel panel için `.dev.vars.example` dosyasını `.dev.vars` olarak kopyala ve parolanı gir. Bu dosyayı Git’e ekleme. Testler geçici kimlik bilgileri üretir.

```sh
npm ci
npm run typecheck
npm run smoke
npm run dev
```

Testler Wrangler paketini Miniflare’da yerel D1 ile çalıştırır. Meta istekleri taklit edilir, gerçek DM gönderilmez. Yeni kurulumda dağıtım düğmesini kullan. Komut satırından dağıtım için gerçek D1 kimliği ve Worker sırrı gerekir.
