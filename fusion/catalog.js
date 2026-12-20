// Local artwork and themes. Subscription data lives separately.
'use strict'
const base='../edition/assets/'
const services=['Apple TV','Netflix','Prime Video','Disney+','Hotstar','Crunchyroll','NBA League Pass','F1 TV']
const films=[
 ['F1 The Movie',2025,'art/f1.png','Brad Pitt · Damson Idris','Formula 1|racing|rivals|teamwork|comeback'],
 ['Rush',2013,'art/rush.jpg','Chris Hemsworth · Daniel Brühl','Formula 1|racing|rivals|true story'],
 ['Ford v Ferrari',2019,'art/ford.png','Matt Damon · Christian Bale','teamwork|racing|rivals|endurance|true story'],
 ['Senna',2010,'art/senna.jpg','Ayrton Senna · Documentary','Formula 1|racing|true story|documentary'],
 ['Gran Turismo',2023,'art/gt.jpg','Archie Madekwe · David Harbour','racing|teamwork|endurance|underdog|true story'],
 ['Speed Racer',2008,'art/speed.jpg','Emile Hirsch · Christina Ricci','racing|family|underdog|futuristic'],
 ['Spider-Man: Across the Spider-Verse',2023,base+'spider-verse.jpg','Shameik Moore · Hailee Steinfeld','Miles Morales|animation|family|coming of age|comic art|multiverse'],
 ['Spider-Man: Into the Spider-Verse',2018,base+'spidermanintothespiderverse.jpg','Shameik Moore · Jake Johnson','Miles Morales|animation|comic art|multiverse|coming of age'],
 ['The Mitchells vs. the Machines',2021,base+'themitchellsvsthemachines.jpg','Abbi Jacobson · Danny McBride','animation|family|comic art|coming of age|inventors'],
 ['Hotel Transylvania',2012,base+'hoteltransylvania.jpg','Adam Sandler · Selena Gomez','animation|family|coming of age|monsters'],
 ['Cloudy with a Chance of Meatballs',2009,base+'cloudywithachanceofmeatballs.jpg','Bill Hader · Anna Faris','animation|inventors|food|family'],
 ['Cloudy with a Chance of Meatballs 2',2013,base+'cloudy2.jpg','Bill Hader · Anna Faris','animation|inventors|food|monsters'],
 ['Grand Prix',1966,'art/grand.jpg','James Garner · Eva Marie Saint','Formula 1|racing|rivals|classic'],
 ['Le Mans',1971,'art/lemans.jpg','Steve McQueen · Elga Andersen','racing|rivals|endurance|classic'],
 ['Cars',2006,'art/cars.jpg','Owen Wilson · Paul Newman','animation|racing|teamwork|family'],
 ['Redline',2009,'art/redline.jpg','Takuya Kimura · Yū Aoi','animation|racing|futuristic|comic art'],
 ['The Lego Movie',2014,'art/lego.jpg','Chris Pratt · Elizabeth Banks','animation|teamwork|comic art|underdog'],
 ['Big Hero 6',2014,'art/hero.jpg','Ryan Potter · Scott Adsit','animation|family|comic art|inventors']
].map(([title,year,art,cast,tags],i)=>({title,year,art,cast,tags:tags.split('|'),i}))
const tracks=[
 ['BAILE INoLVIDABLE','Bad Bunny','DeBÍ TiRAR MáS FOToS','debi-tirar-mas-fotos',2025,'#44502a'],
 ['Moscow Mule','Bad Bunny','Un Verano Sin Ti','un-verano-sin-ti',2022,'#9f3624'],
 ['LALA','Myke Towers','LA VIDA ES UNA','la-vida-es-una',2023,'#274d89'],
 ['Brindemos','Anuel AA','Real Hasta la Muerte','real-hasta-la-muerte',2018,'#105c73'],
 ['Someone You Loved','Lewis Capaldi','Divinely Uninspired to a Hellish Extent','divinely-uninspired-to-a-hellish-extent',2019,'#9c2122']
].map(([name,artist,album,file,year,color])=>({name,artist,album,art:base+file+'.jpg',year,color}))
const books=[
 {title:'One Piece',artist:'Eiichiro Oda',year:1999,anime:'art/op-anime.jpg',covers:[base+'one-piece.jpg','art/vol2.jpg','art/vol3.jpg'],color:'#074a73'},
 {title:'One-Punch Man',artist:'ONE · Yusuke Murata',year:2015,anime:'art/opm.jpg',covers:[base+'one-punch-man.jpg','art/volb2.jpg','art/volb3.jpg'],color:'#922d1e'}
]
const events={
 NBA:[['Warriors vs Lakers','Regular season','15 Jan · Demo'],['Celtics vs Warriors','Full game','12 Jan · Demo'],['Lakers vs Suns','Condensed game','10 Jan · Demo']],
 F1:[['Bahrain GP','Grand Prix','12 Apr · Demo'],['Bahrain GP','Qualifying','11 Apr · Demo'],['Bahrain GP','Practice 2','10 Apr · Demo']]
}
const topics=['Formula 1','NBA','Music','Anime','Movies']
const videos=[
 [['Max Verstappen','Onboard laps','max.jpg'],['Bahrain GP','Race highlights','rb19.jpg'],['McLaren MP4/4','Car history','mp4-4.jpg']],
 [['Stephen Curry','Shooting drills','curry-shot.jpg'],['LeBron James','Career highlights','lebron-action.jpg'],['Team USA','Paris 2024','lebron-2024.jpg']],
 tracks.slice(0,3).map(t=>[t.artist,t.name,t.art]),
 [['One Piece','Official trailer',books[0].anime],['One-Punch Man','Official trailer',books[1].anime],['One Piece','Live action trailer','art/op.jpg']],
 [0,6,4].map(n=>[films[n].title,'Official trailer',films[n].art])
]
const mark='<svg viewBox="0 0 144 58" aria-hidden="true"><g transform="translate(15 2) skewX(-13)"><path d="M0 0h14l5 18 7-18h14L25 32v21H11V32zM42 0h14v19L66 0h15L66 25l14 28H64L56 33v20H42zM81 0h13l1 29 8-29h11l1 29 8-29h13l-17 53h-14l-1-23-7 23H83z"/></g></svg>';
