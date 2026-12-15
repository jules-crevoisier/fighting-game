// Échantillonnage des vraies animations du moteur pour l'atelier Blender.
// node tools/poses.mjs kiba echo smog oni
import { build } from 'esbuild'
import { mkdir, readFile, rename, writeFile, unlink } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInThisContext } from 'node:vm'
import { config } from './config.mjs'
import { sampleRoot,samplePlugins } from './essayage.mjs'

const racine=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const destination=join(sampleRoot,'output','mesh')
const personnages=['kiba','smog','echo','oni']
const demandes=process.argv.slice(2)
for (const nom of demandes) if(!personnages.includes(nom)) throw Error('Personnage inconnu '+nom)
const programme=String.raw`
import * as T from 'three'
import { Performer } from './performer'
import { Combat, HZ, type Action } from './combat'
import { move } from './combat-moves'
import { cast } from './data'
import { display } from './pose'
import { motion, entrance } from './motions'
import { expression } from './expression'
import { model } from './wardrobe'
import { inks } from './inking'
import { materials, vertices } from './palette-data'
type Prise=Action|'display'|'entrance'

// L’échantillonnage CPU ne requiert ni décodage WebP ni contexte WebGL.
T.TextureLoader.prototype.load=function(_url,onLoad) {
  const texture=new T.Texture()
  onLoad?.(texture)
  return texture
}

export function echantillonner(id:number,patron:{groups:[string,number,number,number][]}) {
  if(HZ!==60) throw Error('La cadence de simulation a changé.')
  const acteur=new Performer(id)
  const combattant=new Combat({p1:id,p2:(id+1)%4,mode:'training',intro:false}).fighters[0]
  const scale=1.335, d=cast[id]
  const clips:Array<any>=[]
  const arrondi=(x:number)=> {
    if(!Number.isFinite(x)) throw Error('Matrice non finie')
    return Math.round(x*1e8)/1e8
  }
  function clip(key:string,name:string) {
    const frames:Array<any>=[]
    const impacts:number[]=[]
    clips.push({key,name,impacts,frames})
    return {frames,impacts}
  }
  function pose(sortie:any[],action:Prise,age:number,duration:number,y=0,vy=0) {
    const t=age/HZ
    const f={...combattant,action:action==='display'||action==='entrance'?'idle':action,age,duration,y,vy,onGround:y<=0}
    const p=action==='display'?display(t,id):action==='entrance'?entrance(id,age,1,t):motion(f,t)
    if(action==='display')acteur.pose(p,t)
    else acteur.duelPose(p,t,0,acteur.lead)
    const grip=p.grip
    if(!(grip>=0&&grip<=1)) throw Error('Fermeture de main incorrecte pour '+action+' à '+age)
    const bones=acteur.bones.map(b=>b.elements.map(arrondi))
    if(bones.length!==15) throw Error('15 os de déformation attendus')
    const phase=action==='display'?'display':action==='entrance'?'intro':'fight'
    const masque=expression(id,t,f,phase,age,1).map(arrondi)
    sortie.push({grip:arrondi(grip),height:arrondi(y),time:arrondi(t),expression:masque,bones})
  }
  function simple(key:Prise,name:string,n?:number) {
    const sortie=clip(key,name)
    const geste=key==='display'||key==='entrance'?null:move(id,key)
    const duree=n??geste?.duration
    if(!duree)throw Error('Durée manquante '+key)
    for(const impact of geste?.hits??[]) sortie.impacts.push(impact.from)
    for(let i=0;i<duree;i++) pose(sortie.frames,key,i,duree)
  }
  function saut(key:'airKick'|'airPunch'|'jump'|'launch',name:string) {
    const sortie=clip(key,name)
    const geste=move(id,key), premier=key==='airPunch'?9:11
    let vy=key==='launch'?8.6:9.12,y=0,age=0
    const duree=geste?.duration??0
    for(const impact of geste?.hits??[]) sortie.impacts.push(premier+impact.from)
    while(age<65) {
      vy-=24.9/HZ
      y=Math.max(0,y+vy/HZ)
      if(y===0) break
      const enAction=age>=premier && age<premier+duree
      const mouvement=key==='launch'||enAction?key:vy>0?'jump':'fall'
      pose(sortie.frames,mouvement,enAction?age-premier:age,duree,y,vy)
      age++
    }
  }
  simple('display','Présentation',6*HZ)
  simple('entrance','Salut de manche',75)
  simple('idle','Garde libre',2*HZ)
  simple('walk','Avancée',HZ)
  simple('back','Recul',HZ)
  simple('dash','Ruée',13)
  simple('backdash','Retrait',15)
  simple('guard','Garde haute',32)
  simple('crouch','Accroupissement',28)
  simple('lowGuard','Garde basse',32)
  simple('block','Blocage',13)
  simple('parry','Parade',12)
  simple('jab','Direct')
  simple('cross','Direct arrière')
  simple('hook','Crochet')
  simple('kick','Circulaire')
  simple('sweep','Balayage')
  simple('uppercut','Uppercut')
  simple('throw','Projection')
  saut('jump','Saut et réception')
  saut('airPunch','Direct aérien')
  saut('airKick','Circulaire aérien')
  simple('skill',d.skill)
  simple('super',d.ult)
  simple('hit','Impact',19)
  simple('stun','Étourdissement',39)
  saut('launch','Envol après impact')
  simple('down','Chute',18)
  simple('rise','Relevé',13)
  simple('ko','K.-O.',54)
  simple('win','Victoire',110)
  const bind=acteur.bind.map(p=>p.toArray().map(x=>arrondi(x/scale)))
  // Réutiliser la classification de surface et les profils de fentes du
  // moteur. Les maillages Blender conservent les positions non quantifiées.
  const carte=model(id).g.getAttribute('faceMap')
  const plages=[]
  for(let i=0;i<carte.count;){
    const role=carte.getX(i),debut=i
    while(i<carte.count&&carte.getX(i)===role)i++
    if(role===0)continue
    const profil=role===1?Array.from({length:i-debut},(_,k)=>carte.getY(debut+k)):[]
    plages.push([debut,i-debut,role,profil])
  }
  if(!plages.length)throw Error('Carte du masque absente pour '+d.name+' · régénérer les données de palette')
  // Un îlot UV porte une seule densité d'encre. Les réglages du jeu
  // restent exprimés sur 255, y compris les décalages négatifs.
  const aspect=model(id).g.getAttribute('fabric'),courbes=inks(id)
  if(aspect.count!==vertices[id])throw Error('Palette désynchronisée pour '+d.name)
  const nuances=materials[id].map((nom,index)=>({nom,courbe:courbes[index].toArray().map(c=>arrondi(c*255))}))
  let fin=0
  const indices=patron.groups.map(([nom,debut,n])=>{
    const indice=aspect.getX(debut)
    if(debut!==fin||!nuances[indice])throw Error('Matière du patron absente pour '+nom)
    for(let i=debut;i<debut+n;i++)if(aspect.getX(i)!==indice)throw Error('Îlot de plusieurs couleurs pour '+nom)
    fin=debut+n
    return indice
  })
  if(fin!==aspect.count)throw Error('Palette incomplète pour '+d.name)
  acteur.dispose()
  return {id:d.name.toLowerCase(),scale,fps:HZ,bind,clips,masque:{sommets:carte.count,plages},encre:{nuances,indices}}
}
`
const resultat=await build({
  ...config, plugins:samplePlugins,entryPoints:[], absWorkingDir:racine, platform:'browser', target:'node20',
  format:'iife',globalName:'Poseur',write:false,define:{__DEV__:'false'},
  stdin:{contents:programme,resolveDir:join(racine,'src'),loader:'ts',sourcefile:'poses-source.ts'}
})
const {echantillonner}=runInThisContext('(function(){\n'+resultat.outputFiles[0].text+'\nreturn Poseur})()',
  {filename:'poses-compile.js',displayErrors:false})
await mkdir(destination,{recursive:true})
for (const nom of new Set(demandes.length?demandes:personnages)) {
  const patron=JSON.parse(await readFile(join(destination,nom+'.json'),'utf8'))
  const animation=echantillonner(personnages.indexOf(nom),patron)
  if(animation.id!==nom||patron.bind.some((p,i)=>p.some((x,j)=>Math.abs(x-animation.bind[i][j])>1e-6))) {
    throw Error('Ancres du patron et du moteur différentes pour '+nom)
  }
  const total=animation.clips.reduce((s,c)=>s+c.frames.length,0)
  const fichier=join(destination,nom+'.poses.json')
  const temp=join(destination,'poses-'+randomUUID()+'.tmp')
  const donnees=JSON.stringify(animation)
  const ancien=await readFile(fichier,'utf8').catch(e=>{if(e.code!=='ENOENT')throw e})
  if(ancien!==donnees) {
    try {
      await writeFile(temp,donnees,{flag:'wx'})
      await rename(temp,fichier)
    } finally { await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e}) }
  }
  console.log(nom,animation.clips.length+' actions',total+' images',animation.fps+' i/s')
}
