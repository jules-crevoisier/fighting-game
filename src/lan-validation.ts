import {cast,stages} from './data'
import {isSkin} from './dyes'
import {LIMIT,ROUND_SECONDS,type Action,type CombatEvent,type Phase} from './combat'
import {
  LAN_LEGACY_VERSION,INPUT_LIMIT,type ClientPacket,type ServerPacket,
  type LanMatch,type LanPlayer,type LanReason
} from './lan-types'

// Les paquets proviennent de JSON.parse. Avant d'atteindre l'interface ou
// d'écrire dans les objets du HUD, chaque variante contrôle ses champs.
function object(v:unknown):v is Record<string,unknown>{
  return typeof v==='object'&&v!==null&&!Array.isArray(v)
}
const count=(v:object,size:number)=>Object.keys(v).length===size
const tuple=(v:unknown,n:number):v is unknown[]=>Array.isArray(v)&&v.length===n
const natural=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0
const game=(v:unknown)=>natural(v)&&v>0
const side=(v:unknown)=>v===0||v===1
const bool=(v:unknown)=>typeof v==='boolean'
const between=(v:unknown,lo:number,hi:number)=>typeof v==='number'&&v>=lo&&v<=hi
const code=(v:unknown)=>typeof v==='string'&&/^\d{4}$/.test(v)
const arena=(v:unknown)=>natural(v)&&v<stages.length
const hero=(v:unknown):v is number=>natural(v)&&v<cast.length

export function clientPacket(v:unknown):v is ClientPacket{
  if(!object(v))return false
  switch(v.t){
    case 'host':case 'join':
      return count(v,5)&&natural(v.v)&&hero(v.id)&&isSkin(v.skin)
        &&(v.v!==LAN_LEGACY_VERSION||v.skin<2)
        &&(v.t==='host'?arena(v.stage):code(v.code))
    case 'ready':return count(v,2)&&bool(v.value)
    case 'loaded':return count(v,2)&&game(v.game)
    case 'input':return count(v,3)&&game(v.game)&&natural(v.bits)&&v.bits<INPUT_LIMIT
    case 'ping':return count(v,2)&&natural(v.v)
    case 'leave':return count(v,2)&&(v.reason==='left'||v.reason==='hidden')
    default:return false
  }
}

function player(v:unknown):v is LanPlayer{
  return object(v)&&count(v,2)&&hero(v.id)&&isSkin(v.skin)
}
function match(v:unknown):v is LanMatch{
  return object(v)&&count(v,3)&&arena(v.stage)&&player(v.p1)&&player(v.p2)
    &&(v.p1.id!==v.p2.id||v.p1.skin!==v.p2.skin)
}

// Les dictionnaires exhaustifs obligent à déclarer tout nouveau geste
// réseau en même temps que son ajout au moteur.
const actions:Record<Action,1>={
  idle:1,walk:1,back:1,crouch:1,jump:1,fall:1,dash:1,backdash:1,guard:1,lowGuard:1,
  block:1,parry:1,hit:1,launch:1,down:1,rise:1,stun:1,ko:1,win:1,jab:1,cross:1,hook:1,
  kick:1,sweep:1,uppercut:1,airPunch:1,airKick:1,throw:1,skill:1,super:1
}
const phases:Record<Phase,1>={intro:1,fight:1,ko:1,end:1}
const events:Record<CombatEvent['type'],1>={
  round:1,fight:1,swing:1,dash:1,jump:1,land:1,projectile:1,hit:1,block:1,parry:1,break:1,super:1,ko:1,end:1
}
const reasons:Record<LanReason,1>={
  left:1,hidden:1,offline:1,expired:1,missing:1,full:1,busy:1,invalid:1,slow:1,incompatible:1
}
const member=(v:unknown,list:object)=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(list,v)

function fighter(row:unknown){
  if(!tuple(row,20)&&!tuple(row,23))return false
  if(row.length===23&&(!(row[20]===100||row[20]===0)||!natural(row[21])||row[21]>2||!['ground','air','low'].includes(String(row[22]))||typeof row[22]!=='string'))return false
  const [id,x,y,vx,vy,facing,hp,maxHp,meter,guard,cooldown,full,combo,damage,timer,action,age,duration,onGround,armored]=row
  // La séparation des deux corps au mur peut ajouter une erreur d'arrondi.
  return hero(id)&&between(x,-LIMIT-1e-6,LIMIT+1e-6)&&between(y,0,16)&&between(vx,-60,60)&&between(vy,-60,60)
    &&(facing===-1||facing===1)&&natural(maxHp)&&maxHp>0&&natural(hp)&&hp<=maxHp
    &&between(meter,0,100)&&between(guard,0,100)&&natural(full)&&natural(cooldown)&&cooldown<=full
    &&natural(combo)&&natural(damage)&&natural(timer)&&member(action,actions)&&natural(age)&&natural(duration)
    &&bool(onGround)&&bool(armored)
}
function projectile(row:unknown){
  if(!tuple(row,8))return false
  const [id,owner,x,y,vx,vy,radius,ultimate]=row
  return natural(id)&&side(owner)&&between(x,-16,16)&&between(y,-16,16)&&between(vx,-60,60)
    &&between(vy,-60,60)&&between(radius,0,16)&&bool(ultimate)
}
const flags=['punish','air','cancel','escape','burst']
function event(v:unknown){
  if(!object(v))return false
  let size=8
  for(const name of flags)if(name in v){
    if(!bool(v[name]))return false
    size++
  }
  if('variant' in v){
    if(v.variant!=='ground'&&v.variant!=='air'&&v.variant!=='low')return false
    size++
  }
  return count(v,size)&&member(v.type,events)&&side(v.player)&&member(v.action,actions)
    &&between(v.x,-16,16)&&between(v.y,-16,16)&&natural(v.damage)&&natural(v.combo)&&bool(v.counter)
}
function state(v:unknown){
  if(!tuple(v,10))return false
  const [frame,phase,age,round,winner,time,freeze,overtime,a,b]=v
  return natural(frame)&&member(phase,phases)&&natural(age)&&natural(round)&&round>0
    &&(winner===-1||side(winner))&&natural(time)&&time<=ROUND_SECONDS&&natural(freeze)&&bool(overtime)
    &&natural(a)&&natural(b)
}
export function serverPacket(v:unknown):v is ServerPacket{
  if(!object(v))return false
  switch(v.t){
    case 'room':
      return count(v,5)&&code(v.code)&&side(v.side)&&tuple(v.ready,2)&&v.ready.every(bool)
        &&(v.match===null?v.side===0&&!v.ready[1]:match(v.match))
    case 'start':return count(v,3)&&game(v.game)&&match(v.match)
    case 'pong':return count(v,2)&&natural(v.v)
    case 'error':case 'bye':return count(v,2)&&member(v.reason,reasons)
    case 'f':
      return count(v,7)&&game(v.game)&&state(v.f)&&tuple(v.a,2)&&v.a.every(fighter)&&Array.isArray(v.a[0])&&Array.isArray(v.a[1])&&v.a[0].length===v.a[1].length
        &&tuple(v.s,2)&&v.s.every(row=>tuple(row,9)&&row.every(natural))
        &&Array.isArray(v.p)&&v.p.every(projectile)&&Array.isArray(v.e)&&v.e.every(event)
    default:return false
  }
}
