import {cast,stages} from './data'
import {isSkin} from './dyes'
import type {Combat,CombatOptions,Input,Side,Stats} from './combat'
import {CURRENT_RULES} from './combat-types'
import {decodeInput,encodeInput} from './lan-types'

export type CareerMode='arcade'|'duel'|'local'|'lan'
export interface Match {
  id:string
  at:number
  mode:CareerMode
  hero:number
  opponent:number
  stage:number
  won:boolean
  /** Le score et les statistiques sont toujours du point de vue du titulaire. */
  score:[number,number]
  stats:Stats
  frames:number
}
export interface Replay extends Match {
  version:1|2
  options:CombatOptions
  skins:[number,number]
  data:string
  checksum:string
}
export interface Reward {
  xp:number
  coins:number
  won:boolean
  levelUp:boolean
  masteryUp:boolean
}

// Incrémenter quand la résolution d'un combat ou l'ordre des entrées change.
const REPLAY_VERSION=2
export const statKeys=['hits','damage','maxCombo','blocks','parries','supers','throws','specials','dashes'] as const
export const isObject=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
export const isInt=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0
export const isHero=(id:unknown):id is number=>isInt(id)&&id<cast.length
export const isStage=(id:unknown):id is number=>isInt(id)&&id<stages.length
export const isMode=(v:unknown):v is CareerMode=>v==='duel'||v==='arcade'||v==='lan'||v==='local'
export function isStats(v:unknown):v is Stats {
  return isObject(v)&&statKeys.every(k=>isInt(v[k]))
}
export function emptyStats():Stats {
  return {hits:0,damage:0,maxCombo:0,blocks:0,parries:0,supers:0,throws:0,specials:0,dashes:0}
}
export function addStats(target:Stats,source:Stats){
  for(const key of statKeys)target[key]=key==='maxCombo'?Math.max(target[key],source[key]):target[key]+source[key]
}
export function isMatch(v:unknown):v is Match {
  if(!isObject(v)||typeof v.id!=='string'||!/^[0-9a-z-]{1,48}$/.test(v.id))return false
  if(!isInt(v.at)||!isMode(v.mode)||!isHero(v.hero)||!isHero(v.opponent)||!isStage(v.stage))return false
  const score=v.score
  return Array.isArray(score)&&score.length===2&&score.every(n=>isInt(n)&&n<=2)
    &&score[0]!==score[1]&&v.won===(score[0]>score[1])&&isStats(v.stats)&&isInt(v.frames)&&v.frames>0
}
/** Détection d'une écriture locale abîmée. Ce n'est pas une signature de sécurité. */
export function checksum(text:string) {
  let n=2166136261
  for(let i=0;i<text.length;i++)n=Math.imul(n^text.charCodeAt(i),16777619)
  return (n>>>0).toString(36)
}

// Une séquence de commandes identiques devient un couple durée/masque.
// Les entiers à longueur variable gardent deux octets pour une action simple.
function write(bytes:number[],v:number){
  while(v>=128){bytes.push(128|(v&127));v>>>=7}
  bytes.push(v)
}
function binary(bytes:number[]){
  let str=''
  for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.slice(i,i+8192))
  return btoa(str)
}
function stream(raw:string){
  let offset=0
  const read=()=>{
    for(let n=0,s=0;s<=28;s+=7){
      if(offset>=raw.length)break
      const value=raw.charCodeAt(offset++)
      n+=(value&127)*2**s
      if(value<128)return n
    }
    throw new Error('Données de replay incomplètes')
  }
  return {read,done:()=>offset===raw.length}
}
function verify(data:string,frames:number,paired:boolean) {
  if(!data.length||data.length>1_500_000||frames>0x7fffffff)return false
  try {
    const bytes=stream(atob(data))
    let count=0
    while(!bytes.done()){
      const n=bytes.read(),bits=bytes.read()
      count+=n
      if(!n||count>frames||bits>=(paired?1<<20:1<<10))return false
    }
    return count===frames
  } catch {return false}
}
function signature(v:Omit<Replay,'checksum'>) {
  return checksum(JSON.stringify([v.version,v.id,v.at,v.mode,v.hero,v.opponent,v.stage,v.won,
    v.score,v.stats,v.frames,v.options,v.skins,v.data]))
}
export function isReplay(v:unknown):v is Replay {
  if(!isObject(v)||!isMatch(v)||v.mode==='lan'||(v.version!==1&&v.version!==REPLAY_VERSION))return false
  const {options,skins,data}=v
  const paired=v.version===2||v.mode==='local'
  if(!isObject(options)||options.p1!==v.hero||options.p2!==v.opponent)return false
  if((options.mode??'cpu')!==(paired?'local':'cpu')||options.legacyAI!==undefined)return false
  if(options.rules!==undefined&&(v.version===1||options.rules!==2&&options.rules!==3&&options.rules!==4&&options.rules!==CURRENT_RULES))return false
  if(options.wins!==undefined&&options.wins!==1&&options.wins!==2)return false
  if(options.difficulty!==undefined&&(!isInt(options.difficulty)||options.difficulty>2))return false
  if(options.seed!==undefined&&!Number.isSafeInteger(options.seed))return false
  if(options.intro!==undefined&&typeof options.intro!=='boolean')return false
  if(!Array.isArray(skins)||skins.length!==2||!skins.every(isSkin))return false
  return typeof data==='string'&&v.checksum===signature(v as unknown as Replay)&&verify(data,v.frames,paired)
}

/** Les v1 et les premières v2 précèdent le correctif des séries après parade.
 * La copie préserve les options signées et permet de relire plusieurs fois le même film. */
export function playbackOptions(replay:Replay):CombatOptions {
  const options={...replay.options}
  if(replay.version===2||replay.mode==='local')options.mode='local'
  if(replay.version===1||!options.rules)options.legacyAI=true
  return options
}

/** Un appel par pas de Combat.step, indépendamment de la vitesse de lecture. */
export function playback(replay:Replay):()=>[Input,Input] {
  if(!isReplay(replay))throw new Error('Replay illisible ou incompatible')
  const packed=stream(atob(replay.data))
  let left=0,bits=0
  return ()=>{
    if(!left){
      if(packed.done())return [{},{}]
      left=packed.read()
      bits=packed.read()
    }
    left--
    return [decodeInput(bits&1023),decodeInput(bits>>>10)]
  }
}

export type Finish=(match:Omit<Match,'id'|'at'>,arcadeFinal:boolean,makeReplay?: (meta:Match)=>Replay)=>Reward

export class Recording {
  private options:CombatOptions
  private skins:[number,number]
  private bytes:number[]=[]
  private bits=0
  private run=0
  private count=0
  private result?:Reward
  constructor(
    private mode:CareerMode,
    options:CombatOptions,
    private stage:number,
    skins:readonly number[],
    private complete:Finish
  ){
    this.options={...options}
    if(options.seed!==undefined)this.options.seed=Math.trunc(options.seed)
    this.skins=[isSkin(skins[0])?skins[0]:0,isSkin(skins[1])?skins[1]:0]
  }
  private flush(){
    if(!this.run)return
    write(this.bytes,this.run)
    write(this.bytes,this.bits)
    this.run=0
  }
  /** Après chaque pas, enregistrer le masque effectivement joué par l'adversaire. */
  push(p1:Input={},p2?:Input){
    if(this.mode==='lan'||this.result||this.options.mode==='training')return
    if(this.mode!=='local'&&p2===undefined)return
    const input=encodeInput(p1)|(encodeInput(p2??{})<<10)
    if(input!==this.bits)this.flush()
    this.bits=input
    this.count++
    this.run++
  }
  finish(combat:Combat,arcadeFinal=false,side:Side=0):Reward {
    if(this.result)return this.result
    const ignored:Reward={xp:0,coins:0,won:false,levelUp:false,masteryUp:false}
    if(combat.phase!=='end'||combat.winner<0||combat.mode==='training'||this.options.mode==='training')return ignored
    if(!isStage(this.stage)||!isMode(this.mode)||combat.fighters[0].id!==this.options.p1||combat.fighters[1].id!==this.options.p2)return ignored
    if(this.mode!=='lan')side=0
    const other=1-side
    const match:Omit<Match,'id'|'at'>={
      mode:this.mode,hero:combat.fighters[side].id,opponent:combat.fighters[other].id,
      stage:this.stage,won:combat.winner===side,score:[combat.wins[side],combat.wins[other]],
      stats:{...combat.stats[side]},frames:combat.frame
    }
    // Une session interrompue, LAN ou capturée trop tard ne doit jamais
    // pousser un film tronqué à la place du troisième replay complet.
    const expected=this.mode==='local'?'local':'cpu'
    const valid=this.mode!=='lan'&&this.count===combat.frame&&combat.mode===expected&&(this.options.mode??'cpu')===expected
      &&(this.options.difficulty??1)===combat.difficulty&&(this.options.wins??2)===combat.target
    const encode=(meta:Match):Replay=>{
      this.flush()
      const options:CombatOptions={...this.options,mode:'local',rules:this.options.rules??CURRENT_RULES}
      if(options.legacyAI)delete options.rules
      delete options.legacyAI
      const record:Omit<Replay,'checksum'>={...meta,version:REPLAY_VERSION,options,skins:this.skins,data:binary(this.bytes)}
      return {...record,checksum:signature(record)}
    }
    this.result=this.complete(match,this.mode==='arcade'&&arcadeFinal,valid?encode:undefined)
    this.bytes=[]
    return this.result
  }
}
