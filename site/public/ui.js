const $ = (s) => document.querySelector(s)
const tr = document.documentElement.lang === 'tr'
const menu = $('#menu'),
  nav = $('#nav')
function expand(show) {
  nav.classList.toggle('open', show)
  menu.setAttribute('aria-expanded', String(show))
}
menu.onclick = () => expand(!nav.classList.contains('open'))
nav.onclick = () => expand(false)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') expand(false)
})
document.addEventListener('click', (e) => {
  if (!e.target.closest('header')) expand(false)
})
function langLink() {
  const hash = location.hash
  $('#lang').hash = /^#(features|examples|mcp|integrations|demo|setup|compare|safety)$/.test(hash)
    ? hash
    : ''
}
window.addEventListener('hashchange', langLink)
langLink()

if ($('#try')) {
  const key = $('#keyword'),
    reply = $('#message'),
    comment = $('#comment'),
    sample = $('#sample'),
    output = $('#response'),
    result = $('#result')
  const pub = $('#publicText'),
    quick = $('#quickText')
  const fold = (v) =>
    v.trim().normalize('NFC').toLocaleLowerCase('tr-TR').replaceAll('ı', 'i').replaceAll('i\u0307', 'i')
  function preview(sent) {
    const keyword = fold(key.value),
      text = fold(comment.value)
    const stopped = ['durdur', 'stop'].includes(text)
    const valid = !!(keyword && text && reply.value.trim())
    const matched = valid && !stopped && text.includes(keyword)
    sample.textContent = comment.value.trim() || '…'
    for (const [el, field] of [
      [$('#publicView'), pub],
      [$('#quickView'), quick],
    ]) {
      el.hidden = !matched || !field.value.trim()
      el.textContent = field.value.trim().replaceAll('{username}', 'deniz')
    }
    output.hidden = !matched
    output.textContent = matched ? reply.value.trim().replaceAll('{username}', 'deniz') : ''
    result.textContent = !valid
      ? tr
        ? 'Üç alanı da doldur.'
        : 'Complete all three fields.'
      : stopped
        ? tr
          ? 'DM’de STOP veya DURDUR otomasyonu durdurur.'
          : 'STOP or DURDUR in DMs stops automation.'
        : !matched
          ? tr
            ? 'Kelime eşleşmedi. Mesaj gönderilmez.'
            : 'No match. No message would be sent.'
          : sent
            ? tr
              ? '✓ Eşleşti. Demo tamamlandı. Gerçek DM gönderilmedi.'
              : '✓ Match! Simulation complete. No DM sent.'
            : tr
              ? 'Canlı önizleme · Gerçek DM gönderilmez.'
              : 'Live preview · No real messages.'
    if (sent && matched && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      output.animate(
        [
          { opacity: 0.15, transform: 'translateY(9px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 350 },
      )
  }
  let edited = false
  key.addEventListener('input', () => {
    if (!edited) comment.value = key.value.trim() ? key.value.trim() + ' 🙌' : ''
    preview(false)
  })
  comment.addEventListener('input', () => {
    edited = true
    preview(false)
  })
  for (const field of [reply, pub, quick]) field.addEventListener('input', () => preview(false))
  document.querySelectorAll('[data-key]').forEach(
    (link) =>
      (link.onclick = () => {
        edited = false
        key.value = link.dataset.key
        reply.value = link.dataset.dm
        quick.value = link.dataset.label
        comment.value = key.value + ' 🙌'
        pub.value = pub.defaultValue
        preview(false)
      }),
  )
  $('#try').onsubmit = (e) => {
    e.preventDefault()
    preview(true)
  }
  $('#reset').onclick = () => {
    edited = false
    for (const el of [key, reply, comment, pub, quick]) el.value = el.defaultValue
    preview(false)
  }
  preview(false)
  const modal = $('#lightbox')
  document.querySelectorAll('.shot').forEach(
    (button) =>
      (button.onclick = () => {
        const source = button.querySelector('img')
        modal.querySelector('img').src = source.src
        modal.querySelector('img').alt = source.alt
        modal.showModal()
      }),
  )
  modal.onclick = (e) => {
    if (e.target === modal || e.target.closest('button')) modal.close()
  }
  document.querySelectorAll('.steps details').forEach(
    (d) =>
      (d.ontoggle = () => {
        if (d.open && d.getBoundingClientRect().top < 0) d.scrollIntoView({ block: 'start' })
      }),
  )
}
