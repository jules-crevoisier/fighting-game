// Duels sans rendu graphique. Le navigateur exécute exactement le routage
// audio de Session sur les événements du moteur et rend en mémoire.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import ts from 'typescript'

const hz=Number(process.env.AUDIO_HZ)||48000
if(![44100,48000].includes(hz))throw Error('AUDIO_HZ doit valoir 44100 ou 48000')
const wav=process.argv.includes('--wav')
const rules=process.argv.includes('--v2')?2:process.argv.includes('--v3')?3:process.argv.includes('--v4')?4:5
const dossier='output/audio/duels-v'+rules+'-'+hz
const lire=async nom=>ts.createSourceFile(nom,await readFile('src/'+nom+'.ts','utf8'),ts.ScriptTarget.ES2022,true)
const session=await lire('session'),ouverture=await lire('faceoff')
// Extraire les trois méthodes au moment du test pour ne pas en maintenir
// une seconde version et ne pas initialiser la scène 3D ni le clavier.
const classe=session.statements.find(n=>ts.isClassDeclaration(n)&&n.name?.text==='Session')
const declarer=(racine,cle)=>{
  for(const s of racine.statements)if(ts.isVariableStatement(s)){
    for(const d of s.declarationList.declarations)if(d.name.getText()===cle)
      return 'const '+d.getText()
  }
  throw Error('Constante audio introuvable '+cle)
}
const ensemble=['gestures','foley','soundtrack'].map(cle=>{
  const fn=classe?.members.find(f=>ts.isMethodDeclaration(f)&&f.name.getText()===cle)
  if(!fn)throw Error('Méthode Session introuvable '+cle)
  return fn.getText()
}).join('\n')
const base=`
import {Combat,HZ} from './combat'
import {CPU} from './duel-ai'
import {Rival} from './combat-ai'
import {Mixeur} from './audio'
${declarer(ouverture,'saluteFrames')}
${['salut','appui','triomphe'].map(k=>declarer(session,k)).join('\n')}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const pref={vibration:false,reduced:false},v={touch:false}
class Ecoute {
  g={mode:'local'};side=0;lastStep=-1;replay=false
  constructor(readonly combat:Combat,readonly audio){this.priorTime=combat.time}
  ${ensemble}
}
function simuler(rules,h,r,level,seed){
  const c=new Combat({mode:'cpu',rules,p1:h,p2:r,difficulty:level,seed,wins:1})
  const pilote=new (rules===2?Rival:CPU)(seed^0x3882a11,level)
  const sons=[],energie=[],compte={}
  const noter=k=>{compte[k]=(compte[k]||0)+1}
  const jeu=new Ecoute(c,{
    sfx(...entree){sons.push([c.frame,...entree])},
    intensity(e){if(energie.at(-1)?.[1]!==e)energie.push([c.frame,e])}
  })
  let input={}
  while(c.phase!=='end'&&c.frame<7200){
    if(!c.freeze&&c.phase==='fight'){
      const versJ1=c.projectiles.map(p=>({...p,owner:1-p.owner}))
      input=pilote.think(c.fighters[0],c.fighters[1],versJ1)
    }
    const evenements=c.step(input)
    jeu.gestures()
    for(const e of evenements){
      noter(e.type)
      for(const k of ['counter','punish','escape','cancel','burst'])if(e[k])noter(k)
      if(e.type==='dash'&&e.air&&!e.burst)noter('airDash')
      if(e.action==='skill'&&e.type==='swing'&&e.variant)noter('skill-'+e.variant)
      const indice=sons.length
      jeu.foley(e)
      if(e.type==='hit'&&(!sons[indice]?.[1].startsWith('hit')||sons[indice][5]!==e))
        throw Error('Impact absent ou sans geste à la trame '+c.frame)
      if(e.type==='dash'&&sons[indice]?.[5]!==e)throw Error('Déplacement sans geste')
    }
    jeu.soundtrack()
  }
  if(c.phase!=='end')throw Error('Duel sans fin, graine '+seed)
  return {seed,h,r,level,frames:c.frame,sons,energie,compte}
}
const echelle=(x,n=2)=>Number(x.toFixed(n))
const db=x=>20*Math.log10(x||1e-8)
const rms=(a,debut=0,fin=a.length)=>{
  let s=0
  for(let i=debut;i<fin;i++)s+=a[i]*a[i]
  return Math.sqrt(s/(fin-debut))
}
const moyen=a=>a.reduce((s,x)=>s+x,0)/a.length
function analyser(buf){
  const a=buf.getChannelData(0),b=buf.getChannelData(1)
  const mono=new Float32Array(a.length)
  let pic=0
  for(let i=0;i<a.length;i++){
    mono[i]=(a[i]+b[i])*.5
    pic=Math.max(pic,Math.abs(a[i]),Math.abs(b[i]))
  }
  const niveau=db(Math.hypot(rms(a),rms(b))/Math.SQRT2)
  if(!(pic>0&&pic<1))throw Error('Sortie muette ou écrêtée')
  return {pic:echelle(db(pic)),niveau:echelle(niveau),perteMono:echelle(niveau-db(rms(mono)))}
}
function enregistrer(nom,buf){
  const size=buf.length*4, data=new ArrayBuffer(44+size), v=new DataView(data)
  const texte=(n,s)=>[...s].forEach((a,i)=>v.setUint8(n+i,a.charCodeAt(0)))
  texte(0,'RIFF');v.setUint32(4,size+36,true);texte(8,'WAVEfmt ')
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true)
  v.setUint32(24,buf.sampleRate,true);v.setUint32(28,buf.sampleRate*4,true)
  v.setUint16(32,4,true);v.setUint16(34,16,true);texte(36,'data')
  v.setUint32(40,size,true)
  for(let j=0;j<2;j++){
    const a=buf.getChannelData(j)
    for(let i=0;i<a.length;i++)v.setInt16(44+4*i+2*j,Math.round(a[i]*32767),true)
  }
  const b=new Uint8Array(data)
  let s=''
  for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384))
  return window.ecrire(nom,btoa(s))
}
async function jouer(d,lieu,hz,vitesse,cadence,wav){
  const normal=vitesse===1&&cadence===HZ
  const duree=d.frames/HZ/vitesse+.425
  const ctx=new OfflineAudioContext(2,normal?Math.ceil(hz*duree):128,hz)
  const m=new Mixeur(ctx)
  m.volume(.56,.81)
  m.musiqueVers('fight',lieu)
  let j=0,k=0,maximum=0
  const filtres={},voix=new Set()
  for(let i=0;i<=d.frames;i++){
    // Réunir les six pas d'une image à 20 Hz en vitesse double. Tous
    // leurs événements arrivent alors au même instant de l'horloge audio.
    const t=Math.floor(i*cadence/(HZ*vitesse))/cadence
    while(d.energie[k+1]?.[0]<=i)k++
    if(i%4===0)m.avance(t+.19,d.energie[k]?.[1]||0)
    while(j<d.sons.length&&d.sons[j][0]<=i){
      const [frame,nom,pan,id,sens,geste]=d.sons[j++]
      const avant=m.actives.at(-1)
      m.effet(nom,pan,id,t,sens,geste)
      if(avant===m.actives.at(-1)){
        filtres[nom]=(filtres[nom]||0)+1
        if(nom.startsWith('hit')||['dash','dodge','parry','block','projectile','guardBreak','ko'].includes(nom))
          throw Error('Geste masqué '+[nom,frame,d.seed,vitesse])
      }
    }
    for(const v of m.actives)if(v.bus===m.sons)voix.add(v)
  }
  // Les résonances peuvent commencer et finir entre deux trames.
  const intervalles=[]
  for(const v of voix)intervalles.push([v.debut,1],[v.fin,-1])
  intervalles.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  let n=0
  for(const [,variation] of intervalles){n+=variation;maximum=Math.max(maximum,n)}
  // Les deux autres vitesses éprouvent le séquenceur et sa limite de voix.
  // Seul le passage en temps réel participe aux mesures de niveau.
  const buf=await ctx.startRendering()
  if(wav&&normal)await enregistrer('duel-'+lieu,buf)
  return {vitesse,cadence,maximum,filtres,...(normal?analyser(buf):{})}
}
// Isoler chaque son après le limiteur, en mono entre 310 et 6 450 Hz.
// Les délais décrivent l'enveloppe, sans la latence du périphérique.
async function mesurer(hz,wav){
  const gamme=[
    ['step',{action:'walk'}],['step',{action:'back'}],['step',{action:'guard'}],
    ['dash'],['dodge'],['dash',{air:true}],['dash',{cancel:true}],['dodge',{escape:true}],
    ['dodge',{burst:true}],['light'],['heavy'],['skill'],['skill',{variant:'low'}],
    ['skill',{variant:'air'}],['hit'],['hit',{action:'uppercut'}],['hitHeavy',{action:'kick'}],
    ['hit',{counter:true}],['hit',{punish:true}],['block'],['block',{action:'kick'}],
    ['parry'],['guardBreak'],['combo',{combo:3}],['combo',{combo:6}]
  ]
  const piste=[],delta=.565
  for(let id=0;id<4;id++)for(const [nom,indice] of gamme){
    const t=.11+delta*piste.length
    const geste={action:'jab',combo:1,...indice}
    const cle=nom+(indice?'-'+Object.values(indice)[0]:'')
    piste.push({nom,cle:cle.endsWith('true')?nom+'-'+Object.keys(indice)[0]:cle,geste,id,t})
  }
  const ctx=new OfflineAudioContext(2,Math.ceil((piste.length*delta+.14)*hz),hz)
  const m=new Mixeur(ctx)
  m.volume(0,.81)
  for(const {nom,geste,id,t} of piste)m.effet(nom,0,id,t,1,geste)
  const sortie=await ctx.startRendering()
  if(wav)await enregistrer('gestes',sortie)
  const mono=new OfflineAudioContext(1,sortie.length,hz)
  const src=mono.createBufferSource(),low=mono.createBiquadFilter(),high=mono.createBiquadFilter()
  src.buffer=sortie
  low.type='highpass';low.frequency.value=310;low.Q.value=-3.01
  high.type='lowpass';high.frequency.value=6450;high.Q.value=-3.01
  src.connect(low).connect(high).connect(mono.destination);src.start()
  const pcm=(await mono.startRendering()).getChannelData(0)
  const valeurs={}
  for(const {t,cle} of piste){
    const debut=Math.round(hz*t),taille=Math.round(hz*.003),fenetre=[]
    let energie=0
    for(let i=0;i<hz*.135;i++){
      energie+=pcm[debut+i]**2
      if(i>=taille)energie-=pcm[debut+i-taille]**2
      if(i>=taille-1)fenetre.push(energie)
    }
    const maxi=Math.max(...fenetre)
    const temps=i=>(i+taille/2)*1000/hz
    if(!(maxi>0))throw Error('Geste muet '+cle)
    const arrivee=temps(fenetre.findIndex(x=>x>=maxi*.031622777))
    const pic=temps(fenetre.indexOf(maxi))
    const moyen=db(rms(pcm,debut,debut+Math.round(.08*hz)))
    ;(valeurs[cle]??=[]).push({arrivee,pic,moyen})
  }
  const resultat={}
  for(const [cle,liste] of Object.entries(valeurs)){
    const mediane=k=>echelle(moyen(liste.map(o=>o[k]).sort((a,b)=>a-b).slice(1,3)))
    resultat[cle]={attaqueMs:mediane('arrivee'),picMs:mediane('pic'),niveauDbfs:mediane('moyen')}
  }
  return resultat
}
window.verifier=async({hz,wav,rules})=>{
  const info={hz,rules,navigateur:navigator.userAgent,manches:0,secondes:0,compte:{},duels:[]}
  const plans=[]
  for(let h=0;h<4;h++){
    let meilleur=-Infinity
    for(let r=0;r<4;r++)for(let i=0;i<12;i++){
      const jeu=simuler(rules,h,r,i%3,19313+i*11+h*131+r*137)
      info.manches++;info.secondes+=jeu.frames/HZ
      for(const [k,v] of Object.entries(jeu.compte))info.compte[k]=(info.compte[k]||0)+v
      if(r===h)continue
      const n=type=>jeu.compte[type]||0
      const score=3*Math.min(3,n('parry'))+8*Math.min(2,n('break'))+.84*n('super')+
        Math.min(8,n('block'))+.3*n('hit')+.31*n('dash')+1.5*Math.min(4,n('counter'))+
        1.7*Math.min(6,Math.max(0,...jeu.sons.map(e=>e[5]?.combo||0)))+
        ['airDash','escape','burst','cancel','punish'].reduce((s,k)=>s+3*Math.min(2,n(k)),0)
      const valeur=score-(jeu.frames<730||jeu.frames>1940?100:0)
      if(valeur>meilleur){plans[h]=jeu;meilleur=valeur}
    }
  }
  info.secondes=echelle(info.secondes)
  info.gestes=await mesurer(hz,wav)
  for(let i=0;i<4;i++){
    const d=plans[i],{energie,sons,...mesure}=d
    mesure.vitesses=[]
    for(const [vitesse,cadence] of [[1,60],[.25,60],[2,60],[2,20]])
      mesure.vitesses.push(await jouer(d,i,hz,vitesse,cadence,wav))
    info.duels.push({...mesure,sons})
  }
  return info
}
`
const resultat=await build({stdin:{loader:'ts',contents:base,resolveDir:resolve('src')},
    bundle:true,platform:'browser',format:'iife',write:false})
const options={headless:true,args:['--mute-audio','--disable-background-networking']}
const navigateur=await chromium.launch({...options,channel:'chrome'}).catch(()=>chromium.launch(options))
try{
  await mkdir(dossier,{recursive:true})
  const onglet=await navigateur.newPage()
  if(wav)await onglet.exposeFunction('ecrire',async(nom,fichier)=>{
    if(!/^(?:duel-[0-3]|gestes)$/.test(nom))throw Error('Piste inconnue')
    await writeFile(dossier+'/'+nom+'.wav',Buffer.from(fichier,'base64'))
  })
  await onglet.addScriptTag({content:resultat.outputFiles[0].text})
  const bilan=await onglet.evaluate(a=>window.verifier(a),{hz,wav,rules})
  await writeFile(dossier+'/rapport.json',JSON.stringify(bilan,null,2))
  console.log(dossier,bilan.manches,bilan.compte)
  console.table(bilan.gestes)
  console.table(bilan.duels.map(d=>({gauche:d.h,droite:d.r,graine:d.seed,...d.vitesses[0]})))
}finally{
  await navigateur.close()
}
