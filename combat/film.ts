// Le combo de démonstration, image par image : direct, croisé, crochet, coup de pied,
// uppercut qui envoie en l'air, puis coup spécial. Piloté par film.mjs.
import * as T from 'three'
import {Scene} from '../perso/scene'
import {reglages} from '../perso/rendu'
import {Combattant,eclair} from './peint'
import {Eclat,Onde,Trainee,Gerbe,Bouffee,Souffle,Voile,Sortie,BRAISE,LEGER,type Encres} from './effets'

const q=(window as any).demande as {w:number,h:number,source:boolean,carteA:boolean,carteB:boolean,liste:number[]}
const rad=Math.PI/180,ANGLE=62,WIN=-14,X0=-.75,V=(x:number,y:number,z=0)=>new T.Vector3(x,y,z)
const lisse=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)},mix=(a:number,b:number,t:number)=>a+(b-a)*t
type Coup={arret:number,os:string,cible:string,recul:number,encres:Encres,taille:number,angle:number,sens:T.Vector3,lourd:number}
type Geste={clip:string,de:number,a:number,contact?:number,coup?:Coup,vitesse?:number,avance?:number}
const S:Geste[]=[
  {clip:'garde',de:0,a:22},
  {clip:'jab',de:0,a:8,contact:4,coup:{arret:6,os:'LeftHandMiddle1',cible:'Head',recul:.05,encres:LEGER,taille:.42,angle:.1,sens:V(1,.1),lourd:.25}},
  {clip:'cross',de:0,a:10,contact:5,coup:{arret:8,os:'RightHandMiddle1',cible:'Head',recul:.09,encres:LEGER,taille:.55,angle:-.12,sens:V(1,0),lourd:.45}},
  {clip:'hook',de:1,a:13,contact:7,coup:{arret:9,os:'LeftHandMiddle1',cible:'Head',recul:.10,encres:BRAISE,taille:.66,angle:.5,sens:V(.8,.1,-.6),lourd:.6}},
  {clip:'kick',de:1,a:22,contact:10,coup:{arret:12,os:'RightToeBase',cible:'Spine1',recul:.30,encres:BRAISE,taille:.85,angle:.05,sens:V(1,.12),lourd:.85}},
  {clip:'dash',de:0,a:9,avance:.30},
  {clip:'uppercut',de:0,a:19,contact:7,coup:{arret:16,os:'RightHandMiddle1',cible:'Head',recul:.35,encres:BRAISE,taille:.92,angle:1.35,sens:V(.35,1),lourd:1}},
  {clip:'super',de:0,a:43,contact:23,coup:{arret:22,os:'RightHandMiddle1',cible:'Hips',recul:3.2,encres:BRAISE,taille:1.7,angle:.05,sens:V(1,.15),lourd:2}},
  {clip:'win',de:0,a:78},
]
// ── Table des images : à l'image n du film, quel geste, quelle image du geste ──
type Image={g:number,i:number,gele:boolean,ag:number}
const T0:Image[]=[],touche:{n:number,g:number}[]=[];let fige=0
S.forEach((s,g)=>{let x=s.de,ag=0;while(x<=s.a){
  const dep=T0.length;T0.push({g,i:x,gele:false,ag});
  if(s.coup&&x===s.contact){touche.push({n:dep,g});for(let k=0;k<s.coup.arret;k++)T0.push({g,i:x,gele:true,ag})}
  // La charge du spécial tient la pose un instant ; le coup final revient au ralenti.
  if(s.clip==='super'&&(x===5))for(let k=0;k<26;k++){T0.push({g,i:x,gele:true,ag});fige=T0.length}
  const lent=s.clip==='super'&&x>23&&x<30?.34:1;x=Math.round((x+lent)*100)/100;ag++}})
const deb=S.map((_,g)=>T0.findIndex(t=>t.g===g)),FIN=T0.length,SUP=S.findIndex(s=>s.clip==='super'),UP=S.findIndex(s=>s.clip==='uppercut'),CHARGE=T0.findIndex((t,n)=>t.g===SUP&&T0[n+1]?.gele)
;(async()=>{
  const r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(q.w,q.h);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.NoToneMapping;document.body.style.margin='0';document.body.append(r.domElement)
  const sc=new Scene('match'),as=q.w/q.h,W=sc.scene,K=sc.camera,o=q.source?{source:'/source.glb'}:{};reglages.contour.value=.0024
  const A=await Combattant.charger('/perso.glb',{...o,...(q.carteA?{carte:'/carteA.png'}:{})}),B=await Combattant.charger('/perso.glb',{...o,...(q.carteB?{carte:'/carteB.png'}:{})});W.add(A.root,B.root);const voile=new Voile(),sortie=new Sortie(r,q.w,q.h);W.add(voile.o)
  // A est vue de miroir : elle montre sa poitrine à la caméra, comme dans un jeu de combat.
  const caler=(o:Combattant,x:number,y:number,ry:number,m:boolean,rz=0)=>{const s=o.root,b=s.position.y;s.position.set(0,b,0);s.rotation.set(0,ry*rad,0);s.scale.x=m?-1:1;if(rz){s.updateMatrixWorld(true);const h=o.lieu('Hips');s.applyMatrix4(new T.Matrix4().makeTranslation(h.x,h.y,0).multiply(new T.Matrix4().makeRotationZ(rz)).multiply(new T.Matrix4().makeTranslation(-h.x,-h.y,0)))}s.position.x+=x;s.position.y+=y;s.updateMatrixWorld(true)}
  const etat=(o:Combattant)=>new Map([...o.os].map(([k,b])=>[k,b.quaternion.clone()])),fondre=(o:Combattant,de:Map<string,T.Quaternion>,k:number)=>{if(k>=1)return;for(const [n,b] of o.os)b.quaternion.copy(de.get(n)!.clone().slerp(b.quaternion,k));o.root.updateMatrixWorld(true)}
  const Z=V(0,0,1),Y=V(0,1,0),plier=(o:Combattant,n:string,axe:T.Vector3,a:number)=>{const b=o.os.get(n)!,q=b.parent!.getWorldQuaternion(new T.Quaternion()),t=new T.Quaternion().setFromAxisAngle(axe,a);b.quaternion.premultiply(q.clone().invert().multiply(t).multiply(q));b.updateMatrixWorld(true)}
  // ── Mise en place : où tombent les coups, où se tient l'adversaire ──
  const xA=S.map(()=>X0);{let x=X0;S.forEach((s,g)=>{xA[g]=x;x+=s.avance??0})}
  const pts:T.Vector3[]=[];for(const t of touche){const s=S[t.g];await A.poser(s.clip,s.contact!);caler(A,xA[t.g],0,ANGLE,true);pts.push(A.lieu(s.coup!.os))}
  await B.poser('garde',0);caler(B,0,0,-ANGLE,false);const dec=new Map(['Head','Spine1','Hips'].map(n=>[n,B.lieu(n).x]))
  const xB:number[]=[];touche.forEach((t,k)=>{const c=S[t.g].coup!,besoin=pts[k].x-dec.get(c.cible)!+(c.cible==='Head'?-.01:.06);xB.push(k?Math.max(besoin,xB[k-1]+S[touche[k-1].g].coup!.recul*(k===touche.length-1?0:1)):besoin)})
  // La course avant l'uppercut couvre exactement ce que le coup de pied a repoussé.
  {const k=touche.findIndex(t=>t.g===UP),d=xB[k]-(pts[k].x-dec.get('Head')!-.02);for(let g=UP;g<S.length;g++)xA[g]+=d;S[UP-1].avance=(S[UP-1].avance??0)+d;for(let i=k;i<pts.length;i++)pts[i].x+=d}
  // ── Les effets, tous préparés d'avance ──
  const fx:{n:number,m:(age:number)=>void}[]=[],suivre=(n:number,e:{o:T.Object3D,maj:(a:number,k:T.Camera)=>void},gel=0)=>{W.add(e.o);fx.push({n,m:a=>e.maj(a<0?a:a<=gel?a*.45:a-gel*.55,K)})}
  touche.forEach((t,k)=>{const c=S[t.g].coup!,p=pts[k].clone(),g=k*17+5,L=c.lourd;p.z+=.12;if(t.g===SUP)return
    const e=new Eclat(c.encres,c.taille,c.angle,g,10+L*7);e.o.position.copy(p);suivre(t.n,e,c.arret)
    const e2=new Eclat({coeur:'#ffffff',vif:'#ffffff',plein:c.encres.vif,bord:c.encres.plein},c.taille*.5,c.angle+.6,g+2,6+L*3,.2);e2.o.position.copy(p);suivre(t.n,e2)
    suivre(t.n,new Gerbe(c.encres,Math.round(14+L*34),p,c.sens,2.2+L*2.6,g),c.arret)
    if(L>.4){const w=new Onde(c.encres,.12,.45+L*.5,13+L*5,c.sens,g,.2);w.o.position.copy(p);suivre(t.n+1,w,c.arret)}
    if(L>=.8){const w=new Onde({coeur:'#ffffff',vif:'#fff0d0',plein:'#ffc890',bord:'#7a3a3a'},.1,.8+L*.6,20,c.sens,g+1,.09);w.o.position.copy(p).addScaledVector(c.sens,.15);suivre(t.n+3,w,c.arret);suivre(t.n+c.arret-2,new Bouffee(V(xB[k]+.1,0,.15),6,.26,g,30))}
  })
  {const t=touche[touche.length-1],p=pts[pts.length-1].clone();p.z+=.05
    // Charge, trois petites ondes, puis la grande.
    const ch=new Onde(BRAISE,1.5,.2,18,V(0,0,1),3,.10);ch.o.position.set(xA[SUP]+.05,1.15,-.35);suivre(CHARGE,ch);const h=new Onde(BRAISE,.3,1.7,26,V(0,1,0.0001),8,.16);h.o.position.set(xA[SUP],.04,0);suivre(CHARGE+2,h);suivre(CHARGE+2,new Bouffee(V(xA[SUP],0,.1),9,.3,21,34,1.6));suivre(CHARGE+3,new Gerbe(BRAISE,46,V(xA[SUP],.5,.1),V(0,1),3.2,31,.9))
    for(const [i,im] of [8,13,18].entries()){const n=T0.findIndex(x=>x.g===SUP&&x.i>=im),w=new Onde(BRAISE,.1,.62+.1*i,12,V(1,.1,.35),40+i,.22);w.o.position.set(p.x-.12+i*.08,1.05+.16*(i%2),.12);suivre(n,w);const e=new Eclat(BRAISE,.5+.06*i,.2*i,50+i,9);e.o.position.set(p.x-.05,1.08+.14*(i%2),.16);suivre(n,e);suivre(n,new Gerbe(BRAISE,12,V(p.x,1.1,.1),V(1,.1),3,60+i))}
    const s=new Souffle(BRAISE,V(p.x-.12,p.y-.06,.1),1,4.6,2.5,46,9),s2=new Souffle({coeur:'#ffffff',vif:'#ffffff',plein:'#ffe08a',bord:'#ff7a2a'},V(p.x-.08,p.y-.06,.2),1,3.7,1.05,38,14);suivre(t.n,s,8);suivre(t.n+1,s2,8)
    const e=new Eclat(BRAISE,1.7,.05,77,26);e.o.position.set(p.x+.25,p.y,.3);suivre(t.n,e,18);suivre(t.n,new Gerbe(BRAISE,130,V(p.x+.2,p.y,.15),V(1,.1),7,78,1.1),18);suivre(t.n+20,new Gerbe(BRAISE,60,V(p.x+1,p.y,.15),V(1,.3),5,79,1.2),2)
    for(let i=0;i<4;i++){const w=new Onde(BRAISE,.2,.9+.35*i,24+i*3,V(1,.05,.45),80+i,.17);w.o.position.set(p.x+.3+i*.75,p.y,.05);suivre(t.n+2+i*2,w,8)}
    suivre(t.n+4,new Bouffee(V(p.x+.5,0,.2),12,.42,90,46,2.6),6);suivre(t.n+8,new Bouffee(V(p.x+1.9,0,.1),10,.46,91,46,2.2),4)}
  suivre(deb[5],new Bouffee(V(xA[5]-.25,0,.12),5,.2,33,24))
  const trs={LeftHandMiddle1:new Trainee(LEGER,.075,8),RightHandMiddle1:new Trainee(BRAISE,.105,9),RightToeBase:new Trainee(BRAISE,.15,11)} as Record<string,Trainee>;for(const t of Object.values(trs))W.add(t.o)
  // ── Vol de l'adversaire après l'uppercut, puis après le spécial ──
  const kU=touche.findIndex(t=>t.g===UP),nU=touche[kU].n+S[UP].coup!.arret,nS=touche[touche.length-1].n,aS=S[SUP].coup!.arret
  const tS=nS,xU=xB[kU];const vol=(n:number)=>{const t=(n-nU)/(tS-nU),y=.05+1.25*(1-(1-Math.min(1,t*2.4))**2)-.80*Math.max(0,(t-.45)/.55)**1.7;return {x:mix(xU+.30*lisse(0,.10,t),pts[pts.length-1].x+.34,lisse(0,.8,t)),y,rz:-1.05-.55*t}}
  let gA='',dA=etat(A),gB='',dB=etat(B),nB=0,cam={x:0,y:1.15,h:2.7,o:1.2},rz=0
  ;(window as any).duree=FIN;(window as any).contacts=touche.map(t=>[S[t.g].clip,t.n]);(window as any).charge=CHARGE
  ;(window as any).image=async(n:number,rendre:boolean)=>{
    const t=T0[n],s=S[t.g];if(gA!==s.clip){if(n)dA=etat(A);gA=s.clip}
    const fin=s.clip==='win',iw=fin?(t.i<24?t.i:24+(t.i-24)*.08):t.i;await A.poser(s.clip,iw);const nn=n-deb[t.g];if(n>5)fondre(A,dA,Math.min(1,(t.ag+1)/(fin?16:s.clip==='super'?5:3)))
    let ax=xA[t.g];if(s.avance)ax+=s.avance*lisse(1,8,t.i);let ga=0
    // Pendant l'arrêt, l'attaquante vibre à peine ; l'adversaire tremble franchement.
    caler(A,ax,0,s.clip==='win'?mix(ANGLE,WIN,lisse(2,30,t.i)):ANGLE,true)
    if(fin){const e=lisse(12,38,t.i);plier(A,'Neck',Y,.12*e);plier(A,'Head',Y,.30*e);plier(A,'Head',Z,.05*e)}
    let k=-1;touche.forEach((c,i)=>{if(n>=c.n)k=i});const c=k<0?null:S[touche[k].g].coup!,age=k<0?0:n-touche[k].n,gel=!!c&&age<=c.arret,ap=c?Math.max(0,age-c.arret):0
    let bx=xB[Math.max(0,k)],by=0,brz=0,cl='garde',im=(n+13)%40,sol=true,fond=9
    if(c&&n<nU){cl='hit';im=Math.max(2,Math.min(17,ap*.75+2.5));fond=2;if(ap>22){cl='garde';im=n%40}
      const suite=k+1<xB.length?Math.max(xB[k]+c.recul,xB[k+1]):bx;if(k<kU)bx+=(suite-bx)*(1-(1-Math.min(1,ap/9))**3)}
    if(n>=nU&&n<nS){const v=vol(n);cl='launch';im=(n-nU)*.8%24;bx=v.x;by=v.y;brz=v.rz+1.05;sol=false;fond=5}
    if(n>=nS){const v=vol(nS),u=Math.min(1,ap/34);cl='launch';im=6;bx=v.x+3.4*(1-(1-u)**2.2);by=Math.max(-.2,v.y+.25*u-1.25*u*u*1.1);brz=v.rz+1.05-1.6*u;sol=false}
    const cg=cl+(cl==='hit'?k:'');if(cg!==gB){if(n)dB=etat(B);gB=cg;nB=n};await B.poser(cl,im,sol);if(n>5)fondre(B,dB,Math.min(1,(n-nB+1)/fond))
    caler(B,bx,by-(sol?0:.55*0),-ANGLE,false,brz)
    if(c&&n<nU){const f=[.8,1.15,1.2,1,1.5][k]*Math.min(1,(age+1)/2)*Math.exp(-Math.max(0,ap-2)/8);if(c.cible==='Spine1')for(const [o,a] of [['Spine',.36],['Spine1',.34],['Spine2',.2],['Neck',.22],['Head',.18]] as const)plier(B,o,Z,a*f);else{for(const [o,a] of [['Spine',-.10],['Spine1',-.13],['Spine2',-.13],['Neck',-.20],['Head',-.30]] as const)plier(B,o,Z,a*f);plier(B,'Head',Y,(k===1?-.5:k===2?.7:.2)*f)}}
    if(gel&&c){const v=(1-age/(c.arret+1))*(.010+.012*c.lourd);B.root.position.x+=(age%2?1:-1)*v;B.root.position.y+=(age%4<2?1:-1)*v*.3;B.root.updateMatrixWorld(true)}
    const dt=n===0?0:gel||t.gele?1/400:1/60;A.secouer(dt);B.secouer(dt)
    // Traînées : seulement pendant l'élan et le contact.
    for(const [os,tr] of Object.entries(trs)){const on=s.coup&&s.coup.os===os&&t.g!==SUP&&t.i>=Math.max(1,s.contact!-6)&&t.i<=s.contact!+3;if(on&&t.gele)continue;const p=on?A.lieu(os):null;if(p&&os!=='RightToeBase')p.lerp(A.lieu(os.replace('Middle1','Index2')),.5);tr.maj(p,K)}
    // ── Lumière, voile, caméra ──
    const sup=t.g===SUP,chg=sup?lisse(CHARGE-2,CHARGE+6,n)*(1-lisse(nS+aS+22,nS+aS+50,n)):0,ec=c?Math.exp(-(gel?age*.12:c.arret*.12+ap*.35)):0
    voile.u.k.value=Math.max(chg*.74,c&&c.lourd>=.85&&n<nU+6?.42*ec:0)
    eclair.force.value=Math.max(c?ec*(1.3+c.lourd*1.6):0,chg*(1.0+.25*Math.sin(n*.9)));if(sup&&n<nS)eclair.lieu.value.set(ax+.35,1.0,.5);else if(k>=0)eclair.lieu.value.copy(pts[k]).add(V(0,0,.25));eclair.teinte.value.set(c&&c.encres===LEGER&&!sup?'#ffb060':'#ff5030')
    A.flammes(sup?lisse(CHARGE,CHARGE+8,n)*(1-lisse(nS+aS+4,nS+aS+26,n)):0,n,.034);B.u.blanc.value=c&&age<2&&k<touche.length-1?.42:0;B.u.flash.value.set(c?.encres.coeur??'#fff')
    const h=B.lieu('Hips'),mil=(ax+Math.min(bx,ax+2.2))/2,cb={x:mil+.02,y:1.04,h:2.22,o:1.12,z:0};
    if(c&&n<deb[SUP]){const e=ec*c.lourd;cb.h-=.42*e+.12*Math.min(k,4);cb.x=mix(cb.x,pts[k].x-.1,.35*e)}
    if(n>=nU&&n<CHARGE){cb.y=1.05+.40*lisse(nU,nU+14,n);cb.h=2.55}
    if(sup){const z=lisse(CHARGE-3,CHARGE+5,n)*(1-lisse(fige-4,fige+8,n));cb.x=mix(cb.x,ax+.12,z);cb.y=mix(n<nS?1.25:1.15,1.32,z);cb.h=mix(n<nS?2.75:2.95,1.25,z);cb.o=mix(1.15,1.05,z);cb.z=.05*z}
    if(n>=nS){const e=lisse(nS+aS,nS+aS+30,n);cb.x=mix(ax+1.05,ax+1.15,e);cb.h=mix(2.65,3.1,e);cb.y=1.2}
    if(s.clip==='win'){const e=lisse(4,40,t.i);cb.x=mix(ax+1.1,A.lieu('Head').x,e);cb.h=mix(3.0,.86,e);cb.y=mix(1.2,1.46,e);cb.o=mix(1.15,1.38,e)}
    const vit=n?(sup&&n<CHARGE+10||gel&&age<3?.38:.13):1;for(const x of ['x','y','h','o'] as const)cam[x]=mix(cam[x],cb[x],vit);rz=mix(rz,cb.z,.3)
    const sec=c?(gel?.9:Math.exp(-ap/5))*(.004+.017*c.lourd*c.lourd)*(age<c.arret+22?1:0):0;sc.viser(as,cam.x+Math.sin(age*2.7+k)*sec,cam.y+Math.cos(age*3.4)*sec,cam.h,cam.o);K.rotateZ(rz+Math.sin(age*2.1)*sec*.35);K.updateMatrixWorld(true)
    for(const f of fx)f.m(n-f.n)
    // ── Dernière passe ──
    const o=sortie.u,P=k>=0?pts[k].clone().project(K):V(0,0);o.centre.value.set(P.x*.5+.5,P.y*.5+.5);if(sup&&n<nS){const p=V(ax+.05,1.2).project(K);o.centre.value.set(p.x*.5+.5,p.y*.5+.5)}
    o.graine.value=Math.floor(n/2)%7;o.lignes.value=Math.max(c&&c.lourd>=.8&&gel?.75:0,c&&c.lourd>=2?Math.exp(-ap/14)*.75:0,sup&&n>=CHARGE&&n<fige?.4:0)
    o.flou.value=c&&c.lourd>=.8?.10*Math.exp(-Math.abs(age-c.arret)/4)*(age>=2?1:0):0;const fort=c&&(c.lourd>=1);o.impact.value=fort?(age<(c!.lourd>1?3:2)?1:age<(c!.lourd>1?6:4)?2:0):0;o.blanc.value=c&&c.lourd>1&&age>=6&&age<12?.55*(1-(age-6)/6):0
    let i=0;for(const f of [A,B])for(const m of ['LeftFoot','LeftToeBase','RightFoot','RightToeBase']){const v=f.lieu(m);v.y=Math.max(0,v.y-(m.endsWith('Foot')?.13:.05));sc.pieds.value[i++].copy(v)}
    if(rendre)sortie.dessiner(W,K)
  }
  ;(window as any).fini=true
})()
