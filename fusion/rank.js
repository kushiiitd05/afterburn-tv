// All ranking and feedback stay in the current browser session.
const readSetting=(key,d)=>{try{return JSON.parse(sessionStorage.getItem('afterburn.'+key))??d}catch{return d}}
function writeSetting(key,v){try{sessionStorage.setItem('afterburn.'+key,JSON.stringify(v))}catch{}}
const liked=new Set(readSetting('likes',[]))
const hidden=new Set(readSetting('hidden',[]))
const recent=readSetting('recent',[])
const fresh=()=>regional&&Date.now()-regional.checked<86400000&&Date.now()>=regional.checked
const labels=['Cinetrii','Themes','IMDb']
const termsExact=term=>films.find(f=>norm(term)===norm(f.title))
const providers=i=>fresh()?regional.rows[i]?.services||[]:[]
const selected=i=>providers(i).filter(s=>items.has(s))
const offerName=i=>selected(i)[0]||'Browser'
function toggleTaste(set,key,id){
 if(set.has(id))set.delete(id)
 else set.add(id)
 writeSetting(key,[...set])
}
function overlap(a,b){return a.tags.filter(t=>b.tags.includes(t))}
const sameSeries=(a,b)=>[6,7].includes(a.i)&&[6,7].includes(b.i)||[10,11].includes(a.i)&&[10,11].includes(b.i)
function pool(seed,filter='all'){
 const source=evidence[seed.i]
 const matches=films.filter(f=>f!==seed&&!hidden.has(f.i)).map(f=>{
  const tags=overlap(seed,f)
  const index=source.related.indexOf(f.i)
  const related=(fresh()&&regional.rows[seed.i]?.related||[]).includes(evidence[f.i].tmdb)
  const service=selected(f.i)
  const score=tags.reduce((sum,t)=>sum+({'Formula 1':3,'Miles Morales':3,racing:2,animation:2,family:.55}[t]||1.4),0)
  const affinity=Math.max(0,...Array.from(liked,n=>n===seed.i?0:overlap(f,films[n]).length))
  const {votes,rating}=evidence[f.i]
  const quality=(rating*votes+6.8*30000)/(votes+30000)
  const why=tags.find(t=>!['animation','family','racing'].includes(t))||tags[0]||(related?'TMDB pick':'Critic link')
  return {f,why,tags,index,quality,score,related,service,affinity}
 }).filter(x=>x.score>=2||x.index>=0||x.related)
 const streams=[
  matches.filter(x=>x.index>=0).sort((a,b)=>a.index-b.index),
  matches.filter(x=>x.score>=2).sort((a,b)=>b.score-a.score),
  [...matches].sort((a,b)=>b.quality-a.quality),
  matches.filter(x=>x.related),
  ...Array.from(items,s=>matches.filter(x=>x.service.includes(s)).sort((a,b)=>b.score-a.score))
 ]
 const fused=new Map()
 streams.forEach((stream,j)=>stream.forEach((m,index)=>{
  const f=fused.get(m.f.i)||{...m,total:0,reasons:[]}
  const weight=[1,1.55,.52,1.05][j]??.75/Math.max(1,m.service.length)
  f.total+=weight*6/(6+index)
  f.reasons.push(labels[j]|| (j===3?'TMDB':[...items][j-4]))
  fused.set(m.f.i,f)
 }))
 let remaining=[...fused.values()].filter(x=>filter==='all'||filter==='included'&&x.service.length||x.reasons.includes(filter))
 const out=[]
 while(remaining.length){
  for(const x of remaining){
   const repeat=out.some(y=>sameSeries(y.f,x.f))
   const sim=Math.max(0,...out.map(y=>overlap(y.f,x.f).length/Math.max(1,x.f.tags.length)))
   x.net=x.total+.16*Math.min(4,x.affinity)+.09*x.score-.28*sim-(repeat?.95:0)
  }
  remaining.sort((a,b)=>b.net-a.net||a.f.i-b.f.i)
  out.push(remaining.shift())
 }
 return out
}
const songIds=['2lTm559tuIvatlT1u0JYG2','6Xom58OOXk2SoU711L2IXO','7ABLbnD53cQK00mhcaOUVG','5P8TXlZCMwru6DaMsIbbO3','7qEHsqek33rTcFNT9PFqLf']
const playlists=['37i9dQZF1DX2apWzyECwyZ','37i9dQZF1DX2apWzyECwyZ','37i9dQZF1DZ06evO4jWASU','37i9dQZF1DZ06evO1E2PZu','37i9dQZF1DZ06evO2KvbSX']
const styles=['latin dance salsa brass emotional','latin urbano summer mellow','latin urbano dance club','latin urbano duet emotional','piano emotional ballad slow']
tracks.forEach((t,i)=>Object.assign(t,{id:songIds[i],playlist:playlists[i],tags:styles[i].split(' ')}))
for(const [i,name,id,tags] of [
 [0,'NUEVAYoL','5TFD2bmFKGhoCRbX61nXY5','latin dance brass urbano'],
 [0,'EoO','6J5kc12BW5HuP3d7C3vvx8','latin urbano dance club'],
 [0,'VOY A LLeVARTE PA PR','59D4DOkspUbWyMmbAPQkxZ','latin urbano dance summer'],
 [1,'Tití Me Preguntó','1IHWl5LamUGEuP4ozKQSXZ','latin dance club summer'],
 [1,'Party','4tYFy8ALRjIZvnvSLw5lxN','latin dance duet club'],
 [4,'Bruises','4Of7rzpRpV1mWRbhp5rAqG','piano emotional ballad slow'],
 [4,'Hold Me While You Wait',null,'piano emotional ballad slow'],
 [4,'Grace',null,'piano emotional pop'],
 [4,'Lost on You',null,'emotional ballad slow'],
 [4,'Forever',null,'piano emotional slow']
])tracks.push({...tracks[i],name,id,tags:tags.split(' ')})
function remember(i){
 const old=recent.indexOf(i)
 if(old!==-1)recent.splice(old,1)
 recent.unshift(i);recent.splice(10);writeSetting('recent',recent)
}
function lastTrack(){return recent[0]??0}
function fiveTracks(i){
 const t=tracks[i]
 const candidates=tracks.map((m,n)=>{
  let score=overlap(t,m).length*2+Number(t.artist===m.artist)*.75
  for(const [pos,j] of recent.entries())score+=overlap(m,tracks[j]).length*.28/(pos+1)
  // A little exploration on repeated visits, while keeping the closest matches.
  score-=recent.includes(n)?1.1:0
  return {n,score}
 }).filter(x=>x.n!==i).sort((a,b)=>b.score-a.score||a.n-b.n)
 const result=[]
 while(result.length<5&&candidates.length){
  const utility=x=>{
   const m=tracks[x.n]
   const album=result.filter(j=>tracks[j].album===m.album).length
   const artist=result.filter(j=>tracks[j].artist===m.artist).length
   // Encourage different artists when there are still close matches.
   return x.score-(t.tags.includes('latin')?artist*.84+album*.47:0)
  }
  candidates.sort((a,b)=>utility(b)-utility(a))
  result.push(candidates.shift().n)
 }
 return result
}

// ---------------------------------------------------------------------------
// Pooled recommendation engine. Pure functions: candidates in, ranked lists out.
// recommend(candidates, ctx) -> {top:[<=5], all:[...]}; every item carries `watch`.
// candidate: {title, year, tags[], rating?, votes?, source, id?, group?, art?, related?,
//             avail?:[{kind:'sub'|'free'|'buy'|'rent'|'upgrade', name, url?}]}
// ctx: {seedTags[], query, services[], liked, hidden, exclude (Set|Array of ids/keys), group, year}
// ---------------------------------------------------------------------------
const RANK_WEIGHTS=Object.freeze({
 tags:2.4,        // Jaccard overlap of candidate tags with the seed tags
 title:1.2,       // share of query words found in the title
 related:.8,      // a source (TMDB / critics) explicitly links it to the seed
 rating:1.2,      // Bayesian-smoothed rating, 5..9 mapped to 0..1
 recency:.4,      // linear fade over RANK_SPAN years
 agreement:1,     // found in 2 sources = half, 3+ sources = full
 subscribed:2,    // watchable on a service the user selected
 like:1.5,        // Jaccard overlap with the closest liked item
 franchise:.9,    // MMR: top five already holds this franchise
 crowd:.25        // MMR: per earlier pick sharing the primary tag beyond the 2nd
})
const RANK_SPAN=40, RANK_PRIOR=6.8, RANK_PRIOR_VOTES=30000, RANK_UNKNOWN_RATING=.4, RANK_TOP=5
const RANK_GENERIC=new Set(['film','movie','animation','family','tv','show'])
const RANK_NOT_OFFERED=/^(buy|bought|rent|rental|purchase|store|ppv|upgrade|premium|addon|add on|trial)/i
// Same hosts as browserRows() in find.js, keyed by its group names.
const WEB_SOURCES=Object.freeze({
 // Placeholders only: Afterburn ships no third-party site list. Replace with a directory you choose.
 'Movies':[['Example Movies','example.com/movies'],['Example Cinema','example.org/films'],['Example Films','example.net/films']],
 'TV series':[['Example Series','example.com/series'],['Example Shows','example.org/shows'],['Example TV','example.net/tv']],
 'Anime':[['Example Anime','example.com/anime'],['Example Toons','example.org/anime'],['Example Simulcast','example.net/anime']],
 'Manga':[['Example Manga','example.com/manga'],['Example Reader','example.org/manga'],['MangaDex','mangadex.org']],
 'Manhwa':[['Example Manhwa','example.com/manhwa'],['Example Webcomics','example.org/manhwa'],['WEBTOON','www.webtoons.com/en/']],
 'Comics':[['Comic Rocket','www.comic-rocket.com/explore/'],['Hiveworks','www.thehiveworks.com'],['ComicFury','comicfury.com']],
 'NBA live':[['Example Hoops','example.com/nba'],['Example Courtside','example.org/nba'],['Example Sports','example.net/nba']],
 'NBA replays':[['Example Hoops Replays','example.com/nba-replays'],['Example Courtside Replays','example.org/nba-replays'],['Example Game Archive','example.net/nba-replays']],
 'F1 live':[['Example Racing','example.com/f1'],['Example Grid','example.org/f1'],['Example Paddock','example.net/f1']],
 'F1 replays':[['Example Race Archive','example.com/f1-replays'],['Example Motorsport','example.org/f1-replays'],['Example Replays','example.net/f1-replays']],
 'Other live':[['Example Live','example.com/live'],['Example Arena','example.org/live'],['Example Stadium','example.net/live']],
 'Other replays':[['Example Archive','example.com/replays'],['Example Highlights','example.org/replays'],['Example Classics','example.net/replays']]
})
const SERVICE_URLS=Object.freeze({'Apple TV':'https://tv.apple.com','Netflix':'https://www.netflix.com','Prime Video':'https://www.primevideo.com','Disney+':'https://www.disneyplus.com','Hotstar':'https://www.hotstar.com','Crunchyroll':'https://www.crunchyroll.com','NBA League Pass':'https://www.nba.com/watch/league-pass-stream','F1 TV':'https://f1tv.formula1.com'})
const webSources=group=>(WEB_SOURCES[group]||[]).map(([name,host])=>({kind:'web',name,url:'https://'+host}))

const rkNorm=t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const rkSet=v=>typeof v?.has==='function'&&typeof v[Symbol.iterator]==='function'?v:new Set(Array.isArray(v)?v:[])
const rkYear=y=>{const n=parseInt(y,10);return n>=1800&&n<=2200?n:null}
// "Rush (2013 film)" -> {title:'Rush', year:2013}; the TV/anime suffixes behave the same way.
function rkSplit(title,year){
 const m=/\s*\((?:((?:18|19|20)\d{2})\s+)?(?:[^()]*\s)?(?:film|movie|TV series|miniseries|TV show|anime)\)\s*$/i.exec(title=String(title??'').trim())
 return m?{title:title.slice(0,m.index).trim(),year:rkYear(year)??rkYear(m[1])}:{title,year:rkYear(year)}
}
const rkBase=t=>rkNorm(t).replace(/^(the|a|an) /,'')
function dedupeKey(title,year){const s=rkSplit(title,year);return rkBase(s.title)+'|'+(s.year??'')}
function rkFranchise(title){
 const t=rkBase(String(title).split(':')[0]).split(' ').filter(Boolean)
 while(t.length>1&&/^(\d+|i{1,3}|iv|v|vi{0,3}|ix|x|part)$/.test(t[t.length-1]))t.pop()
 return t.slice(0,2).join(' ')
}
const rkJaccard=(a,b)=>{
 if(!a.size||!b.size)return 0
 let n=0;for(const x of a)if(b.has(x))n++
 return n/(a.size+b.size-n)
}
const rkTags=list=>new Set((Array.isArray(list)?list:[]).map(rkNorm).filter(Boolean))
const rkList=v=>Array.isArray(v)?v:[]

// Group candidates into one record per film/show. Same normalized title and years within 1
// (or one year missing) are the same item; it keeps every source, id, tag and offer.
function rkMerge(candidates){
 const rows=rkList(candidates).filter(c=>c&&typeof c==='object'&&String(c.title??'').trim()).map(c=>{
  const s=rkSplit(c.title,c.year)
  return {c,title:s.title,year:s.year,base:rkBase(s.title),local:rkList(c.sources).concat(c.source).includes('local')?0:1}
 }).sort((a,b)=>a.base<b.base?-1:a.base>b.base?1:(a.year??9999)-(b.year??9999)||a.local-b.local||String(a.c.source).localeCompare(String(b.c.source)))
 const groups=[]
 for(const r of rows){
  const hit=groups.find(g=>g.base===r.base&&(r.year==null||g.year==null||Math.abs(g.year-r.year)<=1))
  if(hit){hit.rows.push(r);hit.year??=r.year}
  else groups.push({base:r.base,year:r.year,rows:[r]})
 }
 return groups.map(g=>{
  const first=g.rows[0],cs=g.rows.map(r=>r.c)
  const best=cs.filter(c=>c.rating>0).sort((a,b)=>(b.votes||0)-(a.votes||0)||b.rating-a.rating)[0]
  const tags=[...new Set(cs.flatMap(c=>rkList(c.tags).map(t=>String(t))))]
  return {
   ...Object.assign({},...[...cs].reverse()),
   title:first.title,year:g.year,key:g.base+'|'+(g.year??''),tags,
   rating:best?.rating??null,votes:best?.votes??0,
   sources:[...new Set(cs.flatMap(c=>rkList(c.sources).concat(c.source)).filter(Boolean))].sort(),
   ids:cs.map(c=>c.id).filter(id=>id!=null),
   memberKeys:g.rows.map(r=>r.base+'|'+(r.year??'')),
   avail:cs.flatMap(c=>rkList(c.avail).filter(o=>o&&o.name)),
   related:cs.some(c=>c.related),group:cs.find(c=>c.group)?.group
  }
 })
}
const rkHttps=u=>typeof u==='string'&&/^https:\/\/[^\s"'<>]+$/i.test(u)?u:undefined
// Offers: drop purchase/rent/upgrade; keep free + subscriptions the user actually has.
function rkOffers(avail,services){
 const mine=new Set([...services].map(rkNorm))
 const isBad=o=>RANK_NOT_OFFERED.test(String(o.kind||'sub'))||o.price!=null||o.cost!=null
 const good=avail.filter(o=>!isBad(o))
 const apps=[],seen=new Set()
 for(const o of good){
  const own=mine.has(rkNorm(o.name)),free=/^(free|ads)/i.test(String(o.kind||''))
  if((!own&&!free)||seen.has(rkNorm(o.name)))continue
  seen.add(rkNorm(o.name))
  apps.push({kind:'app',name:String(o.name),...(rkHttps(o.url)||SERVICE_URLS[o.name]?{url:rkHttps(o.url)||SERVICE_URLS[o.name]}:{}),subscribed:own})
 }
 return {blocked:avail.length>0&&!good.length,apps}
}
function rkBase1(x,ctx){
 const W=RANK_WEIGHTS,tags=rkTags(x.tags),why=[]
 const words=rkNorm(ctx.query).split(' ').filter(w=>w.length>1),tt=new Set(rkNorm(x.title).split(' '))
 const hit=words.length?words.filter(w=>tt.has(w)).length/words.length:0
 const jac=rkJaccard(tags,ctx.seed)
 const votes=x.votes>0?x.votes:RANK_PRIOR_VOTES
 const q=x.rating>0?Math.max(0,Math.min(1,((x.rating*votes+RANK_PRIOR*RANK_PRIOR_VOTES)/(votes+RANK_PRIOR_VOTES)-5)/4)):RANK_UNKNOWN_RATING
 const age=x.year==null?RANK_SPAN:ctx.year-x.year
 const sub=x.watch.some(w=>w.kind==='app'&&w.subscribed)
 const like=Math.max(0,...ctx.likedTags.filter(l=>l.key!==x.key).map(l=>rkJaccard(tags,l.tags)))
 const own=ctx.likedTags.some(l=>l.key===x.key)?.5:0
 const agree=Math.min(x.sources.length-1,2)/2
 if(sub)why.push('On '+x.watch.find(w=>w.subscribed).name)
 const shared=[...tags].find(t=>ctx.seed.has(t)&&!RANK_GENERIC.has(t));if(shared)why.push(x.tags.find(t=>rkNorm(t)===shared))
 if(like>0)why.push('Like your picks')
 if(x.related)why.push('Linked pick')
 if(x.sources.length>1)why.push(x.sources.length+' sources')
 if(x.rating>=8)why.push('Rated '+x.rating.toFixed(1))
 const score=W.tags*jac+W.title*hit+(x.related?W.related:0)+W.rating*q+W.recency*Math.max(0,1-age/RANK_SPAN)+
  W.agreement*Math.max(0,agree)+(sub?W.subscribed:0)+W.like*like+own
 return {score:Math.round(score*1e9)/1e9,reasons:why}
}
const rkOrder=(a,b)=>b.score-a.score||(a.key<b.key?-1:a.key>b.key?1:0)
function recommend(candidates,ctx={}){
 ctx=ctx&&typeof ctx==='object'?ctx:{}
 const services=[...rkSet(ctx.services)].filter(Boolean)
 const liked=rkSet(ctx.liked),hidden=rkSet(ctx.hidden),exclude=rkSet(ctx.exclude)
 const merged=rkMerge(candidates).map(x=>{
  const offers=rkOffers(x.avail,services),grp=x.group||ctx.group||'Movies'
  return {...x,blocked:offers.blocked,watch:[...offers.apps,...webSources(grp)],group:grp,subscribed:offers.apps.some(a=>a.subscribed)}
 })
 const marks=x=>[...x.ids,x.key,...x.memberKeys]
 const likedTags=merged.filter(x=>marks(x).some(m=>liked.has(m))).map(x=>({key:x.key,tags:rkTags(x.tags)}))
 const full={seed:rkTags(ctx.seedTags),query:ctx.query||'',likedTags,year:rkYear(ctx.year)??new Date().getFullYear()}
 const pool=merged.filter(x=>!x.blocked&&!marks(x).some(m=>hidden.has(m)||exclude.has(m))).map(x=>{
  const {score,reasons}=rkBase1(x,full)
  const {blocked,memberKeys,avail,...item}=x
  return {...item,score,reasons,why:reasons[0]||(x.tags[0]??'')}
 }).sort(rkOrder)
 // MMR-style pick for the top five: a franchise or primary tag already shown costs score.
 const prim=x=>rkNorm(x.tags.find(t=>!RANK_GENERIC.has(rkNorm(t)))??x.tags[0]??'')
 const meta=new Map(pool.map(x=>[x,{fr:rkFranchise(x.title),pt:prim(x)}]))
 const top=[],left=[...pool]
 while(top.length<RANK_TOP&&left.length){
  const adj=x=>{
   const m=meta.get(x),crowd=m.pt?top.filter(y=>meta.get(y).pt===m.pt).length:0
   return x.score-(top.some(y=>meta.get(y).fr===m.fr)?RANK_WEIGHTS.franchise:0)-RANK_WEIGHTS.crowd*Math.max(0,crowd-1)
  }
  let bi=0,bs=-Infinity
  left.forEach((x,i)=>{const s=adj(x);if(s>bs+1e-12){bs=s;bi=i}})
  top.push(left.splice(bi,1)[0])
 }
 return {top,all:[...top,...left]}
}
// ---- adapters -------------------------------------------------------------
function localCandidates(){
 return films.map(f=>{
  const ev=evidence[f.i]
  return {id:f.i,title:f.title,year:f.year,tags:f.tags,rating:ev?.rating,votes:ev?.votes,source:'local',group:'Movies',art:f.art,cast:f.cast,f,
   avail:(fresh()?regional.rows[f.i]?.services||[]:[]).map(name=>({kind:'sub',name}))}
 })
}
// rows from window.catalogResult(...).results: {title, artist, year, art, genre, id, kind}
function onlineCandidates(results,source='online'){
 return rkList(results).filter(r=>r&&(r.kind==='movie'||r.kind==='show')&&r.title).map(r=>({
  id:source+':'+r.kind+':'+r.id,title:String(r.title),year:rkYear(r.year),tags:r.genre?[r.genre]:[],
  source:r.kind==='show'?'tvmaze':'wikipedia',group:r.kind==='show'?'TV series':'Movies',art:r.art||'',cast:r.artist||''
 }))
}
// One call for find.js: the seed film, optional online rows, and the device's likes/hides/services.
function recommendFor(seed,online=[],opts={}){
 const own=typeof items!=='undefined'?[...items]:[]
 return recommend([...localCandidates().map(c=>({...c,related:(evidence[seed.i]?.related||[]).includes(c.id)})),...onlineCandidates(online)],
  {seedTags:seed.tags,query:opts.query??seed.title,services:own,liked,hidden,exclude:new Set([seed.i]),group:opts.group})
}
