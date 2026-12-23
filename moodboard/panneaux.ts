// Les cinq styles 3D : mêmes combattants, même coup, mêmes os. Seuls changent
// la forme (facettes ou lissée), la matière, la lumière, l'arène et les effets.
import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {Combattant,type Allure} from './combattant'
import {Decor,ciel,dessin,etoile,hasard} from './outils'
import type {Qui} from './corps'
import {hud,polices} from './hud'

const q=new URLSearchParams(location.search),style=q.get('style')??'arcade'
const W=innerWidth,H=innerHeight
type Coul=Record<string,string>
const N0:Coul={peau:'#c98a5e',haut:'#f4efe6',veste:'#ff5a1f',bord:'#26202e',bord2:'#26202e',doublure:'#ffc24a',pantalon:'#2d3a5c',ceinture:'#26202e',accent:'#ffc24a',bande:'#f4efe6',bande2:'#d9cfc0',chaussure:'#f4efe6',semelle:'#26202e',lacet:'#ff5a1f',bout:'#ff5a1f',cheveux:'#2b1d2e',blanc:'#ffffff',iris:'#2b1d2e',trait:'#1a1220',sourcil:'#2b1d2e',levre:'#a5503f'}
const B0:Coul={peau:'#e0a07a',pantalon:'#4a3a52',ceinture:'#2a2230',bord2:'#2a2230',accent:'#16b8a6',metal:'#8d97ad',chaussure:'#5a3b30',semelle:'#241c24',lacet:'#241c24',bout:'#8d97ad',barbe:'#d6562c',barbe2:'#f07a3c',blanc:'#ffffff',iris:'#24506a',trait:'#2a1a1a',sourcil:'#b8451f'}
const uni=(c:Coul,m:Coul):Coul=>Object.fromEntries(Object.keys(c).map(k=>[k,m[k]??m['*']??c[k]]))

type Style={
  fov?:number,cam?:number[],vise?:number[],expo?:number,pixels?:number
  naya:Partial<Allure>&{couleurs:Coul},brok:Partial<Allure>&{couleurs:Coul}
  mat:(qui:Qui,m:'corps'|'visage')=>T.Material
  contour?:number
  scene:(s:T.Scene,r:T.WebGLRenderer)=>void
  effet:(s:T.Scene,p:T.Vector3,cam:T.Camera,a:Combattant,b:Combattant)=>void
}
const soleil=(s:T.Scene,col:string,f:number,x:number,y:number,z:number,doux=1)=>{
  const d=new T.DirectionalLight(col,f);d.position.set(x,y,z);d.castShadow=true;d.shadow.mapSize.set(4096,4096);d.shadow.radius=doux
  Object.assign(d.shadow.camera,{left:-7,right:7,top:7,bottom:-4,near:.1,far:40});d.shadow.bias=-.0004;d.shadow.normalBias=.012;s.add(d);return d
}
const crans=(l:number[])=>{const t=new T.DataTexture(new Uint8Array(l.flatMap(v=>[v,v,v,255])),l.length,1);t.minFilter=t.magFilter=T.NearestFilter;t.needsUpdate=true;return t}

const styles:Record<string,Style>={
  // ── A. Low poly d'arcade, lumière d'aujourd'hui ─────────────────────
  arcade:{
    expo:1.05,
    naya:{couleurs:N0},brok:{couleurs:B0},
    mat:()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:0,side:T.DoubleSide}),
    scene(s){
      const h=hasard(7);s.background=ciel([[0,'#3b2a6b'],[.3,'#a1467e'],[.52,'#ff7a4f'],[.66,'#ffc46b'],[1,'#ffe0a0']])
      s.fog=new T.Fog('#ff9a62',16,60)
      s.add(new T.HemisphereLight('#c9bcff','#d98a80',1.7));soleil(s,'#ffe6c4',3.5,-4,5,4.6);const c=new T.DirectionalLight('#ff5c8a',2.2);c.position.set(5,2.5,-6);s.add(c)
      const d=new Decor(),so='#6a5a78'
      for(let x=-9;x<9;x++)for(let z=-4;z<3;z++)d.boite((x+z)%2?'#75648a':'#6c5b80',x*1.2+.6,-.2,z*1.2,1.17,.2,1.17,0,.06,h)
      // Parapet, édicules, réservoir.
      d.boite('#4b3d63',0,0,-5.2,24,.75,.35).boite('#5c4c78',0,.75,-5.2,24,.12,.5)
      d.boite('#8c4a5e',-4.6,0,-3.9,2.2,2.3,1.5).boite('#5c3350',-4.6,2.3,-3.9,2.45,.16,1.75).boite('#ffd27a',-4.2,.1,-3.13,.8,1.6,.04).boite('#3b2b4a',-5.3,1.2,-3.13,.5,.5,.04)
      for(const [x,z] of [[3.7,-4.2],[5.1,-4.2],[3.7,-2.9],[5.1,-2.9]])d.boite('#3b2b4a',x,0,z,.13,1.6,.13)
      d.ajouter(new T.CylinderGeometry(.95,1,1.7,8),'#a8574f',4.4,2.45,-3.55,.2,0,0,1,1,1,.12,h).ajouter(new T.ConeGeometry(1.1,.7,8),'#5c3350',4.4,3.65,-3.55,.2)
      for(const y of [1.9,2.5,3])d.ajouter(new T.CylinderGeometry(1.0,1.02,.07,8),'#3b2b4a',4.4,y,-3.55,.2)
      d.boite('#7b88a8',1.7,0,-4.3,1.1,.8,.8).ajouter(new T.CylinderGeometry(.3,.3,.06,8),'#3b2b4a',1.7,.42,-3.88,0,Math.PI/2).boite('#7b88a8',-1.9,0,-4.4,.5,1.5,.5).ajouter(new T.ConeGeometry(.45,.35,4),'#4b3d63',-1.9,1.75,-4.4,.785)
      s.add(d.maille(new T.MeshStandardMaterial({vertexColors:true,roughness:.8})))
      const v=new Decor()
      for(let i=0;i<70;i++){
        const z=-14-h()*26,x=(h()-.5)*56,l=2+h()*3,t=2.2+h()*5.4+(z<-26?2.5:0)-(Math.abs(x+5)<6?2.4:0),y=-6
        v.boite(['#5a3b78','#6d4585','#7d4f86','#48326b'][i%4],x,y,z,l,t+3,l,0,.05,h)
        for(let a=0;a<l*2-1;a++)for(let b=0;b<(t)*1.4;b++)if(h()>.55)v.boite(h()>.3?'#ffd98a':'#ff8f6b',x-l/2+.35+a*.5,y+3+b*.68,z+l/2,.22,.34,.04)
      }
      s.add(v.maille(new T.MeshLambertMaterial({vertexColors:true}),false))
      const S=new T.Mesh(new T.CircleGeometry(4.4,10),new T.MeshBasicMaterial({color:'#fff0b8',fog:false}));S.position.set(-4,5.4,-55);s.add(S)
      const n=new Decor();for(let i=0;i<9;i++){const x=-24+i*6.2,y=11+h()*5;for(let k=0;k<4;k++)n.ajouter(new T.IcosahedronGeometry(1,0),['#ff9d86','#d9608a'][k%2],x+(k-1.5)*1.7,y+h()*.5,-50,h()*3,0,0,1.9,.55+.4*h(),1)}
      s.add(n.maille(new T.MeshBasicMaterial({vertexColors:true,fog:false}),false))
    },
    effet(s,p,cam,a){
      const h=hasard(3),f=new Decor()
      const g=dessin(3,3,400,c=>{etoile(c,1.5,1.5,1.25,.36,9,'#ff5a1f',h,.2);etoile(c,1.5,1.5,.95,.3,9,'#ffc24a',h,.5);etoile(c,1.5,1.5,.6,.24,8,'#fffbe6',h,.1)});g.position.copy(p).add(new T.Vector3(0,0,-.45));s.add(g)
      const g2=dessin(2,2,400,c=>{etoile(c,1,1,.55,.14,8,'#ffc24a',h,.3);etoile(c,1,1,.4,.12,8,'#fffbe6',h,.3)});g2.position.copy(p).add(new T.Vector3(-.03,0,.32));s.add(g2)
      for(let i=0;i<34;i++){const t=(h()-.5)*2.6,r=.35+h()*1.25;f.ajouter(new T.TetrahedronGeometry(.03+h()*.07,0),['#ffc24a','#fff3c4','#ff5a1f'][i%3],p.x+.1+Math.cos(t)*r,p.y+Math.sin(t)*r,p.z+(h()-.4)*.8,h()*6,h()*6,0,1.8,.8,.8)}
      s.add(f.maille(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false))
      trainee(s,a,'#ffd27a','#ff5a1f',7)
      const l=new T.PointLight('#ffb45a',2.6,3);l.position.copy(p).add(new T.Vector3(-.15,0,.6));s.add(l)
    }
  },
  // ── B. Anime : contour noir et ombre en deux tons ───────────────────
  anime:{
    contour:.0085,
    naya:{lisse:1,couleurs:{...N0,peau:'#f0b78e',pantalon:'#3d4f8f',cheveux:'#3a2550',veste:'#ff4d2e'}},brok:{lisse:1,couleurs:{...B0,peau:'#f2b592',pantalon:'#5b4a78',metal:'#a9b7d6',barbe:'#ff6a35',barbe2:'#ff8f4a'}},
    mat:()=>new T.MeshToonMaterial({vertexColors:true,gradientMap:crans([92,92,255,255]),side:T.DoubleSide}),
    scene(s){
      s.background=ciel([[0,'#1f7fe0'],[.45,'#58b7f5'],[.7,'#c9efff'],[1,'#e8fbff']])
      s.add(new T.HemisphereLight('#c8d4ff','#b9a8e8',1.35));soleil(s,'#fff6e0',2.5,-3.4,6,4.4)
      const h=hasard(21),nu=dessin(40,16,48,g=>{
        const n=(x:number,y:number,r:number,k:number)=>{for(const [c,dy,e] of [['#8fc8ee',.55,1],['#cfeafb',.2,.98],['#ffffff',-.25,.93]] as const){g.fillStyle=c;g.beginPath();const u=hasard(k);for(let i=0;i<13;i++){const t=i/12,X=x+(t-.5)*r*4.6,Y=y-Math.sin(t*Math.PI)*r*(1.1+.5*u())+dy*r*.5,R=r*(.55+.5*u())*e*(1-.6*Math.abs(t-.5));g.moveTo(X+R,Y);g.arc(X,Y,R,0,7)}g.fill()}}
        n(8,11,2.3,4);n(22,12.6,1.7,9);n(33,10.4,2.7,14);n(15,5,.8,6);n(27,4,.7,8)});nu.position.set(0,7.5,-40);s.add(nu)
      const m=new T.MeshToonMaterial({vertexColors:true,gradientMap:crans([120,255,255,255])}),d=new Decor()
      d.boite('#e2795a',0,-.2,0,40,.2,16)
      s.add(d.maille(m))
      const t=new Decor(),li='#fff4e2';t.boite(li,0,0,-3.1,40,.012,.09).boite(li,0,0,1.5,40,.012,.09).boite(li,0,0,-.8,.09,.012,4.6);t.ajouter(new T.RingGeometry(1.45,1.54,48),li,0,.014,-.8,0,-Math.PI/2).ajouter(new T.CircleGeometry(1.45,48),'#d3603f',0,.008,-.8,0,-Math.PI/2);s.add(t.maille(m))
      const b=new Decor()
      // Gradins, immeubles, panier.
      for(let i=0;i<4;i++)b.boite(i%2?'#4f7fd0':'#3f6cc0',0,i*.4,-5.4-i*.7,26,.42,.75)
      for(let i=0;i<12;i++){const x=-19+i*3.4,H_=3.2+h()*3.6;b.boite(['#f7d9b0','#f0b79a','#a9c7ea','#fbeed8'][i%4],x,0,-13,3.1,H_,3);b.boite('#7c8ec8',x,H_,-13,3.3,.2,3.2);for(let a=0;a<3;a++)for(let k=0;k<H_*1.1-.6;k++)b.boite('#6f97d8',x-.95+a*.95,.7+k*.9,-11.48,.55,.5,.04)}
      b.boite('#e94b3c',-4.6,0,-4.3,.16,3.3,.16).boite('#ffffff',-4.05,2.75,-4.3,.08,1.1,1.6).boite('#ffffff',5.6,2.5,-4.4,2.2,1.3,.09).boite('#e94b3c',5.6,2.44,-4.36,2.3,.08,.12).boite('#e94b3c',5.6,3.78,-4.36,2.3,.08,.12).boite('#e94b3c',5.6,0,-4.5,.16,2.6,.16)
      b.ajouter(new T.TorusGeometry(.3,.028,6,18),'#ff7a2e',-3.6,2.95,-4.3,0,Math.PI/2).boite('#e94b3c',5.35,2.75,-4.33,.5,.4,.03)
      s.add(b.maille(m))
      const gr=dessin(26,2.6,60,g=>{g.strokeStyle='#e8f0ff';g.lineWidth=.035;for(let x=-3;x<29;x+=.3){g.beginPath();g.moveTo(x,0);g.lineTo(x+2.6,2.6);g.moveTo(x+2.6,0);g.lineTo(x,2.6);g.stroke()}g.fillStyle='#3a5fae';for(let x=0;x<=26;x+=3.25)g.fillRect(x-.05,0,.1,2.6);g.fillRect(0,0,26,.09)});gr.position.set(0,1.3,-4.9);s.add(gr)
      for(let i=0;i<22;i++){const x=-11+i*1.05+h()*.3,r=i%3,p=dessin(1,1.3,90,g=>{g.lineWidth=.045;g.strokeStyle='#22203a';g.lineJoin='round';const c=['#ff5b4a','#ffd23e','#4bc7a4','#ffffff','#ff9ec4'][Math.floor(h()*5)],u=h()>.5;g.fillStyle='#f3bd97';g.beginPath();g.moveTo(.26,.75);g.lineTo(u?.14:.2,u?.24:.98);g.lineTo(u?.25:.32,u?.22:1);g.lineTo(.36,.72);g.lineTo(.64,.72);g.lineTo(.76,.2);g.lineTo(.87,.24);g.lineTo(.74,.78);g.fill();g.stroke();g.fillStyle=c;g.beginPath();g.roundRect(.27,.64,.46,.7,.12);g.fill();g.stroke();g.fillStyle='#f3bd97';g.beginPath();g.arc(.5,.45,.18,0,7);g.fill();g.stroke();g.fillStyle=['#3a2550','#a0522d','#22203a','#e8b84a'][Math.floor(h()*4)];g.beginPath();g.arc(.5,.4,.19,Math.PI*.95,Math.PI*2.05);g.fill();g.stroke()});p.position.set(x,.42+r*.4+.55,-5.2-r*.7);s.add(p)}
    },
    effet(s,p,cam,a,b){
      const h=hasard(12)
      trainee(s,a,'#ffffff','#ffd23e',10)
      const v=dessin(9,5,220,g=>{const X=4.5,Y=2.5
        etoile(g,X,Y,1.75,.42,11,'#1c1630',h,.1);const k=hasard(12);etoile(g,X,Y,1.62,.38,11,'#ff3d2e',k,.1);const l=hasard(12);etoile(g,X,Y,1.3,.32,11,'#ffd23e',l,.1);const m=hasard(12);etoile(g,X,Y,.86,.25,11,'#ffffff',m,.1)
        for(let i=0;i<20;i++){const t=(h()-.5)*2.4,r=1.2+h()*1.8,L=.16+h()*.5,w=.02+h()*.05,c=Math.cos(t),S=Math.sin(t);g.fillStyle=i%3?'#ffffff':'#ffd23e';g.strokeStyle='#1c1630';g.lineWidth=.03;g.beginPath();g.moveTo(X+c*r,Y+S*r);g.lineTo(X+c*(r+L*.4)-S*w,Y+S*(r+L*.4)+c*w);g.lineTo(X+c*(r+L),Y+S*(r+L));g.lineTo(X+c*(r+L*.4)+S*w,Y+S*(r+L*.4)-c*w);g.closePath();g.stroke();g.fill()}
      });v.position.copy(p).add(new T.Vector3(0,0,-.5));s.add(v)
      const a2=dessin(2,2,300,g=>{const n=hasard(5);etoile(g,1,1,.5,.12,8,'#1c1630',n,.3);const n2=hasard(5);etoile(g,1,1,.44,.1,8,'#ffffff',n2,.3)});a2.position.copy(p).add(new T.Vector3(-.02,0,.35));s.add(a2)
    }
  },
  // ── C. Graphique : trois couleurs, du vide, une grande forme ────────
  graphique:{
    cam:[0,.8,6.6],vise:[0,1.16,0],
    naya:{couleurs:uni(N0,{'*':'#ff4b33',peau:'#ff7a57',haut:'#ffe7cf',bande:'#ffe7cf',bande2:'#ffe7cf',chaussure:'#ffe7cf',cheveux:'#7d1230',doublure:'#ffb08a',accent:'#ffe7cf',pantalon:'#d62839',ceinture:'#7d1230',bord:'#7d1230',bord2:'#7d1230',semelle:'#7d1230',blanc:'#ffe7cf',iris:'#4a0a22',trait:'#4a0a22',sourcil:'#4a0a22',levre:'#a31c35'})},
    brok:{couleurs:uni(B0,{'*':'#1d5c7a',peau:'#3f9aa8',metal:'#e9f2df',accent:'#ffcf5c',pantalon:'#14405e',ceinture:'#0b2740',bord2:'#0b2740',barbe:'#0f3350',barbe2:'#1a4c6c',chaussure:'#0b2740',semelle:'#071c30',bout:'#e9f2df',blanc:'#e9f2df',iris:'#071c30',trait:'#071c30',sourcil:'#071c30'})},
    mat:()=>new T.MeshToonMaterial({vertexColors:true,gradientMap:crans([70,120,190,255]),side:T.DoubleSide}),
    scene(s){
      s.background=ciel([[0,'#f3b48f'],[.5,'#f9d2a8'],[.72,'#fdeacb'],[1,'#fdeacb']])
      s.fog=new T.Fog('#fbdcb6',9,46)
      s.add(new T.HemisphereLight('#ffe9d6','#ff9f8a',1.9));soleil(s,'#fff2da',2.3,-6,5,2.4)
      const S=new T.Mesh(new T.CircleGeometry(2.75,96),new T.MeshBasicMaterial({color:'#ff6a4a',fog:false}));S.position.set(.15,2.35,-9);s.add(S)
      const d=new Decor(),h=hasard(5),c='#f7c9a0'
      d.boite('#f6c69e',0,-.3,0,14,.3,3.4).boite('#efae8b',0,-.7,0,13,.4,3).boite('#e79a80',0,-6,0,12,5.3,2.6)
      for(let i=0;i<8;i++){d.boite(c,-7.4-i*.6,.0+i*.42-.3,-2.4,.62,.42,2);d.boite(c,7.4+i*.6,i*.42-.3,-2.4,.62,.42,2)}
      // Arches et colonnes, très loin, rongées par la brume.
      const arche=(x:number,z:number,e:number,k:string)=>{const f=new T.Shape();f.moveTo(-1,-4);f.lineTo(-1,2.6);f.lineTo(1,2.6);f.lineTo(1,-4);f.lineTo(.55,-4);f.lineTo(.55,1.3);f.absarc(0,1.3,.55,0,Math.PI);f.lineTo(-.55,-4);d.ajouter(new T.ExtrudeGeometry(f,{depth:.7,bevelEnabled:false}),k,x,0,z,0,0,0,e,e,e)}
      arche(-5.6,-7,1.35,'#f2ab8b');arche(-8.6,-10,1.8,'#f2ab8b');arche(6.2,-8,1.6,'#f2ab8b');arche(9.8,-12,2.3,'#f2ab8b')
      for(let i=0;i<16;i++)d.boite('#eda287',(h()-.5)*34,-5,-15-h()*14,1+h()*1.6,5+h()*6.5,1.4,h())
      s.add(d.maille(new T.MeshToonMaterial({vertexColors:true,gradientMap:crans([150,205,255,255])})))
    },
    effet(s,p,cam,a){
      const h=hasard(9)
      const o=dessin(6,6,240,g=>{g.lineCap='butt';g.strokeStyle='#fff8ec';g.lineWidth=.085;g.beginPath();g.arc(3,3,.95,-1.9,1.5);g.stroke();g.lineWidth=.03;g.beginPath();g.arc(3,3,1.25,-1.3,1.9);g.stroke();g.strokeStyle='#4a0a22';g.lineWidth=.02;g.beginPath();g.arc(3,3,1.5,-.9,.9);g.stroke()
        g.fillStyle='#fff8ec';g.beginPath();g.arc(3,3,.52,0,7);g.fill()
        for(let i=0;i<15;i++){const t=(h()-.5)*2.1,r=.75+h()*1.5,k=.04+h()*.13;g.save();g.translate(3+Math.cos(t)*r,3+Math.sin(t)*r);g.rotate(h()*6);g.fillStyle=['#ffcf5c','#fff8ec','#7d1230'][i%3];g.beginPath();g.moveTo(0,-k);g.lineTo(k*.9,k*.7);g.lineTo(-k*.9,k*.7);g.fill();g.restore()}});o.position.copy(p).add(new T.Vector3(.02,0,-.5));s.add(o)
      trainee(s,a,'#fff8ec','#fff8ec',9,.75)
    }
  },
  // ── D. Jouet : vinyle brillant, plateau de jeu ──────────────────────
  jouet:{
    expo:.95,fov:23,
    naya:{lisse:2,tete:1.55,main:1.5,pied:1.25,couleurs:{...N0,peau:'#e9a878',pantalon:'#3457c8',veste:'#ff4f1f',cheveux:'#33244f'}},brok:{lisse:2,tete:1.42,main:1.35,pied:1.2,couleurs:{...B0,peau:'#f3b08a',pantalon:'#6b3fa0',accent:'#ffc928',metal:'#9fb0cc'}},
    mat:()=>new T.MeshPhysicalMaterial({vertexColors:true,roughness:.42,clearcoat:.55,clearcoatRoughness:.2,side:T.DoubleSide}),
    scene(s,r){
      const e=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environment=e;s.environmentIntensity=.42
      s.background=ciel([[0,'#35b6b0'],[.6,'#6fd6c4'],[1,'#a9ecd6']]);s.fog=new T.Fog('#7fdcca',12,34)
      soleil(s,'#fff3dc',2.3,-3.5,6.5,4.5,6)
      const ph=(c:string,ru=.4)=>new T.MeshPhysicalMaterial({color:c,roughness:ru,clearcoat:.6,clearcoatRoughness:.2,envMapIntensity:.6})
      const M=(g:T.BufferGeometry,c:string,x:number,y:number,z:number,ry=0)=>{const m=new T.Mesh(g,ph(c));m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;s.add(m);return m}
      const bo=(l:number,h:number,p:number,b=.08)=>{const f=new T.Shape(),X=l/2-b,Y=h/2-b;f.moveTo(-X,-Y-b);f.lineTo(X,-Y-b);f.absarc(X,-Y,b,-Math.PI/2,0);f.absarc(X,Y,b,0,Math.PI/2);f.absarc(-X,Y,b,Math.PI/2,Math.PI);f.absarc(-X,-Y,b,Math.PI,Math.PI*1.5);const g=new T.ExtrudeGeometry(f,{depth:p-2*b,bevelSize:b*.6,bevelThickness:b,bevelSegments:4,curveSegments:8});g.translate(0,0,-p/2+b);return g}
      const so=M(new T.PlaneGeometry(80,60),'#58cbb8',0,-.8,0);so.rotation.x=-Math.PI/2
      M(bo(7.8,.5,4.6,.14),'#fff3df',0,-.42,-.9);M(bo(8.2,.24,5,.1),'#ff5a4a',0,-.6,-.9);const ta=M(new T.PlaneGeometry(7.3,4.1),'#ffc93c',0,.004,-.9);ta.rotation.x=-Math.PI/2
      const ro=new T.Mesh(new T.CircleGeometry(1.3,64),ph('#ff7f50'));ro.rotation.x=-Math.PI/2;ro.position.set(0,.009,-.6);ro.receiveShadow=true;s.add(ro)
      for(const x of [-3.5,3.5]){M(new T.CapsuleGeometry(.14,1.3,8,20),x<0?'#ff5a4a':'#3e7bfa',x,.75,-2.9);M(new T.SphereGeometry(.21,24,16),'#fff3df',x,1.6,-2.9)}
      for(const [y,c] of [[.6,'#fff3df'],[1,'#ff5a4a'],[1.4,'#fff3df']] as const){const k=M(new T.CapsuleGeometry(.042,6.8,6,12),c,0,y,-2.9);k.rotation.z=Math.PI/2}
      const h=hasard(31),cs=['#ff5a4a','#ffd45e','#3e7bfa','#fff3df','#ff9ecb','#8a5cf0']
      for(let i=0;i<17;i++){const x=-9+i*1.15+h()*.4,z=-5.6-h()*2.6,e_=.75+h()*.5;M(bo(e_,e_,e_,.1),cs[i%6],x,-.6+e_/2,z,h());if(h()>.45){const g=h()>.5?new T.CylinderGeometry(.34,.34,.7,32):new T.ConeGeometry(.45,.8,32);M(g,cs[(i+2)%6],x,-.6+e_+.36,z)}}
      for(let i=0;i<5;i++){const x=-8+i*4;M(new T.CapsuleGeometry(.5,1.6,8,24),cs[(i*2+1)%6],x,.7,-10);const t=M(new T.SphereGeometry(1.25,28,20),['#38a98f','#2f9b86'][i%2],x+1.8,1.9,-11.5);t.scale.y=1.15;M(new T.CylinderGeometry(.22,.26,1.6,16),'#c98a5e',x+1.8,.1,-11.5)}
    },
    effet(s,p,cam,a){
      const h=hasard(4),m=(c:string)=>new T.MeshPhysicalMaterial({color:c,roughness:.35,clearcoat:.7,emissive:c,emissiveIntensity:.12})
      const f=new T.Shape();for(let i=0;i<16;i++){const t=i/16*Math.PI*2,r=i%2?.42:.82;f.lineTo(Math.cos(t)*r,Math.sin(t)*r)}
      const g=new T.ExtrudeGeometry(f,{depth:.08,bevelSize:.05,bevelThickness:.05,bevelSegments:4});const e=new T.Mesh(g,m('#ffc928'));e.position.copy(p).add(new T.Vector3(.05,0,-.35));e.rotation.z=.2;s.add(e)
      const e2=new T.Mesh(g,m('#fff6dc'));e2.scale.setScalar(.58);e2.position.copy(e.position).add(new T.Vector3(0,0,.13));e2.rotation.z=.5;s.add(e2)
      const et=new T.Shape();for(let i=0;i<10;i++){const t=i/10*Math.PI*2+Math.PI/2,r=i%2?.07:.15;et.lineTo(Math.cos(t)*r,Math.sin(t)*r)}
      const ge=new T.ExtrudeGeometry(et,{depth:.03,bevelSize:.02,bevelThickness:.02,bevelSegments:3})
      for(let i=0;i<9;i++){const t=(i/8-.5)*2.7,r=1.0+h()*.45,o=new T.Mesh(i%3===2&&i<8?new T.SphereGeometry(.07+h()*.06,20,14):ge,m(['#ffc928','#ff5a4a','#fff6dc'][i%3]));o.position.set(p.x+.05+Math.cos(t)*r,p.y+Math.sin(t)*r*.8,p.z+.1);o.rotation.z=h()*3;o.castShadow=true;s.add(o)}
    }
  },
  // ── E. Console 1998 : gros pixels, tramage, textures ────────────────
  console98:{
    pixels:270,expo:1.1,
    naya:{couleurs:{...N0,peau:'#c4875c',veste:'#d8431a',pantalon:'#31406a'}},brok:{couleurs:{...B0,peau:'#cf906c'}},
    mat:()=>{const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});return m},
    scene(s){
      const h=hasard(77);s.background=new T.Color('#0d1626');s.fog=new T.Fog('#10203a',7,19)
      s.add(new T.HemisphereLight('#a8bcf0','#5a4a68',2));soleil(s,'#bcd0ff',2.1,-3,6,4);const n=new T.PointLight('#ff3d7a',26,9);n.position.set(3.4,2.6,-2.6);s.add(n);const n2=new T.PointLight('#2ee6c5',22,9);n2.position.set(-3.6,2.4,-2.6);s.add(n2)
      const tex=(f:(x:number,y:number)=>string,l=32,rx=1,ry=1)=>{const c=document.createElement('canvas');c.width=c.height=l;const g=c.getContext('2d')!;for(let y=0;y<l;y++)for(let x=0;x<l;x++){g.fillStyle=f(x,y);g.fillRect(x,y,1,1)}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.magFilter=t.minFilter=T.NearestFilter;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.generateMipmaps=false;return t}
      const g=(v:number,r=.9,b=1.15)=>{const k=v+(h()-.5)*22;return `rgb(${k*r|0},${k|0},${k*b|0})`}
      const P=(l:number,H_:number,t:T.Texture,x:number,y:number,z:number,rx=0,ry=0)=>{const m=new T.Mesh(new T.PlaneGeometry(l,H_),new T.MeshLambertMaterial({map:t}));m.position.set(x,y,z);m.rotation.set(rx,ry,0);m.receiveShadow=true;s.add(m)}
      P(24,14,tex((x,y)=>x%16===0||y%16===0?g(52):g(96+((x>>4)+(y>>4))%2*14),32,12,7),0,0,-3,-Math.PI/2)
      P(24,5,tex((x,y)=>{const r=y>>3,k=(x+(r%2)*8)%16;return y%8===0||k===0?g(38,1.1,1):g(80+((r*7+(x+(r%2)*8>>4)*5)%4)*7,1.35,.95)},32,12,3),0,2.5,-5)
      const d=new Decor();for(let i=0;i<5;i++)d.boite('#4f5a74',-8+i*4,0,-4.5,.55,5,.55,0,.1,h);for(const x of [-6,-2,2,6])d.boite('#3b4660',x,3.4,-4.6,3.5,.3,.4);for(let i=0;i<8;i++)d.boite(['#8a5a34','#7a4c2c'][i%2],-5.6+(i%3)*.75+(i>2?-.1:0),i>2?i>5?1.3:.65:0,-3.8,.66,.64,.66,h()*.3,.12,h);d.ajouter(new T.CylinderGeometry(.32,.32,.95,8),'#b8412c',5.1,.48,-3.6).ajouter(new T.CylinderGeometry(.32,.32,.95,8),'#3b6f8f',5.8,.48,-3.9)
      s.add(d.maille(new T.MeshLambertMaterial({vertexColors:true})))
      const en=(t:string,c:string,x:number,y:number,l:number)=>{const e=dessin(l,.8,40,k=>{k.fillStyle='#0a0f1c';k.fillRect(0,0,l,.8);k.strokeStyle=c;k.lineWidth=.06;k.strokeRect(.06,.06,l-.12,.68);k.fillStyle=c;k.textAlign='center';k.textBaseline='middle';k.font='700 .5px Teko';k.fillText(t,l/2,.45)});e.position.set(x,y,-4.15);s.add(e)}
      en('OPEN 24H','#ff5c93',2.15,2.3,2.3);en('PARKING','#3df0d0',-2.1,2.3,2.1)
    },
    effet(s,p,cam,a){
      const h=hasard(8),e=dessin(3,3,24,g=>{etoile(g,1.5,1.5,.95,.26,8,'#ff6a1f',h,.2);etoile(g,1.5,1.5,.7,.2,8,'#ffd23e',h,.4);etoile(g,1.5,1.5,.42,.14,8,'#ffffff',h)});(e.material as T.MeshBasicMaterial).map!.magFilter=T.NearestFilter;e.position.copy(p).add(new T.Vector3(0,0,.15));s.add(e)
      const f=new Decor();for(let i=0;i<22;i++){const t=(h()-.5)*2.8,r=.5+h()*1.2,k=.03+h()*.04;f.boite(i%2?'#ffd23e':'#ffffff',p.x+Math.cos(t)*r,p.y+Math.sin(t)*r,p.z+.1,k,k,k)}s.add(f.maille(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false))
      const l=new T.PointLight('#ffb040',2.4,3);l.position.copy(p).add(new T.Vector3(0,0,.5));s.add(l)
      trainee(s,a,'#ffe9a0','#ff6a1f',7,.7)
    }
  }
}
/** Ruban laissé par le pied, relevé sur les images précédentes du geste. */
let chemin:T.Vector3[][]=[]
function trainee(s:T.Scene,a:Combattant,c1:string,c2:string,n:number,op=.95){
  const l=chemin.slice(-n);if(l.length<2)return
  const cr=[0,1].map(k=>new T.CatmullRomCurve3(l.map(p=>p[k]))),P:number[]=[],C:number[]=[],N=40,A=new T.Color(c1),B=new T.Color(c2),c=new T.Color()
  for(let i=0;i<N;i++){const q=[i/N,(i+1)/N].map(t=>{const u=cr[0].getPoint(t),v=cr[1].getPoint(t),w=t**.8;return [u,v.clone().lerp(u,1-w),w] as const}),[a0,b0,w0]=q[0],[a1,b1,w1]=q[1]
    for(const [v,w] of [[a0,w0],[b0,w0],[b1,w1],[a0,w0],[b1,w1],[a1,w1]] as const){P.push(v.x,v.y,v.z);c.copy(B).lerp(A,w);C.push(c.r,c.g,c.b)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3))
  s.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:op,depthWrite:false,toneMapped:false})))
}
;(async()=>{
  await polices()
  const st=styles[style],r=new T.WebGLRenderer({alpha:true,antialias:!st.pixels,preserveDrawingBuffer:true})
  r.setPixelRatio(st.pixels?1:devicePixelRatio);r.setSize(st.pixels?Math.round(st.pixels*W/H):W,st.pixels??H,false);r.domElement.style.cssText='width:100vw;height:100vh;display:block;image-rendering:pixelated';document.body.style.margin='0';document.body.append(r.domElement)
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
  if(st.expo){r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=st.expo}
  const s=new T.Scene();st.scene(s,r)
  const cam=new T.PerspectiveCamera(st.fov??25,W/H,.1,120);cam.position.fromArray(st.cam??[.3,.98,6.1]);cam.lookAt(...(st.vise??[.05,1.1,0]) as [number,number,number])
  const f=(qui:Qui,a:Partial<Allure>&{couleurs:Coul})=>Combattant.creer(qui,{lisse:0,facettes:!a.lisse,tete:1.12,main:1.08,pied:1,...a},m=>m==='visage'&&style!=='anime'&&style!=='graphique'?st.mat(qui,m):st.mat(qui,m))
  const [a,b]=await Promise.all([f('naya',st.naya),f('brok',st.brok)])
  await a.poser('garde',0,-.6,1);await b.poser('garde',0,.6,-1);s.add(a.root,b.root)
  const tetes=[a,b].map((c,i)=>{
    const vus=s.children.filter(o=>o!==c.root&&!(o as T.Light).isLight&&o.visible);vus.forEach(o=>o.visible=false);const fond=s.background,br=s.fog;s.background=null;s.fog=null
    const t=c.lieu('Head'),k=new T.PerspectiveCamera(18,1.5,.1,20),d=i?-1:1;t.y+=.1;k.position.set(t.x+d*.95,t.y+.02,t.z+1.25);k.lookAt(t.x+d*.02,t.y,t.z)
    const e=document.createElement('canvas');e.width=st.pixels?96:480;e.height=st.pixels?64:320;const o=r.getSize(new T.Vector2()),pr=r.getPixelRatio();r.setPixelRatio(1);r.setSize(e.width,e.height,false);r.setClearColor(0,0);r.clear();r.render(s,k);e.getContext('2d')!.drawImage(r.domElement,0,0)
    r.setPixelRatio(pr);r.setSize(o.x,o.y,false);s.background=fond;s.fog=br;vus.forEach(o=>o.visible=true);return e.toDataURL()
  })
  const coup=q.get('coup')??'kick',im=Number(q.get('im')??11),X=Number(q.get('x')??-.72)
  const E:Record<string,[string,string]>={kick:['RightToeBase','RightLeg'],airKick:['RightToeBase','RightLeg'],cross:['RightHand','RightForeArm'],uppercut:['RightHand','RightForeArm']}
  for(let i=Math.max(0,im-9);i<=im;i++){await a.poser(coup,i,X,1,Number(q.get('y')??0));chemin.push(E[coup].map(n=>a.lieu(n)))}
  const p=a.lieu(E[coup][0]);await b.poser('hit',Number(q.get('ib')??4),0,-1,0,1.1)
  // Amener l'adversaire au contact.
  const t=b.lieu('Head').lerp(b.lieu('Spine2'),Number(q.get('haut')??.0));b.root.position.x=p.x-t.x+Number(q.get('dx')??.3);b.root.updateMatrixWorld(true)
  const cx=(a.root.position.x+b.root.position.x)/2;cam.position.x+=cx;const vi=st.vise??[.05,1.1,0];cam.lookAt(vi[0]+cx,vi[1],vi[2])
  s.children.forEach(o=>{});s.add(a.root,b.root)
  if(st.contour)for(const c of [a,b])for(const m of [...c.meshes]){if(m.name!=='corps')continue
    const k=new T.MeshBasicMaterial({color:'#1c1630',side:T.BackSide});k.onBeforeCompile=h=>{h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 doux;').replace('#include <begin_vertex>',`vec3 transformed=position+doux*${st.contour!.toFixed(4)};`)}
    const o=new T.SkinnedMesh(m.geometry,k);o.bind(m.skeleton,new T.Matrix4());o.frustumCulled=false;c.root.add(o)}
  const av=s.children.length;st.effet(s,p.clone().setX(p.x+.06),cam,a,b);const fx=s.children.slice(av)
  const tramer=()=>{
  r.render(s,cam)
  if(st.pixels){
    // Tramage 4×4 et 5 bits par canal, comme la console.
    const c=document.createElement('canvas');c.width=r.domElement.width;c.height=r.domElement.height;const g=c.getContext('2d')!;g.drawImage(r.domElement,0,0);const d=g.getImageData(0,0,c.width,c.height),B=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
    for(let i=0;i<d.data.length;i+=4){const x=i/4%c.width,y=i/4/c.width|0,t=(B[(y&3)*4+(x&3)]/16-.5)*12;for(let k=0;k<3;k++)d.data[i+k]=Math.round((d.data[i+k]+t)/8.2)*8.2}
    g.putImageData(d,0,0);c.style.cssText=r.domElement.style.cssText;(toile??r.domElement).replaceWith(c);toile=c
  }}
  let toile:HTMLElement|undefined;tramer()
  if(!q.has('nu'))hud(style,tetes)
  await new Promise(f=>setTimeout(f,150))
  /** Film : même minutage qu'en match, avec l'arrêt sur image au contact. */
  const bx=b.root.position.x,T0=10,GEL=9
  ;(window as any).image=async(n:number)=>{
    const c=n-T0,g=c<=11?c:c<=11+GEL?11:c-GEL
    if(g<0)await a.poser('garde',n,X,1);else if(g<=29)await a.poser(coup,g,X,1);else await a.poser('garde',g-29,X,1)
    const h=c-11,k=h<0?-1:h<=GEL?1.5:h-GEL+1.5
    if(k<0)await b.poser('garde',n+8,bx,-1,0,1.1);else await b.poser('hit',Math.min(18,k),bx,-1,0,1.1)
    if(h>=0&&h<=GEL)b.root.position.x=bx+(h%2?.018:-.018)
    fx.forEach(o=>{o.visible=h>=0&&h<GEL+5;const m=o as T.Mesh;if(o.visible&&m.isMesh&&o.position.lengthSq()>.01)o.scale.setScalar(h<2?.72+.16*h:h<GEL?1.04:1.04-.16*(h-GEL))})
    tramer()
  }
  console.log('INFO',style,'triangles',a.triangles+b.triangles,'total',r.info.render.triangles);(window as any).fini=true
})()
