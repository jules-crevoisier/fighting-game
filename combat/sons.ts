// Tous les sons du combat, calculés en code à partir de rien : bruit, résonances, grains, chutes de hauteur.
// Aucun navigateur ici : la même recette tourne dans le jeu (une fois, au chargement) et dans l'outil de contrôle au spectre.
// Chaque son est une pile de couches, comme chez les bruiteurs : claque, corps, masse, craquement, air, lieu.

export const SR=48000
export type Matiere='poing'|'gant'|'glace'|'metal'
export type Force='leger'|'moyen'|'lourd'|'special'|'super'
export type Stereo=[Float32Array,Float32Array]
type S=Float32Array

// ── Outils ─────────────────────────────────────────────────────────────────
type Hasard=()=>number
const hasard=(g:number):Hasard=>()=>{g=(g+0x6D2B79F5)|0;let t=Math.imul(g^(g>>>15),1|g);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296}
const TAU=Math.PI*2,vide=(d:number)=>new Float32Array(Math.ceil(d*SR)),borne=(x:number,a:number,b:number)=>x<a?a:x>b?b:x
const bruit=(d:number,h:Hasard)=>{const x=vide(d);for(let i=0;i<x.length;i++)x[i]=h()*2-1;return x}
/** Montée douce puis chute exponentielle : t est la durée pour perdre 20 dB. */
const chute=(x:S,montee:number,t:number)=>{const k=Math.exp(-2.303/(t*SR)),m=Math.max(1,montee*SR);let g=1;for(let i=0;i<x.length;i++){if(i<m)x[i]*=.5-.5*Math.cos(Math.PI*i/m);else{x[i]*=g;g*=k}}return x}
const forme=(x:S,f:(t:number)=>number)=>{let a=f(0);for(let i=0;i<x.length;i+=32){const b=f((i+32)/SR);for(let j=0;j<32&&i+j<x.length;j++)x[i+j]*=a+(b-a)*j/32;a=b}return x}
type Hauteur=number|((t:number)=>number)
/** Filtre à état variable : la fréquence peut bouger pendant le son. */
const filtre=(x:S,sorte:'bas'|'bande'|'haut',f:Hauteur,q=.7)=>{
  const y=new Float32Array(x.length),k=1/q;let a=0,b=0,g=0,a1=0,a2=0,a3=0
  for(let i=0;i<x.length;i++){
    if(i%16===0&&(i===0||typeof f!=='number')){g=Math.tan(Math.PI*borne(typeof f==='number'?f:f(i/SR),15,SR*.45)/SR);a1=1/(1+g*(g+k));a2=g*a1;a3=g*a2}
    const v3=x[i]-b,v1=a1*a+a2*v3,v2=b+a2*a+a3*v3;a=2*v1-a;b=2*v2-b;y[i]=sorte==='bas'?v2:sorte==='bande'?k*v1:x[i]-k*v1-v2
  }
  return y
}
/** Ramène la crête d'une couche à un niveau connu : le dosage ne dépend plus du hasard. */
const pic=(x:S,v:number)=>{let m=1e-9;for(const a of x)m=Math.max(m,Math.abs(a));const k=v/m;for(let i=0;i<x.length;i++)x[i]*=k;return x}
const sature=(x:S,force:number)=>{const n=Math.tanh(force);for(let i=0;i<x.length;i++)x[i]=Math.tanh(x[i]*force)/n;return x}
/** Masse : une onde grave dont la hauteur s'effondre, vite relayée par un grondement irrégulier. Une onde pure qui dure sonnerait comme une boîte à rythmes.
 *  La saturation lui donne des harmoniques, audibles même sur un petit haut-parleur. */
const masse=(d:number,f0:number,f1:number,glisse:number,t:number,dure=1.5)=>{
  const x=vide(d),h=hasard((f0*31+f1*17+t*1000)|0),r=filtre(filtre(bruit(d,h),'bas',f1*2.1,.9),'bas',f1*3,.7),l=filtre(bruit(d,h),'bas',24,.7);pic(r,1);pic(l,1);let p=0
  const ko=Math.exp(-2.303/(t*.5*SR)),kr=Math.exp(-2.303/(t*SR));let go=1,gr=1
  for(let i=0;i<x.length;i++){const s=i/SR;p+=TAU*(f1*(1+.22*l[i])+(f0-f1)*Math.exp(-s/glisse))/SR;x[i]=(Math.sin(p)*go+r[i]*1.25*gr*Math.min(1,s/.02))*Math.min(1,s/.0012);go*=ko;gr*=kr}
  return sature(x,dure)
}
/** Corps qui résonne : un choc de bruit de quelques millisecondes fait sonner des modes [fréquence, durée, force]. */
const resonne=(d:number,choc:number,modes:readonly (readonly [number,number,number])[],h:Hasard)=>{
  const e=chute(bruit(d,h),.0003,choc),y=vide(d)
  for(const [f0,t,g] of modes){const f=f0*(1+(h()-.5)*.05),r=Math.exp(-2.303/(t*SR)),c=2*r*Math.cos(TAU*f/SR),n=g*Math.sin(TAU*f/SR)*Math.sqrt(1/t)*.02;let a=0,b=0;for(let i=0;i<y.length;i++){const v=e[i]+c*a-r*r*b;b=a;a=v;y[i]+=v*n}}
  return y
}
/** Nuée de petits chocs : os, graviers, éclats de glace, braises. densite est en grains par seconde. */
const grains=(d:number,densite:(t:number)=>number,fMin:number,fMax:number,tMin:number,tMax:number,h:Hasard)=>{
  const x=vide(d);let t=0
  for(;;){t+=-Math.log(1-h()*.9999)/Math.max(20,densite(t));if(t>=d)break;if(densite(t)<=20)continue
    const f=fMin*(fMax/fMin)**h(),dt=tMin*(tMax/tMin)**h(),g=(.15+.85*h()**3)*(h()<.5?-1:1),i0=t*SR|0,n=Math.min(x.length-i0,dt*3*SR|0),k=Math.exp(-2.303/(dt*SR)),c=2*Math.cos(TAU*f/SR);let e=g,a=0,b=-Math.sin(TAU*f/SR)
    for(let i=0;i<n;i++){x[i0+i]+=a*e;e*=k;const s=c*a-b;b=a;a=s}}
  return x
}
/** Air fendu : deux bandes de bruit qui montent avec la vitesse puis retombent, avec le battement du tissu. m : instant du passage. */
const fendu=(d:number,m:number,f0:number,f1:number,q:number,h:Hasard,tissu=.35)=>{
  const v=(t:number)=>t<m?(t/m)**2.2:Math.exp(-(((t-m)/((d-m)*.36))**1.3)),f=(t:number)=>f0+(f1-f0)*v(t),w=bruit(d,h),a=filtre(w,'bande',f,q),b=filtre(w,'bande',t=>f(t)*2.17,q*1.4),lent=pic(filtre(bruit(d,h),'bas',55,.7),1),y=vide(d)
  for(let i=0;i<y.length;i++)y[i]=(a[i]+b[i]*.55)*(1-tissu+tissu*lent[i]*1.6)
  return forme(y,t=>v(t)**1.35)
}

/** Deux oreilles : on y pose des couches, décalées et placées. */
class Pile {
  g:S;d:S
  constructor(public duree:number){this.g=vide(duree);this.d=vide(duree)}
  /** cote : -1 à gauche, 1 à droite. */
  pose(x:S,niveau=1,retard=0,cote=0){
    // Une couche ne s'arrête jamais net : une coupure s'entend comme un clic.
    const z=Math.min(x.length>>2,.09*SR|0);for(let i=0;i<z;i++)x[x.length-1-i]*=(i/z)**1.5
    const o=Math.round(retard*SR),a=niveau*Math.cos((cote+1)*Math.PI/4)*1.414,b=niveau*Math.sin((cote+1)*Math.PI/4)*1.414;for(let i=0,n=Math.min(x.length,this.g.length-o);i<n;i++){this.g[o+i]+=x[i]*a;this.d[o+i]+=x[i]*b}return this}
  /** Couche large : deux tirages différents, un par oreille. */
  large(f:(h:Hasard)=>S,h:Hasard,niveau=1,retard=0){return this.pose(f(h),niveau*.72,retard,-.85).pose(f(h),niveau*.72,retard,.85)}
  /** La ruelle : quelques retours francs sur les murs, puis une traîne courte et sombre. */
  lieu(niveau:number,traine:number,h:Hasard){
    const n=this.g.length,s=new Float32Array(n);for(let i=0;i<n;i++)s[i]=(this.g[i]+this.d[i])*.5
    const e=filtre(filtre(s,'haut',180,.7),'bas',5200,.6)
    for(const c of [this.g,this.d])for(let k=0;k<5;k++){const r=Math.round((.007+.010*k+.006*h())*SR),v=niveau*.55*(.78**k)*(h()<.5?-1:1);for(let i=r;i<n;i++)c[i]+=e[i-r]*v}
    const L=[1187,1493,1871,2309].map(l=>Math.round(l*(.94+.12*h()))),b=L.map(l=>new Float32Array(l)),p=[0,0,0,0],lp=[0,0,0,0],k=L.map(l=>10**(-3*l/(traine*SR)))
    for(let i=0;i<n;i++){const o=[0,0,0,0];for(let j=0;j<4;j++){lp[j]+=.42*(b[j][p[j]]*k[j]-lp[j]);o[j]=lp[j]}const m=(o[0]+o[1]+o[2]+o[3])*.5;for(let j=0;j<4;j++){b[j][p[j]]=e[i]+o[j]-m;p[j]=(p[j]+1)%L[j]}this.g[i]+=(o[0]-o[2])*niveau*.8;this.d[i]+=(o[1]-o[3])*niveau*.8}
    return this
  }
  /** Rapproche le spectre d'un profil visé : part de chaque octave dans le total, en dB, de 57 Hz à 14 kHz. */
  spectre(profil:readonly number[]){
    const bandes=profil.map((_,i)=>{const f=56.5*2**i,l=filtre(this.g,'bande',f,1.41),r=filtre(this.d,'bande',f,1.41);let e=0;for(let k=0;k<l.length;k++)e+=l[k]*l[k]+r[k]*r[k];return {l,r,e}}),t=bandes.reduce((a,b)=>a+b.e,1e-12),v=profil.map(x=>10**(x/10)),tv=v.reduce((a,b)=>a+b,0)
    const n=this.g.length,g=new Float32Array(n),d=new Float32Array(n);bandes.forEach((b,i)=>{const k=borne(Math.sqrt(v[i]/tv/(b.e/t+1e-9)),.18,5.6);for(let j=0;j<n;j++){g[j]+=b.l[j]*k;d[j]+=b.r[j]*k}});this.g=g;this.d=d;return this
  }
  /** Met au volume voulu (force moyenne sur 40 ms, sans l'extrême grave), écrase les crêtes et finit en silence. */
  fin(volume:number,serre=1):Stereo{
    let {g,d}=this;g=filtre(g,'haut',28,.7);d=filtre(d,'haut',28,.7)
    if(serre>1){let m=1e-9;for(let i=0;i<g.length;i++)m=Math.max(m,Math.abs(g[i]),Math.abs(d[i]));for(const c of [g,d])for(let i=0;i<c.length;i++)c[i]=Math.tanh(c[i]/m*serre)}
    const a=filtre(g,'haut',150,.7),b=filtre(d,'haut',150,.7),w=.04*SR;let e=0,m=0;for(let i=0;i<g.length;i++){e+=a[i]*a[i]+b[i]*b[i];if(i>=w)e-=a[i-w]*a[i-w]+b[i-w]*b[i-w];m=Math.max(m,e)}
    const k=10**(volume/20)/Math.sqrt(m/w/2+1e-12),doux=(x:number)=>{const y=Math.abs(x);return y<.7?x:Math.sign(x)*(.7+.27*Math.tanh((y-.7)/.27))}
    let bout=0;for(let i=0;i<g.length;i++){g[i]=doux(g[i]*k);d[i]=doux(d[i]*k);if(Math.abs(g[i])+Math.abs(d[i])>.0015)bout=i}
    const n=Math.min(g.length,bout+480),r:Stereo=[g.slice(0,n),d.slice(0,n)],f=Math.min(n,.03*SR|0);for(const c of r)for(let i=0;i<f;i++)c[n-1-i]*=i/f
    return r
  }
}

// ── Coups ──────────────────────────────────────────────────────────────────
// Repères mesurés sur de vrais jeux de combat : le grave domine et dure 150 à 250 ms, le milieu claque et disparaît en 30 à 60 ms,
// l'aigu laisse une traîne granuleuse de 200 à 300 ms. Un coup n'est jamais une note : rien ne chante, sauf le métal et la glace.
type Dose={d:number,/** masse : hauteur de départ, d'arrivée, durée */m:[number,number,number],claque:number,corps:number,os:number,air:number,tAir:number,sous:number,lieu:number,traine:number,vol:number,serre:number}
const DOSES:Record<Force,Dose>={
  leger:{d:.34,m:[215,68,.10],claque:.95,corps:.75,os:.22,air:.13,tAir:.11,sous:0,lieu:.13,traine:.22,vol:-14,serre:1.4},
  moyen:{d:.48,m:[200,58,.15],claque:1,corps:.85,os:.36,air:.17,tAir:.17,sous:.25,lieu:.16,traine:.30,vol:-12.2,serre:1.7},
  lourd:{d:.72,m:[185,50,.21],claque:1,corps:.95,os:.50,air:.22,tAir:.25,sous:.5,lieu:.20,traine:.42,vol:-10.5,serre:2.1},
  special:{d:1.0,m:[175,45,.28],claque:1,corps:1,os:.55,air:.28,tAir:.36,sous:.7,lieu:.24,traine:.6,vol:-9.6,serre:2.4},
  super:{d:1.3,m:[190,40,.36],claque:1,corps:1,os:.65,air:.30,tAir:.42,sous:.9,lieu:.28,traine:.8,vol:-8.6,serre:2.8},
}
/** Spectres visés par octave, du grave à l'aigu, relevés sur des coups réels puis penchés selon la matière. */
const LEGER=[-12,-10,-9,-8,-9,-9,-9,-10,-14],LOURD=[-9.5,-9,-10,-9.5,-9,-9,-9.5,-10,-15],PENTE:Record<Matiere,number[]>={poing:[0,0,0,0,0,0,0,0,0],gant:[0,1,2,2,1,-1,-3,-5,-7],glace:[-2,-2,-1,0,0,1,3,4,5],metal:[2,2,1,2,2,0,-1,-2,-3]}
const profil=(m:Matiere,r:number)=>LEGER.map((a,i)=>a+(LOURD[i]-a)*Math.min(1,r/2)+PENTE[m][i])
const RANG:Record<Force,number>={leger:0,moyen:1,lourd:2,special:3,super:4}
/** Ce qui sonne sous le coup : chair et os, cuir rembourré, chair saisie par le froid, fer. */
const CORPS:Record<Matiere,readonly (readonly [number,number,number])[]>={
  poing:[[185,.050,1],[310,.040,.9],[505,.030,.75],[820,.022,.55],[1340,.016,.4]],
  gant:[[118,.065,1],[205,.055,1],[335,.040,.8],[560,.024,.45],[930,.014,.25]],
  glace:[[230,.040,.9],[420,.032,.8],[760,.024,.6],[1450,.018,.5],[2300,.014,.4]],
  metal:[[104,.080,1],[176,.070,.9],[295,.055,.8],[480,.040,.6],[840,.026,.4]],
}
const CLAQUE:Record<Matiere,[number,number]>={poing:[2300,.9],gant:[1350,.8],glace:[3300,.9],metal:[1750,.8]}

/** La claque : quatre contacts en quelques millisecondes, comme la peau qui s'écrase. Un seul bruit sonnerait électronique. */
const claque=(m:Matiere,h:Hasard,lourd:number)=>{
  const x=vide(.12),[f,q]=CLAQUE[m];let t=0
  for(let k=0;k<4;k++){const b=chute(bruit(.05,h),.0002,k===3?.020+.012*lourd:.0035),g=[.75,.55,.8,1][k],o=t*SR|0;for(let i=0;i<b.length&&o+i<x.length;i++)x[o+i]+=b[i]*g;t+=.0016+.0026*h()*(1+lourd*.4)}
  const a=filtre(x,'bande',f*(.92+.16*h()),q),b=filtre(x,'haut',m==='gant'?3800:4600,.7);for(let i=0;i<a.length;i++)a[i]=a[i]*1.5+b[i]*(m==='gant'?.22:m==='glace'?.7:.45);return a
}
/** Fer : modes sans rapport simple entre eux, courts. Un gantelet, pas une cloche. */
const FER:readonly (readonly [number,number,number])[]=[[311,.16,.8],[523,.20,1],[887,.17,.9],[1373,.14,.8],[2141,.11,.6],[3307,.08,.45],[4919,.05,.3]]
const eclats=(d:number,n:number,t:number,h:Hasard)=>forme(grains(d,x=>1.5*n*Math.exp(-x/t/1.5),2600,9800,.010,.060,h),x=>Math.exp(-x/t/2))
const braises=(d:number,n:number,t:number,h:Hasard)=>forme(filtre(grains(d,x=>2.5*n*Math.exp(-x/t/2),900,6500,.0006,.004,h),'haut',700,.7),x=>Math.exp(-x/t))
/** Feu : un souffle grave et rauque, brassé irrégulièrement, et des braises. */
const flamme=(d:number,h:Hasard)=>{const a=filtre(bruit(d,h),'bas',620,.6),b=filtre(bruit(d,h),'bande',1500,.6),l=pic(filtre(bruit(d,h),'bas',14,.7),1),r=pic(filtre(bruit(d,h),'bas',38,.7),1),y=vide(d);for(let i=0;i<y.length;i++)y[i]=(a[i]*1.5+b[i]*.7)*(.55+.55*l[i]+.35*r[i]);const c=pic(braises(d,150,9,h),.5);pic(y,1);for(let i=0;i<y.length;i++)y[i]+=c[i];return y}

export const coup=(m:Matiere,force:Force,g:number):Stereo=>{
  const h=hasard(g*7919+RANG[force]*101+m.charCodeAt(0)*13+m.length),D=DOSES[force],r=RANG[force],p=new Pile(D.d),bas=m==='metal'?.82:m==='gant'?.92:m==='glace'?1.12:1
  p.pose(pic(claque(m,h,r/4),D.claque*(m==='gant'?.8:1)))
  p.pose(pic(resonne(.3,.006+.002*r,CORPS[m],h),D.corps))
  p.pose(pic(masse(Math.min(D.d,D.m[2]*2.4),D.m[0]*bas,D.m[1]*bas,.016+.004*r,D.m[2],1.6+r*.3),.95+.06*r),1,.0015)
  // Craquement : ce qui fait mal. Un peu en retard sur la claque.
  p.large(h=>pic(filtre(grains(.2,t=>2600*Math.exp(-t/(.022+.008*r)),650,3800,.0012,.007,h),'bande',1700,.5),D.os),h,1,.004)
  // Traîne d'air granuleuse : large, dans l'aigu, elle dit la force.
  p.large(h=>{const x=chute(filtre(bruit(D.d,h),'haut',2400,.7),.004,D.tAir),l=filtre(bruit(D.d,h),'bas',90,.7);pic(l,1);for(let i=0;i<x.length;i++)x[i]*=.55+.9*Math.abs(l[i]);return pic(x,D.air)},h,1,.006)
  // Matière du choc : le médium reste épais un instant, comme dans les vrais sons, au lieu de laisser le grave tout seul.
  p.large(h=>{const x=chute(filtre(bruit(D.d,h),'bande',t=>380+900*Math.exp(-t/.05),.45),.002,D.tAir*.8),l=pic(filtre(bruit(D.d,h),'bas',60,.7),1);for(let i=0;i<x.length;i++)x[i]*=.6+.8*Math.abs(l[i]);return pic(x,.30+.05*r)},h,1,.003)
  if(D.sous){
    p.pose(pic(chute(filtre(bruit(D.d,h),'bas',t=>75+170*Math.exp(-t/.05),.9),.003,D.m[2]*1.1),D.sous),1,.004)
    // Deuxième choc très serré : le corps derrière le poing.
    p.pose(pic(claque(m,h,1),.34+.1*r),1,.017+.004*r);p.pose(pic(resonne(.25,.012,CORPS[m].map(([f,t,g])=>[f*.72,t*1.4,g] as const),h),.3+.1*r),1,.015+.004*r)
  }
  if(m==='metal')p.pose(pic(resonne(Math.min(D.d,.6),.004,FER,h),.16+.045*r),1,.001,.15)
  if(m==='glace'){p.large(h=>pic(eclats(Math.min(D.d,.7),420+260*r,.04+.03*r,h),.22+.06*r),h,1,.008);p.pose(pic(chute(filtre(bruit(.12,h),'bande',t=>4200+5200*Math.exp(-t/.02),2.2),.002,.045),.34))}
  if((m==='poing'||m==='metal')&&r>=2)p.large(h=>pic(braises(D.d,260+120*r,.10+.05*r,h),.16+.04*r),h,1,.02)
  if(r>=3)p.large(h=>pic(chute(flamme(D.d,h),.02,m==='glace'?.12:.32),m==='glace'?.12:.34),h,1,.012)
  if(force==='super'){p.pose(pic(masse(1.1,120,30,.10,.55,2.4),1),1,.01);p.large(h=>pic(chute(filtre(bruit(1,h),'bande',t=>500+2600*Math.exp(-t/.12),.6),.002,.34),.4),h,1,.004)}
  return p.lieu(D.lieu,D.traine,h).spectre(profil(m,r)).fin(D.vol,D.serre)
}
/** Le corps part après l'arrêt du grand spécial : une détonation, large et longue. */
export const explosion=(m:Matiere,g:number):Stereo=>{
  const h=hasard(g+4001),p=new Pile(2.1)
  p.pose(pic(masse(1.6,150,33,.07,.75,3),1)).pose(pic(chute(filtre(bruit(.5,h),'bande',900,.5),.0005,.07),.9))
  p.large(h=>pic(chute(filtre(bruit(2,h),'bas',t=>160+5200*Math.exp(-t/.16),.6),.002,.62),.9),h);p.large(h=>pic(chute(flamme(2,h),.03,.8),m==='glace'?.18:.55),h,1,.03)
  p.large(h=>pic(grains(1.7,t=>620*Math.exp(-t/.35),180,2400,.003,.02,h),.42),h,1,.05)
  if(m==='glace')p.large(h=>pic(eclats(1.9,900,.42,h),.5),h,1,.02);if(m==='metal')p.pose(pic(resonne(1.2,.01,FER.map(([f,t,g])=>[f*.62,t*3,g] as const),h),.32))
  return p.lieu(.3,1.1,h).spectre([-8,-8,-9,-9,-9,-9,-10,-11,-16].map((a,i)=>a+PENTE[m][i]*.6)).fin(-9,2)
}
/** Blocage : court, mat, sans grave ni craquement, avec un éclat dur au-dessus. On doit savoir sans regarder que ça n'a pas touché. */
export const garde=(lourd:boolean,m:Matiere,g:number):Stereo=>{
  const h=hasard(g*31+m.length*7+(lourd?5:0)),p=new Pile(lourd?.55:.32)
  p.pose(pic(resonne(.2,.004,[[340,.028,.8],[560,.026,1],[910,.020,.8],[1480,.014,.5]],h),1)).pose(pic(filtre(chute(bruit(.08,h),.0003,.014),'bande',1150,.8),.7)).pose(pic(masse(.2,240,lourd?88:120,.012,lourd?.10:.055,1.4),lourd?.85:.55))
  p.pose(pic(resonne(.3,.002,[[2090,.045,.8],[3170,.055,1],[4730,.040,.7],[7100,.025,.4]],h),lourd?.30:.24),1,.001)
  if(m==='metal')p.pose(pic(resonne(.3,.003,FER,h),.28));if(m==='glace')p.large(h=>pic(eclats(.25,500,.04,h),.2),h)
  if(lourd)p.large(h=>pic(frotte(.4,.16,h),.24),h,1,.03)
  return p.lieu(.12,.25,h).fin(lourd?-13:-15.5,1.5)
}
/** Semelle qui glisse sur le bitume. */
const frotte=(d:number,t:number,h:Hasard)=>{const a=chute(filtre(bruit(d,h),'bande',2700,.6),.012,t),b=forme(grains(d,()=>1100,1500,7000,.0006,.003,h),x=>Math.exp(-x/t));pic(a,.7);pic(b,.8);for(let i=0;i<a.length;i++)a[i]+=b[i]??0;return a}
const etoffe=(d:number,t:number,h:Hasard)=>{const a=filtre(bruit(d,h),'bande',1900,.5),l=pic(filtre(bruit(d,h),'bas',26,.8),1);for(let i=0;i<a.length;i++)a[i]*=Math.abs(l[i])**1.4;return chute(a,.01,t)}

/** Instant du passage dans chaque souffle : le jeu le cale juste avant l'impact. */
export const PASSAGE={leger:.065,moyen:.10,lourd:.15,special:.21} as const
export type Elan=keyof typeof PASSAGE
export const souffle=(m:Matiere,e:Elan,g:number):Stereo=>{
  const h=hasard(g*53+m.charCodeAt(1)*3+e.length),r={leger:0,moyen:1,lourd:2,special:3}[e],a=PASSAGE[e],d=a*2.3+.06,p=new Pile(d+.1),k=m==='metal'?.58:m==='gant'?.82:m==='glace'?1.45:1,haut=[2500,2050,1550,1350][r]*k
  p.large(h=>pic(fendu(d,a,haut*.22,haut,m==='glace'?1.9:1.15,h,.3+.08*r),1),h);if(r)p.pose(pic(fendu(d,a*1.05,90*k,340*k,.8,h,.2),.25+.18*r))
  if(m==='glace')p.pose(pic(fendu(d,a,2600,7400,3.5,h,.1),.4));if(r===3)p.large(h=>pic(forme(m==='glace'?eclats(d,500,.3,h):flamme(d,h),t=>Math.min(1,(t/a)**2)*Math.exp(-Math.max(0,t-a)/.08)),.4),h)
  return p.fin([-25,-22.5,-19.5,-17.5][r])
}

// ── Corps et sol ───────────────────────────────────────────────────────────
export type Poids='vif'|'normal'|'lourd'
export const pas=(p0:Poids,course:boolean,g:number):Stereo=>{
  const h=hasard(g*97+p0.length*11+(course?3:0)),p=new Pile(.24),l=p0==='lourd',k=l?.62:p0==='vif'?1.25:1
  // Talon, puis pointe : deux contacts, sinon on entend un clic.
  p.pose(pic(resonne(.1,.003,[[170*k,.022,1],[330*k,.016,.8],[720*k,.010,.5],[1500*k,.006,.25]],h),.9)).pose(pic(resonne(.08,.003,[[260*k,.014,.8],[610*k,.010,.7],[1900*k,.006,.4]],h),course?.6:.4),1,(course?.018:.034)+.008*h())
  p.pose(pic(masse(.14,l?120:150,l?52:78,.01,l?.09:.045,1.3),l?1:.55));p.large(h=>pic(frotte(.14,course?.045:.03,h),l?.22:.3),h,1,.008)
  return p.lieu(.1,.2,h).fin((course?-24:-28)+(l?4:p0==='vif'?-2:0))
}
const dash=(g:number,arriere:boolean):Stereo=>{const h=hasard(g),p=new Pile(.42);p.large(h=>pic(fendu(.36,arriere?.09:.075,260,arriere?1250:1800,.9,h,.45),1),h,.9,.01).pose(pic(masse(.12,150,70,.012,.05),.7)).large(h=>pic(frotte(.2,arriere?.10:.06,h),.5),h);return p.lieu(.1,.2,h).fin(-20.5)}
const bondAir=(g:number):Stereo=>{const h=hasard(g),p=new Pile(.42);p.large(h=>pic(fendu(.36,.05,500,3100,1.1,h,.25),1),h).pose(pic(chute(filtre(bruit(.12,h),'bas',480,.8),.002,.05),.8));return p.fin(-19.5)}
const saut=(g:number,fort:number):Stereo=>{
  const h=hasard(g),p=new Pile(.4+.35*fort);p.pose(pic(masse(.18,150,62,.014,.06+.07*fort),.8)).large(h=>pic(fendu(.3+.25*fort,.07+.03*fort,220,1200+900*fort,.8,h,.6),.8),h,1,.012).large(h=>pic(frotte(.12,.04,h),.4),h)
  if(fort>.5){p.large(h=>pic(chute(filtre(bruit(.5,h),'bas',t=>200+2600*Math.exp(-t/.06),.7),.002,.18),.9),h);p.large(h=>pic(grains(.5,t=>420*Math.exp(-t/.1),500,3500,.002,.01,h),.25),h,1,.03)}
  return p.lieu(.1+.08*fort,.25+.2*fort,h).fin(-22+6*fort)
}
/** Deuxième saut en l'air : pas de sol sous le pied, une détente d'air comprimé. */
const sautAir=(g:number):Stereo=>{const h=hasard(g),p=new Pile(.36);p.pose(pic(masse(.16,320,120,.02,.05,1.2),.6)).large(h=>pic(chute(filtre(bruit(.3,h),'bande',t=>700+2400*Math.min(1,t/.07),.9),.004,.09),1),h);return p.fin(-20.5)}
const reception=(g:number):Stereo=>{const h=hasard(g),p=new Pile(.34);for(const [t,v] of [[0,1],[.021+.01*h(),.75]] as const)p.pose(pic(resonne(.12,.004,[[125,.035,1],[240,.026,.8],[520,.016,.5]],h),v),1,t,t?.25:-.25);p.pose(pic(masse(.2,130,55,.014,.08),.9)).large(h=>pic(frotte(.18,.05,h),.35),h,1,.01).pose(pic(etoffe(.25,.10,h),.22));return p.lieu(.14,.25,h).fin(-20)}
/** Corps qui tombe : épaule, bassin, puis jambes. */
const tombe=(g:number):Stereo=>{
  const h=hasard(g),p=new Pile(.95);for(const [t,v,k,c] of [[0,1,1,-.2],[.058,.8,.85,.15],[.135,.42,1.4,.35],[.19,.25,1.7,-.3]] as const){const r=t+h()*.012*(t?1:0);p.pose(pic(resonne(.22,.009,[[92*k,.06,1],[160*k,.05,.9],[285*k,.034,.6],[540*k,.02,.35]],h),v),1,r,c);p.pose(pic(filtre(chute(bruit(.08,h),.0005,.018),'bande',1300,.7),v*.4),1,r,c)}
  p.pose(pic(masse(.45,118,42,.022,.19,2),1.1)).large(h=>pic(frotte(.6,.22,h),.32),h,1,.03).large(h=>pic(etoffe(.5,.22,h),.24),h,1,.01);return p.lieu(.22,.45,h).spectre([-8,-7,-8,-9,-11,-12,-14,-17,-23]).fin(-13.5,1.5)
}
/** Le marteau : le sol cède. */
const marteau=(g:number):Stereo=>{
  const h=hasard(g),p=new Pile(1.9);p.pose(pic(masse(1.3,135,34,.045,.5,2.8),1.1)).pose(pic(chute(filtre(bruit(.3,h),'bande',650,.5),.0004,.05),1)).pose(pic(resonne(.5,.02,[[84,.14,1],[147,.12,1],[263,.08,.7],[431,.05,.5]],h),.9))
  p.large(h=>pic(chute(filtre(bruit(1.5,h),'bas',t=>130+3000*Math.exp(-t/.09),.6),.002,.42),.8),h).large(h=>pic(grains(1.7,t=>(t<.03?0:760)*Math.exp(-t/.33),160,3200,.002,.016,h),.6),h).large(h=>pic(grains(1.7,t=>90*Math.exp(-t/.6),420,1500,.008,.03,h),.3),h,1,.12)
  return p.lieu(.28,.9,h).spectre([-7.5,-7,-8,-9,-9,-10,-11,-14,-19]).fin(-9.8,2)
}
/** Dos contre le mur : un choc creux, la tôle du rideau qui tremble, un peu d'enduit qui tombe. */
const mur=(g:number):Stereo=>{
  const h=hasard(g),p=new Pile(1.1);p.pose(pic(resonne(.3,.008,[[108,.07,1],[187,.055,.9],[322,.04,.6],[610,.022,.4]],h),1)).pose(pic(filtre(chute(bruit(.1,h),.0004,.022),'bande',1500,.7),.7)).pose(pic(masse(.4,135,48,.02,.15,2),1))
  for(let k=0;k<7;k++)p.pose(pic(resonne(.16,.006,[[418,.05,1],[733,.045,.8],[1210,.035,.7],[2370,.02,.4]],h),.30*.72**k),1,.028+k*(.030+.004*h()),k%2?.4:-.4)
  p.large(h=>pic(forme(grains(.9,t=>380*Math.exp(-t/.25),600,3800,.001,.008,h),t=>Math.exp(-t/.35)),.28),h,1,.06);return p.lieu(.24,.5,h).spectre([-9,-7,-8,-8,-9,-10,-12,-15,-21]).fin(-12.5,1.6)
}
/** Rattrapage en l'air : une vrille de tissu, puis un claquement d'air net. On doit entendre qu'elle est de nouveau libre. */
const reprise=(g:number):Stereo=>{const h=hasard(g),p=new Pile(.42);p.large(h=>pic(fendu(.3,.09,420,2700,1,h,.7),.8),h).pose(pic(chute(filtre(bruit(.1,h),'bande',1500,.8),.0006,.022),.7),1,.09).pose(pic(masse(.14,300,130,.015,.045,1.2),.5),1,.09);return p.fin(-19)}
const releve=(g:number):Stereo=>{const h=hasard(g),p=new Pile(.42);p.large(h=>pic(etoffe(.36,.2,h),1),h).large(h=>pic(frotte(.2,.05,h),.5),h,1,.09);return p.fin(-28)}

// ── Moments ────────────────────────────────────────────────────────────────
/** Montée du grand spécial : 0,7 s jusqu'à l'impact. L'énergie s'allume, gonfle, puis se tait juste avant le coup. */
export const charge=(m:Matiere):Stereo=>{
  const h=hasard(911+m.length),d=.98,p=new Pile(d),monte=(t:number)=>t<.62?.25+.75*(t/.62)**1.6:Math.max(0,1-(t-.62)/.09)
  // Allumage.
  p.pose(pic(masse(.4,m==='glace'?230:170,48,.03,.16,2),.95)).pose(pic(chute(filtre(bruit(.2,h),'bande',m==='glace'?4200:1100,.6),.001,.05),.6))
  if(m==='glace'){p.large(h=>pic(forme(grains(d,t=>t<.7?120+2100*(t/.62)**2:0,1900,8800,.006,.05,h),monte),.75),h);p.large(h=>pic(forme(filtre(bruit(d,h),'bande',t=>500+2600*t/.62,2.4),monte),.42),h)}
  else p.large(h=>pic(forme(flamme(d,h),monte),.8),h)
  // Tension : trois voix presque accordées, sous un filtre qui s'ouvre. Loin derrière le bruit.
  for(const [k,c] of [[1,-.5],[1.007,.5],[1.498,0]] as const){const x=vide(d);let a=0;for(let i=0;i<x.length;i++){a+=(m==='glace'?104:m==='metal'?58:78)*k*(1+.55*(i/SR/.62)**2)/SR;x[i]=(a%1)*2-1}p.pose(pic(forme(filtre(x,'bas',t=>180+2300*(t/.62)**2,1.1),monte),.17),1,0,c)}
  p.pose(pic(forme(filtre(bruit(d,h),'bas',95,1.2),monte),.6));if(m==='metal')p.pose(pic(forme(resonne(d,.25,FER.map(([f,t,g])=>[f*.5,t*2,g] as const),h),t=>Math.exp(-t/.4)),.3))
  return p.lieu(.12,.35,h).fin(-13.5,1.5)
}
/** Départ d'un coup spécial sans jauge : l'énergie s'allume d'un coup sec. */
const allume=(m:Matiere):Stereo=>{const h=hasard(77+m.length),p=new Pile(.5);p.pose(pic(masse(.25,260,75,.025,.09,1.6),.7));p.large(h=>pic(chute(m==='glace'?eclats(.4,900,.09,h):flamme(.4,h),.012,.18),.9),h);p.large(h=>pic(fendu(.4,.1,300,m==='glace'?4200:1700,.8,h,.3),.7),h);return p.fin(-19)}
const ko=():Stereo=>{
  const h=hasard(5),p=new Pile(3);p.pose(pic(claque('poing',h,1),1)).pose(pic(masse(2.4,170,29,.16,1.1,3),1.15)).pose(pic(resonne(.4,.02,CORPS.gant,h),1)).large(h=>pic(chute(filtre(bruit(2.6,h),'bas',t=>110+6500*Math.exp(-t/.2),.6),.002,.8),.85),h)
  for(const [t,v] of [[.24,.34],[.48,.20],[.72,.11]] as const)p.pose(pic(resonne(.35,.02,CORPS.metal,h),v),1,t,t===.48?-.5:.5).pose(pic(masse(.4,140,42,.03,.16,2),v),1,t)
  p.large(h=>pic(grains(2,t=>330*Math.exp(-t/.4),300,3500,.002,.02,h),.3),h,1,.05);return p.lieu(.34,1.5,h).spectre([-8,-8,-9,-9,-9,-10,-11,-13,-18]).fin(-8.6,2)
}
const tambour=(h:Hasard,k=1)=>{const x=masse(.7,135*k,62*k,.03,.32,1.8),a=resonne(.7,.004,[[98*k,.24,1],[156*k,.18,.8],[208*k,.14,.6],[262*k,.11,.5],[371*k,.07,.3]],h),b=pic(filtre(chute(bruit(.7,h),.0005,.03),'bande',1500,.6),.35);pic(x,.8);pic(a,.6);for(let i=0;i<x.length;i++)x[i]+=(a[i]??0)+(b[i]??0);return x}
const manche=():Stereo=>{const h=hasard(61),p=new Pile(1.2);p.pose(pic(tambour(h,.9),1)).large(h=>pic(fendu(.5,.2,250,2200,.8,h,.2),.3),h);return p.lieu(.3,.9,h).fin(-15,1.4)}
/** « COMBAT ! » : trois coups de grand tambour, le dernier avec un fer frappé. */
const combat=():Stereo=>{const h=hasard(62),p=new Pile(1.7);p.pose(pic(tambour(h,1.12),.55),1,0,-.3).pose(pic(tambour(h,1.12),.65),1,.085,.3).pose(pic(tambour(h,.85),1.1),1,.17).pose(pic(resonne(1.2,.006,FER.map(([f,t,g])=>[f*1.1,t*1.9,g] as const),h),.2),1,.17).large(h=>pic(chute(filtre(bruit(.9,h),'haut',3200,.7),.002,.3),.16),h,1,.17);return p.lieu(.28,.9,h).fin(-11.5,1.8)}
/** La cloche du ring : frappée trois fois, pour la fin du temps. */
const cloche=():Stereo=>{const h=hasard(63),p=new Pile(2.4),M=[[512,.9,.5],[1021,1.1,1],[1034,1.1,.8],[1538,.7,.6],[2387,.5,.55],[3391,.3,.4],[4960,.18,.3]] as const;for(const t of [0,.23,.46])p.pose(pic(resonne(1.9,.0025,M,h),1),1,t).pose(pic(chute(filtre(bruit(.03,h),'haut',3500,.7),.0002,.006),.4),1,t);return p.lieu(.2,.9,h).fin(-15)}
const fin=(gagne:boolean):Stereo=>{
  const h=hasard(gagne?64:65),p=new Pile(2.6)
  if(gagne){for(const [t,k,v] of [[0,1,.7],[.14,1,.6],[.28,1.33,.75],[.5,.8,1.1]] as const)p.pose(pic(tambour(h,k),v),1,t);p.large(h=>pic(chute(filtre(bruit(1.6,h),'haut',2600,.7),.003,.6),.28),h,1,.5).pose(pic(masse(1.6,120,38,.05,.7,2),.9),1,.5).pose(pic(resonne(1.8,.006,FER.map(([f,t,g])=>[f*.9,t*5,g] as const),h),.24),1,.5)}
  else{for(const [t,k,v] of [[0,.8,1],[.42,.66,.8]] as const)p.pose(pic(tambour(h,k),v),1,t);p.large(h=>pic(chute(filtre(bruit(2,h),'bas',t=>1500*Math.exp(-t/.5)+90,.8),.05,1),.6),h,1,.42)}
  return p.lieu(.3,1.3,h).fin(gagne?-11.5:-14,1.6)
}
const jauge=():Stereo=>{const h=hasard(66),p=new Pile(.9);p.large(h=>pic(fendu(.6,.24,300,3000,1,h,.2),.6),h).pose(pic(masse(.5,90,150,.12,.2,1.8),.7)).pose(pic(resonne(.6,.004,[[880,.22,.7],[1323,.2,.8],[1987,.15,.6],[2954,.1,.4]],h),.4),1,.2).large(h=>pic(braises(.6,300,.15,h),.2),h,1,.2);return p.lieu(.15,.4,h).fin(-19)}

// ── Menus : du bois, du fer et de l'air, jamais des bips ───────────────────
const bouge=(g:number):Stereo=>{const h=hasard(g),p=new Pile(.1);p.pose(pic(resonne(.08,.0015,[[1250,.010,1],[2150,.008,.7],[3900,.005,.5]],h),1)).pose(pic(masse(.05,420,260,.006,.012,1.1),.4));return p.fin(-27)}
const valide=():Stereo=>{const h=hasard(71),p=new Pile(.45);p.pose(pic(claque('poing',h,0),.8)).pose(pic(masse(.25,260,95,.014,.09),.9)).pose(pic(resonne(.35,.003,[[740,.09,.8],[1187,.08,1],[1893,.05,.6]],h),.3)).large(h=>pic(fendu(.3,.05,600,3600,1,h,.1),.28),h);return p.lieu(.14,.3,h).fin(-18,1.3)}
const retour=():Stereo=>{const h=hasard(72),p=new Pile(.3);p.pose(pic(resonne(.12,.003,[[420,.022,1],[760,.016,.6],[1500,.008,.3]],h),.8)).large(h=>pic(chute(filtre(bruit(.24,h),'bande',t=>2600*Math.exp(-t/.07)+300,1),.006,.09),.7),h);return p.lieu(.08,.2,h).fin(-22.5)}
/** Combattant verrouillé : une culasse, puis un poids qui tombe. */
const choisi=():Stereo=>{const h=hasard(73),p=new Pile(1);p.pose(pic(resonne(.25,.003,FER.map(([f,t,g])=>[f*1.5,t*.5,g] as const),h),.45)).pose(pic(claque('metal',h,1),.9),1,.055).pose(pic(masse(.7,170,46,.028,.26,2.2),1.1),1,.055).pose(pic(resonne(.5,.006,FER,h),.35),1,.055).large(h=>pic(chute(filtre(bruit(.6,h),'haut',2500,.7),.002,.16),.2),h,1,.06);return p.lieu(.24,.6,h).fin(-13,1.8)}
/** Face à face : deux élans, un de chaque côté, le choc à 0,42 s, puis la ruelle gronde. */
const versus=():Stereo=>{
  const h=hasard(74),p=new Pile(2.4);p.pose(pic(fendu(.62,.4,120,1900,.9,h,.2),.6),1,0,-.9).pose(pic(fendu(.62,.4,140,2200,.9,h,.2),.6),1,.015,.9)
  p.pose(pic(claque('metal',h,1),1),1,.42).pose(pic(masse(1.7,160,34,.06,.75,2.8),1.15),1,.42).pose(pic(resonne(1.2,.008,FER.map(([f,t,g])=>[f*.8,t*3,g] as const),h),.3),1,.42).large(h=>pic(chute(filtre(bruit(1.8,h),'bas',t=>140+5200*Math.exp(-t/.13),.6),.002,.6),.75),h,1,.42).large(h=>pic(braises(1.6,260,.4,h),.2),h,1,.5)
  return p.lieu(.3,1.2,h).fin(-10.5,2)
}
const titre=():Stereo=>{const h=hasard(75),p=new Pile(2.2);p.pose(pic(tambour(h,.8),1.1)).pose(pic(claque('poing',h,1),.8)).pose(pic(masse(1.5,150,36,.05,.65,2.4),1)).large(h=>pic(chute(filtre(bruit(1.8,h),'bas',t=>180+7000*Math.exp(-t/.25),.6),.002,.6),.6),h).large(h=>pic(chute(flamme(1.6,h),.05,.7),.4),h,1,.04);return p.lieu(.32,1.3,h).fin(-10.5,2)}

// ── Catalogue ──────────────────────────────────────────────────────────────
const MATIERES:Matiere[]=['poing','gant','glace','metal'],serie=(n:number,f:(g:number)=>Stereo)=>Array.from({length:n},(_,i)=>()=>f(i+1))
/** Chaque nom donne ses variantes : jamais deux fois de suite le même tirage. */
export const catalogue=():Record<string,(()=>Stereo)[]>=>{
  const C:Record<string,(()=>Stereo)[]>={}
  C.bouge=serie(3,bouge);C.valide=[valide];C.retour=[retour];C.choisi=[choisi];C.versus=[versus];C.titre=[titre]
  for(const m of MATIERES){
    for(const f of ['leger','moyen','lourd'] as const)C[`coup ${m} ${f}`]=serie(f==='lourd'?3:4,g=>coup(m,f,g))
    C[`coup ${m} special`]=serie(2,g=>coup(m,'special',g));C[`coup ${m} super`]=[()=>coup(m,'super',1)];C[`explosion ${m}`]=[()=>explosion(m,1)];C[`charge ${m}`]=[()=>charge(m)];C[`allume ${m}`]=[()=>allume(m)]
    for(const e of ['leger','moyen','lourd','special'] as const)C[`souffle ${m} ${e}`]=serie(e==='special'?1:3,g=>souffle(m,e,g))
    C[`garde ${m} legere`]=serie(3,g=>garde(false,m,g));C[`garde ${m} lourde`]=serie(2,g=>garde(true,m,g))
  }
  for(const p of ['vif','normal','lourd'] as const){C[`pas ${p}`]=serie(4,g=>pas(p,false,g));C[`course ${p}`]=serie(4,g=>pas(p,true,g))}
  C.dash=serie(2,g=>dash(g+200,false));C.bond=serie(2,g=>dash(g+210,true));C['dash air']=serie(2,g=>bondAir(g+220));C.saut=serie(2,g=>saut(g+230,0));C['super saut']=[()=>saut(240,1)];C['double saut']=serie(2,g=>sautAir(g+250));C.reception=serie(3,g=>reception(g+260))
  C.chute=serie(3,g=>tombe(g+270));C.marteau=[()=>marteau(280)];C.releve=serie(2,g=>releve(g+290));C.mur=serie(2,g=>mur(g+300));C.reprise=serie(2,g=>reprise(g+310))
  C.manche=[manche];C.combat=[combat];C.temps=[cloche];C.ko=[ko];C.gagne=[()=>fin(true)];C.perdu=[()=>fin(false)];C.jauge=[jauge]
  return C
}
