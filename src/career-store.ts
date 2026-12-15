import {cast} from './data'
import {lessons as basics} from './lessons'
import {isSkin,owns,type Skin} from './dyes'
import type {Stats} from './combat'
import {checksum,emptyStats,isInt,isMatch,isObject,isReplay,isStats,type Match,type Replay} from './career-replay'

const KEY='fangshift.career', BACKUP=KEY+'.backup', TAPES=KEY+'.replays'
const VERSION=1
export const HISTORY_LIMIT=24, REPLAY_LIMIT=3
export const LESSON_MASK=(1<<basics.length)-1
export type ReplaceResult='saved'|'quota'|'conflict'|'storage'|'future'|'same'
export type CareerStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'>
interface Totals {
  matches:number
  wins:number
  stats:Stats
}
export interface Hero extends Totals {
  xp:number
  skin:Skin
  unlocked:boolean
  extras?:number
  seals?:number
  tower?:{cleared:number,next:number[]}
}
export interface Profile extends Totals {
  name:string
  xp:number
  coins:number
  streak:number
  bestStreak:number
  arcadeWins:number
  heroes:Hero[]
  history:Match[]
  replays:Replay[]
}
export interface DailyState extends Totals {
  day:string
  claimed:string[]
  used:number
}
export interface State {
  revision:number
  profile:Profile
  today:DailyState
  claimed:string[]
  lessons?:number
  pendingLessons?:number
  rescue?:string
}
export function localDay(now:number) {
  const d=new Date(now)
  const pad=(v:number)=>String(v).padStart(2,'0')
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
}
export function freshDay(day:string):DailyState {
  return {day,claimed:[],matches:0,wins:0,used:0,stats:emptyStats()}
}
function blank(now:number):State {
  const heroes=cast.map<Hero>(()=>({matches:0,wins:0,xp:0,unlocked:false,skin:0,stats:emptyStats()}))
  return {
    revision:0,today:freshDay(localDay(now)),claimed:[],
    profile:{name:'RÔDEUR',xp:0,coins:250,matches:0,wins:0,streak:0,bestStreak:0,arcadeWins:0,
      heroes,stats:emptyStats(),history:[],replays:[]}
  }
}
export function cleanName(name:unknown) {
  if(typeof name!=='string')return ''
  const formatted=name.normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleUpperCase('fr-FR')
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._·-]{0,13}$/u.test(formatted)?formatted:''
}
function totals(v:Record<string,unknown>) {
  return isInt(v.matches)&&isInt(v.wins)&&v.wins<=v.matches&&isStats(v.stats)
}
export function isHeroRecord(v:unknown):v is Hero {
  if(!isObject(v)||!totals(v)||!isInt(v.xp)||!isSkin(v.skin)||typeof v.unlocked!=='boolean')return false
  if(v.seals!==undefined&&(!isInt(v.seals)||v.seals>255))return false
  if(v.extras!==undefined&&(!isInt(v.extras)||v.extras>3))return false
  if(v.tower!==undefined){
    const t=v.tower
    if(!isObject(t)||!isInt(t.cleared)||t.cleared>63||!Array.isArray(t.next)||
      t.next.length!==6||!t.next.every(n=>isInt(n)&&n<=2))return false
  }
  return owns({unlocked:v.unlocked,extras:v.extras},v.skin)
}
function ids(v:unknown) {
  return Array.isArray(v)&&v.length<=128&&v.every(id=>typeof id==='string'&&/^[a-z0-9-]{1,64}$/.test(id))
}
function valid(v:unknown):v is State {
  if(!isObject(v)||!isInt(v.revision)||!ids(v.claimed))return false
  for(const field of [v.lessons,v.pendingLessons])if(field!==undefined&&(!isInt(field)||field>LESSON_MASK))return false
  const p=v.profile,d=v.today
  if(!isObject(d)||!totals(d)||typeof d.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.day)||!ids(d.claimed)||!isInt(d.used))return false
  if(!isObject(p)||!totals(p)||!p.name||cleanName(p.name)!==p.name)return false
  if(![p.xp,p.coins,p.streak,p.bestStreak,p.arcadeWins].every(isInt))return false
  if(!Array.isArray(p.heroes)||p.heroes.length!==cast.length||!p.heroes.every(isHeroRecord))return false
  return Array.isArray(p.history)&&p.history.length<=HISTORY_LIMIT&&p.history.every(isMatch)
}
function parse(text:string|null):unknown {
  if(!text)return null
  try {return JSON.parse(text)} catch {return null}
}
function open(box:unknown):State|null {
  if(!isObject(box)||box.version!==VERSION||typeof box.data!=='string'||checksum(box.data)!==box.checksum)return null
  const data=parse(box.data)
  if(!valid(data))return null
  if(typeof data.rescue!=='string'||data.rescue.length>1024)delete data.rescue
  data.profile.replays=[]
  return data
}
function encode(s:State,history:number) {
  // Le journal volumineux des commandes ne doit jamais bloquer les achats,
  // les succès ou la progression. Il est enregistré à part.
  const data=JSON.stringify({...s,profile:{...s.profile,replays:undefined,history:s.profile.history.slice(0,history)}})
  return JSON.stringify({version:VERSION,checksum:checksum(data),data})
}
function browserStore(){
  try {return globalThis.localStorage??null} catch {return null}
}

export class Store {
  state:State
  saved:boolean
  limited=false
  private storage:CareerStorage|null
  private known:string|null=null
  private locked=false
  private unreadable=false
  private dirty=false
  private quota=false
  private deferred=false
  constructor(storage:CareerStorage|null|undefined,now:number) {
    this.storage=storage===undefined?browserStore():storage
    this.saved=!!this.storage
    this.state=blank(now)
    this.refresh(true)
    this.migrateLessons()
  }
  // L'ancienne clé des réglages reste intacte. Si les lectures sont
  // bloquées, conserver les nouveaux exercices jusqu'à pouvoir les réunir.
  private migrateLessons(){
    if(this.state.lessons!==undefined)return
    try{
      const old=parse(this.storage?.getItem('fangshift.options.1')??null)
      const bits=isObject(old)&&isInt(old.lessons)?old.lessons&LESSON_MASK:0
      this.state.lessons=bits|(this.state.pendingLessons??0)
      delete this.state.pendingLessons
    }catch{ /* Une erreur de lecture ne vaut pas zéro exercice réussi. */ }
  }
  get lessons(){this.migrateLessons();return this.state.lessons??this.state.pendingLessons??0}
  transferable(){
    if(this.locked)throw new Error('Ce profil provient d’une version plus récente du jeu.')
    if(this.unreadable&&this.known===null)throw new Error('Lecture impossible. Vérifie le stockage local avant de réessayer.')
    this.migrateLessons()
    if(this.state.lessons===undefined)throw new Error('Lecture des anciennes leçons impossible. Vérifie le stockage local et réessaie.')
    return this.state
  }
  learn(index:number){
    if(!isInt(index)||index>=basics.length||this.lessons&(1<<index))return false
    if(this.state.lessons===undefined)this.state.pendingLessons=(this.state.pendingLessons??0)|(1<<index)
    else this.state.lessons|=1<<index
    this.save()
    return true
  }
  private read(key:string) {
    try{return this.storage?.getItem(key)??null}catch{this.saved=false;return null}
  }
  private write(key:string,value:string) {
    if(!this.storage||this.locked)return false
    this.quota=false
    try {this.storage.setItem(key,value);return true}catch(e){
      // Une interdiction momentanée d'écriture ne doit pas faire supprimer
      // les dernières données valides comme le ferait un vrai manque de place.
      this.quota=isObject(e)&&/quota/i.test(String(e.name)+' '+String(e.message))
      return false
    }
  }
  private remove(key:string) {
    try{this.storage?.removeItem(key)}catch{ /* Une écriture reste possible même si la suppression est refusée. */ }
  }
  refresh(initial=false) {
    if(!this.storage||this.locked||this.dirty)return
    // Une lecture interdite ne justifie jamais de remplacer le profil
    // par le miroir, qui peut avoir une révision de retard.
    let raw:string|null
    try{raw=this.storage.getItem(KEY);this.unreadable=false}
    catch{this.unreadable=true;this.saved=false;return}
    if(!initial&&raw===this.known)return
    this.known=raw
    const box=parse(raw)
    if(isObject(box)&&isInt(box.version)&&box.version>VERSION){
      // Une ancienne installation ne doit pas écraser une sauvegarde plus récente.
      this.locked=true
      this.saved=false
      return
    }
    const a=open(box),b=open(parse(this.read(BACKUP)))
    const next=a&&(!b||a.revision>=b.revision)?a:b
    if(!next){
      if(raw)this.saved=false
      return
    }
    if(!initial&&next.revision<this.state.revision)return
    const replays=parse(this.read(TAPES))
    if(Array.isArray(replays))next.profile.replays=replays.slice(0,REPLAY_LIMIT).filter(isReplay)
    this.state=next
    this.migrateLessons()
    this.deferred=false
    if(next!==a) {
      const restored=encode(next,HISTORY_LIMIT)
      if(this.write(KEY,restored))this.known=restored
    }
    this.saved=true
  }
  save(replaysChanged=false) {
    this.migrateLessons()
    this.state.revision++
    this.deferred ||= replaysChanged
    if(!this.storage||this.locked||this.unreadable){this.saved=false;return}
    const {profile}=this.state
    let history=profile.history.length,summary=encode(this.state,history)
    let ok=this.write(KEY,summary)
    if(!ok&&this.quota){
      // Une version valide de la fiche reste toujours en place pendant la
      // récupération d'espace. Aucune autre clé de l'application n'est touchée.
      if(open(parse(this.known)))this.remove(BACKUP)
      ok=this.write(KEY,summary)
      if(!ok&&this.quota&&this.read(TAPES)){
        this.remove(TAPES)
        this.deferred=true
        ok=this.write(KEY,summary)
      }
      while(!ok&&this.quota&&history>0){
        history=Math.floor(history/2)
        summary=encode(this.state,history)
        ok=this.write(KEY,summary)
      }
    }
    this.saved=ok
    this.dirty=!ok
    if(!ok)return
    this.known=summary
    this.limited=history<profile.history.length
    if(this.deferred) {
      let tapeOK=this.write(TAPES,JSON.stringify(profile.replays))
      if(!tapeOK&&this.quota){
        this.remove(BACKUP)
        tapeOK=this.write(TAPES,JSON.stringify(profile.replays))
        if(!tapeOK&&this.quota){
          // Préserver autant de films récents complets que possible, même si
          // la dernière rencontre est exceptionnellement longue.
          const films=profile.replays
          for(let n=films.length-1;n>0&&this.quota;n--){
            for(let i=0;i+n<=films.length&&this.quota;i++){
              this.write(TAPES,JSON.stringify(films.slice(i,i+n)))
            }
          }
        }
      }
      this.deferred=!tapeOK
      this.limited ||= this.deferred
    }
    this.write(BACKUP,summary)
  }
  /** L'import écrit fiche ET recours dans la même valeur atomique.
   * Il ne passe jamais par la réduction du journal en cas de quota. */
  replace(next:State,rescue:string):ReplaceResult{
    if(this.locked)return 'future'
    if(!this.storage||this.unreadable||this.state.lessons===undefined)return 'storage'
    if(!isInt(this.state.revision+1))return 'conflict'
    const {history,replays}=this.state.profile
    const state:State={...next,profile:{...next.profile,history,replays},revision:this.state.revision+1,rescue}
    const raw=encode(state,HISTORY_LIMIT)
    if(!open(parse(raw)))return 'storage'
    try{
      if(this.storage.getItem(KEY)!==this.known)return 'conflict'
      const mirror=parse(this.storage.getItem(BACKUP))
      if(isObject(mirror)&&isInt(mirror.version)&&mirror.version>VERSION)return 'future'
      if((open(mirror)?.revision??0)>this.state.revision)return 'conflict'
    }catch{return 'storage'}
    if(!this.write(KEY,raw))return this.quota?'quota':'storage'
    try{
      const result=this.storage.getItem(KEY)
      if(result!==raw){
        if(result!==this.known&&!open(parse(result))&&this.known!==null)this.write(KEY,this.known)
        return 'conflict'
      }
    }catch{
      // Une écriture locale est atomique. Si la relecture est bloquée,
      // tenter de rétablir les octets d'origine, sans toucher au miroir.
      if(this.known!==null)this.write(KEY,this.known)
      else this.remove(KEY)
      return 'storage'
    }
    this.state=state
    this.known=raw
    this.dirty=false
    this.saved=true
    this.limited=this.deferred
    this.write(BACKUP,raw)
    return 'saved'
  }
}
