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
  $('#lang').hash = /^#(features|examples|capacity|mcp|integrations|n8n|make|zapier|telegram|sheets|byok-(gemini|openai|claude|grok)|agent|help|setup|compare|safety)$/.test(hash)
    ? hash
    : ''
}
window.addEventListener('hashchange', langLink)
langLink()

if ($('#capacity')) {
  const fmt = new Intl.NumberFormat(tr ? 'tr-TR' : 'en-US', { maximumFractionDigits: 1 })
  const num = fmt.format
  const pct = (n) => tr ? '%' + num(n) : num(n) + '%'
  function estimate() {
    const comments = $('#volume').valueAsNumber
    const match = $('#matched').valueAsNumber
    const taps = $('#taps').valueAsNumber
    $('#volume-value').textContent = num(comments)
    $('#matched-value').textContent = pct(match)
    $('#taps-value').textContent = pct(taps)
    const first = comments * match / 100
    const second = first * taps / 100
    const writes = Math.ceil(5 * (comments - first) + 24 * (first - second) + 51 * second)
    const daily = num(first + second)
    const flows = num(Math.round(first * 30))
    $('#dm-count').textContent = num(Math.round((first + second) * 30)) + ' DM'
    $('#flow-count').textContent = tr
      ? `Günde ${daily} DM · 30 günde ${flows} akış`
      : `${daily} DMs per day · ${flows} flows over 30 days`
    $('#usage-count').textContent = tr
      ? `Günlük D1 yazma ihtiyacı yaklaşık ${num(writes)} satır (kotanın ${pct(writes / 1000)} kadarı).`
      : `About ${num(writes)} rows written per day, or ${pct(writes / 1000)} of the daily D1 write allowance.`
    const note = $('#capacity-note')
    note.classList.toggle('limit', writes >= 100000)
    note.textContent = writes >= 100000
      ? (tr ? 'Yazma kotası doluyor. Bu hacimde ücretsiz planda gönderimler durabilir.' : 'Write limit reached. Delivery may stop at this volume on the free plan.')
      : (tr ? 'Yalnızca yorum akışlarının tahmini yazma yükü. Gönderim garantisi yoktur.' : 'Only the estimated write load from comment flows. Delivery is not guaranteed.')
  }
  $('#capacity').addEventListener('input', estimate)
  estimate()
}

if ($('#setup')) {
  const tabs = [...document.querySelectorAll('[role="tab"]')]
  function select(id) {
    for (const tab of tabs) {
      const active = tab.getAttribute('aria-controls') === id
      tab.setAttribute('aria-selected', String(active))
      tab.tabIndex = active ? 0 : -1
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active
    }
    $('#lang').hash = id === 'self' ? 'setup' : id
  }
  function pick(tab) {
    const id = tab.getAttribute('aria-controls')
    history.replaceState(null, '', '#' + (id === 'self' ? 'setup' : id))
    select(id)
  }
  for (const [n, tab] of tabs.entries()) {
    tab.onclick = () => pick(tab)
    tab.onkeydown = (e) => {
      const next = { ArrowLeft: (n + 2) % 3, ArrowRight: (n + 1) % 3, Home: 0, End: 2 }[e.key]
      if (next === undefined) return
      e.preventDefault()
      tabs[next].focus()
      pick(tabs[next])
    }
  }
  const route = () => {
    const name = location.hash.slice(1)
    if (['agent', 'help', 'setup'].includes(name)) {
      select(name === 'setup' ? 'self' : name)
      if (name !== 'setup') $('#setup').scrollIntoView()
    }
  }
  window.addEventListener('hashchange', route)
  route()
  async function copyGuide(field,status) {
    try {
      await navigator.clipboard.writeText(field.value)
      status.textContent = tr ? '✓ Kopyalandı' : '✓ Copied'
    } catch {
      field.focus()
      field.select()
      status.textContent = tr
        ? 'Metin seçildi. Kopyala komutunu kullan.'
        : 'Text selected. Use Copy.'
    }
  }
  $('#copy').onclick = () => copyGuide($('#prompt'),$('#copied'))
  for (const button of document.querySelectorAll('[data-copy]')) {
    button.onclick = () => copyGuide(document.getElementById(button.dataset.copy),button.nextElementSibling)
  }
  function openConnection() {
    const target = document.getElementById(location.hash.slice(1))
    if (target?.matches('details[name="services"]')) {
      target.open = true
      target.scrollIntoView()
    }
  }
  window.addEventListener('hashchange',openConnection)
  openConnection()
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
