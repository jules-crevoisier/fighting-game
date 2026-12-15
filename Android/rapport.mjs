// Lit les mesures d'une instance temporaire, indépendamment de l'émulateur.
// node Android/rapport.mjs essai-XXXXXX [--json]
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [nom,option,...reste]=process.argv.slice(2)
if(!/^essai-[A-Za-z0-9_-]{6}$/.test(nom??'')||(option&&option!=='--json')||reste.length)
  throw Error('Usage : node Android/rapport.mjs essai-XXXXXX [--json]')
const chemin=join(fileURLToPath(new URL('../output/android/emulateur/',import.meta.url)),nom)
const lire=f=>readFile(join(chemin,f),'utf8')
const journal=await lire('rendu.log')
const memoire=await lire('memoire.json').then(JSON.parse).catch(()=>[])
const essai=await lire('rapport.json').then(JSON.parse).catch(()=>({}))
const arrondi=n=>Math.round(n*100)/100
const somme=(liste,fn)=>liste.reduce((n,x)=>n+fn(x),0)
const max=(liste,fn)=>liste.reduce((n,x)=>Math.max(n,fn(x)),0)
let numero=0,erreurs=0,incomplets=0,actif
const contextes=[],ecrans=[],chronologie=[]
for(const ligne of journal.split(/\r?\n/)){
  const mesure=ligne.match(/\bI FangProfil:\s*(\{.+)$/)
  if(!mesure)continue
  let d
  try {d=JSON.parse(mesure[1])}catch{incomplets++;continue}
  if(d.type==='ouverture'){numero++;actif=undefined}
  if(['ouverture','contexte','ressource','navigation','peinture','tache','pilote','commande'].includes(d.type)){
    chronologie.push({numero,...d})
  }
  if(d.type==='contexte')contextes.push(d.webview)
  if(d.type==='erreur')erreurs++
  if(d.type!=='mesure')continue
  const page=d.ecran.trim().replace(/\s+/g,' ')
  if(!actif||page!==actif.page){
    actif={numero,page,mesures:[]}
    ecrans.push(actif)
  }
  actif.mesures.push(d)
}
if(!ecrans.length)throw Error('Mesures absentes. Utiliser un APK de test compilé avec -Profil.')
// Une fenêtre complète dure environ 1 s. La première et les petits segments
// de transition sont comptés à part. Ne pas déduire une moyenne des p95.
function resume(mesures){
  const ms=somme(mesures,d=>d.ms)
  const n=somme(mesures,d=>d.dt.n)
  const images=somme(mesures,d=>d.appels.n)
  const plis=mesures.every(d=>Number.isFinite(d.octetsPlis))&&images?{
    smogParImage:arrondi(somme(mesures,d=>d.plisSmog)/images),
    echoParImage:arrondi(somme(mesures,d=>d.plisEcho)/images),
    kioParImage:arrondi(somme(mesures,d=>d.octetsPlis)/images/1024),
    kioParSeconde:arrondi(somme(mesures,d=>d.octetsPlis)*1000/ms/1024)
  }:null
  const detail={}
  if(images)for(const nom of new Set(mesures.flatMap(d=>Object.keys(d.detail||{})))){
    const appels=somme(mesures,d=>d.detail?.[nom]?.appels||0)
    const sommets=somme(mesures,d=>d.detail?.[nom]?.sommets||0)
    const cotes=new Set(mesures.map(d=>d.detail?.[nom]?.cote).filter(Boolean))
    detail[nom]={appelsParImage:arrondi(appels/images),kTriangles:arrondi(sommets/images/3000)}
    if(cotes.size)detail[nom].cotes=[...cotes]
  }
  if(!ms||!n)return null
  return {
    duree:arrondi(ms/1000),
    ips:arrondi(images*1000/ms),plis,detail,
    appelsParImage:images?arrondi(somme(mesures,d=>d.appels.n*(d.appels.moy||0))/images):null,
    kTriangles:images?arrondi(somme(mesures,d=>d.appels.n*d.sommets)/images/3000):null,
    jsMs:arrondi(somme(mesures,d=>d.js.n*d.js.moy)/n),
    maxMs:max(mesures,d=>d.dt.max),
    lentesPct:arrondi(100*somme(mesures,d=>d.lentes)/n),
    plus51ms:somme(mesures,d=>d.accrocs)
  }
}
function stables(mesures){
  return mesures.slice(1).filter(d=>d.raison==='continu'&&d.ms>=920&&d.ms<=1150)
}
const passages=ecrans.map(({numero,page,mesures})=>({
  numero,page,
  fin:arrondi(mesures.at(-1).t/1000),
  ouverture:resume([mesures[0]]),
  stable:resume(stables(mesures)),
  total:resume(mesures),
  lectures:somme(mesures,d=>d.lectures),
  programmes:somme(mesures,d=>d.compilation),
  textures:somme(mesures,d=>d.textures),
  actifs:(mesures.at(-2)??mesures.at(-1)).solde
}))
const parPage=[]
for(const page of new Set(ecrans.map(x=>x.page))){
  const parties=ecrans.filter(x=>x.page===page)
  const tout=parties.flatMap(x=>x.mesures)
  const stable=resume(parties.flatMap(x=>stables(x.mesures)))
  parPage.push({
    page,passages:parties.length,stable,
    complet:resume(tout),
    lectures:somme(tout,x=>x.lectures),
    programmes:somme(tout,x=>x.compilation)
  })
}
const pertes=max(ecrans.flatMap(x=>x.mesures),d=>d.perte)
const pss=memoire.map(x=>({titre:x.titre,pssMio:arrondi(x.pssKo/1024),processus:x.processus.length}))
chronologie.sort((a,b)=>a.numero-b.numero||(a.debut??a.t)-(b.debut??b.t))
const identification={nom,apk:essai.sha256APK,misesAJour:essai.misesAJour,gpu:essai.gpu,contextes,erreurs,pertes,incomplets}
if(option==='--json') {
  console.log(JSON.stringify({...identification,parPage,passages,pss,chronologie},null,2))
}else{
  console.log('FANGSHIFT · '+nom+' · '+numero+' lancements · '+pertes+' pertes WebGL · '+erreurs+' erreurs · '+incomplets+' lignes incomplètes')
  console.log('Fenêtres stables. La colonne « pic total » inclut aussi le démarrage et les transitions.')
  console.table(parPage.map(({page,passages,stable:s,complet:c,programmes,lectures})=>({
    page,passages,'s':s?.duree,'img/s':s?.ips,'JS ms':s?.jsMs,'pic ms':s?.maxMs,'>25 ms %':s?.lentesPct,
    'tracés':s?.appelsParImage,'k triangles':s?.kTriangles,'plis Kio/img':s?.plis?.kioParImage,'pic total':c.maxMs,programmes,lectures
  })))
  console.log('Mémoire PSS cumulée du jeu et des processus de rendu, en Mio')
  console.log(pss.length?pss.map(x=>x.titre+' '+x.pssMio).join(' · '):'Aucun relevé')
}
