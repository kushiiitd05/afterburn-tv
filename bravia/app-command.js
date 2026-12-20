// Parse only explicit service requests. Preserve the query for the selected app.
function parseAppCommand(text) {
  if (typeof text !== 'string') return null
  const providers = [
    ['com.netflix.ninja', 'net *flix'],
    ['com.amazon.amazonvideo.livingroom', '(?:amazon +)?prime *video|amazon +prime'],
    ['in.startv.hotstar', '(?:(?:jio|disney *(?:plus|\\+)) *)?hot *star'],
    ['com.sonyliv', 'sony *liv'],
    ['com.spotify.tv.android', 'spotify'],
    ['com.google.android.youtube.tvmusic', '(?:you *tube|yt) *music'],
    ['com.google.android.youtube.tv', 'you *tube|yt'],
    ['com.crunchyroll.crunchyroid', 'crunchy *roll'],
    ['com.apple.atve.androidtv.appletv', 'apple *tv(?: *(?:plus|\\+))?'],
    ['com.graymatrix.did', 'zee *(?:5|five)'],
    ['com.suntv.sunnxt', 'sun *(?:nxt|next)'],
    ['com.sonypicturescore', 'sony *pictures *core'],
    ['com.tataskymore.open.uat', 'tata *play'],
    ['com.google.android.play.games', 'google *play *games'],
    ['com.mxtech.videoplayer.ad', 'mx *player'],
    ['com.viacom18.tv.voot', 'jio *cinema']
  ]
  const request = text.trim().replace(/\s+/g, ' ')
    .replace(/^(?:please )?(?:open|launch|play|watch|find|search(?: +for)?|show me|look up) +/i, '')
  if (!request) return null

  // An explicit destination wins even if the title starts with a service name.
  for (const [pkg, names] of providers) {
    const suffix = request.match(new RegExp('^(.+?) +(?:on|in|using|via) +(?:' + names + ')(?: +app)?$', 'i'))
    if (suffix) return {pkg, query:suffix[1]}
  }
  for (const [pkg, names] of providers) {
    const prefix = request.match(new RegExp('^(?:(?:on|in|using|via) +)?(?:' + names + ')(?: +app)?(?:$| +| *: *)', 'i'))
    if (!prefix) continue
    const query = request.slice(prefix[0].length).replace(/^: */, '')
      .replace(/^(?:and +)?(?:search(?: +for)?|find|play|watch|show me|look up|for)(?: +|$)/i, '')
    return {pkg, query}
  }
  return null
}
