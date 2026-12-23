# DropDM · Yapay zekâ için proje devir notu

**23 Aralık 2026 · v0.7.0 · MIT · Hasan Yahşi**

DropDM, profesyonel Instagram hesapları için açık kaynaklı DM otomasyonu sağlar. Her kurulum bir Instagram hesabını yönetir. Kullanıcı uygulamayı kendi Cloudflare hesabında çalıştırır. Ücretsiz barındırma Cloudflare kotalarıyla sınırlıdır. İsteğe bağlı dış hizmetlerin ücretleri ayrı olabilir.

## Önce hangi sürümü okuyacaksın?

- [Güncel kaynak kodu](https://github.com/hasanyahsitr/dropdm/tree/main) için `main` dalını kullan. Bu belge hazırlanırken incelenen son kod ve site değişikliği [9b80d9a](https://github.com/hasanyahsitr/dropdm/commit/9b80d9a84b7eb0cb119c275f5f4a1ef9113bf6e5) idi.
- v0.6.1 [ortak Reels rehberi](src/ui/reel-guide.json) panel ve tanıtım sitesinde yedi istemciye özel yönergeler içerir. Abonelik yolunda kullanıcı videoyu veya metni kendi asistanına ekler. MCP onayla duraklatılmış kural yazabilir. Bu yol OpenAI API çağrısı yapmaz.
- v0.6.0 ile [Reels’ten kural taslağı](src/reels.ts) eklendi. Yönetici onayıyla `POST /api/reels/draft` seçilen video ve sesi OpenAI Files ve Responses API üzerinden GPT-6.3 Astra’ya iletir. D1 şeması değişmedi. DM asistanı ayrı çalışır. Gerçek API denemesi ücretlidir.
- v0.5.0 sürümünde yeni gelen kutusu, bildirimler, görsel akış, sektör şablonları, dönüşüm grafikleri ve gönderim sorunları ekranı var. contact_info, extra_sends, inbox_settings ve reviewed_errors tabloları ilk açılışta eklenir. Önceki sürümün D1 bağlantısını ve parolasını koru.
- [v0.7.0](https://github.com/hasanyahsitr/dropdm/releases/tag/v0.7.0) şifreli D1 kuyruğu, yoğunluk kontrolü, kuyruk teşhisi ve profil fotoğraflı gelen kutusunu ekler.
- [v0.6.2](https://github.com/hasanyahsitr/dropdm/releases/tag/v0.6.2) kurulum kontrol listesi, SMS yardımını, Meta teşhisini, erişim korumasını, Telegram kesinti ve dönüş uyarılarını ve yayın öncesi DM testini içerir. `settings.access_pause` aktifken gönderim yapılmaz. Gerçek teslimat ikinci hesapta elle doğrulanır.

- [Tanıtım sitesi](https://dropdm.aeonavis.io/), [kurulum merkezi](https://dropdm.aeonavis.io/#setup), [MCP](https://dropdm.aeonavis.io/#mcp) ve [entegrasyonlar](https://dropdm.aeonavis.io/#integrations) herkese açıktır. Yönetim paneli ayrı bir Worker içinde çalışır.
- Bu dosya proje özetidir. Depoya erişimin yoksa eksik dosyaları iste. Yeni bir göreve başlarken `git status -sb`, `git log -3 --oneline` ve `package.json` ile güncel durumu kontrol et. Kod ile bu not çelişirse farkı bildir.

## Hangi iş için hangi dosya?

Tüm yollar depo köküne göredir.

| İş | Başlangıç noktası |
| --- | --- |
| Kurulum, kullanım ve işletim | [README.tr.md](README.tr.md), [SETUP_WITH_AI.md](SETUP_WITH_AI.md), [docs/UPGRADE.md](docs/UPGRADE.md) |
| Worker, Hono yolları, oturum, zamanlayıcı | [src/index.ts](src/index.ts), [wrangler.toml](wrangler.toml) |
| D1 şeması, otomatik yükseltme ve şifreleme | [schema.sql](schema.sql), [src/storage.ts](src/storage.ts) |
| Meta webhook, Graph API ve teşhis | [src/meta.ts](src/meta.ts), [src/graph.ts](src/graph.ts), [src/webhook-log.ts](src/webhook-log.ts) |
| Kural doğrulama, tetikleme, iki aşamalı mesajlar | [src/automations.ts](src/automations.ts), [src/flows.ts](src/flows.ts) |
| Gelen kutusu, etiketler, ölçüm, Google Sheets | [src/contacts.ts](src/contacts.ts), [docs/Sheets.md](docs/Sheets.md), [docs/Sheets.gs](docs/Sheets.gs) |
| Giden webhook, Telegram, model seçimi ve yapay zekâ cevapları | [src/integrations.ts](src/integrations.ts), [src/models.ts](src/models.ts), [src/ai.ts](src/ai.ts) |
| MCP araçları ve OAuth | [src/mcp.ts](src/mcp.ts), [src/oauth.ts](src/oauth.ts), [docs/MCP.md](docs/MCP.md) |
| Sağlık, kullanım, saklama ve kurtarma | [src/system.ts](src/system.ts), [src/usage.ts](src/usage.ts) |
| Yönetim paneli | [src/ui/index.html](src/ui/index.html), [src/ui/app.client](src/ui/app.client), [src/ui/style.css](src/ui/style.css) |
| Tanıtım sitesi ve rehberler | [site/views.mjs](site/views.mjs), [site/more.mjs](site/more.mjs), [site/connections.mjs](site/connections.mjs), [site/prompts.mjs](site/prompts.mjs) |
| Site tasarımı, hesaplayıcı ve gizlilik | [site/public/theme.css](site/public/theme.css), [site/public/ui.js](site/public/ui.js), [site/capacity.mjs](site/capacity.mjs), [site/privacy.html](site/privacy.html) |
| Testler ve sürüm güncelleme | [tests/smoke.mjs](tests/smoke.mjs), [tests/runtime.mjs](tests/runtime.mjs), [tests/capacity.mjs](tests/capacity.mjs), [site/check.mjs](site/check.mjs), [update.yml](.github/workflows/update.yml) |

## Bir mesajın izlediği yol

1. Kurulum sihirbazı `/setup` üzerinden Meta bilgileri kaydedilir. `GET /webhook` doğrulama isteğini yanıtlar. `POST /webhook` ham gövdenin HMAC-SHA256 imzasını kontrol eder. Geçerli olaylar arka planda işlenir. HTTP 200 tek başına DM teslimini kanıtlamaz.
2. `src/meta.ts` hesap kimliğini kontrol eder ve aynı paketteki STOP veya DURDUR taleplerini önce işler. Yorum, DM, hikâye, canlı yayın ve reklam olayları ilgili kurallarla eşleştirilir.
3. `src/flows.ts` gönderimden önce D1 kaydı ayırır. Aynı yorum ikinci kez işlenmez. `repeat_hours=0` varsayılan olarak kişi ve otomasyon başına bir başarılı açılış gönderir. Yeni olaylarda 1, 6, 12, 24, 72, 168 veya 720 saatlik tekrar seçilebilir. Başarısız girişim yeni bir yorumu engellemez.
4. `src/graph.ts` mevcut kodda IGA ile başlayan anahtarı Instagram Graph’a, diğerlerini Facebook Graph’a yönlendirir. Her ikisi de v22.0 kullanır. Bu sürümü değiştirmeden önce güncel Meta belgelerini ve iki anahtar yolunu kontrol et.
5. Açılış DM’inden sonra isteğe bağlı hızlı yanıt, takip kontrolü, e-posta izni, gecikme, ikinci mesaj ve hatırlatma çalışabilir. `fail_open` açıkken takip durumu belirlenemezse akış devam eder. Olumsuz takip sonucu ayrı değerlendirilir.
6. Tanı için son 20 webhook özetini ve son 50 gönderim kaydını karşılaştır. İmza, hesap, eşleşme, tekrar ve Meta hatalarını ayrı incele. Webhook doğrulaması başarılı olsa bile ilk gerçek testi izinli başka bir hesaptan yeni bir yorumla yap.

## Entegrasyonlar ve sınırlar

- **MCP** panel yönetimi içindir. `/mcp` altında `list_automations`, `create_automation`, `update_automation`, `toggle_automation`, `get_stats` ve `list_recent_logs` bulunur. ChatGPT için OAuth, diğer istemciler için ilgili bağlantı rehberini kullan. Sadece inceleme istendiğinde yazma araçlarını çağırma.
- **BYOK** gelen DM’lere cevap vermek içindir. Gemini, OpenAI, Claude veya Grok sağlayıcılarından biri seçilir. Uygun bir kural bulunmadığında, özellik açıksa, 24 saatlik pencere ve kişi başına dakikada bir istek sınırı uygulanır.
- **Model seçimi** için yönetici oturumuyla `POST /api/services/models` çağrılır. Girilen veya aynı sağlayıcıya kayıtlı anahtarla liste alınır. Bu işlem mesaj üretmez. Listeleme izni yoksa elle giriş yapılabilir. Otomasyon simgeleri tetikleyici türüne ve gönderi hedefine göre değişir. Çift ok ikinci mesajı gösterir.
- **Giden webhook** tek hedef destekler. n8n, Make veya Zapier’e olay aktarılabilir. Mevcut URL’nin üzerine yazmadan önce etkisini kontrol et. Telegram bildirimleri ve Google Sheets aktarımı ayrı çalışır.
- **Teslimat** için D1’de delivery_queue kullanılır. 15 dakika bekleyen veya 5 dakika işlemde kalan işlerin içeriklerini silip incelemeye ayır. STOP önceliklidir. Belirsiz teslimatı tekrarlama. Dakikalık zamanlayıcı, sorgu bütçesi içinde kuyruktan ve planlı işlerden altışar adede kadar iş alır.
- **Kota** ekranı bu kurulumun tahminidir. Site hesaplayıcısında eşleşmeyen yorum, tek DM ve iki DM için yaklaşık 12, 31 ve 65 D1 satır yazımı kullanılır. Şema veya akış değişirse ölçümü yeniden çalıştır.

## Canlı veriyi koru

- **Mevcut D1 bağlantısını koru.** Worker adı `dropdm`, bağlama adı `DB`, mevcut veritabanı adı `opendm-db`. Açık depodaki sıfırlardan oluşan `database_id` yeni kurulum için yer tutucudur. Mevcut kurulumun gerçek kimliğini bununla değiştirme. Canlı bağlantıyı doğrulamadan `npm run deploy` çalıştırma.
- Eski OpenDM adını içeren şifreleme bağlamı, oturum ve hızlı yanıt önekleri geriye uyumluluk için korunmuştur. Toplu ad değişikliği yapma. D1 değişikliklerini tekrar çalıştırılabilir ve mevcut veriyi koruyacak şekilde tasarla. Tekrarlı gönderimlerde alıcı için `deliveries.recipient` kullan. `sent_logs.user_id` ek bir ayırıcı içerebilir.
- `ADMIN_PASSWORD` hem giriş hem şifreleme için önemlidir. Parolayı, D1 salt değerini ve şifreli ayarları koru. Gizli değerleri, gerçek kullanıcı mesajlarını, yedekleri veya yerel dağıtım dosyalarını sohbete ve GitHub’a koyma.
- Tarayıcı yedeği yalnızca 1–100 otomasyon kuralını içerir. Geri yükleme duraklatılmış kopyalar ekler. Tam D1 kurtarması farklı bir işlemdir. [Yükseltme rehberini](docs/UPGRADE.md) oku. Otomatik veri silme varsayılan olarak kapalıdır. STOP kayıtları korunur.
- Site ve Worker ayrı yayımlanır. Yalnızca site metni değişirse Worker’a veya D1’e dokunma. [Pages dağıtım notları](site/README.md) uyarınca `site/dist` çıktısını kullan. GitHub’a gönderilen kodun canlıya geçtiğini varsayma.

## Yerel doğrulama

Node.js 22.19.0 veya üzeri gerekir. Bağımlılıkları temiz bir kopyada `npm ci` ile kur. Yerel Worker için `.dev.vars.example` örneğinden yalnızca test amaçlı `.dev.vars` oluştur.

| Komut | İşlev |
| --- | --- |
| `npm run dev` | Yerel Worker ve D1 |
| `npm run typecheck` | TypeScript denetimi |
| `npm test` | Tip denetimi, dağıtım yapmayan Worker derlemesi, Miniflare testleri, kapasite ölçümü ve site kontrolü |
| `node site/check.mjs` | Statik siteyi üretir ve dört sayfayı kontrol eder |
| `node site/preview.mjs` | Siteyi varsayılan olarak 127.0.0.1 üzerinde 4173 portunda açar |

v0.4.0 yayımlanırken 32 Worker testi geçti. Sonraki site güncellemesinde 15 bağlantının iki dilde kopyalama işlevi ve mobil görünümü kontrol edildi. Yerel testler Meta ve diğer servisleri simüle eder. Gerçek mesaj teslimi veya tüm harici hesapların bağlandığı sonucunu çıkarma.

## Yeni bir yapay zekâ oturumuna verilecek kısa talimat

> Türkçe ve sade yanıt ver. Önce DropDM deposundaki AI_CONTEXT.md ve README.tr.md dosyalarını oku. İstediğim işle ilgili kodu ve testleri incele. Yerel değişiklikleri koru. Mevcut D1 bağlantısını, Meta ayarlarını, otomasyonları ve gönderim geçmişini bozma. Gizli bilgi isteme veya yazdırma. Göreve uygun testleri çalıştır. Yalnızca açıkça istediğimde canlıya dağıt veya dış serviste değişiklik yap. Sonuçta değişen dosyaları, doğruladığın davranışları ve henüz doğrulayamadıklarını belirt.
