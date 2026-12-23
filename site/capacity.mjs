export function capacity(t, ext) {
  const slider = (id, title, value, max, step, unit = '') =>
    `<label for="${id}">${title}<b id="${id}-value">${value}${unit}</b></label>
    <input type="range" id="${id}" min="0" max="${max}" step="${step}" value="${value}">`
  return `<section id="capacity" class="wrap section">
  <div class="eyebrow">Cloudflare Free · 23.12.2026</div>
  <h2>${t('Ücretsiz kota <em>ne kadar yeter?</em>', 'How far does the <em>free tier go?</em>')}</h2>
  <p class="intro-text">${t(
    'Günde 1.000 yorumdan 300’ü ilk DM’i tetikler ve 150 kişi düğmeye basarsa 30 günde yaklaşık 13.500 DM gerekir. Kendi trafiğini aşağıda dene.',
    'If 300 of 1,000 daily comments start a flow and 150 people tap the button, expect demand for about 13,500 DMs over 30 days. Try your own numbers.',
  )}</p>
  <div class="estimate">
    <div>
      ${slider('volume', t('Günlük yorum', 'Daily comments'), 1000, 10000, 50)}
      ${slider('matched', t('Yeni akış başlatan yorum oranı', 'Comments starting a new flow'), 30, 100, 1, '%')}
      ${slider('taps', t('İkinci DM alanların oranı', 'Flows with a second DM'), 50, 100, 1, '%')}
      <small>${t('Tek mesaj gönderiyorsan son değeri sıfıra indir. Aynı kişiye tekrar gönderilmeyen yorumları eşleşme oranına katma.', 'Set the last slider to zero for a single DM. Exclude suppressed duplicates from the match rate.')}</small>
    </div>
    <div aria-live="polite" aria-atomic="true">
      <b>${t('30 günlük tahmini mesaj ihtiyacı', 'Estimated demand over 30 days')}</b>
      <strong id="dm-count">${t('13.500', '13,500')} DM</strong>
      <p id="flow-count"></p>
      <p id="usage-count"></p>
      <small id="capacity-note"></small>
    </div>
  </div>
  <p>${t(
    'Hesap başına her gün 100.000 Worker isteği, 5 milyon D1 satır okuma ve 100.000 satır yazma hakkı var. D1 depolama sınırı veritabanı başına 500 MB, hesapta toplam 5 GB. Her Worker isteği için işlemci süresi 10 ms.',
    'Daily account limits are 100,000 Worker requests, 5 million D1 rows read and 100,000 rows written. D1 storage is limited to 500 MB per database and 5 GB per account. Worker CPU time is limited to 10 ms per request.',
  )}</p>
  <p>${t(
    'Günlük kotalar Türkiye saatiyle 03.00’te yenilenir. Kullanılmayan hak devretmez. Sınır aşılırsa işlemler durabilir. Depolama günlük yenilenmez. Meta sınırları ayrıca geçerlidir. Harici servisler ücretli olabilir.',
    'Daily quotas reset at 00:00 UTC with no rollover. Requests may fail when a limit is reached. Storage does not reset. Meta limits apply separately. External services may charge fees.',
  )}</p>
  <details><summary>${t('Nasıl hesapladık?', 'How did we estimate this?')}<b>+</b></summary>
  <p>${t(
    'DropDM v0.7.0 sürümünü iki aktif kuralla, küçük bir yerel D1 veritabanında, her senaryoda 10 yeni kullanıcıyla ölçtük. Meta yanıtlarını simüle ettik. Yorum başına bir webhook varsaydık. Eşleşmeyen yorum ortalama 12, tek DM 31, düğme ve ikinci DM dahil tamamlanan akış toplam 65 satır yazdı. Günlük değerleri 30 ile çarptık.',
    'We tested DropDM v0.7.0 with two active rules, a small local D1 database, 10 new users per scenario and simulated Meta responses. We assumed one webhook per comment. An unmatched comment averaged 12 row writes, a single DM 31 and a completed two-DM flow including a tap 65 in total. We multiplied daily volumes by 30.',
  )}</p>
  <p>${t(
    'Yazma kotasının yarısını ayırdığın örnekte, başka yorum yoksa günde yaklaşık 1.610 tek mesajlı veya 760 çift mesajlı akış planlayabilirsin. Bu payı örnek olarak seçtik. Gerçek kapasiteyi panel okumaları, ek webhook’lar, diğer projeler, yoğun saatler ve veritabanı boyutu düşürebilir. Gecikmeli mesajlar ve hatırlatmalar dakikalık sorgu bütçesine göre işlenir. Bekleyen webhook olayları 15 dakika içinde başlayamazsa incelemeye ayrılır. Dakikalık sayaç kaydı günde yaklaşık 1.440 ek yazma kullanır. Gerçek tüketimi Cloudflare panelinden izle.',
    'With half the write quota allocated and no other comments, that is roughly 1,610 single-DM or 760 two-DM flows per day. This allocation is illustrative. Dashboard reads, extra webhooks, other projects, peak traffic and database size can lower capacity. Delayed jobs and reminders share the minute’s query budget. Webhook jobs that cannot start within 15 minutes go to review. The per-minute counter adds about 1,440 daily writes. Check actual usage in Cloudflare.',
  )}</p></details>
  <div class="sources">
    ${ext('https://developers.cloudflare.com/workers/platform/limits/', 'Workers Free')}
    ${ext('https://developers.cloudflare.com/d1/platform/pricing/', 'D1 Free')}
    ${ext('https://developers.cloudflare.com/d1/platform/limits/', t('D1 sınırları', 'D1 limits'))}
    ${ext('https://github.com/hasanyahsitr/dropdm/blob/main/tests/capacity.mjs', t('Ölçüm kodu', 'Benchmark code'))}
  </div></section>`
}
