'use strict'
const $=s=>document.querySelector(s), main=$('main'), q=$('#q'), modal=$('dialog')
const nav=['Movies','Music','Anime','Manga','NBA','F1','YouTube','Play']
const norm=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const safe=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const image=(src,cls='',alt='')=>'<img class="'+cls+'" src="'+src+'" alt="'+alt+'">'
const btn=(key,txt,cls='')=>'<button data-do="'+key+'" class="'+cls+'">'+txt+'</button>'
const label=s=>'<div class="label">'+s+'</div>'
const active=b=>b?'active':''
const items=new Set(readSetting('services',[]))
let state={}, historyStack=[], target={}, sound=false, fx
const cue=(key='focus')=>{
 if(fx)fx.pause()
 if(sound){fx=new Audio(base+key+'.wav');fx.volume=.16;fx.play().catch(()=>{})}
}
$('.brand').innerHTML=mark
function capture(){
 return {state,focus:document.activeElement.dataset.do}
}
function go(type,i=0,term='',mode=0,push=true){
 if(push&&state.type){historyStack.push(capture());if(historyStack.length>80)historyStack.shift()}
 state={type,i,term,mode}
 render()
 cue(type==='NBA'?'court':type==='F1'?'engine':type==='Play'?'unlock':/^(Anime|Manga|Read)$/.test(type)?'ink':'swoosh')
}
function back(){
 if(modal.open){

  if(layer==='group')return directory()
  if(layer==='dirsites')return folder(dirParent)
  if(layer==='advice')return where()
  if(layer==='allsrc'&&allReturn)return allReturn()
  
  
  return modal.close()
 }
 const prev=historyStack.pop()
 if(prev){state=prev.state;render(prev.focus)}
 else if(location.search==='?home'&&history.length>1){history.back()}
 else if(document.activeElement!==q){q.focus();q.select()}
 else q.blur()
}
function render(focus){
 const {type,i,term,mode}=state
 target={}
 $('nav').innerHTML=nav.map((t,n)=>btn('tab:'+n,t,active(type===t))).join('')
 main.className='page '+type.toLowerCase()
 $('#info').textContent='Sample listings  /  No accounts linked'
 if(type==='Movies')movie(i)
 else if(type==='Play')consoleView(i)
 else if(type==='Read')reading(i)
 else if(type==='Music')music(i)
 else if(type==='Anime'||type==='Manga')series(i,type==='Manga',mode)
 else if(events[type])sport(type,i)
 else if(type==='YouTube')youtube(i)
 else empty()
 q.value=term||target.title||''
 const el=focus&&$('#ui [data-do="'+focus+'"]')||main.querySelector('.first')||main.querySelector('button,a')
 el?.focus({preventScroll:true})
}
function showTitle(el){
 const detail=$('#detail')
 if(!detail)return
 const id=el.closest?.('.pick')?.dataset.do.split(':')[1]
 detail.textContent=id?films[id].title+' · '+films[id].year:''
}
document.addEventListener('focusin',e=>showTitle(e.target))
main.addEventListener('mouseover',e=>showTitle(e.target))
main.addEventListener('mouseleave',()=>showTitle(document.activeElement))
function series(i,print,m){
 const b=books[i],live=!print&&m===1
 const medium=print?'Manga':live?'Live action':'Anime'
 const title=b.title+' · '+(print?'Vol. '+(m+1):medium+' '+(live?2023:b.year))
 target={title,query:title,service:print?'VIZ':live?'Netflix':'Anime subscription',group:print?'Manga':live?'TV series':'Anime'}
 main.style.setProperty('--tone',b.color)
 const art=print?b.covers[m]:live?'art/op.jpg':b.anime
 main.innerHTML='<div class="printscreen"></div><section class="words"><div class="formats">'+btn('format:0','Anime',active(!print&&!live))+btn('format:1','Manga',active(print))+(!i?btn('format:2','Live action',active(live)):'')+'</div>'+
 '<h1>'+b.title.replace(i?'-Punch':' ','<br>'+(i?'Punch':''))+'</h1>'+label(medium+' &nbsp;/&nbsp; '+(print?'Volume 0'+(m+1):live?2023:b.year)+(print?'':' &nbsp; · &nbsp; IMDb '+(live?liveRating:animeRating[i])+'/10'))+'<p>'+b.artist+' &nbsp; · &nbsp; Original manga</p><div class="buttons">'+btn('where',print?'Find volume':'Where to watch','cta first')+btn('swap',books[1-i].title+' →')+(print?btn('read:0','More books'):btn('trailer','YouTube ↗'))+'</div></section>'+
 (print?'<section class="library">'+b.covers.map((src,n)=>btn('vol:'+n,image(src,'',b.title+' volume '+(n+1))+'<strong>Vol. 0'+(n+1)+'</strong>',active(n===m))).join('')+'</section>':
 '<section class="keyart">'+image(art,'',title)+'</section>')
 $('#info').textContent=print?'Print shelf  /  VIZ covers':'TV artwork via TVmaze  /  Format preview'
}
// ---- live NBA/F1 (data from Sports.java via controls.invalid/lookup) ----
const SP={NBA:undefined,F1:undefined,shown:new Set()}, SP_ID={NBA:9000001,F1:9000002}
const spTime=iso=>new Date(iso).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'})
function spFetch(kind){ // once per page load (Hub caches 60 s / 30 min)
 if(SP[kind]!==undefined)return
 if(location.host!=='appassets.androidplatform.net'){SP[kind]=null;return} // TV app only
 if(document.readyState!=='complete'){addEventListener('load',()=>setTimeout(()=>spFetch(kind),300),{once:true});return}
 SP[kind]=false
 spHook()
 const d=new Date(),p=n=>String(n).padStart(2,'0')
 location.href='https://controls.invalid/lookup?cat='+kind.toLowerCase()+'&id='+SP_ID[kind]+'&q='+(kind==='NBA'?d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()):'now')
}
function spHook(){ // tv-search.js defines catalogResult after this file; wrap it at first use
 const prev=window.catalogResult
 if(prev&&prev.__sp)return
 const f=function(id,data){
  const k=id===SP_ID.NBA?'NBA':id===SP_ID.F1?'F1':''
  if(!k)return prev&&prev.apply(this,arguments)
  SP[k]=data&&!data.error?data:null
  SP.answered=(SP.answered||new Set()).add(k)
  if(state.type===k&&!modal.open)render()
 }
 f.__sp=1;window.catalogResult=f
}
// rows: [title, session, local time text, {id, replay, score:[away,home]|null}]; upcoming/live first, replays after
function spRows(kind){
 const d=SP[kind], now=Date.now(); if(!d)return null
 let rows
 if(kind==='NBA'){
  const rank=x=>x.status==='live'?0:x.status==='scheduled'?1:2, t=x=>Date.parse(x.start)
  rows=d.games.filter(x=>x.status!=='postponed').sort((a,b)=>rank(a)-rank(b)||(rank(a)===2?t(b)-t(a):t(a)-t(b))).slice(0,8)
   .map(x=>[spNick(x.away.name)+' at '+spNick(x.home.name),x.status==='live'?'Live now':x.final?'Final':x.arena||'Scheduled',spTime(x.start),
    {id:x.id,replay:x.final,score:x.home.score==null?null:[x.away.tri+' '+x.away.score,x.home.tri+' '+x.home.score]}])
 }else{
  rows=d.next?d.next.sessions.map(s=>[d.next.name,s.name,spTime(s.start),{id:d.next.name+s.name,replay:Date.parse(s.start)+3*36e5<now}]):[]
  if(d.last)rows.push([d.last.name,'Last race',d.last.date,{id:'last',replay:true,score:d.last.podium.map(p=>p.pos+'. '+p.driver)}])
  if(!rows.length)return null
 }
 return rows.sort((a,b)=>a[3].replay-b[3].replay)
}
// Three rows of the current tab (upcoming or replays) so the action buttons stay on screen.
function spWindow(rows,i,live,real){
 const g=rows.map((r,n)=>n).filter(n=>!real||rows[n][3].replay===!live)
 const pos=Math.max(0,g.indexOf(i)),start=Math.max(0,Math.min(pos-2,g.length-3))
 return g.slice(start,start+3)
}
const spNick=n=>n.split(' ').slice(-1)[0].replace('Blazers','Trail Blazers')
function spFirstReplay(kind){const r=spRows(kind);const n=r?r.findIndex(x=>x[3].replay):-1;return n<0?1:n}
function sport(kind,i){
 const nba=kind==='NBA'
 spFetch(kind)
 const live_=spRows(kind), real=!!live_, failed=!real&&!!SP.answered?.has(kind)
 // Never show made-up games: until the feed answers there is one honest row.
 const rows=live_||[[failed?'Schedule unavailable':'Loading schedule…','','']], wantLive=i===0
 i=Math.min(i,rows.length-1)
 const selected=rows[i], meta=real?selected[3]:{}, live=real?!meta.replay:wantLive
 const shown=real&&meta.score&&SP.shown.has(meta.id)
 target={title:real?selected[0]+' · '+selected[1]:nba?'NBA':'Formula 1',query:(real?[kind,selected[0],selected[1],selected[2],live?'live':'replay']:[kind,live?'live':'replay']).join(' '),service:nba?'NBA League Pass':'F1 TV',group:kind+(live?' live':' replays')}
 main.innerHTML=image(base+(nba?'curry-action.png':'rb19.jpg'),'sportsart')+
 '<section class="fixture">'+label((real?'Live schedule &nbsp; / &nbsp; Your local time &nbsp; / &nbsp; ':(live?'Schedule':'Replays')+' &nbsp; / &nbsp; ')+(shown?safe(meta.score.join(nba?'  –  ':'  ·  ')):'Spoilers hidden'))+'<h1>'+(nba?'NBA':'FORMULA 1')+'</h1><div class="buttons">'+btn('live','Live guide',active(live))+btn('replay','Replays',active(!live))+(real&&meta.score&&!shown?btn('score','Show '+(nba?'score':'podium')):'')+btn('sportyt','YouTube ↗')+(nba?'':btn('tofilm','F1 The Movie'))+'</div><div class="games">'+
 spWindow(rows,i,live,real).map(n=>{const [name,session,day,m]=rows[n];return btn('event:'+n,'<span>'+(real?(m.replay?'Replay':session==='Live now'?'Live':'Upcoming'):'')+'</span><b>'+safe(name)+'</b><span>'+safe(session)+'</span><span>'+safe(day.split(' ·')[0])+'</span>',n===i?'current first':'')}).join('')+'</div>'+
 '<div class="buttons">'+btn('where',live?'Live options':'Replay options','cta')+btn('sportweb','Browser sources')+'</div></section>'
 $('#info').textContent=real?'Live data: '+(nba?'ESPN':'Jolpica-F1')+'  /  Scores hidden until you ask':failed?'Live feed did not answer  /  Browser sources still work':'Fetching the live schedule'
}
function youtube(i){
 target.title='YouTube · '+topics[i]
 main.innerHTML='<section class="channel">'+label('Video search &nbsp; / &nbsp; Suggested searches')+'<h1><i>▶</i>YouTube</h1><div class="buttons">'+topics.map((t,n)=>btn('topic:'+n,t,active(n===i))).join('')+'</div><div class="channels">'+videos[i].map(([name,topic,file],n)=>btn('video:'+n,image(file.includes('/')?file:base+file,i>1?'fit':'','')+'<strong>'+name+'</strong><span>'+topic+' ↗</span>',n?'':'first')).join('')+'</div></section>'
 $('#info').textContent='Local illustrations  /  No YouTube results fetched'
}
function empty(){
 const term=state.term
 if(term){
  const anime=/anime/i.test(term), read=/manga|vol(?:ume)? /i.test(term)
  const text=term.replace(/^(movies?|films?|anime|manga) +/i,'')
  const group=read?'Manga':anime?'Anime':'Movies'
  const rows=group==='Movies'?link('https://example.com/search?q='+enc(text),'Example Movies','Search movies')+link('https://example.org/','Example Cinema','Open site')+link('https://example.net/','Example Films','Open site'):read?link('https://example.com/manga/search?q='+enc(text),'Example Manga','Search manga')+link('https://mangadex.org/','MangaDex','Open site')+link('https://example.org/manga','Example Reader','Open site'):link('https://example.com/anime/search?q='+enc(text),'Example Anime','Search anime')+link('https://example.org/anime','Example Toons','Open site')+link('https://example.net/anime','Example Simulcast','Open site')
  main.innerHTML='<section class="empty">'+label(group+' / Outside the local catalog')+'<h1>'+safe(term)+'</h1><p>Search on an external site. Availability unverified.</p><div class="external">'+rows+'</div></section>'
  $('#info').textContent='Web sources / No ranking for this title'
  return
 }
 main.innerHTML='<section class="empty">'+label('Offline catalog')+'<h1>No sample match</h1><p>Try a title, artist or sport from this review.</p><div class="buttons">'+['Rush','One Piece','LALA','NBA replays','YouTube F1'].map(s=>btn('example:'+s,s)).join('')+'</div></section>'
}
function search(term){
 const s=norm(term)
 const has=re=>re.test(s)
 const match=parts=>s&&s.split(' ').every(w=>norm(parts.join(' ')).split(' ').some(v=>v.startsWith(w)))
 const f=films.find(f=>match([f.title,f.year,f.cast,...f.tags,'movie film',[6,7].includes(f.i)?'spiderman spiderverse':'']))
 const t=tracks.findIndex(t=>match([t.artist,t.album,t.name,'song music spotify']))
 const nba=has(/\b(nba|lebron|curry|basketball|lakers|warriors|celtics|suns)\b/)
 const race=has(/\b(f1|formula 1|formula one|verstappen|bahrain|grand prix|qualifying)\b/)
 const book=has(/\b(anime|manga|one piece|one punch|saitama|luffy|opm)\b/)
 if(!s)return go('Empty')
 if(has(/^(play$|games?$|ps ?[45]|hdmi|playstation)/))return go('Play',Number(s.includes('5')),term)
 if(has(/manhwa|manhua|webtoon|comics?|solo leveling|tower of god|ultimate fallout/))return go('Read',has(/tower/)?2:Number(has(/comics?|fallout/)),term)
 const exact=termsExact(term)
 if(exact)return go('Movies',exact.i,term)
 if(has(/^(sports?|football|soccer|cricket|tennis|motogp)/))return sportsDirectory(term)
 if(has(/\b(youtube|yt)\b/))return go('YouTube',nba?1:book?3:has(/bunny|music|song|anuel|lala|spotify/)?2:has(/movies?|film|spider/)?4:0,term)
 if(book){
  if(!has(/one piece|one punch|saitama|luffy|opm/)&&!has(/^(anime|manga)$/))return go('Empty',0,term)
  const idx=has(/punch|saitama|opm/)?1:0,vol=s.match(/vol(?:ume)? (\d+)/)
  if((vol&&(+vol[1]>3||+vol[1]<1))||(idx&&has(/live action/)))return go('Empty',0,term)
  return has(/manga|vol|book/)?go('Manga',idx,term,vol?Number(vol[1])-1:0):go('Anime',idx,term,Number(has(/live action|2023/)))
 }
 if(nba||race&&!has(/movie|film|brad|pitt|2025/))return go(nba?'NBA':'F1',has(/practice|suns|condensed/)?2:has(/replay|qualifying|celtics/)?1:0,term)
 if(t>=0){recentsMode=false;return go('Music',s==='music'?lastTrack():t,term)}
 if(has(/spotify|music|song/))return clip(term,'Spotify')
 if(f||has(/^(movies|films|f1 movie|f1 the movie)$/))return go('Movies',f?.i||0,term)
 go('Empty',0,term)
}
let layer=''
function sheet(heading,body,eyebrow='Preview only'){
 layer=''
 modal.classList.remove('large');modal.innerHTML=label(eyebrow)+'<h2 id="heading">'+safe(heading)+'</h2>'+body+btn('close','← Back','dismiss')
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
 modal.querySelector('a,button')?.focus();cue('focus')
}
function action(key){
 const [op,val]=key.split(':'),n=Number(val),{type,i,mode}=state
 const ext=extra(op,n,val);if(ext)return
 switch(op){
 case 'explore':return go('F1')
 case 'tab':recentsMode=false;return go(nav[n],nav[n]==='Music'?lastTrack():0)
 case 'example':return search(val)
 case 'pick':return go('Movies',n,'',mode)
 case 'filter':return fresh()?go(type,i,state.term,Number(!mode)):directory()
 case 'config':return config()
 case 'toggle':{const s=services[n];if(items.has(s))items.delete(s);else items.add(s);writeSetting('services',[...items]);return config(n)}
 case 'apply':modal.close();return render('config')
 
 case 'format':return go(n===1?'Manga':'Anime',i,'',Number(n===2))
 case 'swap':return go(type,1-i)
 case 'vol':if(n===mode)return where();return go(type,i,'',n)
 case 'live':return go(type)
 case 'replay':return go(type,events[type]?spFirstReplay(type):1)
 case 'score':{const r=spRows(type);if(r&&r[i])SP.shown.add(r[i][3].id);return render('score')}
 case 'event':return n===i?where():go(type,n)
 case 'sportweb':return sitesFor()

 case 'tofilm':return go('Movies')
 case 'sportyt':return go('YouTube',Number(type==='NBA'))
 case 'topic':return go(type,n)
 case 'video':return clip(videos[i][n].slice(0,2).join(' ')+' '+(i<2?topics[i]:''))
 case 'clip':remember(i);return clip(target.query+' official music video')
 case 'where':return where()
 case 'close':return back()
 }
}
$('form').onsubmit=e=>{e.preventDefault();search(q.value)}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]')
 if(b){b.focus();action(b.dataset.do)}
})
function move(key){
 const root=modal.open?modal:$('#ui')
 const list=[...root.querySelectorAll('a,input,button:not([disabled])')]
 const el=document.activeElement
 if(!list.includes(el))return list[0].focus()
 const point=b=>{const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}
 const [x,y]=point(el),side=key==='ArrowLeft'||key==='ArrowRight'
 let nearest=Infinity,winner
 for(const b of list){
  const [u,v]=point(b)
  const d=(side?u-x:v-y)*(['ArrowRight','ArrowDown'].includes(key)?1:-1)
  const across=Math.abs(side?v-y:u-x)
  if(d<3||side&&across>el.offsetHeight*.55)continue
  const cost=d+across*(side?4:.76)
  if(cost<nearest){nearest=cost;winner=b}
 }
 if(winner){winner.focus({preventScroll:!modal.open});if(sound&&Date.now()-lastBeep>125){cue();lastBeep=Date.now()}}
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'||(e.key==='Backspace'&&e.target!==q)){e.preventDefault();return back()}
 if(e.target===q&&['ArrowLeft','ArrowRight'].includes(e.key)&&!(e.key==='ArrowRight'&&q.selectionStart===q.value.length)&&!(e.key==='ArrowLeft'&&q.selectionStart===0))return
 if(e.key.startsWith('Arrow')){e.preventDefault();return move(e.key)}
 if(!modal.open&&e.target!==q&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key.length===1&&e.key!==' '){q.focus();q.select()}
})
let lastBeep=0
$('#directory').onclick=directory
$('#mic').onclick=mic
$('#back').onclick=back
$('#fx').onclick=e=>{sound=!sound;e.target.textContent=sound?'Sound on':'Sound off';cue()}
$('#expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#tv').requestFullscreen()}catch{}}
window.onblur=()=>fx?.pause()
const enc=encodeURIComponent
function link(url,name,hint='',style='option'){
 const u=new URL(url)
 if(u.protocol!=='https:')return ''
 return '<a href="'+safe(u.href).replaceAll('"','%22')+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" class="'+style+'"><b>'+safe(name)+'</b>'+(hint?'<span>'+safe(hint)+' ↗</span>':'')+'</a>'
}
const yt=t=>'https://www.youtube.com/results?search_query='+enc(t)
const sp=t=>'https://open.spotify.com/'+(t.id?'track/'+t.id:'search/'+enc(t.name+' '+t.artist))
const txtSrc=(a,b)=>btn(a,'<b>'+b+'</b><span>→</span>','option')
const urlByService=(s,text)=>{
 const query=enc(text)
 return {'Netflix':'https://www.netflix.com/search?q='+query,'Prime Video':'https://www.primevideo.com/search/ref=atv_nb_sr?phrase='+query,'Apple TV':'https://tv.apple.com/search?term='+query,'Disney+':'https://www.disneyplus.com/search','Hotstar':'https://www.hotstar.com/in/explore'}[s]
}
const openService=(s,f)=>{
 const exact=s==='Apple TV'&&f.i===0
 const href=exact?'https://tv.apple.com/movie/f1-the-movie/umc.cmc.3t6dvnnr87zwd4wmvpdx5came':urlByService(s,f.title)
 return link(href,s,exact?'Film page':['Disney+','Hotstar'].includes(s)?'Open site':'Search')
}
// Pooled ranker (rank.js recommendFor): local catalog + online rows + services + taste, deduped, top five with diversity.
function topFive(f,fallback){
 let top=[]
 try{top=recommendFor(f,window.onlineRows||[]).top.filter(x=>x.f&&x.f!==f).map(x=>({f:x.f,why:x.why||x.reasons?.[0]||'Similar'}))}catch(e){top=[]}
 for(const c of fallback)if(top.length<5&&!top.some(x=>x.f===c.f))top.push(c)
 return top.slice(0,5)
}
function movie(i){
 if(!fresh())state.mode=0
 const f=films[i], ev=evidence[i],choices=pool(f,state.mode?'included':'all'), picks=state.mode?choices.slice(0,5):topFive(f,choices)
 target={title:f.title,query:f.title+' ('+f.year+')',group:'Movies'}
 main.style.setProperty('--tone',f.tags.includes('racing')?'#293841':'#552145')
 main.innerHTML='<section class="film">'+(i===0?image(base+'rb19.jpg','racePhoto'):image(f.art,'wash'))+
 image(f.art,'poster',f.title)+'<div class="about">'+label('Film &nbsp; / &nbsp; '+f.year+' &nbsp; / &nbsp; '+f.tags.slice(0,2).join(' · '))+
 '<h1 class="'+(f.title.length>25?'long':'')+'">'+f.title.replace(': ',':<br>')+'</h1><p>'+f.cast+' &nbsp; / &nbsp; <span>IMDb '+ev.rating.toFixed(1)+'/10</span></p><div class="buttons">'+
 btn('where','▶ &nbsp; Where to watch','cta first')+btn('config','My services')+btn('like',liked.has(i)?'♥ Liked':'♡ Like')+
 (f.tags.includes('racing')?btn('explore','F1 ↗'):'')+'</div></div></section>'+
 '<div class="shelfTitle"><h2>'+(picks.length===5?'Five similar films':picks.length+' matches')+'</h2><span id="detail"></span><div>'+btn('filter',state.mode?'✓ My services':fresh()?'All sources':'Sources')+' '+btn('pool','View all '+pool(f).length+' →')+'</div></div>'+
 '<section class="rail">'+picks.map(({f,why},n)=>btn('pick:'+f.i,'<div class="cover"><b>'+(n+1)+'</b>'+image(f.art,'',f.title)+'</div><strong>'+offerName(f.i)+' · '+evidence[f.i].rating.toFixed(1)+'</strong><small>'+why+'</small>','pick')).join('')+
 (picks.length<5?btn(state.mode?'filter':'reset',state.mode?'No more listings · Show all →':'Reset hidden films →','reset'):'')+'</section>'
 $('#info').textContent=fresh()?'JustWatch via TMDB · '+regional.region+' / Check plan':'Local picks  /  IMDb ratings  /  Web links'
}
let filterIndex=0,offset=0
function listPool(){
 const f=films[state.i],filters=['all',...labels,...(fresh()?['TMDB',...[...items].filter(x=>services.slice(0,5).includes(x))]:[])]
 const all=pool(f,filters[filterIndex]||'all')
 if(offset>=all.length)offset=0
 sheet('All recommendations','<div class="buttons wrap">'+filters.map((x,i)=>btn('list:'+i,i?x:'All',active(filterIndex===i))).join('')+'</div><p>'+(all.length?all.length+' matches · Choose a film or hide it from the pool.':'No matching titles from this source.')+'</p>'+
 all.slice(offset,offset+5).map(({f,reasons},j)=>'<div class="allrow">'+btn('choose:'+f.i,image(f.art)+'<span><b>'+(j+offset+1)+'　'+f.title+'</b><small>'+reasons.join(' · ')+'　/　'+offerName(f.i)+'</small></span>')+btn('hide:'+f.i,'Hide')+'</div>').join('')+
 (all.length>5?btn('nextset',offset+5>=all.length?'First page':'Next page','dismiss'):'')+(hidden.size?btn('reset','Restore hidden','dismiss'):''),f.title+' / Ranked on this device')
 modal.classList.add('large');layer='list'
}
let recentsMode=false
function music(i){
 const t=tracks[i], indices=recentsMode?recent.slice(0,5):fiveTracks(i)
 target={title:t.name,query:t.artist+' '+t.name,service:'Spotify'}
 main.style.setProperty('--tone',t.color)
 main.innerHTML='<section class="sleeve">'+label('Record shelf &nbsp; / &nbsp; '+t.year)+'<div class="album">'+image(t.art,'',t.album)+'</div><h2>'+t.album+'</h2><p>'+t.artist+'</p></section>'+
 '<section class="mix">'+label('Track selection &nbsp; / &nbsp; '+(recentsMode?'Recent in Afterburn':'Five similar songs'))+'<h1>'+t.name+'</h1><div class="buttons">'+
 '<a class="spotify first" href="'+sp(t)+'" target="_blank" rel="noopener noreferrer" data-track="'+i+'">'+image('art/spotify.svg')+(t.id?'Spotify ↗':'Search Spotify ↗')+'</a>'+btn('playlist','Playlist')+btn('clip','YouTube ↗')+btn('recent',recentsMode?'Similar':'Recent')+'</div>'+
 '<div class="columns"><span>#</span><span>Song</span><span>Artist</span><span>Year</span></div>'+
 (indices.map((n,k)=>{const s=tracks[n];return btn('track:'+n,'<span>'+image(s.art,'trackart')+'</span><b>'+s.name+'</b><span>'+s.artist+'</span><span>'+s.year+'</span>',k?'track':'track current')}).join('')||'<p>Choose a track to start your recent list.</p>')+'</section>'
 $('#info').textContent='Session picks  /  Spotify history disconnected'
}
function reading(i){
 const comic=i===1
 const book=['Solo Leveling','Ultimate Fallout','Tower of God'][i]
 const art=['solo','comic','tower'][i]
 const site=i===2?'https://www.webtoons.com/en/fantasy/tower-of-god/list?title_no=95':''
 target={title:book,query:book,group:comic?'Comics':'Manhwa'}
 main.style.setProperty('--tone',comic?'#633361':'#10425a')
 main.innerHTML='<div class="printscreen"></div><section class="words"><div class="formats">'+btn('tab:3','Manga')+btn('read:0','Manhwa',active(!comic))+btn('read:1','Comics',active(comic))+'</div><h1>'+book.replace(' ','<br>')+'</h1>'+label(target.group+' / '+(comic?'Issue 1':'Volume 1'))+'<p>'+['Chugong · DUBU','Marvel · 2011','SIU'][i]+'</p><div class="buttons">'+btn('sportweb','Reading sites →','cta first')+(comic?'':(site?link(site,'WEBTOON ↗','','outbtn'):'')+btn('read:'+(i?0:2),i?'Solo Leveling':'Tower of God'))+'</div></section><section class="keyart">'+image('art/'+art+'.jpg','',book)+'</section>'
 $('#info').textContent='Reading directory / No chapter linked'
}
let hdmi=readSetting('hdmi',[0,0])
function consoleView(i){
 const ps='PS'+(i+4), [p,signal]=[hdmi[i],signals[i]]
 target={title:ps}
 main.innerHTML='<div class="machine">'+image('art/ps'+(4+i)+'.png','system system'+i,ps)+'</div><section class="deck">'+label('Console inputs　/　Simulation')+'<h1>'+ps+'</h1><div class="buttons">'+[4,5].map((v,n)=>btn('console:'+n,'PS'+v,active(i===n))).join('')+'</div><p class="status '+(signal&&p?'green':'')+'">●　'+(p?'HDMI '+p:'Port unassigned')+'　 /　'+(signal?'Signal demo':'Inactive demo')+'</p><div class="buttons">'+btn('port',p?'Change port':'Assign HDMI','first')+btn('signal',signal?'Simulate off':'Simulate signal')+'</div><div class="buttons"><button data-do="switch" class="cta" '+(signal&&p?'':'disabled')+'>Switch to '+ps+' →</button>'+btn('games','Game shelf')+'</div></section>'
 $('#info').textContent='No device connected  /  HDMI preview'
}
const signals=[false,false]
const groups=[['Movies & TV','Movies','TV series','Drama'],['Watch anime','Anime'],['Read','Manga','Manhwa','Comics'],['Sports','NBA live','NBA replays','F1 live','F1 replays','Other live','Other replays']]
function directory(){
 sheet('Choose a source group',groups.map(([name,...keys],i)=>btn('folder:'+i,'<b>'+name+'</b><span>'+keys.length+' collections →</span>','option')).join('')+txtSrc('advice','Film discovery tools'),'Web sources / Browser sources')
}
function folder(i){
 const [name,...keys]=groups[i]
 sheet(name,keys.map((t,k)=>txtSrc('folderSites:'+i+'-'+k,t)).join(''),'Choose a collection')
 layer='group'
}
function sportsDirectory(term){
 sheet(term,'<p>Browse sports schedules or search for coverage. External pages can reveal scores.</p>'+txtSrc('sportdir:0','Live sports')+txtSrc('sportdir:1','Sports replays')+link(yt(term),'YouTube','Search'),'Sports / Choose a format')
}
function browserRows(group,current){
 const i=state.i,t=current?target.query:'',f=current&&state.type==='Movies'?evidence[i]:null
 const a=current&&state.type==='Anime'?books[i].title:''
 const phrase=current&&state.type==='Manga'?books[i].title:''
 const read=current&&state.type==='Read'?target.query:''
 const rows={
 'Movies':[['Example Movies',f?'example.com/movie/'+f.tmdb:'example.com/movies',f?'Film page':'Site'],['Example Cinema','example.org/films'],['Example Films','example.net/films']],
 Anime:[['Example Anime','example.com/anime'+(a?'/search?q='+enc(a):''),a?'Search':'Site'],['Example Toons','example.org/anime'],['Example Simulcast','example.net/anime']],
 Manga:[['Example Manga','example.com/manga'+(phrase?'/search?q='+enc(phrase):''),phrase?'Search':'Site'],['Example Reader','example.org/manga'],['MangaDex','mangadex.org','Bot check']],
 Manhwa:[['Example Manhwa','example.com/manhwa'+(read?'/search?q='+enc(read):''),read?'Search':'Manhwa'],['Example Webcomics','example.org/manhwa'],['WEBTOON','www.webtoons.com/en/']],
 }
 const fm=WEB_DIRECTORY[group]||[]
 const top=rows[group]||fm.slice(0,3).map(r=>[r.name,r.url.replace(/^https:\/\//,'').replace(/\/$/,'')])
 lastSites=[group,current]
 return top.map(([name,path,kind])=>link('https://'+path,name,(kind||'Site')+' · '+path.split('/')[0])).join('')+
  (fm.length?txtSrc('allsrc:'+Object.keys(WEB_DIRECTORY).indexOf(group),'All '+fm.length+' web sources'):'')
}
// Title search URLs verified on device or headless (Dec 2026). Others open the site home.
const SEARCH={'example.com':'/search?q=','example.org':'/search?q=','example.net':'/search?q='}
let lastSites=['Movies',false],allReturn=null
function allSources(k){
 const group=Object.keys(WEB_DIRECTORY)[k],[g,current]=lastSites,was=layer,title=current?target.query.replace(/ \(\d{4}\)$/,'').replace(/ · Vol\. \d+$/,''):''
 allReturn=was==='where'?where:()=>{sitesFor(g,current);if(was==='dirsites')layer='dirsites'}
 const rows=WEB_DIRECTORY[group].map(r=>{
  const host=new URL(r.url).hostname.replace(/^www\./,''),q=title&&SEARCH[host]
  return link(q?r.url.replace(/\/$/,'')+SEARCH[host]+enc(title):r.url,(r.star?'★ ':'')+r.name,(q?'Search “'+title+'”':r.note||'Site').slice(0,46)+(r.gate?' · bot check':''))
 }).join('')
 sheet('All '+WEB_DIRECTORY[group].length+' '+group+' sources'+(title?' · '+title:''),'<p>'+WEB_DIRECTORY[group].length+' sources from your own list · ★ starred in it. Ads, redirects and spoilers possible.</p><div class="srclist">'+rows+'</div>','Web sources / '+group)
 layer='allsrc'
}
function sitesFor(group=target.group,current=true){
 sheet(current?(target.title||target.query).split(' · ')[0]:group,'<p>External sites can show ads, redirects or spoilers. Playback and availability are unverified.</p>'+browserRows(group,current),group+' / Browser')
 layer='sites'
}
function where(){
 const {type,i,mode}=state
 if(type==='Music')return extra('playlist')
 const found=type==='Movies'?selected(i):[]
 const possible=type==='Anime'?[mode?'Netflix':'Crunchyroll']:type==='NBA'?['NBA League Pass']:type==='F1'?['F1 TV']:[]
 const listed=possible.filter(s=>items.has(s))
 const film=type==='Movies'
 const print=type==='Manga'
 const heading=print?'Where to read':'Where to watch'
 let body=''
 if(found.length){
  body+='<p>Listed on your services · '+regional.region+' · Verify your plan</p>'+found.map(s=>openService(s,films[i])).join('')
 }
 if(listed.length){
  const url=type==='Anime'?(mode?'https://www.netflix.com/title/80217863':'https://www.crunchyroll.com/series/'+(i?'G63K98PZ6/one-punch-man':'GRMG8ZQZR/one-piece')):type==='F1'?'https://f1tv.formula1.com/':'https://www.nba.com/schedule'
  body+=link(url,listed[0],type==='Anime'?'Series · check access':'Schedule · check access')
 }
 body+='<p class="fine">Web sources · External links may contain ads or spoilers. Playback unverified.</p>'+browserRows(target.group,true)
 if(film)body+=txtSrc('advice','Ratings & film discovery')
 sheet(target.query,body,heading+' / '+(found.length||listed.length?'My services + web':'Browser'))
 layer='where'
}
function config(focus){
 sheet('My services','<p>Select subscriptions you already have. '+(fresh()?'Region · '+regional.region:'Film listings offline. Web sources stay available.')+'</p>'+
 '<div class="servicegrid">'+services.map((t,n)=>btn('toggle:'+n,(items.has(t)?'✓　':'○　')+t,'checkoption')).join('')+'</div>'+btn('apply','Done','cta')+btn('credits','Credits','dismiss'),'Local settings')
 if(focus!==undefined)modal.querySelector('[data-do="toggle:'+focus+'"]').focus()
}
function clip(text,service='YouTube'){
 const spotify=service==='Spotify'
 sheet('Search '+service,'<p>'+safe(text)+'</p>'+link(spotify?'https://open.spotify.com/search/'+enc(text):yt(text),service,'Open search'),'External results may contain spoilers')
}
function mic(){
 sheet('Voice search','<p>Try a sample phrase. This simulates the result of the Google remote mic without recording audio.</p>'+['F1 The Movie','NBA replays','One Piece manga','PlayStation 4','Bad Bunny'].map(s=>txtSrc('phrase:'+s,s)).join(''),'Remote / Voice demo')
}
function extra(op,n,val){
 const {i,type}=state
 switch(op){
 case 'credits':sheet('Credits',image('art/tmdb.svg','logoTM','TMDB')+'<p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p><p>Regional watch listings by JustWatch via TMDB when enabled. Ratings from IMDb. Film connections via Cinetrii. Series artwork via TVmaze. Film search details and posters via Cinemeta. Pictures fetched by the public build also come from Wikipedia and Wikimedia Commons, Cover Art Archive, Open Library and TVmaze, and belong to their owners.</p>','Data sources');break
 case 'playlist':{const t=tracks[i];sheet(t.artist,link('https://open.spotify.com/playlist/'+t.playlist,'This Is '+t.artist,'Spotify playlist')+link(sp(t),t.name,t.id?'Track':'Search')+link(yt(t.artist+' '+t.name),'YouTube','Search'),'Music / Open externally');break}
 case 'trailer':clip(target.query+' official trailer');break
 case 'read':go('Read',n);break
 case 'console':go('Play',n);break
 case 'games':location.href='../edition/index.html#play';break
 case 'signal':signals[i]=!signals[i];render('signal');cue('grid');break
 case 'port':sheet('Assign PS'+(4+i),[0,1,2,3,4].map(a=>a&&a===hdmi[1-i]?'':txtSrc('assign:'+a,a?'HDMI '+a:'Unassigned')).join(''),'Example ports / Confirm actual TV labels');break
 case 'assign':hdmi[i]=n;signals[i]=false;writeSetting('hdmi',hdmi);modal.close();render('port');break
 case 'switch':if(signals[i]&&hdmi[i])sheet('HDMI '+hdmi[i],'<p>Demo only. On the TV, select this input using the Sony remote if app switching is unavailable.</p>','PS'+(4+i)+' / Input handoff');break
 case 'phrase':modal.close();search(val);break
 case 'folder':folder(n);break
 case 'allsrc':allSources(n);break
 case 'folderSites':{const [a,b]=val.split('-').map(Number);sitesFor(groups[a][1+b],false);layer='dirsites';dirParent=a;break}
 case 'sportdir':sitesFor(n?'Other replays':'Other live',false);break
 case 'advice':{const viaWhere=layer==='where';const ev=type==='Movies'?evidence[i]:null
 sheet('Film discovery',link('https://cinetrii.com/'+(ev&&i!==15?'movie/'+ev.imdb:''),'Cinetrii','Film connections')+link('https://movielens.org/','MovieLens','Personal recommendations')+link('https://mdblist.com/','MDBList','Ratings & lists')+(ev?link('https://www.imdb.com/title/'+ev.imdb+'/','IMDb',ev.rating.toFixed(1)+' / 10'):'')+'<p>MovieLens and MDBList open separately. Their account data stays with them.</p>','WEB_DIRECTORY / Recommendation tools');if(viaWhere)layer='advice';break}
 case 'recent':recentsMode=!recentsMode;render('recent');break
 case 'pool':filterIndex=0;offset=0;listPool();break
 case 'list':filterIndex=n;offset=0;listPool();break
 case 'nextset':offset+=5;listPool();break
 case 'choose':layer='';modal.close();go('Movies',n);break
 case 'hide':toggleTaste(hidden,'hidden',n);listPool();break
 case 'reset':hidden.clear();writeSetting('hidden',[]);if(modal.open)listPool();else render();break
 case 'like':toggleTaste(liked,'likes',i);render('like');cue('save');break
 case 'track':remember(n);recentsMode=false;go('Music',n);break
 default:return false
 }
 return true
}
let dirParent=0
modal.addEventListener('close',()=>{if(modal.open)return;modal.classList.remove('large');if(layer==='list'&&state.type==='Movies')render('pool');layer=''})
document.addEventListener('click',e=>{
 const a=e.target.closest('a')
 if(a&&state.type==='Music'){remember(state.i);fx?.pause()}
})

const initial=location.hash.slice(1).split('-')
go(nav.includes(initial[0])?initial[0]:'Movies',/^\d{1,2}$/.test(initial[1])&&({Music:5,Movies:12,Anime:2,Manga:2,NBA:3,F1:3,YouTube:5}[initial[0]]>+initial[1])?+initial[1]:0)

if(initial[2]==='config')config()
