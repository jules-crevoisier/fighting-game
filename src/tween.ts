import * as T from 'three'
import type {Performer} from './performer'

/** Images intermédiaires entre deux pas de simulation à 60 Hz.
 * Sur un écran à 120 ou 144 Hz, la simulation ne change qu'une image sur
 * deux ou trois et le mouvement saccade. On garde la pose et la caméra des
 * deux derniers pas, puis on dessine un mélange selon le temps écoulé.
 * Le combat et ses règles ne voient jamais ces valeurs. */
class Snapshot{
  pos:T.Vector3[]=[];quat:T.Quaternion[]=[];scale:T.Vector3[]=[];bones:Float32Array[]=[]
  cam=new T.Vector3();camQuat=new T.Quaternion()
  read(team:Performer[],cam:T.Camera){
    team.forEach((p,i)=>{
      (this.pos[i]??=new T.Vector3()).copy(p.root.position);
      (this.quat[i]??=new T.Quaternion()).copy(p.root.quaternion);
      (this.scale[i]??=new T.Vector3()).copy(p.root.scale)
      const b=this.bones[i]??=new Float32Array(p.bones.length*16)
      for(let k=0;k<p.bones.length;k++)b.set(p.bones[k].elements,k*16)
    })
    this.cam.copy(cam.position);this.camQuat.copy(cam.quaternion)
  }
}

export class Tween{
  private a=new Snapshot()
  private b=new Snapshot()
  private ready=0
  private applied=false
  private camApplied=false
  /** Fin d'un pas : l'ancien état courant devient le précédent. */
  step(team:Performer[],cam:T.Camera){
    const t=this.a;this.a=this.b;this.b=t
    this.b.read(team,cam)
    this.ready=Math.min(2,this.ready+1)
  }
  reset(){this.ready=0}
  /** Dessiner l'état entre les deux derniers pas. alpha = 1 rend le dernier pas tel quel. */
  apply(alpha:number,team:Performer[],cam:T.Camera){
    this.applied=this.camApplied=false
    if(this.ready<2||alpha>=.999)return
    const p=this.a,c=this.b
    // Une téléportation (nouvelle manche, R au Dojo, changement de côté)
    // ne doit pas traîner sur une image.
    for(let i=0;i<team.length;i++){
      if(!p.pos[i]||!c.pos[i]||p.pos[i].distanceToSquared(c.pos[i])>.5)return
      if(Math.sign(p.scale[i].x)!==Math.sign(c.scale[i].x))return
    }
    for(let i=0;i<team.length;i++){
      const r=team[i].root
      r.position.lerpVectors(p.pos[i],c.pos[i],alpha)
      r.quaternion.slerpQuaternions(p.quat[i],c.quat[i],alpha)
      r.scale.lerpVectors(p.scale[i],c.scale[i],alpha)
      const from=p.bones[i],to=c.bones[i],bones=team[i].bones
      for(let k=0;k<bones.length;k++){
        const e=bones[k].elements,o=k*16
        for(let j=0;j<16;j++)e[j]=from[o+j]+(to[o+j]-from[o+j])*alpha
      }
    }
    this.applied=true
    // La caméra suit seulement si rien d'autre ne l'a déplacée depuis le pas.
    if(cam.position.distanceToSquared(c.cam)<1e-8&&p.cam.distanceToSquared(c.cam)<1){
      cam.position.lerpVectors(p.cam,c.cam,alpha)
      cam.quaternion.slerpQuaternions(p.camQuat,c.camQuat,alpha)
      this.camApplied=true
    }
  }
  /** Remettre l'état exact du dernier pas après le dessin. */
  restore(team:Performer[],cam:T.Camera){
    const c=this.b
    if(this.applied){
      for(let i=0;i<team.length;i++){
        const r=team[i].root
        r.position.copy(c.pos[i]);r.quaternion.copy(c.quat[i]);r.scale.copy(c.scale[i])
        const bones=team[i].bones,src=c.bones[i]
        for(let k=0;k<bones.length;k++)bones[k].fromArray(src,k*16)
      }
    }
    if(this.camApplied){cam.position.copy(c.cam);cam.quaternion.copy(c.camQuat)}
    this.applied=this.camApplied=false
  }
}

/** Repère la fréquence de l'écran. Proche de 60 Hz, un rafraîchissement vaut
 * exactement un pas ; au-delà, on interpole. */
export class Cadence{
  private avg=1/60
  sample(dt:number){if(dt>0&&dt<.05)this.avg+=(dt-this.avg)*.05}
  get fast(){return this.avg<1/72}
  /** Pas à ajouter pour ce rafraîchissement sur un écran à 60 Hz. */
  locked(dt:number){return !this.fast&&dt>.7/60&&dt<1.3/60}
}
