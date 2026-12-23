import * as T from 'three'
import {Batch, Shine, type Update} from './stage-kit'
import {deck} from './stage-deck'
import {plinth} from './stage-plinth'
import {sky} from './stage-sky'
import {viaduct} from './stage-viaduc'
import {temple} from './stage-temple'
import {dock} from './stage-quai'
import {mast} from './stage-mast'
import {cale} from './stage-cale'
import {phare} from './stage-phare'
import {criee} from './stage-criee'
import {bal} from './stage-bal'
import {sideSets} from './stage-sides'
import {atmosphere} from './stage-air'
import {Impulse,lightSides,reflections} from './stage-light'
import type {Combat,CombatEvent} from './combat'
import type {Performer} from './performer'
import {preferences} from './preferences'

export class Stage {
  private root=new T.Group()
  private updates:Update[]=[]
  private reflect?:Update
  private apron?:(camera:T.PerspectiveCamera)=>void
  private frozen=false
  private motion=new Impulse()
  private elapsed=0
  constructor(scene:T.Scene,private readonly index:number){
    const root=this.root,g=new Batch(),shine=new Shine(),updates=this.updates
    root.name='Arène '+index
    root.userData.surface=index
    scene.add(root)
    const port=[cale,phare,criee,bal][index]
    if(port){port({root,updates,motion:this.motion});return}
    const density=preferences.quality===0?.625:1
    sky(root,index,density)
    deck(root,index,density)
    const b={root,g,shine,updates,motion:this.motion}
    if(index===3)mast(b)
    else {
      ;[viaduct,temple,dock][index](b)
      sideSets(b,index)
      atmosphere(b,index)
    }
    const trim=plinth(g,index)
    const structure=g.build(root,'Architecture')
    this.apron=camera=>trim(structure.geometry,camera)
    if(shine.idx.length){
      const halos=shine.bake(root)
      updates.push(()=>{halos.material.opacity=.93+.32*this.motion.wash})
    }
    this.reflect=reflections(b)
  }
  /** Après update, y compris pour un arrêt sur image du Théâtre.
   * Les prises hors décor et les fonds unis effacent les deux reflets. */
  static illuminate(hero:Performer,stage?:Stage){
    const {lightLeft,lightRight}=hero.mat.uniforms
    if(stage)lightSides(stage.motion.lamps,stage.index,hero.root.position,lightLeft.value,lightRight.value)
    else{
      lightLeft.value.setScalar(0)
      lightRight.value.setScalar(0)
    }
  }
  relay(color:string,immediate=false){
    this.motion.relay.arm(color,immediate)
    this.frozen=false
  }
  event(e:CombatEvent,c:Combat){
    this.motion.event(e,c)
    if(this.motion.relay.event(e,c))this.frozen=false
  }
  /** Horloge absolue du match, manches comprises. Le prochain update
   * positionnera chaque élément à la date courante en une seule passe. */
  rewind(t:number,round=1){
    this.elapsed=preferences.reduced?0:t
    this.frozen=false
    this.motion.rewind()
    this.motion.relay.rewind(this.elapsed,round)
  }
  /** Après les événements d'un pas de simulation. N'écrit aucun sommet. */
  warmup(t:number){
    if(!preferences.reduced)this.elapsed=t
    this.motion.update(this.elapsed)
    this.motion.relay.advance(this.elapsed,preferences.reduced)
  }
  update(t:number,camera:T.PerspectiveCamera){
    this.apron?.(camera)
    // Quand le décor est figé, seules les lueurs projetées suivent encore
    // une orbite manuelle ou un déplacement de caméra pendant le combat.
    if(!preferences.reduced||!this.frozen){
      this.warmup(t)
      for(const cb of this.updates)cb(this.elapsed,camera)
      this.motion.relay.draw()
    }
    this.frozen=preferences.reduced
    this.reflect?.(this.elapsed,camera)
  }
  dispose(){
    this.root.removeFromParent()
    this.root.traverse(o=>{
      if(o instanceof T.Mesh){
        o.geometry.dispose()
        o.material.map?.dispose()
        o.material.dispose()
      }
    })
    this.root.clear()
    this.motion.lamps.length=0
    this.motion.relay.clear()
    this.reflect=undefined
    this.apron=undefined
    this.updates=[]
  }
}
