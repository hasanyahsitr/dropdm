export function useCases(t) {
  const examples = [
    [
      'FİYAT',
      'PRICE',
      t('Ürün satışı', 'Shop'),
      t(
        'Fiyat soranlara ürün kataloğunu gönder. İlgilenenleri etiketle ve Telegram’dan haber al.',
        'Share a catalogue, tag interested customers and get a Telegram alert.',
      ),
      t('Merhaba {username}, hangi ürünü inceliyorsun?', 'Hi {username}, which item caught your eye?'),
      t('Kataloğu aç', 'See catalogue'),
    ],
    [
      'RANDEVU',
      'BOOK',
      t('Randevu', 'Bookings'),
      t(
        'Hizmetini tanıt. Takvim bağlantını paylaş, görüşmeyi gelen kutusundan devral.',
        'Share your calendar link and take over the conversation in your inbox.',
      ),
      t(
        'Selam {username}, uygun saatleri görmek ister misin?',
        'Hi {username}, would you like to see available times?',
      ),
      t('Saatleri göster', 'Show times'),
    ],
    [
      'REHBER',
      'GUIDE',
      t('İçerik üretimi', 'Creators'),
      t(
        'Reels yorumundan PDF’ye yönlendir. İzin verenlerden e-posta topla, n8n ile listene ekle.',
        'Offer a PDF from a Reel. Collect emails with consent and sync them using n8n.',
      ),
      t('Merhaba {username}, gezi rehberin hazır!', 'Hi {username}, your travel guide is ready!'),
      t('Rehberi gönder', 'Send guide'),
    ],
    [
      'KURS',
      'COURSE',
      t('Eğitim', 'Courses'),
      t(
        'Hikâye yanıtından ders programını paylaş. Bağlantıya tıklamayanlara süre içinde bir kez hatırlat.',
        'Share a syllabus from a story reply and remind people once within the messaging window.',
      ),
      t('Merhaba {username}, işte kurs programın.', 'Hi {username}, here is the course schedule.'),
      t('Programı göster', 'Show schedule'),
    ],
    [
      'MENÜ',
      'MENU',
      t('Restoran', 'Restaurants'),
      t(
        'DM’den menünü paylaş. Adres ve çalışma saati gibi diğer sorulara isteğe bağlı yapay zekâ ile yanıt ver.',
        'Share your menu by DM. Optionally answer other questions about hours or location with AI.',
      ),
      t('Merhaba {username}, günün menüsünü paylaşayım mı?', 'Hi {username}, ready for today’s menu?'),
      t('Menüyü gör', 'Show menu'),
    ],
    [
      'KAYIT',
      'JOIN',
      t('Etkinlik', 'Events'),
      t(
        'Canlı yayın yorumlarından kayıt sayfana yönlendir. İki açılış mesajını karşılaştır ve tıklamaları ölç.',
        'Route live comments to registration. Compare two opening messages and track clicks.',
      ),
      t('Selam {username}, etkinlik başvuruları açıldı.', 'Hi {username}, registration is open.'),
      t('Kayıt ol', 'Sign up'),
    ],
  ]
  return `<section id="examples" class="wrap section"><div class="eyebrow">${t('Kullanım örnekleri', 'Use cases')}</div><h2>${t('Sen ne paylaşmak istersin?', 'What will you share?')}</h2><p class="intro-text">${t('Her örnekte tetikleyici kelimeyi, açılış mesajını ve isteğe bağlı düğmeyi kendi panelinde düzenleyebilirsin.', 'Customize the keyword, opening message and optional button for each example in your dashboard.')}</p><div class="examples">${examples.map(([tr, en, title, desc, dm, button]) => `<article><small>${t(tr, en)}</small><h3>${title}</h3><p>${desc}</p><details><summary>${t('Örnek mesaj', 'Sample reply')}</summary><p>${dm}</p><small>${button}</small></details></article>`).join('')}</div></section>`
}
export function guides(lang, t, ext, i) {
  const clients = [
    [
      'ChatGPT',
      'OAuth 2.1 · PKCE',
      t(
        'Web’de Plugins → + → Add custom MCP server seç. Ad olarak DropDM yaz ve kendi MCP URL’ini gir. OAuth ve dinamik kayıt (DCR) seç. Yetkileri incele, DropDM panelinde oturum aç ve onayla. Yeni sohbette DropDM’i seç. Erişim yoksa plan ve çalışma alanı izinlerini kontrol et.',
        'Open Plugins → + → Add custom MCP server on the web. Name it DropDM and enter your MCP URL. Use OAuth with dynamic registration (DCR). Review permissions, sign in to your panel, approve and select DropDM in a new chat. Check plan and workspace permissions if unavailable.',
      ),
      'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt',
    ],
    [
      'Claude',
      'Web · Desktop',
      t(
        'Customize → Connectors → Add → Custom → Web adımlarından MCP URL’ini ekle. API key ve Authorization Bearer seçeneği varsa yalnızca anahtarı gir. Özel başlık kullanıyorsan Authorization değerini Bearer ve boşluktan sonra anahtarın olacak şekilde yaz. Masaüstü için alternatif olarak Node.js kur, Claude Desktop JSON’unu Settings → Developer → Edit Config dosyasına ekle ve yeniden başlat.',
        'Go to Customize → Connectors → Add → Custom → Web and enter the URL. For API key with Authorization Bearer paste just the key. For a custom Authorization header enter Bearer followed by a space and the key. Alternatively install Node.js, merge the Claude Desktop JSON under Settings → Developer → Edit Config and restart.',
      ),
      'https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities',
    ],
    [
      'Antigravity',
      'serverUrl',
      t(
        'MCP → Manage MCP Servers → View raw config yolunu aç. Antigravity sekmesindeki JSON’u mcp_config.json içinde mevcut mcpServers listesiyle birleştir. Kaydet ve sunucuları yenile. DropDM araçlarını etkinleştir.',
        'Open MCP → Manage MCP Servers → View raw config. Merge the Antigravity JSON into mcpServers in mcp_config.json. Save, refresh servers and enable DropDM tools.',
      ),
      'https://antigravity.google/docs/mcp/',
    ],
    [
      'Gemini CLI',
      'httpUrl',
      t(
        'Gemini CLI kuruluysa Gemini CLI sekmesinden JSON’u kopyala. Kullanıcı dizinindeki .gemini/settings.json dosyasına ekle. Gemini CLI’ı yeniden aç ve /mcp list komutuyla doğrula. Gemini web’de özel uygulama erişimi bölge ve hesaba bağlı. Bu yapılandırma CLI içindir.',
        'With Gemini CLI installed, copy the Gemini CLI JSON into .gemini/settings.json in your home directory. Restart and run /mcp list. Custom apps in Gemini web depend on location and account. This configuration targets the CLI.',
      ),
      'https://geminicli.com/docs/tools/mcp-server/',
    ],
    [
      'Cursor',
      'url',
      t(
        'Cursor Settings → Tools & MCP → Add Custom MCP yolunu aç. Cursor JSON’unu kullanıcı dizinindeki .cursor/mcp.json ile birleştir. Kaydet, sunucuyu aç ve Agent sohbetinde DropDM araçlarını kontrol et.',
        'Open Cursor Settings → Tools & MCP → Add Custom MCP. Merge the Cursor JSON into .cursor/mcp.json in your home directory. Save, enable the server and check the tools in Agent chat.',
      ),
      'https://cursor.com/docs/context/mcp',
    ],
    [
      'Grok Build',
      'url',
      t(
        'Grok Build sekmesindeki JSON’u kişisel ~/.cursor/mcp.json dosyandaki mcpServers listesine ekle. Yeniden başlat, Customize → MCPs bölümünde araçları kontrol et. Anahtarı proje dosyasında paylaşma.',
        'Merge the Grok Build JSON into mcpServers in your personal ~/.cursor/mcp.json. Restart and check Customize → MCPs. Keep the key out of shared project files.',
      ),
      'https://grok.com/help/customization/mcp',
    ],
  ]
  const shot = (key, title) =>
    `<button type="button" class="shot" aria-label="${title}"><img loading="lazy" src="/assets/${lang}-${key}.png" alt="DropDM · ${title}">${i('zoom')}</button>`
  return `<section class="wrap section" id="mcp"><div class="eyebrow">Remote MCP · Streamable HTTP</div>
 <h2>${t('Panelini sohbetten yönet.', 'Manage DropDM from chat.')}</h2>
 <p class="intro-text">${t('MCP, izin verdiğin asistanın panelindeki altı aracı kullanmasını sağlar. Otomasyonları listeleyebilir, oluşturabilir, düzenleyebilir, açıp kapatabilir, özet ve son gönderim kayıtlarını okuyabilir. Instagram’a otomatik yanıt yazan BYOK özelliği ayrı çalışır.', 'MCP lets an authorized assistant use six tools to list, create, edit and toggle automations, read statistics and see recent logs. The optional BYOK assistant for incoming DMs works separately.')}</p>
 <div class="quick"><b>${t('Önce DropDM’de', 'Start in DropDM')}</b><p>${t('AI’a bağla (MCP) → Anahtar oluştur → istemcini seç. Kendi Worker adresinin /mcp ile biten bağlantısını kullan. Anahtarı bir kez güvenle sakla. JSON’daki MCP_API_KEY bir yer tutucudur. Anahtar yalnızca oluşturduğun oturumda kopyaya eklenir. Yeni anahtar eskisini iptal eder. Sohbette veya depoda paylaşma.', 'Open Connect AI (MCP) → Generate key → select your client. Use your Worker URL ending in /mcp. Save the key securely. MCP_API_KEY is a placeholder. Only the generating session inserts your key into the copied JSON. Rotation revokes the old key. Keep credentials out of chat and source control.')}</p></div>
 <div class="steps">${clients.map(([client, type, instructions, url], n) => `<details name="clients" ${n ? '' : 'open'}><summary><span>0${n + 1}</span>${client}<b>+</b></summary><div class="step"><div><strong>${type}</strong><p>${instructions}</p>${ext(url, t('Resmî rehber', 'Official guide') + i('up'))}</div>${shot('mcp' + n, client)}</div></details>`).join('')}</div>
 <div class="quick"><b>${t('İlk deneme', 'First request')}</b><p>${t('“DropDM otomasyonlarımı listele ve son 24 saatte gönderilen DM sayısını göster. Hiçbir şey değiştirme.” Altı araç görünmüyorsa bağlantıyı yenile. 401 hatasında anahtarı veya OAuth oturumunu kontrol et. Düzenlemeden önce kural kimliğini doğrula.', '“List DropDM automations and show how many DMs were sent in the last 24 hours. Make no changes.” Refresh if six tools are missing. For 401, check the key or reconnect OAuth. Verify the rule ID before editing.')}</p></div></section>
 <section class="wrap section" id="integrations"><div class="eyebrow">${t('İsteğe bağlı', 'Optional')}</div><h2>${t('Entegrasyonları bağla.', 'Connect your tools.')}</h2>
 <div class="step"><div>
 <h3>n8n · Make · Zapier</h3>
 <ul>
 <li><strong>n8n</strong> — ${t('İzinle toplanan e-postaları Google Sheets’e kaydet.', 'Save email addresses collected with consent to Google Sheets.')}</li>
 <li><strong>Make</strong> — ${t('“Teklif iste” düğmesine basanlar için satış ekibine görev aç.', 'Create a sales task when someone taps “Request a quote”.')}</li>
 <li><strong>Zapier</strong> — ${t('“Sıcak müşteri” etiketi eklenince CRM’de kişi kaydı oluştur.', 'Create a CRM contact when the “Hot lead” tag is added.')}</li>
 </ul>
 <p>${t('Seçtiğin araçta bir POST webhook’u oluştur ve sonraki işlemi tanımla. DropDM’de Ayarlar → Entegrasyonlar’a üretim HTTPS adresini gir, ilgili olayları seç ve etkinleştir. Kaydet ve test gönder. İmzalama sırrı eklediysen alıcıda ham gövdenin HMAC-SHA256 imzasını X-DropDM-Signature ile karşılaştır.', 'Create a POST webhook and an action in your chosen tool. In DropDM, open Settings → Integrations, enter the production HTTPS URL, select events and enable the webhook. Save and test. If you set a signing secret, verify the raw body’s HMAC-SHA256 against X-DropDM-Signature at the receiver.')}</p>
 <h3>Telegram</h3>
 <p>${t('“FİYAT” yazıldığında, seçtiğin etiket eklendiğinde veya e-posta toplandığında bildirim al. Kimin yazdığını, ilgili kuralı ve kısa bir özeti gör. BotFather ile bot oluştur, botuna /start gönder. Bot Token ve Chat ID gir, filtrelerini seç, etkinleştir, kaydet ve test bildirimi gönder.', 'Get alerts for “PRICE”, a selected tag or a new email address. See who contacted you, the rule and a short summary. Create a bot with BotFather and send it /start. Enter the bot token and chat ID, choose filters, enable, save and send a test alert.')}</p>
 <h3>Gemini · OpenAI · Claude · Grok</h3>
 <p>${t('Hiçbir kuralla eşleşmeyen “Kargo kaç gün sürer?” gibi DM’leri asistanın SSS metnine göre yanıtlasın. Sağlayıcıyı seç, API anahtarını, model adını ve paylaşılabilir bilgileri gir. Etkinleştirip kaydet. Hata durumları için Otomasyonlar’dan varsayılan yanıt ekle. Sağlayıcı ücret alabilir.', 'Let your assistant use your FAQ to answer unmatched DMs like “How long does shipping take?” Select a provider, add your API key, model ID and public FAQ. Enable and save. Add a default reply in Automations for failures. Provider fees may apply.')}</p>
 <h3>Google Sheets</h3>
 <p>${t('Gelen kutusundan kişileri ve etiketleri tek seferde tabloya aktar. Mesajlar aktarılmaz. Güncellemek için aktarımı tekrarla.', 'Export contacts and tags from the inbox without message content. Run the export again to refresh your spreadsheet.')} ${ext('https://github.com/hasanyahsitr/dropdm/blob/main/docs/Sheets.md', t('Kurulum rehberi', 'Setup guide') + i('up'))}</p>
 </div>${shot('services', t('Entegrasyonlar', 'Integrations'))}</div></section>`
}
