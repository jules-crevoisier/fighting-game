import {Combat,HZ,type CombatEvent,type Input,type Side} from './combat'
import {playback,playbackOptions,type Replay} from './career-replay'
import {cast} from './data'
import {decodeInput,encodeInput} from './lan-types'

export type ReplayMark={
  type:'round'|'super'|'combo'|'ko'
  /** Pas du premier impact pour une série, du signal pour les autres repères. */
  frame:number
  /** Dernier impact de la série, sinon identique à frame. */
  end:number
  round:number
  /** Source du geste ou vainqueur de la manche. Ignoré pour round. */
  player:Side
  hits:number
  damage:number
  /** Premier super donnant effectivement lieu à un gros plan en mode normal. */
  portrait:boolean
}
export type ReplayVisit=(deck:ReplayDeck,first:boolean)=>void
type Pair=[Input,Input]
type Head={combat:Combat,events:CombatEvent[],time:number,animated:number}

const MAX_SAVES=240
const STEP=1/HZ
const POSES=48

// L'appui de départ détermine la phase des pas suivants, y compris si le
// combattant recule aussitôt. Conserver l'origine des longs déplacements,
// sans archiver des matrices ou des poses à chaque pas.
class Travel {
  private from=-1
  private x=0
  private action=''
  private wall=0
  private pace=0
  private rest=0
  private airborneWin=false
  private planted=false
  trace(h:Head,side:Side){
    const {frame,fighters,phase}=h.combat,f=fighters[side]
    const {action,x}=f
    // Footwork conserve la cheville d'appui d'une attaque partie en
    // mouvement tant que la semelle reste au sol. Un super entrecoupé
    // de gels peut alors faire durer l'appui au-delà du cache ordinaire.
    const sprint=action==='dash'||action==='backdash'
    if(action!==this.action){
      const driving=['walk','back','dash','backdash'].includes(this.action)
      this.planted=f.airSteps!==undefined&&driving&&
        ['jab','uppercut','kick','sweep','skill','super','throw'].includes(action)
    }
    if(action!=='win')this.airborneWin=false
    if(action==='win'&&!f.onGround)this.airborneWin=true
    if(action==='walk'||action==='back'){
      this.rest=0
      if(action!==this.action)this.wall=0
      else if(h.animated){
        const delta=(x-this.x)*f.facing/cast[f.id].scale
        const speed=Math.abs(delta)>.001?delta:0
        if(Math.abs(speed)>=(f.airSteps===undefined?.015:.034)||Math.abs(this.pace-speed)>.0005)this.wall=0
        else this.wall++
        this.pace=speed
      }
      // Une fois les deux pieds reposés au mur, la phase est celle de la
      // garde. Une poussée immobile de plusieurs minutes ne coûte rien.
      if(this.wall>=16)this.from=-1
      else if(this.from<0)this.from=Math.max(0,frame-20)
    }else if(this.planted||sprint&&f.airSteps!==undefined){
      this.rest=this.wall=0
      if(this.from<0)this.from=Math.max(0,frame-20)
    }else if(this.airborneWin){
      // Le gagnant attend son atterrissage pour lancer sa célébration.
      this.from=Math.max(0,frame-f.age-8)
    }else if(phase==='intro'||h.animated&&++this.rest>=16)this.from=-1
    this.x=x
    this.action=action
    return this.from<0?frame:this.from
  }
}

// Les pilotes, les temporisations, les commandes en attente et les projectiles
// vivent dans Combat. Une simple copie du HUD perdrait la prochaine décision
// de l'IA v1. Le graphe du moteur ne contient que des valeurs, des instances
// de données et des tableaux. Conserver ses prototypes et les alias entre
// les champs internes et la vue publique, sans toucher aux coups partagés.
function snapshot(source:Head,screen?:Combat):Head{
  const c=source.combat
  const refs=new Map<object,object>()
  const keep=new Map<object,object>()
  if(screen){
    // Le directeur et les jauges gardent les mêmes références après un saut.
    keep.set(c,screen)
    keep.set(c.wins,screen.wins)
    keep.set(c.projectiles,screen.projectiles)
    keep.set(c.fighters,screen.fighters)
    keep.set(c.stats,screen.stats)
    for(const i of [0,1]){
      keep.set(c.fighters[i],screen.fighters[i])
      keep.set(c.stats[i],screen.stats[i])
    }
  }
  function copy(v:unknown):unknown{
    if(v===null||typeof v!=='object')return v
    const saved=refs.get(v)
    if(saved)return saved
    const out=keep.get(v)??(Array.isArray(v)?[]:Object.create(Object.getPrototypeOf(v)))
    refs.set(v,out)
    if(Array.isArray(v))out.length=v.length
    for(const key of Object.keys(v))out[key]=copy(Reflect.get(v,key))
    return out
  }
  return copy(source) as Head
}

// L'horloge de pose a la même origine que Director.reset() et n'avance pas
// pendant le gel. Un pas de reprise de manche peut être suivi de son salut.
function advance(h:Head,inputs:Pair){
  const c=h.combat,round=c.round
  h.animated=!c.freeze||c.phase!=='fight'?STEP:0
  h.events=c.step(...inputs)
  if(c.round!==round||h.events.some(e=>e.type==='round'))h.time=0
  h.time+=h.animated
}

// Entrées identiques sur N images, une seule valeur et un seul indice.
// Le décodeur officiel vérifie la signature et limite la taille de la piste.
// Même une longue prolongation immobile ne crée pas de tableau par image.
class Commands {
  private runs:number[]=[]
  push(frame:number,[first,second]:Pair){
    const bits=encodeInput(first)|(encodeInput(second)<<10)
    if(this.runs[this.runs.length-1]!==bits)this.runs.push(frame,bits)
  }
  at(frame:number):Pair{
    let low=0,high=this.runs.length/2
    while(low+1<high){
      const mid=(low+high)>>>1
      if(this.runs[2*mid]<=frame)low=mid
      else high=mid
    }
    const bits=this.runs[2*low+1]
    return [decodeInput(bits&1023),decodeInput(bits>>>10)]
  }
}

/**
 * Le pas zéro précède les premières entrées. Le pas N correspond exactement
 * à l'état obtenu après N appels à Combat.step. Aucune avance liée à l'heure
 * réelle, aucune lecture des contrôles et aucune écriture de carrière.
 */
export class ReplayDeck {
  readonly length:number
  private readonly scan:Head
  private readonly next:()=>Pair
  private readonly stride:number
  private readonly saves:Head[]=[]
  private readonly commands=new Commands()
  private readonly list:ReplayMark[]=[]
  private readonly travel=[new Travel(),new Travel()]
  private readonly spans:{first:number,last:number,origin:number}[]=[]
  private readonly chains:(ReplayMark|undefined)[]=[]
  private chapter=1
  private portraits=0
  private cursor:Head

  constructor(replay:Replay,combat?:Combat){
    this.next=playback(replay)
    this.length=replay.frames
    this.scan={combat:new Combat(playbackOptions(replay)),time:0,animated:0,events:[]}
    this.stride=Math.max(HZ,Math.ceil(this.length/(MAX_SAVES-1)))
    this.saves.push(snapshot(this.scan))
    this.cursor=snapshot(this.scan,combat)
  }

  get combat():Combat{return this.cursor.combat}
  get frame():number{return this.combat.frame}
  get events():CombatEvent[]{return this.cursor.events}
  /** Durées en secondes. elapsed inclut les gels, time est l'horloge de pose de la manche. */
  get elapsed():number{return this.frame/HZ}
  get time():number{return this.cursor.time}
  get animated():number{return this.cursor.animated}
  /** Dernier pas déjà indexé, indépendamment de la position de lecture. */
  get prepared():number{return this.scan.combat.frame}
  get marks():readonly ReplayMark[]{return this.list}

  private index(){
    const h=this.scan,c=h.combat
    if(c.phase==='end')throw new Error('Données au-delà de la fin du replay')
    const pair=this.next()
    advance(h,pair)
    this.commands.push(c.frame,pair)
    if(c.frame%this.stride===0)this.saves.push(snapshot(h))
    const {round,frame}=c
    const origin=Math.min(this.travel[0].trace(h,0),this.travel[1].trace(h,1))
    if(frame-origin>POSES){
      const span=this.spans.at(-1)
      if(span&&span.origin===origin&&span.last===frame-1)span.last=frame
      else this.spans.push({first:frame,last:frame,origin})
    }
    for(const e of h.events){
      const {player,type}=e
      if(type==='hit'){
        if(e.combo===1){
          this.chains[player]={type:'combo',round,frame,end:frame,player,hits:1,damage:e.damage,portrait:false}
          continue
        }
        const chain=this.chains[player]
        if(!chain||chain.round!==round)continue
        chain.end=frame
        chain.damage+=e.damage
        chain.hits=e.combo
        if(e.combo===2){
          // Entre les deux premiers coups, le rival a pu lancer son super.
          let at=this.list.length
          while(at&&this.list[at-1].frame>chain.frame)at--
          this.list.splice(at,0,chain)
        }
      }else if(type==='super'||type==='ko'){
        // Comme Signature.event, ne pas consommer le premier gros plan si
        // les deux supers se croisent ou si l'action est déjà interrompue.
        const portrait=type==='super'&&!(this.portraits&(1<<player))&&c.phase==='fight'&&c.freeze>0
          &&c.fighters[player].action==='super'&&c.fighters[1-player].action!=='super'
        if(portrait)this.portraits|=1<<player
        this.list.push({type,round,frame,end:frame,player,hits:0,damage:0,portrait})
      }else if((type==='round'||type==='fight')&&round>this.chapter){
        this.chapter=round
        this.chains.length=0
        this.list.push({type:'round',round,frame,end:frame,player:0,hits:0,damage:0,portrait:false})
      }
    }
    return pair
  }

  /** Préparer une tranche à la fois, par exemple entre deux rafraîchissements.
   * Renvoie le dernier pas indexé et ne modifie jamais la vue en cours. */
  prepare(count=120):number{
    const goal=Math.min(this.length,this.prepared+Math.floor(count))
    while(this.prepared<goal)this.index()
    return this.prepared
  }

  /** Nombre de pas à rejouer avec les squelettes avant l'image demandée.
   * Les longues traversées et les célébrations aériennes ont une mémoire
   * plus longue que les raccords ordinaires. Aucun effet sur le curseur. */
  poseHistory(frame:number,visible=0):number{
    const n=Math.max(0,Math.min(this.length,Math.round(frame)||0))
    if(n>this.prepared)this.prepare(n-this.prepared)
    // Une trace de pas enregistrée avant la fin d'une traversée reste
    // attachée à la position exacte du pied. La recherche doit inclure
    // toutes les prises d'appui dont un effet peut encore être visible.
    const start=Math.max(0,n-Math.max(0,Math.floor(visible)||0))
    let low=0,high=this.spans.length
    while(low<high){
      const i=(low+high)>>>1
      if(this.spans[i].last<start)low=i+1
      else high=i
    }
    let origin=start-POSES
    for(let i=low;i<this.spans.length&&this.spans[i].first<=n;i++)
      origin=Math.min(origin,this.spans[i].origin)
    return n-origin
  }

  /** Avancer d'un pas de simulation. Une fois au bout, aucun nouvel événement. */
  step():CombatEvent[]{
    if(this.frame>=this.length)return []
    const pair=this.frame===this.prepared?this.index():this.commands.at(this.frame+1)
    advance(this.cursor,pair)
    return this.events
  }

  /** Revenir à la position demandée. La visite synchrone va de frame-history
   * à frame, bornes incluses. Elle reçoit la vue vivante, en ordre croissant,
   * sans modifier le son, les animations ni les effets à la place du rendu. */
  seek(frame:number,history=0,visit?:ReplayVisit):number{
    const target=Math.max(0,Math.min(this.length,Math.round(frame)||0))
    const start=visit?Math.max(0,target-Math.max(0,Math.floor(history)||0)):target
    if(target>this.prepared)this.prepare(target-this.prepared)
    const save=this.saves[Math.floor(start/this.stride)]
    if(this.frame>start||this.frame<save.combat.frame)this.cursor=snapshot(save,this.combat)
    while(this.frame<start)this.step()
    visit?.(this,true)
    while(this.frame<target){
      this.step()
      visit?.(this,false)
    }
    return this.frame
  }
}
