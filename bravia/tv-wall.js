// The "Spines" layout: every collection stands side by side and the one you are on opens up.
// Left/Right changes spine, Up/Down walks the buttons of the open one. Home lives in this same document,
// so moving between Home and a section never reloads a page.
;(() => {
  const FILM = ['#27394a','#7d1f1f','#1d4e6b','#8a6a00','#8c2a20','#1f5fa8','#5b2a86','#8a2348','#9b4a26','#334886','#2b6f94','#0f695c','#2d5a3d','#34406e','#b3401e','#a3262f','#a85a00','#3b4aa0']
  const VOLUMES = ['#1f7a5a','#a3541d','#8c2b45','#8a5a00','#7a2418','#1d5a7a']
  const READ = [['Solo Leveling','solo','Chugong and DUBU, volume 1','Manhwa','#3a3f8f'],['Ultimate Fallout','comic','Marvel, 2011, issue 4','Comics','#8a2348'],['Tower of God','tower','SIU, volume 1','Manhwa','#2d6a4f']]

  const TEAM = {Hawks:'#a8232f',Celtics:'#0b6b3a',Nets:'#3a3a40',Hornets:'#1d6f7d',Bulls:'#a81e36',Cavaliers:'#6f263d',Mavericks:'#0b57a4',Nuggets:'#1d3a66',Pistons:'#1d428a',Warriors:'#1d428a',Rockets:'#a31d38',Pacers:'#17305e',Clippers:'#a8213c',Lakers:'#552583',Grizzlies:'#46618f',Heat:'#98002e',Bucks:'#15502e',Timberwolves:'#1c3a5c',Pelicans:'#1a2f55',Knicks:'#1b5fae',Thunder:'#0b6fb0',Magic:'#0b66ab','76ers':'#0b5aa8',Suns:'#4a2a78','Trail Blazers':'#a52a30',Kings:'#5a2d81',Spurs:'#4a4f54',Raptors:'#a01f3a',Jazz:'#3a2a78',Wizards:'#1a3a68'}
  const SESSION = ['#1b2a5c', '#7d1f1f', '#1f5f4a', '#5b2a86', '#8a5a00', '#1d5a7a', '#8c2b45', '#34406e']
  const TOPIC = ['#1b2a5c', '#8f2230', '#c04a22', '#0c6b8f', '#5b2a86']
  const GAMES = [["Marvel's Spider-Man 2", 'spider-man-case.png', 1, '#8f1f2b'], ['Ghost of Tsushima', 'ghost-case.png', 0, '#34434a'], ['Gran Turismo 7', 'gt7-case.png', 1, '#1f4f8f'], ['God of War Ragnarök', 'gow-case.png', 1, '#3f5a6b'], ['Tekken', 'tekken.jpg', -1, '#7a2f1d']]
  let wantReplay = '' // asked for replays before the schedule arrived

  const sportLine = (kind, fallback) => {
    const rows = spRows(kind)
    if (!rows) return fallback
    const next = rows.find(r => !r[3].replay)
    if (!next) return 'Last up: ' + safe(rows[0][0]) + '. Result hidden until you ask.'
    return (next[1] === 'Live now' ? 'On now: ' : 'Next: ') + safe(next[0]) + (next[1] === 'Live now' ? '' : ', ' + next[2]) + '.'
  }
  const worlds = [
    {name: 'Formula 1', color: '#1b2a5c', photo: base + 'rb19.jpg', at: '76% 60%', sport: 'F1',
      text: () => sportLine('F1', 'Race times, replays and the podium. Results stay hidden.'), acts: [['go:F1', 'Open Formula 1'], ['replays:F1', 'Replays']]},
    {name: 'NBA', color: '#8f2230', photo: base + 'curry-shot.jpg', at: '60% 50%', sport: 'NBA',
      text: () => sportLine('NBA', 'Games in your local time. Scores stay hidden.'), acts: [['go:NBA', 'Open NBA'], ['replays:NBA', 'Replays']]},
    {name: 'Music', color: '#c04a22', art: base + 'un-verano-sin-ti.jpg', square: true,
      text: () => 'Your records, with Spotify one press away.', acts: [['go:Music', 'Open music'], ['go:YouTube-2', 'Music videos']]},
    {name: 'Movies', color: '#5b2a86', art: base + 'spider-verse.jpg',
      text: () => films.length + ' films, each with others like it.', acts: [['go:Movies', 'Open movies'], ['config', 'My services']]},
    {name: 'Manga', color: '#1f7a5a', art: base + 'one-punch-man.jpg',
      text: () => 'Volumes, manhwa and comics.', acts: [['go:Manga', 'Open manga'], ['go:Read-1', 'Comics']]},
    {name: 'Anime', color: '#0c6b8f', art: 'art/op-anime.jpg',
      text: () => 'One Piece and One-Punch Man.', acts: [['go:Anime', 'Open anime'], ['go:YouTube-3', 'Trailers']]},
    {name: 'Play', color: '#2457c5', art: 'art/ps5.png', bare: true,
      text: () => 'PS4 and PS5 on your HDMI ports.', acts: [['go:Play-1', 'Open PS5'], ['go:Play-2', 'Game shelf']]}
  ]

  // A set stays put while you walk along it; it is rebuilt when you land on something outside it.
  let filmSet = [], trackSet = [], trackSet2 = [], trackMode = false, before = 0
  function filmsAround(i) {
    if (!filmSet.includes(i)) {
      const all = pool(films[i], 'all')
      filmSet = [...new Set([i, ...topFive(films[i], all).map(x => x.f.i), ...all.map(x => x.f.i)])].slice(0, 8)
    }
    return filmSet
  }
  function tracksAround(i) {
    if (recentsMode && recent.length) { trackMode = true; return trackSet2 = recent.slice(0, 8) }
    if (trackMode || !trackSet.includes(i)) trackSet = [...new Set([i, ...fiveTracks(i), ...tracks.keys()])].slice(0, 8)
    trackMode = false
    return trackSet
  }

  const walls = {
    Home: () => worlds.map((w, i) => ({...w, state: ['Home', i, 0], target: {title: ''}})),
    Movies: () => filmsAround(state.i).map(i => {
      const f = films[i]
      return {name: f.title, color: FILM[i % FILM.length], art: f.art, state: ['Movies', i, 0],
        target: {title: f.title, query: f.title + ' (' + f.year + ')', group: 'Movies'},
        text: () => f.year + '. ' + f.cast.replace(' · ', ', ') + '. IMDb ' + evidence[i].rating.toFixed(1),
        acts: [['where', 'Where to watch'], ['like', liked.has(i) ? 'Liked ♥' : 'Like'], ['similar', 'More like this'], ['pool', 'All films']]}
    }),
    Music: () => tracksAround(state.i).map(i => {
      const t = tracks[i]
      return {name: t.name, color: t.color, art: t.art, square: true, state: ['Music', i, 0],
        target: {title: t.name, query: t.artist + ' ' + t.name, service: 'Spotify'},
        text: () => (recentsMode ? '<b class="where">Your recent songs, ' + (trackSet2.indexOf(i) + 1) + ' of ' + trackSet2.length + '</b>' : '') + t.artist + '. ' + t.album + ', ' + t.year,
        first: '<a class="spotify first" href="' + sp(t) + '" target="_blank" rel="noopener noreferrer" data-track="' + i + '">' + (t.id ? 'Play on Spotify' : 'Find on Spotify') + '</a>',
        acts: [['where', 'All links'], ['playlist', 'Playlist'], ['recent', recentsMode ? 'Back to all songs' : 'Recent songs']]}
    }),
    Anime: () => [[0, 0], [1, 0], [0, 1]].map(([i, m]) => {
      const b = books[i], year = m ? 2023 : b.year
      return {name: b.title, note: m ? 'Live action' : '', color: m ? '#8a5a00' : i ? '#922d1e' : '#0c5a86', art: m ? 'art/op.jpg' : b.anime, state: ['Anime', i, m],
        target: {title: b.title + ' · ' + (m ? 'Live action ' : 'Anime ') + year, query: b.title + ' · ' + (m ? 'Live action ' : 'Anime ') + year, service: m ? 'Netflix' : 'Anime subscription', group: m ? 'TV series' : 'Anime'},
        text: () => (m ? 'Live action, ' : 'Anime, ') + year + '. IMDb ' + (m ? liveRating : animeRating[i]),
        acts: [['where', 'Where to watch'], ['trailer', 'Trailer'], ['go:Manga-' + i, 'Read the manga']]}
    }),
    Manga: () => [...books.flatMap((b, i) => b.covers.map((art, m) => ({
      name: b.title, note: String(m + 1), color: VOLUMES[i * 3 + m], art, state: ['Manga', i, m],
      target: {title: b.title + ' · Vol. ' + (m + 1), query: b.title + ' · Vol. ' + (m + 1), service: 'VIZ', group: 'Manga'},
      text: () => 'Volume ' + (m + 1) + '. ' + b.artist.replace(' · ', ', '),
      acts: [['where', 'Find volume'], ['go:Anime-' + i, 'Watch the anime']]}))),
    ...READ.map(([name, art, text, group, color], i) => ({name, color, art: 'art/' + art + '.jpg', state: ['Read', i, 0],
      target: {title: name, query: name, group}, text: () => text,
      acts: [['where', 'Where to read']]}))]
  }
  walls.Read = walls.Manga

  function games(kind) {
    const nba = kind === 'NBA', rows = spRows(kind), photo = base + (nba ? 'curry-action.png' : 'rb19.jpg'), pos = nba ? '50% 20%' : '76% 60%'
    const more = [['sportweb', 'Browser sources'], ['sportyt', 'YouTube']]
    if (!rows) {
      if (state.i === 1) wantReplay = kind
      const live = state.i !== 1, failed = SP.answered?.has(kind)
      return [{name: nba ? 'NBA' : 'Formula 1', color: nba ? '#8f2230' : '#1b2a5c', photo, at: pos, sport: kind, state: [kind, live ? 0 : 1, 0],
        target: {title: nba ? 'NBA' : 'Formula 1', query: kind + (live ? ' live' : ' replay'), service: nba ? 'NBA League Pass' : 'F1 TV', group: kind + (live ? ' live' : ' replays')},
        text: () => failed ? 'The live schedule did not answer. You can still open a source.' : 'Loading the schedule…', acts: [['where', 'Where to watch'], ...more]}]
    }
    if (wantReplay === kind) { state.i = spFirstReplay(kind); wantReplay = '' }
    return rows.slice(0, 8).map(([title, session, time, m], i) => {
      const live = !m.replay, now = session === 'Live now', race = !nba && session !== 'Last race'
      const day = m.id === 'last' ? new Date(time + 'T12:00').toLocaleDateString([], {day: 'numeric', month: 'short'}) : time
      const shown = m.score && SP.shown.has(m.id)
      const where = nba && live && !now && session !== 'Scheduled' ? ' ' + safe(session) + '.' : ''
      return {name: race ? session : title, note: '', tile: now ? 'Live' : day.replace(/\s?(AM|PM)$/i, '$1'), color: nba ? TEAM[title.split(' at ')[1]] || '#3a3a40' : SESSION[i % SESSION.length],
        photo, at: pos, sport: kind, state: [kind, i, 0],
        target: {title: title + ' · ' + session, query: [kind, title, session, time, live ? 'live' : 'replay'].join(' '), service: nba ? 'NBA League Pass' : 'F1 TV', group: kind + (live ? ' live' : ' replays')},
        text: () => shown ? safe(m.score.join(nba ? ', ' : ' ')) : (race ? safe(title) + '. ' : '') + (now ? 'On now.' : live ? safe(day) + '.' : (m.id === 'last' ? 'Last race, ' + day : 'Final') + '. Result hidden.') + where,
        acts: [['where', live ? 'Where to watch' : 'Find the replay'], ...(m.score && !shown && !live ? [['score', nba ? 'Show score' : 'Show podium']] : []), ...more]}
    })
  }
  walls.NBA = () => games('NBA')
  walls.F1 = () => games('F1')
  walls.YouTube = () => topics.map((t, i) => {
    const f = videos[i][0][2]
    return {name: t, color: TOPIC[i], art: f.includes('/') ? f : base + f, square: i < 3, state: ['YouTube', i, 0], target: {title: 'YouTube · ' + t},
      text: () => 'Each one opens as a YouTube search.', acts: videos[i].map(([name, what], n) => ['video:' + n, name + (videos[i].filter(v => v[0] === name).length > 1 ? ', ' + what.toLowerCase() : '')])}
  })
  walls.Play = () => [...[0, 1].map(i => ({name: 'PS' + (i + 4), color: i ? '#2457c5' : '#1d2f6f', art: 'art/ps' + (i + 4) + '.png', bare: true, state: ['Play', i, 0], target: {title: 'PS' + (i + 4)}, status: true,
    text: () => statusText(i), acts: [['port', hdmi[i] ? 'Change HDMI port' : 'Set HDMI port'], ['guide', 'How to switch'], ['ports', 'Input status']]})),
    ...GAMES.map(([name, file, ps, color], n) => ({name, color, art: base + file, box: true, bare: true, state: ['Play', n + 2, 0], target: {title: name, query: name},
      text: () => ps < 0 ? 'Original PlayStation' : 'On your PS' + (ps + 4), acts: [...(ps < 0 ? [] : [['go:Play-' + ps, 'Go to PS' + (ps + 4)]]), ['where', 'Store and trailers']]}))]

  // Films and series found by name (Films.java). The search page stays behind them in the Back history.
  let found = [], asked = ''
  const HUE = ['#27394a', '#5b2a86', '#7d1f1f', '#1d4e6b', '#8a5a00', '#1f5f4a', '#8a2348', '#34406e']
  walls.Found = () => found.map((f, i) => ({
    name: f.title, note: f.kind === 'series' ? 'Series' : '', color: HUE[i % HUE.length], art: '/covers/film/' + f.id + '.jpg', state: ['Found', i, 0], film: true,
    target: {title: f.title, query: f.title + (f.kind === 'series' ? '' : ' (' + f.year + ')'), group: f.kind === 'series' ? 'TV series' : 'Movies'},
    text: () => [[f.year, f.kind === 'series' ? 'series' : f.time, f.rating && 'IMDb ' + f.rating].filter(Boolean).join(', '), f.genre].filter(Boolean).map(safe).join('. ') +
      (f.cast ? '<span class="cast">' + (f.by ? 'By ' + safe(f.by) + '. ' : '') + safe(f.cast) + '</span>' : '') + (f.story ? '<span class="story">' + safe(f.story) + '</span>' : ''),
    acts: [['where', 'Where to watch'], ['trailer', 'Trailer'], ['findapps', 'Find in TV apps']]}))
  function findTitles(term) {
    asked = term
    const p = main.querySelector('.matches > p')
    if (p) p.textContent = 'Searching films and series…'
    location.href = 'https://controls.invalid/lookup?' + new URLSearchParams({q: term, cat: 'titles', id: 9000011})
  }
  // Some entries have no poster: leave the flat colour instead of a broken picture.
  document.addEventListener('error', e => { if (e.target.matches?.('.wall img')) e.target.style.visibility = 'hidden' }, true)
  const oldResult = window.catalogResult
  window.catalogResult = function (id, data) {
    if (id !== 9000011) return oldResult?.apply(this, arguments)
    if (state.type !== 'Empty' || state.term !== asked || modal.open) return
    if (!data.results.length) {
      const p = main.querySelector('.matches > p')
      if (p) p.textContent = data.error || 'No film or series with that name. Try YouTube, Spotify or a TV app.'
      return
    }
    found = data.results
    go('Found', 0, asked)
  }

  let items = [], at = 0, panel = null, warm = []
  // Placeholder builds swap in real pictures as they arrive (Art.java).
  const real = new Set(), file = src => src.split('?')[0].split('/').pop()
  const pic = src => real.has(file(src)) ? src + '?real' : src
  const thumb = src => src.startsWith('/covers/') ? src.replace('/film/', '/strip/') : pic('thumb/' + file(src))
  window.artReady = name => {
    real.add(name)
    for (const im of document.images) if (file(im.src) === name) im.src = im.src.split('?')[0] + '?real'
  }
  // The next pictures you can reach are fetched and decoded while nothing is moving.
  let warming = 0
  function warmUp(list) {
    clearTimeout(warming)
    warming = setTimeout(async () => {
      const next = [...new Set(list.filter(Boolean).map(pic))]
      warm = next.map(src => warm.find(x => x.dataset.src === src) || Object.assign(new Image(), {src}))
      warm.forEach((x, i) => { x.dataset.src = next[i] })
      for (const x of warm) await x.decode().catch(() => {})
    }, 260)
  }
  const size = name => {
    const word = Math.max(...name.split(/[ -]/).map(w => w.length))
    if (name.length > 44 || word > 13) return 's xs'
    return name.length > 26 || word > 11 ? 's' : name.length > 14 || word > 6 ? 'm' : 'l'
  }
  function fill() {
    const x = items[at]
    state = {...state, type: x.state[0], i: x.state[1], mode: x.state[2]}
    target = {...x.target}
    panel.style.background = x.color
    panel.className = 'open ' + (x.film ? 'title ' : '') + 'show-' + (x.photo ? 'photo' : x.square ? 'square' : x.box ? 'box' : x.bare ? 'bare' : 'poster')
    panel.innerHTML = (x.photo ? '<img class="pic" src="' + pic(x.photo) + '" alt="" style="object-position:' + x.at + '"><i class="cut" style="background:' + x.color + '"></i>' : '<img class="pic" src="' + pic(x.art) + '" alt="">') +
      '<div class="txt"><h1 class="' + (x.photo ? (x.name.length > 10 ? 'm' : 'l') : size(x.name)) + '">' + safe(x.name) + '</h1><p' + (x.status ? ' class="status"' : '') + '>' + x.text() + '</p><div class="acts">' +
      (x.first || '') + x.acts.map(([key, text], n) => btn(key, text, n || x.first ? '' : 'first')).join('') + '</div></div>'
    if (x.sport) spFetch(x.sport)
    const near = [items[at + 1], items[at - 1]].map(y => y && (y.photo || y.art))
    // On Home, also the picture that opens first in the section under the highlight.
    if (x.state[0] === 'Home') near.push({Movies: films[0].art, Music: tracks[lastTrack()].art, Manga: books[0].covers[0], NBA: base + 'curry-action.png', Play: 'art/ps5.png'}[x.name])
    warmUp(near)
  }
  function build() {
    items = walls[state.type]()
    at = Math.max(0, items.findIndex(x => x.state[0] === state.type && x.state[1] === state.i && x.state[2] === (state.mode || 0)))
    main.className = 'page wallpage'
    main.style.setProperty('--spine', Math.min(items.length < 5 ? 11 : 7.8, 48 / Math.max(1, items.length - 1)) + 'cqw')
    main.innerHTML = '<div class="wall">' + items.map(x => '<div class="sp" style="background:' + x.color + '">' + (x.tile ? '<i>' + safe(x.tile).replaceAll(' ', '<br>') + '</i>' : '<img src="' + thumb(x.photo || x.art) + '" alt=""' + (x.bare ? ' class="fit"' : '') + '>') + '<b' + (x.name.length > 20 ? ' class="long"' : '') + '>' + safe(x.name) + (x.note ? ' <em>' + x.note + '</em>' : '') + '</b></div>').join('') + '<section class="open"></section></div>'
    panel = main.querySelector('.open')
    show()
  }
  function show() {
    const spines = main.querySelectorAll('.sp')
    main.querySelector('.sp[hidden]')?.removeAttribute('hidden')
    spines[at].hidden = true
    spines[at].after(panel)
    fill()
  }
  function step(by) {
    if (!items[at + by]) return window.motion?.bump(by)
    at += by
    window.ringJump = true // the panel moved, so the ring goes straight there
    show()
    if (!items[at].photo) window.motion?.settle(panel.querySelector('.pic'))
    panel.querySelector('.first').focus({preventScroll: true})
  }

  const oldRender = render
  let shown = ''
  const homeTab = () => {
    const nav = $('nav')
    if (!nav.querySelector('[data-do="tab:home"]')) nav.insertAdjacentHTML('afterbegin', btn('tab:home', 'Home', active(state.type === 'Home')))
  }
  render = function (focus) {
    if (!walls[state.type]) {
      oldRender(focus); homeTab(); shown = ''
      // Nothing on your own shelf: look the name up at once. Coming back from the results, leave the page as it is.
      if (state.type === 'Empty' && state.term) {
        if (!main.querySelector('.matchrail button')) { if (focus === undefined) findTitles(state.term) }
        else main.querySelector('.buttons').insertAdjacentHTML('beforeend', btn('titles', 'More films and series'))
      }
      return
    }
    const from = shown && shown !== state.type && panel?.isConnected && !panel.classList.contains('show-photo') ? panel.querySelector('.pic').getBoundingClientRect() : null
    const tab = state.type === 'Read' ? 'Manga' : state.type
    $('nav').innerHTML = nav.map((t, n) => btn('tab:' + n, t, active(tab === t))).join('')
    homeTab()
    build()
    if (shown !== state.type) window.ringJump = true
    shown = state.type
    if (from && !items[at].photo) window.motion?.travel(panel.querySelector('.pic'), from)
    const el = focus && $('#ui [data-do="' + focus + '"]') || panel.querySelector('.first')
    el?.focus({preventScroll: true})
  }
  const goHome = (i = 0) => { state = {}; go('Home', i, '', 0, false); historyStack.length = 0 }

  const oldExtra = extra
  extra = function (op, n, val) {
    if (op === 'tab' && val === 'home') { goHome(); return true }
    if (op === 'go') { recentsMode = false; const [type, i] = val.split('-'); go(type, i ? Number(i) : type === 'Music' ? lastTrack() : 0); return true }
    if (op === 'replays') { go(val, spFirstReplay(val)); return true }
    if (op === 'recent') {
      if (!recentsMode && !recent.length) {
        sheet('No recent songs yet', '<p>Songs you open from this page show up here, newest first.</p>')
        return true
      }
      // Recent is its own short row: enter at the newest song, leave at the song you came from.
      if (!recentsMode) { before = state.i; state = {...state, i: recent[0]} } else state = {...state, i: before}
      recentsMode = !recentsMode
      window.ringJump = true
      render('recent')
      return true
    }
    if (op === 'titles') { findTitles(state.term); return true }
    if (op === 'similar') { filmSet = []; render(); return true }
    if (op === 'games') { go('Play', 2); return true }
    if (op === 'port' && state.i > 1) return true
    return oldExtra(op, n, val)
  }

  const oldMove = window.tvMove
  window.tvMove = k => {
    const el = document.activeElement
    if (modal.open || !panel?.isConnected) return oldMove(k)
    if (panel.contains(el)) {
      if (k > 20) step(k === 22 ? 1 : -1)
      else {
        const all = [...panel.querySelectorAll('.acts > *')], next = all[all.indexOf(el) + (k === 20 ? 1 : -1)]
        if (next) next.focus({preventScroll: true})
        else if (k === 19) ($('nav .active') || $('nav button')).focus({preventScroll: true})
      }
    } else if (k === 20) panel.querySelector('.first').focus({preventScroll: true})
    else return oldMove(k)
    return document.activeElement !== el
  }
  window.tvBack = () => {
    if (modal.open || historyStack.length) { back(); return true }
    if (state.type !== 'Home') { goHome(Math.max(0, worlds.findIndex(w => w.acts[0][0].startsWith('go:' + state.type)))); return true }
    if (at) { goHome(); return true }
    return false
  }
  // The logo is a link to the old Home document; keep it here.
  window.addEventListener('click', e => {
    if (!e.target.closest?.('a.brand')) return
    e.preventDefault(); e.stopImmediatePropagation(); goHome()
  }, true)

  // Live race and game lines land on Home without touching focus.
  const oldHook = spHook // NBA and F1 pages re-render on arrival; Home only swaps its line
  spHook = function () {
    oldHook()
    const f = window.catalogResult
    if (f.__home) return
    const wrapped = function (...a) {
      f.apply(this, a)
      if (state.type === 'Home' && panel?.isConnected && items[at].sport) panel.querySelector('p').textContent = new DOMParser().parseFromString(items[at].text(), 'text/html').body.textContent
    }
    wrapped.__sp = 1; wrapped.__home = 1; window.catalogResult = wrapped
  }

  // Every spine strip is tiny; load them all once, quietly, so a section never opens with gaps.
  let strips = []
  setTimeout(async () => {
    for (const type of ['Movies', 'Music', 'Anime', 'Manga', 'YouTube', 'Play']) {
      const list = type === 'Movies' ? films.map(f => f.art) : type === 'Music' ? tracks.map(t => t.art) : walls[type]().map(x => x.art)
      for (const src of new Set(list)) { const im = Object.assign(new Image(), {src: thumb(src)}); strips.push(im); await im.decode().catch(() => {}) }
    }
  }, 1800)

  if (/^#Home/.test(location.hash)) goHome()
  else window.tvStart()
})()
