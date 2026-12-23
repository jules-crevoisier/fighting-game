// Les combattants hors combat : écran d'entrée, lobby, sélection, face à face. Même rue, même rendu que le combat.
import * as T from 'three'
import type {Scene} from '../perso/scene'
import {PROF,prof,ecran} from '../perso/rendu'
import {eclair,type Combattant} from './peint'
import type {Sortie,Voile} from './effets'
import {PERSOS,type Id} from './persos'
import {lisse} from './duel'

export type Montre={id:Id,o:Combattant,finGarde:number,/** L'autre tenue : elle prend des couleurs de fond différentes. */double:boolean}
export type Plan='titre'|'accueil'|'choix'|'versus'
/** Place d'un combattant : x, z, sens du regard, degrés depuis la caméra. */
type Place=[number,number,1|-1,number]
/** Cadre : x visé, hauteur visée, hauteur vue, hauteur de l'œil. */
type Cadre={x:number,y:number,h:number,o:number}
const rad=Math.PI/180,mix=(a:number,b:number,t:number)=>a+(b-a)*t

/** Le fond de la sélection : deux camps coupés par une diagonale, chacun aux couleurs de son combattant. */
class Rideau {
  o:T.Mesh;u={k:{value:0},t:{value:0},coupe:{value:0},motif:{value:1},/** Personne à l'image : la profondeur gardée est celle d'avant. */seul:{value:0},a0:{value:new T.Color()},a1:{value:new T.Color()},b0:{value:new T.Color()},b1:{value:new T.Color()},prof,ecran,projectionMatrix:{value:new T.Matrix4()}}
  constructor(){
    this.o=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:this.u,transparent:true,depthWrite:false,depthTest:false,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform mat4 projectionMatrix;uniform float k,t,coupe,motif,seul;uniform vec3 a0,a1,b0,b1;${PROF}
void main(){
  vec2 uv=gl_FragCoord.xy*ecran.zw,p=(uv-.5)*vec2(ecran.x/ecran.y,1.);
  float d=p.x-p.y*.36-coupe,c=step(0.,d),px=1.5*ecran.w;
  vec3 s=mix(a0,b0,c),l=mix(a1,b1,c);
  // La lumière monte du bas du camp ; de larges lames obliques glissent vers l'adversaire.
  float g=smoothstep(.75,-.6,p.y+abs(d)*.35),q=(d+(c*2.-1.)*t*.035)*3.2,f=abs(fract(q)-.5),w=smoothstep(.17,.17-px*3.2,f)*step(.5,fract(floor(q)*.5));
  vec3 z=mix(s,l,g*.8);z=mix(z,l*1.12,w*.22*motif);
  // Trame de points, plus grosse vers le bas.
  vec2 m=mat2(.8,-.6,.6,.8)*p*46.;float r=length(fract(m)-.5),b=smoothstep(.15,-.55,p.y)*.42;z=mix(z,s*.55,smoothstep(b,b-.10,r)*.55*motif);
  z=mix(z,vec3(1.,.93,.80),smoothstep(.007+px,.007,abs(d))*motif);
  gl_FragColor=vec4(z,k*max(seul,libre(uv,40.)));
#include <colorspace_fragment>
}`}))
    this.o.frustumCulled=false;this.o.renderOrder=9;this.o.onBeforeRender=(_r,_s,k)=>{this.u.projectionMatrix.value=(k as T.PerspectiveCamera).projectionMatrix}
  }
}

export class Vitrine {
  montres:[Montre|null,Montre|null]=[null,null]
  private rideau=new Rideau();private temps=0;private plan:Plan='titre';private depuis=0;private saut=true
  private cam:Cadre={x:0,y:1,h:2.2,o:1.1};private places:[number[],number[]]=[[0,0,0],[0,0,0]];private flamme=[0,0];private gestes=[0,1].map(()=>({nom:'',o:null as Combattant|null,t:0,de:null as Map<string,T.Quaternion>|null}))
  /** Moment où chacun a été choisi, pour sa pose. */ private pris=[-1,-1];/** Camp en train de choisir. */ cote=0
  constructor(private sc:Scene,private sortie:Sortie,private voile:Voile){sc.scene.add(this.rideau.o)}
  /** Change d'écran. fondu : la caméra glisse au lieu de couper. */
  aller(p:Plan,fondu=false){this.plan=p;this.depuis=this.temps;this.pris=[-1,-1];this.flamme=[0,0];if(!fondu)this.saut=true}
  montrer(i:0|1,m:Montre){
    const a=this.montres[i];if(a===m)return;if(a&&this.montres[1-i]!==a)a.o.root.removeFromParent()
    this.montres[i]=m;this.pris[i]=-1;this.sc.scene.add(m.o.root);m.o.root.visible=true;m.o.secouer(0);this.places[i][3]=NaN
  }
  vider(i:0|1){const a=this.montres[i];if(a&&this.montres[1-i]!==a)a.o.root.removeFromParent();this.montres[i]=null}
  /** Il est choisi : il prend sa pose, ses flammes montent. */
  choisir(i:0|1,oui=true){this.pris[i]=oui?this.temps:-1;if(oui)this.flamme[i]=1}
  /** Rend la rue au combat. */
  fermer(){for(const m of this.montres)m?.o.flammes(0,0);this.montres=[null,null];this.rideau.u.k.value=0;this.rideau.o.visible=false}
  private cadre(as:number):{cam:Cadre,p:[Place|null,Place|null]}{
    const e=as<1,a=this.temps-this.depuis
    // Un géant et une petite : le cadre suit la taille de ceux qui sont là.
    const grand=Math.max(...this.montres.map(m=>m?m.o.taille():1.7)),g=(m:Montre|null)=>m?m.o.taille():1.7
    switch(this.plan){
      case 'titre':{const t=g(this.montres[0]),d=.05*Math.sin(this.temps*.006);return e?{cam:{x:d,y:t*.74,h:t*1.55,o:t*.6},p:[[.06,0,1,28],null]}:{cam:{x:d,y:t*.64,h:t*.98,o:t*.52},p:[[.62*as/1.78,0,1,30],null]}}
      case 'accueil':{const t=g(this.montres[0]);return e?{cam:{x:0,y:t*.30,h:t*1.75,o:1.1},p:[[.05,0,1,38],null]}:{cam:{x:0,y:t*.52,h:t*1.26,o:1.1},p:[[.60*t*as/1.78/1.7,0,1,38],null]}}
      case 'choix':{const h=e?Math.max(3.1,grand*1.75):Math.max(2.1,grand*1.23),l=h*as/2;return {cam:{x:(this.cote?1:-1)*.03*h,y:e?grand*.42:grand*.53,h,o:1.15},p:[[-l*(e?.48:.52),0,1,48],[l*(e?.48:.52),0,-1,48]]}}
      case 'versus':{const h=(e?2.0:1.32)-.05*Math.min(1,a/130),x=Math.max(e?.36:.62,h*as*.27)+.9*(1-lisse(0,14,a))**2;return {cam:{x:0,y:grand*.5+(e?.38:.42),h,o:1.4},p:[[-x,0,1,55],[x,0,-1,55]]}}
    }
  }
  /** Dessine une image ; dt en soixantièmes de seconde. */
  peindre(as:number,dt:number){
    this.temps+=dt;const {cam,p}=this.cadre(as),K=this.sc.camera,v=this.saut?1:1-(1-.09)**dt,q=this.saut?1:1-(1-.16)**dt
    for(const k of ['x','y','h','o'] as const)this.cam[k]=mix(this.cam[k],cam[k],v)
    let pied=0;for(const i of [0,1] as const){
      const m=this.montres[i];if(!m)continue;const l=p[i],o=m.o;o.root.visible=!!l;if(!l)continue
      const s=this.places[i],net=this.saut||Number.isNaN(s[3])||this.plan==='versus';[l[0],l[1],l[3]].forEach((c,k)=>s[k]=net?c:mix(s[k],c,q));s[3]=0
      const a=this.temps-this.pris[i],geste=this.pris[i]>=0&&a<150?'win':'garde',g=this.gestes[i]
      if(g.nom!==geste||g.o!==o){g.de=g.o===o&&!this.saut?new Map([...o.os].map(([k,b])=>[k,b.quaternion.clone()])):null;g.nom=geste;g.o=o;g.t=this.temps}
      o.poserPret(geste,geste==='win'?Math.min(a,109):(this.temps+i*17)%m.finGarde);const e=(this.temps-g.t)/12;if(g.de&&e<1){const k=lisse(0,1,e);for(const [n,b] of o.os)b.quaternion.copy(g.de.get(n)!.clone().slerp(b.quaternion,k))}
      const r=o.root,b=r.position.y;r.position.set(s[0],b,s[1]);r.rotation.set(0,l[2]*s[2]*rad,0);r.scale.x=l[2]<0?-1:1;r.updateMatrixWorld(true)
      this.flamme[i]*=.965**dt;o.flammes(this.flamme[i]>.02?this.flamme[i]:0,this.temps,.022);o.secouer(Math.min(.05,dt/60));o.finesse(this.plan!=='choix');o.u.electro.value=0;o.u.blanc.value=this.pris[i]>=0&&a<3?.5*(1-a/3):0
      for(const n of ['LeftFoot','LeftToeBase','RightFoot','RightToeBase']){const w=o.lieu(n);w.y=Math.max(0,w.y-(n.endsWith('Foot')?.13:.05));this.sc.pieds.value[pied++].copy(w)}
    }
    const pied0=pied;while(pied<8)this.sc.pieds.value[pied++].set(0,9,0)
    const u=this.rideau.u,camps=this.plan==='choix'||this.plan==='versus';u.k.value=camps?1:0;this.rideau.o.visible=true;u.t.value=this.temps/60*(this.plan==='versus'?6:1);u.motif.value=1;u.seul.value=pied0?0:1
    if(camps)for(const [i,x,y] of [[0,u.a0,u.a1],[1,u.b0,u.b1]] as const){const m=this.montres[i],c=m?PERSOS[m.id].voile:['#150c26','#3a2d63'];const f=this.saut?1:1-(1-.14)**dt,A=new T.Color(c[0]),B=new T.Color(c[1]);for(const z of [A,B]){z.offsetHSL(m?.double?.09:0,m?.double?-.12:0,0);z.multiplyScalar(z===A?1.5:.62)}x.value.lerp(A,f);y.value.lerp(B,f)}
    this.voile.u.k.value=0;this.voile.u.plein.value=0;eclair.force.value=0
    this.sc.viser(as,this.cam.x,this.cam.y,this.cam.h,this.cam.o);K.updateMatrixWorld(true);this.saut=false
    const z=this.sortie.u;z.impact.value=z.blanc.value=z.lignes.value=z.flou.value=0;this.sortie.dessiner(this.sc.scene,K)
  }
  /** Un buste seul sur un fond uni, pour fabriquer les portraits (portraits.mjs). gris null : la valeur du fond au retour. */
  portrait(m:Montre,gris:number,vide:boolean,as:number){
    const u=this.rideau.u;for(const c of [u.a0,u.a1,u.b0,u.b1])c.value.setScalar(gris);u.motif.value=0;u.k.value=1;u.seul.value=vide?1:0;this.rideau.o.visible=true;this.voile.u.k.value=this.voile.u.plein.value=eclair.force.value=0
    const o=m.o;this.sc.scene.add(o.root);o.poserPret('garde',0);o.root.position.x=0;o.root.position.z=0;o.root.rotation.set(0,34*rad,0);o.root.scale.x=1;o.root.updateMatrixWorld(true);o.secouer(0);o.finesse(true);const t=o.lieu('Head'),h=.98;o.root.visible=!vide
    this.sc.viser(as,t.x+.03,t.y-.22,h,t.y);this.sc.camera.updateMatrixWorld(true);const z=this.sortie.u;z.impact.value=z.blanc.value=z.lignes.value=z.flou.value=0;this.sortie.dessiner(this.sc.scene,this.sc.camera);if(vide)o.root.removeFromParent()
  }
}
