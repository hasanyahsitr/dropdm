import { prompts } from './prompts.mjs'
import { readFileSync } from 'node:fs'
import { guides, useCases } from './more.mjs'
import { capacity } from './capacity.mjs'
import { icon as i, mark, openingMark, landscape, avatar } from './icons.mjs'
export const origin = 'https://dropdm.aeonavis.io'
export const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
export const repo = 'https://github.com/hasanyahsitr/dropdm'
const sponsors = 'https://github.com/sponsors/hasanyahsitr'
const productHunt = 'https://www.producthunt.com/products/dropdm'
const huntBadge = 'https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1367201&amp;theme=light'
const deploy = 'https://deploy.workers.cloudflare.com/?url=' + repo
export const langs = (lang) => (tr, en) => (lang === 'tr' ? tr : en)
const url = (lang, privacy) => (lang === 'tr' ? '/' : '/en/') + (privacy ? 'privacy/' : '')
const ext = (href, label, cls = '') =>
  `<a class="${cls}" href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`

export function page(lang, privacy, body) {
  const t = langs(lang),
    home = url(lang, false)
  const title = privacy
    ? t('Gizlilik | DropDM', 'Privacy | DropDM')
    : t('DropDM — Açık kaynak Instagram DM otomasyonu', 'DropDM — Open-source Instagram DM automation')
  const canonical = origin + url(lang, privacy)
  const desc = privacy ? t('DropDM’de hangi bilgilerin işlendiğini, saklama sürelerini ve silme talebi yolunu öğren.', 'Learn what DropDM processes, how long data is retained and how to request deletion.') : t(
    'Instagram yorumlarına otomatik mesaj gönder. DropDM’i kendi Cloudflare hesabında ücretsiz kotalar içinde kur.',
    'Turn Instagram comments into direct messages. Review the setup guide and deploy to your Cloudflare account.',
  )
  return `<!doctype html>
<html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${desc}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website">
<link rel="canonical" href="${canonical}">
<meta property="og:url" content="${canonical}"><meta property="og:site_name" content="DropDM">
<meta property="og:locale" content="${t('tr_TR','en_US')}">
<meta property="og:image" content="${origin}/assets/share-${lang}.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${t('DropDM Instagram gelen kutusu','DropDM Instagram inbox')}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/mark.svg"><link rel="alternate" hreflang="x-default" href="${origin + url('tr', privacy)}"><link rel="alternate" hreflang="tr" href="${origin + url('tr', privacy)}"><link rel="alternate" hreflang="en" href="${origin + url('en', privacy)}">
<link rel="stylesheet" href="/theme.css"><script src="/ui.js" defer></script></head>
<body><header><div class="wrap top"><a class="brand" href="${home}">${privacy ? mark : openingMark}</a>
<nav id="nav" aria-label="${t('Ana menü', 'Main menu')}">
${[
  ['panel', t('Panel','Dashboard')],
  ['examples', t('Örnekler', 'Use cases')],
  ['setup', t('Kurulum', 'Setup')],
  ['mcp', 'MCP'],
  ['integrations', t('Entegrasyonlar', 'Integrations')],
  ['compare', t('Karşılaştırma', 'Compare')],
]
  .map(([k, v]) => `<a href="${home}#${k}">${v}</a>`)
  .join('')}</nav>
<div class="tools"><a id="lang" href="${url(t('en', 'tr'), privacy)}" hreflang="${t('en', 'tr')}" aria-label="${t('English', 'Türkçe')}">${i('globe')}${t('EN', 'TR')}</a>
${ext(repo, i('github') + 'GitHub' + i('up'), 'gh')}
<button type="button" id="menu" aria-expanded="false" aria-controls="nav" aria-label="${t('Menü', 'Menu')}">${i('menu')}</button></div>
</div></header>
<main>${body}</main>
<footer><div class="wrap"><div class="row"><a class="brand" href="${home}">${mark}</a><div class="footlinks"><a href="${url(lang, true)}">${t('Gizlilik', 'Privacy')}</a>${ext(repo + '/blob/main/LICENSE', t('MIT lisansı', 'MIT license'))}${ext(repo, 'GitHub')}${ext(sponsors, i('heart') + ' GitHub Sponsors', 'support')}</div></div>
<div class="fine"><small>${t('', 'Open source by ')}<strong>${ext('https://github.com/hasanyahsitr', 'Hasan Yahşi')}</strong>${t(' tarafından açık kaynak olarak geliştirildi.', '.')}</small><small>${ext('https://aeonavis.com', 'Aeonavis')} · DropDM v${version}</small></div></div></footer></body></html>`
}

export function landing(lang) {
  const t = langs(lang)
  const word = t('rehber', 'guide')
  return `<div class="intro"><div class="wrap hero">
<div class="pitch">
<div class="eyebrow launch"><a href="#updates">v${version} ${i('arrow')}</a>${t('Mesaj kuyruğu ve hız kontrolü', 'Message queue and pacing')}</div>
<h1>${t('Yorumdan DM’e,', 'Comment to DM,')}<br><em>${t('tam otomatik.', 'on autopilot.')}</em></h1>
<p>${t(
  'Instagram’da “rehber” yazanlara bağlantıyı otomatik gönder. DropDM kendi Cloudflare hesabında ücretsiz kotalarla çalışır.',
  'Send a link automatically when someone comments “guide” on Instagram. DropDM runs on your own Cloudflare account within free usage limits.',
)}</p>
<p class="pitch-tools">${t(
  'Akışlarını <a href="#mcp">ChatGPT, Claude, Gemini CLI, Grok Build, Cursor veya Antigravity</a> ile yönet. Talepleri <a href="#integrations">n8n, Make veya Zapier</a> ile ekibine ilet.',
  'Manage flows with <a href="#mcp">ChatGPT, Claude, Gemini CLI, Grok Build, Cursor or Antigravity</a>. Route leads with <a href="#integrations">n8n, Make or Zapier</a>.',
)}</p>
<div class="actions"><a class="btn primary" href="#setup">${t('5 Dakikada Kur', '5-minute setup')}${i('arrow')}</a>${ext(repo, i('github') + t('GitHub’da İncele', 'View on GitHub'), 'btn')}</div>
<div class="perks">${i('check')}${t('MIT lisansı', 'MIT license')}${i('check')}<a href="#capacity">${t('Ücretsiz kotanı hesapla', 'Estimate free usage')}</a></div>
${ext(productHunt, `<img src="${huntBadge}" width="250" height="54" referrerpolicy="no-referrer" fetchpriority="low" alt="${t('DropDM’i Product Hunt’ta incele', 'View DropDM on Product Hunt')}">`, 'hunt-badge')}
</div>
<div class="scene" aria-label="${t('Örnek Instagram yorumu ve otomatik DM', 'Example Instagram comment and automatic DM')}">
<div class="halo"></div>
<svg class="scribble" viewBox="0 0 600 590" fill="none" aria-hidden="true">
<path d="M87 268q-49 68 14 115c26 20 47-10 24-21-38-18-57 79 40 89m-18-21 22 21-26 15" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="m488 151 22-27m-12 42 39-14m-34 31 22 4" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
<path d="M150 46q0 24-21 24 21 1 21 25 1-24 22-25-21 0-22-24m353 237q0 16-14 16 14 1 14 17 1-16 15-17-14 0-15-16" fill="currentColor"/>
</svg>
<div class="device">
<div class="screen">
<div class="statusbar"><b>9:41</b><span></span><svg width="58" height="15" viewBox="0 0 58 15" fill="currentColor"><path d="M1 12V9h2v3Zm4 0V7h2v5Zm4 0V5h2v7Zm4 0V2h2v10ZM18 5Q25 -1 32 5l-1.4 1.5q-5.6-4.5-11.2 0Zm3 3q4-4 8 0l-1.5 1.4q-2.5-2.4-5 0Zm2.5 2.5q1.5-1.5 3 0L25 12Z"/><rect x="36" y="2" width="19" height="10" rx="3" stroke="currentColor" fill="none"/><rect x="37.5" y="3.5" width="16" height="7" rx="1.5"/><path d="M56.5 5v4q3-2 0-4"/></svg></div>
<div class="ig-title">${i('back')}${t('Gönderiler', 'Posts')}</div>
<div class="ig-info">${landscape}<span><b>rota.studio</b><small>Positano, Italia</small></span><strong>•••</strong></div>
<img class="beach" src="/assets/amalfi.jpg" fetchpriority="high" alt="${t('Positano sahilinde renkli evler', 'Colourful houses by the beach in Positano')}">
<div class="ig-icons">${i('heart')}${i('comment')}${i('send')}${i('save')}</div>
<div class="caption"><b>${t('1.284 beğenme', '1,284 likes')}</b><p><b>rota.studio</b> ${t('İtalya rotamı ister misin? 🍋 Yorumlara “rehber” yaz!', 'Want my Italy itinerary? 🍋 Comment “guide” below!')}</p></div><div class="line"></div></div>
</div>
<div class="floating from">${avatar}<div><small>deniz.k <span>· ${t('Şimdi', 'Now')}</span></small><strong>${word} 🙌</strong></div>${i('heart')}</div>
<div class="floating to"><div class="air">${i('send')}</div><div><small>${t('Otomatik DM', 'Automatic DM')} <span>· ${t('Şimdi', 'Now')}</span></small><strong>${t('İşte İtalya rehberin! 🍋', 'Here’s your Italy guide! 🍋')}</strong><a href="#setup">${t('Rehberi aç', 'Open guide')}${i('up')}</a></div></div>
</div></div></div>
<section id="features" class="wrap features">
${[
  [
    'branch',
    t('Akışını tasarla', 'Build your flow'),
    t(
      'Yoruma, DM’e veya hikâye yanıtına göre farklı mesajlar gönder.',
      'Send different replies for comments, DMs and stories.',
    ),
  ],
  [
    'chart',
    t('Sonuçları ölç', 'Measure results'),
    t(
      'Hızlı yanıtları ve bağlantı tıklamalarını takip et. İki metni A/B testiyle karşılaştır.',
      'Track replies and clicks. Compare two opening messages with an A/B test.',
    ),
  ],
  [
    'mcp',
    t('Soruları yanıtla', 'Answer questions'),
    t(
      'Kuralların dışında kalan DM’leri kendi SSS metninle Gemini, OpenAI, Claude veya Grok yanıtlasın.',
      'Let Gemini, OpenAI, Claude or Grok use your FAQ to answer DMs that don’t match a rule.',
    ),
  ],
]
  .map(([ic, title, p]) => `<article>${i(ic)}<h3>${title}</h3><p>${p}</p></article>`)
  .join('')}
</section>
${reelGuide(lang,t)}
${showcase(lang,t)}
${useCases(t)}
${capacity(t, ext)}
<section class="wrap section" id="updates">
<div class="eyebrow">DropDM v${version}</div>
<h2>${t('Panelde <em>neler yeni?</em>', 'What’s new <em>in the dashboard?</em>')}</h2>
<div class="steps">
${[
  [t('Yorumlar biriktiğinde ne olur?', 'What happens during a traffic spike?'),
   t('DropDM imzalı olayları önce kendi D1 veritabanına kaydeder. Yoğunlukta eşzamanlı işleri sınırlar ve Meta hız sınırı bildirdiğinde yeni işleri bekletir. Sistem ve bakım ekranından sırayı ve son hataları incele. Kesintide sonucu belirsiz DM’ler tekrar gönderilmez. <a href="#queue">Kuyruğu gör →</a>',
     'DropDM saves signed events to your D1 database first. It limits parallel work and holds new jobs when Meta asks it to slow down. Check waiting jobs and recent errors in System health. Uncertain DM attempts are never replayed. <a href="#queue">See the queue →</a>')],
  [t('Yayın öncesi DM testi','Pre-launch DM test'),
   t('Kurulum → 4. adımda testi başlat. Etkin yorum kuralını seç ve başka bir hesaptan anahtar kelimeyle yorum yaz. Son 20 kayıtta yeni imzalı yorumu ve aynı kuralın gönderim sonucunu kontrol et. Meta’nın kabul ettiği mesajı diğer hesabın gelen kutusunda veya isteklerinde gördüğünde teslimatı işaretle.',
     'Start the test in setup step 4. Select an active rule, then comment with its keyword from another account. Check the latest 20 receipts for a new signed comment and the matching API result. Confirm delivery only after finding the DM in the other account’s inbox or requests.')],
  [t('Erişim kesilirse ne olur?', 'What if access is interrupted?'),
   t('Meta açıkça erişimi engellerse, anahtarı reddederse veya profili okumaya izin vermezse DropDM yeni gönderimleri durdurur. Kuralların durumu ve STOP tercihleri korunur. Saatlik veya elle yapılan profil kontrolü başarılı olunca yeni olaylar işlenir. Atlanan yorumlar yeniden oynatılmaz. Entegrasyonlar → Telegram’dan kesinti ve geri dönüş bildirimlerini açabilirsin.',
     'DropDM pauses sends if Meta explicitly blocks API access, rejects the token or denies profile access. Rule states and STOP preferences are preserved. New events resume after a successful hourly or manual profile check. Skipped comments are not replayed. Turn on outage and recovery alerts under Integrations → Telegram.')],
  [t('Reels’ten kural oluşturma','Create a rule from a Reel'),
   t('Otomasyonlar → Yöntem seç bölümünde panelden API kullan veya mevcut asistanını MCP ile bağla. <a href="#reels">İki kullanım yolunu incele →</a>',
     'In Automations → Choose method, use the API in your dashboard or connect your own assistant via MCP. <a href="#reels">Explore both options →</a>')],
  [t('Gelen kutusu ve bildirimler','Inbox and notifications'),
   t('Meta izin verirse profil fotoğraflarını gör. Panel görünürken gelen kutusu 30 saniyede bir güncellenir. Zilden okunmamış konuşmaları aç. Kişi kartına dahili not ekle ve hazır yanıtları göndermeden önce düzenle.',
     'See profile photos when available from Meta. Your visible dashboard refreshes every 30 seconds. Open unread chats from the bell, keep internal notes on contacts and edit saved replies before sending.')],
  [t('Görsel editör ve dönüşümler','Visual editor and conversions'),
   t('Altı sektör şablonundan birini seç, akışa adım sürükle veya dokun. İki yanıt yolunun yerini değiştir. Kopyalar duraklatılmış olarak açılır. Genel bakıştan otomasyon bazında yanıt ve tıklama oranlarını incele.',
     'Choose one of six industry templates. Drag or tap steps into a flow and swap two reply paths. Copies start paused. Compare replies and click rates by automation on the overview.')],
  [t('Gönderim sorunları','Delivery issues'),
   t('15 dakika sonuç alınamayan gönderimleri Instagram’da kontrol et, ardından mesaj geçmişinden sonucu işaretle. Bu işlem aynı DM’i yeniden göndermez.',
     'Check deliveries pending for 15 minutes in Instagram, then record the outcome in message history. This never resends the DM.')],
  [t('Tekrar gönderimi ve güvenli deneme','Repeat rules and safe retries'),
   t('Aynı kişi yeni bir yorum veya mesaj gönderirse otomasyonun kaç saat sonra yeniden çalışabileceğini seç. Varsayılan tek gönderim korunur. Bir hata yeni bir yorumu engellemez. Meta kısa süreli 429 hatası verirse açılış ve son DM bir kez daha denenebilir. Belirsiz teslimatlarda ikinci mesaj gönderilmez.',
     'Choose when a new comment or message may trigger the same flow again. Once remains the default. A failed send no longer blocks a new comment. Opening and final DMs can retry once on a short Meta 429 rejection. Ambiguous deliveries are never replayed.')],
  [t('Kurulum teşhisi, kota ve Telegram','Setup diagnostics, quotas and Telegram'),
   t('Kurulumun son adımında imzalı olayları kontrol et. Sistem ve bakım ekranından kullanım tahminlerini ve bekleyen işleri izle. Telegram’da isteğe bağlı saatlik profil kontrolü sonuçları ve %80 kota uyarıları için bildirim aç.',
     'Check for signed events during setup. System health shows estimated usage and pending jobs. Enable optional Telegram alerts for hourly profile check failures and the 80% usage threshold.')],
  [t('Yedek, güncelleme ve gizlilik','Backup, updates and privacy'),
   t('Kurallarını şifreli indir ve duraklatılmış kopyalar halinde geri yükle. Tam veritabanı için Cloudflare Time Travel kullan. Panelden sürümü denetle. Tek bir kişinin verilerini silebilir veya 30–365 gün arasında bir saklama süresi seçebilirsin. Otomatik silme başlangıçta kapalıdır.',
     'Download encrypted rules and restore paused copies. Use Cloudflare Time Travel for the full database. Check for updates in the panel. Erase a contact or choose a 30–365 day retention period. Automatic deletion starts off.')]
].map(([title,copy],n)=>`<details name="release" ${n?'':'open'}><summary><span>${String(n+1).padStart(2,'0')}</span>${title}<b>+</b></summary><p class="intro-text">${copy}</p></details>`).join('')}
</div><div class="sources">${ext(repo+'/blob/main/docs/UPGRADE.md',t('Mevcut kurulumunu güncelle ↗','Update an existing installation ↗'))}</div>
</section>
${guide(lang)}
${guides(lang, t, ext, i)}
${comparison(lang)}
`
}
function reelGuide(lang,t) {
  const guide = JSON.parse(readFileSync(new URL('../src/ui/reel-guide.json', import.meta.url), 'utf8'))
  const prompt = t(...guide.prompt) + '\n\n' + t(...guide.ask)
  return `<section id="reels" class="wrap section">
    <div class="reel-layout">
      <div>
        <div class="eyebrow">${t('İki yöntem · API veya MCP','Two options · API or MCP')}</div>
        <h2>${t('Reels’ten <em>DM kuralına.</em>','From Reel <em>to DM rule.</em>')}</h2>
        <p>${t('“Kurulum rehberi için yoruma DROP yaz.” Bu çağrıdan anahtar kelime, DM ve istersen herkese açık bir yanıt hazırla. <b>Otomasyonlar → Yöntem seç</b> ile başla.','“Comment DROP for the setup guide.” Turn this invitation into a keyword, a DM and an optional public reply. Start in <b>Automations → Choose method</b>.')}</p>
        <h3>${t('API anahtarıyla · DropDM panelinde','API key · In your dashboard')}</h3>
        <ol>
          <li>${t('<b>API anahtarıyla</b> seçeneğini aç. GPT-6.3 Astra için son 10 gönderiden bir Reels seç veya en fazla 20 MB boyutunda MP4 yükle.','Select <b>API key</b>. Pick a Reel from your last 10 posts or upload an MP4 up to 20 MB for GPT-6.3 Astra.')}</li>
          <li>${t('Kayıtlı veya tek seferlik OpenAI API anahtarını kullan. Onayınla video ve ses OpenAI’a gider. <b>API kullanımı ayrıca ücretlidir.</b>','Use a saved or one-time OpenAI API key. With your consent, video and audio go to OpenAI. <b>API usage is billed separately.</b>')}</li>
          <li>${t('Alıntıyı ve saniyeyi kontrol et. Gerçek bağlantını ekle. MP4 yüklediysen hedef sıradaki gönderidir. Taslak duraklatılmış açılır.','Check the quote and timestamp. Add your own link. MP4 uploads target the next post. Drafts open paused.')}</li>
        </ol>
      </div>
      <figure>
        <button class="panel-zoom" aria-label="${t('Kural taslağını büyüt','Enlarge rule preview')}"><img loading="lazy" src="/assets/${lang}-reel-v6.png" alt="${t('DROP kelimesi, DM ve rehber bağlantısıyla kural önizlemesi','Rule preview with DROP, a DM and a guide link')}">${i('zoom')}</button>
        <figcaption>${t('Gerçek panel ekranı · Örnek analiz verileri','Actual dashboard · Simulated analysis data')}</figcaption>
      </figure>
    </div>
    <div class="reel-chat">
      <h3>${t('Aboneliğinle · Kendi asistanında MCP üzerinden','Subscription · Use your AI app with MCP')}</h3>
      <p>${t('OpenAI API anahtarı gerekmez. Analiz seçtiğin uygulamada yapılır ve planının kullanım koşulları geçerlidir. Video yükleyemiyorsan konuşmayı ve ekrandaki metni paylaş.','No OpenAI API key is needed. Your app analyzes the content under its own plan limits. If video is unavailable, provide a transcript and the on-screen text.')}</p>
      <ol>
        <li>${t('<b>Aboneliğinle · MCP</b> seçeneğini aç. <a href="#mcp">Kendi DropDM sunucunu bağla</a> ve aşağıdan uygulamanı seç.','Choose <b>Subscription · MCP</b>. <a href="#mcp">Connect your DropDM server</a> and choose your app below.')}</li>
        <li>${t('Hedef gönderiyi seç. MP4’ü veya metni asistanına kendin ekle. Hedefi seçmek videoyu paylaşmaz.','Choose the target post. Attach the MP4 or transcript in your app. Selecting the target does not share the video.')}</li>
        <li>${t('Hazır metni sohbetine yapıştır. Hedefi, kelimeyi ve bağlantıyı doğrula. Yazma izni varsa onayından sonra duraklatılmış kaydet. Yoksa alanları elle aktar.','Paste the prompt into chat. Check the target, keyword and link. With write access, approve a paused rule. Otherwise copy the fields manually.')}</li>
      </ol>
      <div class="reel-apps">${guide.clients.map(client => `<details name="reel-app"><summary>${client.label}</summary><p>${t(...client.connect)}</p>${client.label==='Codex'?'<code>codex mcp add dropdm --url "https://dropdm.example.com/mcp" --bearer-token-env-var DROPDM_MCP_KEY</code><p>'+t('Örnek adresi kendi MCP adresinle değiştir.','Replace the example URL with your own MCP URL.')+'</p>':''}<p>${t(...(client.media||guide.text))}</p></details>`).join('')}</div>
      <details><summary>${t('Video için hazır metin','Prompt for your video')}</summary>
        <textarea aria-label="${t('Reels analizi talimatı','Reel analysis prompt')}" id="reel-prompt" rows="7" readonly>${prompt}</textarea>
        <button class="btn primary" data-copy="reel-prompt">${t('Metni kopyala','Copy prompt')}</button> <span role="status"></span>
      </details>
      <div class="sources">${ext('https://help.openai.com/en/articles/8555545-uploading-files-audio-and-videos-to-chatgpt','ChatGPT / Codex ↗')} ${ext('https://support.google.com/gemini/answer/14903178','Gemini ↗')} ${ext('https://support.claude.com/en/articles/8241126-upload-files-to-claude','Claude ↗')} ${ext('https://grok.com/help/customization/mcp','Grok Build ↗')}</div>
    </div>
  </section>`
}

function showcase(lang,t) {
  const screens = [
    ['inbox','comment',t('Gelen kutusu','Inbox'),
      t('Okunmamış mesajları gör, kişi kartına not ekle ve kaydettiğin yanıtı düzenleyip gönder. Açık panel 30 saniyede bir yenilenir.','Find unread messages, keep notes and personalize a saved reply. The visible dashboard refreshes every 30 seconds.')],
    ['queue','send',t('Mesaj kuyruğu','Message queue'),
      t('Sıradaki, işlenen ve planlanan işleri ayrı izle. Son 24 saatte inceleme gerektiren olayları ve çözüm önerilerini gör.', 'Track queued, active and scheduled work separately. Review issues from the past 24 hours and see what to check next.')],
    ['editor','branch',t('Görsel akış','Visual editor'),
      t('Altı sektör şablonundan birini seç. Adımları sürükleyerek veya dokunarak ekle. Mesajı yayımlamadan önce telefonda kontrol et.','Start with one of six industry templates. Drag or tap steps to add them. Preview the message on the phone before publishing.')],
    ['overview','chart',t('Dönüşümler','Conversions'),
      t('Bir otomasyon seç. Kaç kişi hızlı yanıt verdi, kaç kişi bağlantıya tıkladı? Sonuçları aynı ekranda karşılaştır.','Choose an automation and compare how many people replied with a button and how many clicked a tracked link.')],
  ]
  return `<section class="wrap section" id="panel">
    <div class="eyebrow">DropDM v${version}</div>
    <h2>${t('Kurulumdan önce <em>paneli gör.</em>', 'Explore the dashboard <em>before setup.</em>')}</h2>
    <div class="showcase">
      <div class="screen-list">
        <div role="group" aria-label="${t('Panel ekranları','Dashboard screens')}">
          ${screens.map(([id,ic,title],n)=>`<button class="screen-choice" id="${id}" aria-pressed="${n===0}" data-screen="${id}" aria-controls="view-${id}">${i(ic)}${title}${i('arrow')}</button>`).join('')}
        </div>
        <div aria-live="polite">${screens.map(([id,,,copy],n)=>`<p data-description="${id}" ${n?'hidden':''}>${copy}</p>`).join('')}</div>
        <a href="#updates">${t('Tüm yenilikler','All updates')} ${i('arrow')}</a>
      </div>
      <figure>
        ${screens.map(([id,,title],n)=>`<button id="view-${id}" class="panel-zoom" aria-label="${t('Büyüt','Enlarge')} · ${title}" ${n?'hidden':''}><img loading="lazy" src="/assets/${lang}-${id}-${id==="queue"?"v7":"v5"}.png" alt="DropDM · ${title}">${i('zoom')}</button>`).join('')}
        <figcaption>${t('Örnek verilerle gerçek panel görüntüleri. Büyütmek için görsele dokun.', 'Real dashboard screens with sample data. Select an image to enlarge it.')}</figcaption>
      </figure>
    </div>
  </section>`
}

function guide(lang) {
  const t = langs(lang)
  const steps = [
    [
      t('Cloudflare’a kur', 'Deploy to Cloudflare'),
      t(
        'GitHub ve Cloudflare hesaplarınla oturum aç. Dağıtım düğmesinden projeyi oluştur. D1 bağlantısının adı <code>DB</code> olarak kalsın. Tek gizli değişken olan <code>ADMIN_PASSWORD</code> için en az 16 karakterlik rastgele bir parola belirle. Dağıtım bitince kendi Worker adresinden panele gir.',
        'Sign in to GitHub and Cloudflare. Create the project with the deploy button. Keep the D1 binding named <code>DB</code>. Set <code>ADMIN_PASSWORD</code> to a unique random password of at least 16 characters. Sign in at your new Worker address.',
      ),
      ext(
        'https://developers.cloudflare.com/workers/platform/deploy-buttons/',
        t('Cloudflare rehberi', 'Cloudflare guide') + i('up'),
      ),
    ],
    [
      t('Instagram hesabını bağla', 'Connect Instagram'),
      t(
        'Meta uygulamanda Instagram mesaj ve içerik yönetimini seç. <b>API setup with Unified login</b> bölümünde profesyonel hesabını bağla. <code>instagram_basic</code>, <code>instagram_manage_comments</code> ve <code>instagram_manage_messages</code> izinlerini kontrol et. Varsa Never seçeneğiyle süresiz anahtar üret. Süreyi Meta’dan kontrol et. EAA ön eki tek başına süreyi göstermez. DropDM’de ikinci adıma erişim anahtarını (<code>EAA…</code>), <b>App settings → Basic</b> altındaki App Secret değerini ve Instagram Account ID’yi gir. Uygulama kimliği farklıdır.',
        'Choose Instagram messaging and content in your Meta app. Connect your professional account in <b>API setup with Unified login</b>. Check instagram_basic, instagram_manage_comments and instagram_manage_messages. Choose Never if available and verify expiration in Meta. EAA does not imply a permanent token. In DropDM step 2 enter the access token (<code>EAA…</code>), the App Secret under <b>App settings → Basic</b> and the Instagram Account ID. The app ID is a separate number.',
      ),
      ext('https://developers.facebook.com/apps/', 'Meta for Developers ' + i('up')),
    ],
    [
      t('Webhook’u doğrula', 'Verify the webhook'),
      t(
        'DropDM’in üçüncü adımındaki Webhook URL ve Verify Token değerlerini Meta’da <b>Configure webhooks</b> bölümüne kopyala. Doğrulayıp kaydet. <code>comments</code> ve <code>messages</code> alanlarını aç. Canlı yayın, sohbet başlangıcı ve bahsetmeler için <code>live_comments</code>, <code>messaging_postbacks</code> ve <code>mentions</code> alanlarını aç, Webhook Subscription anahtarını etkinleştir. DM bağlantıları için ayrıca <code>messaging_referral</code> ekle. Panelde Otomasyonlar → Meta araçları bölümünden ek alanlara abone ol. Verify Token adresi doğrular. DropDM, gelen olayların imzasını App Secret ile kontrol eder.',
        'Copy the Webhook URL and Verify Token from step 3 into <b>Configure webhooks</b> in Meta. Verify and save, then enable <code>comments</code> and <code>messages</code>. For live comments, starters and mentions, add live_comments, messaging_postbacks and mentions. Turn on Webhook Subscription. Add messaging_referral for referral links. Subscribe to extra fields under Automations → Meta tools. The Verify Token confirms your Worker URL. DropDM checks event signatures with the App Secret.',
      ),
      ext(
        'https://developers.facebook.com/documentation/instagram-platform/webhooks/setup',
        t('Meta webhook rehberi', 'Meta webhook guide') + i('up'),
      ),
    ],
    [
      t('Aboneliği kontrol et', 'Check subscriptions'),
      t(
        'Dördüncü adımda <b>Bağlantıyı Canlı Test Et</b> düğmesiyle hesap aboneliğini etkinleştir. Dış hesaplarla kullanmadan önce Meta’da yayın durumunu (Live / Published), gereken izinleri ve incelemeyi kontrol et. Yeşil kart tek başına DM teslimini kanıtlamaz.',
        'In step 4 select <b>Test live connection</b> to subscribe the account. Check Live / Published status, permissions and review before use with external accounts. A green test alone cannot confirm DM delivery.',
      ),
      ext(
        'https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/permissions',
        t('Erişim düzeyleri', 'Access levels') + i('up'),
      ),
    ],
    [
      t('İlk otomasyonunu dene', 'Test your first flow'),
      t(
        'Otomasyonlar → TESTDM hazır akışını aç. Bir gönderi seç. Anahtar kelime ve açılış DM’ini yazıp kuralı etkinleştir. Kurulum → 4. adım → Yayın öncesi DM testi bölümünde testi başlat ve kuralı seç. İzinli ikinci bir hesaptan yeni yorum yaz. Yeni yorumları kontrol et. Mesaj isteklerine ve DropDM’de Mesaj geçmişi bölümüne bak. İmza hatasında doğru Meta uygulamasının App Secret değerini kontrol et. Worker adresini değiştirdiysen yeni /webhook adresini Meta’da tekrar doğrula.',
        'In Automations, open the TESTDM template and choose a post, keyword and opening DM, then activate the rule. Start the pre-launch DM test in step 4 and select your rule. Leave a new comment from an eligible second account and check for new comments. Check message requests and DropDM’s Message history. For a signature mismatch, verify the App Secret of the sending Meta app. If your Worker URL changed, verify the new /webhook address in Meta.',
      ),
      ext(repo + '/blob/main/SETUP_WITH_AI.md', t('Yapay zekâ ile kurulum', 'Setup with AI') + i('up')),
    ],
  ]
  const images = steps.map(([title], index) =>
    index
      ? `<button type="button" class="shot" aria-label="${t('Büyüt', 'Enlarge')} · ${title}"><img loading="lazy" src="/assets/${lang}-${index}.png" alt="${title}">${i('zoom')}</button>`
      : `<div class="diagram"><div>${i('github')}GitHub</div>${i('arrow')}<div>${i('cloud')}Cloudflare</div>${i('arrow')}<div><img src="/mark.svg" alt="" width="32" height="32">DropDM</div></div>`,
  )
  return `<section class="wrap section" id="setup"><div class="eyebrow">${t('Kurulum merkezi', 'Setup center')}</div>
<h2>${t('Nasıl kurmak istersin?', 'How would you like to start?')}</h2>
<aside class="quick" id="meta-access">
<h3>${t('Başlamadan önce Meta erişimini kontrol et','Check Meta access before you start')}</h3>
<p>${t('Profesyonel Instagram hesabını, geliştirici erişimini, işletme rollerini ve mesaj izinlerini kontrol et. Meta ek doğrulama veya uygulama incelemesi isteyebilir. Hesaba ya da uygulamaya getirilen kısıtlamalar DM gönderimini kesebilir. DropDM bu kısıtlamaları kaldıramaz veya açılma süresini garanti edemez.',
'Check your professional Instagram account, developer access, business roles and messaging permissions. Meta may require additional verification or app review. Restrictions on an account or app can interrupt sends. DropDM cannot remove them or promise a recovery time.')}</p>
<p>${t('<b>SMS gelmiyorsa</b> numaranı doğrula. Meta sunuyorsa önceden kurduğun doğrulama uygulamasını veya yedek kodlarını kullan. Kodunu kimseyle paylaşma.',
'<b>Missing SMS?</b> Check your number. If Meta offers the option, use your existing authenticator app or backup codes. Keep codes private.')}</p>
<p>${t('<b>Meta 200</b> farklı izin sorunlarını gösterebilir. “API access blocked” mesajını görürsen Meta bildirimlerini incele. Webhook doğrulanmış olsa bile profil erişimi ve DM teslimatı ayrıca kontrol edilir.',
'<b>Meta 200</b> can indicate different permission issues. If you see “API access blocked”, check Meta notices. Webhook verification, profile access and message receipt are separate checks.')}</p>
</aside>
<div class="options" role="tablist" aria-label="${t('Kurulum yolları', 'Setup options')}">${[
    [
      'self',
      'cloud',
      t('Kendin Kur', 'Do it yourself'),
      t('5 dakika · Adım adım', '5 minutes · Step by step'),
    ],
    [
      'agent',
      'mcp',
      t('Yapay Zekâ Ajanına Kurdur', 'Use an AI agent'),
      'Claude Computer Use · ChatGPT Agent',
    ],
    [
      'help',
      'heart',
      t('Anahtar Teslim Kurulum', 'Done-for-you setup'),
      t('İçerik üreticileri ve ajanslar', 'Creators and agencies'),
    ],
  ]
    .map(
      ([id, ic, name, desc], n) =>
        `<button role="tab" id="tab-${id}" aria-controls="${id}" aria-selected="${n === 0}" tabindex="${n === 0 ? 0 : -1}">${i(ic)}<strong>${name}</strong><small>${desc}</small></button>`,
    )
    .join('')}</div>
<div role="tabpanel" id="agent" aria-labelledby="tab-agent" hidden class="quick"><h3>${t('Yapay zekâ kurulum asistanı', 'AI installation assistant')}</h3>
<p>${t('Talimatı kopyala ve tarayıcıyı kullanabilen ajanına yapıştır. Giriş, parola, SMS ve gizli anahtar adımlarını her zaman kendin tamamla.', 'Copy these instructions into a browser agent. Always handle sign-in, passwords, SMS codes and secret keys yourself.')}</p>
<textarea id="prompt" readonly aria-label="${t('Kurulum talimatı', 'Setup instructions')}">${prompts[lang]}</textarea><button class="btn primary" id="copy">${t('Promptu Kopyala', 'Copy prompt')}</button><span role="status" id="copied"></span></div>
<div role="tabpanel" id="help" aria-labelledby="tab-help" hidden class="quick"><h3>${t('Kurulumla uğraşmak istemiyor musun?', 'Want us to handle setup?')}</h3><p>${t('Hesabın veya ajansın için 30 dakikada kendi Cloudflare hesabına anahtar teslim kuralım. Hesap ve izinlerin hazır olmalı. Meta inceleme süresi bu tahmine dahil değildir.', 'We can set up DropDM for you or your agency in 30 minutes in your Cloudflare account. Have your accounts and permissions ready. Meta review time is separate.')}</p><!--email_off--><a class="btn primary" href="mailto:hasan@hasanyahsi.com?subject=DropDM%20Kurulum%20Destegi">${t('Kurulum desteği al', 'Contact us')}${i('arrow')}</a><!--/email_off--></div>
<div role="tabpanel" id="self" aria-labelledby="tab-self">
${ext(deploy, i('cloud') + 'Deploy to Cloudflare Workers' + i('up'), 'btn dark')}
<p class="intro-text">${t('Hesapların ve izinlerin hazırsa yaklaşık 5 dakika sürer. Meta incelemesi ve dağıtım daha uzun sürebilir. Görseller örnek verilerle hazırlandı.', 'Allow about 5 minutes with your accounts and permissions ready. Deployment and Meta review can take longer. Screenshots use sample data.')}</p>
<div class="steps">${steps.map(([title, text, link], index) => `<details name="setup"${index === 0 ? ' open' : ''}><summary><span>0${index + 1}</span>${title}<b>+</b></summary><div class="step"><div><p>${text}</p>${link}</div>${images[index]}</div></details>`).join('')}</div>
</div><div class="row docs">${ext(repo + '/blob/main/' + t('README.tr.md', 'README.md'), t('Ayrıntılı kurulum rehberi', 'Full installation guide') + i('up'))}${ext(sponsors, i('heart') + t(' Projeyi destekle', ' Sponsor the project'), 'support')}</div>
<dialog id="lightbox" aria-label="${t('Büyütülmüş ekran görüntüsü','Enlarged screenshot')}"><button aria-label="${t('Kapat', 'Close')}">${i('close')}</button><button type="button" class="zoom-control" aria-label="${t('Yakınlaştır','Zoom in')}" aria-pressed="false">+</button><div class="image-scroll"><img alt=""></div></dialog></section>`
}

function comparison(lang) {
  const t = langs(lang)
  const rows = [
    [
      t('Maliyet', 'Cost'),
      t(
        'MIT lisansı ücretsiz. Cloudflare ücretsiz kotalarında 0 TL.',
        'Free MIT license. No hosting fee within Cloudflare free quotas.',
      ),
      t('Ücretsiz plan ve kullanıma göre ücretli paketler.', 'Free plan and paid tiers based on usage.'),
    ],
    [
      t('Veriler', 'Data'),
      t(
        'Kendi Cloudflare D1 veritabanında. Erişimi ve saklama süresini sen yönetirsin.',
        'Your Cloudflare D1 database. You manage access and retention.',
      ),
      t(
        'ManyChat altyapısında, hizmetin veri işleme koşullarına göre.',
        'Hosted by Manychat under its data processing terms.',
      ),
    ],
    [
      t('Instagram', 'Instagram'),
      t('Resmî Meta API ve kendi Meta uygulaman.', 'Official Meta API through your own Meta app.'),
      t(
        'Resmî Meta API ve sağlayıcının bağlantısı.',
        'Official Meta API through the provider’s integration.',
      ),
    ],
    [
      'MCP',
      t('Altı araç. ChatGPT’de OAuth 2.1, diğer desteklenen istemcilerde Bearer anahtarı.', 'Six tools. OAuth 2.1 for ChatGPT and Bearer authentication for other supported clients.'),
      t(
        'Harici bağlayıcı seçenekleri var. Plan ve erişim koşullarını kontrol et.',
        'Third-party connectors are available. Check plan and access requirements.',
      ),
    ],
    [
      t('Kişiler', 'Contacts'),
      t(
        'Yazılım sınırı yok. D1 ve Meta kotaları geçerli.',
        'No software cap. D1 and Meta quotas apply.',
      ),
      t('Paket ve aktif kişi sayısına bağlı.', 'Plan and active contact tiers.'),
    ],
    [
      'Webhook / n8n',
      'HMAC-SHA256 · n8n, Make, Zapier',
      t('Pakete bağlı harici istekler.', 'External requests on eligible plans.'),
    ],
    [
      'Telegram',
      t('Bot ile filtreli bildirim.', 'Filtered bot notifications.'),
      t('Kanal veya harici entegrasyon.', 'Channel or external integration.'),
    ],
    [
      'BYOK AI',
      'Gemini · OpenAI · Claude · Grok',
      t('ManyChat AI seçenekleri pakete bağlı.', 'Manychat AI depends on plan.'),
    ],
    [
      t('Bakım', 'Maintenance'),
      t('Kurulum ve güncellemeler sende.', 'You deploy and update the software.'),
      t('Platformu sağlayıcı işletir.', 'The provider operates the platform.'),
    ],
  ]
  return `<section id="compare" class="wrap section"><div class="eyebrow">${t('Karşılaştırma', 'Comparison')}</div><h2>DropDM <em>${t('ve', 'and')}</em> ManyChat</h2>
<table><thead><tr><th>${t('Özellik', 'Feature')}</th><th>DropDM</th><th>ManyChat</th></tr></thead><tbody>
${rows.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</tbody></table>
<div class="sources">${ext('https://manychat.com/pricing', t('ManyChat fiyatları', 'Manychat pricing'))}${ext('https://help.manychat.com/en/articles/17741893-is-manychat-a-meta-business-partner', 'ManyChat & Meta')}${ext('https://developers.cloudflare.com/workers/platform/limits/', 'Workers Free')}${ext('https://developers.cloudflare.com/d1/platform/pricing/', 'D1 Free')}</div>
<aside id="safety"><h3>${i('shield')}${t('Güvenlik ve Meta limitleri', 'Safety and Meta limits')}</h3>
<p>${t('Instagram’ın özel yanıt ve mesaj süresi kuralları, aynı Meta API’sini kullanan ManyChat için de geçerli. Plan kotaları ve hizmetlerin kendi güvenlik ayarları farklı olabilir. İlk özel mesaj tek başına 24 saatlik süreyi başlatmaz. Alıcının yanıtı veya hızlı yanıt düğmesine dokunması gerekir.', 'Meta’s Instagram private reply and messaging windows also apply to ManyChat when it uses the same API. Plan caps and security controls can differ. The initial private message alone does not open the 24-hour window. A reply or quick reply interaction is needed.')} ${ext('https://help.manychat.com/en/articles/17741897-instagram-post-and-reel-comments-trigger', 'ManyChat ↗')}</p><ol>
<li>${t('Bir gönderi veya Reels yorumu için 7 gün içinde tek özel yanıt gönderilebilir. Sonraki mesajlar alıcının yanıtından itibaren 24 saat içinde gönderilir. Uygulama ve profesyonel hesap başına saatlik 750 özel yanıt çağrısı sınırı gönderi ve Reels yorumları içindir. Spam ve şikâyetler hesap kısıtlamasıyla sonuçlanabilir.', 'One private reply is allowed within 7 days of a post or Reel comment. Follow-ups require a response and must arrive within 24 hours of it. The 750 calls per hour per app and professional account limit applies to private replies for posts and Reels. Spam and complaints may lead to restrictions.')} ${ext('https://developers.facebook.com/documentation/instagram-platform/private-replies', t('Yanıt kuralları', 'Reply rules'))} · ${ext('https://developers.facebook.com/docs/graph-api/overview/rate-limiting/', t('Kotalar', 'Rate limits'))}</li>
<li>${t('Güçlü bir yönetici parolası kullan. Erişim anahtarını ve App Secret değerini sadece kendi paneline gir. GitHub’a, sohbete veya ekran görüntüsüne koyma. Açığa çıkan bilgileri yenile.', 'Use a strong admin password. Enter the token and App Secret only in your private panel. Keep them out of GitHub, chats and screenshots. Rotate exposed credentials.')}</li>
<li>${t('Standart erişim, uygulamada rolü olan kişilerle testi destekler. Başka işletmelerin hesaplarını bağlamak için Live modu ve App Review üzerinden gerekli gelişmiş izinler gerekir. Meta işletme doğrulaması da isteyebilir.', 'Standard Access supports testing with app roles. Connecting other businesses requires Live mode and the relevant Advanced Access permissions through App Review. Meta may also require business verification.')} ${ext('https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/permissions', t('İzinler', 'Permissions'))}</li>
<li>${t('DropDM MIT lisansıyla garantisiz sunulur. İçerik, izinler ve kişisel veriler kendi kurulumunu yöneten kişinin sorumluluğundadır.', 'DropDM is provided under MIT without warranty. Operators are responsible for content, permissions and personal data in their deployments.')}</li></ol></aside></section>`
}
export function privacyText(lang) {
  const t = langs(lang)
  const part = readFileSync(new URL('./privacy.html', import.meta.url), 'utf8')
    .split('<article lang="' + lang + '">')[1]
    .split('</article>')[0]
  return (
    '<section class="wrap section policy"><a href="' +
    url(lang, false) +
    '">' +
    i('back') +
    t('Ana sayfa', 'Home') +
    '</a>' +
    part +
    ext('https://www.cloudflare.com/privacypolicy/', 'Cloudflare') +
    ' · ' +
    ext('https://www.instagram.com/hasanyahsi.dev/', '@hasanyahsi.dev') +
    '</section>'
  )
}
