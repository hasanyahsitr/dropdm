# DropDM

[English](README.md) · [Yapay zekâ ile adım adım kurulum](SETUP_WITH_AI.md) · [MIT lisansı](LICENSE)

## Üç seçenekli kurulum merkezi

### 1. Kendin kur

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hasanyahsitr/dropdm)

[Görsel kurulum rehberini aç](https://dropdm.aeonavis.io/#setup). Hesaplar ve izinler hazırsa yaklaşık beş dakika sürer. Meta inceleme süresi değişebilir.

### 2. AI Ajanla Kurulum (Claude Computer Use / ChatGPT Agent)

[Türkçe talimatı kopyala](https://dropdm.aeonavis.io/#agent) veya [SETUP_WITH_AI.md](SETUP_WITH_AI.md) dosyasını aç. Giriş, parola, 2FA ve gizli anahtar işlemlerini kendin tamamla. Sohbete gizli bilgi yazma. Meta bekleme süresi verirse belirtilen süre sonunda devam et.

### 3. Anahtar teslim kurulum

İçerik üreticileri ve ajanslar [kurulum desteği isteyebilir](mailto:hasan@hasanyahsi.com?subject=DropDM%20Kurulum%20Destegi). Hesap ve izinler hazırsa tahmini süre 30 dakikadır. Barındırma, isteğe bağlı destek ve harici hizmetler ayrı değerlendirilir.


DropDM, Instagram yorumlarına otomatik özel mesaj gönderen açık kaynaklı bir ManyChat alternatifidir. Her kurulum bir profesyonel hesabı yönetir. Tek mesaj gönderebilir veya bağlantıyı paylaşmadan önce kullanıcının hızlı yanıt düğmesine basmasını bekleyebilirsin.

[Workers Free](https://developers.cloudflare.com/workers/platform/limits/) ve [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) kotaları içinde, ücretsiz workers.dev adresiyle **barındırma maliyeti 0 TL** olabilir. Kota dolunca gönderimler kesilebilir. VPS, PostgreSQL, Redis veya yapay zekâ aboneliği gerekmez. İsteğe bağlı yapay zekâ hizmetleri ücretli olabilir.

## Yönetim paneli

Panel ilk açılışta beyaz temayı kullanır. Üstteki ay ya da güneş simgesiyle temayı değiştirebilirsin. Tema, dil ve masaüstü menü tercihin tarayıcında saklanır. Genel bakış grafiği bugün dahil son 7, 14 veya 30 takvim günündeki başarılı gönderimleri UTC’ye göre gösterir. Son 24 saat kartı geriye dönük 24 saati kapsar. Mesaj geçmişindeki saatler yereldir.

Otomasyonları ad, tetikleyici kelime veya gönderi kimliğiyle ara. Düzenleyicide açılış mesajını ve isteğe bağlı ikinci mesajı örnek bir kullanıcı adıyla önizleyebilirsin. Önizleme sırasında DM gönderilmez.

[Grok Build ve diğer MCP istemcileri](docs/MCP.md)

## v0.4.0 · Sistem ve bakım

- [Mevcut kurulumu güncelle](docs/UPGRADE.md) · [Kapasiteyi tahmin et](https://dropdm.aeonavis.io/#capacity)
- Otomasyon başına `repeat_hours` ile yeni olayın tekrar çalışması için 1, 6, 12, 24, 72, 168 veya 720 saat seç. Varsayılan 0, kişi başına bir kez. Aynı yorum kimliği her zaman engellenir. Hatalı ilk gönderim yeni bir olayı engellemez.
- **Sistem ve bakım** altında tahmini kota, bekleyen işler, profil ve son imzalı olayı kontrol et. Saatlik profil kontrolü izinlerin tamamını veya teslimatı doğrulamaz. Telegram bağlantı ve %80 kullanım uyarıları başlangıçta kapalıdır. Yerel sayaç diğer Cloudflare projelerini içermez.
- Kural yedeğini ayrı parolayla indir. Geri yükleme duraklatılmış kopyalar ekler. Tam D1 kurtarması için Time Travel kullan. Silme süresi başlangıçta kapalıdır. Kişi silinirse geçmiş, tekrar koruması ve izleme bağlantıları da silinir. STOP kayıtları korunur.

## Hızlı başlangıç

1. Kurulumdan sonra **Otomasyonlar → TESTDM** seç. Hedef gönderiyi kontrol edip kaydet. İzinli başka bir hesaptan yeni bir TESTDM yorumu gönder. İlk örnek için MCP, webhook entegrasyonu veya ücretli yapay zekâ hesabı gerekmez.
2. Satış için **Fiyat sorusu**, hizmet için **Randevu** şablonunu düzenle. Yorumdan özel mesaja yönlendir, onayla e-posta topla, gelen kutusundan devral veya tıklamaları ölç.
3. İstersen **Ayarlar · Entegrasyonlar** bölümünü aç. Tüm dış servisler başlangıçta kapalıdır. Her kartı ayrı kaydet. Test düğmeleri son kaydedilen ayarları kullanır. Gizli alanlar geri gönderilmez. Boş bırakmak eski değeri korur.

- **Webhook** için n8n, Make veya Zapier üretim HTTPS adresini ve olayları seç. Olaylar `automation.triggered`, `button.clicked`, `email.collected` ve `tag.added` olarak adlandırılır. Sonuncusu belirlediğin sıcak etiket ilk eklendiğinde çalışır. JSON içinde `id`, `timestamp`, `event`, `user_id`, `username`, `automation_id`, `automation_name`, `message` ve olaya göre `email` veya `tag` bulunur. Test olayı `test` adını kullanır. İmza için ham gövdenin HMAC-SHA256 sonucunu küçük harfli hex biçiminde hesapla ve `sha256=` önekiyle birlikte `X-DropDM-Signature` başlığına karşı doğrula. Alıcıda aynı olay kimliğini iki kez işleme. Webhook, kısa 429 veya 5xx hatalarında aynı olay kimliğiyle bir kez daha denenir.
- **Telegram** için BotFather ile bot oluştur, botla sohbet başlat ve kendi Chat ID değerini gir. Tüm izinli e-postaları ve/veya seçtiğin kelimeleri, yeni etiketleri bildir. İlgili kişilere veri aktarımını açıkla.
- **BYOK** için Gemini, OpenAI, Anthropic Claude veya xAI Grok seç. API anahtarını girince veya kayıtlı anahtarla bu ekranı açınca sağlayıcının model listesi alınır. Metin yanıtı için bir model seç. Liste iznin yoksa **Elle gir** ile model kimliğini yaz. Listeleme yanıt üretmez ve kullanım kotasını doğrulamaz. Yalnızca paylaşılabilir bilgileri gir. Uygun kural bulunmayan doğrudan mesajlarda 24 saat içinde kişi başına dakikada bir istek yapılır. Hata halinde etkin varsayılan yanıt kuralına geçilir. Metin ve SSS sağlayıcıya gider, ücret doğabilir. STOP, insan tarafından duraklatma ve devam eden akışlar önceliklidir.
- **Yükseltme** için mevcut D1 bağlantısını, salt değerini ve `ADMIN_PASSWORD` parolanı koru. Veritabanını ilk istekte günceller. Yeni Worker adresine geçiyorsan Meta callback URL’ini ve MCP istemcilerini de güncelle, yalnızca bir zamanlayıcı çalıştır. Eski şifreleme bilgileri parola olmadan açılamaz. Yeni kurulum kendi D1 veritabanını oluşturur.

## Panel özellikleri

- **Otomasyonlar** altında gönderi veya Reels yorumu, canlı yayın yorumu, DM kelimesi, varsayılan DM yanıtı, hikâye yanıtı, hikâyede bahsetme, sohbet başlangıcı, DM bağlantısı veya reklam seç. Varsayılan olarak her kural kişi başına tek açılış mesajı gönderir. Anahtar kelimeye göre çalışan DM kuralı varsayılan yanıttan önce gelir.
- **Gönderi seç** son 10 içeriği gösterir. Görsel yoksa Media ID gir. Sıradaki seçeneği, kayıttan sonra yayımlanan ilk gönderiyi son 10 içerikten belirler. Kontrol yorum geldiğinde ve beş dakikada bir yapılır. Tüm yorumları eşleştirebilir, hariç tutulan kelimeleri virgülle ayırabilirsin.
- **Açılış mesajı** bölümündeki alternatif metin A/B testi başlatır. Her yeni alıcı için iki sürümden biri eşit olasılıkla seçilir. Herkese açık yanıt için 1–5 ayrı satır yaz. Meta açılış DM’sini kabul ederse tek satır rastgele seçilip bir kez gönderilir.
- **Yanıt ve koşullar** altında bir veya iki düğmeyle farklı mesajlara yönlendir. Takip daveti yazarsan ilk dokunuşta takip sorgulanır. Takip etmeyen kişiye tek davet ve tek ek deneme verilir. Meta bilgi vermezse varsayılan olarak devam edilir. Katı kontrol için fail_open seçimini kapat. E-posta toplama amacını belirtirsen adres veya GEÇ istenir. Gecikme ve tıklamama hatırlatması yalnızca etkileşimden sonra ve 24 saat içinde çalışır. Worker dakikada en fazla üç bekleyen işi işler. Temizlik çalıştığı dakika bekleyen işler sonraki dakikaya kalır. Yoğunlukta gecikme olabilir.
- **Ölçüm** son mesajdaki ilk HTTPS bağlantısını rastgele bir yönlendirme adresine dönüştürür. CTR, tıklanan tekil bağlantıların izlenen bağlantılara oranıdır. Bilinen önizleme botları ayıklanır. Tekil ziyaret gerçek kişi garantisi vermez. Otomasyon kartında açılış DM’leri, düğmeye dokunanlar, tıklamalar ve herkese açık yanıtlar ayrı gösterilir. Genel sayaç açılış ve ikinci mesajları sayar.
- **Gelen kutusu** güncelleme sonrası gelen metinleri ve DropDM’den gönderilen yanıtları, kişi başına son 50 kayıtla sınırlar. Mesajlar, iletişim bilgileri, etiketler ve özel alanlar D1’de tutulur. Kişiyi duraklatıp kaydettiğinde otomasyonlar durur. 24 saat içinde manuel yanıt verebilirsin. STOP ve DURDUR önceliklidir. [Google Sheets’e aktarım](docs/Sheets.md) isteğe bağlıdır.
- **Meta araçları** bölümünü kullanmadan önce Meta uygulamanda ilgili [webhook alanlarını](https://developers.facebook.com/documentation/instagram-platform/webhooks/fields) aç. Canlı yayın için `live_comments`, başlangıç soruları için `messaging_postbacks`, DM bağlantıları için `messaging_referral` gerekir. Ek alanlara abone ol ve gerekiyorsa 1–4 etkin soruyu yayımla. Yayın mevcut soruların yerini alır. Reklam kuralı gelen olayda `ad_id` bulunmasını gerektirir. Özellik desteği Meta izinlerine ve giriş yöntemine bağlıdır.

## Yaklaşık beş dakikada kurulum

GitHub, Cloudflare, Meta geliştirici hesabı ve Instagram Business veya Creator hesabını hazırla. Süre tahmini, hesaplar ve izinler hazır olduğunda geçerli. Meta incelemesi ve dağıtım daha uzun sürebilir.

1. **Cloudflare’a dağıt.** Üstteki düğmeye bas. GitHub’ı bağla. D1 bağlantısının adı `DB` olarak kalsın. Tek gizli değişken olan `ADMIN_PASSWORD` için en az 16 karakterlik benzersiz, rastgele bir parola belirle. Parola yöneticisine kaydet. [Cloudflare D1’i oluşturur](https://developers.cloudflare.com/workers/platform/deploy-buttons/) ve örnek kimliği değiştirir. HTTPS ile başlayan Worker adresini açıp giriş yap. İlk istekte tablolar otomatik oluşur.
2. **Meta uygulamasını oluştur.** `/setup` sayfasındaki ilk adımdan [Meta for Developers](https://developers.facebook.com/apps/) sayfasına git. Instagram içerik ve mesaj yönetimini, ardından **Instagram → API setup with Unified login** seçeneğini aç. Profesyonel hesabı ekle, gerekiyorsa test davetini kabul et ve sistem kullanıcısı erişim anahtarı (EAA…) üret. `instagram_basic`, `instagram_manage_comments` ve `instagram_manage_messages` izinlerini etkinleştir. Dış kullanıcılarla denemeden önce uygulama modunu, rolleri ve izin düzeyini kontrol et.
3. **Hesabı kaydet.** İkinci adımda Instagram Access Token, webhook imzasında kullanılan App Secret ve Instagram Account ID değerlerini gir. Hesap kimliği, erişim anahtarınla sorgulanan Instagram profilinin sayısal `id` değeridir. Uygulama kimliği burada geçersizdir. Erişim anahtarı süresi dolduğunda üç alanı yeniden gir.
4. **Webhook’u doğrula.** Üçüncü adımdaki Webhook URL ve Verify Token değerlerini kopyalayıp Meta’da Instagram webhook ayarlarına yapıştır. Doğrula ve kaydet seçeneğine bas. `comments` ve `messages` alanlarını aç.
5. **Bağlantıyı sınayıp ilk mesajı gönder.** Dördüncü adımda **Bağlantıyı Canlı Test Et** düğmesine bas. DropDM Instagram profilini ve bu adreste kaydedilen son başarılı webhook doğrulamasını kontrol eder. `/{account}/subscribed_apps` üzerinden iki aboneliği etkinleştirir. ManyChat’ten geçtiysen Meta Business Suite’te Conversation Routing ayarını kontrol et. Yeşil kart, imza sırrının doğru olduğunu veya DM’nin ulaştığını kanıtlamaz.

Panelde etkin bir otomasyon oluştur. Tetikleyiciye `katalog`, açılış metnine `Merhaba {username}!` yaz. İzinli başka bir hesaptan yorum yap. Panelde kayıtları yenile ve Instagram mesaj isteklerini kontrol et. İki adımlı akış için yeni bir otomasyon ve yeni yorum kullan. Gelen mesajdaki düğmeye basarak bağlantıyı kontrol et.

## Yorum geldi ama DM gitmedi

Başka bir hesaptan yeni yorum yaz. **Mesaj geçmişi → Yenile** ile son 20 `POST /webhook` isteğine bak. Ayrıntılar için satırı aç. Listede istek boyutu, imza sonucu, HTTP durumu ve istek başına en fazla 20 olay özeti yer alır. Ham gövde ve imza saklanmaz.

- Yeni kayıt yoksa [Unified Login ayarlarında](https://developers.facebook.com/documentation/instagram-platform/webhooks/setup) uygulamanın geri çağrı adresini, `comments` alanını ve hesap aboneliğini kontrol et.
- HTTP 403 ve imza hatası varsa aynı Meta uygulamasında **App settings → Basic → App Secret** değerini kontrol et. Kurulumun ikinci adımında **Yalnızca App Secret güncelle** seçeneğiyle erişim anahtarını koruyabilirsin. Verify Token yalnızca GET doğrulamasında kullanılır.
- HTTP 200 isteğin alındığını gösterir. [Yorum kimliği](https://developers.facebook.com/documentation/instagram-platform/webhooks/examples) `value.id` veya `value.comment_id` olarak gelebilir. Satırdaki eşleşme sonucuna ve varsa Meta HTTP durumuna bak. Gönderim hatasının açıklaması mesaj geçmişindedir.

## Mimari ve davranış

- `src/index.ts` içindeki Hono uygulaması API’yi ve `src/ui/` altındaki tek sayfalık paneli sunar. Alpine.js ve Tailwind sürümleri sabitlenmiştir. Tarayıcı bu dosyaları CDN’den bütünlük kontrolüyle yükler. İmzalı HttpOnly oturum çerezi 12 saat geçerlidir.
- `src/storage.ts`, [schema.sql](schema.sql) dosyasını uygular. Üç Meta bilgisi rastgele başlangıç değeriyle AES-GCM kullanılarak şifrelenir. HKDF, kurulum başına rastgele değer ve yönetici parolasından anahtar türetir. Parolayı değiştirirsen Sistem ve bakım altında eski parola ile ayarları kurtar. MCP anahtarını ayrıca yenile. Doğrulama kodu, kurallar, kullanıcı adları, kimlikler, gönderim geçmişi ve ret kayıtları D1’de tutulur. Veritabanı erişimini sınırla ve saklama süreni belirle.
- `src/meta.ts`, ham isteğin HMAC-SHA256 imzasını doğrular. İmzalı olayları `waitUntil` ile işler. DropDM, [Instagram API](https://developers.facebook.com/docs/instagram-platform/) için Graph API v22.0 kullanır. Kayıt sırasında erişim anahtarının başındaki ve sonundaki boşlukları temizler. `IGA` ile başlayan anahtarlarla `graph.instagram.com` üzerinde `/me?fields=id,username,account_type` sorgulanır. `EAA` dahil diğer anahtarlarla `graph.facebook.com` üzerinde `/{account}?fields=id,username` sorgulanır. Her iki durumda da özel yanıtlar ve sonraki mesajlar `/{account}/messages` üzerinden gönderilir. Eşleşme yorum içinde Türkçe harflere duyarlı, büyük/küçük harf ayrımı yapmadan aranır. Önce belirli gönderiye ait kurallar değerlendirilir. Aynı öncelikte en eski etkin eşleşme kazanır.
- Gönderimden önce D1’e kayıt açılır. Aynı olay iki kez işlenmez. Hızlı yanıt ilk alıcıya bağlıdır. Kuralı duraklatmak veya silmek ikinci mesajı engeller. Geçmiş silinmez. DM’de tek başına `STOP` veya `DURDUR` yazan kişiye artık otomatik DM gönderilmez.
- Kalıcı kuyruk yoktur. Açılış ve son DM için yalnızca Meta açıkça 429 hatası verdiğinde, bekleme en fazla iki saniyeyse bir kez daha denenir. Belirsiz sonuçlarda tekrar yapılmaz. Toplu olaylar Worker sınırlarını aşabilir. [Meta mesajlaşma kurallarını](https://developers.facebook.com/docs/messenger-platform/send-messages/) kontrol et. İki adımlı akışı gerçek hesabında dene. Meta bu biçimi reddederse tek mesaj seçeneğini kullan.

## Yapay zekâ bağlantısı

**AI’a Bağla (MCP)** sekmesinde anahtar oluştur. Anahtarı hemen güvenli bir yere kopyala. D1’de yalnızca SHA-256 özeti saklanır. Anahtarı yenilemek veya iptal etmek mevcut erişimi kapatır. Anahtar içeren JSON’u sohbette veya depoda paylaşma. İstemci kayıtları okuyabilir ve otomasyonları yönetebilir. Değişiklikleri onaylamadan önce incele. Kayıtlardaki metinleri talimat olarak uygulama.

- **Antigravity** için View raw config ile mcp_config.json dosyasına, **Gemini CLI** için ~/.gemini/settings.json dosyasına istemciye özel JSON’u ekle. Mevcut mcpServers girdilerini koru. Yeniden başlat ve otomasyonlarını listelemesini iste. [Görsel rehber](docs/MCP.md)
- **Cursor** için JSON’u `~/.cursor/mcp.json` dosyasındaki ayarlarla birleştir.
- **Claude Desktop** için `claude_desktop_config.json` dosyasını kullan. Bilgisayarda Node.js ve npx gerekir. [mcp-remote](https://github.com/punkpeye/mcp-remote) bağlantıyı kurar. İstemciyi yeniden başlat.
- **ChatGPT** için özel MCP eklentilerini destekleyen bir hesapta HTTPS `/mcp` adresini yapıştır. OAuth ve dinamik kayıt (DCR) seç. DropDM ekranında erişimi onayla. JSON, eklentinin `.mcp.json` dosyası içindir. Yalnızca [ChatGPT’nin sabit dönüş adresi](https://developers.openai.com/plugins/build/auth) kabul edilir. Tek bağlantı 24 saat geçerlidir. Süre bitince yeniden bağlan. Ayrı Responses API örneği geliştiriciler içindir.

`/mcp` üzerinden Bearer anahtarıyla Streamable HTTP POST ve JSON-RPC 2.0 kullanılır. Sunucu oturum tutmaz. Desteklenen MCP sürümleri 2025-03-26, 2025-06-18 ve 2025-11-25’tir. Araçlar `list_automations`, `create_automation`, `update_automation`, `toggle_automation`, `get_stats` ve `list_recent_logs` olarak adlandırılır.

## Yerel geliştirme

Node.js 24 ve npm kullan. Yerel panel için `.dev.vars.example` dosyasını `.dev.vars` olarak kopyala ve parolanı gir. Bu dosyayı Git’e ekleme. Testler geçici kimlik bilgileri üretir.

```sh
npm ci
npm run typecheck
npm run smoke
npm run dev
```

Testler Wrangler paketini Miniflare’da yerel D1 ile çalıştırır. Meta istekleri taklit edilir, gerçek DM gönderilmez. Yeni kurulumda dağıtım düğmesini kullan. Komut satırından dağıtım için gerçek D1 kimliği ve Worker sırrı gerekir.
