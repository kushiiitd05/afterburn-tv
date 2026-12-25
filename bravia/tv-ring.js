// One focus ring for every page. It is a single permanent layer that only moves (transform), so a
// D-pad step costs no layer set-up. Every moving frame redraws the whole screen on this TV (even a black
// page drops about 20%), so the glide is short and nothing else moves with it.
;(() => {
  const ring = document.createElement('div')
  ring.id = 'ring'
  ring.setAttribute('aria-hidden', 'true')
  ring.popover = 'manual' // top layer: also visible above an open sheet
  document.body.append(ring)
  const dialog = document.querySelector('dialog')
  let held = false, target = null, anim = null, last = null, wasOpen = false, lastStep = 0

  const focused = () => {
    const el = document.activeElement
    return el && el !== document.body && el.matches('button,a,input') ? el : null
  }
  function place(glide) {
    if (!target?.isConnected) return hide()
    if (held) return hide() // a sheet is still opening under it
    if (window.ringJump || window.motion?.level === 'off') glide = false
    window.ringJump = false
    const r = target.getBoundingClientRect()
    if (!r.width) return hide()
    const open = !!dialog?.open
    if (open !== wasOpen && ring.matches(':popover-open')) ring.hidePopover() // re-stack over the sheet
    if (!ring.matches(':popover-open')) { ring.showPopover(); glide = glide && open === wasOpen && last }
    wasOpen = open
    const next = {x: r.left, y: r.top, w: r.width, h: r.height}
    if (last && next.x === last.x && next.y === last.y && next.w === last.w && next.h === last.h) return
    // Held key or quick presses: jump. One frame per step, nothing dropped.
    const quick = performance.now() - lastStep < 220
    if (glide) lastStep = performance.now()
    glide = glide && !quick
    // Where the ring is right now, so a new press redirects it mid-flight.
    const now = glide && last ? ring.getBoundingClientRect() : null
    anim?.cancel()
    const to = `translate(${next.x}px,${next.y}px)`
    ring.style.width = next.w + 'px'
    ring.style.height = next.h + 'px'
    ring.style.transform = to
    if (now?.width) anim = ring.animate(
      [{transform: `translate(${now.left}px,${now.top}px) scale(${now.width / next.w},${now.height / next.h})`}, {transform: to}],
      {duration: 120, easing: 'cubic-bezier(.2,.8,.2,1)'})
    last = next
  }
  function hide() {
    if (ring.matches(':popover-open')) ring.hidePopover()
    last = null
  }
  function follow(glide = true) {
    const el = focused()
    const own = el?.closest('.library') // tilted covers draw their own outline
    if (!el || own) { target = null; return hide() }
    target = el
    place(glide)
  }
  document.addEventListener('focusin', () => follow())
  document.addEventListener('focusout', () => requestAnimationFrame(() => { if (!focused()) follow() }))
  document.addEventListener('animationend', () => target && place(false))
  document.addEventListener('scroll', () => target && place(false), true)
  window.addEventListener('resize', () => target && place(false))
  dialog?.addEventListener('close', () => requestAnimationFrame(() => follow(false)))
  window.ringHold = on => { held = on; on ? hide() : follow(false) }
  follow(false)
})()
