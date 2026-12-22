// Le combo de démonstration, image par image. Rythme, placement et effets suivent les mesures
// faites sur 2XKO (/mnt/project-files/direction/references-combat/regles.md) :
// élan, contact en une seule image, pose tenue, éclat deux ou trois images plus tard, caméra calme.
// Piloté par film.mjs.
import * as T from 'three'
import {Scene} from '../perso/scene'
import {reglages} from '../perso/rendu'
import {Combattant,clip,eclair} from './peint'
import {Fourche,Croissant,Biseau,Onde,Gerbe,Bouffee,Voile,Sortie,BRAISE,GLACE,LEGERE,FRANCHE,GRANDE,type Lame} from './effets'

const q=(window as any).demande as {w:number,h:number,source:boolean,carteA:boolean,carteB:boolean,persoB:boolean,clipsB:boolean,suite:string,encre:string}
/** Les couleurs des coups appartiennent au combattant qui frappe. */
const froid=q.encre==='glace',lourd=q.encre==='terre',jade=q.encre==='jade',ENCRE=froid?GLACE:BRAISE,LAME:[string,string]=froid?['#2a8cff','#7df5e6']:['#ff7a1e','#ffd23c'],ARC:[string,string,string]=froid?['#effffb','#38c6ff','#0c1140']:['#fff3dc','#ff5a48','#2a0a30'],LUEUR=froid?'#5ad8ff':'#ff8a3c'
const rad=Math.PI/180,GARDE=80,FRAPPE=82,FACE=-14,ECART=2.05,V=(x:number,y:number,z=0)=>new T.Vector3(x,y,z)
const lisse=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)},mix=(a:number,b:number,t:number)=>a+(b-a)*t
type Reaction='haut'|'ventre'|'envol'
type Coup={tenue:number,os:string,pivot:string,cible:string,reaction:Reaction,recul:number,angle:number,taille:number,lames:Lame[],attente:number,trace?:[number,T.Vector3,number],fort:number}
/** trace : [ouverture en degrés, axe de rotation, part du rayon couverte]. */
/** elan et retour : paires [image du geste, nombre d'images à l'écran]. */
type Geste={clip:string,elan:[number,number][],contact?:number,coup?:Coup,retour?:[number,number][],sortie?:number,traverse?:number,pas?:number}
const suite=(a:number,b:number,pas=1):[number,number][]=>Array.from({length:Math.floor((b-a)/pas+1e-6)+1},(_,i)=>[a+i*pas,1])
const COMBO:Geste[]=[
  {clip:'garde',elan:suite(0,17)},
  {clip:'dash',elan:suite(1,15)},
  {clip:'jab',elan:[],sortie:3,coup:{tenue:9,os:'LeftHandMiddle1',pivot:'LeftArm',cible:'Head',reaction:'haut',recul:.32,angle:.12,taille:.62,lames:LEGERE,attente:3,fort:.2}},
  {clip:'cross',elan:[],sortie:4,coup:{tenue:9,os:'RightHandMiddle1',pivot:'RightArm',cible:'Head',reaction:'haut',recul:.42,angle:-.05,taille:.74,lames:LEGERE,attente:3,fort:.35}},
  {clip:'hook',elan:[],sortie:5,coup:{tenue:12,os:'LeftHandMiddle1',pivot:'LeftArm',cible:'Head',reaction:'haut',recul:.55,angle:.75,taille:1.25,lames:FRANCHE,attente:2,trace:[185,V(-.12,1,.40),.46],fort:.6}},
  {clip:'kick',elan:[],sortie:10,coup:{tenue:13,os:'RightToeBase',pivot:'RightUpLeg',cible:'Spine1',reaction:'ventre',recul:1.15,angle:.10,taille:1.7,lames:FRANCHE,attente:2,trace:[160,V(-.35,1,.42),.40],fort:.85}},
  {clip:'dash',elan:suite(2,11)},
  {clip:'uppercut',elan:[],sortie:15,coup:{tenue:14,os:'RightHandMiddle1',pivot:'RightArm',cible:'Head',reaction:'envol',recul:.55,angle:1.25,taille:1.75,lames:GRANDE,attente:3,trace:[205,V(.0,.12,1),.40],fort:1}},
  {clip:'super',elan:[],sortie:34,coup:{tenue:30,os:'RightHandMiddle1',pivot:'RightArm',cible:'Hips',reaction:'envol',recul:3.4,angle:.05,taille:2.4,lames:GRANDE,attente:2,fort:2}},
  {clip:'win',elan:suite(0,110)},
]
/** --suite garde,jab,cross,garde : un enchaînement plus court, pour un combattant qui n'a pas encore tous ses coups. */
const S:Geste[]=q.suite?q.suite.split(',').map((n,i)=>{const g=COMBO.find(x=>x.clip===n)!;return {...g,...(g.coup?{coup:{...g.coup}}:{}),...(n==='garde'&&i?{elan:suite(0,q.suite.includes('uppercut')?69:39)}:{})}}):COMBO
const PERCE=.07 // le coup vise derrière la cible, il ne s'arrête pas à la peau
// Un colosse n'a pas de petit coup : son direct pèse comme un gros.
if(q.encre==='terre')for(const s of S)if(s.coup)Object.assign(s.coup,s.clip==='jab'?{tenue:11,recul:.55,taille:1.05,fort:.55,lames:FRANCHE,attente:2}:s.clip==='cross'?{tenue:16,recul:1.5,taille:2.1,fort:.95,lames:FRANCHE,attente:2,trace:[150,V(-.10,1,.25),.42]}:{}),s.sortie=Math.round(s.sortie!*(s.clip==='cross'?4:1.6))
const HIT=5 // image des clips de réaction où la pose de choc est prise
const PLAN=60 // durée du gros plan, prise au milieu de la pose de charge
;(async()=>{
  // ── Repères lus dans les clips de Kata (contact, élan), puis table des images :
  // à l'image n du film, quel geste, quelle image du geste, quelle phase ──
  type Image={g:number,i:number,ph:'elan'|'tenue'|'retour',a:number,ag:number}
  const T0:Image[]=[],touche:{n:number,g:number}[]=[]
  for(const s of S)if(s.coup){
    const u=(await clip(s.clip)).userData as {contact:number,frames:number,limb?:string,keys?:{f:number,label:string}[]},C=s.contact=u.contact,E=u.keys?.find(k=>/lan|arm|charge/.test(k.label))?.f??Math.round(C*(s.coup.fort>1?.22:.5)),f=s.coup.fort,sup=f>1
    if(u.limb){const c=u.limb.endsWith('L')?'Left':'Right',j=u.limb.startsWith('leg');s.coup.os=c+(j?'ToeBase':'HandMiddle1');s.coup.pivot=c+(j?'UpLeg':'Arm')}
  // L'élan s'installe vite, reste lisible, puis passe au contact sans image intermédiaire.
    s.elan=sup?[[E*.25,3],[E*.5,3],[E*.75,3],[E,PLAN+13],[mix(E,C,.55),1],[mix(E,C,.7),1],[mix(E,C,.82),2],[mix(E,C,.92),1]]:f<.5?[[E*.5,1],[E*.85,1],[E,f<.3?3:4]]:[...(E>9?[[E*.2,1],[E*.4,1]] as [number,number][]:[]),[E*.6,1],[E*.8,1],[E*.93,2],[E,f<.8||E>9?4:6],[mix(E,C,.12),1]]
    s.traverse=u.keys?.find(k=>/travers/.test(k.label))?.f
    // Coup de pied de face : le genou monte d'abord, la jambe se détend ensuite.
    const M=u.keys?.find(k=>k.label==='armé')?.f;if(M!==undefined&&M>E&&!sup){while(s.elan.length&&s.elan[s.elan.length-1][0]>E)s.elan.pop();s.elan.push([mix(E,M,.5),1],[M,3]);const r=s.coup.trace;if(r)s.coup.trace=[80,r[1],r[2]]}
    // Pas d'approche : le pied avant se lève à l'élan et retombe à la clé « pas ». Tout le déplacement tient dans ces images.
    const P=u.keys?.find(k=>k.label==='pas')?.f;if(P!==undefined&&!sup&&P>E){s.pas=f<.5?3:4;while(s.elan.length&&s.elan[s.elan.length-1][0]>E)s.elan.pop();for(let i=1;i<=s.pas;i++)s.elan.push([mix(E,P,i/s.pas),1])}
    const V0=s.traverse,pas=sup?.5:f<.8?2:(u.frames-1-C-2)/s.sortie!;s.retour=Array.from({length:s.sortie!},(_,i)=>[Math.min(u.frames-1,C+2+i*Math.min(pas,1.8)),1] as [number,number])
    // Geste qui traverse sa cible : il va au bout à vitesse réelle, puis revient.
    if(V0){const p=f<.5?1.6:1.3;s.retour=[...Array.from({length:Math.max(2,Math.ceil((V0-C)*.6))},(_,i,)=>[C+(V0-C)*(.4+.6*(i+1)/Math.max(2,Math.ceil((V0-C)*.6))),1] as [number,number]),...(sup?[[V0,lourd?12:5] as [number,number]]:[]),...Array.from({length:Math.ceil((u.frames-1-V0)/p*(f<.5?.6:.85))},(_,i)=>[Math.min(u.frames-1,V0+(i+1)*p),1] as [number,number])];s.sortie=s.retour.length}
  }
  S.forEach((s,g)=>{let ag=0;const met=(l:[number,number][],ph:Image['ph'])=>{let a=0;for(const [i,n] of l)for(let k=0;k<n;k++)T0.push({g,i,ph,a:a++,ag:ag++})}
    met(s.elan,'elan');if(s.coup){touche.push({n:T0.length,g});const n=s.coup.tenue,C=s.contact!,v=s.traverse;met(v?Array.from({length:n},(_,k)=>[C+(v-C)*.4*lisse(3,n,k),1] as [number,number]):[[C,n]],'tenue')}met(s.retour??[],'retour')})
  const deb=S.map((_,g)=>T0.findIndex(t=>t.g===g)),FIN=T0.length,ix=(c:string)=>S.findIndex(s=>s.clip===c),SUP=ix('super'),UP=ix('uppercut')
  const CHARGE=SUP<0?Infinity:deb[SUP]+9,GP=CHARGE+4,GPF=GP+PLAN
  const r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(q.w,q.h);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.NoToneMapping;document.body.style.margin='0';document.body.append(r.domElement)
  const sc=new Scene('match'),as=q.w/q.h,W=sc.scene,K=sc.camera,o=q.source?{source:'/source.glb'}:{};reglages.contour.value=.0024
  const A=await Combattant.charger('/perso.glb',{...o,...(q.carteA?{carte:'/carteA.png'}:{})}),B=await Combattant.charger(q.persoB?'/persoB.glb':'/perso.glb',{...o,...(q.carteB?{carte:'/carteB.png'}:{}),...(q.clipsB?{clips:'/clipsB/'}:{})});W.add(A.root,B.root);const voile=new Voile(),sortie=new Sortie(r,q.w,q.h);voile.u.c.value.set(froid?'#04263f':lourd?'#30040f':jade?'#032a1a':'#170a45');voile.u.d.value.set(froid?'#12a3c9':lourd?'#c4202c':jade?'#149a5c':'#6a49f2')
  // La ninja frappe au froid : aura, silhouettes et image d'impact passent au bleu glacé.
  if(froid){A.aura.a.value.set('#9df6ff');A.aura.b.value.set('#2273ff');sortie.u.encreA.value.set('#1668ff');for(const o of [A,B]){o.u.e0.value.set('#050f3d');o.u.e1.value.set('#1450d8');o.u.e2.value.set('#35c6ff');o.u.e3.value.set('#ecffff')}}
  if(lourd){A.aura.a.value.set('#ffe25a');A.aura.b.value.set('#ff9416')}
  W.add(voile.o)
  // Garde pied gauche devant : A montre sa poitrine à la caméra. B est vue en miroir pour la montrer aussi.
  const caler=(o:Combattant,x:number,y:number,ry:number,m:boolean,rz=0)=>{const s=o.root,b=s.position.y;s.position.set(0,b,0);s.rotation.set(0,ry*rad,0);s.scale.x=m?-1:1;if(rz){s.updateMatrixWorld(true);const h=o.lieu('Hips');s.applyMatrix4(new T.Matrix4().makeTranslation(h.x,h.y,0).multiply(new T.Matrix4().makeRotationZ(rz)).multiply(new T.Matrix4().makeTranslation(-h.x,-h.y,0)))}s.position.x+=x;s.position.y+=y;s.updateMatrixWorld(true)}
  const etat=(o:Combattant)=>new Map([...o.os].map(([k,b])=>[k,b.quaternion.clone()])),fondre=(o:Combattant,de:Map<string,T.Quaternion>,k:number)=>{if(k>=1)return;for(const [n,b] of o.os)b.quaternion.copy(de.get(n)!.clone().slerp(b.quaternion,k));o.root.updateMatrixWorld(true)}
  const Z=V(0,0,1),Y=V(0,1,0),plier=(o:Combattant,n:string,axe:T.Vector3,a:number)=>{const b=o.os.get(n)!,q=b.parent!.getWorldQuaternion(new T.Quaternion()),t=new T.Quaternion().setFromAxisAngle(axe,a);b.quaternion.premultiply(q.clone().invert().multiply(t).multiply(q));b.updateMatrixWorld(true)}
  /** Garde un pied planté là où il était quand le bassin avance de dx : la jambe absorbe, le pied ne glisse pas. */
  const planter=(o:Combattant,c:string,dx:number)=>{
    const p=o.os.get(c+'Foot')!,but=o.lieu(c+'Foot');but.x-=dx;const sens=p.getWorldQuaternion(new T.Quaternion())
    for(let i=0;i<10;i++)for(const n of ['Leg','UpLeg']){const b=o.os.get(c+n)!,h=o.lieu(c+n),a=o.lieu(c+'Foot').sub(h).normalize(),d=but.clone().sub(h).normalize(),q=b.parent!.getWorldQuaternion(new T.Quaternion()),t=new T.Quaternion().setFromUnitVectors(a,d);b.quaternion.premultiply(q.clone().invert().multiply(t).multiply(q));b.updateMatrixWorld(true)}
    p.quaternion.copy(p.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(sens));p.updateMatrixWorld(true)}
  const jeter=(s:Geste,k:number)=>{const c=s.coup!;if(s.traverse||c.fort>1||c.reaction==='envol')return;const e=k*(.08+.08*c.fort)*(s.clip==='kick'?-1:1);for(const o of ['Spine','Spine1'])plier(A,o,Z,-e*.5);plier(A,'Head',Z,e*.6)}
  // ── Mise en place : B recule de coup en coup, A vient se placer pour que le poing traverse la cible ──
  await B.poser('garde',0);caler(B,0,0,-GARDE,true);const dec=new Map(['Head','Spine1','Hips'].map(n=>[n,B.lieu(n).x]))
  // Le poing s'arrête sur la surface du corps déjà déformé par le choc, un peu enfoncé : un corps épais tient l'autre à distance.
  const portee=async(p:T.Vector3,c:Coup)=>{let x=dec.get(c.cible)!+.04;if(c.reaction!=='envol'){await B.poser(c.reaction==='ventre'?'hit_ventre':'hit_haut',HIT);caler(B,0,0,-GARDE,true);const f=B.surface(p.y);if(isFinite(f))x=f}else if(c.fort>1)x-=.30/* couché en l'air, il arrive les jambes d'abord : le visage de l'attaquant reste dégagé */;return p.x-x-PERCE*1.2*Math.min(1,c.fort)},xB:number[]=[],xA:number[]=S.map(()=>0),pts:T.Vector3[]=[],chemins:T.Vector3[][]=[],pivots:T.Vector3[]=[]
  // Entre deux tailles différentes, le poing vise le visage d'en face : le bras tourne à l'épaule.
  const vise:number[]=S.map(()=>0),visage=B.lieu('Head').y+.05
  let x=.55;for(const [k,t] of touche.entries()){const s=S[t.g],c=s.coup!;await A.poser(s.clip,s.contact!);caler(A,0,0,FRAPPE,false);jeter(s,1);if(c.cible==='Head'&&c.reaction==='haut'){const o=A.lieu(c.pivot),m=A.lieu(c.os),R=Math.hypot(m.x-o.x,m.y-o.y),h=(y:number)=>Math.asin(Math.max(-.95,Math.min(.95,(y-o.y)/R)));vise[t.g]=Math.max(-.6,Math.min(.6,h(visage)-h(m.y)));plier(A,c.pivot,Z,vise[t.g])}const p=A.lieu(c.os);pivots.push(A.lieu(c.pivot));const ch:T.Vector3[]=[];if(c.trace){const axe=c.trace[1].clone().normalize(),v=p.clone().sub(pivots[k]),R=Math.max(.66,v.length());v.setLength(R);pivots[k].copy(p).sub(v);for(let i=0;i<=14;i++)ch.push(v.clone().multiplyScalar(1.12-.10*(1-i/14)).applyAxisAngle(axe,-c.trace[0]*rad*(1-i/14)).add(pivots[k]))
      // Contre plus grand que soi, le poing monte : la traînée part de plus bas pour ne pas couvrir le visage.
      if(c.cible==='Head'&&c.reaction==='haut'){const d=Math.max(0,p.y-A.lieu(c.pivot).y)*1.5;ch.forEach((v,i)=>v.y-=d*Math.min(1,(1-i/14)*2.2))}}
    xB.push(x);xA[t.g]=x-await portee(p,c);const dx=xA[t.g];p.x+=dx;pivots[k].x+=dx;ch.forEach(v=>v.x+=dx);pts.push(p);chemins.push(ch);x+=c.recul}
  const debutA=S[1].clip==='dash'?xB[0]-ECART:xA[1]-.35;xA[0]=debutA;S.forEach((s,g)=>{if(g&&!s.coup)xA[g]=s.clip==='win'||g===S.length-1?xA[g-1]:xA[g+1]-.45})
  // ── Les effets ──
  const fx:{n:number,m:(age:number)=>void}[]=[],suivre=(n:number,e:{o:T.Object3D,maj:(a:number,k:T.Camera)=>void})=>{W.add(e.o);fx.push({n,m:a=>e.maj(a,K)})}
  touche.forEach((t,k)=>{const c=S[t.g].coup!,p=pts[k].clone(),n=t.n+c.attente,sens=V(Math.cos(c.angle),Math.sin(c.angle));p.addScaledVector(sens,.10);p.z+=.15
    if(t.g===SUP)p.y=Math.max(p.y,1.05)
    const e=new Fourche(c.taille,c.angle,c.lames,c.fort>=1?14:c.fort>.5?11:9,...LAME);e.o.position.copy(p);suivre(n,e)
    suivre(n,new Gerbe(ENCRE,Math.round(5+c.fort*22),p,sens,2+c.fort*2.4,k*17+5,.35))
    if(c.trace)suivre(t.n,new Croissant(chemins[k],pivots[k],c.trace[2],c.tenue-2,8,k*3+1,...ARC))
    if(c.fort>.5&&t.g!==SUP){suivre(t.n-3,new Biseau(V(xA[t.g]-.75,.0,.25),1,1.7,k*5+2,20))}
    if(c.fort===1)suivre(t.n+c.attente,new Bouffee(V(xB[k],0,.15),6,.26,k,30))
  })
  for(const [g,s] of S.entries())if(s.clip==='dash')suivre(deb[g]+2,new Biseau(V((g===1?debutA:xA[g-1])-.5,0,.2),1,1.6,g,18))
  if(SUP>=0){const t=touche[touche.length-1],p=pts[pts.length-1].clone();p.y=1.1;p.z=.05
    const h=new Onde(ENCRE,.3,1.9,24,V(0,1,.0001),8,.12);h.o.position.set(xA[UP],.04,0);suivre(deb[SUP]+4,h);suivre(deb[SUP]+4,new Bouffee(V(xA[UP],0,.1),9,.3,21,34,1.6))
    suivre(t.n-4,new Biseau(V(xA[SUP]-1.3,0,.2),1,2.3,44,26));suivre(t.n-3,new Biseau(V(xA[SUP]-1,0,-.3),1,2.6,45,28))
    const bas=lourd?-1.1:.05;suivre(t.n+30,new Fourche(2.8,bas,GRANDE,12,...LAME));suivre(t.n+30,new Gerbe(ENCRE,110,p.clone().add(V(.2,0)),lourd?V(.3,1):V(1,.1),7,78,1));W.children[W.children.length-2].position.copy(p)
    suivre(t.n+31,new Bouffee(V(p.x+.5,0,.2),12,.42,90,46,2.6));suivre(t.n+34,new Bouffee(V(p.x+1.9,0,.1),10,.46,91,46,2.2))}
  // ── Vol de B après l'uppercut. Le temps du jeu s'arrête pendant le gros plan. ──
  const kU=touche.findIndex(t=>t.g===UP),nU=kU<0?Infinity:touche[kU].n+S[UP].coup!.tenue,nS=SUP<0?Infinity:touche[touche.length-1].n,aS=SUP<0?0:S[SUP].coup!.tenue
  // Projection : images du clip launch (5 décollage, 14 sommet, 23 retombée, 27 dos au sol, 38 couché). Le bassin du clip est à 0,60 m en l'air.
  const CHUTE=4,REBOND=26,VOL=48,jeu=(n:number)=>n-Math.min(PLAN+6,Math.max(0,n-(GP-3))),duree=SUP<0?VOL:jeu(nS)-jeu(nU),xU=kU<0?0:xB[kU],xS=SUP<0?xU+1.7:xB[kU+1]
  const courbe=(p:[number,number][],t:number)=>{let i=0;while(i<p.length-2&&t>p[i+1][0])i++;return mix(p[i][1],p[i+1][1],Math.min(1,Math.max(0,(t-p[i][0])/(p[i+1][0]-p[i][0]))))}
  const vol=(n:number)=>{const t=Math.min(1,(jeu(n)-jeu(nU))/duree),h=1.35*(1-(2*Math.min(.5,t)-1)**2);return SUP<0?{x:mix(xU+.05,xS,t),y:t<.5?.32*(1-t*2)+h:1.35*(1-(2*t-1)**2),im:courbe([[0,5],[.45,14],[.85,23],[1,27]],t)}:{x:mix(xU+.05,xS,1-(1-t)**1.6),y:t<.5?.32*(1-t*2)+h:1.35-.95*((t-.5)*2)**1.7,im:courbe([[0,5],[.5,14],[1,19]],t)}},nSol=SUP<0?nU+VOL:Infinity
  // L'élan est poussé plus loin que le geste : chaque os continue dans le sens où il quitte la garde.
  await A.poser('garde',0);const repos=etat(A),AMPLE:Record<string,number>={Hips:.35,Spine:.7,Spine1:.7,Spine2:.7,LeftShoulder:.4,RightShoulder:.4,LeftArm:.35,RightArm:.35}
  const amplifier=(k:number)=>{for(const [n,a] of Object.entries(AMPLE)){const b=A.os.get(n),g=repos.get(n);if(b&&g)b.quaternion.copy(g.clone().slerp(b.quaternion,1+a*k))}A.root.updateMatrixWorld(true)}
  if(isFinite(nSol)){suivre(nSol,new Bouffee(V(xS+.1,0,.2),9,.34,61,34,1.5));suivre(nSol,new Biseau(V(xS-.5,0,.25),1,1.9,62,22));suivre(nSol+4,new Bouffee(V(xS+.5,0,.1),5,.22,63,28,1.2))}
  if(lourd&&SUP>=0){const m=nS+aS+CHUTE,x0=xS+.35,o=new Onde(ENCRE,.3,2.6,26,V(0,1,.0001),9,.12);o.o.position.set(x0,.04,0);suivre(m,o)
    suivre(m,new Bouffee(V(x0,0,.25),14,.5,71,44,2.4));suivre(m,new Gerbe(ENCRE,60,V(x0,.1,.1),V(.2,1),5,72,1));suivre(m,new Biseau(V(x0-.8,0,.25),1,2.4,73,24));suivre(m+REBOND,new Bouffee(V(x0+1.35,0,.2),8,.3,74,32,1.5))}
  let gA=-1,dA=etat(A),gB='',dB=etat(B),nB=0,cx=0,cy=0,xPrec=debutA
  const CADRE=2.78*Math.max(1,Math.max(A.taille(),B.taille())/1.82);const cam={x:debutA+ECART/2,y:1.12,h:CADRE,o:1.2};
  ;(window as any).duree=FIN;(window as any).contacts=touche.map(t=>[S[t.g].clip,t.n]);(window as any).charge=CHARGE
  ;(window as any).image=async(n:number,rendre:boolean)=>{
    const t=T0[n],s=S[t.g],fin=s.clip==='win',plan=n>=GP&&n<GPF,ap0=n-GP;if(gA!==t.g){if(n)dA=etat(A);gA=t.g;xPrec=t.g?xA[t.g-1]:debutA}
    await A.poser(s.clip,t.i)
    if(t.ph==='elan'&&s.coup&&t.g!==SUP)amplifier(lisse(0,4,t.a)*(s.clip==='kick'?.4:1))
    // L'élan se fond depuis la pose d'avant ; le contact, lui, arrive d'un coup.
    if(t.g&&t.ph==='elan')fondre(A,dA,Math.min(1,(t.ag+1)/(fin?16:s.clip==='super'?6:s.clip==='garde'?12:3)))
    const lE=s.elan.reduce((a,e)=>a+e[1],0),av=t.ph!=='elan'?1:s.pas?lisse(lE-s.pas-1.5,lE-1,t.a):t.g===SUP?lisse(lE-6,lE-1,t.a):s.clip==='dash'?lisse(3,11,t.i):s.clip==='kick'?lisse(-1,lE*.55,t.a):lisse(-1,lE-1,t.a),pas=s.coup&&!s.pas&&t.g!==SUP&&t.ph==='elan'?.42+.22*Math.min(1,s.coup.fort):0,
      // Pendant la tenue, le poids continue d'entrer dans l'adversaire.
      pousse=s.coup&&t.g!==SUP&&!s.traverse?(t.ph==='tenue'?1-(1-Math.min(1,t.a/s.coup.tenue))**2:t.ph==='retour'?1-lisse(0,s.sortie!,t.a):0)*(.06+.07*Math.min(1,s.coup.fort)):0,ax=mix(xPrec,xA[t.g]-pas,s.clip==='garde'?1:av)+pousse
    const ang=fin?mix(FRAPPE,GARDE,lisse(2,16,t.a)):plan?mix(22,34,lisse(0,PLAN,ap0)):s.coup?(t.ph==='elan'?mix(GARDE,FRAPPE,s.pas?av:lisse(0,lE-1,t.a)):t.ph==='retour'?mix(FRAPPE,GARDE,lisse(0,14,t.a)):FRAPPE):GARDE
    caler(A,ax,0,ang,false)
    if(plan){plier(A,'Neck',Y,-.12);plier(A,'Head',Y,-.24);plier(A,'Head',V(1,0,0),.10)}
    // Le buste se jette dans le coup : penché en arrière à l'élan, engagé au contact.
    if(pousse>1e-4)for(const c of ['Left','Right'])if(A.lieu(c+'ToeBase').y<.12)planter(A,c,pousse)
    if(s.coup)jeter(s,t.ph==='elan'?-lisse(0,lE*.6,t.a)*.8:t.ph==='tenue'?1:1-lisse(0,s.sortie!*.8,t.a))
    if(vise[t.g])plier(A,s.coup!.pivot,Z,vise[t.g]*(t.ph==='elan'?.6*lisse(lE*.5,lE,t.a+1):t.ph==='tenue'?1:1-lisse(-1,s.sortie!,t.a)))
    // ── La victime ──
    let k=-1;touche.forEach((c,i)=>{if(n>=c.n)k=i});const c=k<0?null:S[touche[k].g].coup!,age=k<0?0:n-touche[k].n,tenu=!!c&&age<c.tenue,ap=c?Math.max(0,age-c.tenue+1):0
    let bx=xB[Math.max(0,k)],by=0,brz=0,cl='garde',im=(n+13)%40,sol=true,fond=9
    if(c&&n<nU){cl=c.reaction==='ventre'?'hit_ventre':'hit_haut';im=age?Math.min(24,HIT+ap*.8):HIT;fond=0;if(ap>24){cl='garde';im=n%40;fond=10}
      if(c.reaction!=='envol')bx+=c.recul*(1-(1-Math.min(1,ap/11))**3)+.10*Math.min(1,.5+c.fort)*(age?1-(1-Math.min(1,age/c.tenue))**2:0)*(1-Math.min(1,ap/11));else{by=.06+.02*age/c.tenue}}
    if(c?.reaction==='envol'&&n<nU){cl='launch';im=3+2*lisse(0,3,age);sol=false;by=.30;fond=0}
    if(n>=nU&&n<nS){const v=vol(n),g=n-nSol;cl='launch';im=g<0?v.im:Math.min(52,27+g);bx=v.x+(g>0?.35*(1-Math.exp(-g/7)):0);by=g<0?v.y:0;sol=false;fond=0}
    if(n>=nS&&lourd){
      // Marteau : écrasée au sol en quatre images, elle rebondit puis retombe plus loin.
      const v=vol(nS),d=Math.min(1,ap/CHUTE),w=Math.min(1,Math.max(0,(ap-CHUTE)/REBOND)),f=ap-CHUTE-REBOND
      cl='launch';im=d<1?mix(v.im,27,d):w<1?mix(27,23,Math.sin(w*Math.PI)):Math.min(52,27+f);bx=v.x+.35*d+1.25*w+(f>0?.3*(1-Math.exp(-f/7)):0);by=d<1?v.y*(1-d*d):2.2*w*(1-w);sol=false;fond=0
    }else if(n>=nS){const v=vol(nS),u=Math.min(1,ap/30);cl='launch';im=mix(v.im,27,u)+(u<1?0:Math.min(25,ap-30));bx=v.x+3.6*(1-(1-u)**2.2);by=v.y*(1-u*u);sol=false;fond=0}
    const cg=cl+(cl.startsWith('hit')?k:'');if(cg!==gB){if(n)dB=etat(B);gB=cg;nB=n}await B.poser(cl,im,sol);if(n&&fond)fondre(B,dB,Math.min(1,(n-nB+1)/fond))
    caler(B,bx,by,-GARDE,true,brz)
    if(c&&n<nU&&c.reaction!=='envol'){const f=Math.exp(-Math.max(0,ap-1)/9)*(c.reaction==='envol'?1:c.reaction==='ventre'?.25:.55+c.fort*.6);if(c.reaction==='ventre')for(const [o,a] of [['Spine',.42],['Spine1',.40],['Spine2',.26],['Neck',.25],['Head',.22]] as const)plier(B,o,Z,a*f);else{for(const [o,a] of [['Spine',-.12],['Spine1',-.15],['Spine2',-.15],['Neck',-.20],['Head',-.28]] as const)plier(B,o,Z,a*f);plier(B,'Head',Y,(k===1?-.5:k===2?.75:.2)*f)}}
    const dt=n===0?0:tenu?1/240:t.ph==='tenue'?1/240:plan?1/90:1/60;A.secouer(dt);B.secouer(dt);B.root.visible=!plan
    // ── Lumière : une lueur brève à l'éclat, le décor ne s'assombrit que pour les gros coups ──
    const sup=t.g===SUP,ae=c?age-c.attente:-1,ec=c&&ae>=0?Math.exp(-ae/5):0,el=c&&c.fort>=1&&n<nS+aS+6&&tenu?1:0
    voile.u.k.value=c&&c.fort>=1?(c.fort>1?.62:.40)*(tenu?1:Math.exp(-ap/6)):0;voile.u.plein.value=plan?1:0;voile.u.g.value=Math.floor(n/3)%5
    eclair.force.value=Math.max(ec*(.9+(c?.fort??0)*1.1),plan?1.1+.3*Math.sin(n*.7):0);if(plan)eclair.lieu.value.set(ax+.5,1.05,.55);else if(k>=0)eclair.lieu.value.copy(pts[k]).add(V(.05,0,.3));eclair.teinte.value.set(LUEUR)
    A.flammes(sup||n<nS+aS?(n>=CHARGE-6&&n<nS+aS?lisse(CHARGE-6,CHARGE+4,n):0):0,n,plan?.016:.03)
    // Corps électrisés pendant les gros contacts : une image sur deux au début, puis tenus.
    A.u.electro.value=el*((c?.fort??0)>1?.55:0);B.u.electro.value=el*((c?.fort??0)>1?1:age<9?1:0);B.u.blanc.value=c&&age===c.attente&&c.fort>.5?.28:0;B.u.flash.value.set('#fff3cf')
    // ── Caméra : cadre fixe, elle suit seulement ; le gros plan coupe franchement ──
    const mil=(ax+Math.min(bx,ax+2.2))/2,haut=n>=nU&&n<GP?.24*lisse(.15,.9,by):0,cb={x:mil,y:CADRE*.403+haut,h:CADRE,o:1.2};if(n>=nS+aS){cb.x=ax+(lourd?1.3:.95);cb.h=2.95}
    if(fin){const e=lisse(4,40,t.a);cb.x=mix(ax+.9,A.lieu('Head').x,e);cb.h=mix(2.95,lourd?1.35:jade?1.0:froid?.72:.9,e);cb.y=mix(1.12,q.encre?A.lieu('Head').y+(lourd?-.12:jade?-.08:-.05):1.45,e);cb.o=mix(1.2,1.38,e)}
    const vit=n===0||n===GPF?1:fin?.14:.10;if(!plan)for(const a of ['x','y','h','o'] as const)cam[a]=mix(cam[a],cb[a],vit)
    const sec=c&&ae>=0&&c.fort>=.6?.016*c.fort*Math.exp(-ae/4):0;cx=Math.sin(ae*2.7)*sec;cy=Math.cos(ae*3.4)*sec;const nC=lourd?nS+aS+4:Infinity;if(n>=nC)cy-=.07*Math.exp(-(n-nC)/6)*Math.cos((n-nC)*1.9);if(n>=nSol)cy-=.03*Math.exp(-(n-nSol)/4)*Math.cos((n-nSol)*2.2)
    if(plan){const e=lisse(0,PLAN,ap0);const v=A.lieu('Head');const g=lourd?1.24:1;sc.viser(as,v.x+(lourd?.04:.17),v.y+mix(-.15,-.06,e)*(lourd?2:1),mix(1.28,.96,e)*g,mix(1.0,1.12,e));K.rotateZ(-.07)}else sc.viser(as,cam.x+cx,cam.y+cy,cam.h,cam.o);K.updateMatrixWorld(true)
    for(const f of fx)f.m(n-f.n)
    // ── Dernière passe ──
    const u=sortie.u,P=k>=0?pts[k].clone().project(K):V(0,0);u.centre.value.set(P.x*.5+.5,P.y*.5+.5);u.graine.value=Math.floor(n/2)%7
    u.lignes.value=c&&c.fort>1?Math.exp(-ap/12)*.6:0;u.flou.value=c&&c.fort>=1&&ae>=0?.07*Math.exp(-ae/4):0
    // L'image d'impact est gardée pour le seul coup spécial, au moment où il explose.
    const ex=n-(nS+aS);u.impact.value=ex>=-2&&ex<0?1:ex>=0&&ex<2?2:0;u.blanc.value=n>=GP-3&&n<GP?.35+.3*(n-GP+3):n>=GP&&n<GP+5?.8*(1-(n-GP)/5):n>=GPF&&n<GPF+3?.5*(1-(n-GPF)/3):0
    let i=0;for(const f of [A,B])for(const m of ['LeftFoot','LeftToeBase','RightFoot','RightToeBase']){const v=f.lieu(m);v.y=Math.max(0,v.y-(m.endsWith('Foot')?.13:.05));sc.pieds.value[i++].copy(v)}
    if(rendre)sortie.dessiner(W,K)
  }
  // Les pieds de l'attaquant qui touchent le sol : leur glissement d'une image à l'autre, selon la phase du geste.
  ;(window as any).pieds=(n:number)=>[S[T0[n].g].clip+' '+T0[n].ph,...['Left','Right'].map(c=>{const f=A.lieu(c+'ToeBase');return [f.x,f.y]})]
  ;(window as any).mesurer=()=>[A.etirements(),B.etirements()]
  ;(window as any).fini=true
})()
