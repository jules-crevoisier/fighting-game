/**
 * Prises stéréo et montage des quatre masques, du premier menu au podium.
 * node tools/montage.mjs --dist --nom=masques-finaux
 * node tools/montage.mjs --assembler --nom=masques-finaux
 */
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { tournage } from './trailer.mjs'
import { trial } from './essayage.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const options=new Map()
for(const mot of process.argv.slice(2)){
  const paire=mot.match(/^--([a-z-]+)(?:=(.+))?$/)
  if(!paire||!['nom','hauteur','dist','reprendre','assembler','sans-mobile','aide'].includes(paire[1]))throw Error('Option inconnue '+mot)
  if(['nom','hauteur'].includes(paire[1])!==Boolean(paire[2]))throw Error('Valeur incorrecte '+mot)
  options.set(paire[1],paire[2]??true)
}
if(options.has('aide')){
  console.log(`FANGSHIFT · Les quatre masques
--nom=masques             Sous-dossier d'output/trailer pour le montage et préfixe des huit prises
--hauteur=1080|720        Hauteur des prises et de la vidéo principale, à 60 images/s
--dist                    Charger le jeu depuis le paquet de livraison
--reprendre               Réutiliser les prises déjà terminées de ce tournage
--assembler               Monter les prises existantes sans lancer de navigateur
--sans-mobile             Omettre la vidéo légère 720p60
La commande écrit Fangshift.mp4, Fangshift-mobile.mp4, son.wav, planche.jpg et rapport.json.`)
  process.exit(0)
}
const tag=options.get('nom')??'masques'
if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,40}$/.test(tag))throw Error('Nom de tournage incorrect')
const lire=f=>JSON.parse(readFileSync(f,'utf8'))
const hash=f=>createHash('sha256').update(readFileSync(f)).digest('hex')
const root='output/trailer',out=join(root,tag),fichier=join(out,'Fangshift.mp4')
const assemble=options.has('assembler'),reprendre=options.has('reprendre')
if(assemble&&reprendre)throw Error('Choisir --assembler ou --reprendre')
const premier=join(root,tag+'-duel0','rapport.json')
const ancien=(assemble||reprendre)&&existsSync(premier)?lire(premier):undefined
const h=Number(options.get('hauteur')??ancien?.hauteur??1080)
if(h!==720&&h!==1080)throw Error('Hauteurs disponibles 720 et 1080')
const source=options.has('dist')?'dist':assemble&&ancien?ancien.source:trial?'essayage':'atelier'
const fps=60,samples=800,pcm=4
mkdirSync(out,{recursive:true})
const lancer=(exe,args,lecture=false)=>{
  const r=spawnSync(exe,args,{stdio:lecture?'pipe':'inherit',windowsHide:true,encoding:'utf8'})
  if(r.status!==0)throw Error(exe+' · '+String(r.error??r.stderr??r.status))
  return lecture?r.stdout:undefined
}
const prendre=tournage()
const equipe=['kiba','smog','echo','oni']
const titres=['Lune écarlate','Point critique','Basse fréquence','Ciel brisé']
// Intervalles [entrée, sortie[ en pas de simulation. Le plan du viaduc
// se poursuit après quatre portraits dont les gestes forment un panoramique.
const segments=[
  ['duel0',0,83],['face0',336,387],['face1',387,438],['face2',438,489],['face3',489,540],
  ['duel0',83,742],['duel1',580,846],['duel2',532,843],['duel3',721,1238]
]
const prises={}
let empreinte
for(const [id,a,b] of segments){
  if(prises[id])continue
  const hero=Number(id.slice(-1)),portrait=id.startsWith('face')
  const [debut,duree]=portrait?[a-3,60]:hero?[a-6,b-a+12]:[0,1350]
  const nom=tag+'-'+id,dossier=join(root,nom),bilan=join(dossier,'rapport.json')
  const video=join(dossier,'image.mp4'),son=join(dossier,'son.wav'),plan=join(dossier,'plan.json')
  const estPret=()=>[bilan,video,son,plan].every(existsSync)&&lire(bilan).termine
  if(!assemble&&(!reprendre||!estPret())){
    const args=['--hauteur='+h,'--fps=60','--png','--hero='+hero,'--rival='+[3,2,0,1][hero],
       '--prise='+(portrait?'portrait':'duel'),'--arene='+[0,2,1,3][hero],'--debut='+debut/60,'--duree='+duree/60,'--nom='+nom]
    if(options.has('dist'))args.push('--dist')
    console.log('Prise',id,nom,equipe[hero],debut,duree)
    await prendre(args)
  }
  if(!estPret())throw Error('Prise absente '+nom)
  const r=lire(bilan)
  if(r.source!==source||r.fps!==fps||r.hauteur!==h||r.images!==duree||r.audio.echantillons!==duree*samples||
     Math.round(lire(plan).debut*fps)!==debut||r.erreurs.length)throw Error('Format ou version incompatible '+nom)
  if(!empreinte)empreinte=r.empreinte
  if(empreinte!==r.empreinte)throw Error('Sources différentes entre les prises. Refaire le tournage sous un nouveau nom.')
  if(!portrait){
    const dansPlan=e=>segments.some(([cle,x,y])=>cle===id&&x<=e.pas&&e.pas<y)
    if(!r.evenements.some(e=>dansPlan(e)&&e.texte.includes(titres[hero])))throw Error('Ultime absent du plan '+nom)
    if(hero===3&&!r.evenements.some(e=>dansPlan(e)&&e.ecran==='result'&&e.texte.includes('ONI 1')))throw Error('Finale absente')
  }
  prises[id]={nom,id,debut,duree,video,son,hero}
}
const liste=Object.values(prises),images=segments.reduce((n,[,a,b])=>n+b-a,0),audio=Buffer.alloc(44+images*samples*pcm)
const sourceAudio={}
for(const p of liste){
 const wav=readFileSync(p.son)
 if(wav.length!==44+p.duree*samples*pcm||wav.readUInt32LE(24)!==48000||wav.readUInt16LE(22)!==2)throw Error("Bus stéréo invalide")
 wav.copy(audio,0,0,44)
 sourceAudio[p.id]=wav.subarray(44)
}
audio.writeUInt32LE(audio.length-8,4)
audio.writeUInt32LE(audio.length-44,40)
const edl=[]
let t=0
for(const [id,a,b] of segments){
 const p=prises[id],j=a-p.debut,k=b-p.debut
 if(j<0||k>p.duree||j>=k)throw Error('Portion de prise hors limites '+id)
 sourceAudio[id].copy(audio,44+t*samples*pcm,j*samples*pcm,k*samples*pcm)
 edl.push({id,nom:p.nom,entree:a,sortie:b,local:j,localFin:k,t,n:b-a})
 t+=b-a
}
const index=(x,c)=>44+x*pcm+2*c
const sample=(p,start,i,c)=>sourceAudio[p.id].readInt16LE((start*samples+i)*pcm+2*c)
const mix=(x,c,v)=>audio.writeInt16LE(Math.round(v),index(x,c))
// À chaque coupe, deux images de recouvrement de part et d'autre. La
// stéréo des deux prises garde ses échantillons d'origine et sa phase.
const raccord=samples*2
for(let k=1;k<edl.length;k++){
  const p=edl[k-1],q=edl[k]
  for(let i=-raccord;i<raccord;i++){
    const u=.5+.5*Math.sin(Math.PI*.5*(i+.5)/raccord)
    for(let c=0;c<2;c++)mix(q.t*samples+i,c,sample(p,p.localFin,i,c)*(1-u)+sample(q,q.local,i,c)*u)
  }
}
for(const [debut,n] of [[true,480],[false,16800]])for(let i=0;i<n;i++)for(let c=0;c<2;c++){
 const x=debut?i:t*samples-1-i
 const a=.5-.5*Math.cos(Math.PI*i/n)
 mix(x,c,a*audio.readInt16LE(index(x,c)))
}
const wav=join(out,'son.wav')
writeFileSync(wav,audio)
const filtre=edl.map((p,i)=>{
 const n=liste.findIndex(q=>q.id===p.id)
 return "["+n+":v]trim=start_frame="+p.local+":end_frame="+p.localFin+",setpts=PTS-STARTPTS[v"+i+"]"
}).join(';')+";"+edl.map((_,i)=>"[v"+i+"]").join("")+"concat=n="+edl.length+":v=1:a=0[v]"
console.log("Montage",edl.map(p=>p.id+" "+p.n).join(" · "),images)
const commun=['-nostdin','-hide_banner','-loglevel','error','-y']
const codec=['-c:v','libx264','-threads','6','-preset','medium','-profile:v','high','-g','120','-bf','3','-refs','3',
  '-pix_fmt','yuv420p','-r','60','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-c:a','aac','-metadata','title=FANGSHIFT · Les quatre masques','-movflags','+faststart']
function verifier(chemin,hauteur){
  const {streams}=JSON.parse(lancer('ffprobe',['-v','error','-show_entries',
    'stream=codec_type,codec_name,width,height,sample_rate,channels,nb_frames,duration,r_frame_rate','-of','json',chemin],true))
  const film=streams.find(s=>s.codec_type==='video'),son=streams.find(s=>s.codec_type==='audio')
  if(Number(film.nb_frames)!==images||film.height!==hauteur||film.width!==hauteur*16/9||film.r_frame_rate!=='60/1'||
     son.channels!==2||Number(son.sample_rate)!==48000||Math.abs(Number(son.duration)-Number(film.duration))>.002||
     Math.abs(Number(film.duration)-images/fps)>.001)throw Error('Durée ou format incorrect '+chemin)
  console.log('Vérifié',chemin,images,'images',images/fps,'secondes')
  return {sha256:hash(chemin),octets:statSync(chemin).size,flux:streams}
}
lancer('ffmpeg',[...commun,'-filter_complex_threads','3',
  ...liste.flatMap(p=>['-threads','2','-i',p.video]),'-i',wav,'-filter_complex',filtre,
  '-map','[v]','-map',liste.length+':a:0',...codec,'-level:v',h===1080?'4.2':'3.2',
  '-crf','17','-maxrate',h===1080?'32000k':'21000k','-bufsize',h===1080?'44000k':'25000k','-b:a','288k',fichier])
const rapport={source,empreinte,fps,images,secondes:images/fps,raccordEchantillons:raccord*2,
  edl,...verifier(fichier,h)}
if(!options.has('sans-mobile')){
  // L'audio repart toujours du PCM d'origine. Le 720p garde une image
  // par pas de jeu et un débit de pointe adapté aux petits appareils.
  const leger=join(out,'Fangshift-mobile.mp4')
  lancer('ffmpeg',[...commun,'-threads','3','-i',fichier,'-i',wav,'-map','0:v:0','-map','1:a:0',
    '-vf','scale=1280:720:flags=lanczos+accurate_rnd',...codec,'-level:v','3.2',
    '-crf','21','-maxrate','6200k','-bufsize','9200k','-b:a','160k',leger])
  rapport.mobile=verifier(leger,720)
}
const moments=[
 [0,42],[1,24],[2,24],[3,24],[4,24],
 [5,51],[5,150],[5,201],[5,284],[5,361],
 [5,434],[5,465],[5,576],[5,596],[5,636],
 [6,69],[6,132],[6,165],[7,96],[7,158],
 [7,171],[8,109],[8,136],[8,304],[8,439]
].map(([i,k])=>edl[i].t+k)
const choix=moments.map(n=>'eq(n\\,'+n+')').join('+')
lancer('ffmpeg',[...commun,'-threads','3','-i',fichier,'-an','-vf','select='+choix+',scale=384:216,tile=5x5',
  '-frames:v','1','-q:v','3',join(out,'planche.jpg')])
writeFileSync(join(out,'rapport.json'),JSON.stringify({...rapport,moments},null,2))
