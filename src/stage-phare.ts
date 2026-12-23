// La jetée du phare, au soleil couchant, par gros temps. La mer est un décor
// de théâtre : des plans découpés qui coulissent les uns devant les autres et
// se soulèvent quand un coup porte.
import * as T from 'three'
import {Decor,lettrage,ombrePortee,type Encre2,type V} from './decor'
import {E,hasard,lumiere,mouettes,public_,type Scene} from './stage-port'

const P={
  haut:'#6d88a6',milieu:'#97a5b2',bas:'#d9a98f',ras:'#edc497',soleil:'#f6e2b6',nuage:'#7d93ab',nuageB:'#b9a5a5',
  pierre:['#a9aeb0','#707f92'] as Encre2,pave:['#9ba4aa','#707f92'] as Encre2,joint:'#7f8c99',ombre:'#667690',mouille:'#c2b2ae',
  blanc:['#efe9d8','#a3a3b4'] as Encre2,rouge:['#d4604c','#86405a'] as Encre2,fer:['#5b7086','#3b4d68'] as Encre2,
  ecume:'#eef0e4'
}
const MER=['#5b8296','#4c758c','#3e6780','#335a74','#2a4e68']

export function phare({root,updates,motion}:Scene){
  const plat=(d:Decor,pts:[number,number][],z:number,c:string)=>d.poly(pts.map(([x,y])=>[x,y,z] as V),[c,c],[0,0,1])
  const h=hasard(77)
  // --- ciel en bandes, soleil bas, nuages étirés
  const ciel=new Decor(0)
  plat(ciel,[[-80,-6],[80,-6],[80,45],[-80,45]],-54,P.haut)
  const bande=(y:number,a:number,c:string,z:number)=>{
    for(let i=0;i<40;i++){const u=-80+i*4,f=(x:number)=>y+a*Math.sin(x*.11+y)+a*.5*Math.sin(x*.27);plat(ciel,[[u,-6],[u+4,-6],[u+4,f(u+4)],[u,f(u)]],z,c)}
  }
  bande(13,1,P.milieu,-53.8);bande(8.2,.7,P.bas,-53.6);bande(4.6,.4,P.ras,-53.4)
  const disque=(x:number,y:number,r:number,z:number,c:string)=>plat(ciel,Array.from({length:40},(_,i)=>[x+r*Math.cos(i/20*Math.PI),y+r*Math.sin(i/20*Math.PI)]),z,c)
  disque(9,5.2,3.7,-53.2,P.soleil)
  for(const [x,y,w,c] of [[6,7.6,11,P.nuageB],[13,4.1,9,P.nuageB],[-14,14.5,19,P.nuage],[22,16.5,22,P.nuage],[-28,9.6,16,P.nuageB]] as [number,number,number,string][])
    plat(ciel,[[x-w/2,y],[x-w*.3,y-.32],[x+w*.38,y-.26],[x+w/2,y+.05],[x+w*.2,y+.42],[x-w*.22,y+.5]],-53,c)
  ciel.fin(root,'Ciel')
  // --- mer en plans découpés
  const lames=MER.map((c,i)=>{
    const d=new Decor(0),pas=3.4-i*.32,creux=.46+i*.1,z=-34+i*6.1
    for(let k=-14;k<15;k++){
      const x=k*pas,haut:[number,number][]=[]
      // crête en volute : montée douce, retombée courte
      for(let j=0;j<=10;j++){const u=j/10;haut.push([x+pas*u,creux*(u<.72?Math.pow(u/.72,1.9):Math.pow((1-u)/.28,.62))])}
      for(let j=0;j<10;j++){
        plat(d,[[haut[j][0],-5],[haut[j+1][0],-5],haut[j+1],haut[j]],0,c)
        const e=.045+.055*Math.sin(j/10*Math.PI)
        if(j>2)plat(d,[[haut[j][0],haut[j][1]-e*(1+i*.3)],[haut[j+1][0],haut[j+1][1]-e*(1+i*.3)],haut[j+1],haut[j]],.02,P.ecume)
      }
      if((k*5+i*3)%4===0)plat(d,[[x+pas*.1,-.35],[x+pas*.55,-.42],[x+pas*.62,-.36],[x+pas*.2,-.29]],.02,MER[Math.max(0,i-1)])
    }
    const m=d.fin(root,'Lame '+i);m.position.set(0,.9-i*.17,z);return {m,i,pas,y:.9-i*.17}
  })
  // chalutier qui rentre, ballotté entre deux lames
  const b=new Decor(.22,P.milieu)
  b.poly([[-2.2,0,0],[2,0,0],[2.9,1.35,0],[-2.4,1.1,0]],E.coque,[0,0,1]);b.poly([[-2.42,1.1,.02],[2.9,1.35,.02],[2.8,1.18,.02],[-2.38,.94,.02]],P.blanc,[0,0,1])
  b.boite(-1,1.75,-.2,1.5,1.3,.4,P.blanc);b.boite(-1,2.45,-.2,1.8,.12,.5,P.rouge);b.barre([.6,1.2,-.1],[.6,4.4,-.1],.06,P.fer,6);b.barre([.6,4.2,-.1],[2.8,1.35,-.1],.02,P.fer,4)
  const bateau=b.fin(root,'Chalutier');bateau.position.set(10.5,.6,-25)
  // --- phare
  const f=new Decor(.05,P.bas),X=-5.6,Z=-9.5
  f.tour(X,0,Z,[[3.1,0,P.pierre],[3,.9,P.pierre],[2.35,.92,P.pierre],[2.3,1.5,P.pierre],[2.05,1.52,P.blanc],[1.88,3.3,P.blanc],[1.72,5.1,P.rouge],[1.56,6.9,P.blanc],[1.42,8.6,P.rouge],[1.3,10,P.blanc],[1.95,10.2,P.fer],[1.95,10.42,P.fer],[1.02,10.43,P.fer],[1.02,12,['#f6d98a','#dba254']],[1.28,12.05,P.rouge],[.9,12.75,P.rouge],[.2,13.2,P.rouge],[.12,13.9,P.fer],[0,13.95,P.fer]],28)
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2;f.barre([X+1.88*Math.cos(a),10.4,Z+1.88*Math.sin(a)],[X+1.88*Math.cos(a),11.1,Z+1.88*Math.sin(a)],.03,P.fer,4)}
  f.tour(X,11.05,Z,[[1.92,0,P.fer],[1.92,.07,P.fer]],28)
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2;f.barre([X+1.04*Math.cos(a),10.4,Z+1.04*Math.sin(a)],[X+1.04*Math.cos(a),12,Z+1.04*Math.sin(a)],.045,P.fer,4)}
  f.boite(X+.25,2.35,Z+2,.85,1.65,.12,E.encre);f.boite(X+.25,3.24,Z+2,1.1,.14,.3,P.pierre)
  for(const y of [4.6,6.4,8.1])f.boite(X+.3,y,Z+1.85-(y-4.6)*.1,.36,.62,.1,E.encre)
  // maison du gardien
  f.boite(X+4.3,1.35,Z-.3,3.6,2.7,2.4,P.blanc);f.poly([[X+2.3,2.7,Z+1.05],[X+6.3,2.7,Z+1.05],[X+6,3.75,Z-.3],[X+2.6,3.75,Z-.3]],E.coque)
  for(const dx of [3.3,5.2])f.boite(X+dx,1.5,Z+.93,.7,.9,.06,['#f6d98a','#dba254']);f.boite(X+4.25,1.1,Z+.93,.72,1.6,.06,P.rouge)
  // --- parapet, tétrapodes et lampadaires
  const g=new Decor(0)
  for(let i=-11;i<12;i++){g.boite(i*2.05,.5,-4.7,2.01,1,.8,i%3?P.pierre:P.pave);g.boite(i*2.05,1.06,-4.7,2.05,.14,.98,P.blanc)}
  for(let i=0;i<13;i++){
    const x=-14+i*2.4+h()*.8,y=.35+h()*.5,z=-6.3-h()*.9,r=h()*3
    for(let k=0;k<3;k++){const a=r+k*2.09;g.barre([x,y,z],[x+.8*Math.cos(a),y-.32,z+.5*Math.sin(a)],.27,P.pierre,7,.19)}
    g.barre([x,y,z],[x+.1,y+.92,z],.27,P.pierre,7,.19)
  }
  for(const x of [-9.4,2.6,8.9]){g.tour(x,0,-3.9,[[.16,0,P.fer],[.16,.3,P.fer],[.07,.4,P.fer],[.055,3.5,P.fer],[.2,3.55,P.fer],[.16,3.6,['#f6d98a','#dba254']],[.22,4,['#f6d98a','#dba254']],[.26,4.02,P.fer],[0,4.25,P.fer]],12)}
  g.fin(root,'Parapet')
  f.fin(root,'Phare')
  lettrage(root,'PASSE DU LEST','#7c4a5e','Coque',(u,v)=>[3.4+u*4.6,.22+v*.62,-4.28],1024,140)
  // --- sol pavé et mouillé
  const s=new Decor(0),zone=(pts:[number,number][],y:number,c:string)=>s.poly(pts.map(([x,z])=>[x,y,z] as V),[c,c],[0,1,0])
  zone([[-32,6],[32,6],[32,-5],[-32,-5]],-.004,P.pierre[0])
  for(let j=0;j<8;j++){
    const z=5.6-j*1.35
    zone([[-32,z+.02],[32,z+.02],[32,z-.02],[-32,z-.02]],-.002,P.joint)
    for(let i=-9;i<9;i++){const x=i*2.6+(j%2)*1.3;zone([[x-.018,z],[x+.018,z],[x+.018,z-1.35],[x-.018,z-1.35]],-.002,P.joint);if((i*7+j*5+90)%5===0)zone([[x+.02,z-.02],[x+2.58,z-.02],[x+2.58,z-1.33],[x+.02,z-1.33]],-.003,P.pave[0])}
  }
  for(const [cx,cz,rx,rz,q] of [[-2.6,-1.9,1.5,.3,1],[3.6,1.7,1.7,.36,2.2],[7,-2.4,1.2,.3,.4],[-6.6,.9,1.3,.34,3.1]]){
    const c=(k:number):[number,number][]=>Array.from({length:18},(_,i)=>{const a=i/9*Math.PI,r=k*(1+.17*Math.sin(3*a+q)+.09*Math.sin(5*a+2*q));return [cx+rx*r*Math.cos(a),cz+rz*r*Math.sin(a)]})
    zone(c(1),.0005,P.mouille);zone(c(.55),.001,P.ras)
  }
  s.fin(root,'Sol')
  // --- casiers, bouées, bitte
  const a=new Decor(0)
  const casier=(x:number,y:number,z:number,e:Encre2)=>{
    a.boite(x,y+.04,z,1.1,.08,.7,E.bois)
    for(const dx of [-.5,0,.5])for(let k=0;k<6;k++){const u=k/6*Math.PI,v=(k+1)/6*Math.PI;a.barre([x+dx,y+.08+.46*Math.sin(u),z-.33*Math.cos(u)],[x+dx,y+.08+.46*Math.sin(v),z-.33*Math.cos(v)],.035,E.bois,5)}
    for(let k=1;k<6;k++){const u=k/6*Math.PI;a.barre([x-.52,y+.08+.46*Math.sin(u),z-.33*Math.cos(u)],[x+.52,y+.08+.46*Math.sin(u),z-.33*Math.cos(u)],.02,e,4)}
  }
  casier(-5.6,0,-2.3,E.vert);casier(-6.9,0,-2.5,E.vert);casier(-6.2,.58,-2.4,P.rouge);casier(6.1,0,-2.4,E.vert)
  for(const [x,z,r,e] of [[-4.6,-2.6,.27,E.orange],[7.3,-2.5,.32,E.orange],[7.9,-2.2,.24,P.blanc]] as [number,number,number,Encre2][]){a.boule(x,r,z,r,r,r,e,16);a.tour(x,r*1.9,z,[[.05,0,E.encre],[.05,.13,E.encre],[0,.13,E.encre]],8)}
  // bouée couronne accrochée au parapet
  for(let k=0;k<16;k++){const u=k/8*Math.PI,v=(k+1)/8*Math.PI;a.barre([-1.9+.36*Math.cos(u),.62+.36*Math.sin(u),-4.18],[-1.9+.36*Math.cos(v),.62+.36*Math.sin(v),-4.18],.1,k%4<2?P.rouge:P.blanc,8)}
  ombrePortee(a.fin(root,'Accastillage'))
  // --- faisceau du phare : une bande plate qui balaie
  const fais=new Decor(0);fais.poly([[0,-.12,0],[34,-2.6,0],[34,2.6,0],[0,.12,0]],['#f0d9a4','#f0d9a4'],[0,0,1])
  const faisceau=fais.fin(root,'Faisceau');faisceau.position.set(X,11.2,Z-.6)
  const gens=public_(root,motion,.14,P.bas),{ouvrier}=gens
  ouvrier(-8.1,0,-3.3,E.jaune,E.jaune,E.jaune,2,1);ouvrier(-7.4,0,-3.6,E.bleu,E.encre,P.blanc,0,2.3)
  ouvrier(4.4,1.12,-4.75,P.rouge,E.encre,E.jaune,2,3.1);ouvrier(5.2,1.12,-4.75,E.jaune,E.encre,E.encre,1,4.4);ouvrier(8.4,0,-3.4,E.vert,E.encre,P.rouge,0,.6)
  ouvrier(1.1,1.12,-4.75,P.blanc,E.bleu,P.rouge,1,5.2);ouvrier(.3,1.12,-4.75,E.vert,E.encre,E.encre,0,1.9)
  updates.push(lumiere(P.ombre,.55),gens.bouger,mouettes(root,3,.1,P.bas),t=>{
    for(const {m,i,pas,y} of lames){
      m.position.x=((t*(.5+i*.16)*(i%2?1:.8))%pas)-pas/2
      m.position.y=y+.16*Math.sin(t*.9+i*1.3)+motion.wash*(.12+i*.07)
    }
    bateau.position.y=.55+.24*Math.sin(t*.9+.6);bateau.rotation.z=.07*Math.sin(t*.9);bateau.position.x=10.5-(t*.12)%4
    // vu de face, un faisceau tournant s'allonge puis s'écrase
    const c=Math.cos(t*.55);faisceau.scale.set(Math.abs(c)<.06?.06:c,1,1)
  })
}
