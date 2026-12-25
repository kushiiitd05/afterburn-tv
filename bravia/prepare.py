from pathlib import Path
import os,shutil,subprocess,concurrent.futures,re
root=Path(__file__).resolve().parent
dest=Path(os.environ['OUT'])/'assets'
def prepare(pair):
 src,path=pair
 path.parent.mkdir(parents=True,exist_ok=True)
 # Decoded size is what costs memory on the TV, so bound pixels, not bytes. Only the two wide photos need more.
 bound=1600 if src.stem in ('rb19','curry-action') else 1200 if src.stem=='curry-shot' else 860
 if src.suffix in ['.jpg','.png'] and max(sizes.get(str(src),(0,0)))>bound:
  subprocess.run(['sips','-s','format','jpeg' if src.suffix=='.jpg' else 'png','-Z',str(bound),str(src),'--out',str(path)],stdout=subprocess.DEVNULL,check=True)
 else: shutil.copyfile(src,path)
images=[]
for part,area in [('edition','assets'),('fusion','art')]:
 sub=root.parent/part
 block=dest/part
 block.mkdir(parents=True,exist_ok=True)
 for f in (sub/area).iterdir():
  if f.suffix in ('.svg','.jpg','.png','.ttf','.wav','.txt'):images.append((f,block/area/f.name))
 for f in sub.iterdir():
  if f.suffix not in ['.js','.css','.html','.svg'] or f.name=='Plan.html':continue
  s=f.read_text()
  if f.name=='index.html':
   tv='tv-home.js' if part=='edition' else 'tv-find.js'
   scripts=[tv,'tv-ring.js'] if part=='edition' else ['app-command.js',tv,'tv-focus.js','tv-search.js','tv-wall.js','tv-motion.js','tv-links.js','tv-ring.js']
   s=s.replace('</body>',''.join(f'<script src="{x}"></script>' for x in scripts)+'</body>')
   for x in scripts:shutil.copyfile(root/x,block/x)
   s=s.replace("Voice search demo","Google voice search")
   s=s.replace("default-src 'self' file:","default-src 'self'").replace("'self' file:","'self'").replace('LINKS OPEN EXTERNALLY','TV APP / TV BROWSER')
   if part=='fusion':
    s=re.sub('<input [^>]*id="q">','<button id="q" type="button">Search Afterburn</button>',s)

  elif f.suffix=='.css':
   s+='\n'+(root/'tv.css').read_text()
   s+='\naside{display:none!important}html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#000}#screen,#tv{width:min(100vw,177.77778vh);min-width:0}button:focus,a:focus,form:focus-within{outline:.23cqw solid #ffdd3a;outline-offset:.2cqw}.pick:focus .cover b{color:#ffdd3a}.wash{display:none}.page{background-color:#121216}.scene.turn{animation:none}\n'
   s+='\n#q{width:100%;min-width:0;white-space:nowrap;text-align:left;font:1.26cqw Body;color:#eee;overflow:hidden;text-overflow:ellipsis}#mic{padding:.22cqw}#soundSwitch{font-size:1.21cqw;min-width:5.9cqw;color:#eee}#soundSwitch[aria-pressed=true]{color:#ffdd3a}#ui header{gap:1.25cqw}#ui nav{gap:1.34cqw}#ui form:focus-within{outline:none}#ui form button:focus{outline:.22cqw solid #ffdd3a;outline-offset:.22cqw}.page>section{animation:none}.pick{animation-duration:.15s;animation-delay:0s!important}.trackart{width:2.3cqw;height:2.3cqw}.cover img,.poster,.system{filter:none}.quick button{transform:translateZ(0)}.quickwrap,.trackshade{contain:layout style}\n'
  elif f.name=='frames.js':
   s=s.replace("['Explore F1','race','flag'],save('home')","['Explore F1','race','flag'],['TV apps','apps','apps']").replace('youknow_who','Afterburn')
  elif f.name=='find.js':
   s=s.replace("q.value=term||target.title||''","q.value=''").replace('q.focus();q.select()', 'q.focus()').replace("$('#info').textContent='Local illustrations  /  No YouTube results fetched'", "$('#info').textContent='YouTube  /  Suggested searches'")
   s=s.replace("go(nav.includes(initial[0])?", "go(initial[0]==='Search'?'Empty':nav.includes(initial[0])?")
   # tv-wall.js starts the page, after every TV override has loaded.
   assert "\ngo(initial[0]===" in s and "if(initial[2]==='config')config()" in s
   s=s.replace("\ngo(initial[0]===","\nwindow.tvStart=()=>{\ngo(initial[0]===").replace("if(initial[2]==='config')config()","if(initial[2]==='config')config()\n}")
   s=s.replace("Music:5,Movies:12","Music:tracks.length,Movies:films.length").replace("idx&&has(/live action/)","idx&&has(/live action|2023/)")
   s=s.replace("if(a&&state.type==='Music')","if(a?.dataset.track&&state.type==='Music')")
   s=s.replace("preview only","local").replace("Local picks  /  IMDb ratings  /  Web links","Ranked here  /  IMDb ratings  /  Check availability")
  elif f.name=='rank.js':
   s=s.replace("||'Browser'","||'Check apps'")
   s=s.replace("sessionStorage.","localStorage.")
  (block/f.name).write_text(s)
sizes={}
photos=[str(a) for a,_ in images if a.suffix in ('.jpg','.png')]
info=subprocess.run(['sips','-g','pixelWidth','-g','pixelHeight',*photos],capture_output=True,text=True,check=True).stdout
for line in info.splitlines():
 if line.startswith('/'):now=line.strip()
 elif 'pixel' in line:sizes[now]=sizes.get(now,())+(int(line.split()[-1]),)
with concurrent.futures.ThreadPoolExecutor(3) as pool:list(pool.map(prepare,images))

# Spines show a narrow strip of each picture: ship a small copy so opening a section decodes one big image, not eight.
def thumb(pair):
 src,path=pair
 if src.suffix not in ('.jpg','.png'):return
 out=dest/'fusion'/'thumb'/path.name
 out.parent.mkdir(parents=True,exist_ok=True)
 w,h=sizes[str(src)]
 side=round(max(w,h)*max(170/w,240/h)) # covers a 7.8 x 11.2 cqw tile at 1080p
 subprocess.run(['sips','-Z',str(min(side,max(w,h))),str(path),'--out',str(out)],stdout=subprocess.DEVNULL,check=True)
with concurrent.futures.ThreadPoolExecutor(3) as pool:list(pool.map(thumb,images))

# Present only in builds that ship placeholder pictures; see Art.java.
if (root/'art-online.txt').exists():shutil.copyfile(root/'art-online.txt',dest/'art-online.txt')
else:(dest/'art-online.txt').unlink(missing_ok=True)

hosts=set()
for f in (root/'blocklist').glob('*.txt'):
 for line in f.read_text().splitlines():
  h=line.strip().lower().lstrip('*.')
  if h and not h.startswith('#') and re.fullmatch(r'[a-z0-9.-]+\.[a-z0-9-]{2,}',h):hosts.add(h)
(dest/'blocklist.txt').write_text('\n'.join(sorted(hosts))+'\n')
print('blocklist hosts',len(hosts))
