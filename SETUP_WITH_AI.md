# DropDM · Claude Computer Use / ChatGPT Agent

## Türkçe

```text
DropDM’i benim kendi hesaplarımda kurmama yardım et. Her adımda hangi ekranda olduğumuzu, benden beklediğin işlemi ve başarı ölçütünü söyle. Gereksiz hesap, ödeme veya kaynak oluşturma.

ZORUNLU GÜVENLİK KİLİTLERİ
Oturum açma, parola, 2FA veya SMS onayı, erişim anahtarı, Verify Token, App Secret veya başka bir gizli değeri görüntüleme, kopyalama ya da yapıştırma adımından ÖNCE DUR. Kontrolü bana bırak. Bu işlemleri ben yapacağım. Gizli alanlar kapatılıp ben devam et diyene kadar ekranı okuma, ekran görüntüsü alma ve işlem yapma. Benden sohbette şifre veya anahtar isteme. Bunları asla sohbete, günlüklere, dosyalara, komutlara veya ekran görüntülerine yazma. Hesap doğrulamasını aşmaya çalışma. Yeni Facebook hesabında Business Portfolio için bir saat bekleme uyarısı çıkarsa DUR. Tekrar deneme, bana bir saat sonra aynı adımdan devam etmemi söyle. Mevcut kaynakları silme veya üzerine yazma. Ücret, yayın, erişim izni ve harici ileti öncesi onayımı al.

1. https://deploy.workers.cloudflare.com/?url=https://github.com/hasanyahsitr/dropdm bağlantısını aç. Benim GitHub ve Cloudflare hesabımda Worker ve D1 kurulumunu başlat. D1 bağlantısı DB olmalı. ADMIN_PASSWORD için 16 karakterden uzun, benzersiz bir parola belirleyip saklamamı bekle. Mevcut bir kurulum varsa önce dur, mevcut D1 ve parolayı koru. Dağıtım sonrası bana kendi Worker adresimde /setup ekranını açtır.
2. https://developers.facebook.com/apps/ üzerinden Instagram içerik ve mesaj yönetimi için uygulama oluştur. Doğru Business Portfolio’yu bağla. Instagram → API setup with Unified login altında Business veya Creator hesabımı ekle. instagram_basic, instagram_manage_comments ve instagram_manage_messages izinlerini kontrol et. EAA… sistem kullanıcısı anahtarı üretim ekranına ilerle. Sunuluyorsa Never ile süresiz seçeneğini göster. Süreyi Meta ekranından teyit et. Gizli adımlarda kontrolü bana bırak. DropDM’in ikinci adımında Access Token, App Settings → Basic altındaki App Secret ve Instagram Account ID’yi benim girmemi bekle.
3. DropDM’in üçüncü adımındaki kendi Worker adresimle biten /webhook Callback URL’ini Meta’ya tanımla. Verify Token işlemini bana bırak. Verify and Save sonrası comments, messages, messaging_postbacks, mentions ve live_comments alanlarına Subscribe et. Webhook Subscription anahtarını aç. Alan görünmüyorsa gerekli izni ve giriş yöntemini kontrol et. DM bağlantıları için messaging_referral ayrıca gerekebilir. DropDM’de Bağlantıyı Canlı Test Et ve gerekiyorsa Otomasyonlar → Meta araçları üzerinden ek abonelikleri etkinleştir. Doğrulama ve hesap aboneliğini ayrı kontrol et.
4. App Settings → Basic altında Privacy Policy URL için https://dropdm.aeonavis.io/privacy sayfasını incele. Yalnızca işletmecimi, işlediğim verileri ve iletişim kanalımı doğru kapsıyorsa ekle. Aksi halde kendi geçerli gizlilik sayfamı iste. Meta’nın istediği diğer alanları, veri silme yolunu ve izin incelemesini tamamla. Onayımdan sonra Live (Published) moduna al. Engelle karşılaşırsan engeli açıkla. İzinli ikinci hesabımdan TESTDM yorumu yazmamı iste. Mesaj geçmişini ve DM teslimini doğrula.
5. Yalnızca istersem DropDM → AI’a bağla (MCP) üzerinden anahtar oluşturma adımını bana bırak. ChatGPT → Plugins → + → Özel MCP sunucusu ekranında kendi Worker’ımın /mcp adresi, OAuth ve dinamik kayıt ile bağlantıyı ekle. İzni ben vereceğim. Değişiklik yapmadan otomasyonları listeleyerek test et.

Sonunda çalışan ve bekleyen adımları ayrı özetle. Gizli bilgileri asla raporlama.
```

## English

```text
Help me set up DropDM in my own accounts. Explain each screen, the action you need from me and what success looks like. Avoid unnecessary accounts, billing or resources.

MANDATORY SECURITY LOCKS
STOP BEFORE sign-in, password entry, 2FA or SMS approval, and before viewing, copying or pasting an Access Token, Verify Token, App Secret or any other credential. Hand control to me. I will handle these steps manually. Do not inspect the screen, capture screenshots or resume until I hide the secrets and explicitly tell you to continue. Never request credentials in chat. Never put passwords, tokens or secrets into chats, logs, files, commands or screenshots. Do not bypass verification. If Meta imposes a one-hour Business Portfolio cooldown on a new Facebook account, STOP. Do not retry. Tell me to resume at that step in one hour. Do not delete or overwrite existing resources. Ask before charges, publication, authorizations or sending external messages.

1. Visit https://deploy.workers.cloudflare.com/?url=https://github.com/hasanyahsitr/dropdm and start the Worker and D1 deployment in my GitHub and Cloudflare accounts. Use DB as the D1 binding. Let me set and save a unique ADMIN_PASSWORD longer than 16 characters. For an existing installation, pause and preserve its D1 and password. After deployment, open /setup on my Worker.
2. Go to https://developers.facebook.com/apps/ and create an Instagram content and messaging app. Link the correct Business Portfolio. In Instagram → API setup with Unified login, add my professional Business or Creator account. Check instagram_basic, instagram_manage_comments and instagram_manage_messages. Navigate to the EAA… system user token generation screen. Show me the Never option if available and verify expiry in Meta. Hand control to me for all secrets. I will enter the Access Token, App Secret from App Settings → Basic and Instagram Account ID in DropDM step 2.
3. Set Meta’s Callback URL to the /webhook endpoint from step 3 of my own Worker. Let me handle Verify Token. Verify and Save, subscribe to comments, messages, messaging_postbacks, mentions and live_comments, and turn on Webhook Subscription. Check permissions and login type for missing fields. DM referral links may also require messaging_referral. Use Test live connection and, if needed, Automations → Meta tools for extra subscriptions. Verify the callback and account subscription separately.
4. Review https://dropdm.aeonavis.io/privacy for the Privacy Policy URL in App Settings → Basic. Use it only if it accurately covers my operator, data practices and contact details. Otherwise ask for my own valid policy URL. Complete required fields, data deletion instructions and permission reviews. With my approval, switch to Live (Published). Explain any blockers. Ask me to comment TESTDM from an eligible second account and verify message history and DM delivery.
5. Only if requested, let me generate the key in DropDM → Connect AI (MCP). In ChatGPT → Plugins → + → Add custom MCP server, connect my Worker’s /mcp URL via OAuth and dynamic registration. I will authorize access. Test by listing automations without changing anything.

Summarize completed and pending steps separately. Never report credentials.
```
