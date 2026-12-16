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
  $('#lang').hash = /^#(features|examples|mcp|integrations|agent|help|setup|compare|safety)$/.test(hash)
    ? hash
    : ''
}
window.addEventListener('hashchange', langLink)
langLink()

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
  $('#copy').onclick = async () => {
    const field = $('#prompt')
    try {
      await navigator.clipboard.writeText(field.value)
      $('#copied').textContent = tr ? '✓ Kopyalandı' : '✓ Copied'
    } catch {
      field.focus()
      field.select()
      $('#copied').textContent = tr
        ? 'Metin seçildi. Kopyala komutunu kullan.'
        : 'Text selected. Use Copy.'
    }
  }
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
