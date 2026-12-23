// Les effets de combat, dessinés par le calcul : éclats d'impact, ondes, traînées de membre,
// étincelles, poussière, lignes de vitesse, image d'impact. Tout dépend de l'âge en images : rejouable à l'identique.
import * as T from 'three'
import {PROF,prof,ecran} from '../perso/rendu'
import {RUIT} from './peint'

export type Encres={coeur:string,vif:string,plein:string,bord:string}
export const BRAISE:Encres={coeur:'#fffbe8',vif:'#ffc64a',plein:'#ff3a2e',bord:'#4a0720'}
export const LEGER:Encres={coeur:'#ffffff',vif:'#ffe9a0',plein:'#ff9a3c',bord:'#5a1a1c'}
export const GLACE:Encres={coeur:'#ffffff',vif:'#a8f2ff',plein:'#2f9dff',bord:'#0c1a56'}
const N=(v:number)=>({value:v}),C=(h:string)=>({value:new T.Color(h)}),encres=(e:Encres)=>({c0:C(e.coeur),c1:C(e.vif),c2:C(e.plein),c3:C(e.bord)})
const COUL=`uniform vec3 c0,c1,c2,c3;
// v : profondeur dans la forme, 0 au bord. Quatre encres franches, le coeur déborde de lumière.
vec4 encre(float v){float a=min(fwidth(v),.08)+1e-4;vec3 c=mix(c3,c2*1.25,smoothstep(.07-a,.07+a,v));c=mix(c,c1*1.6,smoothstep(.30-a,.30+a,v));c=mix(c,c0*2.4,smoothstep(.52-a,.52+a,v));return vec4(c,smoothstep(0.,a,v-.004));}`
const FIN=`
#include <colorspace_fragment>
}`
/** Carré commun à tous les effets : ne jamais le libérer avec l'un d'eux. */
export const plan=new T.PlaneGeometry(2,2)
const V=`varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const mat=(f:string,u:Record<string,T.IUniform>,o:Partial<T.ShaderMaterialParameters>={})=>new T.ShaderMaterial({vertexShader:V,fragmentShader:f,uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,...o})

/** Étoile d'impact : des pointes inégales étirées dans le sens du coup, qui se creusent et s'effacent. */
export class Eclat {
  o:T.Mesh;private u
  constructor(e:Encres,private taille:number,private angle:number,graine:number,private vie=11,etire=1){
    this.u={...encres(e),t:N(0),g:N(graine),e:N(etire)}
    this.o=new T.Mesh(plan,mat(`${RUIT}${COUL}uniform float t,g,e;varying vec2 u;
float pointe(float a,float n,float s){float x=a/6.2832*n,i=floor(x),f=abs(fract(x)-.5)*2.;float h=h1(mod(i,n)*7.3+s);return pow(1.-f,1.25)*mix(.30,1.,h*h);}
void main(){vec2 p=u;float r=length(p),a=atan(p.y,p.x)+3.1416;float dir=mix(1.,.45+1.0*pow(abs(cos(a)),3.),e);
  float R=1.-pow(1.-min(1.,t*5.),3.);float l=(.13+.85*max(pointe(a,11.,g),pointe(a+.3,19.,g+3.)*.72))*dir*R;
  float v=(l-r)/max(l,.05)*min(1.,l*2.2);
  // Le creux part du centre et ronge la forme.
  float c=smoothstep(.22,1.,t)*1.05,b=fb(vec2(a*2.2,r*3.)+g);v=min(v,(r-c*(.55+b*.7))*2.2+step(c,.001)*9.);
  gl_FragColor=encre(v);if(gl_FragColor.a<.01)discard;${FIN}`,this.u));this.o.renderOrder=40;(this.o.material as T.Material).depthTest=false;this.o.visible=false
  }
  maj(age:number,k:T.Camera){const t=age/this.vie;this.o.visible=t>=0&&t<1;if(!this.o.visible)return;this.u.t.value=t;this.o.quaternion.copy(k.quaternion);this.o.rotateZ(this.angle);this.o.scale.setScalar(this.taille*(1+.25*t))}
}
/** Fourche : l'éclat d'un coup. Quelques lames effilées qui partent dans le sens du coup,
 *  pleines pendant deux images, puis qui s'amincissent en aiguilles et filent vers la pointe.
 *  lames : [angle, longueur, largeur], longueurs en part de la taille. */
export type Lame=[number,number,number]
export const LEGERE:Lame[]=[[.05,1,.17],[.42,.72,.12],[-.38,.60,.10],[2.7,.22,.09]]
export const FRANCHE:Lame[]=[[.0,1,.15],[.30,.86,.12],[.72,.58,.12],[-.34,.66,.10],[-.9,.34,.09],[2.8,.30,.09]]
export const GRANDE:Lame[]=[[.04,1,.085],[3.10,.92,.085],[1.45,.42,.075],[-1.7,.36,.065],[.55,.50,.06],[-.45,.56,.06],[2.6,.44,.055],[-2.75,.50,.055]]
export class Fourche {
  o:T.Mesh;private u
  constructor(private taille:number,private angle:number,lames:Lame[]=LEGERE,private vie=9,bord='#ff7a1e',milieu='#ffd23c'){
    const l=[...lames];while(l.length<8)l.push([0,0,0]);this.u={L:{value:l.map(x=>new T.Vector3(...x))},t:N(0),b:C(bord),m:C(milieu)}
    this.o=new T.Mesh(plan,mat(`uniform vec3 L[8],b,m;uniform float t;varying vec2 u;
void main(){float v=-9.,f=pow(1.-t,1.7),bl=0.;
  for(int i=0;i<8;i++){if(L[i].y<=0.)continue;vec2 d=vec2(cos(L[i].x),sin(L[i].x));float s=dot(u,d),c=abs(d.x*u.y-d.y*u.x),a=L[i].y*t*t*.62,q=(s-a)/(L[i].y-a);
    // Base ventrue, pointe longue ; la base remonte vers la pointe avec l'âge.
    float w=L[i].z*f*smoothstep(-.10,.16,q)*pow(max(0.,1.-q),1.15);v=max(v,q>-.1&&q<1.?w-c:-9.);bl=max(bl,exp(-max(0.,c-w)*14.)*smoothstep(-.3,.2,q)*smoothstep(1.15,.5,q)*f);}
  // Noeud anguleux au point de contact, jamais rond.
  {float an=atan(u.y,u.x),et=abs(fract(an*1.114+.2)-.5)*2.;v=max(v,(.045+.075*et*et)*f*(1.-smoothstep(0.,.5,t))-length(u));}
  float a=min(fwidth(v),.012)+1e-4,k=smoothstep(-a,a,v);vec3 c=mix(b*1.25,m*1.25,smoothstep(.007-a,.007+a,v));c=mix(c,vec3(1.,.97,.70)*1.25,smoothstep(.022-a,.022+a,v));
  gl_FragColor=vec4(mix(b*1.3,c,k),max(k,bl*.30*step(v,0.)));if(gl_FragColor.a<.01)discard;${FIN}`,this.u));this.o.renderOrder=40;(this.o.material as T.Material).depthTest=false;this.o.visible=false
  }
  maj(age:number,k:T.Camera){this.o.visible=age>=0&&age<this.vie;if(!this.o.visible)return;this.u.t.value=Math.max(0,age-1)/(this.vie-1);this.o.quaternion.copy(k.quaternion);this.o.rotateZ(this.angle);this.o.scale.setScalar(this.taille*(age<1?.86:1+.03*age))}
}
/** Croissant : la trace d'un membre. Une lame figée entre le chemin du poing et l'épaule, qui se défait. */
export class Croissant {
  o:T.Mesh;private u
  /** chemin : du plus ancien au contact. pivot : l'épaule ou la hanche. large : part du rayon couverte. */
  constructor(chemin:T.Vector3[],pivot:T.Vector3,large:number,private tenue:number,private fin:number,graine:number,clair='#fff3dc',vif='#ff5a48',nuit='#2a0a30'){
    const M=64,c=new T.CatmullRomCurve3(chemin,false,'centripetal'),p=new Float32Array(M*6),q=new Float32Array(M*4),I:number[]=[],x=new T.Vector3(),y=new T.Vector3()
    for(let i=0;i<M;i++){const s=i/(M-1),l=large*Math.sin(Math.PI*Math.pow(s,1.5))**.8;c.getPoint(s,x);y.copy(x).lerp(pivot,l);x.lerp(pivot,-.05*Math.sin(Math.PI*s));p.set([x.x,x.y,x.z,y.x,y.y,y.z],i*6);q.set([s,0,s,1],i*4);if(i<M-1)I.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(q,2));g.setIndex(I)
    this.u={a:C(clair),b:C(vif),n:C(nuit),t:N(0),g:N(graine)};this.o=new T.Mesh(g,new T.ShaderMaterial({vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,fragmentShader:`${RUIT}uniform vec3 a,b,n;uniform float t,g;varying vec2 u;
void main(){float s=br(vec2(u.x*3.+g,u.y*16.)),k=br(vec2(u.x*7.-g,u.y*9.+g));float y=u.y+(s-.5)*.22;
  vec3 c=mix(a*1.35,b*1.25,smoothstep(.20,.24,y));c=mix(c,n,smoothstep(.46,.50,y));float o=mix(1.,.62,smoothstep(.46,.5,y));
  float v=(1.-t*1.35)-(1.-u.x)*.55*t-k*t*.9-(u.y*.6)*t;o*=smoothstep(0.,.04,v)*(1.-smoothstep(.80,1.,y))*smoothstep(0.,.10,u.x);gl_FragColor=vec4(c,o);if(o<.01)discard;${FIN}`,uniforms:this.u,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide}));this.o.frustumCulled=false;this.o.renderOrder=30;this.o.visible=false
  }
  maj(age:number){this.o.visible=age>=0&&age<this.tenue+this.fin;if(this.o.visible)this.u.t.value=Math.max(0,age-this.tenue)/this.fin}
}
/** Biseau : la poussière chassée au ras du sol par un départ ou un appui, en longues lames. */
export class Biseau {
  o:T.Mesh;private u
  constructor(private p:T.Vector3,private sens:number,private long:number,graine:number,private vie=20,clair='#e9dcef',sombre='#8f86b8'){
    this.u={a:C(clair),b:C(sombre),t:N(0),g:N(graine)};this.o=new T.Mesh(plan,mat(`${RUIT}uniform vec3 a,b;uniform float t,g;varying vec2 u;
void main(){float x=u.x*.5+.5,y=u.y*.5+.5,e=1.-pow(1.-min(1.,t*2.6),3.),q=br(vec2(x*7.+g,g))*.55+br(vec2(x*17.,g*2.))*.45;
  float h=(.06+.94*(1.-x)*x*2.2)*(.45+.6*q)*smoothstep(0.,.12,x)*(1.-smoothstep(e-.10,e,x));float v=h*(1.-t*.75)-y-t*t*(.2+.6*br(u*4.+g));float w=fwidth(v)+1e-4;gl_FragColor=vec4(mix(b,a,smoothstep(.12,.16,v+(y-.3)*.25)),smoothstep(-w,w,v)*.85*(1.-smoothstep(.6,1.,t)));if(gl_FragColor.a<.01)discard;${FIN}`,this.u));this.o.renderOrder=26;this.o.visible=false
  }
  maj(age:number){const t=age/this.vie;this.o.visible=t>=0&&t<1;if(!this.o.visible)return;this.u.t.value=t;const h=this.long*.10;this.o.scale.set(this.long/2*this.sens,h,1);this.o.position.copy(this.p);this.o.position.x+=this.sens*this.long/2;this.o.position.y+=h}
}
/** Onde : un anneau d'encre vu de biais, perpendiculaire au coup. */
export class Onde {
  o:T.Mesh;private u
  constructor(e:Encres,private r0:number,private r1:number,private vie:number,sens:T.Vector3,graine:number,private epais=.24){
    this.u={...encres(e),t:N(0),g:N(graine),w:N(epais)};this.o=new T.Mesh(plan,mat(`${RUIT}${COUL}uniform float t,g,w;varying vec2 u;
void main(){float r=length(u),a=atan(u.y,u.x),b=fb(vec2(cos(a),sin(a))*3.+g),k=w*(1.-t)*(.55+.9*b);float v=(k-abs(r-(.95-k)))/w*.9;v-=smoothstep(.45,1.,t)*(.2+b)*.6;gl_FragColor=encre(v);if(gl_FragColor.a<.01)discard;${FIN}`,this.u))
    this.o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),sens.clone().normalize());this.o.renderOrder=36;this.o.visible=false
  }
  maj(age:number){const t=age/this.vie;this.o.visible=t>=0&&t<1;if(!this.o.visible)return;this.u.t.value=t;this.o.scale.setScalar(this.r0+(this.r1-this.r0)*(1-(1-t)**3))}
}
/** Traînée d'un poing ou d'un pied : un ruban face caméra qui s'effile et se déchire. */
export class Trainee {
  o:T.Mesh;private g=new T.BufferGeometry();private P:T.Vector3[]=[];private M=72;private u
  constructor(e:Encres,private large:number,private garde=9){
    this.g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.M*6),3));this.g.setAttribute('uv',new T.BufferAttribute(new Float32Array(this.M*4),2));const I:number[]=[];for(let i=0;i<this.M-1;i++)I.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);this.g.setIndex(I)
    this.u={...encres(e),f:N(1),g:N(e.plein.charCodeAt(2))};this.o=new T.Mesh(this.g,new T.ShaderMaterial({vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,fragmentShader:`${RUIT}${COUL}uniform float f,g;varying vec2 u;
void main(){float y=u.y*2.-1.,s=br(vec2(u.x*2.5+g,y*5.))*.6+br(vec2(u.x*5.,y*13.+g))*.4;float v=(1.-abs(y))*(.35+.65*u.x)-(1.-u.x*f)*(.25+s*.85)+.12*u.x;v*=f;gl_FragColor=encre(v*.95);gl_FragColor.a*=.96;if(gl_FragColor.a<.01)discard;${FIN}`,uniforms:this.u,transparent:true,depthWrite:false,side:T.DoubleSide}));this.o.frustumCulled=false;this.o.renderOrder=30
  }
  vider(){this.P=[]}
  /** p=null : le membre ne frappe plus, la traînée se rétracte. */
  maj(p:T.Vector3|null,k:T.Camera){
    if(p){this.P.push(p.clone());if(this.P.length>this.garde)this.P.shift()}else if(this.P.length)this.P.splice(0,Math.min(2,this.P.length))
    this.o.visible=this.P.length>2;if(!this.o.visible)return;const c=new T.CatmullRomCurve3(this.P,false,'centripetal'),a=this.g.getAttribute('position') as T.BufferAttribute,b=this.g.getAttribute('uv') as T.BufferAttribute,x=new T.Vector3(),t=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3()
    let av=new T.Vector3();for(let i=0;i<this.M;i++){const s=i/(this.M-1);c.getPoint(s,x);c.getTangent(s,t);v.subVectors(k.position,x).normalize();w.crossVectors(t,v);if(w.lengthSq()<.02)w.copy(av);w.normalize();if(i&&w.dot(av)<0)w.negate();av=w.clone();const l=this.large*(.25+.75*Math.sqrt(s));a.setXYZ(i*2,x.x+w.x*l,x.y+w.y*l,x.z+w.z*l);a.setXYZ(i*2+1,x.x-w.x*l,x.y-w.y*l,x.z-w.z*l);b.setXY(i*2,s,0);b.setXY(i*2+1,s,1)}
    a.needsUpdate=b.needsUpdate=true;this.u.f.value=p?1:Math.min(1,this.P.length/6)
  }
}
/** Étincelles : des traits qui partent dans le sens du coup, freinent et tombent. */
export class Gerbe {
  o:T.InstancedMesh;private d:{v:T.Vector3,vie:number,l:number,w:number,c:number}[]=[];private m=new T.Matrix4()
  constructor(e:Encres,n:number,private p:T.Vector3,sens:T.Vector3,force:number,graine:number,ouvre=1){
    let s=graine*9301+7;const h=()=>(s=(s*1664525+1013904223)>>>0)/4294967296
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,-.1,.5,0,-.1,-.5,0,.35,0,0],3));g.setIndex([0,2,1,1,2,3])
    this.o=new T.InstancedMesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false}),n);this.o.frustumCulled=false;this.o.renderOrder=42;const K=[e.coeur,e.vif,e.vif,e.plein].map((c,i)=>new T.Color(c).multiplyScalar(i?1.6:2.4))
    for(let i=0;i<n;i++){const v=new T.Vector3(h()-.5,h()-.5,(h()-.5)*.8).normalize().multiplyScalar(ouvre*(.35+h()*.65)).add(sens.clone().multiplyScalar(.35+h()*.9)).multiplyScalar(force*(.35+h()*h()*1.3));this.d.push({v,vie:9+h()*20,l:.05+h()*.10,w:.006+h()*.013,c:0});this.o.setColorAt(i,K[Math.floor(h()*4)])}
  }
  maj(age:number,k:T.Camera){
    this.o.visible=age>=0&&age<32;if(!this.o.visible)return;const x=new T.Vector3(),v=new T.Vector3(),z=new T.Vector3(),y=new T.Vector3()
    this.d.forEach((d,i)=>{const t=age/60,f=7,q=(1-Math.exp(-f*t))/f;x.copy(d.v).multiplyScalar(q).add(this.p);x.y-=2.2*t*t;v.copy(d.v).multiplyScalar(Math.exp(-f*t));v.y-=4.4*t;const a=Math.max(0,1-age/d.vie),n=v.length();v.normalize();z.subVectors(k.position,x).normalize();y.crossVectors(z,v).normalize();z.crossVectors(v,y);const l=a>0?d.l*(.5+n*.35):0,w=d.w*Math.sqrt(a)*2;this.m.makeBasis(v.clone().multiplyScalar(l||1e-5),y.multiplyScalar(w||1e-5),z).setPosition(x);this.o.setMatrixAt(i,this.m)});this.o.instanceMatrix.needsUpdate=true
  }
}
/** Bouffée de poussière en trois tons, qui gonfle puis se troue. */
export class Bouffee {
  o:T.Group=new T.Group();private l:{m:T.Mesh,u:Record<string,T.IUniform>,v:T.Vector3,p:T.Vector3,r:number,d:number}[]=[]
  constructor(p:T.Vector3,n:number,taille:number,graine:number,private vie=30,etale=1,clair='#cfd6ee',moyen='#8d96be',sombre='#4d5384'){
    let s=graine*7919+3;const h=()=>(s=(s*1664525+1013904223)>>>0)/4294967296
    for(let i=0;i<n;i++){const u={a:C(clair),b:C(moyen),c:C(sombre),t:N(0),g:N(h()*50)},m=new T.Mesh(plan,mat(`${RUIT}uniform vec3 a,b,c;uniform float t,g;varying vec2 u;
void main(){float r=length(u),q=fb(u*2.3+g),k=.86-r-(q-.5)*.75;k-=smoothstep(.25,1.,t)*(.25+fb(u*3.5-g)*1.3);float w=fwidth(k)+1e-4;if(k<-w)discard;float l=dot(normalize(vec3(u+vec2(q-.5)*.9,.6)),normalize(vec3(-.5,.75,.4)));
  vec3 o=mix(c,b,smoothstep(.12,.16,l));o=mix(o,a,smoothstep(.62,.66,l));gl_FragColor=vec4(o,smoothstep(-w,w,k)*.93);${FIN}`,u)),x=(h()-.5)*2;m.renderOrder=26;this.o.add(m);this.l.push({m,u,p:p.clone().add(new T.Vector3(x*.05,0,h()*.1)),v:new T.Vector3(x*.75*etale,h()*.22+.05,(h()-.3)*.25),r:taille*(.5+h()*.6),d:h()*3})}
  }
  maj(age:number,k:T.Camera){this.o.visible=age>=0&&age<this.vie+4;if(!this.o.visible)return;for(const b of this.l){const t=Math.max(0,age-b.d)/this.vie,e=1-(1-Math.min(1,t))**3;b.m.visible=t>0&&t<1;b.u.t.value=t;b.m.position.copy(b.p).addScaledVector(b.v,e);const r=b.r*(.35+.65*e);b.m.position.y=Math.max(b.m.position.y,r*.45);b.m.scale.setScalar(r);b.m.quaternion.copy(k.quaternion)}}
}
/** Boule de feu : deux encres vives qui roulent, puis une fumée sombre que le trou central ronge. */
export class Boule {
  o:T.Mesh;private u
  constructor(e:Encres,private p:T.Vector3,private taille:number,private vie:number,graine:number,fumee='#1d4a52'){
    this.u={...encres(e),f:C(fumee),t:N(0),g:N(graine)};this.o=new T.Mesh(plan,mat(`${RUIT}${COUL}uniform float t,g;uniform vec3 f;varying vec2 u;
void main(){float r=length(u),a=atan(u.y,u.x),q=fb(u*2.1+vec2(g,g-t*2.2)),b=fb(u*4.3+vec2(-g,t*1.6)),R=.94*(1.-pow(1.-min(1.,t*4.5),3.));
  // Bord en gros bourrelets, jamais un cercle.
  float v=R*(.80+.34*(q-.5)*2.+.05*sin(a*7.+g))-r,trou=smoothstep(.26,.92,t);v-=trou*(.10+smoothstep(.22,.72,b)*1.5);
  float chaud=1.-smoothstep(.22,.74,t+(b-.5)*.55+r*.22);vec4 o=encre(v*1.25+.10*chaud);float w=fwidth(v)+1e-4;
  float l=(b-.5)*1.5+(q-.5)+u.y*.35-u.x*.2;vec3 s=mix(f*.5,f*1.25,smoothstep(-.06,-.02,l));s=mix(s,f*2.3+.05,smoothstep(.24,.28,l));o.rgb=mix(s,o.rgb,smoothstep(.45,.55,chaud));o.a=smoothstep(-w,w,v)*mix(.94,1.,chaud);gl_FragColor=o;if(o.a<.01)discard;${FIN}`,this.u));this.o.renderOrder=38;this.o.visible=false
  }
  maj(age:number,k:T.Camera){const t=age/this.vie;this.o.visible=t>=0&&t<1;if(!this.o.visible)return;this.u.t.value=t;this.o.quaternion.copy(k.quaternion);this.o.position.copy(this.p);this.o.position.y+=.35*t;this.o.scale.setScalar(this.taille*(1+.18*t))}
}
/** Une charge : grenade ronde cerclée, mèche qui grésille, et au sol un cercle qui dit jusqu'où elle souffle. */
export class Grenade {
  o=new T.Group();private c:T.Mesh;private s:T.Mesh;private u;private v
  constructor(rayon:number,coque='#ffc21e',ombre='#b4560c',fer='#123a44',alerte='#ff3a2e'){
    this.u={a:C(coque),b:C(ombre),f:C(fer),r:C(alerte),k:N(0),tour:N(0),g:N(0)};this.v={c:C(coque),r:C(alerte),k:N(0),t:N(0),vis:N(0)}
    this.c=new T.Mesh(plan,mat(`${RUIT}uniform vec3 a,b,f,r;uniform float k,tour,g;varying vec2 u;
void main(){vec2 p=u*1.9;float c=cos(tour),s=sin(tour);vec2 q=mat2(c,-s,s,c)*p;float R=length(p),w=fwidth(R)+1e-4;
  float l=dot(normalize(vec3(p,sqrt(max(0.,1.-dot(p,p)))+.001)),normalize(vec3(-.5,.75,.5)));vec3 o=mix(b,a,smoothstep(.18,.24,l));o=mix(o,vec3(1.,.97,.8)*1.3,smoothstep(.90,.93,l));
  float e=abs(q.x+.22*sqrt(max(0.,1.-q.y*q.y))*0.);o=mix(o,f*(l>.2?1.6:1.),smoothstep(.25+w,.25-w,e));o=mix(o,f*.35,smoothstep(.82-w,.82+w,R));o=mix(o,r*1.9,k*(R<.82?1.:.4));float al=smoothstep(1.+w,1.-w,R);
  // Goulot et mèche, dans le repère de la grenade.
  float n=max(abs(q.x)-.24,abs(q.y-1.08)-.16);if(al<.5&&n<0.){o=n>-.07?f*.35:f*1.5;al=1.;}
  vec2 z=q-vec2(.06,1.42);float d=length(z),h=.16+.14*h1(floor(g)),y=h-d*(1.+.5*sin(atan(z.y,z.x)*5.+g*9.));if(y>0.&&al<.5){o=mix(vec3(1.,.55,.1),vec3(1.,1.,.8),smoothstep(.02,.12,y))*2.2;al=1.;}
  if(al<.01)discard;gl_FragColor=vec4(o,al);${FIN}`,this.u,{depthTest:true}));this.c.renderOrder=30
    this.s=new T.Mesh(plan,mat(`uniform vec3 c,r;uniform float k,t,vis;varying vec2 u;
void main(){float R=length(u),a=atan(u.y,u.x),w=fwidth(R)+1e-4,b=smoothstep(w,-w,abs(R-.95)-.035)*step(.35,fract(a*1.91+t*.02)),d=smoothstep(w,-w,abs(R-.95*fract(t/18.))-.02)*.6;float o=(b+d+.10*step(R,.95))*vis;if(o<.01)discard;gl_FragColor=vec4(mix(c,r,k)*1.3,min(1.,o));${FIN}`,this.v,{depthTest:true}));this.s.rotation.x=-Math.PI/2;this.s.scale.setScalar(rayon);this.s.renderOrder=12
    this.o.add(this.c,this.s);this.o.visible=false
  }
  /** reste : images avant l'explosion quand elle est posée, sinon null. */
  poser(p:T.Vector3,n:number,tour:number,reste:number|null,k:T.Camera,taille=.125){
    this.o.visible=true;this.c.position.copy(p);this.c.quaternion.copy(k.quaternion);const urgent=reste!==null&&reste<24,b=reste===null?0:Math.floor(reste/(urgent?3:7))%2;this.c.scale.setScalar(taille*1.9*(1+(urgent?.14*b:0)))
    this.u.tour.value=tour;this.u.k.value=b*(urgent?.9:.28);this.u.g.value=Math.floor(n/2);this.s.position.set(p.x,.03,0);this.v.vis.value=reste===null?0:1;this.v.k.value=urgent?1:0;this.v.t.value=n
  }
}
/** Colonne d'énergie horizontale : le corps du coup spécial. */
export class Souffle {
  o:T.Mesh;private u
  constructor(e:Encres,private p:T.Vector3,private sens:number,private long:number,private haut:number,private vie:number,graine:number){
    this.u={...encres(e),t:N(0),g:N(graine)};this.o=new T.Mesh(plan,mat(`${RUIT}${COUL}uniform float t,g;varying vec2 u;
void main(){float x=u.x*.5+.5,y=u.y,av=1.-pow(1.-min(1.,t*3.2),2.6);float q=fb(vec2(x*5.-t*9.,y*2.6+g)),f=fb(vec2(x*2.-t*5.+g,y*1.3));
  // S'ouvre en cône, bout arrondi et déchiré.
  float w=(.16+.72*pow(x,.65))*(1.-smoothstep(av-.22,av,x))*(1.-.35*smoothstep(.5,1.,t));float v=(w*(.72+f*.5)-abs(y))*1.15-(q-.35)*.42*x;v-=smoothstep(.45,1.,t)*(.25+q*1.25);v*=smoothstep(0.,.06,x);gl_FragColor=encre(v);if(gl_FragColor.a<.01)discard;${FIN}`,this.u));this.o.renderOrder=34;this.o.visible=false
  }
  maj(age:number){const t=age/this.vie;this.o.visible=t>=0&&t<1;if(!this.o.visible)return;this.u.t.value=t;this.o.scale.set(this.long/2*this.sens,this.haut/2,1);this.o.position.copy(this.p);this.o.position.x+=this.sens*this.long/2}
}
/** Voile posé sur le décor seul : la rue s'assombrit, les combattants restent en pleine lumière. */
export class Voile {
  o:T.Mesh;u={k:N(0),c:C('#0a0620'),d:C('#ff3b3b'),plein:N(0),g:N(0),prof,ecran}
  constructor(){this.o=new T.Mesh(plan,new T.ShaderMaterial({vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`uniform mat4 projectionMatrix;uniform float k,plein,g;uniform vec3 c,d;${PROF}${RUIT}
void main(){vec2 uv=gl_FragCoord.xy*ecran.zw,p=(uv-vec2(.42,.55))*vec2(1.78,1.);float a=atan(p.y,p.x)*14.,r=length(p),n=br(vec2(a,g)),l=smoothstep(.62,.70,n)*smoothstep(.12,.75,r);
  vec3 z=mix(c,mix(mix(d*1.25,c*.9+d*.16,smoothstep(.05,1.05,r)),d*1.5,l*.5),plein);gl_FragColor=vec4(z,max(k,plein)*libre(uv,40.));${FIN}`,uniforms:this.u,transparent:true,depthWrite:false,depthTest:false}));this.o.frustumCulled=false;this.o.renderOrder=10
    this.o.onBeforeRender=(_r,_s,k)=>{(this.o.material as T.ShaderMaterial).uniforms.projectionMatrix={value:(k as T.PerspectiveCamera).projectionMatrix}}}
}
/** Dernière passe : lueur, lignes de vitesse, éclat blanc, et l'image d'impact en trois encres. */
export class Sortie {
  private a:T.WebGLRenderTarget;private b:T.WebGLRenderTarget;private c:T.WebGLRenderTarget;private s=new T.Scene();private k=new T.OrthographicCamera(-1,1,1,-1,0,1);private q:T.Mesh
  u={img:{value:null as T.Texture|null},lu:{value:null as T.Texture|null},centre:{value:new T.Vector2(.5,.5)},lignes:N(0),graine:N(0),impact:N(0),blanc:N(0),flou:N(0),prof,ecran,as:N(1),P:{value:new T.Matrix4()},encreA:C('#ff2338')};private lum:T.ShaderMaterial;private flou:T.ShaderMaterial;private fin:T.ShaderMaterial
  constructor(private r:T.WebGLRenderer,w:number,h:number){
    const o={type:T.UnsignedInt101111Type,format:T.RGBFormat} as const;this.a=new T.WebGLRenderTarget(w,h,{...o,samples:4});this.b=new T.WebGLRenderTarget(w>>2,h>>2,o);this.c=new T.WebGLRenderTarget(w>>2,h>>2,o);this.u.as.value=w/h
    const v=`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,m=(f:string,u:Record<string,T.IUniform>)=>new T.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false})
    this.lum=m(`uniform sampler2D img;varying vec2 u;void main(){vec3 c=vec3(0.);vec2 p=1./vec2(textureSize(img,0));for(int i=0;i<4;i++)c+=min(texture2D(img,u+p*vec2(i<2?-1.:1.,(i&1)==0?-1.:1.)).rgb,3.);c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.95,1.6,l),1.);}`,{img:N(0) as T.IUniform})
    this.flou=m(`uniform sampler2D img;uniform vec2 d;varying vec2 u;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-10;i<=10;i++){float k=exp(-float(i*i)/36.);c+=texture2D(img,u+d*float(i)).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`,{img:N(0) as T.IUniform,d:{value:new T.Vector2()}})
    this.fin=m(`uniform mat4 P;
#define projectionMatrix P
${PROF}${RUIT}uniform sampler2D img,lu;uniform vec2 centre;uniform float lignes,graine,impact,blanc,flou,as;uniform vec3 encreA;varying vec2 u;
float trait(vec2 p,float n,float g){float a=atan(p.y,p.x)/6.2832*n,i=floor(a),f=abs(fract(a)-.5)*2.,h=h1(mod(i,n)+g*13.7);return h>.45?smoothstep(f*.9-.05,f*.9+.02,(length(p)-mix(.42,.95,h1(i+g*3.1)))*1.3):0.;}
void main(){vec2 p=(u-centre)*vec2(as,1.);vec3 c=vec3(0.);
  if(flou>.001){for(int i=0;i<10;i++)c+=texture2D(img,mix(u,centre,flou*float(i)/10.*smoothstep(.08,.6,length(p)))).rgb;c*=.1;}else c=texture2D(img,u).rgb;
  c+=texture2D(lu,u).rgb*.55;float f=libre(u,40.);
  c=mix(c,vec3(1.,.96,.9)*1.2,lignes*trait(p,90.,graine)*mix(.15,1.,f));
  c*=1.-.32*smoothstep(.45,1.15,length((u-.5)*vec2(as*.62,1.)));c=mix(c,vec3(1.),blanc);
  if(impact>.5){float l=dot(c,vec3(.35,.5,.15)),r=length(p),t=max(trait(p,56.,graine),trait(p*.8,120.,graine+4.));
    vec3 fo=impact<1.5?mix(vec3(.012,.004,.02),encreA,t):mix(vec3(1.),vec3(.012,.004,.02),t),pe=impact<1.5?mix(encreA,vec3(1.),step(.07,l)):mix(vec3(.012,.004,.02),encreA,step(.16,l));
    vec3 z=mix(pe,fo,f);c=mix(z,impact<1.5?vec3(1.):vec3(1.,.95,.9),step(1.05,l));}
  c=min(c,1.);gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)),1.);}`,this.u)
    this.q=new T.Mesh(new T.PlaneGeometry(2,2),this.fin);this.q.frustumCulled=false;this.s.add(this.q)
  }
  /** Change de taille sans rien recompiler. */
  tailler(w:number,h:number,lissage=4){if(this.a.samples!==lissage){this.a.dispose();this.a.samples=lissage}this.a.setSize(w,h);this.b.setSize(w>>2,h>>2);this.c.setSize(w>>2,h>>2);this.u.as.value=w/h}
  private passe(m:T.ShaderMaterial,c:T.WebGLRenderTarget|null){this.q.material=m;this.r.setRenderTarget(c);this.r.render(this.s,this.k)}
  dessiner(s:T.Scene,k:T.PerspectiveCamera){
    const r=this.r;r.setRenderTarget(this.a);r.clear();r.render(s,k);this.lum.uniforms.img.value=this.a.texture;this.passe(this.lum,this.b)
    for(const [i,o,x,y] of [[this.b,this.c,1,0],[this.c,this.b,0,1],[this.b,this.c,2.2,0],[this.c,this.b,0,2.2]] as const){this.flou.uniforms.img.value=i.texture;this.flou.uniforms.d.value.set(x/this.b.width,y/this.b.height);this.passe(this.flou,o)}
    this.u.img.value=this.a.texture;this.u.lu.value=this.b.texture;this.u.P.value.copy(k.projectionMatrix);this.passe(this.fin,null)
  }
}
