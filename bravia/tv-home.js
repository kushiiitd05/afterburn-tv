window.quiet=silence
let lastQuick=''
window.tvMove=k=>{
 const previous=active()
 if(k===19&&previous?.closest('.quick'))lastQuick=previous.dataset.id
 move(['Up','Down','Left','Right'][k-19])
 if(k===20&&lastQuick&&active()?.closest('.quick')&&!previous?.closest('.quick')){
  const tile=stage.lastElementChild.querySelector('.quick [data-id="'+lastQuick+'"]')
  if(tile)focus(tile)
 }
 return active()!==previous
}
window.tvBack=()=>{
 if(!peek&&(page==='home'||page==='play'&&!backStack.length))return false
 back()
 return true
}
const baseOpen=openTarget
openTarget=function(el){
 const id=el.dataset.id
 // Home now lives in the main document.
 if(id==='home'&&!peek){silence();location.replace('../fusion/index.html?home#Home');return}
 if(id==='apps'){silence();location.href='https://controls.invalid/apps';return}
 if(id==='lock'){sheet('Google TV profile','Use the Google TV account menu to change profiles or set up a profile lock.');return}
 if(id==='space'){sheet('Personal space','Your Google TV profile stays in charge. Afterburn does not read account information. Use the heart in Movies to refine your list.');return}
 const route={search:'Movies',watch:'Movies',music:'Music',nba:'NBA',race:'F1',play:'Play',manga:'Manga'}
 if(route[id]&&(page==='home'||el.closest('.topnav'))){
   if(id==='watch'&&el.closest('.quick'))route.watch='Movies-6'
   silence()
   location.href='../fusion/index.html?home#'+route[id]
   return
 }
 baseOpen(el)
}
// Android owns effects and speech so both pages share one preference.
window.audioState=enabled=>{
 document.querySelectorAll('[data-id="audio"]').forEach(b=>{
  b.innerHTML=icon(enabled?'sound':'mute')
  b.setAttribute('aria-label',enabled?'Turn sounds off':'Turn sounds on')
 })
 window.effects=enabled
}
window.pressSelect=()=>{
 const el=active()
 const id=el?.dataset.id
 if(id==='audio'||id==='apps'||id==='voice')return id
 if(id==='search')return 'keyboard'
 el?.click()
 return ({nba:'court',race:'grid',save:'save',music:'focus'})[id]||'focus'
}
function addVoice(){
 const node=stage.lastElementChild.querySelector('header .tools:last-child')
 if(!node||node.querySelector('[data-id="voice"]'))return
 const mic=btn('voice','<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>','','Voice search')
 node.querySelector('[data-id="search"]').insertAdjacentHTML('afterend',mic)
}
addVoice()
const renderHome=view
view=function(...args){renderHome(...args);addVoice();window.audioState(!!window.effects)}
