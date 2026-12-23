// La criée, cinq heures du matin. On a poussé les caisses pour faire de la
// place ; les acheteurs restent sur leurs gradins et parient au cadran.
import * as T from 'three'
import {Decor,lettrage,ombrePortee,type Encre2,type V} from './decor'
import {E,hasard,lumiere,public_,type Scene} from './stage-port'

const P={
  carreau:['#dfe6dc','#a5bbbd'] as Encre2,carreau2:['#d2ddd4','#a5bbbd'] as Encre2,frise:['#5f9aa0','#3e6d7d'] as Encre2,
  fer:['#7da2a6','#527684'] as Encre2,toit:['#8fb0b0','#64878f'] as Encre2,verre:'#eef0dc',glace:['#e8f0ea','#b2cdd2'] as Encre2,
  sol:'#b4c5bf',sol2:'#aabdb8',joint:'#93aaa8',ombre:'#7c989d',eau:'#d5e3dc',rigole:'#6d8d94',
  caisse:['#eceee3','#a9bcc4'] as Encre2,bleu:['#5587a8','#365a7e'] as Encre2,rouge:['#cf5f4e','#85405a'] as Encre2,
  lampe:['#f4dc94','#d8a65c'] as Encre2,argent:['#c3d3d6','#7d9cab'] as Encre2,rose:['#e0a08c','#a5616a'] as Encre2,bois:['#c39c6c','#876356'] as Encre2
}
export function criee({root,updates,motion}:Scene){
  const h=hasard(31)
  // --- murs carrelés et verrière
  const m=new Decor(.06,'#d9e6dc')
  m.boite(0,3.6,-13,70,9.2,.4,P.carreau)
  const plat=(pts:[number,number][],z:number,c:string)=>m.poly(pts.map(([x,y])=>[x,y,z] as V),[c,c],[0,0,1])
  const rect=(x:number,y:number,w:number,k:number,z:number,c:string)=>plat([[x,y],[x+w,y],[x+w,y+k],[x,y+k]],z,c)
  for(let i=-24;i<24;i++)for(let j=0;j<6;j++)if(h()<.24)rect(i*1.2,1.2+j*.6,1.17,.57,-12.78,P.carreau2[0])
  rect(-35,4.9,70,.34,-12.77,P.frise[0]);rect(-35,5.34,70,.1,-12.77,P.rouge[0])
  for(let i=-6;i<7;i++){
    rect(i*4.4-1.55,5.9,3.1,2.9,-12.75,P.fer[1])
    for(let a=0;a<3;a++)for(let b=0;b<2;b++)rect(i*4.4-1.42+a*.97,6.03+b*1.36,.88,1.26,-12.72,P.verre)
    // la grue du quai passe derrière une baie
    if(i===2)plat([[i*4.4-.9,6.03],[i*4.4-.6,6.03],[i*4.4+1.2,8.5],[i*4.4+1,8.6]],-12.7,'#c9b06a')
  }
  // charpente : fermes en treillis, pannes, toit
  m.poly([[-35,11.5,-13],[35,11.5,-13],[35,13.5,4],[-35,13.5,4]],[P.toit[1],P.toit[1]],[0,-1,0])
  m.poly([[-35,8.2,-12.9],[35,8.2,-12.9],[35,11.6,-12.9],[-35,11.6,-12.9]],P.toit,[0,0,1])
  for(let i=-3;i<4;i++){
    const x=i*6.2
    m.boite(x,4.4,-11.2,.34,8.8,.34,P.fer);m.boite(x,.5,-11.2,.52,1,.52,P.frise)
  }
  for(const [y,z] of [[8.7,-11],[9.9,-11]])m.barre([-34,y,z],[34,y,z],.11,P.fer,6)
  for(let i=-22;i<22;i++)m.barre([i*1.55,i%2?9.9:8.7,-11],[(i+1)*1.55,i%2?8.7:9.9,-11],.06,P.fer,5)
  m.fin(root,'Halle')
  // --- gradins des acheteurs
  const g=new Decor(.05,'#d9e6dc')
  for(let j=0;j<4;j++){g.boite(-6.4,.32+j*.55,-7.2-j*1.05,8.6,.64+j*.02,1.05,j%2?P.bleu:P.frise,P.bois);g.boite(-6.4,.66+j*.55,-6.98-j*1.05,8.6,.07,.5,P.bois)}
  for(const x of [-10.75,-2.05]){g.barre([x,.2,-6.7],[x,1.2,-6.7],.045,P.fer,6);g.barre([x,1.2,-6.7],[x,3.3,-10.6],.045,P.fer,6);g.barre([x,2.3,-10.6],[x,3.3,-10.6],.045,P.fer,6)}
  // tribune du crieur et cadran
  g.boite(5.4,1.1,-9.6,3.4,2.2,1.8,P.bleu,P.bois);g.boite(5.4,2.25,-8.75,3.7,.16,.4,P.bois);g.boite(5.4,1.15,-8.68,2.9,1.3,.05,P.caisse)
  g.barre([5.4,2.2,-10.9],[5.4,5.2,-10.9],.12,P.fer,8)
  g.barre([5.4,5.6,-10.95],[5.4,5.6,-10.6],2.02,P.frise,40);g.fin(root,'Gradins')
  const d=new Decor(0),D:V=[5.4,5.6,-10.55],anneau=(r:number,z:number,c:string)=>d.poly(Array.from({length:44},(_,i)=>[D[0]+r*Math.cos(i/22*Math.PI),D[1]+r*Math.sin(i/22*Math.PI),D[2]+z] as V),[c,c],[0,0,1])
  anneau(2.02,0,P.frise[0]);anneau(1.8,.02,'#eef0e2')
  for(let i=0;i<40;i++){
    const a=i/20*Math.PI,l=i%5?.12:.27,w=i%5?.022:.045,c=Math.cos(a),s=Math.sin(a),r=1.7
    const col=i>5&&i<14?P.rouge[0]:'#3b5560'
    d.poly([[D[0]+c*r-s*w,D[1]+s*r+c*w,D[2]+.04],[D[0]+c*(r-l)-s*w,D[1]+s*(r-l)+c*w,D[2]+.04],[D[0]+c*(r-l)+s*w,D[1]+s*(r-l)-c*w,D[2]+.04],[D[0]+c*r+s*w,D[1]+s*r-c*w,D[2]+.04]],[col,col],[0,0,1])
  }
  d.fin(root,'Cadran')
  const ai=new Decor(0);ai.poly([[-.09,-.4,0],[.09,-.4,0],[.03,1.5,0],[-.03,1.5,0]],[P.rouge[0],P.rouge[0]],[0,0,1]);ai.poly(Array.from({length:16},(_,i)=>[.17*Math.cos(i/8*Math.PI),.17*Math.sin(i/8*Math.PI),.01] as V),['#3b5560','#3b5560'],[0,0,1])
  const aiguille=ai.fin(root,'Aiguille');aiguille.position.set(D[0],D[1],D[2]+.08)
  lettrage(root,'LOT 27','#85405a','Coque',(u,v)=>[4.2+u*2.4,.65+v*.95,-8.64],512,200)
  lettrage(root,'CRIÉE MUNICIPALE','#3e6d7d','Coque',(u,v)=>[-11+u*9.6,3.72+v*.95,-12.74],1024,110)
  lettrage(root,'SOL GLISSANT','#e9ebdf','Affiche',(u,v)=>[9.3+u*3.2,2.4+v*.6,-12.72],512,96)
  // --- sol lavé au jet
  const s=new Decor(0),zone=(pts:[number,number][],y:number,c:string)=>s.poly(pts.map(([x,z])=>[x,y,z] as V),[c,c],[0,1,0])
  zone([[-34,6],[34,6],[34,-13],[-34,-13]],-.004,P.sol)
  for(let i=-12;i<13;i++)for(let j=0;j<8;j++){if((i+j)%2===0)zone([[i*1.5,5.5-j*1.5],[i*1.5+1.5,5.5-j*1.5],[i*1.5+1.5,4-j*1.5],[i*1.5,4-j*1.5]],-.003,P.sol2)}
  zone([[-34,-2.9],[34,-2.9],[34,-3.2],[-34,-3.2]],-.002,P.rigole)
  for(let i=-40;i<40;i++)zone([[i*.8,-2.92],[i*.8+.14,-2.92],[i*.8+.14,-3.18],[i*.8,-3.18]],-.001,P.joint)
  // la baie vitrée se renverse dans l'eau du sol
  for(const [cx,cz,rx,rz,q] of [[-2.4,-1.6,1.7,.32,1.4],[3.1,1.8,1.9,.36,.3],[6.4,-1.8,1.1,.3,2.6],[-6.3,1.3,1.5,.34,4]]){
    const pts=Array.from({length:18},(_,i)=>{const a=i/9*Math.PI,r=1+.17*Math.sin(3*a+q)+.09*Math.sin(5*a+2*q);return [cx+rx*r*Math.cos(a),cz+rz*r*Math.sin(a)] as [number,number]})
    zone(pts,.0005,P.eau);for(const k of [-.42,0,.42])zone([[cx+rx*(k-.14),cz-rz*.5],[cx+rx*(k+.14),cz-rz*.5],[cx+rx*(k+.1),cz+rz*.5],[cx+rx*(k-.18),cz+rz*.5]],.001,P.verre)
  }
  s.fin(root,'Sol')
  // --- caisses, poissons, balance
  const a=new Decor(0)
  const poisson=(x:number,y:number,z:number,l:number,r:number,e:Encre2)=>{
    const c=Math.cos(r),n=Math.sin(r)
    a.boule(x,y,z,l*.5*Math.abs(c)+.05,.06,l*.5*Math.abs(n)+.07,e,9)
    a.poly([[x-c*l*.42,y+.01,z-n*l*.42],[x-c*l*.7-n*.1,y+.05,z-n*l*.7+c*.1],[x-c*l*.7+n*.1,y+.05,z-n*l*.7-c*.1]],e,[0,1,0])
    a.boule(x+c*l*.36,y+.045,z+n*l*.36,.022,.022,.022,E.encre,6)
  }
  const caisse=(x:number,y:number,z:number,plein:boolean,e=P.caisse)=>{
    a.boite(x,y+.03,z,1.05,.06,.66,e)
    a.boite(x,y+.17,z+.31,1.05,.3,.05,e);a.boite(x,y+.17,z-.31,1.05,.3,.05,e);a.boite(x-.5,y+.17,z,.05,.3,.6,e);a.boite(x+.5,y+.17,z,.05,.3,.6,e)
    a.boite(x,y+.2,z,.98,.08,.58,P.glace)
    if(plein)for(let i=0;i<4;i++)poisson(x-.34+i*.22,y+.29,z+(h()-.5)*.12,.46,1.2+h()*.5,[P.argent,P.rose,P.argent,P.bleu][(i+Math.floor(h()*3))%4])
  }
  caisse(-5.6,0,-2.1,false);caisse(-5.6,.33,-2.1,true);caisse(-6.8,0,-2.2,false,P.bleu);caisse(-6.8,.33,-2.2,false);caisse(-6.75,.66,-2.2,true)
  caisse(5.7,0,-2.2,true);caisse(7,0,-2.3,false);caisse(7,.33,-2.3,false,P.bleu);caisse(7.05,.66,-2.3,true);caisse(8.3,0,-2.2,true)
  for(let i=0;i<7;i++){caisse(-.6+i*1.18,0,-5.4,true);if(i%2)caisse(-.6+i*1.18,.33,-5.45,true,P.bleu)}
  // balance suspendue
  a.barre([-8.9,0,-2.7],[-8.9,2.6,-2.7],.06,P.fer,7);a.barre([-8.9,2.55,-2.7],[-8,2.55,-2.7],.05,P.fer,6);a.barre([-8.1,2.55,-2.7],[-8.1,2.2,-2.7],.02,E.encre,4)
  a.barre([-8.1,1.95,-2.78],[-8.1,1.95,-2.6],.27,P.rouge,20);a.poly(Array.from({length:20},(_,i)=>[-8.1+.22*Math.cos(i/10*Math.PI),1.95+.22*Math.sin(i/10*Math.PI),-2.59] as V),P.caisse,[0,0,1])
  for(const dx of [-.3,.3])a.barre([-8.1,1.7,-2.7],[-8.1+dx,1.15,-2.7],.014,E.encre,4);a.tour(-8.1,1.05,-2.7,[[0,0,P.argent],[.28,.02,P.argent],[.38,.12,P.argent]],16)
  ombrePortee(a.fin(root,'Caisses'))
  // --- suspensions : elles se balancent quand un coup porte
  const lampes=[-7.4,-2.4,2.6,7.8].map((x,i)=>{
    const l=new Decor(0);l.barre([0,0,0],[0,-3.4,0],.025,E.encre,4);l.tour(0,-4,0,[[.62,0,P.frise],[.3,.42,P.frise],[.1,.6,P.frise],[0,.62,P.frise]],20);l.tour(0,-4.02,0,[[0,-.1,P.lampe],[.2,-.08,P.lampe],[.3,.02,P.lampe]],14)
    const o=l.fin(root,'Suspension');o.position.set(x,9.6,-6.2);return {o,x,i}
  })
  const gens=public_(root,motion,.1,'#d9e6dc'),{ouvrier}=gens
  const H=[E.bleu,P.caisse,E.jaune,P.rouge,E.vert],C=[E.encre,P.caisse,E.carene,E.jaune]
  for(let i=0;i<10;i++){const j=i%4;ouvrier(-10+((i*3.1)%7.4),.66+j*.55,-7.1-j*1.05,H[i%5],E.encre,C[(i*3)%4],(i*2)%3,i*1.3)}
  ouvrier(5.4,2.2,-9.7,P.rouge,E.encre,P.caisse,2,.7);ouvrier(8.7,0,-3.6,P.caisse,P.caisse,E.bleu,1,2.2);ouvrier(9.5,0,-3.9,E.vert,E.encre,E.encre,0,4)
  updates.push(lumiere(P.ombre,.64),gens.bouger,t=>{
    aiguille.rotation.z=-(t*.35)-motion.wash*1.4
    for(const {o,x,i} of lampes)o.rotation.z=.03*Math.sin(t*1.1+i)+motion.at(x,-3)*.24*Math.sin(t*6+i)
  })
}
