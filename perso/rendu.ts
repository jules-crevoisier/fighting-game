// Le rendu du personnage, dans l'esprit d'un jeu de combat dessiné :
//  jour dégradé, ombre colorée par le lieu, seconde ombre dans les creux, ombre
//  portée nette, reflet propre à chaque matière, lumière d'un seul bord, contour
//  dont l'épaisseur et l'encre changent.
// Une passe de profondeur (perso seuls, sans couleur) sert au bord, aux creux et au contour.
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import palette from './palette.json'

export type Encre={jour:string,ombre:string,creux?:string,reflet?:string,brillant?:number,trait?:string,plat?:boolean
  /** Sans assombrissement des creux : grandes surfaces propres. */ net?:boolean
  /** Forme du reflet. */ fini?:'tissu'|'peau'|'cheveux'|'metal'|'cuir'
  /** Largeur de la limite jour/ombre : 0 franche, .1 adoucie. */ doux?:number}
export type Palette=Record<string,Encre>
const L=new GLTFLoader(),C=(h:string)=>({value:new T.Color(h)}),N=(v:number)=>({value:v})
/** Réglages communs à tous les personnages. À changer sur place (.value), jamais à remplacer. */
export const reglages={
  contour:N(.0027),          // épaisseur du trait extérieur, en part de la hauteur d'image
  interieur:N(.5),           // part de cette épaisseur pour les traits intérieurs
  bord:C('#a9dcff'),force:N(.9),cote:{value:new T.Vector2(1,.35)},largeur:N(.006), // lumière de bord
  ambiance:C('#ffffff'),sol:C('#c98a78'),   // teinte de l'ombre, et lumière renvoyée par le sol
  haut:C('#fffaf0'),bas:C('#eee8f2'),taille:N(1.8), // dégradé du jour, de la tête aux pieds
  creux:N(.03),              // rayon des creux, en mètres (0 = coupé, pour un petit téléphone)
}
export const prof={value:null as T.DepthTexture|null},ecran={value:new T.Vector4(1,1,1,1)}

export const PROF=`
uniform highp sampler2DShadow prof;uniform vec4 ecran;
// 1 si rien n'est plus près que z (mètres devant la caméra) à cet endroit de l'écran.
float libre(vec2 uv,float z){return textureLod(prof,vec3(uv,(-projectionMatrix[2][2]*z+projectionMatrix[3][2])/(z*-projectionMatrix[2][3])*.5+.5),0.);}`
const vertex=`
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 color;
varying vec3 N,vP,vO;varying vec4 C;varying float vH;uniform float avance;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  // Traits et pans posés sur un vêtement : un peu vers la caméra, pour ne pas s'y enfoncer quand il plie.
  // La tête (au-dessus de 1,47 m dans la pose de modelage) garde ses couches telles quelles.
  if(position.y<1.47)gl_Position=projectionMatrix*(mvPosition+vec4(0.,0.,avance>0.?avance*(1.-smoothstep(0.,.05,color.g)):avance,0.));
  N=normalize(transformedNormal);vP=-mvPosition.xyz;C=color;vO=position;vH=(modelMatrix*vec4(transformed,1.)).y;
}`
const fragment=`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform mat4 projectionMatrix;
uniform vec3 jour,ombre,creuxC,reflet,bord,ambiance,sol,haut,bas;uniform float brillant,doux,force,largeur,taille,creux;uniform vec2 cote;
varying vec3 N,vP,vO;varying vec4 C;varying float vH;
${PROF}
float net(float s,float x,float d){float a=max(fwidth(x)*.75,d)+1e-4;return smoothstep(s-a,s+a,x);}
float dents(float x){return abs(fract(x)-.5)*2.;}
// Ombre portée : la carte est floutée sur quelques points puis recoupée net, le bord devient une courbe lisse.
float portee(){
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
  vec3 c=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;c.z+=directionalLightShadows[0].shadowBias;
  if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.))))return 1.;
  vec2 t=directionalLightShadows[0].shadowMapSize;float s=0.;
  #ifdef SHADOWMAP_TYPE_PCF
    vec2 p=1.9/t;
    s=(texture(directionalShadowMap[0],c)*2.+texture(directionalShadowMap[0],c+vec3(p.x,p.y*.4,0.))+texture(directionalShadowMap[0],c+vec3(-p.x,-p.y*.4,0.))+texture(directionalShadowMap[0],c+vec3(-p.x*.4,p.y,0.))+texture(directionalShadowMap[0],c+vec3(p.x*.4,-p.y,0.)))/6.;
  #else
    vec2 q=c.xy*t-.5,f=fract(q),b=floor(q);float w=0.;
    for(int y=-2;y<=3;y++)for(int x=-2;x<=3;x++){vec2 o=vec2(x,y),k=max(vec2(0.),1.-abs(o-f)*.34);float g=k.x*k.y;s+=g*step(c.z,texture2D(directionalShadowMap[0],(b+o+.5)/t).r);w+=g;}
    s/=w;
  #endif
  return s;
#else
  return 1.;
#endif
}
void main(){
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),v=normalize(vP),l=directionalLights[0].direction,h=normalize(l+v);
  vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
  float z=vP.z,nl0=dot(n,l),nl=nl0+(C.r-.5)*1.6,p=portee(),m=clamp((C.r-.7)*1.7,0.,.5);
  // Une zone montée au jour à la main n'est pas reprise par l'ombre de sa propre face.
  float po=mix(1.,net(.5-m,p,.02),smoothstep(-.02,.14,nl0)*step(C.r,.985));
  float s=net(.12,nl,doux)*po;
#ifdef PLAT
  gl_FragColor=vec4(jour*mix(ambiance,vec3(1.),.5+.5*po),1.);
#else
  // Creux : ce qui est caché tout autour, à courte distance.
  float cr=0.;
#ifdef CREUX
  if(creux>0.){
    float r=creux*projectionMatrix[1][1]*.5/z;vec2 uv=gl_FragCoord.xy*ecran.zw,e=vec2(r*ecran.y*ecran.z,r);
    float g=max(n.z,.25);
    for(int i=0;i<8;i++){float a=float(i)*.785398+.3,k=(i&1)==0?1.:.55;vec2 d=vec2(cos(a),sin(a))*k;
      float zz=z+dot(n.xy,d)/g*creux-creux*.28;cr+=(1.-libre(uv+d*e,zz))*libre(uv+d*e,z-creux*4.);}
    cr/=8.;
#if FINI==2 // le visage (reflet 0) garde des ombres dessinées, sans taches
    cr*=step(.01,C.b);
#endif
  }
#endif
  // Jour : la lumière éclaircit doucement ce qui lui fait face, et baisse de la tête aux pieds.
  float y=clamp(vH/taille,0.,1.),lum=smoothstep(.3,1.05,nl);
  vec3 cj=jour*mix(bas,haut,smoothstep(0.,.95,y));
  cj=mix(cj*.95,mix(cj,sqrt(cj)*vec3(1.,.97,.92),CLAIR),lum);
#if FINI==2 // rougeur de la peau (1-C.a)
  cj*=mix(vec3(1.),vec3(1.02,.70,.64),1.-C.a);
#endif
  // Ombre : teintée par le lieu, réchauffée par le sol en dessous, plus sombre dans les creux.
  float dn=max(0.,-dot(n,up));
  vec3 co=ombre*ambiance;co=mix(co*mix(vec3(.88),vec3(1.06),y),co*.7+jour*sol*.3,dn*.55);
  float f2=max(1.-net(-.75,nl,.03),max(smoothstep(.4,.8,cr)*.6,1.-net(-.13,C.r-.25*(1.-po),.03)));
  co=mix(co,creuxC*ambiance,f2);
  vec3 c=mix(co,cj,s);
  // Reflet, selon la matière.
  // C.b : 0 aucun, 1 la forme de la matière, 2 à 5 un éclat dessiné à la main dans la pièce.
  float b=min(C.b,1.)*brillant,mainB=smoothstep(1.1,1.6,C.b);
#if FINI==1 // tissu : un pan plus clair, large et discret
  float hn=dot(n,h);c=mix(c,mix(cj,reflet,.55),net(1.-.05*b,hn,.012)*s*step(.25,b));
#elif FINI==2 // peau : petite lumière douce sur les bosses
  float hn=dot(n,h);c=mix(c,reflet,net(1.-.08*b,hn,.008)*s*.38*step(.05,b));
#elif FINI==3 // cheveux : une couronne d'éclats qui suit les mèches
  // q : la hauteur du reflet le long de la mèche ; d : ses dents.
  float an=atan(vO.x,vO.z+.02),d=dents(an*3.1+vO.y*3.)*.6+dents(an*7.3+.3-vO.y*5.)*.4;
  float ny=dot(n,up),q=ny*.45+(vO.y-1.58)*4.-(d-.5)*.75,nv=dot(n,normalize(v*1.3+l*.5));
  float e1=net(-.26*b,-abs(q-.34),.01)*net(.7,nv,.01),e2=net(-.12*b,-abs(q+.42),.01)*net(.8,nv,.01);
  c=mix(c,mix(cj,reflet,.62),max(e1,e2)*step(.1,b)*(1.-mainB)*mix(.25,1.,s));
#elif FINI==4 // métal : ciel, ligne sombre d'horizon, sol
  vec3 rf=reflect(-v,n);float x=dot(rf,up)*.75+dot(rf.xy,normalize(cote))*-.35+rf.z*.12;
  vec3 mt=mix(creuxC,co,net(-.42,x,.01));mt=mix(mt,cj*.62+co*.2,net(-.12,x,.01));mt=mix(mt,cj,net(.08,x,.01));mt=mix(mt,reflet,net(.42,x,.012)*b);
  mt=mix(mt,cj,net(.72,x,.012)*.75);c=mix(mix(c,mt,.45),mt,s);
#elif FINI==5 // cuir : halo mou et coeur net
  float hn=dot(n,h);c=mix(c,mix(cj,reflet,.45),smoothstep(1.-.16*b,1.,hn)*s);c=mix(c,reflet,net(1.-.014*b,hn,.003)*s*.9);
#endif
  c=mix(c,mix(cj,reflet,.75),mainB*net(1.-.075*C.b*brillant,dot(n,h),.004)*s);
  // Bord : seulement là où, du côté de la lumière, il n'y a plus rien derrière.
  vec2 dir=normalize(cote),uvb=gl_FragCoord.xy*ecran.zw;float k=dot(n.xy,dir),lb=largeur*clamp(pow(projectionMatrix[1][1]/z,.7),.5,1.4)*smoothstep(.12,.75,k);
  vec2 pb=uvb+dir*lb*vec2(ecran.y*ecran.z,1.),px=ecran.zw*.75;float bo=0.;
  if(k>.12)bo=(libre(pb+px*vec2(.4,1.),z+.14)+libre(pb+px*vec2(-1.,.4),z+.14)+libre(pb+px*vec2(-.4,-1.),z+.14)+libre(pb+px*vec2(1.,-.4),z+.14))*.25*smoothstep(.12,.2,k);
  c=mix(c,mix(cj,bord,.72),bo*force);
  gl_FragColor=vec4(c,1.);
#endif
  #include <colorspace_fragment>
}`
// BackSide inverse la normale transformée : on la retranche pour gonfler la coque.
const vTrait=`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 color;attribute vec3 _lisse;uniform float contour,interieur;varying float vE;
${PROF}
void main(){
  vec3 objectNormal=_lisse;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vec3 n=-normalize(transformedNormal);float z=-mvPosition.z,u=z/projectionMatrix[1][1]*2.;
  // Épaisseur tenue à l'écran, un peu plus forte de près.
  float e=contour*clamp(pow(1.6/u,.3),.85,1.5);
  vec4 q=projectionMatrix*mvPosition;vec2 d=normalize(n.xy+1e-5);
  // Dehors (rien derrière) : trait plein. Dedans : trait fin.
  vec2 uv=q.xy/q.w*.5+.5+d*e*1.3*vec2(ecran.y*ecran.z,1.);
  vE=libre(uv,z+.16);
  e*=mix(interieur,1.,vE)*(1.-.3*n.y)*color.g;
  mvPosition.xyz+=n*max(e*u,.0);mvPosition.z-=.001+.0016*u;
  gl_Position=color.g<.02?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition;
}`
const fTrait=`uniform vec3 trait;varying float vE;void main(){gl_FragColor=vec4(trait*mix(1.,.45,vE),1.);
#include <colorspace_fragment>
}`
const FINI={tissu:1,peau:2,cheveux:3,metal:4,cuir:5}
/** Une matière prête par palette et par nom : [aplat, contour]. */
const mats=new Map<Palette,Map<string,[T.ShaderMaterial,T.ShaderMaterial]>>()
function matieres(nom:string,P:Palette){
  let t=mats.get(P);if(!t)mats.set(P,t=new Map());let m=t.get(nom);if(m)return m
  const e=P[nom]??{jour:'#ff00ff',ombre:'#880088'},o=new T.Color(e.ombre),h={h:0,s:0,l:0};o.getHSL(h)
  // À défaut : creux et trait se déduisent de l'ombre, plus foncés et plus saturés.
  const creux=e.creux?new T.Color(e.creux):o.clone().multiply(new T.Color('#c6b0ca')),trait=e.trait?new T.Color(e.trait):new T.Color().setHSL(h.h,Math.min(1,h.s*1.1),Math.min(.11,h.l*.35))
  const a=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,lights:true,side:T.DoubleSide,defines:{CLAIR:e.fini==='peau'?'.40':e.fini==='cheveux'?'.10':'.26',FINI:FINI[e.fini??'tissu'],...(e.net?{}:{CREUX:1}),...(e.plat?{PLAT:1}:{})},uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),
    jour:C(e.jour),ombre:C(e.ombre),creuxC:{value:creux},reflet:C(e.reflet??e.jour),brillant:N(e.brillant??0),doux:N(e.doux??.012),avance:N(nom==='encre'?.0025:nom==='doublure'?-.004:.0015),prof,ecran,...reglages}})
  const b=new T.ShaderMaterial({vertexShader:vTrait,fragmentShader:fTrait,side:T.BackSide,uniforms:{trait:{value:trait},contour:reglages.contour,interieur:reglages.interieur,prof,ecran}})
  t.set(nom,m=[a,b]);return m
}
// ── Passe de profondeur : une fois par image et par caméra ──
export const COUCHE=7;const cible=new Map<T.WebGLRenderer,T.WebGLRenderTarget>(),noir=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false}),taille=new T.Vector2();let enCours=false
export function profondeur(r:T.WebGLRenderer,s:T.Scene,k:T.Camera){
  if(enCours)return;enCours=true
  const v=r.getRenderTarget(),face=r.getActiveCubeFace(),mip=r.getActiveMipmapLevel();if(v)taille.set(v.width,v.height);else r.getDrawingBufferSize(taille)
  let c=cible.get(r)
  if(!c){c=new T.WebGLRenderTarget(taille.x,taille.y,{magFilter:T.NearestFilter,minFilter:T.NearestFilter});const d=c.depthTexture=new T.DepthTexture(taille.x,taille.y,T.UnsignedIntType);d.compareFunction=T.LessEqualCompare;d.minFilter=d.magFilter=T.LinearFilter;cible.set(r,c)}
  if(c.width!==taille.x||c.height!==taille.y)c.setSize(taille.x,taille.y)
  const f=s.background,o=s.overrideMaterial,m=k.layers.mask,a=r.shadowMap.autoUpdate,q=r.shadowMap.needsUpdate
  s.background=null;s.overrideMaterial=noir;k.layers.set(COUCHE);r.shadowMap.autoUpdate=r.shadowMap.needsUpdate=false;prof.value=null
  r.setRenderTarget(c);r.clear();r.render(s,k)
  s.background=f;s.overrideMaterial=o;k.layers.mask=m;r.shadowMap.autoUpdate=a;r.shadowMap.needsUpdate=q;r.setRenderTarget(v,face,mip)
  prof.value=c.depthTexture;ecran.value.set(taille.x,taille.y,1/taille.x,1/taille.y);enCours=false
}
let derniere=-1
const clips=new Map<string,Promise<T.AnimationClip>>()
/** Le pouce de nos gestes a été réglé sur une autre main : fermé, il se pose ici sur l'index et le majeur. */
const POUCE={1:[-.6244,-.2426,-.0471,.7410],2:[.2298,.1247,.3930,.8816],3:[.0204,-.0120,.4487,.8934]} as Record<number,number[]>
function fermerPouces(os:Map<string,T.Bone>){
  const q=new T.Quaternion()
  for(const [s,m] of [['Left',1],['Right',-1]] as const){
    const i=os.get(s+'HandIndex2')!.quaternion,flexion=2*Math.acos(Math.min(1,Math.abs(i.w)))*180/Math.PI,k=T.MathUtils.clamp((flexion-23)/79,0,1)
    for(const n of [1,2,3]){const p=POUCE[n];os.get(s+'HandThumb'+n)!.quaternion.slerp(q.set(p[0],p[1]*m,p[2]*m,p[3]),k)}
  }
}
/** Mèches souples : chaque os est tiré vers sa pose par un ressort et freiné par l'air. Voir SOUPLES dans commun.py. */
type Souple={os:T.Bone,repos:T.Quaternion,axe:T.Vector3,p:T.Vector3,v:T.Vector3,raideur:number,frein:number,max:number}
const SOUPLES:Record<string,[string|null,number,number,number]>={Queue1:['Queue2',150,9,.55],Queue2:['Queue3',90,6.5,.6],Queue3:[null,60,5,.7],FrangeD:[null,240,13,.28],FrangeG:[null,240,13,.28],MecheD:[null,170,10,.45],MecheG:[null,170,10,.45]}
const BOUT:Record<string,[number,number,number]>={Queue3:[0,-.13,-.07],FrangeD:[-.10,-.135,-.03],FrangeG:[.08,-.13,-.03],MecheD:[-.008,-.14,.031],MecheG:[.008,-.14,.031]}
export type Expression='calme'|'sourire'|'effort'|'douleur'
export class Perso {
  root=new T.Group();os=new Map<string,T.Bone>();mailles:T.SkinnedMesh[]=[];triangles=0
  private souples:Souple[]=[];private libre=false;private mix!:T.AnimationMixer;private poseA!:T.AnimationClip
  /** palette2 : autres encres, pour un double. Les matières absentes gardent celles d'origine. */
  static async charger(url:string,palette2?:Palette){
    const P=palette2??palette as Palette,p=new Perso(),g=await L.loadAsync(url);p.poseA=g.animations[0];const liste:T.SkinnedMesh[]=[]
    g.scene.traverse(o=>{if((o as T.Bone).isBone)p.os.set(o.name.replace('mixamorig',''),o as T.Bone);if((o as T.SkinnedMesh).isSkinnedMesh)liste.push(o as T.SkinnedMesh)})
    for(const m of liste){
      const e=m.geometry.userData.expression as Expression|undefined;const [a,b]=matieres((m.material as T.Material).name,P);m.material=a;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.layers.enable(COUCHE);p.mailles.push(m);p.triangles+=m.geometry.index!.count/3
      const t=new T.SkinnedMesh(m.geometry,b);t.bind(m.skeleton,m.bindMatrix);t.frustumCulled=false;m.parent!.add(t);if(e){p.visages.push([e,m],[e,t]);m.visible=t.visible=e==='calme'}
    }
    for(const [n,[suite,raideur,frein,max]] of Object.entries(SOUPLES)){const os=p.os.get(n);if(os)p.souples.push({os,repos:os.quaternion.clone(),axe:suite?p.os.get(suite)!.position.clone():new T.Vector3(...BOUT[n]),p:new T.Vector3(),v:new T.Vector3(),raideur,frein,max})}
    // Dessiné en premier : déclenche la passe de profondeur, sans rien demander à l'appelant.
    const d=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Array(9).fill(0),3)),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
    d.frustumCulled=false;d.renderOrder=-1e6;d.onBeforeRender=(r,s,k)=>{if(enCours||derniere===r.info.render.frame)return;profondeur(r,s as T.Scene,k);derniere=r.info.render.frame};p.root.add(d)
    p.root.add(g.scene);p.mix=new T.AnimationMixer(g.scene);return p
  }
  private visages:[Expression,T.Object3D][]=[]
  /** Change de visage d'un coup, comme un dessin remplacé. Il faut un modèle assemblé avec tete_effort et tete_douleur. */
  visage(e:Expression){for(const [n,o] of this.visages)o.visible=n===e}
  /** À appeler une fois le perso placé, à chaque image. dt en secondes ; 0 remet les mèches au repos. */
  secouer(dt:number){
    const but=new T.Vector3(),q=new T.Quaternion(),l=new T.Vector3(),n=new T.Vector3()
    if(!dt)this.libre=false
    for(const s of this.souples){
      s.os.quaternion.copy(s.repos);s.os.updateMatrixWorld(true);but.copy(s.axe).applyMatrix4(s.os.matrixWorld)
      if(!this.libre){s.p.copy(but);s.v.set(0,0,0);continue}
      const pas=Math.max(1,Math.ceil(dt*240)),h=dt/pas;for(let i=0;i<pas;i++){s.v.addScaledVector(l.subVectors(but,s.p),s.raideur*h).multiplyScalar(Math.exp(-s.frein*h));s.p.addScaledVector(s.v,h)}
      // Le bout, ramené dans le repère de l'os : on ne garde que la direction, bornée.
      l.copy(s.p);s.os.worldToLocal(l).normalize();n.copy(s.axe).normalize();q.setFromUnitVectors(n,l);const a=2*Math.acos(Math.min(1,Math.abs(q.w)));if(a>s.max)q.slerp(new T.Quaternion(),1-s.max/a)
      s.os.quaternion.multiply(q);s.os.updateMatrixWorld(true);l.copy(s.axe).applyMatrix4(s.os.matrixWorld);if(a>s.max)s.p.copy(l)
    }
    this.libre=true
  }
  /** geste='A' : la pose de modelage. Sinon un clip de clips/, à l'image donnée (60 par seconde). */
  async poser(geste:string,image=0){
    let c=this.poseA;if(geste!=='A'){let k=clips.get(geste);if(!k)clips.set(geste,k=L.loadAsync('/clips/'+geste+'.glb').then(g=>g.animations[0]));c=await k}
    this.mix.stopAllAction();const a=this.mix.clipAction(c);a.play();a.clampWhenFinished=true;a.setLoop(T.LoopOnce,1);this.mix.setTime(Math.min(c.duration-.001,image/60));if(geste!=='A')fermerPouces(this.os)
    this.root.position.set(0,0,0);this.root.updateMatrixWorld(true);let bas=9;const v=new T.Vector3()
    for(const m of this.mailles){m.skeleton.update();const p=m.geometry.getAttribute('position');for(let i=0;i<p.count;i+=3){m.getVertexPosition(i,v);bas=Math.min(bas,v.applyMatrix4(m.matrixWorld).y)}}
    this.root.position.y=-bas;this.root.updateMatrixWorld(true)
  }
  lieu(n:string){return this.os.get(n)!.getWorldPosition(new T.Vector3())}
}
export function lumieres(s:T.Scene){
  const d=new T.DirectionalLight('#fff',1);d.position.set(-2.2,4.2,4.2);d.castShadow=true;d.shadow.mapSize.set(4096,4096);d.shadow.radius=0
  Object.assign(d.shadow.camera,{left:-1.3,right:1.3,top:1.3,bottom:-1.3,near:.1,far:14});d.shadow.bias=-.0006;d.shadow.normalBias=.012;d.target.position.set(0,.9,0);s.add(d,d.target);return d
}
