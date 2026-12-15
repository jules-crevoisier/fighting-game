import type {Combat,CombatEvent,FighterState,Input,Phase,Projectile,Side,Stats} from './combat'
import type {Skin} from './dyes'
import {trapped} from './defense'

export type LanSkin=Skin
export interface LanPlayer { id:number; skin:LanSkin }
export interface LanMatch { p1:LanPlayer; p2:LanPlayer; stage:number }
export type LanStatus='idle'|'connecting'|'waiting'|'ready'|'playing'|'result'|'closed'|'error'
export type LanReason='left'|'hidden'|'offline'|'expired'|'missing'|'full'|'busy'|'invalid'|'slow'|'incompatible'
// Le protocole 3 transmet les nouvelles ressources. Les dix commandes
// restent communes aux trois générations et aux films locaux.
export const LAN_VERSION=3
export const LAN_LEGACY_VERSION=1
export const LAN_PATH='/duel'
export function guestSkin(host:LanPlayer,guest:LanPlayer):LanSkin{
  return host.id===guest.id&&host.skin===guest.skin?([1,0,3,2] as const)[guest.skin]:guest.skin
}
const keys=['left','right','up','down','light','heavy','skill','guard','dash','super'] as const
export const INPUT_LIMIT=1<<keys.length
/** Seuls les dix états de boutons traversent le réseau depuis un joueur. */
export function encodeInput(input:Input){
  let bits=0
  for(let i=0;i<keys.length;i++) if(input[keys[i]]) bits|=1<<i
  return bits
}
export function decodeInput(bits:number):Input{
  const input:Input={}
  for(let i=0;i<keys.length;i++) if(bits&(1<<i)) input[keys[i]]=true
  return input
}

export type ClientPacket=
  | {t:'host';v:number;id:number;skin:LanSkin;stage:number}
  | {t:'join';v:number;id:number;skin:LanSkin;code:string}
  | {t:'ready';value:boolean}
  | {t:'loaded';game:number}
  | {t:'input';game:number;bits:number}
  | {t:'ping';v:number}
  | {t:'leave';reason:'left'|'hidden'}

export type ServerPacket=
  | {t:'room';code:string;side:Side;ready:[boolean,boolean];match:LanMatch|null}
  | {t:'start';game:number;match:LanMatch}
  | {t:'bye'|'error';reason:LanReason}
  | {t:'pong';v:number}
  | LanFrame

// Les champs envoyés sont publics et ordonnés. Aucun tampon d'entrées, état de
// l'IA ou détail interne du moteur n'est rendu accessible à l'adversaire.
const fighterKeys=[
  'id','x','y','vx','vy','facing','hp','maxHp','meter','guard','skillCooldown','skillMax',
  'combo','comboDamage','comboTimer','action','age','duration','onGround','armored',
  'burst','airSteps','variant'
] as const satisfies readonly (keyof FighterState)[]
const statsKeys=[
  'hits','damage','maxCombo','blocks','parries','supers','throws','specials','dashes'
] as const satisfies readonly (keyof Stats)[]
type PoseData=FighterState[keyof FighterState][]
type ShotData=[number,Side,number,number,number,number,number,boolean]
export interface LanFrame {
  t:'f'
  game:number
  f:[number,Phase,number,number,-1|Side,number,number,boolean,number,number]
  a:[PoseData,PoseData]
  s:[number[],number[]]
  p:ShotData[]
  e:CombatEvent[]
}
const classic=fighterKeys.slice(0,20)
export function packFrame(c:Combat,game:number,events:CombatEvent[]):LanFrame{
  const columns=c.current?fighterKeys:classic
  const [a,b]=c.fighters,[s1,s2]=c.stats
  return {
    t:'f', game,
    f:[c.frame,c.phase,c.phaseFrame,c.round,c.winner,c.time,c.freeze,c.overtime,c.wins[0],c.wins[1]],
    a:[columns.map(k=>a[k]),columns.map(k=>b[k])],
    s:[statsKeys.map(k=>s1[k]),statsKeys.map(k=>s2[k])],
    p:c.projectiles.map(p=>[p.id,p.owner,p.x,p.y,p.vx,p.vy,p.radius,p.super]),
    e:events
  }
}

/** Réhydrate l'instance de lecture. Les références du HUD restent valides. */
export function readFrame(c:Combat,data:LanFrame){
  if(data.f[0]<=c.frame) return false
  const columns=data.a[0].length===20?classic:fighterKeys
  if(data.a.some(row=>row.length!==columns.length)||data.s.some(row=>row.length!==statsKeys.length)) throw Error('Version')
  ;[c.frame,c.phase,c.phaseFrame,c.round,c.winner,c.time,c.freeze,c.overtime,c.wins[0],c.wins[1]]=data.f
  for(const i of [0,1] as const){
    const fighter=c.fighters[i],stats=c.stats[i]
    if(columns===classic){fighter.burst=0;fighter.airSteps=0;fighter.variant='ground'}
    for(let n=0;n<columns.length;n++)Reflect.set(fighter,columns[n],data.a[i][n])
    // Déduit le verrou de l'événement déjà transmis. Le format réseau ne
    // dépend pas d'un état supplémentaire pour un raccourci de l'interface.
    if(!trapped(fighter))fighter.escapeLocked=false
    else for(const e of data.e)if(e.player!==i&&(e.type==='hit'||e.type==='block')){
      fighter.escapeLocked=e.action==='super'||e.action==='throw'||
        e.action==='skill'&&e.variant==='low'&&Number(data.a[e.player][0])===3
    }
    for(let n=0;n<statsKeys.length;n++) stats[statsKeys[n]]=data.s[i][n]
  }
  c.projectiles.length=0
  for(const [id,owner,x,y,vx,vy,radius,ultimate] of data.p){
    c.projectiles.push({id,owner,x,y,vx,vy,radius,super:ultimate} satisfies Projectile)
  }
  return true
}
