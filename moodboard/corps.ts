// Deux combattants écrits à la main : NAYA, rapide, et BROK, massif.
import * as T from 'three'
import {Forme,type Anneau,type Poids} from './forme'

export type Qui='naya'|'brok'
export type Joints=(n:string)=>T.Vector3
const poly=(n:number,a:number,b:number,tour=.5):[number,number][]=>Array.from({length:n},(_,i)=>{const t=(i+tour)/n*Math.PI*2;return [Math.cos(t)*a,Math.sin(t)*b]})
/** Coupe du tronc à dix points : devant plat, flancs, dos plat. */
const tronc=(w:number,f:number,b:number,plat=.36):[number,number][]=>{
  const d:[number,number][]=[[plat*w,f],[.84*w,.6*f],[w,-.08*b],[.8*w,-.72*b],[.32*w,-b]]
  return [...d,...[...d].reverse().map(([x,z])=>[-x,z] as [number,number])]
}
const os=(...l:(string|number)[]):Poids=>{const r:Poids=[];for(let i=0;i<l.length;i+=2)r.push([l[i] as string,l[i+1] as number]);return r}

export function corps(qui:Qui,J:Joints):{base:Forme,visage:Forme}{
  const o=new Forme(),visage=new Forme(),lui=qui==='brok'
  const H=J('Hips'),S2=J('Spine2'),L=(a:T.Vector3,b:T.Vector3,t:number)=>a.clone().lerp(b,t)
  const k=lui?1.42:1,z0=H.z
  // ── Tronc ────────────────────────────────────────────────────────
  const Y=(t:number)=>H.y+(J('Neck').y-H.y)*t           // 0 bassin, 1 base du cou
  const T_=(t:number,w:number,f:number,b:number,p:Poids,plat?:number):Anneau=>({c:[0,Y(t),z0],r:tronc(w,f,b,plat),w:p})
  const t:Anneau[]=lui?[
    T_(-.2,.1,.09,.1,os('Hips',1)),T_(-.06,.178,.125,.14,os('Hips',1)),T_(.1,.185,.15,.135,os('Hips',.8,'Spine',.2)),
    T_(.24,.19,.165,.13,os('Spine',.7,'Spine1',.3)),T_(.42,.205,.16,.135,os('Spine1',1)),T_(.58,.245,.165,.15,os('Spine2',.6,'Spine1',.4),.42),
    T_(.74,.27,.175,.165,os('Spine2',1),.46),T_(.88,.25,.12,.165,os('Spine2',1),.4),T_(.99,.15,.07,.13,os('Spine2',.8,'Neck',.2)),T_(1.05,.09,.06,.09,os('Neck',1))
  ]:[
    T_(-.2,.07,.07,.085,os('Hips',1)),T_(-.06,.146,.095,.125,os('Hips',1)),T_(.08,.142,.09,.1,os('Hips',.8,'Spine',.2)),
    T_(.24,.112,.08,.075,os('Spine',.7,'Spine1',.3)),T_(.4,.112,.085,.075,os('Spine1',1)),T_(.54,.132,.1,.09,os('Spine2',.5,'Spine1',.5)),
    T_(.68,.145,.125,.1,os('Spine2',1),.5),T_(.84,.15,.09,.1,os('Spine2',1)),T_(.97,.1,.045,.075,os('Spine2',.8,'Neck',.2)),T_(1.03,.052,.045,.055,os('Neck',1))
  ]
  o.tube(t,(i,c)=>lui?i<2?'pantalon':i===2?'ceinture':'peau':i<2?'pantalon':i===2?'ceinture':i<4?'peau':i<7?'haut':'peau')
  const N=J('Neck'),Te=J('Head')
  o.tube([{c:[0,N.y-.05,N.z],r:poly(8,.054*k*1.02,.056*k),w:os('Neck',1)},{c:[0,L(N,Te,.6).y,L(N,Te,.6).z+.004],r:poly(8,.046*k,.05*k),w:os('Neck',.6,'Head',.4)},{c:[0,Te.y+.035,Te.z],r:poly(8,.044*k,.048*k),w:os('Head',1)}],'peau')
  if(lui){
    // Pectoraux, grand dorsal et trapèzes : des volumes posés, pas une texture.
    o.deux(()=>{
      const p=os('Spine2',1),y=Y(.76)
      o.tube([{axe:'z',c:[.105,y,z0+.1],r:poly(6,.112,.082,0),w:p},{axe:'z',c:[.1,y-.005,z0+.178],r:poly(6,.095,.066,0),w:p},{axe:'z',c:[.092,y-.012,z0+.205],r:poly(6,.05,.03,0),w:p}],'peau')
      const c=J('LeftArm')
      o.tube([{axe:'x',c:[.03,Y(1.03),z0-.03],r:poly(6,.05,.07),w:os('Spine2',.6,'Neck',.4)},{axe:'x',c:[.12,Y(.97),z0-.03],r:poly(6,.055,.075),w:os('Spine2',.8,'LeftShoulder',.2)},{axe:'x',c:[c.x,c.y+.05,c.z],r:poly(6,.03,.05),w:os('LeftShoulder',1)}],'peau')
      for(let i=0;i<3;i++)o.boite(new T.Vector3(.046,Y(.5-.13*i),z0+.135),new T.Vector3(.046,Y(.5-.13*i),z0+.178-.004*i),.043,.03,.032,.02,os(i===0?'Spine1':'Spine',1),'peau')
    })
    // Ceinture de champion.
    const b=os('Hips',.8,'Spine',.2)
    o.tube([{c:[0,Y(.02),z0],r:tronc(.198,.155,.152),w:b},{c:[0,Y(.21),z0],r:tronc(.202,.172,.146),w:b}],'ceinture')
    o.tube([{axe:'z',c:[0,Y(.115),z0+.15],r:poly(6,.1,.075,0),w:b},{axe:'z',c:[0,Y(.115),z0+.2],r:poly(6,.082,.06,0),w:b}],'metal')
    o.tube([{axe:'z',c:[0,Y(.115),z0+.19],r:poly(4,.045,.045,0),w:b},{axe:'z',c:[0,Y(.115),z0+.215],r:poly(4,.03,.03,0),w:b}],'accent')
  }else{
    // Blouson court ouvert, col relevé, doublure visible.
    const p=os('Spine2',1),q=os('Spine2',.6,'Spine1',.4)
    const j=[T_(.47,.158,.118,.11,q),T_(.52,.166,.125,.12,q),T_(.7,.172,.142,.125,p,.5),T_(.87,.165,.1,.118,p),T_(.98,.12,.066,.1,p)]
    o.tube(j,(i,c)=>c===9?null:i===0?'bord':'veste',[false,false])
    o.tube([T_(.52,.158,.117,.112,q),T_(.7,.164,.134,.117,p,.5),T_(.87,.157,.092,.11,p),T_(.98,.112,.058,.092,p)].map(a=>({...a,r:[...a.r].reverse()})),(i,c)=>c===9?null:'doublure',[false,false]) 
    o.tube([T_(.95,.118,.07,.1,p),T_(1.12,.128,.088,.112,os('Spine2',.7,'Neck',.3))],(i,c)=>c===9||c===0||c===8?null:'bord',[false,false])
    o.tube([T_(.95,.112,.064,.094,p),T_(1.12,.12,.08,.104,os('Spine2',.7,'Neck',.3))],(i,c)=>c===9||c===0||c===8?null:'doublure',[false,false])
    // Ceinture de tissu nouée, pan qui flotte.
    const b=os('Hips',.9,'Spine',.1)
    o.tube([{c:[0,Y(.0),z0],r:tronc(.152,.102,.122),w:b},{c:[0,Y(.13),z0],r:tronc(.14,.1,.1),w:b}],'accent')
    const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
    o.boite(v(.1,Y(.05),z0+.1),v(.13,Y(.05),z0+.125),.03,.03,.022,.022,b,'accent')
    o.boite(v(.12,Y(.03),z0+.115),v(.17,Y(-.28),z0+.12),.034,.008,.05,.008,b,'accent',v(0,0,1))
    o.boite(v(.17,Y(-.28),z0+.12),v(.2,Y(-.6),z0+.06),.05,.008,.03,.006,os('Hips',.5,'LeftUpLeg',.5),'accent',v(0,0,1))
  }
  // ── Bras ─────────────────────────────────────────────────────────
  o.deux(()=>{
    const A=J('LeftArm'),E=J('LeftForeArm'),P=J('LeftHand')
    const br=(t:number,a:number,b:number,w:Poids,dy=0,dz=0):Anneau=>{const c=L(A,E,t);return {axe:'x',c:[c.x,c.y+dy,c.z+dz],r:poly(lui?8:6,a,b),w}}
    const av=(t:number,a:number,b:number,w:Poids):Anneau=>{const c=L(E,P,t);return {axe:'x',c:[c.x,c.y,c.z],r:poly(lui?8:6,a,b),w}}
    const m=lui?1.75:1
    o.tube([
      br(-.22,.052*m,.05*m,os('LeftShoulder',.8,'Spine2',.2),-.008),br(.02,.07*m,.066*m,os('LeftArm',.7,'LeftShoulder',.3)),br(.24,.068*m,.066*m,os('LeftArmTwist1',1)),
      br(.48,.052*m,.056*m,os('LeftArmTwist2',1),.004,.004),br(.7,.047*m,.05*m,os('LeftArmTwist3',1)),br(.93,.039*m,.041*m,os('LeftArmTwist3',.6,'LeftForeArm',.4)),
      av(.06,.041*m,.043*m,os('LeftForeArm',.8,'LeftArmTwist3',.2)),av(.28,.05*m,.05*m,os('LeftForeArmTwist1',1)),av(.62,.04*m,.041*m,os('LeftForeArmTwist2',1)),av(.98,.028*m,.031*m,os('LeftForeArmTwist3',1))
    ],(i)=>!lui&&i>7?'bande':'peau')
    if(!lui){
      o.tube([br(-.25,.07,.072,os('LeftShoulder',.7,'Spine2',.3)),br(.04,.09,.086,os('LeftArm',.7,'LeftShoulder',.3)),br(.3,.086,.084,os('LeftArmTwist1',1)),br(.62,.078,.078,os('LeftArmTwist2',.5,'LeftArmTwist3',.5)),br(.74,.084,.084,os('LeftArmTwist3',1))],i=>i===3?'bord':'veste',[true,true])
      // Bandes de boxe en trois tours.
      for(let i=0;i<3;i++)o.tube([av(.5+i*.17,.046-.004*i,.047-.004*i,os('LeftForeArmTwist'+(i<1?2:3),1)),av(.64+i*.17,.044-.004*i,.045-.004*i,os('LeftForeArmTwist'+(i<1?2:3),1))],i%2?'bande2':'bande')
    }else{
      // Gantelets de forge.
      o.tube([av(.3,.098,.098,os('LeftForeArmTwist1',1)),av(.4,.112,.112,os('LeftForeArmTwist2',1)),av(.92,.082,.084,os('LeftForeArmTwist3',1)),av(1.04,.07,.074,os('LeftHand',1))],i=>i===0?'accent':'metal')
    }
    // Main : paume et doigts, chaque phalange suit son os.
    const g=lui?1.62:1.24,ma=lui?'metal':'bande',D=lui?'metal':'peau'
    const M1=J('LeftHandMiddle1'),pw=os('LeftHand',1)
    const paume=(x:number,h:number,l:number,z:number):Anneau=>({axe:'x',c:[x,P.y,z],r:[[h,l],[h,-l],[-h,-l],[-h,l]],w:pw})
    o.tube([paume(P.x-.012,.02*g,.028*g,P.z),paume(L(P,M1,.45).x,.022*g,.042*g,P.z),paume(M1.x+.004,.018*g,.049*g,M1.z-.014)],ma)
    for(const n of ['Index','Middle','Ring','Pinky','Thumb'])for(let i=1;i<4;i++){
      const a=J(`LeftHand${n}${i}`),b=J(`LeftHand${n}${i+1}`),r=(n==='Pinky'?.0105:n==='Thumb'?.0145:.0125)*g*(1-.05*i),x=b.clone().sub(a).multiplyScalar(.1)
      o.boite(a.clone().sub(x),b.clone().add(x),r*1.02,r*1.05,r*.95,r*.98,os(`LeftHand${n}${i}`,1),i===1&&n!=='Thumb'?ma:D)
    }
    if(lui&&true){const c=A;o.tube([{axe:'x',c:[c.x-.03,c.y+.02,c.z],r:poly(6,.13,.125),w:os('LeftArm',.6,'LeftShoulder',.4)},{axe:'x',c:[c.x+.06,c.y+.03,c.z],r:poly(6,.125,.12),w:os('LeftArm',1)},{axe:'x',c:[c.x+.1,c.y+.02,c.z],r:poly(6,.09,.09),w:os('LeftArm',1)}],i=>i===0?'metal':'accent')}
  })
  // ── Jambes ───────────────────────────────────────────────────────
  o.deux(()=>{
    const A=J('LeftUpLeg'),G=J('LeftLeg'),C=J('LeftFoot'),B=J('LeftToeBase')
    const cu=(t:number,a:number,b:number,w:Poids,dz=0):Anneau=>{const c=L(A,G,t);return {c:[c.x,c.y,c.z+dz],r:poly(8,a,b),w}}
    const mo=(t:number,a:number,b:number,w:Poids,dz=0):Anneau=>{const c=L(G,C,t);return {c:[c.x,c.y,c.z+dz],r:poly(8,a,b),w}}
    const m=lui?1.3:1
    o.tube([cu(-.12,.075*m,.1*m,os('Hips',.8,'LeftUpLeg',.2)),cu(.08,.098*m,.118*m,os('LeftUpLeg',.6,'Hips',.4)),cu(.3,.105*m,.112*m,os('LeftUpLegTwist1',1)),cu(.6,.1*m,.1*m,os('LeftUpLegTwist2',1)),
      cu(.9,.084*m,.088*m,os('LeftUpLegTwist3',.7,'LeftLeg',.3),.006),mo(.08,.082*m,.086*m,os('LeftLeg',.75,'LeftUpLegTwist3',.25),.006),mo(.3,.092*m,.096*m,os('LeftLeg',1),-.008),mo(lui?.52:.62,.098*m,.102*m,os('LeftLeg',1),-.008),mo(lui?.6:.76,.06*m,.066*m,os('LeftLeg',1))],i=>i===7?'bord2':'pantalon')
    if(!lui)o.tube([cu(.3,.02,.05,os('LeftUpLegTwist1',1)),cu(.62,.02,.055,os('LeftUpLegTwist2',1))].map(a=>({...a,c:[a.c[0]+.1,a.c[1],a.c[2]]})),'veste')
    if(lui){const c=L(G,C,.02);o.tube([{axe:'z',c:[c.x,c.y,c.z+.07],r:poly(6,.085,.1,0),w:os('LeftLeg',.8,'LeftUpLegTwist3',.2)},{axe:'z',c:[c.x,c.y,c.z+.135],r:poly(6,.05,.065,0),w:os('LeftLeg',.8,'LeftUpLegTwist3',.2)}],'metal')}
    if(!lui)o.tube([mo(.6,.045,.05,os('LeftLeg',1)),mo(.98,.036,.04,os('LeftLeg',.6,'LeftFoot',.4))],'peau')
    // Chaussure montante, semelle épaisse.
    const h=lui?1.42:1.14,F=os('LeftFoot',1),O=os('LeftToeBase',1),MI=os('LeftFoot',.5,'LeftToeBase',.5)
    const X=(z:number)=>C.x+(B.x-C.x)*(z-C.z)/(B.z-C.z)
    const pied=(z:number,l:number,bas:number,haut:number,w:Poids,ch=.62):Anneau=>({axe:'z',c:[X(C.z+z*h),0,C.z+z*h],r:[[l*h,bas],[l*h,bas+(haut-bas)*.5],[l*h*ch,haut],[-l*h*ch,haut],[-l*h,bas+(haut-bas)*.5],[-l*h,bas]],w})
    const s=.03*h
    o.tube([pied(-.085,.03,s,.08*h,F),pied(-.055,.042,s,.12*h,F),pied(0,.043,s,.13*h,F),pied(.055,.046,s,.1*h,F),pied(.115,.052,s,.078*h,MI),pied(.175,.05,s,.066*h,O),pied(.225,.032,s,.045*h,O)],(i,c)=>c===2&&i>1&&i<4?'lacet':i>3?'bout':'chaussure')
    o.tube([pied(-.095,.036,0,s*1.2,F,1),pied(-.05,.049,0,s*1.2,F,1),pied(.05,.049,0,s*1.1,F,1),pied(.12,.058,0,s*1.1,MI,1),pied(.185,.055,s*.1,s*1.1,O,1),pied(.238,.036,s*.4,s*1.2,O,1)],'semelle')
    const bo=(t:number,a:number,w:Poids):Anneau=>{const c=L(G,C,t);return {c:[c.x,c.y,c.z],r:poly(8,a,a*1.12),w}}
    o.tube(lui?[bo(1.05,.066,F),bo(.86,.07,os('LeftFoot',.5,'LeftLeg',.5)),bo(.66,.092,os('LeftLeg',1)),bo(.58,.102,os('LeftLeg',1)),bo(.53,.1,os('LeftLeg',1))]:[bo(1.04,.047,F),bo(.86,.05,os('LeftFoot',.5,'LeftLeg',.5)),bo(.79,.056,os('LeftLeg',.8,'LeftFoot',.2))],i=>i===(lui?3:1)?'bord2':'chaussure')
  })
  tete(o,visage,qui,J)
  return {base:o,visage}
}

function tete(o:Forme,d:Forme,qui:Qui,J:Joints){
  const lui=qui==='brok',Te=J('Head'),w=os('Head',1),e=(J('HeadTop_End').y-Te.y)/.25
  const z0=Te.z+.012,y0=Te.y
  const R=(y:number,l:number,f:number,b:number,plat=.4):Anneau=>({c:[0,y0+y*e,z0],r:tronc(l*e,f*e,b*e,plat),w})
  const g=lui?1.12:1
  const an=[R(-.018,.022*g,.062,-.02,.7),R(.006,(lui?.06:.044)*g,.072,.03,.45),R(.034,.062*g,.075,.066,.42),R(.062,.07*g,.074,.092,.4),R(.09,.076*g,.071,.106,.38),R(.114,.075*g,.06,.112,.4),R(.14,.078*g,.073,.115,.42),R(.18,.077*g,.066,.114,.42),R(.22,.062*g,.04,.09,.42),R(.243,.03*g,.012,.05,.42)]
  o.tube(an,'peau')
  const V=(x:number,y:number,z:number)=>o.v(x*e,y0+y*e,z0+z*e,w)
  // Nez en trois plans.
  {const l=lui?.019:.0125,p=lui?.112:.098,a=V(-.006,.128,.066),b=V(.006,.128,.066),c=V(-l,.054,.07),f=V(l,.054,.07),t=V(-.004,.064,p),u=V(.004,.064,p),s=V(0,.05,p-.016)
    o.face('peau',a,t,u,b);o.face('peau',a,c,t);o.face('peau',b,u,f);o.face('peau',c,s,t);o.face('peau',t,s,u);o.face('peau',u,s,f)}
  o.deux(()=>{o.boite(new T.Vector3(.072*g*e,y0+.092*e,z0-.02*e),new T.Vector3(.092*g*e,y0+.1*e,z0-.034*e),.02*e,.03*e,.014*e,.024*e,w,'peau')})
  // Regard et bouche : aplats découpés, plaqués ensuite sur le visage.
  const D=(m:string,pts:[number,number][])=>d.face(m,...pts.map(([x,y])=>d.v(x*e,y0+y*e,z0+.2,w)))
  for(const c of [1,-1]){
    const q=(l:[number,number][]):[number,number][]=>c>0?l.map(([x,y])=>[x*g,y] as [number,number]):l.map(([x,y])=>[-x*g,y] as [number,number]).reverse()
    D('blanc',q([[.013,.099],[.03,.096],[.05,.104],[.047,.119],[.028,.12],[.014,.111]].reverse() as [number,number][]))
    D('iris',q([[.023,.097],[.036,.098],[.037,.119],[.024,.119]].reverse() as [number,number][]))
    D('trait',q([[.01,.112],[.028,.119],[.049,.117],[.057,.124],[.03,.128],[.011,.12]].reverse() as [number,number][]))
    D('sourcil',q((lui?[[.006,.126],[.03,.133],[.064,.15],[.06,.162],[.028,.15],[.006,.143]]:[[.01,.132],[.034,.142],[.06,.144],[.062,.15],[.033,.153],[.01,.142]]).reverse() as [number,number][]))
  }
  if(!lui)D('levre',[[-.018,.03],[0,.026],[.018,.03],[.008,.038],[0,.036],[-.008,.038]].reverse().reverse() as [number,number][])
  const v3=(x:number,y:number,z:number)=>new T.Vector3(x*e,y0+y*e,z0+z*e)
  /** Mèche : lame à section losange qui s'affine. */
  const meche=(p:T.Vector3[],l:number[],ep:number[],m='cheveux')=>{
    const r:number[][]=[]
    p.forEach((c,i)=>{
      const t=(p[i+1]??c).clone().sub(p[i-1]??c).normalize(),n=c.clone().sub(v3(0,.1,-.02)).normalize(),x=t.clone().cross(n).normalize(),y=x.clone().cross(t)
      r.push([[1,0],[0,1],[-1,0],[0,-1]].map(([a,b])=>{const q=c.clone().addScaledVector(x,a*l[i]*e).addScaledVector(y,b*ep[i]*e);return o.v(q.x,q.y,q.z,w)}))
    })
    for(let i=0;i<r.length-1;i++)for(let k=0;k<4;k++){const j=(k+1)%4;o.face(m,r[i][k],r[i][j],r[i+1][j],r[i+1][k])}
    o.face(m,...[...r[0]].reverse());o.face(m,...r[r.length-1])
  }
  if(lui){
    // Barbe taillée en bloc, moustache, crête tressée.
    const b=[R(-.1,.018,.075,-.045,.6),R(-.06,.046,.1,-.02,.5),R(-.012,.074,.1,.03,.46),R(.03,.084,.09,.045,.42),R(.07,.088,.03,.05,.4)]
    o.tube(b,'barbe')
    meche([v3(0,.052,.098),v3(.036,.04,.098),v3(.064,.008,.078)],[.014,.016,.004],[.012,.013,.004],'barbe2');meche([v3(0,.052,.098),v3(-.036,.04,.098),v3(-.064,.008,.078)],[.014,.016,.004],[.012,.013,.004],'barbe2')
    o.boite(v3(0,-.1,.066),v3(0,-.125,.066),.02*e,.02*e,.02*e,.02*e,w,'metal',new T.Vector3(0,0,1))
    meche([v3(0,.18,.07),v3(0,.245,.045),v3(0,.265,-.03),v3(0,.225,-.1),v3(0,.13,-.128),v3(0,.03,-.125)],[.016,.03,.034,.034,.03,.01],[.03,.05,.055,.05,.036,.012],'barbe')
  }else{
    // Calotte, frange en lames, queue haute.
    o.tube([R(.075,.083,-.03,.116,.4),R(.13,.09,-.005,.13,.4),R(.165,.092,.066,.13,.44),R(.215,.08,.058,.112,.44),R(.256,.04,.02,.066,.44)],'cheveux')
    const f:[number,number,number,number][]=[[-.056,.095,.064,.022],[-.03,.118,.088,.024],[.004,.13,.095,.022],[.038,.112,.09,.026],[.066,.08,.06,.02]]
    for(const [x,y,z,l] of f)meche([v3(x*.45,.236,.04),v3(x*.95,.19,.084),v3(x*1.12+.006,y,z)],[l*.8,l,.003],[.012,.014,.003])
    for(const c of [1,-1])meche([v3(c*.078,.17,.03),v3(c*.088,.09,.03),v3(c*.08,.004,.036)],[.018,.02,.003],[.01,.012,.003])
    o.boite(v3(0,.225,-.1),v3(0,.25,-.14),.026*e,.026*e,.024*e,.024*e,w,'accent')
    meche([v3(0,.236,-.12),v3(0,.285,-.185),v3(0,.25,-.29),v3(.0,.14,-.37),v3(0,.05,-.45),v3(0,.01,-.54)],[.02,.05,.066,.06,.04,.004],[.018,.045,.056,.05,.032,.004])
    meche([v3(.02,.24,-.13),v3(.05,.25,-.22),v3(.05,.13,-.29),v3(.03,.02,-.33)],[.02,.036,.036,.004],[.016,.03,.03,.004])
  }
}
