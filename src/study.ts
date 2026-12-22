import {type Action, Combat, HZ} from './combat'
import {move} from './combat-moves'
import {cast} from './data'
import {display} from './pose'
import {entrance,motion} from './motions'
import {Performer} from './performer'
import {wear} from './lookbook'
import {preferences as pref} from './preferences'

export type Cue=Action|'pattern'|'display'|'entrance'|'portrait'
type Shot={cue:Cue,label:string,count:number,flight:boolean,hits:number[]}
export function rehearsals(id:number):Shot[]{
  const d=cast[id]
  const set:Shot[]=[]
  function clip(cue:Cue,label:string,time=0){
    const flight=cue==='jump'||cue==='launch'||cue==='airPunch'||cue==='airKick'
    const arc=cue==='airPunch'?9:cue==='airKick'?11:0
    const technique=cue==='pattern'||cue==='display'||cue==='entrance'||cue==='portrait'?undefined:move(id,cue)
    set.push({cue,label,flight,count:flight?(cue==='launch'?41:43):time||technique?.duration||1,
      hits:technique?.hits.map(hit=>hit.from+arc)??[]})
  }
  clip('pattern','Silhouette')
  clip('portrait','Portrait',6*HZ)
  clip('display','Présentation',6*HZ)
  clip('entrance','Salut',75)
  clip('idle','Garde libre',2*HZ)
  clip('skill',d.skill)
  clip('super',d.ult)
  clip('win','Victoire',110)
  clip('jab','Direct')
  clip('cross','Direct arrière')
  clip('hook','Crochet')
  clip('kick','Circulaire')
  clip('sweep','Balayage')
  clip('uppercut','Uppercut')
  clip('throw','Projection')
  clip('jump','Saut')
  clip('airPunch','Direct aérien')
  clip('airKick','Pied aérien')
  clip('walk','Avancée',HZ)
  clip('back','Recul',HZ)
  clip('dash','Ruée',13)
  clip('backdash','Retrait',15)
  clip('guard','Garde haute',32)
  clip('crouch','Accroupi',28)
  clip('lowGuard','Garde basse',32)
  clip('block','Blocage',13)
  clip('parry','Parade',12)
  clip('hit','Impact',19)
  clip('stun','Étourdi',39)
  clip('launch','Envol',41)
  clip('down','Chute',18)
  clip('rise','Relevé',13)
  clip('ko','K.-O.',54)
  return set
}

// Lire une image précise (dans un sens ou dans l'autre) doit donner le même
// résultat que la lecture suivie. Aucun ressort n'est intégré à cet endroit.
export class Study {
  readonly clips:Shot[]
  private readonly model
  index=0
  age=0
  playing=false
  speed=.5
  cycle=true
  constructor(readonly id:number){
    this.clips=rehearsals(id)
    this.model=new Combat({p1:id,p2:(id+1)%4,mode:'training',intro:false}).fighters[0]
  }
  get take(){return this.clips[this.index]}
  get frame(){return Math.min(this.take.count-1,Math.floor(this.age))}
  get static(){return this.index===0}
  select(n:number){
    this.index=(n+this.clips.length)%this.clips.length
    this.age=0;this.playing=!this.static
  }
  seek(n:number){
    this.playing=false
    this.age=Math.max(0,Math.min(this.take.count-1,n))
  }
  advance(dt:number){
    if(!this.playing)return
    this.age+=dt*HZ*this.speed
    if(this.age>=this.take.count+(this.index>3?HZ*.178:0)){
      if(this.cycle)this.age=0
      else this.seek(this.take.count-1)
    }
  }
  pose(hero:Performer){
    const {cue,flight,count}=this.take
    const age=this.frame,t=age/HZ
    hero.root.position.y=0
    hero.root.scale.x=1
    if(cue==='pattern'){
      hero.pattern()
    }else if(cue==='portrait')wear(hero,t,.39)
    else if(cue==='display'){
      hero.pose(display(t,this.id),t)
      hero.express(t,pref.reduced)
    }else if(cue==='entrance'){
      hero.duelPose(entrance(this.id,age,1,t),t,0,hero.lead)
      hero.express(t,pref.reduced,undefined,'intro',age,1)
    }else{
      const f=this.model
      f.action=cue;f.age=age;f.duration=count
      f.vx=f.vy=f.y=0;f.onGround=true
      if(flight){
        const n=age+1,impulse=cue==='launch'?8.6:9.12
        f.vy=impulse-n*(24.9/HZ)
        f.y=Math.max(0,(n*impulse-.5*n*(n+1)*24.9/HZ)/HZ)
        f.onGround=f.y===0
        hero.root.position.y=f.y
        if(cue!=='launch'){
          const technique=move(this.id,cue),start=cue==='airPunch'?9:11
          f.duration=technique?.duration??0
          if(age>=start&&age<start+f.duration)f.age-=start
          else f.action=f.vy>0?'jump':'fall'
        }
      }
      hero.duelPose(motion(f,t),t,0,hero.lead)
      hero.express(t,pref.reduced,f)
    }
    if(hero.peint){
      const f=this.model
      if(cue==='pattern'||cue==='display'||cue==='portrait'||cue==='entrance'){
        f.action=cue==='entrance'?'win':'idle';f.age=age;f.duration=0
      }
      hero.jouer(f,t)
      // Les gestes sont écrits de profil, tournés vers l'adversaire.
      hero.root.scale.x=hero.lead
    }
  }
}
