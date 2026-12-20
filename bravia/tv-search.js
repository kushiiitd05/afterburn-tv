// TV search controls. Only deliberate selections send queries outside the app.
;(() => {
 const launch=(path,params={})=>{
   location.href='https://controls.invalid/'+path+'?'+new URLSearchParams(params)
 }
 const header=$('header')
 const shortcuts=document.createElement('button')
 shortcuts.id='appTray';shortcuts.textContent='Apps'
 shortcuts.onclick=()=>launch('apps')
 header.insertBefore(shortcuts,soundSwitch)
 const online=document.createElement('button')
 online.id='catalog';online.textContent='Online'
 header.insertBefore(online,shortcuts)
 const title=()=>state.type==='Anime'?books[state.i].title:state.type==='Music'?target.query:state.term||target.title||''
 const serviceQuery=()=>state.type==='Music'?target.query:state.type==='Anime'?books[state.i].title:target.title||state.term
 const appPicker=(q,music=false)=>launch('find',{q,music:music?'1':'0'})
 let term='',sequence=0,results=[],category='',offset=0
 function choices(query){
   term=query.trim()
   if(!term)return launch('keyboard')
   sheet(term,'<p>Select a catalog to send this search to. Results don’t confirm streaming access.</p>'+
     txtSrc('lookup:movies','Movies · Wikipedia')+txtSrc('lookup:shows','TV & anime · TVmaze')+
     txtSrc('lookup:music','Songs · iTunes')+txtSrc('findterm','Find in TV apps'),'Online search')
   if(state.type==='Music')modal.querySelector('[data-do="lookup:music"]').focus()
   if(state.type==='Anime')modal.querySelector('[data-do="lookup:shows"]').focus()
 }
 online.onclick=()=>choices(title())
 const near=search
 const unsupported=t=>/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(t)
 const sportsAlias=/^(?:formula (?:one|1)|f1|nba|basketball|warriors|celtics|suns|lakers|curry|lebron|verstappen)(?: (?:live|highlights?|replays?|practice|qualifying|condensed|grand prix))?$/i
 const sportsTerm=/\b(?:nba|basketball|formula one|formula 1|f1|grand prix|lebron|curry|lakers|warriors|celtics|suns|verstappen)\b/

 function matchList(raw){
   const key=norm(raw)
   if(unsupported(raw)||!key||/^(anime|manga|movies?|films?|song|music|nba|f1|one piece|one punch man|play|youtube)$/.test(key))return []
   const list=[]
   const consider=(kind,index,name,extra,art,tags)=>{
     const words=norm(name+' '+extra+' '+tags).split(' ')
     if(key.split(' ').every(k=>words.some(w=>w.startsWith(k))))
       list.push({kind,index,name,extra,art,exact:norm(name)===key||(kind==='Movies'&&norm(name+' '+films[index].year)===key),starts:norm(name).startsWith(key)})
   }
   films.forEach((f,i)=>consider('Movies',i,f.title,f.year+' · '+f.cast,f.art,f.tags.join(' ')))
   tracks.forEach((t,i)=>consider('Music',i,t.name,t.artist+' · '+t.year,t.art,t.album))
   return list.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(b.starts)-Number(a.starts))
 }
 const origEmpty=empty
 empty=function(){
   const raw=state.term
   if(!raw){
     target={title:''}
     main.innerHTML='<section class="matches">'+label('Afterburn  /  Search')+'<h1>Find something</h1><div class="buttons">'+btn('freshquery','New search','cta first')+btn('openapps','TV apps')+'</div></section>'
     $('#info').textContent='Type a title or choose an app'
     return
   }
   const list=matchList(raw)
   target={title:raw,query:raw}
   main.style.setProperty('--tone','#302337')
   main.innerHTML='<section class="matches">'+label(list.length?list.length+' local matches':'Beyond the local shelf')+
    '<h1></h1><div class="buttons">'+btn('catalog','Online search','cta '+(list.length?'':'first'))+
    btn('findapps','Find in TV apps')+btn('videoquery','YouTube')+btn('songquery','Spotify')+btn('sourcegroup','Web sources')+'</div>'+
    '<div class="matchrail">'+list.slice(state.mode,state.mode+5).map((r,n)=>btn('match:'+(state.mode+n),image(r.art)+
    '<b>'+safe(r.name)+'</b><small>'+safe(r.extra)+'</small>',n?'':'first')).join('')+'</div>'+
    (list.length>5?btn('morelocal',state.mode+5<list.length?'Next five →':'Back to first five','dismiss'):'')+
    (list.length?'':'<p>Try a film, series or music catalog. You can also pass this search to an installed TV app.</p>')+'</section>'
   main.querySelector('h1').textContent=raw
   $('#info').textContent='Select Online to search a public catalog'
 }
 const oldWhere=where
 where=function(){
   oldWhere()
   if(!modal.open||!['Movies','Anime','F1','NBA'].includes(state.type))return
   let html=txtSrc('findapps','Find in TV apps')
   if(state.type==='Anime'){
     if(state.mode)html+=link('https://www.netflix.com/title/80217863','Netflix','Live action · check plan')
     else html+=link('https://www.crunchyroll.com/series/'+(state.i?'G63K98PZ6/one-punch-man':'GRMG8ZQZR/one-piece'),'Crunchyroll','Anime · check plan')
   }
   if(state.type==='Movies'&&state.i===0)html+=link('https://tv.apple.com/movie/f1-the-movie/umc.cmc.3t6dvnnr87zwd4wmvpdx5came','Apple TV','Film page · check plan')
   if(['NBA','F1'].includes(state.type))html+=txtSrc('videoquery','Search YouTube')
   for(const entry of items){
     const cmd=parseAppCommand(entry)
     if(cmd&&!modal.innerText.includes(entry)&&!html.includes(entry))html+=txtSrc('service:'+services.indexOf(entry),entry+' · check app')
   }
   modal.querySelector('.label').textContent='TV apps & web  /  Access unverified'
   modal.querySelector('h2').insertAdjacentHTML('afterend',html)
   modal.querySelector('[data-do="findapps"]').focus()
   modal.scrollTop=0
 }
 const oldExtra=extra
 extra=function(op,n,val){
   switch(op){
     case 'freshquery':launch('keyboard');return true
     case 'openapps':launch('apps');return true
     case 'findapps':appPicker(serviceQuery(),state.type==='Music'||state.type==='Empty'&&matchList(state.term)[0]?.kind==='Music');return true
     case 'findterm':appPicker(term);return true
     case 'catalog':choices(title());return true
     case 'videoquery':clip(serviceQuery());return true
     case 'songquery':clip(serviceQuery(),'Spotify');return true
     case 'sourcegroup':directory();return true
     case 'service':launch('launch',{pkg:parseAppCommand(services[n]).pkg,q:serviceQuery()});return true
     case 'match':{
       const r=matchList(state.term)[n]
       if(r){recentsMode=false;go(r.kind,r.index)}
       return true
     }
     case 'morelocal':go(state.type,state.i,state.term,state.mode+5<matchList(state.term).length?state.mode+5:0);return true // pushes history: Back returns to the previous five
     case 'lookup':
       category=val
       sheet(term,'<p>Searching…</p>','Online search')
       layer='waiting'
       launch('lookup',{q:term,cat:category,id:++sequence})
       return true
     case 'onlinepick':{
       const r=results[n]
       appPicker(r.kind==='song'?r.title+' '+r.artist:r.title,r.kind==='song')
       return true
     }
     case 'nextonline':offset=offset+5<results.length?offset+5:0;showResults();return true
     case 'othercatalog':choices(term);return true
   }
   return oldExtra(op,n,val)
 }
 function showResults(error=''){
   const source=category==='shows'?'TVmaze · CC BY-SA 4.0 · Reformatted':category==='movies'?'Wikipedia · CC BY-SA 4.0 · Reformatted':'iTunes Search API · Metadata only'
   const rows=results.slice(offset,offset+5).map((r,i)=>{
     const art=/^https:\/\/static\.tvmaze\.com\/uploads\/images\/medium_portrait\/\d+\/\d+\.(jpg|webp|png)$/.test(r.art)?
       image('/covers/'+r.art.split('/').slice(-2).join('/')):'<em>'+String(offset+i+1).padStart(2,'0')+'</em>'
     const credits=category==='movies'?'https://en.wikipedia.org/?curid='+r.id:category==='shows'?'https://www.tvmaze.com/shows/'+r.id:''
     return '<div class="allrow">'+btn('onlinepick:'+(i+offset),art+'<span><b>'+safe(r.title)+'</b><small>'+safe([r.artist,r.year,r.genre].filter(Boolean).join(' · '))+'</small></span>')+
      (credits?link(credits,'Source','','credit'):'')+'</div>'
   }).join('')
   sheet(term,'<p>'+safe(error||(!results.length?'No matches here. Try a different catalog or app.':'Select a result to find it in TV apps. Availability varies.'))+'</p>'+
    rows+(results.length>5?btn('nextonline',offset+5<results.length?'Next results':'First results','dismiss'):'')+
    btn('othercatalog','Other catalogs','dismiss')+btn('findterm','TV apps','dismiss')+
    (category!=='music'?link('https://creativecommons.org/licenses/by-sa/4.0/','License','','credit'):''),source)
   modal.classList.add('large','online')
 }
 modal.addEventListener('close',()=>modal.classList.remove('online'))
 window.catalogResult=(id,data)=>{
   if(id!==sequence||!modal.open||layer!=='waiting')return
   results=data.results;offset=0;showResults(data.error)
 }
 window.localVoice=(text,initial=false)=>{
   if(modal.open)modal.close()
   const raw=text.trim()
   const cmd=parseAppCommand(raw)
   const clean=raw.replace(/^(?:please )?(?:search(?: for)?|find|show me|play|watch|open)\s+/i,'').trim()
   const count=historyStack.length
   if(initial&&(cmd||/^(?:tv )?apps$/i.test(clean)))go('Empty',0,cmd?.query||'',0,false)
   if(cmd){
     if(!cmd.query)return launch('launch',{pkg:cmd.pkg})
     if(cmd.pkg==='com.spotify.tv.android'){
       const i=unsupported(cmd.query)?-1:tracks.findIndex(t=>norm(t.name)===norm(cmd.query)||norm(t.name+' '+t.artist)===norm(cmd.query))
       if(i>=0){recentsMode=false;go('Music',i,cmd.query)}
       else clip(cmd.query,'Spotify')
     }else if(cmd.pkg==='com.google.android.youtube.tv')clip(cmd.query)
     else if(cmd.pkg==='com.netflix.ninja'&&/^one piece( live action)?$/i.test(cmd.query))go('Anime',0,cmd.query,1)
     else return launch('launch',{pkg:cmd.pkg,q:cmd.query})
   }else if(/^(?:tv )?apps$/i.test(clean))return launch('apps')
   else if(clean){
     const list=matchList(clean)
     recentsMode=false
     const key=norm(clean)
     if(!key||unsupported(clean))go('Empty',0,clean)
     else if(list[0]?.exact)go(list[0].kind,list[0].index,clean)
     else if(sportsAlias.test(key))near(clean)
     else if(list.length>1)go('Empty',0,clean)
     else if(sportsTerm.test(key)&&!/^f1 (the )?(film|movie)$/.test(key))go('Empty',0,clean)
     else if(list.length===1)go(list[0].kind,list[0].index,clean)
     else if(/\b(song|music|artist|album)\b/.test(key)&&!/^(song|music)$/.test(key))go('Empty',0,clean)
     else near(clean)
   }
   if(initial&&historyStack.length>count)historyStack.splice(count)
 }
})()
