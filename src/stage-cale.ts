// La cale sèche. Un chalutier est au sec, moitié repeint : le rouge neuf
// avance sur l'ancien. Tout est modelé en aplats à deux encres (src/decor.ts).
// Règle de lecture : le décor reste plus clair et plus gris que les combattants,
// les encres franches (jaune, vermillon, blanc) sont réservées à la piste.
import * as T from 'three'
import {Decor,lettrage,ombrePortee,type Encre2,type V} from './decor'
import type {Update} from './stage-kit'
import type {Impulse} from './stage-light'

const E={
  ciel:'#c3d6cd',nuage:'#dbe5d8',nuageB:'#b2cac4',
  beton:['#b3bfb2','#8a9f9d'] as Encre2,dalle:['#a9b7ac','#8a9f9d'] as Encre2,joint:'#93a59f',
  mur:['#9fb0a9','#6e8a8c'] as Encre2,flaque:'#c9dcd5',ombre:'#7f9799',
  carene:['#c9705c','#86475a'] as Encre2,neuf:['#d9563f','#93304a'] as Encre2,
  coque:['#4f8596','#2f5a72'] as Encre2,liston:['#e6dcb8','#a3aca0'] as Encre2,
  blanc:['#e9ebdf','#a4bac0'] as Encre2,bois:['#c79a63','#8a5f52'] as Encre2,
  fer:['#6f8c92','#456570'] as Encre2,toit:['#7f979d','#5c7885'] as Encre2,orange:['#e08a4a','#a34f4b'] as Encre2,
  peau:['#d79a7c','#9d5a5a'] as Encre2,bleu:['#5a86a6','#38587c'] as Encre2,jaune:['#dcb04c','#a8733f'] as Encre2,
  vert:['#6f9c86','#456f6c'] as Encre2,encre:['#3b5560','#2a404d'] as Encre2
}
const lisse=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
const HZ=-6.2                                    // plan milieu du navire

/** Point de coque. u : poupe → étrave, v : quille → pavois. */
function coque(u:number,v:number):V{
  const x=-10.5+u*18.6+Math.max(0,u-.8)*(v*v*11)
  const livet=4.15+1.9*Math.pow(Math.max(0,u-.35)/.65,2)+.35*Math.pow(1-u,3)
  const y=.86+(livet-.86)*v
  const bau=2.3*Math.pow(Math.sin(Math.PI*Math.min(.5,.18+u*.62)),.8)*(1-Math.pow(Math.max(0,(u-.6)/.4),2.2))
  const flanc=Math.pow(Math.sin(Math.min(1,v*1.35+.03)*Math.PI/2),.62)*(1+.16*v*Math.max(0,u-.45))
  return [x,y,HZ+bau*flanc]
}
const vDe=(u:number,y:number)=>{const a=coque(u,0)[1],b=coque(u,1)[1];return Math.min(1,Math.max(0,(y-a)/(b-a)))}

export function cale({root,updates,motion}:{root:T.Group,updates:Update[],motion:Impulse}){
  // --- ciel et ville
  const fond=new Decor(0)
  const face=(pts:[number,number][],z:number,c:string)=>fond.poly(pts.map(([x,y])=>[x,y,z] as V),[c,c],[0,0,1])
  face([[-70,-3],[70,-3],[70,40],[-70,40]],-52,E.ciel)
  for(const [x,y,w,h] of [[-17,11.5,15,1.5],[-9,13.2,9,1.1],[14,9.4,18,1.4],[21,11,9,1.2],[2,16.4,12,1.2],[-30,8.2,14,1.2],[34,14,12,1.5]]){
    const n=9,haut:[number,number][]=[]
    for(let i=0;i<=n;i++)haut.push([x+w*(i/n-.5),y+h*(.35+.65*Math.sin(Math.PI*i/n))*(i%2?1:.74)])
    face([[x-w*.56,y-.22],[x+w*.5,y-.22],[x+w*.56,y+.3],[x-w*.5,y+.3]],-51.8,E.nuageB)
    for(let i=0;i<n;i++)face([[haut[i][0],y],[haut[i+1][0],y],haut[i+1],haut[i]],-51.6,E.nuage)
  }
  const ville=new Decor(.46)
  let x=-34,k=3
  while(x<36){
    k=(k*73+19)%101
    const w=2.7+k%5*.42,h=4.3+k%7*.52,z=-27-k%3
    const c:Encre2=[['#e8e6d6','#b0c0be'],['#d9c9a8','#a59f96'],['#b9cfc6','#8ba9a9'],['#e2d3c4','#ab9f9f']][k%4] as Encre2
    ville.boite(x+w/2,h/2,z,w,h,4,c)
    ville.poly([[x-.12,h,z+2.05],[x+w+.12,h,z+2.05],[x+w-.25,h+1.5,z],[x+.25,h+1.5,z]],E.toit)
    ville.boite(x+w*.8,h+1.5,z,.5,1.3,.6,['#c98a76','#935f64'])
    for(let i=0;i<2;i++)for(let j=0;j<Math.floor(h/1.7);j++)ville.poly(([[0,0],[.62,0],[.62,.95],[0,.95]] as [number,number][]).map(([a,b])=>[x+w*(.2+i*.42)+a,.95+j*1.6+b,z+2.02] as V),E.toit,[0,0,1])
    x+=w+(k%6===0?1.1:0)
  }
  ville.tour(18.5,0,-24,[[1.35,0,E.blanc],[1.22,2.4,E.carene],[1.1,4.8,E.blanc],[.98,7.2,E.carene],[.9,9,E.blanc],[1.25,9.1,E.fer],[1.25,9.35,E.fer],[.62,9.36,E.fer],[.62,10.7,E.jaune],[.85,10.75,E.fer],[0,11.8,E.fer]])
  // grue de quai
  ville.barre([-15,0,-21],[-15,10.5,-21],.38,E.jaune,4);ville.barre([-16.5,8.7,-21],[-4.5,13.6,-21],.3,E.jaune,4,.12)
  ville.barre([-15,12.8,-21],[-4.5,13.6,-21],.05,E.fer,4);ville.barre([-15,10.5,-21],[-15,12.8,-21],.16,E.jaune,4)
  ville.boite(-15.8,9.4,-21,2,1.6,1.6,E.jaune);ville.barre([-5.2,13.3,-21],[-5.2,8,-21],.04,E.fer,4)
  // --- bajoyers de la cale
  const g=new Decor(.1)
  for(let i=0;i<4;i++)g.boite(0,.42+i*.62,-11.3-i*.72,64,.62,1.5,E.mur,E.beton)
  g.boite(0,2.86,-14.2,64,.12,1.2,E.beton)
  for(let i=-15;i<16;i++){g.barre([i*2,2.9,-13.8],[i*2,3.75,-13.8],.035,E.fer,5)}
  g.barre([-31,3.75,-13.8],[31,3.75,-13.8],.04,E.fer,5);g.barre([-31,3.35,-13.8],[31,3.35,-13.8],.03,E.fer,5)
  // --- sol : dalles, joints, flaques, ombre du navire
  const sol=new Decor(0),H=.0005
  sol.poly([[-32,-.004,6],[32,-.004,6],[32,-.004,-12],[-32,-.004,-12]],E.beton,[0,1,0])
  const zone=(pts:[number,number][],y:number,c:string)=>sol.poly(pts.map(([a,b])=>[a,y,b] as V),[c,c],[0,1,0])
  for(let i=-7;i<8;i++)for(let j=0;j<4;j++)if((i*7+j*5+70)%4===0)zone([[i*3.2+.02,-2.7*j+3.6],[i*3.2+3.18,-2.7*j+3.6],[i*3.2+3.18,-2.7*j+.92],[i*3.2+.02,-2.7*j+.92]],-.003,E.dalle[0])
  for(let i=-7;i<9;i++)zone([[i*3.2-.02,6],[i*3.2+.02,6],[i*3.2+.02,-10.5],[i*3.2-.02,-10.5]],-.002,E.joint)
  for(let j=-1;j<5;j++)zone([[-32,.93-2.7*j+.018],[32,.93-2.7*j+.018],[32,.93-2.7*j-.018],[-32,.93-2.7*j-.018]],-.002,E.joint)
  const ov:[number,number][]=[]
  for(let i=0;i<=20;i++)ov.push([-9.4+i*.84,-3.2-.25*Math.sin(i*.6)-Math.max(0,i-14)*.38])
  for(let i=0;i<20;i++)zone([[ov[i][0],-10.5],[ov[i][0],ov[i][1]],[ov[i+1][0],ov[i+1][1]],[ov[i+1][0],-10.5]],-.001,E.ombre)
  // La flaque renvoie le ciel, et le rouge de la carène là où elle passe dessous.
  const flaque=(cx:number,cz:number,rx:number,rz:number,s:number)=>{
    const pts:[number,number][]=[]
    for(let i=0;i<18;i++){const a=i/18*Math.PI*2,r=1+.17*Math.sin(3*a+s)+.09*Math.sin(5*a+2*s);pts.push([cx+rx*r*Math.cos(a),cz+rz*r*Math.sin(a)])}
    zone(pts,H,E.flaque)
    zone([[cx-rx*.5,cz-rz*.5],[cx+rx*.45,cz-rz*.42],[cx+rx*.3,cz-rz*.2],[cx-rx*.42,cz-rz*.24]],H*2,'#c79486')
  }
  flaque(-3.1,-1.75,1.05,.3,1);flaque(3.9,1.9,1.5,.34,2.4);flaque(6.6,-2,.9,.26,.4);flaque(-6.8,1.2,1.1,.3,3)
  // marque de tirant peinte au sol
  zone([[-.9,2.55],[.9,2.55],[.9,2.68],[-.9,2.68]],H,'#d8b659');zone([[-.065,2.1],[.065,2.1],[.065,3.1],[-.065,3.1]],H,'#d8b659')
  // --- le chalutier
  const n=new Decor(.06),front=.56                 // front de la peinture neuve
  const bande=(u0:number,u1:number,nu:number,y0:(u:number)=>number,y1:(u:number)=>number,e:Encre2,nv=5)=>
    n.nappe((u,v)=>{const w=u0+(u1-u0)*u,a=vDe(w,y0(w)),b=vDe(w,y1(w));return coque(w,a+(b-a)*v)},nu,[{v0:0,v1:1,e,n:nv}])
  const flot=(u:number)=>2.02+.16*u,bas=()=>.86,livet=(u:number)=>coque(u,1)[1]
  bande(0,front,34,bas,flot,E.carene,8);bande(front,1,30,bas,flot,E.neuf,8)
  bande(0,1,60,flot,u=>flot(u)+.13,E.blanc,1)
  bande(0,1,60,u=>flot(u)+.13,u=>livet(u)-.62,E.coque,8)
  bande(0,1,60,u=>livet(u)-.62,u=>livet(u)-.5,E.liston,1)
  bande(0,1,60,u=>livet(u)-.5,livet,E.coque,3)
  // coulures du rouge neuf sur l'ancien
  for(let i=0;i<9;i++){
    const y=.95+i*.125,u=front-.004-.012*((i*37)%5)/5
    n.nappe((a,v)=>{const w=u+(front+.004-u)*a,yy=y+.12*v,p=coque(w,vDe(w,yy));return [p[0],p[1],p[2]+.012]},3,[{v0:0,v1:1,e:E.neuf,n:1}])
  }
  // quille, tins et accores
  n.boite(-1.6,.74,HZ,17.4,.26,.3,E.neuf)
  for(let i=0;i<9;i++){n.boite(-9.2+i*2,.3,HZ+.1,.62,.6,1.5,E.bois);n.boite(-9.2+i*2,.12,HZ+.1,.86,.24,1.9,E.fer)}
  for(const [u,dx] of [[.12,-.3],[.3,0],[.49,.1],[.68,.2],[.84,.5]]){const p=coque(u,vDe(u,2.7));n.barre([p[0]+dx,0,p[2]+1.35],[p[0],p[1],p[2]+.02],.085,E.bois,6)}
  // superstructure
  n.boite(-6.2,5.35,HZ,4.4,2.2,2.6,E.blanc);n.boite(-6,7.3,HZ,3.2,1.8,2.2,E.blanc);n.boite(-5.9,8.3,HZ,3.8,.16,2.7,E.carene)
  for(let i=0;i<4;i++)n.poly([[-7.35+i*.76,7.05,HZ+1.12],[-6.75+i*.76,7.05,HZ+1.12],[-6.75+i*.76,7.85,HZ+1.12],[-7.35+i*.76,7.85,HZ+1.12]],E.encre,[0,0,1])
  n.barre([-5.6,8.3,HZ],[-5.6,13,HZ],.12,E.jaune,6,.06);n.barre([2.8,5,HZ],[2.8,11.4,HZ],.14,E.jaune,6,.08);n.barre([2.8,7,HZ],[-2.4,9.8,HZ],.09,E.jaune,6)
  for(const [a,b] of [[[-5.6,12.6],[2.8,11.2]],[[2.8,11.2],[9.6,6.6]],[[-5.6,12.6],[-10.6,5]]])n.barre([a[0],a[1],HZ],[b[0],b[1],HZ],.022,E.encre,4)
  // échafaudage du peintre
  const ze=HZ+3.35
  for(const px of [-.9,2.6])for(const pz of [ze-.4,ze+.4])n.barre([px,0,pz],[px,3.7,pz],.035,E.fer,6)
  n.boite(.85,1.86,ze,4,.07,.95,E.bois);n.barre([-.9,2.75,ze+.4],[2.6,2.75,ze+.4],.028,E.fer,6)
  n.barre([-.9,.1,ze+.4],[2.6,1.8,ze+.4],.024,E.fer,5)
  for(const [px,e] of [[-.5,E.neuf],[-.12,E.neuf],[2.2,E.coque]] as [number,Encre2][]){n.tour(px,1.9,ze+.1,[[.15,0,e],[.15,.3,E.blanc],[.13,.31,e],[0,.31,e]],14)}
  // --- accastillage de part et d'autre de la piste
  const a=new Decor(0)
  const bidon=(X:number,Z:number,e:Encre2,y=0)=>a.tour(X,y,Z,[[.3,0,e],[.3,.29,e],[.325,.3,e],[.325,.34,e],[.3,.35,e],[.3,.6,e],[.325,.61,e],[.325,.65,e],[.3,.66,e],[.3,.9,E.blanc],[.28,.91,e],[0,.9,e]],22)
  const caisse=(X:number,Y:number,Z:number,e:Encre2,t=0)=>{a.boite(X+t,Y+.17,Z,.86,.34,.56,e);a.boite(X+t,Y+.35,Z,.92,.05,.62,e);a.boite(X+t,Y+.18,Z+.285,.34,.09,.01,E.encre)}
  caisse(-5.7,0,-1.9,E.bleu);caisse(-5.7,.38,-1.9,E.vert,.06);caisse(-5.65,.76,-1.9,E.bleu,-.05);caisse(-6.75,0,-2,E.vert);caisse(-6.7,.38,-2,E.blanc,.04)
  bidon(5.55,-2.2,E.vert);bidon(6.25,-2.45,E.carene);bidon(5.9,-2.35,E.jaune,.92)
  for(const [X,Z,r] of [[-4.55,-2.35,.3],[-4.05,-2.6,.25],[7.2,-2,.33]] as [number,number,number][]){a.boule(X,r,Z,r,r,r,E.orange,18);a.tour(X,r*1.9,Z,[[.06,0,E.encre],[.06,.14,E.encre],[0,.14,E.encre]],8)}
  for(const X of [-8.6,8.8])a.tour(X,0,-1.6,[[.36,0,E.encre],[.3,.12,E.encre],[.2,.2,E.encre],[.19,.56,E.encre],[.34,.62,E.encre],[.36,.76,E.encre],[.28,.84,E.encre],[0,.85,E.encre]],20)
  for(let i=0;i<4;i++)a.tour(4.55,.05+i*.075,-2.55,[[.2,-.04,E.bois],[.42-.02*i,-.03,E.bois],[.45-.02*i,0,E.bois],[.42-.02*i,.035,E.bois],[.2,.04,E.bois]],20)
  fond.fin(root,'Ciel')
  ville.fin(root,'Port');g.fin(root,'Bajoyers');sol.fin(root,'Sol');n.fin(root,'Chalutier');ombrePortee(a.fin(root,'Accastillage'))
  // --- lettrage de coque, posé sur la courbe
  const pose=(u0:number,u1:number,y0:number,y1:number)=>(u:number,v:number):V=>{
    const w=u0+(u1-u0)*u,p=coque(w,vDe(w,y0+(y1-y0)*v));return [p[0],p[1],p[2]+.04]
  }
  lettrage(root,'LA ROGNE','#e6e8dc','Coque',pose(.79,.93,3.9,4.55),1024,220)
  lettrage(root,'PG 734 218','#e6e8dc','Coque',pose(.17,.42,2.75,3.55),1024,200)
  // --- ouvriers qui regardent : ils sautent quand un coup porte
  const gens:{m:T.Mesh,x:number,z:number,y:number,s:number}[]=[]
  const ouvrier=(X:number,Y:number,Z:number,haut:Encre2,bas:Encre2,tete:Encre2,geste:number,s:number)=>{
    const o=new Decor(.16)
    for(const d of [-.1,.1]){o.barre([d,.06,0],[d*.9,.82,0],.085,bas,8,.1);o.boule(d,.05,.05,.09,.06,.15,E.encre,10)}
    o.boule(0,1.08,0,.22,.34,.15,haut,14)
    for(const d of [-1,1]){
      const leve=geste===2||geste===1&&d>0
      const c:V=leve?[d*.38,1.42,.05]:[d*.31,1.02,.1],h:V=leve?[d*.3,1.76,.08]:[d*.08,1.08,.24]
      o.barre([d*.2,1.3,0],c,.065,haut,7);o.barre(c,h,.05,E.peau,7);o.boule(h[0],h[1],h[2],.065,.065,.065,E.peau,8)
    }
    o.boule(0,1.6,0,.125,.15,.13,E.peau,12);o.tour(0,1.64,0,[[.14,0,tete],[.14,.06,tete],[.12,.11,tete],[.07,.16,tete],[0,.18,tete]],12)
    const m=o.fin(root,'Ouvrier');m.position.set(X,Y,Z);gens.push({m,x:X,z:Z,y:Y,s})
  }
  ouvrier(1.05,1.9,ze-.05,E.bleu,E.encre,E.jaune,1,.4);ouvrier(1.75,1.9,ze,E.blanc,E.bleu,E.carene,0,2)
  ouvrier(-7.9,0,-3.1,E.jaune,E.jaune,E.encre,2,1.1);ouvrier(-8.7,0,-3.4,E.vert,E.encre,E.blanc,0,3)
  ouvrier(7.9,0,-3.2,E.blanc,E.encre,E.bleu,1,4.2);ouvrier(8.7,0,-3.6,E.carene,E.bleu,E.encre,2,5)
  for(let i=0;i<7;i++)ouvrier(-12+i*4.1+(i%3)*.5,2.92,-14.1,[E.vert,E.blanc,E.jaune,E.bleu][i%4],E.encre,[E.carene,E.encre,E.jaune][i%3],i%3,i*1.7)
  // --- goélands
  const vol=[0,1,2].map(i=>{
    const o=new Decor(0),B:Encre2=['#f1f2e9','#a9bfc4'],G:Encre2=['#8fa8ae','#6d8791']
    o.boule(0,0,0,.34,.11,.12,B,10);o.boule(.33,.05,0,.1,.09,.08,B,8);o.barre([.4,.04,0],[.54,.02,0],.03,E.jaune,5,.005)
    const corps=o.fin(root,'Goéland')
    const ailes=[-1,1].map(d=>{const w=new Decor(0);w.poly([[.16,0,0],[-.18,0,0],[-.2,.02,d*.55],[.1,.02,d*.6]],B,[0,1,0]);w.poly([[.1,.02,d*.6],[-.2,.02,d*.55],[-.32,0,d*1.15]],G,[0,1,0]);const m=w.fin(corps,'Aile');return m})
    return {corps,ailes,i}
  })
  updates.push(t=>{
    for(const o of gens){
      const k=motion.at(o.x,o.z),idle=Math.abs(Math.sin(t*2.1+o.s))*.012
      o.m.position.y=o.y+idle+Math.abs(Math.sin(t*9+o.s))*k*.34
      o.m.rotation.z=Math.sin(t*1.3+o.s)*.03;o.m.scale.y=1+idle*.8
    }
    for(const {corps,ailes,i} of vol){
      const a=t*(.16+.03*i)+i*2.1
      corps.position.set(Math.cos(a)*(8+i*3)-2,7.4+i*1.1+.35*Math.sin(a*2),-17+Math.sin(a)*4)
      corps.rotation.y=-a-Math.PI/2
      const b=Math.sin(t*4.2+i*2)*lisse(.5+.9*Math.sin(t*.7+i))*.62
      ailes[0].rotation.x=b;ailes[1].rotation.x=-b
    }
  })
}
