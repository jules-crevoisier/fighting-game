import * as T from 'three'
import type {Combat,CombatEvent} from './combat'

type Prepare=(cue:Relay)=>()=>void
export function rise(x:number){
  const u=Math.min(1,Math.max(0,x))
  return u*u*(3-2*u)
}

/** Initialisation uniquement à l'entrée dans un chapitre de la Tour.
 * Les petits ensembles de lampes utilisent le même repère que le lieu.
 * Aucune passe supplémentaire pendant le duel. */
export class Relay {
  private prepare:Prepare[]=[]
  private parts:(()=>void)[]=[]
  private armed=false
  private opening=false
  private epilogue=false
  private start=0
  private round=0
  get onset(){return this.start}
  color='#ffffff'
  light='#ffffff'
  active=false
  age=0
  level=0
  at(setup:Prepare){
    this.prepare.push(setup)
  }
  arm(color:string,immediate=false){
    if(this.armed)return
    this.armed=true
    this.color=color
    this.light='#'+new T.Color(color).lerp(new T.Color(0xffffff),.48).getHexString()
    this.epilogue=this.opening=immediate
    for(const setup of this.prepare)this.parts.push(setup(this))
    this.prepare.length=0
  }
  /** Rembobiner le relais sans redéployer ses ensembles de géométries.
   * Les lampes de la Tour restent armées pendant les manches suivantes. */
  rewind(t:number,round:number){
    if(!this.armed)return
    const active=this.active
    this.opening=false
    this.active=this.epilogue||active&&this.start>0&&this.round===round&&t>=this.start
    if(this.epilogue)this.start=0
    if(!this.active){
      this.age=this.level=this.round=this.start=0
      if(active)for(const fn of this.parts)fn()
    }
  }
  event(e:CombatEvent,c:Combat){
    if(!this.armed||this.active||e.type!=='ko'||c.winner!==0||c.wins[0]<c.target)return false
    this.round=c.round
    this.opening=true
    return true
  }
  advance(t:number,reduced:boolean){
    if(this.opening){
      this.opening=false
      this.active=true
      this.start=t
    }
    if(!this.active)return
    this.age=reduced?1.57:Math.max(0,t-this.start)+(this.epilogue?.71:0)
    this.level=rise((this.age-.127)/.627)
  }
  draw(){
    if(this.active)for(const fn of this.parts)fn()
  }
  clear(){
    this.prepare.length=this.parts.length=0
  }
}
