// La scène de jeu où l'on juge le personnage : une rue commerçante à l'heure bleue,
// juste après la pluie. Décor peint par code (aucune image), en plans séparés pour la
// profondeur, volontairement plus doux et moins contrasté que les combattantes.
// Piloté par scene.mjs. Cadres : match, heros, portrait.
import * as T from 'three'
import {Perso,lumieres,reglages,type Palette} from './rendu'
import palette from './palette.json'

/** Les encres du double : cheveux platine, blouson carmin, pantalon ardoise. */
export const DOUBLE:Palette={...palette as Palette}
const change=(n:string,jour:string,ombre:string,reflet?:string,trait?:string)=>{const a=DOUBLE[n];if(a)DOUBLE[n]={...a,jour,ombre,creux:undefined,reflet:reflet??a.reflet,trait:trait??a.trait}}
change('peau','#f0b48e','#b9695f','#ffe2c4');change('cheveux','#e9dcc6','#a5858f','#ffffff','#2a1720');change('cheveux_accent','#ff6f8e','#a8325f','#ffd0d8','#2a0c18')
change('veste','#c5304a','#7a1838','#ff8f8a','#240812');change('veste_bord','#3a3f52','#1c1d30');change('doublure','#f2c14e','#a8692c','#fff0b0');change('haut','#e6dfd6','#998aa0','#ffffff')
change('pantalon','#3d5568','#22304a','#8fb0c8');change('pantalon_accent','#f2c14e','#a8692c');change('chaussure','#454a60','#24243a','#a0aacc');change('chaussure_accent','#c5304a','#7a1838');change('bande','#e6dfd6','#998aa0')

// ── Peinture ────────────────────────────────────────────────
type G=CanvasRenderingContext2D
let graine=1;const al=()=>{graine=(graine*1664525+1013904223)>>>0;return graine/4294967296},entre=(a:number,b:number)=>a+(b-a)*al()
const teinte=(h:string,l=0,s=0,t=0)=>{const c=new T.Color(h).offsetHSL(t,s,l);return '#'+c.getHexString()}
/** Une toile en mètres, y vers le haut, x centré. flou en pixels de toile. */
function toile(l:number,h:number,ppm:number,flou:number,peindre:(g:G)=>void){
  const mk=()=>{const c=document.createElement('canvas');c.width=Math.round(l*ppm);c.height=Math.round(h*ppm);return c},a=mk(),g=a.getContext('2d')!
  g.setTransform(ppm,0,0,-ppm,l/2*ppm,h*ppm);g.lineCap=g.lineJoin='round';peindre(g)
  const b=mk(),k=b.getContext('2d')!;k.filter=`blur(${flou}px)`;k.drawImage(a,0,0);return b
}
function forme(g:G,p:number[][]){g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()}
/** Un aplat travaillé au pinceau : variations de valeur, haut éclairé, bas éteint. */
function pan(g:G,p:number[][],c:string,o:{n?:number,v?:number,a?:number,haut?:number,bas?:number}={}){
  const X=p.map(q=>q[0]),Y=p.map(q=>q[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),w=x1-x0,h=y1-y0
  g.save();forme(g,p);const d=g.createLinearGradient(0,y1,0,y0);d.addColorStop(0,teinte(c,o.haut??.03));d.addColorStop(1,teinte(c,-(o.bas??.04)));g.fillStyle=d;g.fill();g.clip()
  const n=o.n??Math.round(8+w*h*14),v=o.v??.035,s=Math.min(.5,Math.max(.05,Math.min(w,h)*.35))
  for(let i=0;i<n;i++){const x=entre(x0,x1),y=entre(y0,y1),r=(o.a??.0)+entre(-.25,.25),l=s*entre(.5,1.8),t=s*entre(.1,.45);g.save();g.translate(x,y);g.rotate(r);g.globalAlpha=entre(.15,.5);g.fillStyle=teinte(c,entre(-v,v),entre(-.04,.04),entre(-.012,.012));g.beginPath();g.ellipse(0,0,l,t,0,0,7);g.fill();g.restore()}
  g.restore()
}
const rect=(x:number,y:number,w:number,h:number)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
function ligne(g:G,p:number[][],c:string,w:number,a=1){g.save();g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=w;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();g.restore()}
function lueur(g:G,x:number,y:number,r:number,c:string,a:number,ry=r){g.save();g.globalCompositeOperation='screen';g.translate(x,y);g.scale(1,ry/r);const d=g.createRadialGradient(0,0,0,0,0,r),k=new T.Color(c),q=(o:number)=>`rgba(${k.toArray().map(v=>Math.round(Math.pow(v,1/2.2)*255)).join()},${o})`;d.addColorStop(0,q(a));d.addColorStop(.35,q(a*.42));d.addColorStop(1,q(0));g.fillStyle=d;g.beginPath();g.arc(0,0,r,0,7);g.fill();g.restore()}
/** Un câble qui pend, avec des lampions si on veut. */
function cable(g:G,a:number[],b:number[],creux:number,c:string,w:number,lampes=0,teintes:string[]=[]){
  const P=Array.from({length:25},(_,i)=>{const t=i/24;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-creux*4*t*(1-t)]});ligne(g,P,c,w)
  for(let i=1;i<=lampes;i++){const [x,y]=P[Math.round(i/(lampes+1)*24)],k=teintes[i%teintes.length],r=w*5.5;lueur(g,x,y-r*1.5,r*6,k,.35);g.fillStyle=teinte(k,-.05);g.beginPath();g.ellipse(x,y-r*1.5,r,r*1.25,0,0,7);g.fill();g.fillStyle=teinte(k,.14);g.beginPath();g.ellipse(x-r*.15,y-r*1.7,r*.55,r*.8,0,0,7);g.fill();ligne(g,[[x-r*.4,y-r*.35],[x+r*.4,y-r*.35]],'#3a2a3c',w*1.4)}
}
function fenetre(g:G,x:number,y:number,w:number,h:number,on:number,cadre:string,cx=2,cy=2){
  pan(g,rect(x-.05,y-.05,w+.1,h+.1),teinte(cadre,-.05));const c=on?teinte('#e8b27c',(on-1)*.18):'#3f5470';pan(g,rect(x,y,w,h),c,{haut:on?.06:.05,bas:.06,v:.05})
  if(on){g.save();forme(g,rect(x,y,w,h));g.clip();pan(g,rect(x,y+h*.7,w*.35,h*.3),teinte(c,-.1,-.1));if(al()>.4)pan(g,[[x+w*.6,y],[x+w*.62,y+h*.4],[x+w*.7,y+h*.55],[x+w*.8,y+h*.4],[x+w*.84,y]],teinte(c,-.18,-.15));g.restore();lueur(g,x+w/2,y+h/2,Math.max(w,h)*1.3,'#ff9d5c',.16*on)}
  else ligne(g,[[x+w*.15,y+h*.15],[x+w*.6,y+h*.9]],'#8fb0cc',w*.09,.25)
  for(let i=1;i<cx;i++)ligne(g,[[x+w*i/cx,y],[x+w*i/cx,y+h]],cadre,.035);for(let i=1;i<cy;i++)ligne(g,[[x,y+h*i/cy],[x+w,y+h*i/cy]],cadre,.035)
  pan(g,rect(x-.1,y-.13,w+.2,.09),teinte(cadre,.09),{n:6})
}
function auvent(g:G,x:number,y:number,w:number,h:number,a:string,b:string,n:number){
  for(let i=0;i<n;i++){const u=x+w*i/n,v=w/n,e=.12;pan(g,[[u,y+h],[u+v,y+h],[u+v+(i+1-n/2)*e/n,y],[u+(i-n/2)*e/n,y]],i%2?a:b,{haut:.07,bas:.05,n:10})
    g.fillStyle=teinte(i%2?a:b,-.08);g.beginPath();g.ellipse(u+v/2,y,v/2,.09,0,0,7);g.fill()}
  const d=g.createLinearGradient(0,y-.05,0,y-.7);d.addColorStop(0,'rgba(24,22,52,.55)');d.addColorStop(1,'rgba(24,22,52,0)');g.fillStyle=d;g.fillRect(x-.05,y-.7,w+.1,.65)
}
function plante(g:G,x:number,y:number,t:number,c:string,pot?:string){
  if(pot)pan(g,[[x-t*.28,y],[x+t*.28,y],[x+t*.36,y+t*.5],[x-t*.36,y+t*.5]],pot,{n:12});const y0=y+(pot?t*.5:0)
  for(let i=0;i<46;i++){const a=entre(.15,2.99),r=t*entre(.3,.95),px=x+Math.cos(a)*r*.8,py=y0+Math.sin(a)*r;g.save();g.translate(px,py);g.rotate(a+entre(-.6,.6));g.fillStyle=teinte(c,entre(-.07,.03)+(py-y0)/t*.09,0,entre(-.03,.02));g.globalAlpha=.92;g.beginPath();g.ellipse(0,0,t*.17,t*.062,0,0,7);g.fill();g.restore()}
}
function caisse(g:G,x:number,y:number,w:number,h:number,c:string,dessus=.09){
  pan(g,[[x+.03,y+h],[x+w-.03,y+h],[x+w-.1,y+h+dessus],[x+.1,y+h+dessus]],teinte(c,.13),{n:8});pan(g,rect(x,y,w,h),c)
  for(let i=1;i<3;i++)ligne(g,[[x,y+h*i/3],[x+w,y+h*i/3]],teinte(c,-.13),.018,.8);ligne(g,[[x,y+h],[x+w,y+h]],teinte(c,.2),.02,.8);pan(g,rect(x,y,.07,h),teinte(c,.04),{n:5});pan(g,rect(x+w-.07,y,.07,h),teinte(c,-.05),{n:5})
}

const BRUME='#6d86a8'
/** Le ciel et les toits lointains, au fond de la ruelle. */
const fond=()=>toile(30,15,64,3,g=>{graine=7
  const d=g.createLinearGradient(0,15,0,0);d.addColorStop(0,'#33507f');d.addColorStop(.45,'#5b7ba6');d.addColorStop(.7,'#a99ab4');d.addColorStop(.85,'#d9a99c');d.addColorStop(1,'#c99a98');g.fillStyle=d;g.fillRect(-15,0,30,15)
  for(let i=0;i<16;i++){const x=entre(-14,14),y=entre(5.5,13),l=entre(1.5,4.5);g.save();g.globalAlpha=entre(.15,.4);g.fillStyle=y<8.5?'#e3b8a8':'#7f97bd';for(let j=0;j<7;j++){g.beginPath();g.ellipse(x+entre(-l,l)*.6,y+entre(-.18,.18),l*entre(.3,.6),entre(.08,.26),0,0,7);g.fill()}g.restore()}
  for(let k=0;k<2;k++)for(let x=-15;x<15;){const w=entre(.9,2.3),h=entre(3.6,6.6)-k*1.2,c=k?'#64779c':'#8693b3';pan(g,rect(x,0,w,h),c,{bas:-.06,haut:0});if(al()>.4)pan(g,[[x-.1,h],[x+w+.1,h],[x+w*.75,h+.5],[x+w*.25,h+.5]],teinte(c,-.05));else pan(g,rect(x+w*.3,h,w*.22,.5),teinte(c,-.04))
    for(let i=0;i<w*4;i++)if(al()>.45){g.fillStyle=al()>.3?'#f3c79a':'#a7b8d0';g.globalAlpha=.8;g.fillRect(x+entre(.1,w-.3),entre(1.6,h-.4),.13,.2);g.globalAlpha=1}x+=w*entre(.85,1.1)}
  lueur(g,0,3,8,'#ffb48a',.35,4)})
/** Le fond de la ruelle : façades en fuite, escalier, lampions. */
const ruelle=()=>toile(12,9.8,96,1.7,g=>{graine=21
  g.translate(0,.8);pan(g,rect(-6,-.8,12,.85),'#77708f',{n:160,haut:.05});for(let i=0;i<7;i++)ligne(g,[[-2+i*.66,0],[-3.4+i*1.1,-.8]],'#5c5878',.02,.6);lueur(g,0,-.2,2.2,'#ffb98c',.4,.6)
  for(const s of [-1,1]){const X=(x:number)=>s*x
    pan(g,[[X(1.15),0],[X(6),0],[X(6),8.6],[X(1.5),6.6],[X(1.15),6.3]],s<0?'#54678c':'#5d6b90')
    for(let i=0;i<3;i++)for(let j=0;j<2;j++)fenetre(g,s<0?X(1.55+j*.95)-.55:X(1.55+j*.95),1.9+i*1.45,.5,.8,(i+j+(s>0?1:0))%3?(.55+.35*al()):0,'#3f4c70')
    pan(g,[[X(1.0),1.55],[X(2.9),1.75],[X(2.9),1.45],[X(.85),1.2]],s<0?'#8e5f76':'#4f8a90')}
  // L'escalier monte vers la lumière.
  for(let i=0;i<9;i++){const w=1.5-i*.05,y=i*.13;pan(g,rect(-w,y,w*2,.13),teinte('#6f7898',i*.012),{n:14});ligne(g,[[-w,y+.13],[w,y+.13]],'#e0b9a4',.025,.55)}
  for(const s of [-1,1])ligne(g,[[s*1.42,.75],[s*1.05,1.95]],'#3f4768',.05)
  cable(g,[-1.6,4.6],[1.7,4.3],.35,'#3b4364',.022,5,['#f0a878','#e88f7c']);cable(g,[-1.4,3.5],[1.5,3.7],.3,'#3b4364',.02,4,['#f0b888','#e8a07c'])
  lueur(g,0,1.8,2.6,'#ffb98c',.4)
  g.globalCompositeOperation='source-atop';g.globalAlpha=.3;g.fillStyle=BRUME;g.fillRect(-6,-.8,12,9.8)})
/** La rangée de boutiques, juste derrière les combattantes. */
const rue=()=>toile(18,8,128,1.1,g=>{graine=5
  const m1='#4b6184',m2='#516a86',bois='#6b5668',ombre='#39456a'
  // Bâtiment de gauche
  pan(g,rect(-9,0,7.62,8),m1,{haut:-.05,bas:.0,v:.03});pan(g,rect(-1.56,0,.2,8),teinte(m1,.09),{n:26})
  for(let i=0;i<60;i++){const x=entre(-8.9,-1.8),y=entre(3.4,7.8);pan(g,rect(x,y,entre(.18,.36),.1),teinte(m1,entre(-.03,.05)),{n:2})}
  pan(g,rect(-9,3.08,7.6,.2),teinte(m1,.08),{n:30});pan(g,rect(-9,0,7.6,.5),ombre,{n:40})
  fenetre(g,-7.9,3.9,1.1,1.5,.75,ombre);fenetre(g,-5.9,3.9,1.1,1.5,0,ombre);fenetre(g,-3.5,3.95,1.0,1.4,.6,ombre)
  // Bar à nouilles : vitrine chaude, comptoir, rideaux courts, bols
  pan(g,rect(-7.6,.5,4.3,2.25),bois);pan(g,rect(-7.4,1.0,3.9,1.6),'#c98e68',{haut:.1,bas:.08,v:.05})
  for(let j=0;j<2;j++){ligne(g,[[-7.3,1.75+j*.42],[-3.7,1.75+j*.42]],'#7a4d4e',.04);for(let i=0;i<19;i++){const x=-7.2+i*.18+entre(-.03,.03),h=entre(.13,.3);pan(g,rect(x,1.77+j*.42,.09,h),['#8a5a52','#b8785a','#5f7f84','#d9b088'][Math.floor(al()*4)],{n:3})}}
  pan(g,[[-6.3,1],[-6.2,1.45],[-6.05,1.62],[-6.05,1.85],[-5.85,1.85],[-5.82,1.62],[-5.65,1.45],[-5.6,1]],'#6a4350');pan(g,rect(-7.7,.86,4.5,.16),'#8f6a62',{n:22});for(let i=0;i<6;i++)ligne(g,[[-7.3+i*.75,.55],[-7.3+i*.75,.82]],'#4c3c52',.05,.7)
  for(let i=0;i<6;i++){pan(g,[[-7.35+i*.64,2.62],[-6.78+i*.64,2.62],[-6.8+i*.64,2.02+.05*(i%2)],[-7.33+i*.64,2.0]],i%2?'#8c4a5c':'#7d4356',{n:8});g.fillStyle='#d8b79c';g.globalAlpha=.7;g.beginPath();g.arc(-7.07+i*.64,2.32,.11,0,7);g.fill();g.globalAlpha=1}
  auvent(g,-7.85,2.62,4.8,.52,'#7a5570','#c3a99c',12);lueur(g,-5.4,1.5,3.0,'#ff9f5e',.32,1.7)
  // Enseigne au bol
  pan(g,rect(-3.02,3.05,.95,.95),'#8a4a55');pan(g,rect(-2.94,3.13,.79,.79),'#d79a74',{haut:.06});g.fillStyle='#6b3a4c';g.beginPath();g.arc(-2.545,3.55,.27,Math.PI,0);g.fill();ligne(g,[[-2.75,3.62],[-2.4,3.82]],'#6b3a4c',.04);ligne(g,[[-2.85,3.55],[-2.24,3.55]],'#6b3a4c',.05);lueur(g,-2.55,3.5,1.1,'#ffb070',.3)
  // Mur calme derrière la combattante : porte, gaine, affiches
  pan(g,rect(-2.85,.5,.95,1.95),'#466a78',{haut:.05});pan(g,rect(-2.72,1.45,.69,.8),'#3a5668');ligne(g,[[-2.05,1.25],[-2.05,1.45]],'#c9b08c',.04);pan(g,rect(-2.95,2.45,1.15,.12),teinte(m1,.1),{n:9});ligne(g,[[-1.72,.4],[-1.72,7.8]],'#3d4d70',.09);ligne(g,[[-1.745,.4],[-1.745,7.8]],'#8098b8',.02,.6)
  // Bâtiment de droite
  pan(g,rect(1.42,0,7.6,8),m2,{haut:-.06,bas:.0,v:.03});pan(g,rect(1.36,0,.2,8),teinte(m2,-.07),{n:26});for(let y=3.5;y<8;y+=.24)ligne(g,[[1.5,y],[9,y+entre(-.01,.01)]],teinte(m2,-.05),.018,.6)
  pan(g,rect(1.4,3.14,7.6,.22),teinte(m2,.09),{n:30});pan(g,rect(1.4,0,7.6,.45),teinte(ombre,-.02),{n:40})
  fenetre(g,2.1,4.0,1.0,1.3,0,ombre);fenetre(g,4.1,4.0,1.25,1.4,.7,ombre,3);fenetre(g,6.6,4.0,1.25,1.4,.5,ombre,3)
  pan(g,rect(3.9,3.72,1.7,.1),'#3c4a6c',{n:8});for(let i=0;i<9;i++)ligne(g,[[3.95+i*.2,3.8],[3.95+i*.2,4.2]],'#3c4a6c',.03);ligne(g,[[3.9,4.2],[5.6,4.2]],'#6f87a6',.04);plante(g,4.3,3.82,.34,'#4f7f76','#7a5a62');plante(g,5.2,3.82,.3,'#5a8a78','#7a5a62')
  // Rideau de fer calme derrière l'adversaire
  pan(g,rect(1.75,.45,1.65,2.1),'#5c7894',{haut:.05});for(let y=.5;y<2.5;y+=.11){ligne(g,[[1.78,y],[3.37,y]],'#48627e',.028,.9);ligne(g,[[1.78,y+.035],[3.37,y+.035]],'#84a0b8',.014,.55)}pan(g,rect(1.68,2.5,1.8,.2),'#4a5f7c',{n:12})
  // Deux affiches défraîchies, une gaine et un climatiseur
  g.save();g.globalAlpha=.75;pan(g,rect(2.15,1.25,.42,.6),'#8f8fa4',{n:9});pan(g,rect(2.62,1.18,.42,.6),'#7f7f9c',{n:9});g.globalAlpha=.6;g.fillStyle='#b98a88';g.beginPath();g.arc(2.36,1.6,.13,0,7);g.fill();g.fillStyle='#6fa09f';forme(g,[[2.68,1.3],[2.83,1.65],[2.98,1.3]]);g.fill();g.restore()
  for(const [x,y] of [[2.55,3.45],[-1.62+-.95,2.72],[7.6,3.45]]){pan(g,rect(x,y,.78,.5),'#6f86a0',{haut:.07,bas:.07,n:14});g.fillStyle='#48607e';g.beginPath();g.arc(x+.29,y+.25,.19,0,7);g.fill();for(let i=0;i<3;i++)ligne(g,[[x+.12,y+.17+i*.08],[x+.46,y+.17+i*.08]],'#8aa2b8',.014,.6);ligne(g,[[x+.55,y+.12],[x+.7,y+.12]],'#a9bccb',.025);ligne(g,[[x,y+.5],[x+.78,y+.5]],'#a4bacb',.03,.7);ligne(g,[[x+.2,y],[x+.18,y-.3]],teinte(m1,-.08),.09,.35)}
  // Applique au-dessus de la porte et de l'enseigne : deux flaques de lumière calmes sur les murs
  for(const [x,y,k] of [[-1.98,2.98,1],[3.55,3.0,.8]]){ligne(g,[[x,y+.12],[x,y+.32],[x-.12,y+.36]],'#34405f',.035);pan(g,[[x-.17,y],[x+.17,y],[x+.08,y+.14],[x-.08,y+.14]],'#3d4a68',{n:4});g.fillStyle='#ffe0ae';g.beginPath();g.ellipse(x,y,.12,.05,0,0,7);g.fill();lueur(g,x,y-.5,1.5,'#ffb676',.26*k,1.25);g.save();g.globalCompositeOperation='screen';const d=g.createLinearGradient(0,y,0,y-2.6);d.addColorStop(0,'rgba(255,190,130,.34)');d.addColorStop(1,'rgba(255,170,120,0)');g.fillStyle=d;g.filter='blur(14px)';forme(g,[[x-.12,y],[x+.12,y],[x+.95,y-2.6],[x-.95,y-2.6]]);g.fill();g.restore()}
  // Coulures de pluie et briques mises à nu
  for(let i=0;i<22;i++){const x=al()>.5?entre(-2.9,-1.7):entre(1.6,3.5),y=entre(2.7,3.1);ligne(g,[[x,y],[x+entre(-.02,.02),y-entre(.2,.9)]],al()>.5?'#38507a':'#7d98b8',entre(.012,.03),.22)}
  for(let i=0;i<34;i++){const a=i<17?[-1.52,-2.0]:[3.45,3.72],x=entre(a[1],a[0]),y=Math.round(entre(5,24))*.115;g.save();g.globalAlpha=.55;pan(g,rect(x+(Math.round(y/.115)&1)*.09,y,.17,.08),i%3?'#5f6a8c':'#6d6c8e',{n:2});g.restore()}
  // Fleuriste et vitrine ronde
  pan(g,rect(3.75,.45,4.6,2.35),'#4e5870');pan(g,rect(3.95,.95,2.5,1.65),'#cf9a78',{haut:.09,bas:.1,v:.05});for(let i=0;i<4;i++)ligne(g,[[3.95+i*.833,.95],[3.95+i*.833,2.6]],'#4a4660',.05)
  for(let i=0;i<9;i++)plante(g,4.1+i*.27,1.0+entre(0,.05),entre(.3,.5),['#5b8478','#8a6a7a','#6a8a70'][i%3]);for(let i=0;i<34;i++){g.fillStyle=['#e0a0a0','#e8c4a0','#c98aa8','#d8d0c8'][i%4];g.globalAlpha=.85;g.beginPath();g.arc(entre(4.0,6.4),entre(1.15,1.6),entre(.025,.055),0,7);g.fill();g.globalAlpha=1}
  g.save();g.beginPath();g.arc(7.4,1.75,.62,0,7);g.fillStyle='#3e4666';g.fill();g.beginPath();g.arc(7.4,1.75,.54,0,7);g.clip();pan(g,rect(6.8,1.1,1.2,1.3),'#d8a27c',{haut:.08});ligne(g,[[7.4,1],[7.4,2.5]],'#4a4660',.05);ligne(g,[[6.8,1.75],[8,1.75]],'#4a4660',.05);g.restore()
  auvent(g,3.65,2.62,4.9,.5,'#4f8a8c','#b9b7b4',13);lueur(g,5.3,1.6,2.8,'#ffa668',.3,1.6)
  // Enseigne verticale turquoise
  pan(g,rect(1.62,3.5,.42,1.9),'#35456a');for(let i=0;i<4;i++){g.strokeStyle='#8fe0d6';g.lineWidth=.045;g.beginPath();if(i%2)g.arc(1.83,3.78+i*.44,.11,.4,5.4);else{g.moveTo(1.72,3.68+i*.44);g.lineTo(1.94,3.88+i*.44);g.moveTo(1.94,3.68+i*.44);g.lineTo(1.72,3.88+i*.44)}g.stroke()}lueur(g,1.83,4.45,1.5,'#5fd8d0',.34)
  // Au pied des murs
  caisse(g,3.72,.08,.62,.42,'#7d6468');caisse(g,3.85,.58,.5,.36,'#87706c');plante(g,6.7,.08,.62,'#507a74','#6d5666');plante(g,8.2,.08,.7,'#587f74','#6d5666');plante(g,-3.05,.06,.55,'#527c78','#6b5868');caisse(g,-8.5,.08,.7,.5,'#75606c')
  g.clearRect(-1.36,-.1,2.72,8.2) // les halos ne débordent pas dans la ruelle
  // La nuit gagne les étages, l'air humide voile le tout.
  g.globalCompositeOperation='source-atop';const n=g.createLinearGradient(0,8,0,2.4);n.addColorStop(0,'rgba(30,42,86,.75)');n.addColorStop(1,'rgba(40,54,96,0)');g.fillStyle=n;g.fillRect(-9,0,18,8)
  g.globalAlpha=.2;g.fillStyle=BRUME;g.fillRect(-9,0,18,8)})
/** Pavés mouillés : couleur, et eau dans l'alpha. */
const pave=()=>{const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d')!;graine=11;g.setTransform(2048/18,0,0,1024/9,0,0)
  g.fillStyle='#5d5876';g.fillRect(0,0,18,9);
  // Grandes dalles taillées à la main : largeurs et profondeurs inégales, joints à peine marqués.
  for(let y=-.2,p=.6;y<9;y+=p,p=entre(.5,.95))for(let x=-entre(0,1);x<18;){const w=entre(.7,1.7),k=['#8d8088','#96888c','#857c8a','#9e8d8c','#80798c'][Math.floor(al()*5)],j=()=>entre(-.035,.035),b=.05;
    pan(g,[[x+b+j(),y+.02],[x+w-b+j(),y+.015],[x+w-.012,y+b+j()],[x+w-.015,y+p-b+j()],[x+w-b+j(),y+p-.02],[x+b+j(),y+p-.015],[x+.015,y+p-b+j()],[x+.012,y+b+j()]],k,{n:16,v:.035,haut:.0,bas:.0});ligne(g,[[x+.07,y+.05],[x+w-.08,y+.045]],'#c4b4bc',.02,.45);if(al()>.8)ligne(g,[[x+w*.3,y+.05],[x+w*.45,y+.2],[x+w*.4,y+.42]],'#57536f',.014,.7);x+=w}
  return c}
const flaques=()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d')!;graine=19;g.fillStyle='#000';g.fillRect(0,0,1024,512);g.filter='blur(3px)';g.fillStyle='#fff'
  for(let i=0;i<22;i++){const x=i<4?[512,330,700,560][i]:entre(40,980),y=i<4?[330,390,372,270][i]:entre(20,470),l=entre(24,80);for(let j=0;j<7;j++){g.beginPath();g.ellipse(x+entre(-l,l)*.9,y+entre(-13,13),l*entre(.3,.75),entre(7,20),0,0,7);g.fill()}}return c}
/** Le fond du portrait : rayons cassés, demi-teinte, éclats d'encre. Unités : moitié de hauteur = 1. */
const rayons=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d')!;graine=31;g.setTransform(h/2,0,0,-h/2,w/2,h/2);const a=w/h,ox=-.12,oy=-.18
  const d=g.createLinearGradient(-a,1,a,-1);d.addColorStop(0,'#3b2150');d.addColorStop(.55,'#6d2f5e');d.addColorStop(1,'#a8433f');g.fillStyle=d;g.fillRect(-a,-1,2*a,2)
  // Rayons à deux pentes : chaque lame se brise à mi-course, comme du papier découpé.
  let t=.12;for(let i=0;t<6.4;i++){const l=entre(.10,.24),v=entre(.12,.26),r1=entre(.75,1.25),k=entre(.03,.09)*(i%2?1:-1),P=(q:number,r:number)=>[ox+Math.cos(q)*r,oy+Math.sin(q)*r],m=['#c8483c','#e07a2c','#8a3560','#efa63a'][i%4]
    g.fillStyle=m;forme(g,[P(t,.12),P(t+l*.55,r1),P(t+l*.55+k,3),P(t+l+k,3),P(t+l,r1),P(t+l*.4,.12)]);g.fill();g.fillStyle=teinte(m,-.09);forme(g,[P(t+l*.8,r1*.98),P(t+l*.8+k,3),P(t+l+k,3),P(t+l,r1)]);g.fill();t+=l+v}
  // Disque clair derrière la tête, bord déchiré.
  g.fillStyle='#ffd27a';g.beginPath();for(let i=0;i<=72;i++){const q=i/72*Math.PI*2,r=.74+(i%2?.035:-.02)+(i%9===0?.10:0);g.lineTo(ox+.1+Math.cos(q)*r,oy+.3+Math.sin(q)*r)}g.fill();g.fillStyle='#ffe9b8';g.beginPath();g.arc(ox+.04,oy+.36,.58,0,7);g.fill()
  g.fillStyle='#4a2350';for(let y=-1;y<1;y+=.045)for(let x=-a;x<a;x+=.045){const r=.022*Math.min(1,Math.max(0,(-y-.1)*1.05+Math.abs(x)*.12));if(r>.003){g.beginPath();g.arc(x+((Math.round(y/.045)&1)?.0225:0),y,r,0,7);g.fill()}}
  g.fillStyle='#1fa79c';forme(g,[[-a,-.62],[-a*.1,-.86],[a*.3,-.8],[a,-.98],[a,-1.1],[-a,-1.1]]);g.fill();g.fillStyle='#1b1230';forme(g,[[-a,-.74],[-a*.2,-.93],[a*.35,-.87],[a,-1.02],[a,-1.2],[-a,-1.2]]);g.fill()
  for(let i=0;i<26;i++){const q=entre(0,6.28),r=entre(.95,1.75),s=entre(.008,.035);g.save();g.translate(ox+Math.cos(q)*r,oy+.2+Math.sin(q)*r);g.rotate(q);g.fillStyle=i%3?'#ffe2a0':'#2ec4b6';forme(g,[[-s,0],[0,s*.35],[s*2.4,0],[0,-s*.35]]);g.fill();g.restore()}
  return c}

// ── Montage de la scène ─────────────────────────────────────
const tex=(c:HTMLCanvasElement,srgb=true)=>{const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const Z=-4.2
export type Cadre='match'|'heros'|'portrait'
export class Scene {
  scene=new T.Scene();camera=new T.PerspectiveCamera(24,16/9,.1,60);lumiere:T.DirectionalLight;private flou={value:0}
  /** Points d'appui (x, hauteur, z) : l'ombre de contact sous chaque pied. */ pieds={value:Array.from({length:8},()=>new T.Vector3(0,9,0))}
  constructor(public cadre:Cadre){
    this.lumiere=lumieres(this.scene);const l=this.lumiere,m=cadre==='match'
    // La lumière vient des enseignes, en haut à gauche ; le turquoise d'en face prend le bord droit.
    l.position.set(-2.2,4.2,5);if(m){Object.assign(l.shadow.camera,{left:-2.9,right:2.9,top:1.6,bottom:-1.6});l.shadow.camera.updateProjectionMatrix()}
    if(cadre==='portrait'){l.target.position.y=1.35;l.position.set(-1.5,4.2,5.2);Object.assign(l.shadow.camera,{left:-.8,right:.8,top:.8,bottom:-.8});l.shadow.camera.updateProjectionMatrix();reglages.ambiance.value.set('#f0c8e0');reglages.sol.value.set('#f08a5a');reglages.bord.value.set('#7df0e0');return}
    reglages.ambiance.value.set('#dcdcff');reglages.sol.value.set('#d89a86');reglages.bord.value.set('#9fe9f2')
    this.flou.value=m?0:.8;this.decor()
  }
  private plan(c:HTMLCanvasElement,l:number,h:number,z:number,y=0,x=0,assombrir=1){
    const t=tex(c),k=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:t},flou:this.flou,k:{value:assombrir}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform sampler2D t;uniform float flou,k;varying vec2 u;void main(){vec4 c;if(flou<=0.)c=texture2D(t,u);else{vec2 p=vec2(pow(2.,flou))/vec2(textureSize(t,0));c=vec4(0.);for(int i=0;i<4;i++)c+=texture2D(t,u+p*vec2(i<2?-.5:.5,(i&1)==0?-.5:.5),flou);c*=.25;}
  // Étalonnage : le soir tombe, les bleus s'enfoncent, les lampes gardent leur chaleur.
  float y=dot(c.rgb,vec3(.3,.6,.1));c.rgb=mix(vec3(y),c.rgb,1.28)*mix(vec3(.40,.50,.74),vec3(1.12,1.0,.9),smoothstep(.12,.50,y))*k;gl_FragColor=vec4(max(c.rgb,0.),c.a);
#include <colorspace_fragment>
}`}),m=new T.Mesh(new T.PlaneGeometry(l,h),k);m.position.set(x,y+h/2,z);m.renderOrder=z-50;this.scene.add(m);return t
  }
  private decor(){
    const f=fond(),v=ruelle(),b=rue();this.plan(f,30,15,-19,-1.5);this.plan(v,12,9.8,-8,-.82);this.plan(b,18,8,Z,-.05)
    // Ce que voit l'eau : les trois plans réunis, à demi-taille.
    const e=document.createElement('canvas');e.width=1024;e.height=512;const g=e.getContext('2d')!,mx=1024/18,my=512/8,met=(c:HTMLCanvasElement,l:number,h:number,y:number,k:number)=>g.drawImage(c,512-l*k/2*mx,512-(y+h)*k*my,l*k*mx,h*k*my);met(f,30,15,-1.2,.62);met(v,12,9.8,-.8,.8);met(b,18,8,0,1);const facade=tex(e)
    const p=new T.Mesh(new T.PlaneGeometry(18,9).rotateX(-Math.PI/2),new T.ShaderMaterial({lights:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),pave:{value:tex(pave())},eau:{value:tex(flaques(),false)},facade:{value:facade},pieds:this.pieds,flou:this.flou},
      vertexShader:`#include <common>
#include <shadowmap_pars_vertex>
varying vec3 W;varying vec2 u;void main(){vec3 transformedNormal=normalMatrix*normal;vec4 mvPosition=modelViewMatrix*vec4(position,1.);vec4 worldPosition=modelMatrix*vec4(position,1.);
#include <shadowmap_vertex>
W=worldPosition.xyz;u=uv;gl_Position=projectionMatrix*mvPosition;}`,
      fragmentShader:`#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform sampler2D pave,eau,facade;uniform vec3 pieds[8];uniform float flou;varying vec3 W;varying vec2 u;
float carte(vec2 d){vec4 c=vDirectionalShadowCoord[0];c.xy+=d;return getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,1.,c);}
void main(){
  vec3 c=texture2D(pave,u,flou).rgb;float e=smoothstep(.25,.6,texture2D(eau,u).r);
  // Le reflet : on prolonge le rayon jusqu'aux façades. Étiré, tremblé par l'eau.
  vec3 r=W-cameraPosition;r.y=-r.y;float o=sin(W.x*9.+sin(W.z*7.)*2.)*.012+sin(W.z*31.)*.006;
  vec3 q=W+r*((${Z.toFixed(1)}-W.z)/r.z);vec2 f=vec2(q.x+o*4.,q.y+.05)/vec2(18.,8.)+vec2(.5,0.);
  vec3 m=vec3(0.);for(int i=0;i<5;i++)m+=texture2D(facade,f+vec2(o,(float(i)-2.)*.014),1.2+flou).rgb;m*=.2;
  float fr=mix(.30,.62,smoothstep(3.5,-4.,W.z)),lo=smoothstep(3.6,-4.,W.z);
  c=mix(c*vec3(.92,.72,.72),c*vec3(1.75,1.12,.74),lo*.9);
  c=mix(c,m*vec3(.72,.82,1.02)+vec3(.01,.02,.04)*e,mix(fr*.4,.86,e));c+=vec3(.30,.17,.09)*pow(max(0.,1.-abs(W.z+3.6)/2.4),2.)*.30;
  // Les lampes posent deux flaques chaudes sur les dalles.
  c*=1.+vec3(.55,.30,.10)*(exp(-dot((W.xz-vec2(-1.9,-2.2))*vec2(.6,.55),(W.xz-vec2(-1.9,-2.2))*vec2(.6,.55)))+exp(-dot((W.xz-vec2(3.3,-2.2))*vec2(.6,.55),(W.xz-vec2(3.3,-2.2))*vec2(.6,.55))));
  float s=0.;for(int i=0;i<4;i++){float a=float(i)*2.4+.5,d=sqrt((float(i)+.5)/4.)*.009;s+=carte(vec2(cos(a),sin(a))*d);}s*=.25;
  c*=mix(mix(vec3(.30,.27,.44),vec3(.5,.48,.62),e),vec3(1.),s);
  float ct=1.;for(int i=0;i<8;i++){vec2 d=(W.xz-pieds[i].xz)*vec2(1.,1.5);ct*=1.-.62*exp(-dot(d,d)/.013)*clamp(1.-pieds[i].y*5.,0.,1.);}c*=mix(vec3(.24,.2,.36),vec3(1.),ct);
  c*=mix(.62,1.,smoothstep(4.2,1.2,W.z));
  gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}));p.position.set(0,0,Z+4.5);p.receiveShadow=true;p.renderOrder=-20;this.scene.add(p)
  }
  /** Place la caméra. h : hauteur visible, en mètres, au plan des combattantes. */
  viser(aspect:number,x=0,y=1.27,h=3.25,oeil=1.32){const k=this.camera,d=h/2/Math.tan(k.fov*Math.PI/360);k.aspect=aspect;k.position.set(x,oeil,d);k.lookAt(x,y,0);k.updateProjectionMatrix()}
}
export function fondPortrait(s:Scene,w:number,h:number){s.scene.background=tex(rayons(w,h))}

if(!(window as any).demande?.film)(async()=>{
  const q=(window as any).demande as {cadre:Cadre,geste:string,image:number,geste2:string,image2:number,angle?:number,miroir:number,ecart:number,w:number,h:number,dpr:number}
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(q.dpr);r.setSize(q.w,q.h);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.NoToneMapping
  const S=new Scene(q.cadre),a=q.w/q.h,rad=Math.PI/180,p=await Perso.charger('/perso.glb'),tous=[p];S.scene.add(p.root);await p.poser(q.geste,q.image)
  // Ne garde que la hauteur : le perso reste à sa place dans la scène.
  const poser=(o:Perso,x:number,ry:number)=>{o.root.rotation.y=ry*rad;o.root.scale.x=o===p&&q.miroir?-1:1;o.root.updateMatrixWorld(true);const h=o.lieu('Hips');o.root.position.x+=x-h.x;o.root.position.z-=h.z;o.root.updateMatrixWorld(true)}
  if(q.cadre==='match'){const d=await Perso.charger('/perso.glb',DOUBLE);S.scene.add(d.root);tous.push(d);await d.poser(q.geste2,q.image2);poser(p,-q.ecart/2,q.angle??45);poser(d,q.ecart/2,-(q.angle??45));S.viser(a)}
  else if(q.cadre==='heros'){poser(p,0,q.angle??32);S.viser(a,0,.95,2.12,1.2)}
  else{poser(p,0,q.angle??30);fondPortrait(S,q.w*q.dpr,q.h*q.dpr);const t=p.lieu('Head'),f=.86;S.camera.fov=20;S.viser(a,t.x+.02,t.y-.1,f,t.y+.02)}
  let i=0;for(const o of tous)for(const n of ['LeftFoot','LeftToeBase','RightFoot','RightToeBase']){const v=o.lieu(n);v.y=Math.max(0,v.y-(n.endsWith('Foot')?.13:.05));S.pieds.value[i++].copy(v)}
  r.render(S.scene,S.camera);const t0=performance.now();r.render(S.scene,S.camera);r.getContext().finish();console.log('INFO',r.info.render.triangles,'triangles dessinés,',Math.round(performance.now()-t0),'ms (rendu logiciel)')
  document.body.style.margin='0';document.body.append(r.domElement);(window as any).planche=()=>{const c=document.createElement('canvas');c.width=q.w;c.height=q.h;const g=c.getContext('2d')!;g.imageSmoothingQuality='high';g.drawImage(r.domElement,0,0,q.w,q.h);return c.toDataURL('image/png')};(window as any).fini=true
})()
