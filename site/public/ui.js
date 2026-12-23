const $ = (s) => document.querySelector(s)
const tr = document.documentElement.lang === 'tr'
const badge = $('.hunt-badge img')
if (badge) {
  const showLink = () => badge.replaceWith(badge.alt)
  if (badge.complete && !badge.naturalWidth) showLink()
  else badge.addEventListener('error', showLink, { once: true })
}
const menu = $('#menu'),
  nav = $('#nav')
function expand(show) {
  nav.classList.toggle('open', show)
  menu.setAttribute('aria-expanded', String(show))
  if (show) nav.querySelector('a').focus({ preventScroll: true })
}
menu.onclick = () => expand(!nav.classList.contains('open'))
nav.onclick = () => expand(false)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    expand(false)
    menu.focus({ preventScroll: true })
  }
})
nav.addEventListener('focusout', (e) => {
  if (e.relatedTarget && !nav.contains(e.relatedTarget) && e.relatedTarget !== menu)
    expand(false)
})
document.addEventListener('click', (e) => {
  if (!e.target.closest('header')) expand(false)
})
function langLink() {
  const hash = location.hash
  $('#lang').hash = /^#(reels|panel|editor|inbox|queue|overview|updates|features|examples|capacity|mcp|integrations|n8n|make|zapier|telegram|sheets|byok-(gemini|openai|claude|grok)|agent|help|setup|compare|safety)$/.test(hash)
    ? hash
    : ''
}
window.addEventListener('hashchange', langLink)
langLink()

if ($('#panel')) {
  const choices = [...document.querySelectorAll('[data-screen]')]
  function showScreen(id) {
    for (const el of choices) {
      const active = el.dataset.screen === id
      el.setAttribute('aria-pressed', String(active))
      document.getElementById(el.getAttribute('aria-controls')).hidden = !active
      document.querySelector('[data-description="' + el.dataset.screen + '"]').hidden = !active
    }
  }
  function reveal() {
    const id = location.hash.slice(1)
    if (id === 'panel') showScreen('inbox')
    else if (choices.some(el => el.dataset.screen === id)) {
      showScreen(id)
      $('#panel').scrollIntoView()
    }
  }
  for (const el of choices) el.onclick = () => {
    showScreen(el.dataset.screen)
    history.replaceState(null, '', '#' + el.dataset.screen)
    langLink()
  }
  window.addEventListener('hashchange', reveal)
  reveal()
}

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
    const writes = Math.ceil(12 * (comments - first) + 31 * (first - second) + 65 * second)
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
  const zoom = modal.querySelector('.zoom-control')
  const setZoom = active => {
    modal.classList.toggle('enlarged', active)
    zoom.textContent = active ? '−' : '+'
    zoom.setAttribute('aria-pressed', String(active))
    zoom.setAttribute('aria-label', active ? (tr ? 'Uzaklaştır' : 'Zoom out') : (tr ? 'Yakınlaştır' : 'Zoom in'))
    modal.querySelector('.image-scroll').scrollTo(0,0)
  }
  document.querySelectorAll('.shot, .panel-zoom').forEach(
    (button) =>
      (button.onclick = () => {
        const source = button.querySelector('img')
        modal.querySelector('img').src = source.src
        modal.querySelector('img').alt = source.alt
        modal.showModal()
        setZoom(false)
      }),
  )
  modal.onclick = (e) => {
    if (e.target === zoom || e.target.matches('img')) setZoom(!modal.classList.contains('enlarged'))
    else if (e.target === modal || e.target.closest('button')) modal.close()
  }
  document.querySelectorAll('.steps details').forEach(
    (d) =>
      (d.ontoggle = () => {
        if (d.open && d.getBoundingClientRect().top < 0) d.scrollIntoView({ block: 'start' })
      }),
  )
}
