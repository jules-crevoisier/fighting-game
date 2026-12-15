import * as T from 'three'
import type {Action,FighterState} from './combat-types'
import {move} from './combat-moves'

// Animations capturées (bibliothèque Meshy, squelette Mixamo) jouées sur
// les combattants générés. Le combat garde ses images : chaque clip est
// recalé pour que l'image de contact du mouvement capturé tombe sur la
// première image active du coup, que la pose de frappe tienne pendant les
// images actives, et que le retour finisse avec l'action.

export type ClipSpec={id:number,loop?:boolean,rate?:number,from?:number,to?:number}
export const CLIP_FOR:Partial<Record<Action,ClipSpec>>={
  idle:{id:89,loop:true},
  walk:{id:21,loop:true},back:{id:20,loop:true},
  dash:{id:21,loop:true,rate:1.8},backdash:{id:156},
  jump:{id:466},fall:{id:466,from:.55},
  guard:{id:138,loop:true},lowGuard:{id:138,loop:true},block:{id:138},parry:{id:156},crouch:{id:138,loop:true},
  jab:{id:191},cross:{id:192},hook:{id:193},uppercut:{id:194},
  kick:{id:206},sweep:{id:213},airKick:{id:422},airPunch:{id:192},
  skill:{id:207},super:{id:207},throw:{id:421},
  hit:{id:174},stun:{id:171},launch:{id:7},down:{id:187,from:.6},ko:{id:187},rise:{id:344},
  win:{id:403}
}

const LIMBS=['LeftHand','RightHand','LeftFoot','RightFoot']
type Track={clip:T.AnimationClip,action:T.AnimationAction,contact:number,stride:number}

/** Décroissance de la vitesse quittée (s). Plus court = raccord plus sec. */
const HALF=.05
function blendTime(action:Action){
  if(action==='hit'||action==='launch'||action==='ko'||action==='block'||action==='parry')return .06
  if(move(0,action as any))return .09
  return .16
}
const easeOut=(x:number)=>1-(1-Math.min(1,Math.max(0,x)))**3
const smooth=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}

export class ClipRig{
  readonly mixer:T.AnimationMixer
  readonly bones:T.Bone[]
  private tracks=new Map<number,Track>()
  private hips?:T.Bone
  private hipsRest=new T.Vector3()
  private current?:ClipSpec
  private changeAt=0
  private from:T.Quaternion[]=[]
  private spin:T.Vector3[]=[]
  private last:T.Quaternion[]=[]
  private lastTime=0
  private q=new T.Quaternion()
  private d=new T.Quaternion()
  private v=new T.Vector3()
  constructor(readonly root:T.Object3D,clips:Map<number,T.AnimationClip>){
    this.mixer=new T.AnimationMixer(root)
    const bones:T.Bone[]=[]
    root.traverse(o=>{if((o as T.Bone).isBone)bones.push(o as T.Bone)})
    this.bones=bones
    this.hips=bones.find(b=>/Hips$/.test(b.name))
    if(this.hips)this.hipsRest.copy(this.hips.position)
    for(const b of bones){this.last.push(b.quaternion.clone());this.from.push(new T.Quaternion());this.spin.push(new T.Vector3())}
    for(const [id,clip] of clips){
      // Le déplacement horizontal appartient au combat, pas au clip.
      const kept=clip.tracks.filter(t=>!(t.name.endsWith('.position')&&!/Hips/.test(t.name)))
      const c=new T.AnimationClip(clip.name,clip.duration,kept)
      const action=this.mixer.clipAction(c)
      action.play()
      action.enabled=false
      const track:Track={clip:c,action,contact:c.duration*.5,stride:1}
      this.tracks.set(id,track)
      this.measure(track)
    }
  }
  /** Image de contact : l'extrémité la plus loin devant le bassin.
   * Foulée : distance parcourue par le bassin sur une boucle. */
  private measure(t:Track){
    const limbs=LIMBS.map(n=>this.bones.find(b=>b.name.endsWith(n))).filter(Boolean) as T.Bone[]
    if(!this.hips||!limbs.length)return
    const steps=48,hip=new T.Vector3(),p=new T.Vector3()
    let best=-Infinity,start=0,end=0
    for(let i=0;i<=steps;i++){
      const time=t.clip.duration*i/steps
      this.pose(t,time,1)
      this.root.updateMatrixWorld(true)
      this.root.worldToLocal(this.hips.getWorldPosition(hip))
      if(i===0)start=hip.z
      if(i===steps)end=hip.z
      for(const l of limbs){
        this.root.worldToLocal(l.getWorldPosition(p))
        const reach=p.z-hip.z
        if(reach>best){best=reach;t.contact=time}
      }
    }
    t.stride=Math.abs(end-start)/Math.max(.1,t.clip.duration)
    t.action.enabled=false
  }
  private pose(t:Track,time:number,weight:number){
    for(const other of this.tracks.values())other.action.enabled=other===t
    t.action.enabled=true
    t.action.setEffectiveWeight(weight)
    t.action.time=time
    this.mixer.update(0)
  }
  /** Temps du clip pour l'âge du combat. */
  private warp(f:FighterState,spec:ClipSpec,t:Track,clock:number){
    const length=t.clip.duration
    const start=(spec.from??0)*length,end=(spec.to??1)*length
    if(spec.loop){
      // Accorder la cadence des pas à la vitesse réelle du combattant.
      let rate=spec.rate??1
      if((f.action==='walk'||f.action==='back'||f.action==='dash')&&t.stride>.05)rate=Math.abs(f.vx)/t.stride
      return start+((clock*rate)%(end-start)+(end-start))%(end-start)
    }
    const data=move(f.id,f.action as any)
    const frames=f.duration||data?.duration||Math.round(length*60)
    const age=f.age
    if(data&&data.hits.length){
      const {from,to}=data.hits[0]
      const contact=Math.max(start,Math.min(t.contact,end))
      // Charge : départ lent puis fouetté jusqu'au contact.
      if(age<=from)return start+(contact-start)*Math.pow(age/Math.max(1,from),1.35)
      // Pose de frappe tenue, à peine prolongée.
      if(age<=to)return contact+(age-from)/Math.max(1,to-from)*.04
      // Retour en garde réparti sur la récupération.
      return contact+.04+(end-contact-.04)*smooth((age-to)/Math.max(1,frames-to))
    }
    return start+(end-start)*Math.min(1,age/Math.max(1,frames-1))
  }
  /** Applique la pose de l'action. clock : horloge d'animation (s). */
  update(f:FighterState,clock:number){
    const spec=CLIP_FOR[f.action]??CLIP_FOR.idle!
    const t=this.tracks.get(spec.id)??this.tracks.get(89)
    if(!t)return false
    const dt=clock-this.lastTime
    if(spec!==this.current){
      // Raccord avec élan : mémoriser la pose quittée et sa vitesse
      // angulaire, la prolonger en la freinant pendant le fondu.
      this.current=spec
      this.changeAt=clock
      for(let i=0;i<this.bones.length;i++)this.from[i].copy(this.last[i])
    }
    this.pose(t,this.warp(f,spec,t,clock),1)
    if(this.hips){
      // Le bassin garde sa hauteur capturée, la position au sol vient du combat.
      this.hips.position.x=this.hipsRest.x
      this.hips.position.z=this.hipsRest.z
    }
    const elapsed=clock-this.changeAt,span=blendTime(f.action)
    if(elapsed<span){
      const k=(f.action==='walk'||f.action==='idle'||f.action==='back'?smooth:easeOut)(elapsed/span)
      const coast=(1-Math.exp(-Math.LN2/HALF*elapsed))*HALF/Math.LN2
      this.bones.forEach((b,i)=>{
        const w=this.spin[i]
        const angle=w.length()*coast
        this.q.copy(this.from[i])
        if(angle>1e-5){this.d.setFromAxisAngle(this.v.copy(w).normalize(),angle);this.q.premultiply(this.d)}
        b.quaternion.copy(this.q.slerp(b.quaternion,k))
      })
    }
    // Vitesse angulaire de chaque os pour le prochain raccord.
    if(dt>1e-4)this.bones.forEach((b,i)=>{
      this.d.copy(this.last[i]).invert().premultiply(b.quaternion)
      if(this.d.w<0)this.d.set(-this.d.x,-this.d.y,-this.d.z,-this.d.w)
      const s=Math.sqrt(1-Math.min(1,this.d.w*this.d.w))
      const angle=2*Math.acos(Math.min(1,this.d.w))
      if(s>1e-5)this.spin[i].set(this.d.x/s,this.d.y/s,this.d.z/s).multiplyScalar(Math.min(angle/dt,25))
      else this.spin[i].set(0,0,0)
      this.last[i].copy(b.quaternion)
    })
    else this.bones.forEach((b,i)=>this.last[i].copy(b.quaternion))
    this.lastTime=clock
    return true
  }
}
