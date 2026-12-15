import * as T from 'three'
import {cast} from './data'
import {blend,type Pose} from './pose'
import type {FighterState} from './combat'
import type {FacePhase} from './expression'
import {Figure} from './sculpt/render/figure'
import {applyPalette} from './sculpt/render/toon'
import {B} from './sculpt/anim/rig'
import {sculpted} from './sculpt/roster'
import {Player,choose,type Shot} from './sculpt/player'

// Correspondance avec l'ancien squelette à 15 os de Fangshift. Les
// systèmes voisins (caméra, ombres au sol, effets) lisent encore ces os :
// 0 bassin, 1 buste, 2 tête, puis bras et jambe du côté proche (vers la
// caméra), puis du côté éloigné.
const LEGACY=[B.hips,B.chest,B.head,B.armR,B.foreR,B.handR,B.thighR,B.shinR,B.footR,B.armL,B.foreL,B.handL,B.thighL,B.shinL,B.footL]

// Uniformes attendus par les anciens systèmes. Ils restent présents pour
// que l'éclairage du décor, les portraits et les outils d'atelier puissent
// continuer à écrire dedans ; seuls tint, lightLeft, lightRight et flash
// pilotent réellement le nouveau rendu.
function legacyUniforms(){
  return {
    press:{value:1.64},tone:{value:1},sun:{value:new T.Vector3()},bounce:{value:new T.Vector3()},
    shadeAtlas:{value:null},shadeMatrix:{value:new T.Matrix4()},shadeOpts:{value:new T.Vector4()},shadeTile:{value:new T.Vector2(0,1)},
    keyLight:{value:new T.Vector3(-.44,.714,.563)},printIn:{value:0},expression:{value:new T.Vector4(1,1,0,0)},
    opening:{value:new T.Vector4()},overprint:{value:null},pleatMap:{value:null},foldMetric:{value:new T.Vector3()},
    fingersA:{value:new T.Vector4()},fingersB:{value:new T.Vector4()},thumbs:{value:new T.Vector2()},
    grip:{value:0},atlas:{value:null},ma:{value:null},motion:{value:new T.Vector2()},flash:{value:0},clay:{value:0},
    skin:{value:0},amb:{value:0},joints:{value:[] as T.Matrix4[]},glow:{value:new T.Color()},hue:{value:new T.Color()},
  }
}

const inv=new T.Matrix4(),tmp=new T.Vector3()

export class Performer{
  root=new T.Group()
  d:typeof cast[number]
  mat:T.ShaderMaterial;line:T.ShaderMaterial
  bind:T.Vector3[];bones:T.Matrix4[]
  joints={hands:[new T.Vector3(),new T.Vector3()],feet:[new T.Vector3(),new T.Vector3()],head:new T.Vector3()}
  readonly figure:Figure
  readonly player:Player
  readonly sculpted=true
  readonly size:number
  sleeveGain=1
  private time=-1
  private driven=false
  constructor(public index:number,public skin=0){
    this.d=cast[index]
    const s=sculpted[index]??sculpted[0]
    this.figure=new Figure(s.spec,skin%s.spec.palettes.length)
    this.player=new Player(s.moves)
    this.size=s.size
    const {body,ink}=this.figure.mats
    Object.assign(body.uniforms,legacyUniforms())
    this.mat=body;this.line=ink
    this.bind=LEGACY.map(i=>this.figure.skel.rest[i].clone())
    this.bones=LEGACY.map(()=>new T.Matrix4())
    this.mat.uniforms.joints.value=this.bones
    // Les sommets sont transformés en coordonnées monde par les os : les
    // maillages gardent une matrice identité sous la racine.
    for(const m of [this.figure.body,this.figure.ink]){
      m.matrixAutoUpdate=false
      m.matrixWorldAutoUpdate=false
      m.matrixWorld.identity()
      this.root.add(m)
    }
    this.figure.body.renderOrder=1;this.figure.ink.renderOrder=2
    this.play({clip:s.moves.clips.stance,frame:0,key:'stance'},0)
  }
  quality(_eco:boolean){}
  tailoring(_value:number){}
  get lead(){return 1}
  dye(skin:number){
    if(skin===this.skin)return
    this.skin=skin
    const p=this.figure.spec.palettes
    applyPalette(this.mat,p[skin%p.length])
  }
  express(_t:number,_reduced=false,_f?:Readonly<FighterState>,_phase?:FacePhase,_age?:number,_round?:number){}
  transition(a:Pose,b:Pose,k:number):Pose{return k<=0?a:k>=1?b:blend(a,b,k)}
  /** Joue un plan du nouveau système d'animation. steps : images écoulées. */
  play(shot:Shot,steps:number,blend?:number){
    this.player.play(shot,this.figure,steps,blend)
    this.driven=true
  }
  /** Pilote l'animation directement depuis l'état du moteur de combat. */
  drive(f:Readonly<FighterState>,t:number,side:number){
    const steps=this.time<0?0:Math.max(0,Math.round((t-this.time)*60))
    this.time=t
    const serial=this.player.track(f)
    this.play(choose(this.player.moves.clips,f,serial,side,t),steps)
  }
  /** Rejoue le clip choisi dans la pose finale, après placement de la racine. */
  private solve(dt:number){
    const fig=this.figure
    this.root.updateMatrixWorld()
    fig.base.copy(this.root.matrixWorld)
    const flip=fig.base.determinant()<0
    fig.mats.body.side=flip?T.BackSide:T.FrontSide
    fig.mats.ink.side=flip?T.FrontSide:T.BackSide
    fig.update(dt)
    // Os hérités dans le repère de la racine.
    inv.copy(this.root.matrixWorld).invert()
    for(let i=0;i<LEGACY.length;i++)this.bones[i].multiplyMatrices(inv,fig.skel.skin[LEGACY[i]])
    const at=(i:number,out:T.Vector3)=>out.copy(this.bind[i]).applyMatrix4(this.bones[i])
    at(2,this.joints.head)
    at(5,this.joints.hands[0]);at(11,this.joints.hands[1])
    at(8,this.joints.feet[0]);at(14,this.joints.feet[1])
    const u=this.mat.uniforms
    u.flashColor.value.set(1,.97,.9,Math.min(.7,u.flash.value*1.1))
    u.stageLit.value=1
  }
  duelPose(_p:Pose,t:number,_wind=0,facing=1){
    this.root.scale.x=facing*Math.abs(this.root.scale.y)
    this.pose(_p,t)
  }
  pose(_p:Pose,t:number,_wind=0){
    // Hors combat (menus, portraits), la garde respire en boucle.
    if(!this.driven)this.play({clip:this.player.moves.clips.stance,frame:t*60,key:'stance'},1)
    this.driven=false
    const dt=this.last<0?0:Math.min(.05,Math.max(0,t-this.last))
    this.last=t
    this.solve(dt)
  }
  private last=-1
  pattern(){
    this.play({clip:this.player.moves.clips.stance,frame:0,key:'stance'},99)
    this.solve(0)
  }
  private released=false
  dispose(){
    if(this.released)return
    this.released=true
    this.mat.dispose();this.line.dispose();this.root.removeFromParent()
    tmp.set(0,0,0)
  }
}
