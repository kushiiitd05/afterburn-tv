// "Where to watch" opens a sliding row of the services that fit the page. The highlight stays put and the row
// moves under it, so only one strip of the screen changes. The personal source list is the last card.
;(() => {
  const NAVY = '#1b2a5c', RED = '#a3121b'
  const PLACE = {
    netflix: q => ['Netflix', 'https://www.netflix.com/search?q=' + q, RED, 'Opens the app'],
    prime: q => ['Prime Video', 'https://www.primevideo.com/search/ref=atv_nb_sr?phrase=' + q, '#1a5f8f', 'Opens the app'],
    hotstar: () => ['Hotstar', 'https://www.hotstar.com/in/explore', '#3a2a8c', 'Opens its search page'],
    sony: q => ['SonyLIV', 'https://www.sonyliv.com/search/' + q, '#2d2f73', 'Opens the app'],
    apple: q => ['Apple TV', 'https://tv.apple.com/search?term=' + q, '#3b3b42', 'Opens its search page'],
    youtube: q => ['YouTube', 'https://www.youtube.com/results?search_query=' + q, '#b3201c'],
    justwatch: q => ['JustWatch', 'https://www.justwatch.com/in/search?q=' + q, '#8a6a00', 'See which apps have it']
  }
  const pick = (names, q) => names.map(n => PLACE[n](enc(q)))
  function places() {
    const {type, i, mode} = state
    if (type === 'Movies') {
      const list = pick(['justwatch', 'netflix', 'prime', 'hotstar', 'sony', 'apple', 'youtube'], films[i].title)
      if (i === 0) list[5] = ['Apple TV', 'https://tv.apple.com/movie/f1-the-movie/umc.cmc.3t6dvnnr87zwd4wmvpdx5came', '#3b3b42', 'Film page']
      list[6] = ['YouTube', yt(films[i].title + ' ' + films[i].year + ' trailer'), '#b3201c', 'Trailer']
      return list
    }
    if (type === 'Anime') {
      const rest = [...pick(['justwatch', 'prime', 'hotstar'], books[i].title), ['YouTube', yt(books[i].title + (mode ? ' live action' : ' anime') + ' trailer'), '#b3201c', 'Trailer']]
      return mode ? [['Netflix', 'https://www.netflix.com/title/80217863', RED, 'Series page'], rest[0], rest[3]]
        : [['Crunchyroll', 'https://www.crunchyroll.com/series/' + (i ? 'G63K98PZ6/one-punch-man' : 'GRMG8ZQZR/one-piece'), '#c05a12', 'Series page'], ...pick(['netflix'], books[i].title), ...rest]
    }
    if (type === 'Manga') return [['VIZ', 'https://www.viz.com/search?search=' + enc(books[i].title), RED, 'Official volumes'], ['MANGA Plus', 'https://mangaplus.shueisha.co.jp/', '#b3401e', 'Newest chapters']]
    if (type === 'Read') return [...(i === 0 ? [['Yen Press', 'https://yenpress.com/series/solo-leveling-comic', '#3a3f8f', 'Official volumes'], ['Tapas', 'https://tapas.io/series/solo-leveling-comic/info', '#8a5a00', 'Official chapters']] : []), ...(i === 1 ? [['Marvel', 'https://www.marvel.com/search?query=' + enc('ultimate fallout') + '&content_type=comics', RED, 'Opens its search page']] : []), ...(i === 2 ? [['WEBTOON', 'https://www.webtoons.com/en/fantasy/tower-of-god/list?title_no=95', '#0f7a45', 'Series page']] : [])]
    if (type === 'Music') {
      const q = enc(target.query), t = tracks[i]
      return [['Spotify', sp(t), '#157a3c', t.id ? 'Opens this song' : 'Search'], ['YouTube Music', 'https://music.youtube.com/search?q=' + q, '#a3121b'], ['Apple Music', 'https://music.apple.com/in/search?term=' + q, '#a02a4a'], ['YouTube', yt(target.query), '#b3201c', 'Videos']]
    }
    if (type === 'Play') {
      const q = enc(target.title)
      return [['PlayStation Store', 'https://store.playstation.com/en-in/search/' + q, '#1a4fa0', 'Price and editions'], ['YouTube', yt(target.title + ' trailer'), '#b3201c', 'Trailers']]
    }
    if (type === 'Found') return [...pick(['justwatch', 'netflix', 'prime', 'hotstar', 'sony', 'apple'], target.title), ['YouTube', yt(target.query + ' trailer'), '#b3201c', 'Trailer']]
    const q = enc(target.query.replace(/ (live|replay)$/, ' highlights'))
    const video = ['YouTube', PLACE.youtube(q)[1], '#b3201c', 'Highlights, may show scores']
    if (type === 'NBA') return [['NBA League Pass', 'https://www.nba.com/watch/league-pass-stream', NAVY, 'Games and replays'], video, ['NBA schedule', 'https://www.nba.com/schedule', '#8f2230', 'May show scores']]
    const now = new Date(), season = now.getFullYear() + (now.getMonth() === 11 ? 1 : 0)
    return [['F1 TV', 'https://f1tv.formula1.com/', RED, 'Check it covers India'], ['FanCode', 'https://www.fancode.com/formula1', '#b04a12', 'Sells F1 TV in India'], video, ['F1 calendar', 'https://www.formula1.com/en/racing/' + season, NAVY, 'May show results']]
  }

  const oldWhere = where
  where = function () {
    if (!['Movies', 'Anime', 'Manga', 'Read', 'NBA', 'F1', 'Music', 'Play', 'Found'].includes(state.type)) return oldWhere()
    const cards = places().map(([name, url, color, note]) => {
      const mine = items.has(name) // "items" holds the services ticked in My services
      return link(url, name, '', 'place').replace('class="place"', 'class="place" style="background:' + color + '"').replace('</a>', '<span>' + (note || 'Search') + (mine ? ', you have it' : '') + '</span></a>')
    })
    const verb = {Manga: 'Read ', Read: 'Read ', Music: 'Play ', Play: 'Get '}[state.type] || 'Watch ', watch = verb === 'Watch '
    sheet(verb + (target.title || '').split(' · ')[0], '<div class="places"><div class="slide">' + cards.join('') +
      (!watch ? '' : '<button class="place" data-do="findapps"><b>TV apps</b><span>Pick an installed app</span></button>') +
      (['Music', 'Play', 'Found'].includes(state.type) ? '' : '<button class="place" data-do="moresources"><b>My sources</b><span>Your own list</span></button>') + '</div></div>')
    modal.classList.add('strip')
    layer = 'places'
    modal.querySelector('.place').focus({preventScroll: true})
    if (window.motion?.level !== 'full') window.ringHold?.(false) // no opening move to wait for: place the ring on the final layout
  }
  modal.addEventListener('close', () => { if (!modal.open) modal.classList.remove('strip') }) // may already be open again
  const strip = sheet
  sheet = function (...a) { modal.classList.remove('strip'); return strip(...a) }

  let shift = 0
  function slide(card) {
    const box = card.closest('.places'), row = box.firstElementChild
    const pad = parseFloat(getComputedStyle(box).paddingLeft), max = Math.max(0, row.offsetWidth + 2 * pad - box.clientWidth), before = shift
    shift = Math.min(max, Math.max(0, card.offsetLeft - card.offsetWidth * 1.1)) // keep one card in view on the left
    row.style.transform = 'translateX(' + -shift + 'px)'
    card.focus({preventScroll: true})
    if (before !== shift) window.motion?.slide(row, before, shift)
  }
  const oldExtra = extra
  extra = function (op, n, val) {
    if (op !== 'moresources') return oldExtra(op, n, val)
    oldWhere(); return true
  }
  const oldMove = window.tvMove
  window.tvMove = k => {
    const card = modal.open && document.activeElement.closest('.place')
    if (!card) return oldMove(k)
    window.motion?.key()
    const next = k === 22 ? card.nextElementSibling : k === 21 ? card.previousElementSibling : null
    if (next) slide(next)
    else if (k > 20) window.motion?.bump(k === 22 ? 1 : -1)
    return !!next
  }
  new MutationObserver(() => { if (!modal.querySelector('.places')) shift = 0 }).observe(modal, {childList: true})
})()
