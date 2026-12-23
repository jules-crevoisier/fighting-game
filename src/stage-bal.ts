// Le bal du port, un soir de quatorze juillet. Guirlandes, kiosque, fanfare et
// feu d'artifice en papier découpé. La nuit est bleue, jamais noire : les
// combattants doivent rester les formes les plus franches de l'image.
import * as T from 'three'
import {Decor,lettrage,ombrePortee,type Encre2,type V} from './decor'
import {E,hasard,lumiere,mouettes,public_,type Scene} from './stage-port'

const P={
  haut:'#20385c',bas:'#35598a',lune:'#f0e3bd',nuage:'#2b4870',eau:'#27466e',reflet:'#d9a75e',
  sol:['#5f7391','#3f5173'] as Encre2,piste:'#8d7277',piste2:'#99807f',joint:'#6d5a69',ombre:'#4a4666',
  mur:[['#7e8fae','#4c5d86'],['#a08da0','#665b80'],['#6b86a5','#435a83'],['#b29a94','#73617e']] as Encre2[],toit:['#3e5480','#2b3c66'] as Encre2,
  vitre:'#f3c867',vitre2:'#e79a55',blanc:['#e6ddc8','#8d8ba6'] as Encre2,rouge:['#d6523f','#852f52'] as Encre2,
  or:['#eab14a','#a7633f'] as Encre2,bleu:['#4f7fb8','#2f4f86'] as Encre2,vert:['#5f9d86','#356a70'] as Encre2,bois:['#a9765a','#6b4a5a'] as Encre2,nuit:['#2c4166','#1d2c4c'] as Encre2
}
const FETE=['#f3c867','#e8604a','#f1ead6','#6fb3a4','#e79a55']

export function bal({root,updates,motion}:Scene){
  const h=hasard(1407)
  const face=(d:Decor,pts:[number,number][],z:number,c:string)=>d.poly(pts.map(([x,y])=>[x,y,z] as V),[c,c],[0,0,1])
  const rond=(d:Decor,x:number,y:number,r:number,z:number,c:string,n=20)=>face(d,Array.from({length:n},(_,i)=>[x+r*Math.cos(i/n*Math.PI*2),y+r*Math.sin(i/n*Math.PI*2)]),z,c)
  const ciel=new Decor(0)
  face(ciel,[[-80,-6],[80,-6],[80,45],[-80,45]],-54,P.haut)
  for(let i=0;i<40;i++){const u=-80+i*4,f=(x:number)=>9+1.1*Math.sin(x*.1)+.5*Math.sin(x*.31);face(ciel,[[u,-6],[u+4,-6],[u+4,f(u+4)],[u,f(u)]],-53.8,P.bas)}
  rond(ciel,-19,17,2.2,-53.5,P.lune,40);rond(ciel,-18.1,17.6,1.9,-53.4,P.haut,40)
  for(let i=0;i<46;i++){const x=-44+h()*88,y=10.5+h()*17,r=.07+h()*.09;face(ciel,[[x-r,y],[x,y-r],[x+r,y],[x,y+r]],-53.6,P.lune)}
  for(const [x,y,w] of [[-12,13.6,12],[20,12.4,16],[4,20,14]])face(ciel,[[x-w/2,y],[x-w*.3,y-.32],[x+w*.38,y-.26],[x+w/2,y+.05],[x+w*.2,y+.46],[x-w*.22,y+.5]],-53.2,P.nuage)
  ciel.fin(root,'Ciel')
  // --- feu d'artifice : des pétales de papier qui s'ouvrent
  const feux=Array.from({length:4},(_,k)=>{
    const d=new Decor(0),n=16+k*2,c=FETE[k],c2=FETE[(k+2)%5]
    for(let i=0;i<n;i++){
      const a=i/n*Math.PI*2,s=Math.sin(a),o=Math.cos(a),w=.09,p=(r:number,q:number):[number,number]=>[o*r-s*q,s*r+o*q]
      face(d,[p(i%2?.75:.5,0),p(i%2?1.7:1.2,-w),p(i%2?2:1.45,0),p(i%2?1.7:1.2,w)],0,i%2?c:c2)
      if(i%2)rond(d,...p(2.3,0),.08,0,c,8)
    }
    const m=d.fin(root,'Feu '+k);m.position.set([-9,2.5,12,-1][k],[13,15.6,12.4,11.4][k],-46+k*.3);return m
  })
  // --- maisons du quai, fenêtres allumées
  const v=new Decor(0);let x=-32,k=5
  while(x<33){
    k=(k*73+19)%101
    const w=2.6+k%5*.45,H=4.4+k%7*.55,z=-22-k%3,c=P.mur[k%4]
    v.boite(x+w/2,H/2,z,w,H,4,c);v.poly([[x-.12,H,z+2.05],[x+w+.12,H,z+2.05],[x+w-.25,H+1.4,z],[x+.25,H+1.4,z]],P.toit)
    v.boite(x+w*.75,H+1.4,z,.5,1.2,.6,P.toit)
    for(let i=0;i<2;i++)for(let j=0;j<Math.floor(H/1.7);j++){
      const X=x+w*(.18+i*.42),Y=.95+j*1.6,on=h()<.62
      face(v,[[X-.06,Y-.06],[X+.72,Y-.06],[X+.72,Y+1.06],[X-.06,Y+1.06]],z+2.02,P.toit[1])
      face(v,[[X,Y],[X+.66,Y],[X+.66,Y+1],[X,Y+1]],z+2.04,on?h()<.3?P.vitre2:P.vitre:P.bas)
      if(on)face(v,[[X+.29,Y],[X+.37,Y],[X+.37,Y+1],[X+.29,Y+1]],z+2.06,P.toit[1])
    }
    x+=w+(k%6===0?1:0)
  }
  // bassin et bateaux pavoisés
  v.poly([[-34,.25,-19.4],[34,.25,-19.4],[34,.05,-9.5],[-34,.05,-9.5]],[P.eau,P.eau],[0,1,0])
  for(let i=0;i<26;i++){const X=-20+i*1.6+h(),Z=-18.5+h()*7,l=.4+h()*.9;v.poly([[X,.3,Z],[X+l,.3,Z],[X+l*.8,.3,Z+.12],[X+l*.15,.3,Z+.12]],[P.reflet,P.reflet],[0,1,0])}
  for(const [X,Z,e] of [[-12.5,-13.5,P.rouge],[9.8,-14,P.vert],[15,-12.5,P.bleu]] as [number,number,Encre2][]){
    v.poly([[X-1.9,.2,Z],[X+1.7,.2,Z],[X+2.4,1.25,Z],[X-2.1,1,Z]],e,[0,0,1]);v.poly([[X-2.1,1,Z+.02],[X+2.4,1.25,Z+.02],[X+2.32,1.1,Z+.02],[X-2.07,.86,Z+.02]],P.blanc,[0,0,1])
    v.boite(X-.7,1.5,Z-.2,1.3,1,.4,P.blanc);v.boite(X-.7,1.6,Z+.02,.9,.4,.02,[P.vitre,P.vitre]);v.barre([X+.5,1.1,Z],[X+.5,5.2,Z],.05,P.bois,5)
    for(let i=0;i<9;i++){const u=i/9,p=(q:number):[number,number]=>[X+.5+q*1.9,5.1-q*3.85];const [a,b]=p(u),[c,d]=p(u+.09);face(v,[[a,b],[c,d],[(a+c)/2-.05,(b+d)/2-.34]],Z+.03,FETE[i%5])}
  }
  v.fin(root,'Port')
  // --- kiosque à musique
  const q=new Decor(0),KX=.4,KZ=-7.6,R=2.9
  q.tour(KX,0,KZ,[[R+.35,0,P.bleu],[R+.35,.3,P.bleu],[R+.1,.31,P.blanc],[R+.1,.85,P.rouge],[R+.25,.86,P.blanc],[R+.25,1,P.blanc],[0,1,P.bois]],8)
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2,c=Math.cos(a),s=Math.sin(a),b=(i+1)/8*Math.PI*2
    q.barre([KX+c*R,1,KZ+s*R],[KX+c*R,4.3,KZ+s*R],.075,P.blanc,8)
    if(i!==1&&i!==2){q.barre([KX+c*R,1.75,KZ+s*R],[KX+Math.cos(b)*R,1.75,KZ+Math.sin(b)*R],.05,P.or,5);for(let j=1;j<6;j++){const u=j/6,X=KX+R*(c+(Math.cos(b)-c)*u),Z=KZ+R*(s+(Math.sin(b)-s)*u);q.barre([X,1,Z],[X,1.75,Z],.025,P.or,4)}}
    // toit en quartiers rayés, comme une voile de cirque
    for(let j=0;j<4;j++){
      const u=a+(b-a)*j/4,w=a+(b-a)*(j+1)/4,e=j%2?P.blanc:P.rouge,g=(t:number,r:number,y:number):V=>[KX+Math.cos(t)*r,y,KZ+Math.sin(t)*r]
      q.poly([g(u,R+.55,4.2),g(w,R+.55,4.2),g(w,1,5.5),g(u,1,5.5)],e);q.poly([g(u,1,5.5),g(w,1,5.5),[KX,6.5,KZ]],e)
      q.poly([g(u,R+.56,4.25),g(w,R+.56,4.25),g((u+w)/2,R+.56,3.82)],j%2?P.rouge:P.or,[Math.cos(u),0,Math.sin(u)])
    }
  }
  q.barre([KX,6.4,KZ],[KX,7.5,KZ],.05,P.or,6);q.boule(KX,6.6,KZ,.16,.16,.16,P.or,12);face(q,[[KX+.05,7.45],[KX+.9,7.25],[KX+.05,7]],KZ,FETE[1])
  q.fin(root,'Kiosque')
  // --- piste de danse en planches
  const s=new Decor(0),zone=(pts:[number,number][],y:number,c:string)=>s.poly(pts.map(([a,b])=>[a,y,b] as V),[c,c],[0,1,0])
  zone([[-34,6],[34,6],[34,-9.5],[-34,-9.5]],-.006,P.sol[0])
  zone([[-11,6],[11,6],[11,-3.4],[-11,-3.4]],-.005,P.piste)
  for(let j=0;j<18;j++){
    const z=6-j*.522
    zone([[-11,z+.012],[11,z+.012],[11,z-.012],[-11,z-.012]],-.002,P.joint)
    for(let i=-4;i<4;i++){const X=i*2.9+(j*1.27)%2.9;if((i*5+j*3+60)%4===0)zone([[X,z-.012],[Math.min(11,X+2.9),z-.012],[Math.min(11,X+2.9),z-.51],[X,z-.51]],-.004,P.piste2);if(X>-11&&X<11)zone([[X-.012,z],[X+.012,z],[X+.012,z-.52],[X-.012,z-.52]],-.002,P.joint)}
  }
  zone([[-11.12,-3.38],[11.12,-3.38],[11.12,-3.56],[-11.12,-3.56]],-.003,P.or[0])
  // confettis tombés
  for(let i=0;i<90;i++){const X=-9+h()*18,Z=-3+h()*6.4,a=h()*3,r=.035+h()*.03;zone([[X+r*Math.cos(a),Z+r*Math.sin(a)],[X-r*Math.sin(a),Z+r*Math.cos(a)],[X-r*Math.cos(a),Z-r*Math.sin(a)],[X+r*Math.sin(a),Z-r*Math.cos(a)]],.0006,FETE[i%5])}
  s.fin(root,'Sol')
  // --- mâts et guirlandes
  const g=new Decor(0),pied:[number,number][]=[[-9.6,-3.7],[-4.6,-4.4],[5.6,-4.4],[10.2,-3.7]]
  for(const [X,Z] of pied){g.tour(X,0,Z,[[.3,0,P.blanc],[.3,.4,P.rouge],[.08,.42,P.blanc],[.06,5.2,P.blanc],[.13,5.25,P.or],[0,5.5,P.or]],10);for(let i=0;i<6;i++)g.tour(X,.6+i*.76,Z,[[.085,0,P.rouge],[.08,.36,P.rouge]],10)}
  const fil=(A:V,B:V,n:number,creux:number,fanion:boolean)=>{
    let o:V|undefined
    for(let i=0;i<=n;i++){
      const u=i/n,p:V=[A[0]+(B[0]-A[0])*u,A[1]+(B[1]-A[1])*u-creux*4*u*(1-u),A[2]+(B[2]-A[2])*u]
      if(o)g.barre(o,p,.014,P.nuit,3)
      if(i&&i<n){const c=FETE[i%5];if(fanion)g.poly([[p[0]-.17,p[1],p[2]],[p[0]+.17,p[1],p[2]],[p[0],p[1]-.42,p[2]]],[c,c],[0,0,1]);else g.boule(p[0],p[1]-.1,p[2],.085,.11,.085,[c,c],8)}
      o=p
    }
  }
  fil([-9.6,5.1,-3.7],[-4.6,5.1,-4.4],12,.5,false);fil([-4.6,5.1,-4.4],[5.6,5.1,-4.4],24,.72,false);fil([5.6,5.1,-4.4],[10.2,5.1,-3.7],12,.5,false)
  fil([-15,6.2,-9],[-4.6,4.6,-4.4],16,.7,true);fil([5.6,4.6,-4.4],[16,6.2,-9],16,.7,true);fil([-18,5.6,-3],[-9.6,4.7,-3.7],14,.6,true);fil([10.2,4.7,-3.7],[18,5.6,-3],14,.6,true)
  g.fin(root,'Guirlandes')
  // --- buvette, tonneaux, tables
  const a=new Decor(0)
  a.boite(-7,.55,-3,2.4,1.1,.7,P.bleu,P.bois);a.boite(-7,1.13,-2.98,2.6,.08,.86,P.bois)
  for(const X of [-8.15,-5.85])a.barre([X,1.1,-3.2],[X,2.75,-3.2],.05,P.blanc,6)
  for(let i=0;i<8;i++){const X=-8.35+i*.34,e=i%2?P.blanc:P.or;a.poly([[X,2.55,-2.45],[X+.34,2.55,-2.45],[X+.34,2.98,-3.5],[X,2.98,-3.5]],e);a.poly([[X,2.56,-2.45],[X+.34,2.56,-2.45],[X+.17,2.3,-2.45]],e,[0,0,1])}
  for(let i=0;i<5;i++)a.tour(-7.9+i*.4,1.17,-2.9,[[.05,0,P.vert],[.05,.2,P.vert],[.02,.27,P.vert],[.02,.34,P.or],[0,.34,P.or]],8)
  for(const [X,Z,y] of [[6.5,-2.8,0],[7.35,-3,0],[6.95,-2.9,.86]])a.tour(X,y,Z,[[.32,0,P.bois],[.34,.1,P.nuit],[.37,.14,P.bois],[.4,.42,P.bois],[.4,.46,P.nuit],[.39,.52,P.nuit],[.36,.74,P.bois],[.33,.84,P.nuit],[0,.85,P.bois]],18)
  ombrePortee(a.fin(root,'Buvette'))
  lettrage(root,'BUVETTE','#f1ead6','Coque',(u,w)=>[-8+u*2,.3+w*.62,-2.63],512,150)
  // --- fanfare et danseurs
  const gens=public_(root,motion,.12,P.bas),{ouvrier}=gens
  for(let i=0;i<4;i++)ouvrier(-1+i*.95,1,-7+(i%2)*.4,P.rouge,P.nuit,P.or,i%2?0:1,i*.9)
  const H=[P.blanc,P.bleu,P.or,P.rouge,P.vert]
  for(let i=0;i<10;i++){const X=[-10.4,-9.5,-5.3,-4.4,-3.6,4.3,5.2,8.6,9.4,10.6][i];ouvrier(X,0,-4.1-(i*7%5)*.28,H[i%5],P.nuit,H[(i*2+1)%5],i%3,i*1.7)}
  updates.push(lumiere(P.ombre,.4),gens.bouger,mouettes(root,1,.35,P.bas),t=>{
    feux.forEach((m,i)=>{
      // chaque fusée : ouverture nette, tenue, puis disparition par le centre
      const u=((t*.42+i*.29)%1),o=1-(1-Math.min(1,u*3.2))**3,z=u>.72?1-(u-.72)/.28:1
      m.scale.set(o*2.1*(.7+.3*z)+.001,o*2.1*(.7+.3*z)-u*.2+.001,1);m.visible=u<.94;m.rotation.z=i+u*.12
    })
  })
}
