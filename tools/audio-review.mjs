// Banc standalone. Depuis la racine, exécuter node tools/audio-review.mjs
// puis ouvrir http://127.0.0.1:5188. Les rendus passent par OfflineAudioContext.
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import { randomBytes } from 'node:crypto'
import { runInThisContext } from 'node:vm'
const id = randomBytes(16).toString('hex')
const freq=Number(process.env.AUDIO_HZ)||48000
if(!Number.isInteger(freq)||freq<24000||freq>96000) throw Error('AUDIO_HZ entre 24 000 et 96 000 Hz')
const complete=process.argv.includes('--long')
const mesures=process.argv.includes('--rapport')
const brefs=process.argv.includes('--courts')
const port=5188
const dossier=mesures?'output/audio/mesures-'+freq:brefs?'output/audio/brefs':freq===48000?'output/audio':'output/audio/'+freq
await mkdir(dossier,{recursive:true})

// Écoute à faible niveau dans deux bandes passantes. Le contrôle travaille
// sur le mix du jeu déjà rendu, sans périphérique sonore ni accès au bureau.
if(process.argv.includes('--mobile')){
  const rep='output/audio/telephone'
  await mkdir(rep,{recursive:true})
  const noms=process.argv.slice(process.argv.indexOf('--mobile')+1)
  const entrees=[]
  for(const nom of noms){
    if(!/^[A-Za-z0-9_-]{1,60}$/.test(nom))throw Error('Nom de prise invalide '+nom)
    const chemin='output/trailer/'+nom
    const prise=JSON.parse(await readFile(chemin+'/rapport.json','utf8'))
    const plan=JSON.parse(await readFile(chemin+'/plan.json','utf8'))
    if(!prise.termine||prise.simulationHz!==60||prise.audio?.hz!==48000||prise.audio.canaux!==2){
      throw Error('Prise stéréo à 48 kHz requise pour '+nom)
    }
    let vie=[1,1],debut=-1
    const contacts=[],matches=[]
    const indice=pas=>(pas-Math.round(plan.debut*60))*800
    for(const ev of prise.evenements){
      // L'écran conserve la classe match sous le volet et pendant le K.O.
      if(!ev.ecran.trim().split(/\s+/).includes('match')||!Array.isArray(ev.vie)){
        if(debut>=0)matches.push([debut,Math.min(prise.audio.echantillons,indice(ev.pas))])
        debut=-1;vie=[1,1];continue
      }
      if(debut<0)debut=Math.max(0,indice(ev.pas))
      const perte=Math.max(...vie.map((v,i)=>v-ev.vie[i]))
      vie=ev.vie
      if(perte<.022)continue
      const index=indice(ev.pas)+216
      if(index>=3540&&index+3696<=prise.audio.echantillons)contacts.push(index)
    }
    if(debut>=0)matches.push([debut,prise.audio.echantillons])
    entrees.push({nom,source:chemin+'/son.wav',contacts,matches})
  }
  if(!entrees.length)entrees.push({nom:'combat0',source:'output/audio/combat0.wav',contacts:[]})
  const mono='pan=mono|c0=0.5*c0+0.5*c1'
  const profils=[
    ['stereo','anull',2],
    ['mobile',mono+',highpass=f=180,lowpass=f=8200,equalizer=f=1150:t=q:w=1.6:g=2.3,equalizer=f=3700:t=q:w=1.8:g=-1.5,volume=-18dB',1],
    ['etroit',mono+',highpass=f=300,highpass=f=300,lowpass=f=5800,equalizer=f=1750:t=q:w=1.8:g=3,volume=-24dB',1]
  ]
  const rapport={frequence:48000,profils:{}}
  const arrondi=x=>Math.round(x*100)/100
  for(const [profil,filtre,canaux] of profils){
    const resultats=[],mesures=[],pertes=[]
    for(const {nom,source,contacts,matches=[]} of entrees){
      const audio=execFileSync('ffmpeg',['-v','error','-nostdin','-i',source,'-af',filtre,
        '-ar','48000','-ac',String(canaux),'-f','f32le','pipe:1'],{maxBuffer:48*1024*1024})
      const x=new Float32Array(audio.buffer,audio.byteOffset,audio.byteLength/4)
      const niveau=(a,b)=>{
        let somme=0
        for(let i=a*canaux;i<b*canaux;i++)somme+=x[i]*x[i]
        return 10*Math.log10(1e-14+somme/((b-a)*canaux))
      }
      const valeurs=contacts.map(i=>niveau(i,i+3696)-niveau(i-3540,i-240))
      if(valeurs.some(v=>!Number.isFinite(v)))throw Error('Mesure hors de la prise '+nom)
      resultats.push(...valeurs)
      const sortie=canaux===2?source:rep+'/'+nom+'-'+profil+'.wav'
      if(canaux===1)execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar','48000',
        '-ac','1','-i','pipe:0','-c:a','pcm_s24le',sortie],{input:audio})
      const donnees={nom,sortie,niveauRmsDb:arrondi(niveau(0,x.length/canaux)),
        contacts:contacts.map((i,k)=>({seconde:arrondi(i/48000),contrasteDb:arrondi(valeurs[k])}))}
      if(canaux===2){
        // Réunion physique des deux canaux, sans correction de niveau.
        // Mesure au contact, indépendamment des deux simulations de téléphone.
        contacts.forEach((i,k)=>{
          let stereo=0,mono=0
          for(let t=i;t<i+3696;t++){
            const g=x[2*t],d=x[2*t+1]
            stereo+=.5*(g*g+d*d)
            mono+=.25*(g+d)**2
          }
          const perte=10*Math.log10((mono+1e-14)/(stereo+1e-14))
          pertes.push(perte)
          donnees.contacts[k].variationMonoDb=arrondi(perte)
        })
        // Fenêtres de 50 ms, tous les 10 ms entre l'entrée en arène
        // et l'écran de résultat. Le menu avant le premier geste est exclu.
        let min=Infinity,calmes=0,total=0
        for(const [a,b] of matches)for(let t=a;t+2400<=b;t+=480){
          const db=niveau(t,t+2400)
          min=Math.min(min,db)
          if(db< -55)calmes++
          total++
        }
        if(total)donnees.fenetres50ms={total,sousMoins55dB:calmes,minimumDb:arrondi(min)}
      }
      mesures.push(donnees)
    }
    const n=resultats.length
    const bilan={filtre,canaux,mesures,contacts:n}
    if(pertes.length)bilan.variationMonoMoyenneDb=arrondi(pertes.reduce((a,b)=>a+b)/pertes.length)
    if(n){
      resultats.sort((a,b)=>a-b)
      bilan.moyenneDb=arrondi(resultats.reduce((a,b)=>a+b)/n)
      bilan.quartilesDb=[.25,.5,.75].map(q=>{
        const x=(n-1)*q,i=Math.floor(x)
        return arrondi(resultats[i]+(x-i)*(resultats[Math.ceil(x)]-resultats[i]))
      })
    }
    rapport.profils[profil]=bilan
    console.log(profil,n,'contacts',n?'· contraste moyen '+bilan.moyenneDb+' dB':'')
  }
  await writeFile(rep+'/mobile.json',JSON.stringify(rapport,null,2))
  console.log('Mesures et fichiers mono dans',rep)
  process.exit(0)
}

// Écoute compacte des sept arrangements. Les changements tombent sur la
// première pulsation d'une mesure. L'extrait est réservé à la revue du son.
if(process.argv.includes('--extrait')){
  const rep='output/audio'
  const rapport=JSON.parse(await readFile(rep+'/rapport.json','utf8'))
  if(rapport.freq!==48000||rapport.rendus.signatures0?.duree!==28||rapport.rendus.fight3?.duree<100){
    throw Error('Relancer le rendu complet à 48 kHz avec --long avant l’extrait.')
  }
  const noms=['menu0','dojo0','fight0','fight2','fight1','fight3','result0','signatures0','combat0']
  const entrees=noms.flatMap(n=>['-i',rep+'/'+n+'.wav'])
  const chaines=[],plans=[]
  function plan(piste,debut,longueur,instant,gain,montee=.031,fin=.17){
    const nom='p'+plans.length
    const chaine=[
      'atrim=start='+debut+':duration='+longueur,'asetpts=PTS-STARTPTS',
      'afade=t=in:d='+montee,'afade=t=out:st='+(longueur-fin)+':d='+fin,
      'volume='+gain+'dB','adelay=delays='+Math.round(instant*48000)+'S:all=1'
    ].join(',')
    chaines.push('['+piste+':a]'+chaine+'['+nom+']')
    plans.push('['+nom+']')
  }
  let t=0
  for(const [piste,bpm,debut,mesures,volume,id] of [
    [0,106,0,4,3.8,-1],[1,87,0,2,5,-1],[2,152,0,4,2.4,0],
    [3,172,4,4,2.6,1],[4,134,0,4,2.7,2],[5,148,4,8,2.3,3]
  ]){
    const mesure=240/bpm, duree=mesures*mesure
    plan(piste,debut*mesure,duree,t,volume,.023,.255)
    if(id>=0){
      plan(7,20+id*2,1.97,t-1.071,.5,.008,.113)
      plan(7,5*id,4.954,t+(id===3?4*mesure:0)+.317,-.6,.01,.284)
    }
    t+=duree
  }
  plan(8,16.524,6.667,t-.026,.45,.012,.291)
  // Le résultat arrive 110 pas après le dernier impact.
  const podium=t+16.6+110/60-16.55
  plan(6,4.46,240/112*5-4.46,podium+4.46,3.18,.298,1.04)
  chaines.push(plans.join('')+'amix=inputs='+plans.length+':normalize=0,alimiter=limit=.819:attack=4:release=103:latency=1:level=0[mix]')
  const extrait=rep+'/Fangshift-extrait.mp3'
  execFileSync('ffmpeg',['-hide_banner','-v','error','-y',...entrees,'-filter_complex',chaines.join(';'),
    '-map','[mix]','-c:a','libmp3lame','-b:a','224k','-metadata','title=FANGSHIFT • Les quatre masques',
    '-metadata','album=FANGSHIFT','-metadata','genre=Game',extrait],{windowsHide:true})
  console.log(extrait)
  process.exit(0)
}

// Écoute immédiate de la matière première, avant enveloppes et spatialisation.
// Les sons sont calculés par la même banque que celle de la WebView.
async function timbres() {
  const {outputFiles}=await build({
    entryPoints:['src/audio-samples.ts'],bundle:true,format:'iife',globalName:'banque',write:false
  })
  const {Banque}=runInThisContext('(()=>{'+outputFiles[0].text+'\nreturn banque})()')
  const banque=new Banque({
    createBuffer:(canaux,n,hz)=>{
      if(canaux!==1||hz!==24000)throw Error('Banque 24 kHz mono attendue')
      const a=new Float32Array(n)
      return {getChannelData:()=>a}
    }
  })
  const pistes=[],pause=Buffer.alloc(9600)
  let total=0
  for(const son of banque.liste()){
    const t=performance.now()
    const a=banque.lire(son).getChannelData(0)
    const ms=performance.now()-t
    const pcm=Buffer.alloc(a.length*2)
    let rms=0
    for(let i=0;i<a.length;i++){pcm.writeInt16LE(Math.round(a[i]*18700),2*i);rms+=a[i]*a[i]}
    console.log(son,(total/48000).toFixed(2)+'s',ms.toFixed(2)+'ms',(10*Math.log10(rms/a.length)).toFixed(1)+'dB')
    pistes.push(pcm,pause)
    total+=pcm.byteLength+pause.byteLength
  }
  const entete=Buffer.alloc(44)
  entete.write('RIFF',0);entete.writeUInt32LE(total+36,4);entete.write('WAVEfmt ',8)
  entete.writeUInt32LE(16,16);entete.writeUInt16LE(1,20);entete.writeUInt16LE(1,22)
  entete.writeUInt32LE(24000,24);entete.writeUInt32LE(48000,28);entete.writeUInt16LE(2,32)
  entete.writeUInt16LE(16,34);entete.write('data',36);entete.writeUInt32LE(total,40)
  await writeFile(dossier+'/timbres.wav',Buffer.concat([entete,...pistes]))
}
if(process.argv.includes('--timbres')){await timbres();process.exit(0)}

// Épreuve distincte de l'APK de jeu. Aucun serveur, stockage, microphone
// ni son diffusé. La page peut rester ouverte pendant un test de reprise.
if(process.argv.includes('--android')){
  const rep='output/android/audio'
  const mobile=await build({write:false,bundle:true,target:'es2020',format:'iife',
    stdin:{loader:'js',resolveDir:process.cwd(),contents:`
import {AudioEngine, Mixeur} from './src/audio.ts'
import {effets} from './src/audio-fx.ts'
const e=new AudioEngine()
const afficher=(id,texte)=>document.querySelector('#'+id).textContent=texte
const exiger=(ok,texte)=>{if(!ok)throw Error(texte)}
const ms=()=>performance.now()
const attendre=n=>new Promise(r=>setTimeout(r,n))
const val=x=>x.toFixed(1)
let pauses=0, reprises=0, actif=false
function etat(){
  afficher('etat','Contexte '+(e.contexte?.state??'fermé')+' · Android '+pauses+' pause(s), '+reprises+' reprise(s)')
}
window.addEventListener('androidpause',()=>{pauses++;e.pause(true);etat()})
window.addEventListener('androidresume',()=>{reprises++;e.pause(false);setTimeout(etat,310)})
window.addEventListener('androidback',()=>{e.dispose();etat()})
const version=navigator.userAgent.match(/Chrome\\/([0-9.]+)/)?.[1]??'non identifiée'
afficher('version','WebView '+version+' · '+Math.round(innerWidth*devicePixelRatio)+' × '+Math.round(innerHeight*devicePixelRatio))
async function essai(){
  if(actif)return
  actif=true
  const debut=ms()
  e.volume(0,0)
  e.music('fight',3)
  exiger(!e.contexte,'Contexte démarré avant le geste')
  e.unlock()
  const ctx=e.contexte
  exiger(!!ctx,'AudioContext indisponible')
  e.unlock()
  exiger(ctx===e.contexte,'Contexte dupliqué')
  await attendre(210)
  exiger(ctx.state==='running','Échec du premier démarrage')
  exiger(!e.minuterie&&!e.chauffe,'Le silence ne coupe pas les tâches')
  afficher('version','WebView '+version+' · '+ctx.sampleRate+' Hz · Horloge active')
  afficher('titre','Vérification du contexte')
  for(let i=0;i<8;i++){e.pause(true);e.pause(false)}
  await attendre(345)
  exiger(ctx.state==='running','La reprise a échoué')
  e.music('off')
  const start=ms()
  e.volume(.56,.81)
  e.pause(true)
  exiger(!e.chauffe,'Tâche active pendant la pause')
  e.pause(false)
  afficher('titre','Calcul des instruments')
  while(!e.prete&&ms()-start<37000){
    await attendre(180)
    afficher('banque',e.console.banque.cache.size+' timbres · '+val((ms()-start)/1000)+' s')
  }
  exiger(e.prete&&!e.chauffe,'Banque incomplète')
  e.volume(0,0)
  const nombre=e.console.banque.liste().length
  exiger(e.console.banque.cache.size===nombre,'Timbre manquant')
  afficher('banque',nombre+' timbres · '+val((ms()-start)/1000)+' s · 8 reprises')
  afficher('titre','Calcul des arènes hors ligne')
  const hz=ctx.sampleRate
  for(let i=0;i<4;i++){
    const horsLigne=new OfflineAudioContext(2,Math.round(hz*3.4),hz)
    const m=new Mixeur(horsLigne)
    m.volume(.56,.81)
    m.musiqueVers('fight',i)
    const morceau=m.piste.partition.piste.titre
    exiger(m.piste.partition.lieu===i,'Lieu incorrect '+i)
    for(let n=0;n<34;n++){
      const t=n/10
      m.avance(t+.1,.9)
      if(n===0)m.effet('arena',0,i,t)
      if(n===9)m.effet('skill',-.3,i,t)
      if(n===12)m.effet('hitSkill',.3,i,t)
      if(n===20)m.effet('super',-.3,i,t)
      if(n===25)m.effet('hitSuper',.3,i,t)
    }
    const sortie=await horsLigne.startRendering()
    let crete=0,rms=0
    for(let c=0;c<2;c++)for(const v of sortie.getChannelData(c)){
      crete=Math.max(crete,Math.abs(v));rms+=v*v
    }
    const niveau=10*Math.log10(rms/(2*sortie.length))
    exiger(crete>.04&&crete<.95&&niveau>-42,'Niveau invalide de '+morceau)
    afficher('lieu'+i,morceau+' · RMS '+val(niveau)+' · Crête '+val(20*Math.log10(crete))+' dBFS')
  }
  for(const son of effets)e.sfx(son,0,2)
  exiger(e.console.actives.length===0,'Émission à volume nul')
  afficher('titre','AUDIO OK · '+val((ms()-debut)/1000)+' s')
  document.body.dataset.etat='ok'
  etat()
}
document.addEventListener('click',()=>essai().catch(err=>{
  document.body.dataset.etat='erreur';afficher('titre','ÉCHEC · '+err.message);etat()
}),{once:true})
`}})
  const page=`<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Fangshift • Mesure Web Audio</title>
<style>
body{background:#121119;color:#faf8f3;padding:3vh 4vw;margin:0;font:4.7vh/1.49 system-ui,sans-serif}
h1{font-size:7.6vh;line-height:1.28;margin:3vh 0;color:#ffaf48}
body[data-etat="ok"] h1{color:#b9ff79}body[data-etat="erreur"] h1{color:#ff4667}
small{font-size:4vh;color:#c7c1d9}section{margin:2vh 0;min-height:28vh;}
</style><body><small>FANGSHIFT · CONTRÔLE MUET · <span id="version"></span></small>
<h1 id="titre">Toucher pour démarrer</h1>
<div id="banque">Synthèse, pause, reprise et mixage hors ligne</div>
<section><div id="lieu0"></div><div id="lieu1"></div><div id="lieu2"></div><div id="lieu3"></div></section>
<small id="etat">Le test conserve les réglages du téléphone.</small>
<script src="game.js"></script></body></html>`
  await mkdir(rep,{recursive:true})
  await writeFile(rep+'/game.js',mobile.outputFiles[0].contents)
  await writeFile(rep+'/index.html',page)
  console.log('Contrôle silencieux prêt sous '+rep)
  process.exit(0)
}

const app = await build({
  write:false, bundle:true, target:'es2020', format:'iife',
  stdin:{ loader:'js',resolveDir:process.cwd(),contents:`
import { Mixeur,AudioEngine } from './src/audio.ts'
import { effets } from './src/audio-fx.ts'
import { Partition } from './src/audio-score.ts'
const cle='${id}', freq=${freq}, long=${complete}, mesures=${mesures}, brefs=${brefs}
const ecrire=s=>document.querySelector('pre').append(s+'\\n')
const ok=(bool,s)=>{if (!bool) throw Error(s)}
const maintenant=()=>performance.now()
const arr=(v,n=1)=>Number(v.toFixed(n))
const db=x=>20*Math.log10(x||1e-12)
const musique=.56, effetsVolume=.81

function wav(buf) {
  const size=buf.length*4, out=new ArrayBuffer(size+44), v=new DataView(out)
  const texte=(n,t)=>[...t].forEach((a,i)=>v.setUint8(n+i,a.charCodeAt(0)))
  texte(0,'RIFF'); v.setUint32(4,size+36,true); texte(8,'WAVEfmt ')
  v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,2,true)
  v.setUint32(24,buf.sampleRate,true); v.setUint32(28,buf.sampleRate*4,true)
  v.setUint16(32,4,true); v.setUint16(34,16,true); texte(36,'data')
  v.setUint32(40,size,true)
  for(let n=0;n<2;n++){
    const a=buf.getChannelData(n)
    for (let i=0;i<buf.length;i++) v.setInt16(44+i*4+n*2,Math.round(a[i]*32767),true)
  }
  return out
}

async function envoi(nom,contenu) {
  const r=await fetch('/'+nom,{method:'POST',headers:{'X-Rendu':cle},body:contenu})
  ok(r.ok,'Écriture échouée '+nom)
}

function mesure(buf) {
  const a=buf.getChannelData(0), b=buf.getChannelData(1)
  let pic=0,energie=0,rmsMin=99,rmsMax=0,mono=0,continu=0,ecarts=0
  const fenetre=Math.round(freq/10)
  for (let i=0;i<buf.length;i+=fenetre) {
    let puissance=0
    for (let j=i;j<Math.min(buf.length,i+fenetre);j++) {
      const l=a[j],r=b[j]
      pic=Math.max(pic,Math.abs(l),Math.abs(r))
      puissance+=(l*l+r*r)*.5
      mono+=((l+r)*.5)**2
      continu+=l+r
      if (j) ecarts=Math.max(ecarts,Math.abs(l-a[j-1]),Math.abs(r-b[j-1]))
    }
    energie+=puissance
    rmsMax=Math.max(rmsMax,Math.sqrt(puissance*10/freq))
    rmsMin=Math.min(rmsMin,Math.sqrt(puissance*10/freq))
  }
  const niveau=db(Math.sqrt(energie/buf.length))
  ok(pic<.95 && pic>.01,'Pic non conforme '+pic)
  ok(Number.isFinite(niveau) && niveau>-45,'Niveau non conforme '+niveau)
  return {duree:arr(buf.duration), picDb:arr(db(pic)),rmsDb:arr(niveau),max100msDb:arr(db(rmsMax)),perteMonoDb:arr(db(Math.sqrt(mono/energie)),2),dc:arr(continu/(buf.length*2),6),delta:arr(ecarts,3)}
}

async function audit() {
  const compte={freq, navigateur:navigator.userAgent, partition:{}, rendus:{}, effets:effets.length, volumes:[musique,effetsVolume]}
  const modes=[['menu',0],['dojo',0],['fight',0],['fight',1],['fight',2],['fight',3],['result',0]]
  for (const [mode,lieu] of modes) {
    const p=new Partition(mode,lieu)
    const total=p.piste.sections.length*8*16
    let notes=0, maxi=0
    for (let tic=0;tic<total;tic++) {
      ok(p.seconde(tic+1)>p.seconde(tic),'Tic inversé')
      let simultane=0
      p.jouer(tic,tic/total,(son,v,rate=1,pan=0,dt=0,d=1)=>{
        ok(v>0&&v<1&&rate>0&&rate<8&&Math.abs(pan)<1&&dt>=0&&d>0,mode+' '+son+' '+[v,rate,pan,dt,d])
        simultane++; notes++
      })
      maxi=Math.max(maxi,simultane)
    }
    compte.partition[mode+lieu]={titre:p.piste.titre,duree:arr(p.seconde(total)),notes,maxi}
  }
  const banc=new OfflineAudioContext(2,freq,freq)
  const x=new Mixeur(banc)
  // Vérifier le routage utilisé par la WebView, y compris au dojo où le
  // thème reste calme tandis que le fond sonore dépend du lieu choisi.
  const fonds=['rails','bronze','mer','rafale'], indices=['essieux','bol','gouttes','givre']
  for(let lieu=0;lieu<4;lieu++)for(const mode of ['fight','dojo']){
    const controle=new Mixeur(banc)
    controle.musiqueVers(mode,lieu)
    const partition=controle.piste.partition, sons=new Set(),instruments=new Set()
    const titre=compte.partition[mode+(mode==='dojo'?0:lieu)].titre
    ok(partition.piste.titre===titre&&partition.lieu===lieu,'Lieu incorrect '+mode+lieu)
    for(let i=0;i<16;i++)partition.jouer(i,0,son=>instruments.add(son),son=>sons.add(son))
    ok(sons.has(fonds[lieu])&&sons.has(indices[lieu]),'Ambiance absente '+mode+lieu)
    if(mode==='fight')ok(instruments.has(['acier','bois','cercle','brosse'][lieu]),'Caisse absente '+lieu)
  }
  let octets=0
  const horloge=maintenant()
  for (const timbre of x.banque.liste()) {
    const a=x.banque.lire(timbre).getChannelData(0)
    octets+=a.byteLength
    let pic=0
    for (let i=0;i<a.length;i++) pic=Math.max(pic,Math.abs(a[i]))
    ok(Math.abs(pic-.96)<.01,'Timbre invalide '+timbre)
    ok(a[0]===0&&a[a.length-1]===0,'Bords non nuls '+timbre)
  }
  compte.banque={nombre:x.banque.liste().length,octets,ms:arr(maintenant()-horloge)}
  const partage=new Mixeur(banc), tempsParTranche=[]
  for(const timbre of partage.banque.liste()) {
    let fini=false
    while(!fini) {
      const t=maintenant()
      fini=partage.banque.preparer(timbre)
      tempsParTranche.push(maintenant()-t)
    }
    const a=partage.banque.lire(timbre).getChannelData(0),b=x.banque.lire(timbre).getChannelData(0)
    ok(a.every((v,i)=>v===b[i]),'Synthèse différente après découpage de '+timbre)
  }
  tempsParTranche.sort((a,b)=>a-b)
  compte.banque.tranches=tempsParTranche.length
  compte.banque.p99ms=arr(tempsParTranche[Math.floor(tempsParTranche.length*.99)],2)
  compte.banque.maxms=arr(tempsParTranche.at(-1),2)
  ecrire(JSON.stringify(compte.banque))
  // Les deux curseurs sont contrôlés indépendamment pendant une tenue.
  const cc=new OfflineAudioContext(2,Math.round(3*freq),freq)
  const volume=new Mixeur(cc)
  volume.volume(musique,effetsVolume)
  volume.musiqueVers('fight',2)
  for(let i=0;i<30;i++){
    volume.avance((i+1)*.1,.71)
    if(i%3===0)volume.effet('heavy',0,1,.1*i)
  }
  const suspendre=(a,m,s)=>cc.suspend(a).then(()=>{volume.volume(m,s);return cc.resume()})
  const changements=[suspendre(.51,0,0),suspendre(1.34,0,effetsVolume),suspendre(2,musique,0)]
  const mix=await cc.startRendering()
  await Promise.all(changements)
  const segment=(a,b)=>arr(db(mix.getChannelData(0).slice(Math.round(a*freq),Math.round(b*freq)).reduce((pic,v)=>Math.max(pic,Math.abs(v)),0)))
  compte.curseurs={silence:segment(1.19,1.31),effets:segment(1.48,1.91),musique:segment(2.62,2.95)}
  ok(compte.curseurs.silence<-84&&compte.curseurs.effets>-38&&compte.curseurs.musique>-38,'Échec des curseurs')
  // Deux personnages identiques au même point de contact gardent leur place
  // dans le champ stéréo, y compris au bord du terrain.
  const testPan=new OfflineAudioContext(2,Math.round(4*freq),freq)
  const testSon=new Mixeur(testPan)
  const positions=[-.78,0,.78]
  positions.forEach((pan,i)=>[1,-1].forEach((sens,j)=>testSon.effet('hit',pan,0,.1+1.24*i+.62*j,sens)))
  const stereo=await testPan.startRendering()
  function balance(t){
    const mesure=c=>stereo.getChannelData(c).slice(Math.round(t*freq),Math.round((t+.1)*freq)).reduce((s,v)=>s+v*v,0)
    return arr(10*Math.log10(mesure(1)/mesure(0)),2)
  }
  compte.panorama=positions.map((pan,i)=>{
    const a=balance(.1+1.24*i),b=balance(.72+1.24*i)
    ok(b-a>3.1&&a<0&&b>0,'Les deux masques sont superposés à '+pan+' : '+[a,b])
    return {pan,gaucheDb:a,droiteDb:b}
  })
  const pistes=brefs?[['signatures',0],modes[0],...modes.slice(2,6),['combat',0]]:
    [['signatures',0],...modes,['sons',0],['combat',0],['stress',0]]
  for (const [mode,lieu] of pistes) {
    const nom=mode+lieu
    const duree=mode==='signatures'?28:mode==='sons'?Math.ceil(effets.length*.742+1):mode==='combat'?24:mode==='stress'?9:long?Math.ceil(compte.partition[nom].duree):brefs?14:18
    const ctx=new OfflineAudioContext(2,duree*freq,freq)
    const m=new Mixeur(ctx)
    const t=maintenant()
    m.volume(musique,effetsVolume)
    if (mode==='signatures'){
      const attaques=[[9,16,25],[12,20,29],[8,13,18,23],[16]]
      for (let id=0;id<4;id++){
        const t=id*5+.11
        m.effet('select',0,id,t)
        m.effet('skill',-.24,id,t+.84)
        m.effet('hitSkill',.18,id,t+1.13)
        m.effet('super',-.39,id,t+2.35)
        attaques[id].forEach((frame,j)=>m.effet('hitSuper',.13,id,t+2.66+frame/60+j*.082))
      }
      for(let lieu=0;lieu<4;lieu++) m.effet('arena',0,lieu,20+2*lieu)
    }else if (mode==='sons') {
      effets.forEach((nom,i)=>m.effet(nom,(i%3-1)*.52,i%4,.21+i*.742))
    } else if (mode==='combat') {
      m.musiqueVers('fight',0)
      for (let i=0;i<duree*10;i++) {
        const t=i*.1
        m.avance(t+.1,t/20)
        const tc=(n,son,pan=0,c=0)=>{if(i===n)m.effet(son,pan,c,t)}
        if(i===1){
          const geste=(age,son,id=0,sens=0)=>m.effet(son,0,id,t+(age-1)/60,sens)
          geste(1,'round');geste(16,'salute',2,-1);geste(25,'salute',0,1)
          geste(42,'curtain');geste(48,'settle',2,-1);geste(55,'settle',0,1);geste(75,'fight')
        }
        tc(18,'dash',-.55);tc(21,'light',-.35)
        tc(22,'hit',-.21);tc(22,'hurt',.16,2);tc(24,'heavy',-.19);tc(26,'hitHeavy',.15)
        tc(28,'combo');tc(31,'fall',.48,2);tc(39,'jump',.48,2);tc(44,'skill',.24,2);tc(48,'parry',-.29)
        tc(58,'light',.22,2);tc(59,'block',-.09);tc(62,'heavy',.11,2);tc(65,'guardBreak',-.24)
        tc(67,'dash',-.35,2);tc(71,'throw',-.09,2);tc(76,'wall',.72)
        tc(82,'dash',.79);tc(91,'charge',.38);tc(95,'projectile',.26);tc(99,'hitSkill',-.16)
        tc(107,'skill',-.28,2);tc(111,'hitSkill',.18,2);tc(112,'hurt',.32)
        tc(119,'burst',.32);tc(128,'jump',.6);tc(132,'heavy',.18);tc(137,'clash')
        tc(144,'dodge',-.4,2);tc(154,'dash',.38);tc(158,'super',.17);tc(165,'hitSuper')
        if(i===166){
          m.effet('ko',0,0,t)
          m.effet('flourish',0,0,t+47/60,1)
          m.effet('perfect',0,0,t+68/60)
        }
        if(i===184){
          m.effet('victory',0,0,16.6+110/60)
          m.musiqueVers('result',0,16.6+110/60)
        }
        tc(219,'reward')
      }
    } else if (mode==='stress') {
      m.volume(1,1)
      for (let i=0;i<duree*20;i++) {
        if (i%10===0) m.musiqueVers('fight',(i/10)%4,i/20)
        m.avance((i+1)/20,1)
        for(let j=0;j<4;j++)m.effet(effets[(i*4+j)%effets.length],j%2?.5:-.5,j,i/20)
      }
    } else {
      m.musiqueVers(mode,lieu)
      for (let i=0;i<duree*5;i++) m.avance((i+1)/5,Math.min(1,i*.2/13))
    }
    const audio=await ctx.startRendering()
    const result={...mesure(audio),ms:arr(maintenant()-t)}
    compte.rendus[nom]=result
    ecrire(nom+' '+JSON.stringify(result))
    if (!mesures && mode!=='stress') await envoi(nom+'.wav',wav(audio))
  }
  await envoi('rapport.json',JSON.stringify(compte,null,2))
  ecrire('OK')
}
audit().catch(e=>{ecrire('ERREUR '+e.stack);envoi('erreur.txt',String(e.stack))})
document.querySelector('button').onclick=async () => {
  const e=new AudioEngine()
  e.volume(0,0);e.music('menu');ok(!e.contexte,'Création prématurée du contexte')
  e.unlock()
  const initial=e.contexte
  e.unlock()
  ok(initial===e.contexte,'Contexte dupliqué')
  for (const nom of effets) e.sfx(nom)
  e.pause(true); await new Promise(r=>setTimeout(r,166))
  e.pause(false); e.music('fight',3);e.intensity(.91)
  ok(e.console.piste.partition.lieu===3,'Routage incorrect de Mât 88')
  await new Promise(r=>setTimeout(r,198))
  ok(e.contexte?.state==='running','Le contexte ne redémarre pas')
  for(let i=0;i<8;i++){e.pause(true);e.pause(false)}
  await new Promise(r=>setTimeout(r,317))
  ok(e.contexte?.state==='running','Échec de la reprise simultanée')
  ok(e.chauffe===undefined&&e.minuterie===undefined,'La banque ou le minuteur restent actifs en sourdine')
  e.music('off')
  // Préparation sur le fil principal sans jouer de note ni d'effet.
  const t=maintenant()
  e.volume(musique,effetsVolume)
  ok(!!e.chauffe,'La préparation à la sortie du silence ne démarre pas')
  e.pause(true)
  ok(!e.chauffe,'Préparation active pendant une pause')
  e.pause(false)
  while(!e.prete&&maintenant()-t<18000)await new Promise(r=>setTimeout(r,45))
  ok(e.prete&&!e.chauffe,'Préparation incomplète')
  ecrire('BANQUE PRÊTE '+arr(maintenant()-t)+' ms')
  e.dispose()
  ok(!e.contexte && !e.minuterie && !e.chauffe,'Une minuterie est restée active')
  ecrire('CONTEXTE OK')
}
`}
})
const html='<!doctype html><meta charset="utf-8"><title>FANGSHIFT • Audio</title><button>Tester le contexte muet</button><pre></pre><script>'+app.outputFiles[0].text+'</script>'
const server=createServer(async (req,res)=>{
  try {
    res.setHeader('Cache-Control','no-store')
    if (req.method==='GET' && req.url==='/') {
      res.setHeader('Content-Type','text/html;charset=utf-8')
      return res.end(html)
    }
    if (req.method==='GET'&&req.url==='/favicon.ico') {res.writeHead(204);return res.end()}
    if (req.method!=='POST' || req.headers['x-rendu']!==id || !/^\/(?:[a-z]+\d\.wav|rapport\.json|erreur\.txt)$/.test(req.url)) {
      res.writeHead(404);return res.end()
    }
    const morceaux=[]
    for await(const c of req) morceaux.push(c)
    await writeFile(dossier+req.url,Buffer.concat(morceaux))
    console.log(req.url)
    res.end('OK')
    if (req.url.endsWith('.json') || req.url.endsWith('.txt')) server.close()
  } catch(e) {console.error(e);res.writeHead(500);res.end()}
})
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
server.setTimeout(60_000)
setTimeout(()=>server.close(),complete?1_800_000:300_000).unref()
