import {Vector3,Vector4,Matrix4,Quaternion} from 'three'
import type {Performer} from './performer'
import {blend,display, type Pose} from './pose'
import {sin,cos,pi,mix,clamp} from './mesh'

// Les signes sur l'affiche sont des poses de l'armature. La respiration
// entraîne la ceinture avant les épaules, puis le regard et le poignet.
function step(a:number,b:number,x:number){
  const k=clamp((x-a)/(b-a))
  return k*k*(3-2*k)
}
const unfolded=new Vector4(.223,.144,.084,.043)
const clasp=new Vector3(),tip=new Vector3()
const ring=new Vector3(),back=new Vector3(),reach=new Vector3()
const axis=new Vector3(),side=new Vector3(),across=new Vector3(),point=new Vector3()
const upright=new Vector3(0,0,1),radial=new Vector3(-.051,-.089,1).normalize()
const oppose=new Quaternion().setFromUnitVectors(radial,upright)
const alignment=new Quaternion(),current=new Quaternion(),basis=new Matrix4()
function tubeSample(f:Performer,t:number,o:Vector3,x:number,y:number,z:number,weight:number){
  point.set(x,y,z).multiplyScalar(1.335)
  o.copy(point).applyMatrix4(f.bones[1]).lerp(point.applyMatrix4(f.bones[0]),weight)
  o.x+=sin(t*4+1.335*y*6)*.0025
}
// Le flexible se déforme avec les deux ancrages du manteau. Orienter la
// main dans le repère du tube maintient les articulations de chaque côté
// de la spirale même au moment où le combattant relève la tête.
function claspHose(f:Performer,t:number,p:Pose,amount:number,wind:number,lift:number){
  tubeSample(f,t,ring,-.17967,1.30057,.18593,.075)
  tubeSample(f,t,back,-.18037,1.36627,.18119,.063)
  axis.subVectors(back,ring).normalize()
  ring.lerp(back,.45+lift)
  side.set(.18,0,-1).projectOnPlane(axis).normalize()
  across.crossVectors(axis,side)
  alignment.setFromRotationMatrix(basis.makeBasis(side,across,axis)).multiply(oppose)
  reach.set(.0526,-.1276,0).applyQuaternion(alignment)
  reach.subVectors(ring,reach).sub(point.fromArray(p.hip)).toArray(p.near)
  f.pose(amount<1?blend(display(t,f.index),p,amount):p,t,wind)
  const hand=f.bones[5],anchor=f.bind[5]
  ring.copy(anchor).applyMatrix4(hand)
  current.setFromRotationMatrix(hand).slerp(alignment,amount)
  hand.makeRotationFromQuaternion(current).setPosition(ring.sub(reach.copy(anchor).applyQuaternion(current)))
  f.joints.hands[0].copy(anchor).add(point.set(-.031,-.155,0)).applyMatrix4(hand)
}
export function relaxDigits(f:Performer){
  const u=f.mat.uniforms
  u.thumbs.value.set(0,0)
  u.fingersA.value.set(0,0,0,0)
  u.fingersB.value.set(0,0,0,0)
}
// Petit salut interactif en trois temps. Toutes les valeurs reviennent à
// zéro au bout du geste afin de reprendre le souffle là où il était.
export function cue(age:number,id:number){
  const k=age*[1.03,.82,1.14,.91][id]
  const hold=step(0,.162,k)*(1-step(.163,.342,k))
  const beat=step(.16,.35,k)*(1-step(.56,1.39,k))
  const light=step(.185,.3,k)*(1-step(.34,.935,k))
  const follow=step(.24,.54,k)*(1-step(.54,1.09,k))
  const rise=step(0,.19,k)*(1-step(.94,1.4,k))
  return {hold,beat,light,rise,follow,age:k}
}
function react(p:Pose,id:number,c:ReturnType<typeof cue>){
  const {hold:a,beat:b,follow:roll}=c
  const side=id===2?1:-1
  p.body[0]+=.086*a-.046*b
  p.body[1]+=side*(.178*a-.27*b+.061*roll)
  p.body[2]+=side*(-.034*a+.061*b)
  p.hip[1]+=-.038*a+.024*b
  p.head[0]+=.146*a-.159*b+.078*roll
  p.head[1]+=side*(.121*a-.099*b)
  p.head[2]-=side*.067*b
  if(id===0){
    // La main en signe balaie l'extérieur du masque et revient au centre.
    p.far[0]+=.413*b+.063*roll
    p.far[1]-=.073*a-.21*b+.12*roll
    p.far[2]+=.119*roll+.027*a
    p.fp[0]+=.38*b
    p.fr[0]+=.602*b;p.fr[1]-=.471*b;p.fr[2]-=.268*b
    p.near[0]-=.238*b
    p.near[1]+=.124*a-.07*roll
    p.near[2]-=.114*b
  }else if(id===1){
    // Maintenir la prise du flexible et ouvrir la main libre.
    p.far[0]+=.056*b
    p.far[1]+=.161*a+.606*b+.082*roll
    p.far[2]+=.079*a+.259*b
    p.fp[0]+=.061*b
    p.fr[0]-=.53*b;p.fr[1]-=.41*b;p.fr[2]+=.466*roll
    p.body[1]*=1.-.41*b
  }else if(id===2){
    p.near[1]+=.036*a+.063*b
    p.nr[0]-=.319*b
    p.nr[2]-=.371*b
    p.far[0]+=.065*b
    p.far[1]+=.096*a+.232*b
    p.far[2]+=.15*b
    p.tilt+=.062*b
  }else{
    // Écarter les poings avant le choc. La chute des épaules suit les mains.
    p.near[0]-=.178*a+.079*roll
    p.far[0]+=.178*a+.079*roll
    p.near[1]+=.108*a-.086*b
    p.far[1]+=.096*a-.103*b
    p.near[2]+=.051*b
    p.far[2]+=.068*b
    p.body[1]*=1.-b
    p.body[0]+=.036*a-.051*roll
    p.head[0]+=.079*a-.12*b
  }
}
export function cover(f:Performer,t:number,amount=1,reduced=false,age=99){
  const id=f.index,u=f.mat.uniforms
  const p:Pose=display(t,id)
  const rest=reduced?.147:1
  const q=t*[1.946,1.52,2.52,1.866][id]+id
  const a=sin(q)*rest,b=cos(q)*rest,s=sin(t*.923-.57)*rest
  const scan=cos(2*pi*(t/[7.63,9.12,6.724,6.403][id]-.528))
  const signal=cue(reduced?99:age,id)
  const glance=reduced?0:step(.26,1,scan)*(1.-signal.rise)
  const beat=reduced?0:step(.55,1,scan)*(1.-signal.rise)
  if(id===0){
    // Garde du renard. L'index et le majeur restent dressés devant le
    // plastron, l'autre main se tient au-dessus de la ceinture.
    p.hip=[-.018+.014*s,1.192+.006*a,0]
    p.body=[-.015+.013*b,-.083+.028*a+.084*glance,-.033+.011*s]
    p.head=[.095+.019*a-.126*beat,.106+.035*s+.264*glance,-.032+.018*b+.071*glance]
    p.waist=.126+.016*b
    p.tilt=.028+.008*s
    p.near=[-.123-.105*glance,.127+.010*a-.053*beat,.415+.016*b]
    p.np=[-.921,-.728,-.419]
    p.nr=[.078,.17,.15]
    p.far=[.104+.013*s+.077*glance,.527+.014*b-.092*beat,.449+.012*a]
    p.fp=[-.074,-.996,.184]
    p.fr=[-.833+.067*glance,.279,.386-.056*glance]
    p.grip=.39+.041*a
    u.fingersB.value.set(.963,.946,.015+.09*beat,.027+.11*beat)
    u.thumbs.value.set(.476,.824)
    u.fingersA.value.set(.51+.029*b,.481,.402,.257+.065*s)
  }else if(id===1){
    // Le porteur de brume suit le souffle dans le tuyau de sa paume.
    p.hip=[.014+.019*s,1.158+.012*a,0]
    p.body=[.021+.025*b,.114+.035*a,-.043+.019*a]
    p.head=[.079+.047*a+.124*glance,.014+.049*b-.263*glance,-.043+.033*b-.106*beat]
    p.waist=.196+.024*s
    p.near=[-.324-.019*glance,.566+.015*a+.048*beat,.36-.009*b]
    p.far=[.592+.018*a,-.029+.012*b,.223+.027*s]
    p.np=[-.793,-.71,-.213]
    p.fp=[.927,-.388,-.677]
    p.nr=[.056,.027,.093]
    p.grip=.34+.071*b
    u.thumbs.value.set(.562,.334)
    u.fingersA.value.set(.071,.221,.278,.213)
    u.fingersB.value.set(.345+.119*a,.314+.085*b,.291,.242+.054*s)
  }else if(id===2){
    // Le gant passe près du capteur pendant la lecture du signal.
    p.hip=[.025+.021*s,1.166+.012*b,0]
    p.body=[.017+.017*a,-.094+.044*a,.08+.02*b]
    p.head=[.072+.019*b-.039*beat,.124+.053*s-.287*glance,.139+.021*a+.114*glance]
    p.waist=.238+.036*s
    p.tilt=-.041+.008*s
    p.near=[-.385-.034*glance,.912+.013*a+.044*beat,.265+.026*s]
    p.np=[-.735,-.547,.084]
    p.nr=[.12,.104,-.245]
    p.far=[.484+.017*b,-.048+.025*a,.243-.041*a]
    p.fp=[.721,-.826,-.481]
    p.grip=.337+.052*s
    u.fingersA.value.set(.926,.883,.78-.192*beat,.072+.159*glance)
    u.fingersB.value.set(.542,.517,.433,.36+.029*b)
    u.thumbs.value.set(.337+.226*beat,.436)
  }else{
    // Oni pèse sur ses appuis et serre les deux poings devant son cœur.
    p.hip=[-.034+.011*a,1.124+.013*b-.029*beat,0]
    p.head=[.101+.034*a-.101*beat,.188+.088*b+.154*glance,.025+.016*s-.074*glance]
    p.body=[.037+.021*b-.112*beat,.031+.036*a,.012+.023*b]
    p.waist=.148+.019*s
    p.near=[-.1887-.091*glance,.512+.021*b-.069*beat,.595-.013*a]
    p.far=[.1897+.077*beat,.504+.021*b+.088*beat,.588-.013*a]
    p.np=[-.937,-.419,-.13]
    p.fp=[.946,-.399,-.14]
    p.nr=[-.604+.231*glance,.089,-.024-.372*beat]
    p.fr=[-.617+.161*glance,-.096,.036-.263*beat]
    p.grip=.876+.071*b
    u.fingersA.value.set(.935-.044*b,.949,.94-.106*beat,.953-.272*beat)
    u.fingersB.value.set(.984,.956,.924+.051*b,.951)
    u.thumbs.value.set(.548,.921)
  }
  if(signal.rise>0){
    react(p,id,signal)
    if(id===0||id===1){
      u.fingersB.value.lerp(unfolded,signal.beat*.907)
      u.thumbs.value.y=mix(u.thumbs.value.y,.14,signal.follow)
    }
    if(id===2)u.fingersA.value.z=mix(u.fingersA.value.z,.036,signal.beat)
  }
  for(const key of ['fingersA','fingersB','thumbs']){
    const v=u[key].value
    for(let i=0;i<(key==='thumbs'?2:4);i++){
      v.setComponent(i,(v.getComponent(i)-p.grip)*amount)
    }
  }
  f.pose(amount<1?blend(display(t,id),p,amount):p,t,mix(0,.067*a,amount))
  if(id===1&&amount>.001)claspHose(f,t,p,amount,.067*a*amount,.12*a+.22*glance)
  if(id===2&&amount>.001){
    // L'agrafe externe est portée par le crâne. Ramener le bout de
    // l'index contre elle, indépendamment de la respiration du buste.
    const helmet=f.bones[2],out=clasp.set(-.083,1.741,.147).multiplyScalar(1.335).applyMatrix4(helmet)
    out.x-=.009+.102*glance+.235*signal.beat
    out.z+=.011+.067*glance+.235*signal.follow
    for(let i=0;i<3;i++){
      tip.set(.029,-.193,.056).add(f.bind[5]).applyMatrix4(f.bones[5])
      tip.sub(out).multiplyScalar(-.828*amount)
      p.near[0]+=tip.x;p.near[1]+=tip.y;p.near[2]+=tip.z
      f.pose(amount<1?blend(display(t,id),p,amount):p,t,.067*a*amount)
    }
  }
  f.express(t,reduced)
  if(signal.rise>0){
    const mask=u.expression.value
    mask.x+=.773*signal.light
    mask.y=mix(mask.y,1,signal.beat)
    if(id===2)mask.w+=signal.beat*4.31
    if(id===3)mask.z=mix(mask.z,1.,signal.light)
  }
}
