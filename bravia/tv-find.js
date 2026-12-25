window.quiet=()=>fx?.pause()
window.tvMove=k=>{
 const prev=document.activeElement
 move(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'][k-19])
 return prev!==document.activeElement
}
window.tvBack=()=>{
 if(modal.open||historyStack.length){back();return true}
 return false
}

$('#mic').onclick=()=>{location.href='https://controls.invalid/voice'}
window.setInputs=a=>{
 window.ports=a
 if(state.type==='Play'&&!modal.open){
   const row=main.querySelector('.status')
   if(row)row.textContent=statusText(state.i)
 }
}
function statusText(i){
 const p=hdmi[i]
 return p?('HDMI '+p+'  /  '+((window.ports||[]).find(x=>x.replace(/[-_ ]/g,'').toUpperCase().startsWith('HDMI'+p+'·'))?.split('·')[1]||'Signal unknown')):'Port unassigned'
}
consoleView=function(i){
 const ps='PS'+(i+4)
 target={title:ps}
 main.innerHTML='<div class="machine">'+image('art/ps'+(4+i)+'.png','system system'+i,ps)+'</div><section class="deck">'+label('BRAVIA  /  Console inputs')+'<h1>'+ps+'</h1><div class="buttons">'+[4,5].map((v,n)=>btn('console:'+n,'PS'+v,active(i===n))).join('')+'</div><p class="status">'+statusText(i)+'</p><div class="buttons">'+btn('port',hdmi[i]?'Change port':'Assign HDMI','first')+btn('ports','Input status')+'</div><div class="buttons">'+btn('guide','Use Sony INPUT','cta')+btn('games','Game shelf')+'</div></section>'
 $('#info').textContent='Input status does not confirm live video'
}
const baseAction=extra
extra=function(op,n,val){
 switch(op){
 case 'port':
   sheet('Map PS'+(4+state.i),[0,1,2,3].map(a=>a&&a===hdmi[1-state.i]?'':txtSrc('assign:'+a,a?'HDMI '+a:'Unassigned')).join(''),'Check the number by the socket')
   return true
 case 'ports':
   sheet('HDMI inputs','<p>'+((window.ports||[]).map(safe).join('<br>')||'Status unavailable to this app.')+'</p><p>Use the physical labels for mapping. A connected input can still have no picture.</p>','BRAVIA / Reported by Android')
   return true
 case 'guide':
   sheet('PS'+(state.i+4),'<p>Turn on the console and press INPUT on the Sony remote. Select '+(hdmi[state.i]?'HDMI '+hdmi[state.i]:'the matching HDMI socket')+'. Return with the Afterburn app tile.</p>','Switch input')
   return true
 case 'games':
   location.href='../edition/index.html#play' // keep the console page in history so Back returns to it
   return true
 }
 return baseAction(op,n,val)
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a')
 if(!a)return
 if(a.classList.contains('brand')){
   e.preventDefault();history.back();return
 }
 if(a.target==='_blank'){e.preventDefault();window.quiet();location.href=a.href}
})
if(state.type==='Play')render()
// The search control is a button. Only the native editor ever owns the query.
const soundSwitch=document.createElement('button')
soundSwitch.type='button';soundSwitch.id='soundSwitch'
$('form').insertAdjacentElement('afterend',soundSwitch)
window.audioState=enabled=>{
 soundSwitch.textContent=enabled?'Sound on':'Sound off'
 soundSwitch.setAttribute('aria-pressed',String(enabled))
}
window.audioState(false)
window.pressSelect=()=>{
 const el=document.activeElement
 window.__pressed=el
 if(el===q)return 'keyboard'
 if(el===$('#mic'))return 'voice'
 if(el===soundSwitch)return 'audio'
 const id=el?.dataset.do||''
 const wasLiked=id==='like'&&liked.has(state.i)
 el?.click()
 if(wasLiked)return 'focus'
 return ({'tab:0':'swoosh','tab:1':'swoosh','tab:2':'ink','tab:3':'ink','tab:4':'court','tab:5':'engine','tab:6':'swoosh','tab:7':'unlock',like:'save',apply:'save'})[id]||'focus'
}
q.onclick=()=>location.href='https://controls.invalid/keyboard'
soundSwitch.onclick=()=>location.href='https://controls.invalid/audio'
document.addEventListener('keydown',e=>{
 if(e.key==='Backspace'&&document.activeElement===q){e.preventDefault();q.blur()}
})
// After the Android view regains focus the page can land on the logo; start on the page's main action instead.
window.tvInitFocus=()=>{
 // Android puts focus on the first control when the window comes back; return to the one that was pressed.
 const pressed=window.__pressed;window.__pressed=null
 if(pressed?.isConnected&&(!modal.open||modal.contains(pressed)))return pressed.focus({preventScroll:!modal.open})
 if(modal.open)return
 const a=document.activeElement
 if(a&&a!==document.body&&!a.closest('.brand'))return
 const back=window.__lastFocus
 if(back&&document.contains(back)&&!back.closest('.brand')&&!back.closest('dialog'))return back.focus({preventScroll:true})
 ;(main.querySelector('.first')||main.querySelector('button:enabled,a[href]'))?.focus({preventScroll:true})
}
document.addEventListener('focusin',e=>{if(e.target!==document.body&&!e.target.closest('.brand'))window.__lastFocus=e.target})
// Long source lists: keep the focused row visible while the remote walks the sheet.
modal.addEventListener('focusin',e=>e.target.scrollIntoView({block:'nearest'}))
