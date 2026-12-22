// Style SVG : rien n'est en 3D à l'écran. Les os du geste 3D sont projetés à
// plat, puis chaque membre est redessiné en courbes de Bézier.
import * as T from 'three'
import {Combattant} from './combattant'
import {dessinHud,polices} from './hud'
import {hasard} from './outils'

type P=[number,number]
const f1=(n:number)=>n.toFixed(1)
/** Courbe fermée qui passe par tous les points. */
const courbe=(p:P[],t=.5)=>{const n=p.length;let d=`M${f1(p[0][0])} ${f1(p[0][1])}`;for(let i=0;i<n;i++){const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n],e=p[(i+2)%n],k=t/3;d+=`C${f1(b[0]+(c[0]-a[0])*k)} ${f1(b[1]+(c[1]-a[1])*k)} ${f1(c[0]-(e[0]-b[0])*k)} ${f1(c[1]-(e[1]-b[1])*k)} ${f1(c[0])} ${f1(c[1])}`}return d+'Z'}
/** Contour d'un membre : une ligne d'os et une largeur à chaque point. */
const membre=(l:[P,number][],t=.95)=>{
  const g:P[]=[],d:P[]=[]
  l.forEach(([p,r],i)=>{const a=l[Math.max(0,i-1)][0],b=l[Math.min(l.length-1,i+1)][0],x=b[0]-a[0],y=b[1]-a[1],n=Math.hypot(x,y)||1,u=-y/n,v=x/n
    if(i===0)g.push([p[0]-x/n*r*.55,p[1]-y/n*r*.55]);g.push([p[0]+u*r,p[1]+v*r]);d.unshift([p[0]-u*r,p[1]-v*r]);if(i===l.length-1)g.push([p[0]+x/n*r*.55,p[1]+y/n*r*.55])})
  return courbe([...g,...d],t)
}
const L=(a:P,b:P,t:number):P=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
let nid=0
/** Aplat, ombre franche décalée et liseré de lumière, découpés dans la forme. */
const encre=(d:string,c:string,o:string,dx=-7,dy=-6,plus='')=>{const i='c'+nid++;return `<clipPath id="${i}"><path d="${d}"/></clipPath><path d="${d}" fill="${o}"/><g clip-path="url(#${i})"><path d="${d}" fill="${c}" transform="translate(${dx} ${dy})"/>${plus}</g>`}

type Tenue={peau:P2,haut:P2,bas:P2,pied:P2,main:P2,cheveu:P2,acc:P2,noir:string}
type P2=[string,string]
const NAYA:Tenue={peau:['#e9a06f','#b8604f'],haut:['#ff5b3a','#c42f3f'],bas:['#25507a','#143353'],pied:['#fff4dc','#d3b9a4'],main:['#fff4dc','#d8bfa9'],cheveu:['#2a2145','#17122b'],acc:['#ffcf4a','#e8983a'],noir:'#1a1730'}
const BROK:Tenue={peau:['#f2b48c','#c4705f'],haut:['#f2b48c','#c4705f'],bas:['#5a3f7d','#382656'],pied:['#7a4536','#4d2830'],main:['#b9c9d6','#7588a3'],cheveu:['#f0592b','#b8323a'],acc:['#19b3a6','#0f7a7f'],noir:'#241b3a'}

function perso(c:Combattant,proj:(v:T.Vector3)=>P,lui:boolean,sens:number){
  const J=(n:string)=>proj(c.lieu(n)),t=lui?BROK:NAYA,k=lui?1.3:1,z=(n:string)=>c.lieu(n).z,dx=-7
  const e=Math.hypot(...([0,1].map(i=>J('Hips')[i]-J('Neck')[i]) as [number,number]))/118
  const R=(r:number)=>r*e*k
  const jambe=(s:string)=>{
    const h=L(J('Hips'),J(s+'UpLeg'),.75),g=J(s+'Leg'),p=J(s+'Foot'),o=J(s+'ToeBase'),b=J(s+'Toe_End'),bas=L(g,p,lui?.6:.8)
    let S=''
    const u:P=[(b[0]-o[0])*1.6+(b[0]-p[0])*.25,(b[1]-o[1])*1.6+(b[1]-p[1])*.1],n=Math.hypot(...u)||1,x=u[0]/n,y=u[1]/n,rac=Math.min(1,Math.max(.5,n/(48*e))),nx=y,ny=-x,up=(ny<0||(Math.abs(ny)<.2&&nx*sens<0))?1:-1
    const q=(a:number,h_:number):P=>[p[0]+x*a*rac*e*k+nx*up*h_*e*k,p[1]+y*a*rac*e*k+ny*up*h_*e*k]
    // Tige puis chaussure et semelle.
    S+=encre(membre([[L(g,p,lui?.5:.66),R(lui?17:9.5)],[p,R(lui?12:9)]]),lui?t.pied[0]:t.peau[0],lui?t.pied[1]:t.peau[1])
    if(!lui)S+=encre(membre([[L(g,p,.84),R(12)],[p,R(11)]]),t.pied[0],t.pied[1])
    const sh=courbe([q(-18,-24),q(-19,-6),q(-11,12),q(9,11),q(26,-5),q(46,-11),q(56,-20),q(50,-26)],.8)
    S+=encre(sh,t.pied[0],t.pied[1],dx,-5,`<path d="${courbe([q(30,4),q(32,-14),q(44,-22),q(68,-24),q(68,4)],.6)}" fill="${lui?t.main[0]:t.haut[0]}"/>`)
    S+=`<path d="${courbe([q(-22,-21),q(-21,-30),q(52,-30),q(60,-21),q(48,-21)],.45)}" fill="${t.noir}"/>`
    S+=encre(membre([[h,R(28)],[L(h,g,.35),R(31)],[L(h,g,.72),R(27)],[g,R(24)],[L(g,bas,.5),R(27)],[bas,R(lui?21:19)]]),t.bas[0],t.bas[1],dx,-5)
    S+=`<path d="${membre([[L(g,bas,.93),R(lui?22:19)],[L(g,bas,1.06),R(lui?20:17)]])}" fill="${lui?t.noir:t.acc[0]}"/>`
    // Plis : deux traits, pas plus.
    const pl=L(h,g,.86);S+=`<path d="M${f1(pl[0]-R(12))} ${f1(pl[1]-R(3))}q${f1(R(10))} ${f1(R(9))} ${f1(R(22))} ${f1(R(3))}M${f1(pl[0]-R(8))} ${f1(pl[1]+R(10))}q${f1(R(8))} ${f1(R(5))} ${f1(R(17))} 0" stroke="${t.bas[1]}" stroke-width="${f1(3*e)}" fill="none" stroke-linecap="round"/>`
    if(lui)S+=encre(courbe([[g[0]-R(12),g[1]-R(12)],[g[0]+R(12),g[1]-R(12)],[g[0]+R(15),g[1]+R(4)],[g[0],g[1]+R(16)],[g[0]-R(15),g[1]+R(4)]],.4),t.main[0],t.main[1])
    return S
  }
  const bras=(s:string)=>{
    const a=J(s+'Arm'),b=J(s+'ForeArm'),m=J(s+'Hand'),v=J(s+'HandMiddle1');let S=''
    const w=lui?1.28:1
    S+=encre(membre([[a,R(17*w)],[L(a,b,.45),R(16*w)],[b,R(11.5*w)],[L(b,m,.32),R(13.5*w)],[m,R(8.5*w)]]),t.peau[0],t.peau[1],dx,-5)
    if(lui){S+=encre(membre([[L(b,m,.25),R(20)],[L(b,m,.6),R(21)],[L(b,m,1),R(15)]],.7),t.main[0],t.main[1]);S+=`<path d="${membre([[L(b,m,.24),R(20)],[L(b,m,.3),R(20.5)]],.5)}" fill="${t.acc[0]}"/>`
      S+=encre(membre([[L(a,b,-.1),R(20)],[L(a,b,.06),R(24)],[L(a,b,.24),R(21)]],1),t.acc[0],t.acc[1])}
    else{S+=encre(membre([[a,R(20)],[L(a,b,.4),R(20)],[L(a,b,.68),R(17)]],.9),t.haut[0],t.haut[1],dx,-5);S+=`<path d="${membre([[L(a,b,.64),R(18)],[L(a,b,.77),R(17)]],.5)}" fill="${t.noir}"/>`
      S+=encre(membre([[L(b,m,.5),R(11)],[m,R(9)]],.7),t.main[0],t.main[1]);for(const q of [.58,.74,.9]){const p=L(b,m,q);S+=`<path d="M${f1(p[0]-R(9))} ${f1(p[1]-R(3))}L${f1(p[0]+R(9))} ${f1(p[1]+R(3))}" stroke="${t.main[1]}" stroke-width="${f1(2.4*e)}"/>`}}
    // Poing : bloc, quatre doigts repliés, pouce.
    const an=Math.atan2(v[1]-m[1],v[0]-m[0])*180/Math.PI,g=(lui?.36:.27)*e*k*1.08,cl='f'+nid++,F=sens>0?1:-1
    S+=`<g transform="translate(${f1(L(m,v,.5)[0])} ${f1(L(m,v,.5)[1])}) rotate(${f1(an)}) scale(${f1(g*100)}e-2 ${f1(g*100*F)}e-2)"><clipPath id="${cl}"><path d="M-34 -32Q-10 -46 22 -42Q50 -38 52 -14L50 22Q46 40 20 41L-18 38Q-38 32 -38 0Z"/></clipPath><path d="M-34 -32Q-10 -46 22 -42Q50 -38 52 -14L50 22Q46 40 20 41L-18 38Q-38 32 -38 0Z" fill="${t.main[0]}"/><g clip-path="url(#${cl})"><path d="M-40 20Q10 34 60 12V50H-40Z" fill="${t.main[1]}"/><path d="M20 -44Q14 -20 18 0M20 -22H56M18 0H56M20 20H56" stroke="${t.noir}" stroke-width="5" fill="none" stroke-linecap="round"/></g><path d="M-26 12Q0 -2 26 4Q36 8 33 17Q30 25 14 23Q-6 22 -22 32Z" fill="${t.main[0]}" stroke="${t.noir}" stroke-width="5" stroke-linejoin="round"/></g>`
    return S
  }
  const torse=()=>{
    const h=J('Hips'),s0=J('Spine'),s1=J('Spine1'),s2=J('Spine2'),n=J('Neck'),tt=J('Head');let S=''
    S+=encre(membre([[L(n,tt,-.5),R(13)],[n,R(12)],[tt,R(12)]]),t.peau[1],t.peau[1])
    if(lui){
      S+=encre(membre([[h,R(31)],[s0,R(33)],[s1,R(36)],[s2,R(43)],[L(s2,n,.6),R(37)],[n,R(16)]]),t.peau[0],t.peau[1],-10,-4)
      const u:P=[s2[0]-s1[0],s2[1]-s1[1]],m=Math.hypot(...u),x=u[0]/m,y=u[1]/m,q=(a:number,b:number):string=>`${f1(s2[0]+x*R(a)-y*sens*R(-b))} ${f1(s2[1]+y*R(a)+x*sens*R(-b)*1)}`
      const b_=sens>0?1:-1
      S+=`<g stroke="${t.peau[1]}" stroke-width="${f1(3.4*e)}" fill="none" stroke-linecap="round"><path d="M${q(-6,-4*b_*b_)}Q${q(-13,12)} ${q(-4,30)}M${q(-8,-6)}Q${q(-14,-20)} ${q(-5,-30)}M${q(-14,0)}L${q(-52,2)}M${q(-24,-14)}Q${q(-28,-6)} ${q(-26,0)}Q${q(-28,8)} ${q(-24,16)}M${q(-38,-13)}Q${q(-41,-6)} ${q(-39,1)}Q${q(-41,8)} ${q(-38,15)}"/></g>`
      S+=encre(membre([[L(h,s0,-.35),R(33)],[L(h,s0,.55),R(34)]],.6),t.noir,'#120d22')
      const c=L(h,s0,.15);S+=encre(courbe([[c[0]+sens*R(6),c[1]-R(15)],[c[0]+sens*R(28),c[1]-R(11)],[c[0]+sens*R(31),c[1]+R(5)],[c[0]+sens*R(12),c[1]+R(17)],[c[0]-sens*R(5),c[1]+R(4)]],.5),t.acc[0],t.acc[1])
    }else{
      S+=encre(membre([[h,R(26)],[s0,R(23)],[s1,R(22)],[s2,R(27)],[n,R(12)]]),t.peau[0],t.peau[1],-8,-4)
      S+=encre(membre([[L(h,s0,-.3),R(27)],[L(h,s0,.35),R(26)]],.7),t.bas[0],t.bas[1])
      S+=`<path d="${membre([[L(h,s0,.3),R(26)],[L(h,s0,.85),R(24.5)]],.5)}" fill="${t.acc[0]}"/>`
      const o=L(h,s0,.5);S+=encre(`M${f1(o[0]-R(6))} ${f1(o[1])}q${f1(-R(44))} ${f1(R(8))} ${f1(-R(88))} ${f1(-R(22))}q${f1(R(6))} ${f1(R(18))} ${f1(-R(12))} ${f1(R(26))}q${f1(R(58))} ${f1(R(22))} ${f1(R(108))} ${f1(R(10))}Z`,t.acc[0],t.acc[1],-2,-5)
      S+=encre(membre([[L(s1,s2,.1),R(28)],[s2,R(33)],[L(s2,n,.55),R(29)],[L(s2,n,.95),R(17)]],.85),t.haut[0],t.haut[1],-9,-5)
      S+=`<path d="${membre([[L(s1,s2,.0),R(28)],[L(s1,s2,.28),R(30)]],.5)}" fill="${t.noir}"/>`
      S+=encre(membre([[L(s2,n,.86),R(18)],[L(n,tt,.12),R(19)]],.5),t.acc[0],t.acc[1])
    }
    return S
  }
  const tete=()=>{
    // Dessin de profil, repère de 100 unités, regard vers la droite.
    const a=c.os.find(o=>o.name==='mixamorigHead')!,o=J('Head'),h=J('HeadTop_End'),av=proj(a.localToWorld(new T.Vector3(0,0,.12)))
    const ang=Math.atan2(h[1]-o[1],h[0]-o[0])*180/Math.PI+90,g=e*k*(lui?.56:.62)
    const N=`<g stroke-linejoin="round" stroke-linecap="round">
      <path d="M-34 -70C-78 -122 -150 -120 -196 -76C-226 -46 -236 -4 -272 14C-226 22 -196 4 -178 -16C-184 14 -204 40 -226 52C-172 50 -140 14 -120 -20C-100 -50 -70 -56 -34 -52Z" fill="${t.cheveu[0]}"/><path d="M-196 -76C-226 -46 -236 -4 -272 14C-226 22 -196 4 -178 -16C-160 -44 -120 -74 -60 -66C-110 -92 -160 -90 -196 -76Z" fill="${t.cheveu[1]}"/>
      <path d="M-40 -74L-22 -84L-14 -56L-34 -46Z" fill="${t.acc[0]}"/>
      <path d="M-34 -40C-34 -84 48 -88 50 -34L51 -16L63 6C64 11 60 13 54 13L55 21L51 26L53 32C54 42 46 48 34 48C18 48 2 40 -6 28L-30 24Z" fill="${t.peau[0]}"/>
      <path d="M-6 28C2 40 18 48 34 48C44 48 52 44 53 34C34 40 14 32 8 6L-20 0L-30 24Z" fill="${t.peau[1]}"/>
      <path d="M-14 -8C-26 -14 -30 4 -20 12C-14 17 -8 14 -8 6Z" fill="${t.peau[0]}" stroke="${t.peau[1]}" stroke-width="3"/>
      <path d="M22 -13C28 -22 42 -22 47 -15L45 -5C38 -2 28 -3 22 -13Z" fill="#fff"/><path d="M34 -19C42 -20 45 -16 44 -5C38 -3 34 -5 33 -10Z" fill="${t.noir}"/><path d="M18 -14C26 -26 42 -26 49 -17" stroke="${t.noir}" stroke-width="5" fill="none"/>
      <path d="M20 -31C30 -37 42 -34 50 -27" stroke="${t.cheveu[0]}" stroke-width="6" fill="none"/><path d="M54 26L41 25" stroke="${t.noir}" stroke-width="3.5" fill="none"/>
      <path d="M-44 -30C-54 -92 28 -108 54 -56C60 -42 56 -32 52 -24C46 -36 40 -44 30 -50C32 -38 28 -28 20 -20C18 -34 12 -44 2 -48C6 -28 2 -6 -4 22C-8 30 -14 38 -22 42C-18 22 -20 8 -26 -4C-36 -8 -42 -18 -44 -30Z" fill="${t.cheveu[0]}"/><path d="M-30 -62C-14 -84 22 -86 38 -68C18 -76 -8 -74 -30 -62Z" fill="#574a86"/></g>`
    const B=`<g stroke-linejoin="round" stroke-linecap="round">
      <path d="M-46 -30C-48 -90 50 -92 52 -36L54 -18L68 4C70 11 64 14 58 14L52 30L-6 40L-40 26Z" fill="${t.peau[0]}"/>
      <path d="M-46 -30L-40 26L-6 40L4 10C-18 4 -30 -10 -32 -40C-34 -56 -26 -68 -14 -76C-36 -72 -46 -54 -46 -30Z" fill="${t.peau[1]}"/>
      <path d="M-46 -20C-78 -40 -74 -92 -40 -108C-6 -124 38 -112 54 -78C34 -86 8 -84 -10 -74C-30 -62 -36 -44 -34 -20Z" fill="${t.cheveu[0]}"/><path d="M-46 -20C-78 -40 -74 -92 -40 -108C-58 -80 -52 -50 -34 -20Z" fill="${t.cheveu[1]}"/>
      <path d="M-18 -10C-32 -16 -36 6 -24 14C-16 19 -10 14 -10 6Z" fill="${t.peau[0]}" stroke="${t.peau[1]}" stroke-width="4"/>
      <path d="M24 -13C32 -21 44 -21 49 -15L47 -6C40 -3 30 -5 24 -13Z" fill="#fff"/><path d="M36 -19C44 -19 47 -15 46 -6C40 -4 36 -6 35 -11Z" fill="${t.noir}"/><path d="M20 -25L54 -14L52 -26C42 -34 30 -36 20 -34Z" fill="${t.cheveu[1]}"/>
      <path d="M-14 6C-8 14 8 18 24 16C36 8 56 10 62 20C70 30 64 42 60 50C66 72 52 104 26 118C6 104 -14 84 -18 52Z" fill="${t.cheveu[0]}"/><path d="M-14 6L-18 52C-14 84 6 104 26 118C32 114 38 109 43 103C20 90 2 64 0 16Z" fill="${t.cheveu[1]}"/>
      <path d="M30 24C44 14 62 18 70 32C56 38 44 38 34 34Z" fill="#ff7f45"/><path d="M58 46L42 47" stroke="${t.noir}" stroke-width="4"/><path d="M18 108L34 108L30 124L20 124Z" fill="${t.main[0]}"/></g>`
    return `<g transform="translate(${f1(o[0])} ${f1(o[1])}) rotate(${f1(ang)}) scale(${(g*sens).toFixed(3)} ${g.toFixed(3)}) translate(-2 -52)">${lui?B:N}</g>`
  }
  const loin=(n:string)=>z('Left'+n)<z('Right'+n)?['Left','Right']:['Right','Left']
  const [ba,bb]=loin('Arm'),[ja,jb]=loin('Leg')
  return `<g style="--k:1"><g>${bras(ba)}</g>${jambe(ja)}${torse()}${jambe(jb)}${tete()}${bras(bb)}</g>`
}

function decor(){
  const h=hasard(19);let S=''
  const vague=(y:number,a:number,n:number,k:number)=>{let d=`M-20 ${y}`;for(let i=0;i<n;i++){const w=1320/n;d+=`q${f1(w/4)} ${-a} ${f1(w/2)} 0t${f1(w/2)} 0`}return d+`V720H-20Z`}
  S+=`<defs><linearGradient id="ci" x2="0" y2="1"><stop offset="0" stop-color="#0f5f78"/><stop offset=".55" stop-color="#2ea79a"/><stop offset="1" stop-color="#ffd98a"/></linearGradient></defs><rect width="1280" height="720" fill="url(#ci)"/>`
  S+=`<g transform="translate(700 330)">${[250,205,160].map((r,i)=>`<circle r="${r}" fill="#fff1b8" opacity="${[.18,.28,1][i]}"/>`).join('')}</g>`
  for(const [x,y,s] of [[150,190,1],[1010,170,1.25],[500,130,.7]])S+=`<path transform="translate(${x} ${y}) scale(${s})" d="M-120 20C-120 -4 -90 -10 -76 -4C-70 -36 -20 -44 -4 -18C14 -38 58 -30 60 -4C84 -10 118 0 118 20Z" fill="#fff4dc" opacity=".9"/>`
  S+=`<path d="M-20 420C90 330 170 350 250 300C330 252 400 330 470 350C560 372 620 420 720 410L720 560H-20Z" fill="#1b7a86"/><path d="M640 430C760 380 820 300 930 290C1040 280 1090 360 1300 330V560H640Z" fill="#176a7a"/>`
  S+=`<path d="${vague(446,8,14,0)}" fill="#0f5468"/><path d="M560 452h280M600 466h200M640 480h120M520 494h90M770 492h110" stroke="#fff1b8" stroke-width="5" stroke-linecap="round" opacity=".8"/>`
  // Maisons sur pilotis.
  const m=(x:number,y:number,l:number,H:number,c:string,o:string,t:string)=>{let r=`<path d="M${x} ${y}h${l}v${H}h${-l}Z" fill="${c}"/><path d="M${x+l*.68} ${y}h${l*.32}v${H}h${-l*.32}Z" fill="${o}"/><path d="M${x-18} ${y+4}L${x+l*.5} ${y-l*.36}L${x+l+18} ${y+4}Z" fill="${t}"/><path d="M${x+l*.5} ${y-l*.36}L${x+l+18} ${y+4}H${x+l*.66}Z" fill="#7a1f3d" opacity=".55"/>`;for(let i=0;i<2;i++)r+=`<rect x="${x+l*(.12+i*.4)}" y="${y+H*.2}" width="${l*.2}" height="${H*.3}" rx="4" fill="#ffcf4a"/><path d="M${x+l*(.22+i*.4)} ${y+H*.2}v${H*.3}" stroke="${o}" stroke-width="4"/>`;for(let i=0;i<4;i++)r+=`<path d="M${x+8+i*(l-16)/3} ${y+H}v90" stroke="#0a3346" stroke-width="9"/>`;return r}
  S+=m(20,330,150,110,'#ff8a5c','#d65a52','#c42f3f')+m(196,366,110,80,'#fff0cf','#e3bf9c','#e2603f')+m(978,340,132,104,'#fff0cf','#e3bf9c','#c42f3f')+m(1128,316,170,126,'#ff8a5c','#d65a52','#e2603f')
  // Lampions.
  S+=`<path d="M-20 150Q300 270 640 176T1300 150" stroke="#0a3346" stroke-width="4" fill="none"/>`
  for(let i=0;i<13;i++){const x=20+i*103,t=(x+20)/1320,y=150+(t<.5?4*(t*2)*(1-t*2)*52+26*t*2:26-26*(t-.5)*2-(4*((t-.5)*2)*(1-(t-.5)*2))*36);S+=`<g transform="translate(${x} ${f1(y+4)})"><path d="M0 0v10" stroke="#0a3346" stroke-width="3"/><ellipse cy="30" rx="19" ry="21" fill="${['#ff5b3a','#ffcf4a','#fff4dc'][i%3]}"/><path d="M5 10C22 16 22 46 5 51C12 40 12 20 5 10Z" fill="#7a1f3d" opacity=".3"/><rect x="-8" y="7" width="16" height="5" rx="2" fill="#0a3346"/></g>`}
  // Ponton et public de dos.
  for(let i=0;i<26;i++){const x=-10+i*52+h()*14,y=498+h()*12,c=['#0c4258','#0a3a50','#0e4a60'][i%3];S+=`<path d="M${f1(x-24)} 560C${f1(x-26)} ${f1(y+8)} ${f1(x+26)} ${f1(y+8)} ${f1(x+24)} 560Z" fill="${c}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="14" fill="${c}"/>${h()>.62?`<path d="M${f1(x+16)} ${f1(y+30)}L${f1(x+27)} ${f1(y-26)}" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`:''}`}
  S+=`<rect y="546" width="1280" height="174" fill="#c97a4a"/><path d="M0 546H1280V556H0Z" fill="#f0a566"/>`
  for(let i=-9;i<=9;i++)S+=`<path d="M${640+i*74} 556L${640+i*142} 720" stroke="#9a5038" stroke-width="4"/>`
  for(const y of [588,636])S+=`<path d="M0 ${y}H1280" stroke="#9a5038" stroke-width="2.500" opacity=".45"/>`
  for(const x of [92,1186])S+=`<path d="M${x-13} 470h26v86h-26Z" fill="#7a3f36"/><path d="M${x+3} 470h10v86h-10Z" fill="#4d2830"/><ellipse cx="${x}" cy="470" rx="13" ry="5" fill="#f0a566"/><path d="M${x-15} 500h30M${x-15} 510h30" stroke="#fff4dc" stroke-width="6"/>`
  // Palmes en amorce.
  const pa=(x:number,y:number,s:number,c:string)=>`<g transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})" fill="${c}">${[-20,8,38,70].map(a=>`<path transform="rotate(${a})" d="M0 0C60 -46 150 -46 230 6C190 0 180 14 168 12C160 2 150 16 136 12C128 2 116 16 102 12C92 2 80 14 66 10C50 2 30 10 0 0Z"/>`).join('')}</g>`
  S+=pa(-30,250,1.05,'#0a3346')+pa(1310,240,-1.05,'#0a3346')
  return S
}
function impact(p:P){
  const h=hasard(6)
  const et=(R:number,r:number,n:number,c:string,rot:number,al:()=>number)=>{let d='';for(let i=0;i<n*2;i++){const a=rot+i/n*Math.PI,k=i%2?r*(.8+.4*al()):R*(.55+.6*al());d+=(i?'L':'M')+f1(p[0]+Math.cos(a)*k)+' '+f1(p[1]+Math.sin(a)*k)}return `<path d="${d}Z" fill="${c}"/>`}
  const fond=et(190,50,10,'#c42f3f',.1,hasard(6))+et(168,44,10,'#ff5b3a',.1,hasard(6))+et(128,38,10,'#ffcf4a',.1,hasard(6))+et(78,30,10,'#fff8e6',.1,hasard(6))
  let gouttes='';for(let i=0;i<16;i++){const a=(h()-.5)*2.4,r=130+h()*190,l=14+h()*34,w=4+h()*7;gouttes+=`<path transform="translate(${f1(p[0]+Math.cos(a)*r)} ${f1(p[1]+Math.sin(a)*r)}) rotate(${f1(a*57.3)})" d="M0 0Q${f1(l*.6)} ${f1(-w)} ${f1(l)} 0Q${f1(l*.6)} ${f1(w)} 0 0Z" fill="${['#ffcf4a','#fff8e6','#ff5b3a'][i%3]}"/>`}
  return {fond,avant:et(56,14,8,'#ff5b3a',.4,hasard(5))+et(46,12,8,'#fff8e6',.4,hasard(5))+gouttes}
}
;(async()=>{
  await polices();const q=new URLSearchParams(location.search)
  const cam=new T.PerspectiveCamera(25,16/9,.1,120);cam.position.set(.3,.98,6.1);cam.lookAt(.05,1.1,0)
  const proj=(v:T.Vector3):P=>{const w=v.clone().project(cam);return [(w.x+1)*640,(1-w.y)*360]}
  const al={lisse:0,facettes:true,tete:1,main:1,pied:1,couleurs:{x:'#fff'}},f=(qui:'naya'|'brok')=>Combattant.creer(qui,al,()=>new T.MeshBasicMaterial())
  const [a,b]=await Promise.all([f('naya'),f('brok')]),coup=q.get('coup')??'kick',im=Number(q.get('im')??11),tr:P[][]=[]
  const M=coup==='kick'?['RightToeBase','RightLeg']:coup==='jab'||coup==='hook'?['LeftHand','LeftForeArm']:['RightHand','RightForeArm'];const c0=()=>{cam.updateMatrixWorld();cam.updateProjectionMatrix()};c0()
  await a.poser(coup,im,-.72,1);const p=a.lieu(M[0]);await b.poser('hit',4,0,-1,0,1.1);const b0=b.lieu('Head').x;b.root.position.x=p.x-b0+.34;b.root.updateMatrixWorld(true)
  const cx=(a.root.position.x+b.root.position.x)/2;cam.position.x+=cx;cam.lookAt(.05+cx,1.1,0);c0()
  for(let i=im-7;i<=im;i++){await a.poser(coup,i,-.72,1);tr.push([proj(a.lieu(M[0])),proj(a.lieu(M[1]))])}
  const P0=proj(p),I=impact([P0[0]+(coup==='kick'?4:14),P0[1]]),sol=(c:Combattant,l:number)=>{const g=proj(new T.Vector3(c.lieu('Hips').x+.05,0,0));return `<ellipse cx="${f1(g[0]+18)}" cy="${f1(g[1]+4)}" rx="${l}" ry="13" fill="#7a3a32" opacity=".6"/>`}
  const ext=tr.map(t=>t[0]),int=tr.map(t=>L(t[0],t[1],.55)).reverse(),ruban=`<path d="${courbe([...ext,...int],.9)}" fill="#fff8e6" opacity=".9"/><path d="${courbe([...ext,...tr.map(t=>L(t[0],t[1],.25)).reverse()],.9)}" fill="#ffcf4a"/>`
  const naya=perso(a,proj,false,1),brok=perso(b,proj,true,-1)
  // Vignettes : la tête seule, redessinée depuis la garde.
  await a.poser('garde',0,-.6,1);await b.poser('garde',0,.6,-1,0,1.1)
  const vi=(c:Combattant,l:boolean,s:number)=>{const g=perso(c,proj,l,s),o=proj(c.lieu('Head'));return 'data:image/svg+xml;charset=utf8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${o[0]-(l?142:100)+s*6} ${o[1]-(l?142:92)} ${l?285:200} ${l?190:133}" width="480" height="320">${s<0?`<g transform="translate(${2*o[0]} 0) scale(-1 1)">${g}</g>`:g}</svg>`)}
  const T_=[vi(a,false,1),vi(b,true,-1)]
  const corps=`${decor()}${sol(a,86)}${sol(b,120)}${I.fond}${ruban}${brok}${naya}${I.avant}${q.has('nu')?'':dessinHud('svg',T_)}`
  document.body.style.margin='0';document.body.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" style="width:100vw;height:100vh;display:block">${corps}</svg>`
  await new Promise(f=>setTimeout(f,200));const bx=p.x-b0+.34,T0=10,GEL=9,D=decor(),HU=dessinHud('svg',T_),svg=document.querySelector('svg')!
  ;(window as any).image=async(n:number)=>{
    const c=n-T0,g=c<=11?c:c<=11+GEL?11:c-GEL,h=c-11,k=h<0?-1:h<=GEL?1.5:h-GEL+1.5
    if(g<0)await a.poser('garde',n,-.72,1);else if(g<=29)await a.poser(coup,g,-.72,1);else await a.poser('garde',g-29,-.72,1)
    if(k<0)await b.poser('garde',n+8,bx,-1,0,1.1);else await b.poser('hit',Math.min(18,k),bx,-1,0,1.1)
    if(h>=0&&h<=GEL)b.root.position.x=bx+(h%2?.018:-.018);b.root.updateMatrixWorld(true)
    const v=h>=0&&h<GEL+5,e=h<2?.72+.16*h:h<GEL?1.04:1.04-.16*(h-GEL),z=(x:string)=>v?`<g transform="translate(${P0[0]} ${P0[1]}) scale(${e}) translate(${-P0[0]} ${-P0[1]})">${x}</g>`:''
    svg.innerHTML=D+sol(a,86)+sol(b,120)+z(I.fond)+(v?ruban:'')+perso(b,proj,true,-1)+perso(a,proj,false,1)+z(I.avant)+HU
  }
  console.log('INFO svg',document.querySelectorAll('path').length,'traces',Math.round(corps.length/1024),'Ko');(window as any).fini=true
})()
