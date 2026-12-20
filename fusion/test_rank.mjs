// Run: node fusion/test_rank.mjs   (plain node, no dependencies)
import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
const dir=path.dirname(fileURLToPath(import.meta.url))
const store={}
const ctx=vm.createContext({sessionStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}},console})
const run=f=>vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx,{filename:f})
run('catalog.js');run('evidence.js');run('regional.js')
vm.runInContext("const norm=t=>String(t).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();const items=new Set()",ctx)
run('rank.js')
const g=n=>vm.runInContext(n,ctx)
const plain=x=>JSON.parse(JSON.stringify(x))  // results come from another realm
const same=(a,b)=>assert.deepEqual(plain(a),plain(b))
const {recommend,dedupeKey,localCandidates,onlineCandidates,webSources,RANK_WEIGHTS}=g('({recommend,dedupeKey,localCandidates,onlineCandidates,webSources,RANK_WEIGHTS})')

let passed=0,failed=0
const test=(name,fn)=>{try{fn();passed++;console.log('ok   '+name)}catch(e){failed++;console.log('FAIL '+name+'\n     '+e.message.split('\n')[0])}}
const mk=(title,year,tags,extra={})=>({title,year,tags,source:'local',...extra})
const titles=r=>r.top.map(x=>x.title)

test('dedupe: same title+year from two sources is one item remembering both',()=>{
  const r=recommend([mk('Rush',2013,['racing'],{source:'local'}),mk('Rush (2013 film)','2013',['Film'],{source:'wikipedia'}),mk('RUSH',2013,[],{source:'example'})],{})
  assert.equal(r.all.length,1)
  same([...r.all[0].sources].sort(),['example','local','wikipedia'])
  assert.equal(r.all[0].year,2013)
})
test('dedupe: same title but different decade stays separate; missing year merges',()=>{
  assert.equal(recommend([mk('Cars',2006,[]),mk('Cars',1974,[])],{}).all.length,2)
  assert.equal(recommend([mk('Cars',2006,[]),mk('Cars',null,[],{source:'x'})],{}).all.length,1)
  assert.equal(dedupeKey('The Lego Movie',2014),dedupeKey('Lego Movie',2014))
  assert.equal(dedupeKey('Rush (2013 film)',null),dedupeKey('Rush',2013))
})
test('dedupe merges tags union and keeps richest rating',()=>{
  const r=recommend([mk('Senna',2010,['racing'],{rating:8.4,votes:80000}),mk('Senna',2010,['documentary'],{source:'w'})],{})
  same([...r.all[0].tags].sort(),['documentary','racing'])
  assert.equal(r.all[0].rating,8.4)
})
test('subscribed service boosts rank and appears as app link',()=>{
  const a=mk('Alpha',2020,['x'],{avail:[{kind:'sub',name:'Netflix'}]}),b=mk('Bravo',2020,['x'],{avail:[{kind:'sub',name:'Disney+'}]})
  const r=recommend([b,a],{services:['Netflix'],seedTags:['x']})
  assert.equal(r.top[0].title,'Alpha')
  assert.equal(r.top[0].subscribed,true)
  assert.ok(r.top[0].watch.some(w=>w.kind==='app'&&w.name==='Netflix'))
  const rb=r.all.find(x=>x.title==='Bravo')
  assert.ok(!rb.watch.some(w=>w.kind==='app'),'unsubscribed service must not be offered')
})
test('purchase/rent/upgrade-only candidates are filtered out; mixed keeps only free/sub',()=>{
  const r=recommend([mk('Buyme',2020,['x'],{avail:[{kind:'buy',name:'Apple TV'},{kind:'rent',name:'Prime Video'}]}),
    mk('Upsell',2020,['x'],{avail:[{kind:'upgrade',name:'Netflix'}]}),
    mk('Mixed',2020,['x'],{avail:[{kind:'buy',name:'Apple TV'},{kind:'sub',name:'Netflix'}]}),
    mk('NoInfo',2020,['x'])],{services:['Netflix'],seedTags:['x']})
  const t=r.all.map(x=>x.title).sort()
  same(t,['Mixed','NoInfo'])
  const m=r.all.find(x=>x.title==='Mixed')
  assert.ok(m.watch.every(w=>!/buy|rent|upgrade/i.test(JSON.stringify(w))&&w.name!=='Apple TV'))
})
test('hide removes item (by id and by key) from top and view-all',()=>{
  const c=[mk('One',2001,['x'],{id:1}),mk('Two',2002,['x'],{id:2}),mk('Three',2003,['x'],{id:3})]
  const r1=recommend(c,{hidden:new Set([2])})
  same(r1.all.map(x=>x.title).sort(),['One','Three'])
  const r2=recommend(c,{hidden:new Set([dedupeKey('Three',2003)])})
  same(r2.all.map(x=>x.title).sort(),['One','Two'])
})
test('hide applies when the same film arrives from another source with no id',()=>{
  const r=recommend([mk('One',2001,['x'],{id:1}),mk('One',2001,[],{source:'wiki'}),mk('Two',2002,['x'])],{hidden:new Set([1])})
  same(r.all.map(x=>x.title),['Two'])
})
test('like boosts tag neighbours of the liked item',()=>{
  const liked=mk('Liked',2000,['mecha','space'],{id:9})
  const near=mk('Near',2001,['mecha','space','war']),far=mk('Far',2001,['cooking'])
  const base=recommend([far,near,liked],{exclude:new Set([9])})
  const withLike=recommend([far,near,liked],{liked:new Set([9]),exclude:new Set([9])})
  const sc=(r,t)=>r.all.find(x=>x.title===t).score
  assert.ok(sc(withLike,'Near')-sc(base,'Near')>sc(withLike,'Far')-sc(base,'Far')+0.1)
  assert.equal(withLike.top[0].title,'Near')
})
test('exclude removes the seed itself',()=>{
  const r=recommend([mk('Seed',2000,['x'],{id:5}),mk('Other',2000,['x'],{id:6})],{exclude:new Set([5])})
  same(r.all.map(x=>x.title),['Other'])
})
test('top five: length 5, rest in view-all, view-all starts with top',()=>{
  const c=Array.from({length:30},(_,i)=>mk('Film '+String.fromCharCode(65+i)+' '+i,1990+i,['t'+(i%7),'common'],{rating:5+i/10}))
  const r=recommend(c,{seedTags:['common']})
  assert.equal(r.top.length,5);assert.equal(r.all.length,30)
  same(r.all.slice(0,5).map(x=>x.key),r.top.map(x=>x.key))
  assert.equal(new Set(r.all.map(x=>x.key)).size,30)
})
test('stable: input order and shuffling do not change output (tie-break)',()=>{
  const c=Array.from({length:20},(_,i)=>mk('Same '+i,2020,['x']))
  const a=titles(recommend(c,{seedTags:['x']}))
  const b=titles(recommend([...c].reverse(),{seedTags:['x']}))
  const d=titles(recommend([...c.slice(7),...c.slice(0,7)],{seedTags:['x']}))
  same(a,b);same(a,d)
})
test('diversity: top five does not fill with one franchise',()=>{
  const sv=['Spider-Verse: A','Spider-Verse: B','Spider-Verse 2','Spider-Verse Origins','Spider-Verse Last'].map((t,i)=>mk(t,2018+i,['animation','hero'],{rating:8.5}))
  const others=['Cars','Big Hero','Lego'].map((t,i)=>mk(t,2010+i,['animation','hero'],{rating:7.5}))
  const r=recommend([...sv,...others],{seedTags:['animation','hero']})
  assert.ok(r.top.filter(x=>/Spider/.test(x.title)).length<=3)
  assert.equal(r.top.length,5)
})
test('relevance: query title token and seed tags drive ranking',()=>{
  const r=recommend([mk('Zed',2000,['pasta']),mk('Racing Days',2000,['sport']),mk('Other',2000,['racing','rivals'])],{query:'racing',seedTags:['racing','rivals']})
  assert.equal(r.top[0].title,'Other')
  assert.equal(r.top[1].title,'Racing Days')
})
test('multi-source agreement and rating both raise score',()=>{
  const r=recommend([mk('Solo',2020,['x']),mk('Duo',2020,['x']),mk('Duo',2020,['x'],{source:'wiki'}),mk('Rated',2020,['x'],{rating:9,votes:500000})],{seedTags:['x']})
  const s=t=>r.all.find(x=>x.title===t).score
  assert.ok(s('Duo')>s('Solo'));assert.ok(s('Rated')>s('Solo'))
})
test('recency gives a mild boost only',()=>{
  const r=recommend([mk('New',2025,['x']),mk('Old',1980,['x'])],{seedTags:['x'],year:2026})
  const d=r.all[0].score-r.all[1].score
  assert.equal(r.all[0].title,'New');assert.ok(d>0&&d<RANK_WEIGHTS.recency+1e-9)
})
test('watch list: web sources from group table with https urls',()=>{
  const r=recommend([mk('Rush',2013,['x'],{group:'Movies'}),mk('One Piece',1999,['x'],{group:'Anime'})],{})
  const rush=r.all.find(x=>x.title==='Rush'),op=r.all.find(x=>x.title==='One Piece')
  assert.ok(rush.watch.filter(w=>w.kind==='web').length>=3)
  assert.ok(rush.watch.every(w=>w.kind==='app'||/^https:\/\//.test(w.url)))
  assert.ok(op.watch.some(w=>w.name==='Example Anime'))
  for(const grp of ['Movies','TV series','Anime','Manga','Manhwa','Comics','NBA live','NBA replays','F1 live','F1 replays'])assert.ok(webSources(grp).length>=3,grp)
  same(webSources('Nope'),[])
})
test('hostile text stays data: titles are returned untouched, urls never built from titles',()=>{
  const r=recommend([mk('<img onerror=x>',2000,['x'],{group:'Movies'})],{})
  assert.ok(r.all[0].watch.every(w=>!w.url||!/img|onerror/.test(w.url)))
})
test('empty / junk input is safe',()=>{
  for(const bad of [undefined,null,[],[null,undefined,{}],[{title:''}],'x']){
    const r=recommend(bad,undefined);same(r.top,[]);same(r.all,[])
  }
  assert.equal(recommend([mk('A',2000,undefined)],{}).all.length,1)
})
test('adapters: localCandidates covers the local catalog with ids and ratings',()=>{
  const c=localCandidates()
  assert.equal(c.length,g('films.length'));assert.equal(c[0].id,0);assert.ok(c[0].rating>0);assert.equal(c[0].group,'Movies')
})
test('adapters: onlineCandidates maps catalog rows (movie/show, skips songs)',()=>{
  const c=onlineCandidates([{title:'Rush',year:'2013',genre:'Film',id:'1',kind:'movie',art:''},{title:'Show',year:'',genre:'Drama',id:'2',kind:'show',artist:'HBO'},{title:'Song',kind:'song'}])
  assert.equal(c.length,2);assert.equal(c[0].group,'Movies');assert.equal(c[1].group,'TV series');assert.equal(c[0].year,2013)
  same(onlineCandidates(null),[])
})
test('integration: real catalog, F1 seed, local+online dedupe, my services',()=>{
  const films=g('films'),seed=films[0]
  const online=onlineCandidates([{title:'Rush (2013 film)',year:'2013',genre:'Film',id:'7',kind:'movie'},{title:'Brand New Race',year:'2024',genre:'Sport',id:'8',kind:'movie'}])
  const r=recommend([...localCandidates(),...online],{seedTags:seed.tags,exclude:new Set([0]),year:2026})
  assert.equal(r.all.filter(x=>x.title.startsWith('Rush')).length,1)
  const rush=r.all.find(x=>x.title.startsWith('Rush'));assert.ok(rush.sources.length>=2)
  assert.equal(r.top.length,5);assert.ok(!r.all.some(x=>x.ids.includes(0)))
})
test('performance: 300 candidates under 25ms (median of 5)',()=>{
  const c=Array.from({length:300},(_,i)=>mk('Title '+i,1980+i%45,['a'+i%9,'b'+i%5,'c'+i%13],{rating:5+i%5,source:i%3?'local':'wiki'}))
  const ts=[];for(let k=0;k<5;k++){const t=performance.now();recommend(c,{seedTags:['a1','b2'],services:['Netflix'],liked:new Set()});ts.push(performance.now()-t)}
  ts.sort((a,b)=>a-b);console.log('     median '+ts[2].toFixed(2)+'ms')
  assert.ok(ts[2]<25)
})
console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed?1:0)
