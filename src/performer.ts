import * as T from 'three'
import {type P,clamp} from './mesh'
import {cast} from './data'
import {model,shader,gameGeometry,enterWardrobe,leaveWardrobe} from './wardrobe'
import {accent,gleam} from './dyes'
import {Drape} from './pleats'
import {tension} from './sleeves'
import {paletteUniforms} from './palette'
import {blend,oppositePose,type Pose} from './pose'
import {expression,type FacePhase} from './expression'
import type {FighterState} from './combat'
import {hasRig,rig,drive,asseoir,inkMaterials,type Rig} from './rigged'
import {ClipRig} from './clip-player'
import {peint,habiller,mimique,ombreAuSol,gestes} from './persos'
import type {Laque} from './laque'
const segmentLengths=[0,0,0,.403,.383,0,.563,.539,0,.403,.383,0,.563,.539,0]

// Les accessoires rigides de ceinture suivent le bassin. Leur enveloppe
// dépend du costume et de la rotation des hanches pendant le relevé.
type Belt={radius:number,points:Float32Array}
const envelopes=new WeakMap<T.BufferGeometry,Belt>()
function beltShape(g:T.BufferGeometry,hip:T.Vector3){
  const found=envelopes.get(g)
  if(found)return found
  const {rig,position,section}=g.attributes,points:number[]=[]
  const vertex=new T.Vector3()
  let max=0
  for(let i=0;i<rig.count;i++){
    if(rig.getX(i)!==0||rig.getZ(i)!==0||section.getX(i)!==0)continue
    vertex.fromBufferAttribute(position,i)
    max=Math.max(max,vertex.distanceToSquared(hip))
    points.push(vertex.x,vertex.y,vertex.z)
  }
  const value={radius:Math.sqrt(max)+.002,points:Float32Array.from(points)}
  envelopes.set(g,value)
  return value
}

// L'axe de flexion est commun aux deux segments. Reconstruire cet axe à
// partir de chaque os séparément retournait parfois une manche ou une cuisse
// de 180° quand le membre passait par la direction de son pôle.
class Chain {
  origin=new T.Vector3()
  mid=new T.Vector3()
  tip=new T.Vector3()
  axis=new T.Vector3()
  direction=new T.Vector3()
  pole=new T.Vector3()
  orient(i:number,pole:P){
    const ab=segmentLengths[i],bc=segmentLengths[i+1]
    const dir=this.direction.subVectors(this.tip,this.origin)
    const r=dir.length()
    // Limite la flexion à environ 148° et conserve un léger pli en extension.
    const d=clamp(r,(ab+bc)*.274,ab+bc-.00001)
    if(r>1e-6) dir.multiplyScalar(1/r)
    else dir.set(0,-1,0)
    const plane=this.pole.fromArray(pole).projectOnPlane(dir)
    if(plane.lengthSq()<1e-7){
      if(Math.abs(dir.x)<.8) plane.set(1,0,0)
      else plane.set(0,1,0)
      plane.projectOnPlane(dir)
    }
    plane.normalize()
    this.axis.crossVectors(dir,plane)
    return d
  }
  solve(i:number,pole:P,arm:boolean){
    const ab=segmentLengths[i],bc=segmentLengths[i+1]
    const d=this.orient(i,pole)
    const x=(d*d+ab*ab-bc*bc)/(2*d)
    const h=Math.sqrt(Math.max(0,ab*ab-x*x))
    this.mid.copy(this.origin).addScaledVector(this.direction,x).addScaledVector(this.pole,h)
    this.tip.copy(this.origin).addScaledVector(this.direction,d)
    if(!arm) this.axis.negate()
  }
}
export class Performer{
  root=new T.Group()
  d:typeof cast[number]
  mat:T.ShaderMaterial;line:T.ShaderMaterial
  bind:T.Vector3[];bones:T.Matrix4[]
  joints={hands:[new T.Vector3(),new T.Vector3()],feet:[new T.Vector3(),new T.Vector3()],head:new T.Vector3()}
  // Les huit bases de repos sont constantes. Le calcul à 60 Hz réutilise tous
  // ses vecteurs et ses matrices, y compris pendant les effets de ralenti.
  private eco=false
  quality(eco:boolean){
    if(eco===this.eco)return
    this.eco=eco
    const g=gameGeometry(model(this.index),eco)
    for(const child of this.root.children){
      if(child instanceof T.Mesh)child.geometry=g
    }
  }
  private ref:T.Matrix4[]=[]
  private scale:T.Vector3[]=[]
  private base=new T.Vector3()
  private y=new T.Vector3()
  private z=new T.Vector3()
  private shift=new T.Vector3()
  private chain=new Chain()
  private basis=new T.Matrix4()
  private angles=new T.Euler(0,0,0,'ZXY')
  private q=new T.Quaternion()
  private wrist=new T.Quaternion()
  private next=new T.Quaternion()
  private source?:Pose
  private target=[new T.Quaternion(),new T.Quaternion()]
  private belt:Belt
  private cloth?:Drape
  private readonly sleeve:ReturnType<typeof model>['sleeve']
  sleeveGain=1
  /** Modèle généré (squelette Mixamo), une fois chargé. */
  rig?:Rig
  rigReady?:Promise<void>
  /** Combattant peint : encres, visages dessinés et animations Kata. */
  readonly peint:boolean
  gestes?:T.AnimationClip[]
  private laque?:Laque
  private grips=[0,0]
  constructor(public index:number,public skin=0){
    this.d=cast[index]
    this.peint=!!peint(index)
    const m=enterWardrobe(index)
    this.bind=m.bind
    this.sleeve=m.sleeve
    this.belt=beltShape(m.g,m.bind[0])
    for(let i=0;i<segmentLengths.length;i++){
      if(!segmentLengths[i])continue
      const y=this.y.subVectors(this.bind[i],this.bind[i+1])
      this.scale[i]=new T.Vector3(1,segmentLengths[i]/y.length(),1)
      y.normalize()
      const x=this.chain.axis.set(y.y,-y.x,0).normalize()
      this.ref[i]=new T.Matrix4().makeBasis(x,y,this.z.crossVectors(x,y)).transpose()
    }
    const {mat,line}=shader(m,skin,accent(index,skin))
    this.mat=mat;this.line=line
    this.bones=mat.uniforms.joints.value
    if(m.field){
      this.cloth=new Drape(m.field)
      mat.uniforms.pleatMap.value=this.cloth.texture
      mat.uniforms.foldMetric.value.set(1/m.field.w,1/m.field.h,m.field.step*m.field.gain)
    }
    for(const material of [mat,line]){
      const mesh=new T.Mesh(m.g,material)
      mesh.frustumCulled=false;mesh.renderOrder=material===mat?1:2
      if(material===mat&&this.cloth){
        mesh.onBeforeRender=()=>{
          if(mat.uniforms.foldMetric.value.z!==0)this.cloth!.fit(this.bind,this.bones)
        }
      }
      this.root.add(mesh)
    }
    if(hasRig(index)){
      this.rigReady=rig(index,this.bind,map=>this.peint?habiller(index,this.skin,this.mat.uniforms).then(l=>{this.laque=l;return {mat:l.mat}}):inkMaterials(this.mat.uniforms,map)).then(async r=>{
        if(this.peint)this.gestes=await gestes(index)
        if(this.released)return
        this.rig=r
        for(const child of this.root.children)child.visible=false
        this.root.add(r.root)
        if(this.peint){r.sens=this.lead;r.driven=false;ombreAuSol(r.mesh)}
        r.mesh.onBeforeRender=()=>drive(r,this.bones,this.grips,this.root.matrixWorld)
      })
    }
  }
  tailoring(value:number){
    if(this.cloth)this.mat.uniforms.foldMetric.value.z=value*this.cloth.field.step
  }
  dye(skin:number){
    if(skin===this.skin)return
    this.skin=skin
    const u=this.mat.uniforms
    u.skin.value=skin
    u.glow.value.set(gleam(this.index,skin)).convertLinearToSRGB()
    u.hue.value.set(accent(this.index,skin)).convertLinearToSRGB()
    u.pigment.value=paletteUniforms(model(this.index).g,skin).pigment.value
  }
  private rot(x:number,y:number,z:number){
    return this.q.setFromEuler(this.angles.set(x,y,z))
  }
  private bone(i:number,p:T.Vector3,q:T.Quaternion,pivot=i){
    const tr=this.bones[i].makeRotationFromQuaternion(q)
    tr.setPosition(this.shift.copy(this.bind[pivot]).applyQuaternion(q).negate().add(p))
  }
  private limb(i:number,a:T.Vector3,b:T.Vector3,hand=false){
    const x=this.chain.axis,y=this.y.subVectors(a,b).normalize()
    const target=this.basis.makeBasis(x,y,this.z.crossVectors(x,y))
    const tr=this.bones[i]
    if(hand) this.wrist.setFromRotationMatrix(tr.copy(target).multiply(this.ref[i]))
    tr.copy(target).scale(this.scale[i]).multiply(this.ref[i])
    tr.setPosition(this.shift.copy(this.bind[i]).applyMatrix4(tr).negate().add(a))
  }
  private shoulder(i:number,p:Pose){
    return this.chain.origin.subVectors(this.bind[i],this.bind[0]).applyQuaternion(this.rot(...p.body))
  }
  private armFrame(i:number,p:Pose,q:T.Quaternion){
    const chain=this.chain
    this.shoulder(i,p)
    chain.tip.fromArray(i===3?p.near:p.far)
    const reach=chain.orient(i,i===3?p.np:p.fp)
    q.setFromRotationMatrix(this.basis.makeBasis(chain.axis,chain.direction,chain.pole))
    return reach
  }
  /** Lors d'une interruption, le poignet suit un arc autour de l'épaule.
   * Interpoler la direction du coude avec celle de la main évite de replier
   * un bras sur lui-même pendant une parade ou une relance aérienne. */
  transition(a:Pose,b:Pose,k:number):Pose{
    if(k<=0)return a
    if(k>=1)return b
    // Une interruption en plein tour doit conserver sa vitesse angulaire.
    // Annuler la courbe de lissage cubique répartit l'angle sur tous les pas.
    if(a.turn&&!b.turn)k=.5-Math.sin(Math.asin(1-2*k)/3)
    const out=blend(a,b,k)
    for(let i=3;i<=9;i+=6){
      const start=this.armFrame(i,a,this.wrist)
      const end=this.armFrame(i,b,this.next)
      // La pose cible évolue pendant le raccord. À proximité d'un demi-tour,
      // choisir à nouveau le chemin le plus court à chaque image pouvait
      // inverser la trajectoire d'un coude en plein enchaînement.
      const last=this.target[i===3?0:1]
      const ref=this.source===a?last:this.wrist
      const goal=this.next,q=this.wrist
      if(ref.dot(goal)<0)goal.set(-goal.x,-goal.y,-goal.z,-goal.w)
      last.copy(goal)
      const dot=q.dot(goal)
      if(dot>=0||dot<-.995)q.slerp(goal,k)
      else{
        const theta=Math.acos(dot),s=1/Math.sin(theta)
        const u=Math.sin(theta*(1-k))*s,v=Math.sin(theta*k)*s
        q.set(q.x*u+goal.x*v,q.y*u+goal.y*v,q.z*u+goal.z*v,q.w*u+goal.w*v)
      }
      const shoulder=this.shoulder(i,out)
      this.y.set(0,start+(end-start)*k,0).applyQuaternion(q).add(shoulder).toArray(i===3?out.near:out.far)
      this.z.set(0,0,1).applyQuaternion(q).toArray(i===3?out.np:out.fp)
    }
    this.source=a
    return out
  }
  private anim?:ClipRig
  /** Joue un geste hors combat (menus, studio) sur un combattant peint. */
  jouer(f:FighterState,t:number){
    const r=this.rig
    if(!r||!this.gestes)return
    this.anim??=new ClipRig(r.root,new Map(),this.gestes)
    r.driven=false
    this.anim.update(f,t)
    this.relever()
    r.root.traverse(o=>{if(o.name==='Ombre portée')o.visible=false})
  }
  /** Les points de contact suivent le squelette réellement affiché. */
  relever(){
    const r=this.rig
    if(!r||r.driven)return
    this.root.updateMatrixWorld()
    asseoir(r)
    const at=(n:string,out:T.Vector3)=>{
      const b=r.bones.find(b=>b.name.endsWith(n))
      if(b)this.root.worldToLocal(b.getWorldPosition(out))
      return out
    }
    at('Head',this.joints.head)
    const near=this.y,far=this.z
    for(const [bone,out] of [['Hand',this.joints.hands],['Foot',this.joints.feet]] as const){
      at('Left'+bone,near);at('Right'+bone,far)
      const left=near.z>far.z
      out[0].copy(left?near:far);out[1].copy(left?far:near)
    }
  }
  express(t:number,reduced=false,f?:Readonly<FighterState>,phase?:FacePhase,age?:number,round?:number){
    this.mat.uniforms.expression.value.fromArray(expression(this.index,t,f,phase,age,round,reduced))
    this.laque?.mat.uniforms.mimique.value.set(...mimique(f,phase))
  }
  // Le bras identifiable reste au premier plan. La garde de référence
  // mène du droit. Pour l'épaulette de Kiba et la manche imprimée d'Echo,
  // résoudre le geste de l'autre côté du squelette. Les pièces de la tenue
  // restent sur leur membre anatomique. Les indices d'effet désignent
  // toujours le bras proche puis le bras éloigné du spectateur.
  get lead(){return this.index===0||this.index===2?-1:1}
  duelPose(p:Pose,t:number,wind=0,facing=1){
    const lead=this.lead
    this.root.scale.x=lead*facing*this.root.scale.y
    this.root.updateMatrixWorld()
    this.pose(lead<0?oppositePose(p):p,t,wind*lead,p.grip,lead<0)
  }
  pose(p:Pose,t:number,wind=0,grip=p.grip,exchange=false){
    const base=this.base.fromArray(p.hip),limb=this.chain
    this.mat.uniforms.motion.value.set(t,wind)
    this.mat.uniforms.grip.value=grip
    this.grips[0]=this.grips[1]=grip
    this.bone(0,base,this.rot(0,p.waist,p.tilt))
    if(base.y<this.belt.radius){
      const {points}=this.belt,e=this.bones[0].elements
      let y=.002
      for(let j=0;j<points.length;j+=3){
        y=Math.min(y,e[1]*points[j]+e[5]*points[j+1]+e[9]*points[j+2]+e[13])
      }
      // Relever le bassin avant de résoudre les genoux maintient les pieds
      // en place, quelle que soit la largeur de la tenue.
      base.y+=.002-y
      e[13]+=.002-y
    }
    this.bone(1,base,this.rot(...p.body),0)
    this.joints.head.copy(this.bind[2]).applyMatrix4(this.bones[1])
    this.bone(2,this.joints.head,this.rot(...p.head))
    if(this.index===1){
      // La nuque glisse sur l'axe du thorax quand le raccord de masque
      // bute contre le col. Conserver le regard et le point de contact
      // de la mâchoire sans imposer l'angle de la veste à la tête.
      const chest=this.bones[1],head=this.bones[2],s=1.335
      const socket=this.y.set(0,1.505*s,.185*s).applyMatrix4(head)
        .applyMatrix4(this.basis.copy(chest).invert()).divideScalar(s)
      const lean=-.178*socket.x
      const lift=clamp(1.502-socket.y,0,.074)*.82
      const slide=clamp(.188-socket.z-.5*socket.x*socket.x,0,.088)*.96
      this.joints.head.copy(this.bind[2]).add(this.z.set(lean*s,lift*s,slide*s)).applyMatrix4(chest)
      this.bone(2,this.joints.head,this.q)
    }
    for(let i=0;i<2;i++){
      const s=i*2-1,arm=3+6*i,leg=arm+3
      limb.origin.copy(this.bind[leg]).applyMatrix4(this.bones[0])
      limb.tip.fromArray(i?p.fl:p.nl)
      limb.tip.y+=this.bind[leg+2].y-.141
      limb.solve(leg,i?p.fk:p.nk,false)
      this.limb(leg,limb.origin,limb.mid)
      this.limb(leg+1,limb.mid,limb.tip)
      this.bone(leg+2,limb.tip,this.rot(...(i?p.ft:p.nt)))
      const slot=exchange?1-i:i
      this.joints.feet[slot].copy(limb.tip)
      limb.origin.copy(this.bind[arm]).applyMatrix4(this.bones[1])
      limb.tip.fromArray(i?p.far:p.near).add(base)
      limb.solve(arm,i?p.fp:p.np,true)
      this.limb(arm,limb.origin,limb.mid)
      this.limb(arm+1,limb.mid,limb.tip,true)
      const hand=this.wrist.multiply(this.rot(...(i?p.fr:p.nr)))
      this.bone(arm+2,limb.tip,hand)
      this.joints.hands[slot].set(.2*s,-1,0).applyQuaternion(hand).multiplyScalar(.155).add(limb.tip)
    }
    if(p.turn){
      // Une pirouette agit sur le squelette résolu et ses points de contact.
      // Les coudes restent dans leur plan de flexion tout au long du tour.
      const turn=this.basis.makeRotationY(p.turn)
      turn.setPosition(this.shift.copy(base).applyMatrix4(turn).negate().add(base))
      for(const bone of this.bones)bone.premultiply(turn)
      this.joints.head.applyMatrix4(turn)
      for(const p of this.joints.feet)p.applyMatrix4(turn)
      for(const p of this.joints.hands)p.applyMatrix4(turn)
    }
    if(this.sleeve)tension(this.mat.uniforms.opening.value,this.sleeve,this.bind,this.bones,this.sleeveGain)
  }
  // Décontracter les extrémités dans la planche d'atelier. Le patron de
  // repos garde ses mesures exactes, seules les chevilles et les poignets
  // pivotent, comme dans la pose de combat.
  pattern(){
    this.mat.uniforms.opening.value.w=0
    for(const bone of this.bones)bone.identity()
    const turn=[.293,.33,.417,.28][this.index]
    const open=[.43,.97,.416,.47][this.index]
    for(let i=0;i<2;++i){
      const k=2*i-1,foot=8+i*6,hand=5+i*6
      this.joints.feet[i].copy(this.bind[foot])
      this.bone(foot,this.bind[foot],this.rot(0,turn*k,0))
      this.bone(hand,this.bind[hand],this.rot(.046,-open*k,-.05*k))
      this.joints.hands[i].set(.018*k,-.12,0).applyQuaternion(this.q).add(this.bind[hand])
    }
    this.joints.head.copy(this.bind[2])
    const u=this.mat.uniforms
    u.grip.value=.028;u.motion.value.set(0,0);u.expression.value.set(1,1,0,0)
  }
  private released=false
  dispose(){
    if(this.released)return
    this.released=true
    this.mat.dispose();this.line.dispose();this.root.removeFromParent()
    this.cloth?.dispose()
    leaveWardrobe(this.index)
  }
}
