// Un enchaînement filmé dans la scène de jeu : direct, croisé, coup de pied, avec
// arrêt sur image au contact, recul de l'adversaire et éclat d'impact. Et un tour complet.
import * as T from 'three'
import {Perso} from './rendu'
import {Scene,DOUBLE} from './scene'
import {dessin,etoile,hasard} from '../moodboard/outils'

const q=(window as any).demande as {film:'combo'|'tour',w:number,h:number}
const rad=Math.PI/180,X0=-.62,ANGLE=66
// geste, première image, dernière image, image du contact, arrêt, membre qui touche, recul
const SUITE=[['garde',4,20,0,0,'',0],['jab',0,9,4,5,'LeftHandMiddle1',.05],['cross',0,11,5,7,'RightHandMiddle1',.10],['kick',0,29,10,11,'RightToeBase',.34],['garde',0,22,0,0,'',0]] as const
type Instant={g:string,i:number,t:number,debut:number}
const temps:Instant[]=[],coups:{t:number,arret:number,os:string,recul:number}[]=[]
for(const [g,a,b,c,stop,os,recul] of SUITE){const d=temps.length;for(let i=a;i<=b;i++){temps.push({g,i,t:temps.length,debut:d});if(stop&&i===c){coups.push({t:temps.length-1,arret:stop,os,recul});for(let k=0;k<stop;k++)temps.push({g,i:c,t:temps.length,debut:d})}}}
function eclat(fort:number){
  const h=hasard(4+fort),g=new T.Group(),e=dessin(2.4,2.4,420,c=>{etoile(c,1.2,1.2,1.1,.2,9,'#c42f3f',h,.2);etoile(c,1.2,1.2,.95,.19,9,'#ff7a2e',h,.2);etoile(c,1.2,1.2,.7,.17,9,'#ffd34a',h,.2);etoile(c,1.2,1.2,.4,.13,8,'#fff9e8',h,.4)})
  e.position.z=-.3;g.add(e);const f=dessin(1.2,1.2,420,c=>{etoile(c,.6,.6,.34,.07,8,'#ffd34a',h,.3);etoile(c,.6,.6,.26,.06,8,'#fff9e8',h,.3)});f.position.z=.55;g.add(f);f.renderOrder=50;(f.material as T.Material).depthTest=false
  for(let i=0;i<14+fort*4;i++){const a=(h()-.5)*2.6,r=.4+h()*.5,s=dessin(.3,.1,300,c=>{c.fillStyle=['#ffd34a','#fff9e8','#ff7a2e'][i%3];c.beginPath();c.moveTo(0,.05);c.quadraticCurveTo(.2,0,.3,.05);c.quadraticCurveTo(.2,.1,0,.05);c.fill()});s.position.set(Math.cos(a)*r,Math.sin(a)*r,.3);s.rotation.z=a;s.scale.setScalar(.5+h()*.7);s.userData.v=new T.Vector3(Math.cos(a),Math.sin(a),0).multiplyScalar(.035+h()*.03);g.add(s)}
  g.visible=false;return g
}
// Plie un os autour d'un axe du monde, par-dessus le geste.
const Zm=new T.Vector3(0,0,1),Ym=new T.Vector3(0,1,0)
function plier(o:Perso,n:string,axe:T.Vector3,a:number){const b=o.os.get(n)!,q=b.parent!.getWorldQuaternion(new T.Quaternion()),r=new T.Quaternion().setFromAxisAngle(axe,a);b.quaternion.premultiply(q.clone().invert().multiply(r).multiply(q));b.updateMatrixWorld(true)}
/** Réaction : 0 et 1, la tête part en arrière et tourne ; 2, le corps se plie sur le coup de pied. */
function encaisser(o:Perso,k:number,age:number){
  const m=k===2,e=Math.min(1,(age+1)/(m?4:2))*Math.exp(-Math.max(0,age-[7,9,22][k])/(m?9:6)),f=[.75,1.15,1][k]*e
  if(m){for(const [n,a] of [['Spine',.34],['Spine1',.30],['Spine2',.18],['Neck',.18],['Head',.12],['LeftArm',.35],['RightArm',.45]] as const)plier(o,n,Zm,a*f)}
  else{for(const [n,a] of [['Spine',-.10],['Spine1',-.12],['Spine2',-.12],['Neck',-.22],['Head',-.32]] as const)plier(o,n,Zm,a*f);plier(o,'Head',Ym,(k?-.55:.35)*f)}
}
;(async()=>{
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(q.w,q.h);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.NoToneMapping
  const S=new Scene(q.film==='tour'?'heros':'match'),as=q.w/q.h,p=await Perso.charger('/perso.glb');S.scene.add(p.root)
  const caler=(o:Perso,x:number,ry:number,m:boolean)=>{o.root.rotation.y=ry*rad;o.root.scale.x=m?-1:1;o.root.updateMatrixWorld(true);const h=o.root.position;h.x=x;h.z=0;o.root.updateMatrixWorld(true)}
  const appuis=(l:Perso[])=>{let i=0;for(const o of l)for(const n of ['LeftFoot','LeftToeBase','RightFoot','RightToeBase']){const v=o.lieu(n);v.y=Math.max(0,v.y-(n.endsWith('Foot')?.13:.05));S.pieds.value[i++].copy(v)}}
  document.body.style.margin='0';document.body.append(r.domElement)
  if(q.film==='tour'){
    S.viser(as,0,.95,2.12,1.2);(window as any).duree=120
    ;(window as any).image=async(n:number)=>{await p.poser('garde',(n*.5)%40);p.visage(n>84?'sourire':'calme');caler(p,0,20+n*3,false);const h=p.lieu('Hips');p.root.position.x-=h.x;p.root.position.z-=h.z;p.root.updateMatrixWorld(true);p.secouer(n?1/30:0);appuis([p]);r.render(S.scene,S.camera)}
  }else{
    const d=await Perso.charger('/perso.glb',DOUBLE);S.scene.add(d.root)
    // Le fondu entre deux gestes : on part de la pose où l'on était.
    const etat=(o:Perso)=>new Map([...o.os].map(([k,b])=>[k,b.quaternion.clone()])),fondre=(o:Perso,de:Map<string,T.Quaternion>,k:number)=>{for(const [n,b] of o.os)b.quaternion.copy(de.get(n)!.clone().slerp(b.quaternion,k));o.root.updateMatrixWorld(true)}
    // Distance réglée sur le premier contact, puis l'adversaire recule à chaque coup.
    const pts:T.Vector3[]=[];for(const c of coups){const t=temps[c.t];await p.poser(t.g,t.i);caler(p,X0,ANGLE,true);pts.push(p.lieu(c.os))}
    await d.poser('hit',2);caler(d,0,-ANGLE,false);const tete=d.lieu('Head').x,B0=pts[0].x-tete+.1
    const xb:number[]=[];{let x=B0;for(const [i,c] of coups.entries()){const besoin=i===2?pts[2].x-d.lieu('Spine1').x+.16:pts[i].x-tete+.1;xb.push(i?Math.max(x,besoin):besoin);x=xb[i]+c.recul}}
    const fx=coups.map((c,i)=>{const e=eclat(i);e.position.copy(pts[i]);e.scale.setScalar([.42,.52,.66][i]);S.scene.add(e);return e})
    let prec={p:'',d:''},dep=etat(p),ded=etat(d),dt=0
    ;(window as any).duree=temps.length
    ;(window as any).image=async(n:number)=>{
      const t=temps[n];if(prec.p!==t.g&&n){dep=etat(p)};prec.p=t.g
      await p.poser(t.g,t.i);if(n!==t.debut||n)fondre(p,dep,Math.min(1,t.debut?(n-t.debut+1)/(t.g==='garde'?9:3):1));caler(p,X0,ANGLE,true)
      let k=-1;coups.forEach((c,i)=>{if(n>=c.t)k=i})
      const c=coups[k],age=c?n-c.t:0,g=c&&age<c.arret+20?'hit'+k:'garde';if(g!==prec.d){if(n)ded=etat(d);dt=n;prec.d=g}
      if(g==='garde')await d.poser('garde',(n+14)%40);else await d.poser('hit',Math.max(1.5,Math.min(17,age-c.arret+1.5)))
      fondre(d,ded,n?Math.min(1,(n-dt+1)/(g==='garde'?10:2)):1)
      if(c)encaisser(d,k,age)
      let x=k<0?xb[0]:xb[k];if(c&&age>c.arret){const cible=k+1<coups.length?Math.max(xb[k]+c.recul,xb[k+1]):xb[k]+c.recul,u=Math.min(1,(age-c.arret)/(k===2?18:7));x+=(cible-xb[k])*(1-(1-u)**3)}
      if(c&&age<=c.arret)x+=(age%2?1:-1)*[.006,.009,.018][k]*(1-age/(c.arret+1));caler(d,x,-ANGLE,false)
      fx.forEach((e,i)=>{const a=n-coups[i].t,s=coups[i].arret;e.visible=a>=0&&a<s+5;if(!e.visible)return;const b=[.42,.52,.66][i],z=a<2?.75+.2*a:a<s?1.12:1.12-.22*(a-s);e.scale.setScalar(b*Math.max(.01,z));for(const m of e.children)if(m.userData.v){m.userData.o??=m.position.clone();m.position.copy(m.userData.o).addScaledVector(m.userData.v,a*1.4)}})
      const sec=c&&age<8?[.004,.007,.02][k]*(1-age/8):0,av=Math.min(1,Math.max(0,(n-18)/24)),mil=.12;S.viser(as,mil+Math.sin(age*2.4)*sec,1.17+Math.cos(age*3.1)*sec,3.0-.55*av*av*(3-2*av),1.3);p.visage(t.g==='garde'&&k===2?'sourire':t.g==='garde'||n-t.debut<2?'calme':'effort');d.visage(c&&age<[22,24,46][k]?'douleur':'calme')
      const dt_=n?(c&&age<=c.arret?1/300:1/60):0;p.secouer(dt_);d.secouer(dt_);appuis([p,d]);r.render(S.scene,S.camera)
    }
  }
  await (window as any).image(0);(window as any).fini=true
})()
