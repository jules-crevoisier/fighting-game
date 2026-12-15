import type {Stats} from './combat'
import type {Skin} from './dyes'
import {achievements,dailyGoals,type Goal} from './career-goals'
import {addStats,checksum,emptyStats,isInt,isStats,statKeys} from './career-replay'
import {cleanName,isHeroRecord,LESSON_MASK,type Hero,type State} from './career-store'

// FS1 est un format à champs fixes. Aucun JSON, indicateur de taille libre
// ou flux compressé n'est décodé depuis le presse-papiers. Un compteur
// occupe au plus sept octets, même si les données reçues sont malformées.
const prefix='FS1.'
const MAX_BYTES=640,MAX_VALUE=2**46-1
export const INPUT_LIMIT=2048
const heroes=4
const bad='Ce code contient un profil incohérent.'
function check(ok:unknown,message=bad):asserts ok{
  if(!ok)throw new Error(message)
}
const inRange=(n:number,max=MAX_VALUE)=>isInt(n)&&n<=max
const base64=(raw:string)=>btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const hash=(body:string)=>checksum(prefix+body).padStart(7,'0').toUpperCase()
const bits=(n:number)=>{let k=0;for(;n;n>>>=1)k+=n&1;return k}
function dayIndex(day:string){
  const n=Date.parse(day+'T00:00:00Z')/86400000
  check(inRange(n,2932896)&&new Date(n*86400000).toISOString().slice(0,10)===day)
  return n
}
function totals(list:Hero[]){
  let matches=0,wins=0,xp=0
  const stats=emptyStats()
  for(const h of list){matches+=h.matches;wins+=h.wins;xp+=h.xp;addStats(stats,h.stats)}
  return {matches,wins,xp,stats}
}
function verify(s:State){
  const p=s.profile,d=s.today
  check(p.name&&cleanName(p.name)===p.name)
  check(s.lessons!==undefined&&inRange(s.lessons,LESSON_MASK))
  check(p.heroes.length===heroes&&p.heroes.every(isHeroRecord))
  const all=totals(p.heroes)
  check(p.matches===all.matches&&p.wins===all.wins&&p.xp>=all.xp)
  check(p.streak<=p.bestStreak&&p.bestStreak<=p.wins&&p.arcadeWins<=p.wins)
  check(inRange(p.matches)&&isStats(p.stats)&&isStats(d.stats))
  check(inRange(d.used,15)&&d.matches<=p.matches&&d.wins<=d.matches&&d.wins<=p.wins)
  check(d.matches-d.wins<=p.matches-p.wins&&bits(d.used)<=d.matches&&(!d.used===!d.matches))
  check(statKeys.every(k=>all.stats[k]===p.stats[k]&&inRange(p.stats[k])&&d.stats[k]<=p.stats[k]))
  let clears=0
  for(const [i,h] of p.heroes.entries()){
    if(d.used&(1<<i))check(h.matches>0)
    if(h.tower){
      const ended=bits(h.tower.cleared)
      check(ended<=h.wins&&h.tower.next.every(n=>n<=h.wins))
      clears+=ended
    }
  }
  check(clears<=p.arcadeWins)
}

// Un bit par entrée dans l'ordre des objectifs de la version 1. Les
// récompenses acquises sont vérifiées avec les règles du jeu lui-même.
function marks(goals:Goal[],claimed:string[]){
  let flags=0
  for(const [i,g] of goals.entries())if(g.claimed){
    check(g.current===g.target)
    flags|=1<<i
  }
  check(bits(flags)===claimed.length)
  return flags
}
function picked(list:Goal[],flags:number){
  check(flags<(1<<list.length))
  return list.filter((_,i)=>flags&(1<<i)).map(g=>g.id)
}
export function profileCode(s:State):string{
  verify(s)
  const p=s.profile,d=s.today,bytes:number[]=[]
  const number=(n:number)=>{
    check(inRange(n))
    while(n>=128){bytes.push(128+(n%128));n=Math.floor(n/128)}
    bytes.push(n)
  }
  const score=(n:number,w:number,stats:Stats)=>{
    number(n)
    if(!n){check(!w&&statKeys.every(k=>!stats[k]));return}
    number(w)
    check(stats.maxCombo<=stats.hits&&stats.throws<=stats.hits)
    let mask=0
    for(let i=0;i<statKeys.length;i++)if(stats[statKeys[i]])mask|=1<<i
    number(mask)
    for(const k of statKeys)if(stats[k])number(stats[k])
  }
  const name=new TextEncoder().encode(p.name)
  number(name.length);bytes.push(...name)
  number(s.lessons!)
  for(const v of [p.xp,p.coins,p.streak,p.bestStreak,p.arcadeWins])number(v)
  for(const h of p.heroes){
    // Livrée, trois autorisations et quatre notes de zéro à trois.
    number(h.skin+4*Number(h.unlocked)+8*(h.extras??0)+32*(h.seals??0))
    number(h.xp)
    score(h.matches,h.wins,h.stats)
    // Six parcours. Chaque prochain relais est un chiffre en base trois.
    const t=h.tower
    number(t?t.cleared+64*t.next.reduceRight((n,k)=>n*3+k,0):0)
  }
  number(dayIndex(d.day))
  number(d.used)
  score(d.matches,d.wins,d.stats)
  number(marks(achievements(p,s.claimed),s.claimed))
  number(marks(dailyGoals(d),d.claimed))
  check(bytes.length<=MAX_BYTES)
  const payload=base64(String.fromCharCode(...bytes))
  return prefix+hash(payload)+'.'+payload
}
export function readProfile(input:string):State{
  check(typeof input==='string'&&input.length<=INPUT_LIMIT,'Le code est trop long.')
  const code=input.replace(/\s/g,'')
  check(code,'Colle d’abord un code de profil.')
  if(/^FS\d+\./.test(code))check(code.startsWith(prefix),'Cette version de code nécessite une autre édition du jeu.')
  const match=/^FS1\.([0-9A-Z]{7})\.([0-9A-Za-z_-]{1,854})$/.exec(code)
  check(match,'Format incorrect. Copie tout le code, à partir de FS1.')
  const [,stamp,body]=match
  check(hash(body)===stamp,'Code incomplet ou modifié. Copie-le à nouveau.')
  check(body.length%4!==1)
  const data=atob(body.replaceAll('-','+').replaceAll('_','/'))
  check(data.length<=MAX_BYTES)
  let pos=0
  const read=(max=MAX_VALUE)=>{
    let n=0,unit=1
    for(let i=0;i<7;i++,unit*=128){
      check(pos<data.length)
      const part=data.charCodeAt(pos++)
      n+=(part&127)*unit
      if(part<128){check(n<=max&&(!i||part!==0));return n}
    }
    throw new Error(bad)
  }
  const score=()=>{
    const matches=read(),wins=matches?read(matches):0
    const mask=matches?read((1<<statKeys.length)-1):0
    const stats=emptyStats()
    for(let i=0;i<statKeys.length;i++)if(mask&(1<<i))stats[statKeys[i]]=read()
    return {matches,wins,stats}
  }
  const len=read(56)
  check(pos+len<=data.length)
  let name:string
  try{
    name=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Uint8Array.from(data.slice(pos,pos+len),ch=>ch.charCodeAt(0)))
  }catch{throw new Error(bad)}
  pos+=len
  const lessons=read(LESSON_MASK),xp=read(),coins=read(),streak=read(),bestStreak=read(),arcadeWins=read()
  const list:Hero[]=[]
  for(let i=0;i<heroes;i++){
    const style=read(8191),extras=style>>3&3,seals=style>>5
    const h:Hero={skin:(style&3) as Skin,unlocked:!!(style&4),xp:read(),...score()}
    if(extras)h.extras=extras
    if(seals)h.seals=seals
    const run=read(64*729-1)
    if(run)h.tower={cleared:run&63,next:Array.from({length:6},(_,k)=>Math.floor(run/(64*3**k))%3)}
    list.push(h)
  }
  const p={...totals(list),name,xp,coins,streak,bestStreak,arcadeWins,heroes:list,history:[],replays:[]}
  const day=new Date(read(2932896)*86400000).toISOString().slice(0,10)
  const d={day,used:read(15),...score(),claimed:[] as string[]}
  const claimed=picked(achievements(p,[]),read())
  d.claimed=picked(dailyGoals(d),read())
  const state={revision:0,profile:p,today:d,claimed,lessons}
  // Contrôle des bornes croisées et de l'encodage canonique, y compris
  // les bits inutilisés de Base64 et les compteurs facultatifs nuls.
  check(pos===data.length&&profileCode(state)===code)
  return state
}
