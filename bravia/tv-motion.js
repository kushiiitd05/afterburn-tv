// Short, single-object motion. The TV redraws the whole screen for every moving frame, so: one thing at a
// time, nothing loops, nothing plays while keys come fast. Level: full, light (ring only) or off.
;(() => {
  const KEY = 'motion', LEVELS = ['full', 'light', 'off']
  const read = () => { try { return localStorage.getItem(KEY) } catch { return null } }
  let level = LEVELS.includes(read()) ? read() : matchMedia('(prefers-reduced-motion:reduce)').matches ? 'off' : 'full', lastKey = 0, fast = false
  const EASE = 'cubic-bezier(.2,.8,.2,1)'
  const play = (el, frames, duration) => level === 'full' && !fast && el ? el.animate(frames, {duration, easing: EASE}) : null
  window.motion = {
    get level() { return level },
    key() { const t = performance.now(); fast = t - lastKey < 220; lastKey = t },
    settle: pic => play(pic, [{scale: 1.03}, {scale: 1}], 160),
    travel(pic, from) {
      if (!pic || !from?.width) return null
      const to = pic.getBoundingClientRect()
      const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2
      return play(pic, [{translate: x + 'px ' + y + 'px', scale: from.height / to.height}, {translate: '0 0', scale: 1}], 200)
    },
    bump: by => play(document.getElementById('ring'), [{translate: '0 0'}, {translate: by * 9 + 'px 0'}, {translate: '0 0'}], 140),
    slide: (row, from, to) => play(row, [{transform: 'translateX(' + -from + 'px)'}, {transform: 'translateX(' + -to + 'px)'}], 170),
    press: el => play(el, [{scale: 1}, {scale: .97}, {scale: 1}], 90),
    next() { level = LEVELS[(LEVELS.indexOf(level) + 1) % 3]; try { localStorage.setItem(KEY, level) } catch {} return level }
  }
  const oldMove = window.tvMove
  window.tvMove = k => { motion.key(); return oldMove(k) }
  const oldPress = window.pressSelect
  window.pressSelect = () => { fast = false; const el = document.activeElement, r = oldPress(); if (el.isConnected && !modal.open) motion.press(el); return r }

  // A list grows out of the button that opened it. Rows arrive with it, not one by one.
  const oldSheet = sheet
  sheet = function (...a) {
    const was = modal.open, r = was ? null : document.activeElement.getBoundingClientRect()
    oldSheet(...a)
    if (was || !r?.width) return
    fast = false
    const m = modal.getBoundingClientRect()
    const x = (r.left + r.width / 2 - m.left - m.width / 2) * .3, y = (r.top + r.height / 2 - m.top - m.height / 2) * .3
    const move = play(modal, [{opacity: 0, transform: `translate(${x}px,${y}px) scale(.9)`}, {opacity: 1, transform: 'none'}], 200)
    if (move) { window.ringHold?.(true); move.finished.then(() => window.ringHold?.(false), () => window.ringHold?.(false)) }
  }

  // "Opening Spotify" while the other app starts.
  const chip = document.createElement('div')
  chip.id = 'chip'; chip.popover = 'manual'; chip.setAttribute('role', 'status')
  document.body.append(chip)
  let timer = 0
  const hide = () => { clearTimeout(timer); if (chip.matches(':popover-open')) chip.hidePopover() }
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[target="_blank"]')
    if (!a) return
    const name = a.classList.contains('spotify') ? 'Spotify' : a.querySelector('b')?.textContent || a.textContent
    hide()
    chip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg><span></span>'
    chip.lastChild.textContent = 'Opening ' + name.replace(/[↗→]/g, '').trim()
    chip.showPopover()
    fast = false
    play(chip.firstChild, [{scale: .4}, {scale: 1.15}, {scale: 1}], 220)
    timer = setTimeout(hide, 2200)
  })
  document.addEventListener('visibilitychange', hide)

  // Long link lists say where you are: "12 / 140".
  modal.addEventListener('focusin', e => {
    const list = e.target.closest('.srclist')
    let count = modal.querySelector('#count')
    if (!list) return count?.remove()
    if (!count) { count = document.createElement('div'); count.id = 'count'; modal.querySelector('h2').after(count) }
    const all = [...list.querySelectorAll('.option')]
    count.textContent = all.indexOf(e.target) + 1 + ' / ' + all.length
  })

  const oldConfig = config
  config = function (focus) {
    oldConfig(focus)
    modal.querySelector('[data-do="apply"]').insertAdjacentHTML('afterend', btn('motion', 'Motion: ' + level, 'dismiss'))
  }
  const oldExtra = extra
  extra = function (op, n, val) {
    if (op !== 'motion') return oldExtra(op, n, val)
    motion.next(); config(); modal.querySelector('[data-do="motion"]').focus(); return true
  }
})()
