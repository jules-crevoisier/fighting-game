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

// Pieds plantés : un pied qui touche le sol et ne bouge presque plus dans le
// clip est verrouillé sur place dans le monde. Une IK à deux os (cuisse,
// jambe) le maintient pendant que le bassin continue de bouger, puis le
// relâche en douceur quand le clip le relève.
/** Hauteur de la cheville au-dessus du sol, pied à plat (m). */
const ANKLE=.085
const GROUNDED=new Set(['idle','walk','back','guard','lowGuard','block','parry','crouch','jab','cross','hook','uppercut','kick','sweep','skill','super','throw','hit','stun','win','dash','backdash'])
type Plant={locked:boolean,at:T.Vector3,weight:number,last:T.Vector3}
const _m=new T.Matrix4(),_mi=new T.Matrix4(),_r=new T.Matrix4(),_q=new T.Quaternion(),_s=new T.Vector3(),_p=new T.Vector3()
const _a=new T.Vector3(),_b=new T.Vector3(),_c=new T.Vector3(),_t=new T.Vector3(),_u=new T.Vector3(),_v=new T.Vector3()
/** Tourne un os d'une rotation donnée dans le repère du monde. */
function turnWorld(bone:T.Object3D,rot:T.Quaternion){
  const parent=bone.parent!
  parent.updateWorldMatrix(true,false)
  _m.copy(parent.matrixWorld);_mi.copy(_m).invert()
  _r.makeRotationFromQuaternion(rot)
  _m.premultiply(_r).premultiply(_mi)
  _m.decompose(_p,_q,_s)
  bone.quaternion.premultiply(_q.normalize())
  bone.updateWorldMatrix(false,true)
}
function twoBone(upper:T.Bone,lower:T.Bone,end:T.Bone,target:T.Vector3,weight:number){
  upper.getWorldPosition(_a);lower.getWorldPosition(_b);end.getWorldPosition(_c)
  const l1=_a.distanceTo(_b),l2=_b.distanceTo(_c)
  _t.copy(_c).lerp(target,weight)
  const d=Math.min(Math.max(_a.distanceTo(_t),Math.abs(l1-l2)+1e-3),l1+l2-1e-3)
  // Plan de flexion : celui du genou actuel.
  const axis=_u.subVectors(_t,_a).normalize()
  const pole=_v.subVectors(_b,_a)
  pole.sub(_s.copy(axis).multiplyScalar(pole.dot(axis))).normalize()
  const cosA=(l1*l1+d*d-l2*l2)/(2*l1*d),sinA=Math.sqrt(Math.max(0,1-cosA*cosA))
  const knee=_p.copy(_a).addScaledVector(axis,cosA*l1).addScaledVector(pole,sinA*l1)
  const from=new T.Vector3().subVectors(_b,_a).normalize(),to=new T.Vector3().subVectors(knee,_a).normalize()
  turnWorld(upper,new T.Quaternion().setFromUnitVectors(from,to))
  lower.getWorldPosition(_b);end.getWorldPosition(_c)
  const f2=new T.Vector3().subVectors(_c,_b).normalize(),t2=new T.Vector3().subVectors(_t,_b).normalize()
  turnWorld(lower,new T.Quaternion().setFromUnitVectors(f2,t2))
}

export class ClipRig{
  readonly mixer:T.AnimationMixer
  readonly bones:T.Bone[]
  private tracks=new Map<number,Track>()
  private kata=new Map<string,Track>()
  private hips?:T.Bone
  private hipsRest=new T.Vector3()
  private current?:ClipSpec
  private specs:Partial<Record<string,ClipSpec>>={}
  private fromHips=new T.Vector3()
  private lastHips=new T.Vector3()
  private changeAt=0
  private from:T.Quaternion[]=[]
  private spin:T.Vector3[]=[]
  private last:T.Quaternion[]=[]
  private lastTime=0
  private q=new T.Quaternion()
  private d=new T.Quaternion()
  private v=new T.Vector3()
  private legs:{upper:T.Bone,lower:T.Bone,foot:T.Bone,plant:Plant}[]=[]
  private sink=0
  /** Hauteur de la cheville au repos, dans l'échelle du modèle. */
  private ankle=0
  constructor(readonly root:T.Object3D,clips:Map<number,T.AnimationClip>,authored:T.AnimationClip[]=[]){
    this.mixer=new T.AnimationMixer(root)
    const bones:T.Bone[]=[]
    root.traverse(o=>{if((o as T.Bone).isBone)bones.push(o as T.Bone)})
    this.bones=bones
    this.hips=bones.find(b=>/Hips$/.test(b.name))
    if(this.hips)this.hipsRest.copy(this.hips.position)
    for(const b of bones){this.last.push(b.quaternion.clone());this.from.push(new T.Quaternion());this.spin.push(new T.Vector3())}
    for(const c of authored){
      const name=c.name==='garde'?'idle':c.name
      const t=this.adopt(c)
      this.kata.set(name,t)
      if(name==='idle')for(const a of ['guard','lowGuard','crouch'])this.kata.set(a,t)
    }
    for(const side of ['Left','Right']){
      const find=(n:string)=>bones.find(b=>b.name.endsWith(side+n))
      const upper=find('UpLeg'),lower=find('Leg'),foot=find('Foot')
      if(upper&&lower&&foot)this.legs.push({upper,lower,foot,plant:{locked:false,at:new T.Vector3(),weight:0,last:new T.Vector3()}})
    }
    if(this.legs.length){
      root.updateMatrixWorld(true)
      this.ankle=root.worldToLocal(this.legs[0].foot.getWorldPosition(_c)).y*.9
    }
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
  private adopt(c:T.AnimationClip){
    const action=this.mixer.clipAction(c)
    action.play();action.enabled=false
    const t:Track={clip:c,action,contact:(Number(c.userData.contact)||0)/60,stride:1}
    if(/^(walk|back)$/.test(c.name))this.foulee(t)
    return t
  }
  /** Vitesse à laquelle le pied d'appui recule : celle du sol, en jeu. */
  private foulee(t:Track){
    const feet=this.bones.filter(b=>/(Left|Right)Foot$/.test(b.name)),p=new T.Vector3(),n=60,speeds:number[]=[]
    let last:T.Vector3[]=[]
    for(let i=0;i<=n;i++){
      this.pose(t,t.clip.duration*i/n,1)
      this.root.updateMatrixWorld(true)
      const now=feet.map(b=>this.root.worldToLocal(b.getWorldPosition(p)).clone())
      if(last.length){
        const k=now[0].y<now[1].y?0:1
        speeds.push(Math.abs(now[k].z-last[k].z)*n/t.clip.duration)
      }
      last=now
    }
    t.stride=speeds.sort((a,b)=>a-b)[speeds.length>>1]||1
    t.action.enabled=false
  }
  /** Image de contact : l'extrémité la plus loin devant le bassin.
   * Foulée : distance parcourue par le bassin sur une boucle. */
  private measure(t:Track){
    const limbs=LIMBS.map(n=>this.bones.find(b=>b.name.endsWith(n))).filter(Boolean) as T.Bone[]
    if(!this.hips||!limbs.length)return
    const steps=48,hip=new T.Vector3(),p=new T.Vector3()
    let best=-Infinity,start=0,end=0
    const feet=limbs.filter(l=>/Foot$/.test(l.name)),range=feet.map(()=>[Infinity,-Infinity])
    for(let i=0;i<=steps;i++){
      const time=t.clip.duration*i/steps
      this.pose(t,time,1)
      this.root.updateMatrixWorld(true)
      this.root.worldToLocal(this.hips.getWorldPosition(hip))
      if(i===0)start=hip.z
      if(i===steps)end=hip.z
      feet.forEach((l,k)=>{const z=this.root.worldToLocal(l.getWorldPosition(p)).z-hip.z;range[k][0]=Math.min(range[k][0],z);range[k][1]=Math.max(range[k][1],z)})
      for(const l of limbs){
        this.root.worldToLocal(l.getWorldPosition(p))
        const reach=p.z-hip.z
        if(reach>best){best=reach;t.contact=time}
      }
    }
    t.stride=Math.abs(end-start)/Math.max(.1,t.clip.duration)
    // Clip sur place : la foulée se lit au balayage des pieds sous le bassin.
    if(t.stride<.05&&range.length)t.stride=2*Math.max(...range.map(([a,b])=>b-a))/Math.max(.1,t.clip.duration)
    t.action.enabled=false
  }
  private pose(t:Track,time:number,weight:number){
    for(const list of [this.tracks,this.kata])for(const other of list.values())other.action.enabled=other===t
    t.action.enabled=true
    t.action.setEffectiveWeight(weight)
    t.action.time=time
    this.mixer.update(0)
  }
  private plant(f:FighterState,dt:number){
    if(!this.legs.length)return
    this.root.updateMatrixWorld(true)
    const grounded=f.onGround&&GROUNDED.has(f.action)
    // Recaler le bassin pour que le pied le plus bas touche le sol : les
    // clips capturés et le gabarit du modèle n'ont pas la même hauteur.
    if(this.hips&&grounded){
      const low=Math.min(...this.legs.map(l=>l.foot.getWorldPosition(_c).y))
      const drop=low-ANKLE
      this.sink+=(drop-this.sink)*Math.min(1,dt*20||1)
    }else this.sink*=Math.max(0,1-dt*10)
    if(this.hips&&Math.abs(this.sink)>1e-4){
      const h=this.hips.getWorldPosition(_a)
      h.y-=this.sink
      this.hips.position.copy(this.hips.parent!.worldToLocal(h))
      this.hips.updateWorldMatrix(false,true)
    }
    for(const leg of this.legs){
      const p=leg.plant,foot=leg.foot.getWorldPosition(_c)
      const speed=dt>1e-4?Math.hypot(foot.x-p.last.x,foot.z-p.last.z)/dt:0
      p.last.copy(foot)
      const low=foot.y<ANKLE+.05
      if(grounded&&low&&!p.locked&&speed<1.5){p.locked=true;p.at.set(foot.x,Math.max(foot.y,ANKLE),foot.z)}
      if(p.locked&&(!grounded||!low||foot.distanceTo(p.at)>.3))p.locked=false
      const goal=p.locked?1:0
      p.weight+=(goal-p.weight)*Math.min(1,dt*(p.locked?30:14))
      if(p.weight>.01)twoBone(leg.upper,leg.lower,leg.foot,p.at,p.weight)
    }
  }
  /** Temps du clip pour l'âge du combat. */
  private warp(f:FighterState,spec:ClipSpec,t:Track,clock:number){
    const length=t.clip.duration
    if(spec.id===-1&&!spec.loop){
      const u=t.clip.userData,hits=move(f.id,f.action as any)?.hits
      if(hits?.length&&u.contact){
        // Recaler l'élan, la frappe et le retour sur les images du combattant.
        const {from}=hits[0],{to}=hits[hits.length-1],end=f.duration||to+12
        const a=t.contact,b=a+(Number(u.active)||1)/60
        if(f.age<=from)return a*f.age/Math.max(1,from)
        if(f.age<=to)return a+(b-a)*(f.age-from)/Math.max(1,to-from)
        return Math.min(length,b+(length-b)*(f.age-to)/Math.max(1,end-to))
      }
      return Math.min(length,f.duration&&f.duration<length*60?length*f.age/f.duration:f.age/60)
    }
    const start=(spec.from??0)*length,end=(spec.to??1)*length
    if(spec.loop){
      // Accorder la cadence des pas à la vitesse réelle du combattant.
      let rate=spec.rate??1
      if((f.action==='walk'||f.action==='back'||f.action==='dash')&&t.stride>.05){
        const scale=this.root.matrixWorld.getMaxScaleOnAxis()
        rate=Math.min(3,Math.abs(f.vx)/(t.stride*scale))
      }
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
    const authored=this.kata.get(f.action)
    const spec:ClipSpec=authored?this.specs[f.action]??(this.specs[f.action]={id:-1,loop:!!authored.clip.userData.loop||f.action==='idle'||f.action==='guard'}):CLIP_FOR[f.action]??CLIP_FOR.idle!
    const t=authored??this.tracks.get(spec.id)??this.tracks.get(89)
    if(!t)return false
    const dt=clock-this.lastTime
    if(spec!==this.current){
      // Raccord avec élan : mémoriser la pose quittée et sa vitesse
      // angulaire, la prolonger en la freinant pendant le fondu.
      // Première pose : aucune posture à quitter, donc aucun fondu.
      this.changeAt=this.current?clock:-1e3
      this.current=spec
      for(let i=0;i<this.bones.length;i++)this.from[i].copy(this.last[i])
      this.fromHips.copy(this.lastHips)
    }
    this.pose(t,this.warp(f,spec,t,clock),1)
    if(this.hips&&!authored){
      // Le bassin garde sa hauteur capturée, la position au sol vient du combat.
      this.hips.position.x=this.hipsRest.x
      this.hips.position.z=this.hipsRest.z
    }
    const elapsed=clock-this.changeAt,span=blendTime(f.action)
    if(elapsed<span){
      const k=(f.action==='walk'||f.action==='idle'||f.action==='back'?smooth:easeOut)(elapsed/span)
      const coast=(1-Math.exp(-Math.LN2/HALF*elapsed))*HALF/Math.LN2
      if(authored&&this.hips&&this.changeAt>0)this.hips.position.lerpVectors(this.fromHips,this.hips.position,k)
      this.bones.forEach((b,i)=>{
        const w=this.spin[i]
        const angle=Math.min(w.length()*coast,authored?.3:9)
        this.q.copy(this.from[i])
        if(angle>1e-5){this.d.setFromAxisAngle(this.v.copy(w).normalize(),angle);this.q.premultiply(this.d)}
        b.quaternion.copy(this.q.slerp(b.quaternion,k))
      })
      if(authored&&this.hips&&f.onGround&&this.legs.length){
        // Le fondu plie les jambes hors des deux poses : garder les semelles au sol.
        this.root.updateMatrixWorld(true)
        const sole=Math.min(...this.legs.map(l=>l.foot.getWorldPosition(_c).y))-this.ankle*this.root.matrixWorld.getMaxScaleOnAxis()
        if(sole<0){
          const h=this.hips.getWorldPosition(_a);h.y-=sole
          this.hips.position.copy(this.hips.parent!.worldToLocal(h))
        }
      }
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
    if(this.hips)this.lastHips.copy(this.hips.position)
    // Les clips Kata ont déjà leurs pieds plantés.
    if(!authored)this.plant(f,dt)
    return true
  }
}
