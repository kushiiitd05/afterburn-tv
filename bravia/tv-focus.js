// TV-only navigation. Load after tv-find.js so the existing actions still run.
;(() => {
  function focusResult(id) {
    const wanted = id != null && modal.querySelector('[data-do="choose:' + id + '"]')
    const first = modal.querySelector('.allrow button')
    const filter = modal.querySelector('[data-do="list:' + filterIndex + '"]')
    const target = wanted || first || filter
    if (target) {
      target.focus({preventScroll: true})
      target.scrollIntoView({block: 'nearest', inline: 'nearest'})
    }
  }

  let folderFocus='',siteFocus=''
  const previousExtra = extra
  extra = function (op, n, val) {
    if(op==='folder')folderFocus='folder:'+n
    if(op==='folderSites')siteFocus='folderSites:'+val
    const choice = op === 'choose' && layer === 'list'
    const handled = previousExtra(op, n, val)
    if (choice) {
      // go() just pushed the parent film. Keep each nested list with its parent.
      const parent = historyStack.at(-1)
      if (parent) parent.list = {filterIndex, offset, id: n}
    } else if (layer === 'list' && ['pool', 'list', 'nextset'].includes(op)) {
      focusResult()
    }
    return handled
  }

  const previousBack = back
  back = function () {
    const list = !modal.open && historyStack.at(-1)?.list
    const restore=modal.open&&(layer==='group'?folderFocus:layer==='dirsites'?siteFocus:'')
    previousBack()
    if(restore)modal.querySelector('[data-do="'+restore+'"]')?.focus()
    if (!list) return
    filterIndex = list.filterIndex
    offset = list.offset
    listPool()
    // Liking the detail title can reorder the parent list while it is closed.
    if (!modal.querySelector('[data-do="choose:' + list.id + '"]')) {
      const filter = filterIndex ? modal.querySelector('.buttons .active')?.textContent : 'all'
      const index = pool(films[state.i], filter).findIndex(row => row.f.i === list.id)
      if (index >= 0) {
        offset = Math.floor(index / 5) * 5
        listPool()
      }
    }
    focusResult(list.id)
  }

  // A tilted cover or a shorter last tile must not turn Up/Down into Left/Right.
  const previousMove = move
  move = function (key) {
    const current = document.activeElement
    if(modal.open&&key==='ArrowDown'&&current.matches('[data-do^="onlinepick:"]')&&
       current===[...modal.querySelectorAll('[data-do^="onlinepick:"]')].at(-1)){
      const next=modal.querySelector('[data-do="nextonline"]')
      if(next){next.focus();return}
    }
    const rail = current.closest('.library, .rail, .channels')
    if (modal.open || !rail || (key !== 'ArrowUp' && key !== 'ArrowDown')) {
      return previousMove(key)
    }
    if (key === 'ArrowDown') {
      if (rail.matches('.library')) main.querySelector('.words .first')?.focus({preventScroll: true})
      return
    }
    const from = current.getBoundingClientRect()
    const candidates = rail.matches('.library') ? '#ui header' : 'main'
    let best, cost = Infinity
    for (const el of document.querySelectorAll(candidates + ' :is(button:enabled, a[href])')) {
      if (rail.contains(el)) continue
      const r = el.getBoundingClientRect()
      if (!r.width || r.bottom > from.top) continue
      const distance = from.top - r.bottom + Math.abs(from.left + from.width / 2 - r.left - r.width / 2)
      if (distance < cost) { best = el; cost = distance }
    }
    best?.focus({preventScroll: true})
  }
})()
