'use strict';
const $=id=>document.getElementById(id), stage=$('screen');
const art=(file,css='',alt='')=>'<img class="'+css+'" alt="'+alt+'" src="assets/'+file+'">';
const icons={
 search:'<circle cx="10.5" cy="10.5" r="7.6"/><path d="M16 16l5 5"/>',
 apps:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 play:'<path fill="currentColor" d="M6 4L20 12 6 20Z"/>',
 plus:'<path d="M12 3v18M3 12h18"/>',check:'<path d="M3 13l6 6L21 5"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6"/>',
 flag:'<path d="M4 22V3M5 5c5-6 9 5 16-1v10c-7 6-11-5-16 1"/>',
 right:'<path d="M4 12h16m-7-7 7 7-7 7"/>'
};
const icon=k=>k?'<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[k]+'</svg>':'';
const mark='<svg viewBox="0 0 144 58" aria-hidden="true"><g transform="translate(15 2) skewX(-13)"><path d="M0 0h14l5 18 7-18h14L25 32v21H11V32zM42 0h14v19L66 0h15L66 25l14 28H64L56 33v20H42zM81 0h13l1 29 8-29h11l1 29 8-29h13l-17 53h-14l-1-23-7 23H83z"/></g></svg>';
const stroke='<svg class="under" viewBox="0 0 300 28" preserveAspectRatio="none" aria-hidden="true"><path d="M1 20 Q130 -4 289 7 L261 9 300 10Q130 9 1 26L28 20Z M17 28L209 13Q89 25 17 28"/></svg>';
let page='home', sound=false, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches, playing, backStack=[], peek=null, saved=new Set(),pin=0;
const btn=(id,s,css='',label='')=>'<button data-id="'+id+'" class="'+css+'" '+(label?'aria-label="'+label+'"':'')+'>'+s+'</button>';
const row=(s,css='')=>'<div class="group '+css+'">'+s+'</div>';
const actions=(...a)=>row(a.map(([t,id,k],n)=>btn(id,icon(k)+t,'btn '+(n?'':'primary'))).join(''),'actions');
const tag=s=>'<div class="tag">'+s+'</div>';
const save=id=>saved.has(id)?['Saved','save','check']:['Save','save','plus'];
const header=(tab)=>row(btn('home',mark,'brand','Afterburn home')+'<nav class="menu">'+[['Home','home'],['Watch','watch'],['Music','music'],['Play','play'],['Sports','nba']].map(([t,id])=>btn(id,t,t===tab?'on':'')).join('')+'</nav><div class="tools">'+btn('search',icon('search'),'','Search')+btn('apps',icon('apps'),'','Apps and web')+btn('audio',icon(sound?'sound':'mute'),'','Sound')+btn('space','<span class="avatar">Y</span>youknow_who','user')+'</div>','topnav');
const flag='<i></i> Formula 1';
const scene=(css,tab,s)=>'<div class="scene '+css+'">'+(css!=='masked'?'<header>'+header(tab)+'</header>':'')+s+'</div>';
const albums=[
 ['Bad Bunny','Un Verano Sin Ti','un-verano-sin-ti','Moscow Mule','#a32b1b','2022'],
 ['Bad Bunny','DeBÍ TiRAR MáS FOToS','debi-tirar-mas-fotos','BAILE INoLVIDABLE','#35663b','2025'],
 ['Anuel AA','Real Hasta la Muerte','real-hasta-la-muerte','Brindemos','#064c69','2018'],
 ['Myke Towers','LA VIDA ES UNA','la-vida-es-una','LALA','#24587b','2023'],
 ['Lewis Capaldi','Divinely Uninspired To A Hellish Extent','divinely-uninspired-to-a-hellish-extent','Someone You Loved','#9a2022','2019']
];
const films=[
 ['Spider-Man','Across the Spider-Verse','spider-verse',2023,'Miles Morales, a leap of faith and a whole new Spider Society.','#642881'],
 ['Spider-Man','Into the Spider-Verse','spidermanintothespiderverse',2018,'Start with the first chapter of Miles Morales’ story.','#863052'],
 ['The Mitchells','vs. the Machines','themitchellsvsthemachines',2021,'Family chaos meets comic-book energy on a road trip.','#9b5130'],
 ['Hotel','Transylvania','hoteltransylvania',2012,'Another father and daughter, with a castle full of monsters.','#334886'],
 ['Cloudy with a Chance','of Meatballs','cloudywithachanceofmeatballs',2009,'An inventor with big ambitions and a town in his way.','#397191'],
 ['Cloudy with a Chance','of Meatballs 2','cloudy2',2013,'Return to the island for another impossible adventure.','#0f695c']
];
const cases=[['Spider-Man 2','spider-man-case.png','PS5','Physical edition'],['Ghost of Tsushima','ghost-case.png','PS4','Director’s Cut'],['Gran Turismo 7','gt7-case.png','PS5','Standard Edition promotion'],['God of War Ragnarök','gow-case.png','PlayStation','Launch Edition promotion'],['Tekken','tekken.jpg','Original PlayStation','Archive selection']];
const idFor=(base,i)=>base+(i||'');
const intro=()=>scene('home','Home',art('rb19.jpg','speed','Red Bull Racing RB19 at night')+'<div class="trackshade"></div><div class="lead">'+tag(flag+' &nbsp; / &nbsp; Driver collection')+'<div class="bigtype"><h1>Simply</h1><span class="slope">Lovely'+stroke+'</span></div>'+actions(['Explore F1','race','flag'],save('home'))+'</div><div class="hotline"><i></i> Bahrain &nbsp; / &nbsp; RB19</div><div class="quickwrap"><div class="sectionTitle"><h2>Quick access</h2><span>Handpicked for you</span></div>'+row([
 btn('nba',art('curry-action.png')+art('lebron-2024.jpg')+art('nba-mark.svg','league','NBA'),'ball','NBA'),
 btn('music','<div class="lp"></div>'+art('un-verano-sin-ti.jpg','mini')+'<span class="name">Latin heat</span>','audio'),
 btn('play',art('ps1.png')+'<span class="name">PlayStation</span>','ps'),
 btn('manga',art('one-piece.jpg')+art('one-punch-man.jpg')+'<span class="name">Manga</span>','anime'),
 btn('watch',art('spider-verse.jpg')+'<span class="name">Spider-Verse</span>','film')
 ].join(''),'quick')+'</div>');
function album(i){
 const [name,title,file,pick,color,year]=albums[i];
 return scene('music','Music','<div style="position:absolute;inset:0;z-index:-2;background:linear-gradient(118deg,#100d11 6%,'+color+' 100%)"></div><div class="lead">'+tag('Record shelf &nbsp; / &nbsp; '+year)+'<h1 class="'+(name.length>10?'long':'')+'">'+name+'</h1><p>'+title+'</p>'+actions(['Track pick','track','right'],save(page))+'</div><div class="record"><div class="lp"></div>'+art(file+'.jpg','',title)+'</div><div class="discs"><h2>On rotation</h2>'+row(albums.map(([a,t,f,p,c,y],j)=>btn(idFor('music',j),art(f+'.jpg')+'<span>'+a+'<small>'+y+'</small></span>',i===j?'selected':'',t)).join(''),'rack')+'</div>')
}
function film(i){
 const [t,s,f,y,d,c]=films[i];
 return scene('watch','Watch','<div style="position:absolute;inset:0;background:linear-gradient(115deg,#120e1c 22%,'+c+');z-index:-2"></div>'+art(f+'.jpg','featureposter',t+' '+s)+'<div class="lead">'+tag('Animation &nbsp; / &nbsp; '+y)+'<h1 style="font-size:'+(i>=4?4.25:5.25)+'cqw">'+t+'<br><em>'+s+'</em></h1><p>'+d+'</p>'+actions(['Where to watch','where','search'],save(page))+'</div><div class="reel"><h2>Five more like this</h2>'+row(films.map(([a,b,file],j)=>i===j?'':btn(idFor('watch',j),art(file+'.jpg','',a+' '+b))).join(''),'flex')+'</div>')
}
function manga(sea){
 return scene('comics '+(sea?'sea':''),'Watch','<div class="lead">'+tag('Manga library &nbsp; / &nbsp; Volume 1')+'<h1>'+(sea?'One<br>Piece':'One-Punch<br>Man')+'</h1><p>'+(sea?'Eiichiro Oda':'ONE &amp; Yusuke Murata')+'</p>'+actions(['Find anime','where','search'],[sea?'One-Punch Man':'One Piece',sea?'manga':'sea','right'])+'</div><div class="book">'+art((sea?'one-punch-man':'one-piece')+'.jpg')+'</div><div class="book b">'+art((sea?'one-piece':'one-punch-man')+'.jpg')+'</div><div class="btns">VIZ &nbsp; / &nbsp; Print editions</div>')
}
function nba(){
 return scene('arena','Sports','<div class="arc"></div><div class="panel">'+art('curry-action.png')+'<span>Paris &nbsp; / &nbsp; Aug 2024</span></div><div class="panel next">'+art('lebron-2024.jpg')+'<span>Team USA &nbsp; / &nbsp; Jul 2024</span></div><div class="lead">'+art('nba-mark.svg','league','NBA')+'<h1>Curry<br><span>×</span> LeBron</h1><p>Two players. One summer.</p></div>'+row([['Curry','curry'],['LeBron','james'],['Replays','replays'],['Formula 1','race']].map(([t,p])=>btn(p,t,'btn')).join(''),'bench'))
}
function shot(curry){
 return scene('shot','Sports','<div style="position:absolute;inset:0;background:linear-gradient(100deg,#0a0d16 25%,'+(curry?'#243973':'#791c26')+');z-index:-1"></div>'+art(curry?'curry-shot.jpg':'lebron-action.jpg','photo')+'<div class="lead">'+tag(curry?'Stephen Curry':'LeBron James')+'<h1>'+(curry?'From<br>deep':'At the<br>rim')+'</h1><p>'+(curry?'February 10, 2024<br>Garrett Ellwood / NBAE via Getty Images':'January 29, 2024<br>Los Angeles Lakers / NBAE')+'</p></div>'+row(btn('replays','Find replays','btn')+btn(curry?'james':'curry',curry?'LeBron':'Curry','btn')+btn('nba','NBA','btn'),'bench'))
}
function race(){
 return scene('pit','Sports','<div class="speedmarks"></div>'+art('max.jpg','driver','Max Verstappen')+'<div class="lead">'+tag(flag+' &nbsp; / &nbsp; Driver profile')+'<h1>Max<br>Verstappen</h1><p>Race weekend &nbsp; / &nbsp; Results hidden</p>'+actions(['Sessions','sessions','flag'],['NBA','nba'])+'</div>'+row(btn('rb','2023　 RB19')+btn('mc','1988　 MP4/4'),'sessions'))
}
function car(rb){
 return scene('car','Sports',tag(flag+' &nbsp; / &nbsp; Archive &nbsp; / &nbsp; '+(rb?'2023':'1988'))+'<h1>'+(rb?'Red Bull RB19':'McLaren MP4/4')+'</h1>'+actions([rb?'1988 · MP4/4':'2023 · RB19',rb?'mc':'rb'],['Driver profile','race'])+art(rb?'rb19.jpg':'mp4-4.jpg','wide '+(rb?'rb':''))+(rb?'<p class="aside">Bahrain<br>Oracle Red Bull Racing</p>':''))
}
function play(){
 return scene('paper','Play','<div class="bands"><i></i><i></i><i></i><i></i></div>'+art('ps1.png','console','Original PlayStation')+'<div class="lead">'+tag('PlayStation &nbsp; / &nbsp; Originals')+'<h1>Press<br>Start</h1>'+actions(['Explore games','game','play'],['PS4 / PS5','input'])+'</div>'+row(btn('game4',art('ps-classic.png')+'Classic')+btn('game',art('ps5-logo.png')+'Modern')+btn('game1',art('ghost-case.png')+'Ghost of Tsushima')+btn('game2',art('gt7-case.png')+'Gran Turismo 7'),'bench'))
}
function game(i){
 const [t,f,p,d]=cases[i]
 return scene('game','Play',art(f,'box',t)+'<div class="lead">'+(p==='PS5'?art('ps5-logo.png','ps5','PS5'):tag(p))+'<h1>'+t+'</h1><p>'+d+'</p>'+actions(['Console input','input'],save(page))+'</div>'+row(cases.map(([name],j)=>btn(idFor('game',j),name,i===j?'activeGame':'')).join(''),'bench'))
}
function searchStudy(){
 const picks=films.slice(1).map(([t,s,f,y],i)=>btn('watch'+(i+1),art(f+'.jpg')+'<span>'+(['Into the Spider-Verse','The Mitchells vs. the Machines','Hotel Transylvania','Cloudy with a Chance of Meatballs','Cloudy with a Chance of Meatballs 2'][i])+'</span><small>'+y+'</small>')).join('')
 return scene('querypage','','<div class="phrase">'+icon('search')+'Spider-Man: Across the Spider-Verse</div><div class="querycase">'+tag('Exact match')+row(btn('watch',art('spider-verse.jpg','',nameOf('watch')),'direct'))+'</div><div class="results">'+tag('Five similar films')+row(picks,'flex')+row('<span>Subscriptions not configured</span>'+btn('services','My services','btn'),'status')+'</div>')
}
const names={home:'Home',watch:'Watch',music:'Music',play:'Play',nba:'NBA',race:'Formula 1',curry:'Stephen Curry',james:'LeBron James',manga:'One-Punch Man',sea:'One Piece',mc:'McLaren MP4/4',rb:'Red Bull RB19',game:'Games',search:'Search',where:'Viewing options',apps:'Apps & Web',space:'My Space',saved:'Wishlist',services:'My services',lock:'Private profile',sessions:'Race weekend',browser:'Browser',replays:'NBA replays',input:'Console input'}
function nameOf(id){
 if(id.startsWith('music'))return albums[Number(id.slice(5))][1]
 if(id.startsWith('watch'))return films[Number(id.slice(5))].slice(0,2).join(' ')
 if(id.startsWith('game'))return cases[Number(id.slice(4))][0]
 return names[id]||id
}
function list(tab,tagline,title,info,items,foot=''){
 return scene('panelmenu',tab,'<div class="lead">'+tag(tagline)+'<h1>'+title+'</h1><p>'+info+'</p></div>'+row(items.map(([label,hint,id])=>btn(id,label+'<span>'+hint+'</span>','row')).join(''),'list')+'<p class="review">'+foot+'</p>')
}
const movieSources=['Example Movies','Example Cinema','Example Films'],mangaSources=['Example Manga','Example Reader','Example Anime'];
let query='Spider-Man Across the Spider-Verse',origin='watch'
const visitorArt=id=>id.startsWith('music')?albums[Number(id.slice(5))][2]+'.jpg':id.startsWith('game')?cases[Number(id.slice(4))][1]:id.startsWith('watch')?films[Number(id.slice(5))][2]+'.jpg':id==='sea'?'one-piece.jpg':id==='manga'?'one-punch-man.jpg':'rb19.jpg'
function draw(id){
 if(id.startsWith('music'))return album(Number(id.slice(5)))
 if(id.startsWith('watch'))return film(Number(id.slice(5)))
 if(id.startsWith('game'))return game(Number(id.slice(4)))
 switch(id){
 case 'home':return intro()
 case 'play':return play()
 case 'race':return race()
 case 'nba':return nba()
 case 'manga':case 'sea':return manga(id==='sea')
 case 'mc':case 'rb':return car(id==='rb')
 case 'curry':case 'james':return shot(id==='curry')
 case 'search':return searchStudy()
 case 'where':return list('Watch','Selected title','Where to<br>watch',query,[['My services','Not configured','services'],['Try in browser','Three source choices','browser'],['Back to title','Return',origin]],'Confirm country, edition and season before showing availability.')
 case 'browser':return list('Watch','Browser preview','Search<br>on site',query,(origin==='manga'||origin==='sea'?mangaSources:movieSources).map(s=>[s,'Manual search','manual']),'Web sources · Three example homepages. No verified playback or automatic queries.')
 case 'apps':return list('','Quick access','Apps &<br>Web','Keep your most-used destinations close.',[['YouTube','Channels & video','youtube'],['Spotify','Albums & artists','music'],['Web','Search & bookmarks','manual'],['PlayStation','HDMI setup','input'],['Search','Titles & genres','search']])
 case 'space':return list('','youknow_who','My Space','Your saved picks stay in this preview until you reload.',[['Wishlist',saved.size+' saved','saved'],['My services','Not configured','services'],['Activity','Tracking off','time'],['TV & inputs','Check later','input'],['Lock preview','Demo only','lock']])
 case 'saved':return list('','youknow_who','Wishlist',saved.size?'Choose a saved pick.':'Use Save on an album, film or game.',[...Array.from(saved).slice(-5).reverse().map(id=>[nameOf(id),'Open',id]),['Home','Explore','home']],saved.size>5?'Showing your five latest saves.':'')
 case 'services':return list('','Private setup','My<br>services','Check your subscriptions before showing browser options.',[['Country','Unknown','setup'],['Subscriptions','Choose later','setup'],['Search study','Sample results','search']])
 case 'sessions':return list('Sports','Formula 1','Race<br>weekend','Spoilers hidden. Select a session to check viewing options.',[['Practice','Check schedule','sport'],['Qualifying','Find replays','sport'],['Grand Prix','Find broadcaster','sport'],['Car archive','RB19','rb']])
 case 'replays':return list('Sports','NBA','Replays','External pages may show results.',[['My broadcaster','Check region','services'],['Example Hoops Replays','Browser option','sport'],['Example Courtside Replays','Browser option','sport'],['Example Game Archive','Browser option','sport']])
 case 'input':return list('Play','Console setup','PlayStation','Check the HDMI label next to your console cable.',[['Console port','Not mapped','port'],['Use INPUT','Physical remote','port'],['Game library','Explore','game']])
 case 'lock':return scene('masked','','<header>'+mark+'</header><div class="lead">'+tag('Private profile')+'<h1>youknow_who</h1><p>Demo only. Use four zeros.</p><div class="dots">'+[0,1,2,3].map(n=>'<i class="'+(n<pin?'filled':'')+'"></i>').join('')+'</div></div>'+['123','456','789','d0g'].map((s,r)=>row([...s].map(c=>btn('pin'+c,c==='d'?'Delete':c==='g'?'Guest':c,c==='d'||c==='g'?'small':'')).join(''),'nums num'+r)).join(''))
 case 'guest':return scene('masked','','<header>'+mark+'</header><div class="lead">'+tag('Guest')+'<h1>Welcome</h1><p>Private selections are hidden.</p>'+actions(['Private profile','lock'])+'</div>')
 }
}
const notes={
 search:'Sample search. Right moves from the exact match to five films. Select a poster for details.',
 home:'Night race photography and hand lettering. Down reaches your five shortcuts.',
 music:'Choose another sleeve below. The record stays still and no song autoplays.',
 watch:'Five related films from the supplied posters. Select one to bring it forward.',
 play:'The four colors carry the original PlayStation identity across the page.',
 race:'A 2026 portrait sits separately from the two historical car photographs.',
 nba:'Two distinct photographs from the summer of 2024. Select a player for the full game photo.',
 lock:'Storyboard keypad only. Four zeros preview the unlock. No real credentials.',
 manga:'The print cover stays separate from anime availability.',
 input:'No TV commands are sent. The physical remote is the fallback.',
 game:'Packaging and release artwork are distinct from game ownership.'
}
const pageOptions=['home','lock','nba','curry','james','watch','manga','sea','music','music1','music2','music3','music4','play','game','game1','game2','game3','game4','race','rb','mc','sessions','search','where','browser','apps','space','saved','input']
pageOptions.forEach(id=>$('page').append(new Option(names[id]||nameOf(id),id)))
const sounds=Object.fromEntries(['court','grid','save','focus','unlock'].map(k=>[k,new Audio('assets/'+k+'.wav')]))
function silence(){if(playing){playing.pause();playing=null}}
function cue(k){silence();if(!sound||!sounds[k])return;playing=sounds[k];playing.currentTime=0;playing.volume=.55;playing.play().catch(()=>{})}
let handle=null
function focus(el){
 if(!el)return
 stage.querySelectorAll('.current').forEach(x=>x.classList.remove('current'))
 el.classList.add('current');el.focus({preventScroll:true})
}
const active=()=>stage.querySelector('.current')
function view(id,restore,mode='turn'){
 clearTimeout(handle);silence();peek=null
 page=id
 if(id==='lock'||id==='guest'){pin=0;backStack=[];mode='';origin='watch';query=nameOf(origin)}
 const previous=stage.lastElementChild
 if(previous&&mode==='turn'&&!reduced){
 previous.inert=true;previous.classList.remove('turn','inword');previous.querySelector('.shade')?.remove()
 stage.replaceChildren(previous)
 handle=setTimeout(()=>previous.remove(),300)
 }else stage.replaceChildren()
 stage.insertAdjacentHTML('beforeend',draw(id))
 const screen=stage.lastElementChild
 if(['saved','space','where','browser'].includes(id)){
  const thumbs=['saved','space'].includes(id)?Array.from(saved).slice(-5):[origin]
  screen.querySelector('.lead').insertAdjacentHTML('beforeend','<div class="previewRow">'+thumbs.map(t=>art(visitorArt(t))).join('')+'</div>')
 }
 if(!reduced&&mode)screen.classList.add(mode)
 const entries=[...screen.querySelectorAll('button')]
 const first=screen.querySelector(id==='lock'?'[data-id="pin5"]':'.group:not(.topnav) button')
 focus(entries[restore]||first)
 $('page').value=pageOptions.includes(id)?id:''
 $('caption').textContent=notes[id]||notes[id.replace(/\d+$/,'')]||'Design preview. External actions are simulated.'
 cue(mode==='inword'?'unlock':id==='nba'?'court':id==='race'?'grid':'')
}
function closeSheet(){
 stage.querySelector('.shade')?.remove()
 if(peek){stage.lastElementChild.querySelectorAll(':scope > *').forEach(el=>el.inert=false);focus(peek)}
 peek=null;silence()
}
function sheet(t,p){
 silence();peek=active()
 const el=stage.lastElementChild
 Array.from(el.children).forEach(child=>child.inert=true)
 el.insertAdjacentHTML('beforeend','<div class="shade"><div role="dialog" aria-modal="true" class="sheet"><h2>'+t+'</h2><p>'+p+'</p>'+btn('close','Back','btn')+'</div></div>')
 focus(el.querySelector('.shade button'))
}
function toggleAudio(){
 sound=!sound;$('fx').setAttribute('aria-pressed',sound);$('fx').textContent=sound?'Sound on':'Sound off'
 stage.querySelectorAll('[data-id="audio"]').forEach(el=>el.innerHTML=icon(sound?'sound':'mute'));cue('focus')
}
function back(){
 if(peek)return closeSheet()
 if(page==='guest')return view('lock')
 if(page==='lock'){if(pin>0)enterPin('d');return}
 const latest=backStack.pop()||['home']
 view(...latest)
}
function enterPin(x){
 if(x==='g')return view('guest')
 pin=x==='d'?Math.max(pin-1,0):x==='0'?pin+1:0
 if(pin===4){pin=0;return view('home',undefined,'inword')}
 stage.querySelectorAll('.dots i').forEach((i,n)=>i.classList.toggle('filled',n<pin))
}
function openTarget(btnEl){
 const to=btnEl.dataset.id
 // Open the contextual review from the selected poster, sleeve or sports page.
 if(['search','track','where','youtube','sessions','replays','input','setup'].includes(to)){
  const context=page.startsWith('watch')?'Movies-'+(6+Number(page.slice(5))):
   page.startsWith('music')?'Music-'+[1,0,3,2,4][Number(page.slice(5))]:
   ({sea:'Anime-0',manga:'Anime-1',nba:'NBA',curry:'NBA',james:'NBA',race:'F1',mc:'F1',rb:'F1'})[page]
  const dest=({youtube:'YouTube',sessions:'F1',replays:'NBA-1',input:page==='game2'||page==='game3'||page==='game'?'Play-1':'Play',setup:'Movies'})[to]||context||'Movies'
  silence()
  location.href='../fusion/index.html?home#'+dest+(to==='setup'?'-0-config':'')
  return
 }
 if(to==='close')return closeSheet()
 if(to==='audio')return toggleAudio()
 if(to.startsWith('pin'))return enterPin(to.at(-1))
 if(to==='save'){
  if(saved.has(page))saved.delete(page);else saved.add(page)
  const [label,_,sym]=save(page);btnEl.innerHTML=icon(sym)+label
  if(saved.has(page))cue('save');else silence()
  return
 }
 if(to==='track'){
 const [a,t,f,p]=albums[Number(page.slice(5))]
 return sheet(p,a+' &nbsp; / &nbsp; '+t+'<br><br>In the TV app this would open the selected track in Spotify. If a direct link fails, search for the artist and track there.')
 }
 const dialogs={
  manual:['Browser preview','The finished hub would show the destination before opening it. No browser search runs in this storyboard.'],
  youtube:['YouTube','Pinned channels and searches would open in the YouTube app.'],
  sport:['Results hidden','Schedules, replays and broadcaster availability still need a regional source. No live feed is connected.'],
  setup:['My services','Select services during setup. The hub cannot infer a subscription from an installed app.'],
  port:['Physical input','Press INPUT on the Sony remote and choose the port with the console picture. The hub has no control of this TV.'],
  time:['Tracking off','The plan separates time in the hub, verified viewing and manually logged play. No time is being recorded.']
 }
 if(dialogs[to])return sheet(...dialogs[to])
 if(to==='where'){query=nameOf(page);origin=page}
 if(to===page){focus(stage.lastElementChild.querySelector('.group:not(.topnav) button'));return}
 if(to===origin&&page==='where'&&backStack.at(-1)?.[0]===origin)return back()
 const restore=[...stage.lastElementChild.querySelectorAll('button')].indexOf(btnEl)
 if(to==='home')backStack=[];else{backStack.push([page,restore]);if(backStack.length>40)backStack.shift()}
 view(to)
}
function move(direction){
 if(peek)return
 const screen=stage.lastElementChild
 screen.getAnimations({subtree:true}).forEach(a=>a.finish())
 const rows=[...screen.querySelectorAll('.group')].map(r=>[...r.querySelectorAll('button')])
 const here=active(),r=rows.findIndex(row=>row.includes(here));if(r<0)return
 const c=rows[r].indexOf(here)
 if(here.closest('.list')){
  if(direction==='Down'||direction==='Up'&&c>0){
   const item=rows[r][c+(direction==='Down'?1:-1)]
   if(item){focus(item);silence()}
   return
  }
  if(direction==='Left'||direction==='Right')return
 }
 if(here.closest('.topnav')&&direction==='Down'&&screen.querySelector('.list')){
  focus(screen.querySelector('.list button'));silence();return
 }
 let dest
 if(direction==='Left'||direction==='Right'){
  dest=rows[r][c+(direction==='Left'?-1:1)]
  if(page==='search'&&r===1&&direction==='Right')dest=rows[2][0]
  if(page==='search'&&r===2&&c===0&&direction==='Left')dest=rows[1][0]
 }
 else{
  const neighbors=rows[r+(direction==='Up'?-1:1)]
  if(neighbors){
   const mid=el=>el.getBoundingClientRect().left+el.offsetWidth/2
   dest=neighbors.reduce((a,b)=>Math.abs(mid(a)-mid(here))<Math.abs(mid(b)-mid(here))?a:b)
  }
 }
 if(page==='search'&&r===2&&direction==='Up')dest=rows[0][6]
 if(page==='search'&&r===0&&direction==='Down')dest=c>2?rows[2][Math.min(4,c-3)]:rows[1][0]
 if(page==='search'&&r===1&&direction==='Down')dest=rows[2][0]
 if(dest){focus(dest);silence()}
}
stage.onclick=e=>{const el=e.target.closest('button');if(el){focus(el);openTarget(el)}}
stage.onfocusin=e=>{if(e.target.tagName==='BUTTON'&&!e.target.classList.contains('current'))focus(e.target)}
document.addEventListener('keydown',e=>{
 if(e.target.tagName==='SELECT'&&!['ArrowLeft','ArrowRight','Escape'].includes(e.key))return
 if(e.key==='Enter'&&!e.repeat&&active()&&stage.contains(e.target)){
  e.preventDefault()
  openTarget(active())
  return
 }
 if(e.key.startsWith('Arrow')){e.preventDefault();move(e.key.slice(5))}
 else if(e.key==='Escape'||e.key==='Backspace'){e.preventDefault();back()}
 else if(page==='lock'&&/^[0-9]$/.test(e.key)&&!e.repeat)enterPin(e.key)
 else if(e.key==='Enter'&&e.repeat)e.preventDefault()
})
$('page').onchange=e=>{backStack=[];view(e.target.value)}
$('fx').onclick=toggleAudio
$('replay').onclick=()=>{backStack=[];view('home',undefined,'inword')}
$('motion').setAttribute('aria-pressed',reduced)
$('motion').onclick=()=>{reduced=!reduced;$('motion').setAttribute('aria-pressed',reduced)}
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen();focus(active())}catch{$('caption').textContent='Full screen unavailable. Try your browser’s full-screen command.'}}
window.addEventListener('blur',silence)
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
view(location.hash==='#play'?'play':'home',undefined,'')
