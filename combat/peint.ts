// Un combattant peint (texture + relief) rendu comme un dessin : jour net, ombre colorée,
// ombre portée, lumière de bord, contour d'encre. Sert aux modèles Meshy allégés.
// Accepte un rig Kata (clips joués tels quels) ou un autre rig Mixamo (gestes transposés).
import * as T from 'three'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {PROF,COUCHE,prof,ecran,reglages,profondeur} from '../perso/rendu'

const L=new GLTFLoader(),N=(v:number)=>({value:v}),C=(h:string)=>({value:new T.Color(h)})
/** Lumière d'un effet, commune à toute la scène : elle colore les combattants le temps d'un coup. */
export const eclair={lieu:{value:new T.Vector3()},teinte:C('#ff5a3c'),force:N(0)}
const vertex=`
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 rond;varying vec4 vF;
varying vec3 N,vP,vW;varying vec2 vU;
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
  N=normalize(transformedNormal);vF=vec4(normalMatrix*(skinMatrix*vec4(rond.xyz,0.)).xyz,rond.w);vP=-mvPosition.xyz;vU=uv;vW=(modelMatrix*vec4(transformed,1.)).xyz;
}`
const fragment=`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform mat4 projectionMatrix;uniform sampler2D carte,relief;uniform vec3 ambiance,sol,bord,lieu,teinte,flash;uniform float force,largeur,taille,forceE,blanc,sens,electro;uniform vec3 e0,e1,e2,e3;uniform vec2 cote;
varying vec4 vF;varying vec3 N,vP,vW;varying vec2 vU;
${PROF}
float net(float s,float x,float d){float a=max(fwidth(x)*.75,d)+1e-4;return smoothstep(s-a,s+a,x);}
float portee(){
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
  vec3 c=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;c.z+=directionalLightShadows[0].shadowBias;
  if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.))))return 1.;
  vec2 p=1.9/directionalLightShadows[0].shadowMapSize;
  return(texture(directionalShadowMap[0],c)*2.+texture(directionalShadowMap[0],c+vec3(p.x,p.y*.4,0.))+texture(directionalShadowMap[0],c+vec3(-p.x,-p.y*.4,0.))+texture(directionalShadowMap[0],c+vec3(-p.x*.4,p.y,0.))+texture(directionalShadowMap[0],c+vec3(p.x*.4,-p.y,0.)))/6.;
#else
  return 1.;
#endif
}
vec3 bosse(vec3 n){
  vec3 q1=dFdx(vP),q2=dFdy(vP);vec2 s1=dFdx(vU),s2=dFdy(vU);vec3 a=cross(q2,n),b=cross(n,q1),t=a*s1.x+b*s2.x,u=a*s1.y+b*s2.y;
  float d=max(dot(t,t),dot(u,u)),k=d==0.?0.:inversesqrt(d);vec3 m=texture2D(relief,vU).xyz*2.-1.;m.xy*=vec2(sens,-1.)*.85;return normalize(t*k*m.x+u*k*m.y+n*m.z);
}
void main(){
  vec3 g=normalize(N)*(gl_FrontFacing?1.:-1.),n=bosse(g),v=normalize(vP),l=directionalLights[0].direction,h=normalize(l+v),up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
  // Visage : ombre dessinée sur une forme simple, sinon le relief tord la bouche et le nez dès que la lumière tourne.
  float vi=clamp(vF.w,0.,1.);vec3 ro=normalize(vF.xyz+1e-5);n=normalize(mix(n,ro,vi*.86));g=normalize(mix(g,ro,vi*.80));
  float z=vP.z,nl=dot(n,l),gl=dot(g,l),p=mix(portee(),1.,vi*.65);
  vec3 t=texture2D(carte,vU).rgb;float y=clamp(vW.y/taille,0.,1.),lu=dot(t,vec3(.3,.6,.1));
  // La peau et les rouges gardent une ombre chaude ; les noirs sont relevés pour rester lisibles sur la rue sombre.
  float chaud=smoothstep(.06,.26,t.r-t.b)*smoothstep(.10,.3,lu);
  t=t+vec3(.030,.031,.046)*(1.-smoothstep(0.,.14,lu));t=mix(vec3(dot(t,vec3(.3,.6,.1))),t,1.14);
  float s=net(.07,mix(nl,gl,.25),.035)*net(.5,p,.06)*smoothstep(-.05,.1,gl);
  vec3 jour=t*mix(1.02,1.22,y)*(1.+.26*smoothstep(.35,1.,nl));
  vec3 ombre=t*mix(vec3(.40,.40,.62),vec3(.62,.36,.40),chaud)*ambiance*mix(.9,1.08,y);
  ombre+=t*sol*.42*max(0.,-dot(n,up));ombre*=mix(1.,.74,1.-net(-.5,nl,.06));
  vec3 c=mix(ombre,jour,s);
  // Reflet serré, discret : cuir, cheveux, peau tendue.
  float hn=max(dot(n,h),0.);c+=t*(.5*net(.93,hn,.02)+.0)*s*(1.-chaud*.6)+vec3(.05)*net(.965,hn,.008)*s*(1.-chaud);
  vec2 dir=normalize(cote),uvb=gl_FragCoord.xy*ecran.zw;float k=dot(g.xy,dir),lb=largeur*clamp(pow(projectionMatrix[1][1]/z,.7),.5,1.4)*smoothstep(.12,.75,k);
  float bo=0.;if(k>.12)bo=libre(uvb+dir*lb*vec2(ecran.y*ecran.z,1.),z+.14)*smoothstep(.12,.2,k);
  c=mix(c,t*.5+bord*.72,bo*force*(1.-vi));
  // Lueur de l'effet : un second jour, coloré, avec la même limite nette.
  vec3 d=(viewMatrix*vec4(lieu,1.)).xyz+vP;float r=length(d),e=net(.12,dot(n,d/r),.05)*forceE/(1.+r*r*3.2);c+=(t*.9+.09)*teinte*e;
  // Corps électrisé : le dessin reste lisible, en quatre encres, avec un liseré brûlant.
  if(electro>.001){float w=dot(c,vec3(.3,.6,.1)),a=.02;vec3 z=mix(e0,e1,smoothstep(.035-a,.035+a,w));z=mix(z,e2,smoothstep(.20-a,.20+a,w));z=mix(z,e3*1.5,smoothstep(.62,.40,abs(dot(g,v))));c=mix(c,z,electro);}
  c=mix(c,flash,blanc);gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`
const vTrait=`
#include <common>
#include <skinning_pars_vertex>
attribute vec3 lisse;uniform float contour;uniform vec4 ecran;varying vec3 vD;varying vec4 vQ;
void main(){
  vec3 objectNormal=lisse;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vec3 n=-normalize(transformedNormal);float z=-mvPosition.z,u=z/projectionMatrix[1][1]*2.,e=contour*clamp(pow(1.6/u,.3),.85,1.5);
  e*=1.-.3*n.y;
  vD=vec3(n.xy/max(length(n.xy),1e-4)*e*vec2(ecran.y*ecran.z,1.),z);mvPosition.xyz+=n*max(e*u,0.);mvPosition.z-=.002+.0016*u;vQ=gl_Position=projectionMatrix*mvPosition;
}`
/** Trait plein autour de la silhouette, affiné à l'intérieur. La profondeur se lit ici et jamais par sommet : Direct3D y est fragile. */
const fTrait=`uniform mat4 projectionMatrix;uniform float interieur;varying vec3 vD;varying vec4 vQ;
${PROF}
void main(){
  vec2 uv=vQ.xy/vQ.w*.5+.5;
  if(libre(uv,vD.z+.16)<.5&&libre(uv-vD.xy*interieur*.55,vD.z+.02)>.5)discard;
  gl_FragColor=vec4(.012,.006,.016,1.);
  #include <colorspace_fragment>
}`
const vAura=`
#include <common>
#include <skinning_pars_vertex>
attribute vec3 lisse;uniform float gros,temps;varying vec3 vW,vN;
void main(){
  vec3 objectNormal=lisse;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w=modelMatrix*vec4(transformed,1.);vec3 n=inverseTransformDirection(-transformedNormal,viewMatrix);
  float f=.5+.5*sin(w.y*17.-temps*.9+w.x*23.)*sin(w.x*31.+temps*.6+w.z*19.);
  w.xyz+=n*gros*(.35+f*.55)+vec3(0.,1.,0.)*gros*(.3+f*f*3.4)*smoothstep(-.2,.9,n.y);vW=w.xyz;vN=n;gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z+=.010*gl_Position.w;
}`
const RUIT=`float h1(float n){return fract(sin(n)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return br(p)*.55+br(p*2.1+7.)*.3+br(p*4.3+3.)*.15;}`
export {RUIT}
const fAura=`uniform float temps,vie;uniform vec3 a,b;varying vec3 vW,vN;${RUIT}
void main(){float f=fb(vec2(vW.x*6.+vW.z*4.,vW.y*4.5-temps*.16)),k=f+vie*.62-.62;if(k<.0)discard;gl_FragColor=vec4(mix(mix(b*.55,b*1.5,step(.10,k)),a*1.7,step(.56,k)),1.);
#include <colorspace_fragment>
}`
const lissage=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
type Souple={os:T.Bone,repos:T.Quaternion,axe:T.Vector3,p:T.Vector3,v:T.Vector3,raideur:number,frein:number,max:number,/** Pan de ceinture : il pend et glisse sur les cuisses. */pan?:boolean,/** Écart du pan au milieu du corps. */cote?:number}
type Source={racine:T.Object3D,os:Map<string,T.Object3D>,q0:Map<string,T.Quaternion>,h0:T.Vector3,mix:T.AnimationMixer}
const nom=(o:T.Object3D)=>o.name.replace(/^mixamorig:?/,'')
const SUITE:Record<string,string>={LeftArm:'LeftForeArm',LeftForeArm:'LeftHand',LeftHand:'LeftHandMiddle1',LeftUpLeg:'LeftLeg',LeftLeg:'LeftFoot',LeftFoot:'LeftToeBase',LeftShoulder:'LeftArm'}
for(const k of Object.keys(SUITE))SUITE[k.replace('Left','Right')]=SUITE[k].replace('Left','Right')
for(const s of ['Left','Right'])for(const d of ['Thumb','Index','Middle','Ring','Pinky'])for(const i of [1,2])SUITE[`${s}Hand${d}${i}`]=`${s}Hand${d}${i+1}`
/** Os d'un bras ou d'une jambe. */
export type Membre={haut:string,milieu:string,fin:string}
export const membre=(cote:'Left'|'Right',jambe:boolean):Membre=>jambe?{haut:cote+'UpLeg',milieu:cote+'Leg',fin:cote+'Foot'}:{haut:cote+'Arm',milieu:cote+'ForeArm',fin:cote+'Hand'}
const clips=new Map<string,Promise<T.AnimationClip>>()
/** dossier : là où sont les gestes de ce combattant. userData garde les repères de Kata (contact, keys). */
export const clip=(n:string,dossier='/clips/')=>{const u=dossier+n+'.glb';let k=clips.get(u);if(!k)clips.set(u,k=L.loadAsync(u).then(g=>{prets.set(u,g.animations[0]);return g.animations[0]}));return k}
/** Gestes déjà chargés : le jeu en direct les pose sans attendre. */
const prets=new Map<string,T.AnimationClip>(),sols=new Map<string,number>()
let derniere=-1

export class Combattant {
  root=new T.Group();os=new Map<string,T.Bone>();mailles:T.SkinnedMesh[]=[]
  /** blanc : le corps vire à une couleur unie le temps d'une image. */ u={blanc:N(0),flash:C('#ffffff'),electro:N(0),e0:C('#3a0524'),e1:C('#d3173c'),e2:C('#ff7a35'),e3:C('#ffe7a0')}
  aura={gros:N(.03),temps:N(0),vie:N(0),a:C('#ff8420'),b:C('#ff2436')};private auras:T.Mesh[]=[]
  private dossier='/clips/';private souples:Souple[]=[];private libre=false;private mix!:T.AnimationMixer;private src?:Source;private align=new Map<string,T.Quaternion>();private ordre:T.Object3D[]=[];private repos=new Map<T.Object3D,[T.Vector3,T.Quaternion]>();private hanche=1
  /** source : le rig pour lequel les clips ont été faits, si ce n'est pas celui-ci. */
  static async charger(url:string,o:{carte?:string,source?:string,clips?:string,/** Côté maximal de la carte de relief, en pixels. */relief?:number}={}){
    const p=new Combattant();p.dossier=o.clips??p.dossier;const g=await L.loadAsync(url),liste:T.SkinnedMesh[]=[]
    g.scene.traverse(x=>{if((x as T.Bone).isBone)p.os.set(nom(x),x as T.Bone);if((x as T.SkinnedMesh).isSkinnedMesh)liste.push(x as T.SkinnedMesh);p.repos.set(x,[x.position.clone(),x.quaternion.clone()]);p.ordre.push(x)})
    for(const m of liste){
      const s=m.material as T.MeshStandardMaterial,carte=o.carte?await new T.TextureLoader().loadAsync(o.carte):s.map!,G=m.geometry
      if(o.carte){carte.flipY=false;carte.colorSpace=T.SRGBColorSpace}carte.anisotropy=8
      const relief=s.normalMap??new T.DataTexture(new Uint8Array([128,128,255,255]),1,1)
      const im=relief.image as {width:number,height:number}&CanvasImageSource,cote=Math.max(im.width,im.height)
      if(o.relief&&cote>o.relief){const c=document.createElement('canvas'),e=o.relief/cote;c.width=Math.round(im.width*e);c.height=Math.round(im.height*e);const x=c.getContext('2d')!;x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);relief.image=c}
      relief.needsUpdate=true
      if(!G.getAttribute('normal'))G.computeVertexNormals()
      // Normales lissées à travers les coutures de texture, pour un contour sans trou.
      const P=G.getAttribute('position'),Q=G.getAttribute('normal'),som=new Map<string,number[]>(),cle=(i:number)=>`${Math.round(P.getX(i)*2e4)},${Math.round(P.getY(i)*2e4)},${Math.round(P.getZ(i)*2e4)}`
      for(let i=0;i<P.count;i++){const k=cle(i),a=som.get(k)??[0,0,0];a[0]+=Q.getX(i);a[1]+=Q.getY(i);a[2]+=Q.getZ(i);som.set(k,a)}
      const l=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){const a=som.get(cle(i))!,n=Math.hypot(...a)||1;l[i*3]=a[0]/n;l[i*3+1]=a[1]/n;l[i*3+2]=a[2]/n}G.setAttribute('lisse',new T.BufferAttribute(l,3))
      p.machoire(m);G.setAttribute('rond',p.visage(m))
      m.material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,lights:true,side:T.DoubleSide,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),carte:{value:carte},relief:{value:relief},prof,ecran,...reglages,lieu:eclair.lieu,teinte:eclair.teinte,forceE:eclair.force,sens:N(1),...p.u}})
      m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.layers.enable(COUCHE);p.mailles.push(m)
      const coque=(mt:T.Material)=>{const t=new T.SkinnedMesh(G,mt);t.bind(m.skeleton,m.bindMatrix);t.frustumCulled=false;m.parent!.add(t);return t}
      coque(new T.ShaderMaterial({vertexShader:vTrait,fragmentShader:fTrait,side:T.BackSide,uniforms:{contour:reglages.contour,interieur:reglages.interieur,prof,ecran}}))
      p.auras.push(coque(new T.ShaderMaterial({vertexShader:vAura,fragmentShader:fAura,side:T.BackSide,uniforms:p.aura,transparent:true})))
    }
    p.auras.forEach(a=>{a.visible=false;a.renderOrder=12})
    await MeshoptSimplifier.ready;for(const m of p.mailles)p.alleger(m)
    // Tout ce qui pend de la tête sans être un os du corps devient souple.
    const tete=p.os.get('Head')!,souple=(x:T.Object3D,n:number)=>{for(const f of x.children)if((f as T.Bone).isBone&&(/^Queue/.test(nom(f))||!/^mixamorig/.test(f.name))){const s=f.children.find(c=>(c as T.Bone).isBone);p.souples.push({os:f as T.Bone,repos:f.quaternion.clone(),axe:s?s.position.clone():new T.Vector3(0,.12,0),p:new T.Vector3(),v:new T.Vector3(),raideur:Math.max(45,190/(1+n*.7)),frein:Math.max(5,10-n*1.3),max:.45+.12*n});souple(f,n+1)}}
    souple(tete,0);p.ceinture()
    const d=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Array(9).fill(0),3)),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
    d.frustumCulled=false;d.renderOrder=-1e6;d.onBeforeRender=(r,s,k)=>{if(derniere===r.info.render.frame)return;profondeur(r,s as T.Scene,k);derniere=r.info.render.frame};p.root.add(d)
    p.root.add(g.scene);p.mix=new T.AnimationMixer(g.scene);if(o.source)await p.transposer(o.source);return p
  }
  private etages:{G:T.BufferGeometry,plein:number,moyen:number,bas:number}[]=[]
  /** Range à la suite, dans le même index, trois finesses du corps : pleine, moyenne, basse. Les ombres et la profondeur prennent toujours la basse. */
  private alleger(m:T.SkinnedMesh){
    const G=m.geometry,n=G.getAttribute('position').count,I=new Uint32Array(G.index!.array),lire=(a:string,k:number)=>{const b=G.getAttribute(a),r=new Float32Array(n*k);for(let i=0;i<n;i++)for(let j=0;j<k;j++)r[i*k+j]=b.getComponent(i,j);return r},P=lire('position',3),U=lire('uv',2),Q=lire('lisse',3),A=new Float32Array(n*5)
    for(let i=0;i<n;i++){A.set([U[i*2],U[i*2+1],Q[i*3],Q[i*3+1],Q[i*3+2]],i*5)}
    const reduire=(k:number,e:number)=>MeshoptSimplifier.simplifyWithAttributes(I,P,3,A,5,[1.5,1.5,.25,.25,.25],null,Math.floor(I.length*k/3)*3,e)[0],moyen=reduire(.45,.02),bas=MeshoptSimplifier.simplify(I,P,3,Math.floor(I.length*.14/3)*3,.02)[0]
    const t=new Uint32Array(I.length+moyen.length+bas.length);t.set(I);t.set(moyen,I.length);t.set(bas,I.length+moyen.length);G.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(t):t,1))
    const E={G,plein:I.length,moyen:moyen.length,bas:bas.length};this.etages.push(E);G.setDrawRange(0,E.plein)
    let s=0,c=0;const bas0=()=>{s=G.drawRange.start;c=G.drawRange.count;G.setDrawRange(E.plein+E.moyen,E.bas)},rendre=()=>G.setDrawRange(s,c)
    m.onBeforeShadow=bas0;m.onAfterShadow=rendre;m.onBeforeRender=(_r,sc)=>{if((sc as T.Scene).overrideMaterial)bas0()};m.onAfterRender=(_r,sc)=>{if((sc as T.Scene).overrideMaterial)rendre()}
  }
  /** Finesse du corps : pleine pour les gros plans, moyenne en combat. */
  finesse(pleine:boolean){for(const e of this.etages)pleine?e.G.setDrawRange(0,e.plein):e.G.setDrawRange(e.plein,e.moyen)}
  /** La mâchoire doit suivre la tête d'un bloc : si le menton suit un peu le cou, il se décale dès que la tête tourne. */
  private machoire(m:T.SkinnedMesh){
    this.root.updateMatrixWorld(true);const G=m.geometry,J=G.getAttribute('skinIndex'),W=G.getAttribute('skinWeight'),os=m.skeleton.bones,h=os.findIndex(b=>nom(b)==='Head'),n=os.findIndex(b=>nom(b)==='Neck'),e=this.echelle(m),c=m.worldToLocal(os[h].getWorldPosition(new T.Vector3())),v=new T.Vector3()
    for(let i=0;i<J.count;i++){
      let a=-1,b=-1;for(let k=0;k<4;k++){if(!W.getComponent(i,k))continue;if(J.getComponent(i,k)===h)a=k;if(J.getComponent(i,k)===n)b=k}if(b<0||a<0)continue
      // Distance au-dessus de la ligne qui va du dessous du menton à l'angle de la mâchoire.
      m.getVertexPosition(i,v);const y=(v.y-c.y)/e,z=(v.z-c.z)/e,d=y+.042+(z-.075)*.62,p=lissage(-.014,-.002,d)*lissage(.0,.025,z),w=W.getComponent(i,b)*p;W.setComponent(i,a,W.getComponent(i,a)+w);W.setComponent(i,b,W.getComponent(i,b)-w)
    }W.needsUpdate=true
  }
  /** Repère le visage dans la pose de repos et lui donne les normales d'un oeuf (poids dans w). */
  private visage(m:T.SkinnedMesh){
    this.root.updateMatrixWorld(true);m.updateMatrixWorld(true);const G=m.geometry,P=G.getAttribute('position'),J=G.getAttribute('skinIndex'),W=G.getAttribute('skinWeight'),o=new Float32Array(P.count*4),h=m.skeleton.bones.findIndex(b=>nom(b)==='Head'),v=new T.Vector3(),pts:[number,T.Vector3][]=[]
    for(let i=0;i<P.count;i++){let w=0;for(let k=0;k<4;k++)if(J.getComponent(i,k)===h)w+=W.getComponent(i,k);if(w>.6){m.getVertexPosition(i,v);pts.push([i,v.clone()])}}
    // Le menton est le point bas à l'avant de la tête ; tout se mesure depuis lui et l'os de la tête.
    const t=m.skeleton.bones[h],c=m.worldToLocal(t.getWorldPosition(new T.Vector3())),e=this.echelle(m),s=lissage
    c.y+=.055*e;c.z+=.012*e;for(const [i,p] of pts){const x=(p.x-c.x)/e,y=(p.y-c.y)/e,z=(p.z-c.z)/e,w=s(.0,.035,z)*(1-s(.070,.085,Math.abs(x)))*(1-s(.075,.10,y))*s(-.105,-.085,y),n=new T.Vector3(x/.0068,y/.019,z/.0072).normalize();o.set([n.x,n.y,n.z,w],i*4)}
    return new T.BufferAttribute(o,4)
  }
  private aretes?:{a:Uint32Array,l:Float32Array,p:Float32Array,o:string[]}[]
  /** Cherche les arêtes trop étirées dans la pose en cours : [longueur en trop (m), rapport, os des deux bouts]. */
  etirements(seuil=.035):[number,number,string][]{
    const os=(m:T.SkinnedMesh,i:number)=>{const J=m.geometry.getAttribute('skinIndex'),W=m.geometry.getAttribute('skinWeight');let b=0;for(let k=1;k<4;k++)if(W.getComponent(i,k)>W.getComponent(i,b))b=k;return nom(m.skeleton.bones[J.getComponent(i,b)])}
    this.aretes??=this.mailles.map(m=>{const G=m.geometry,P=G.getAttribute('position'),I=G.index!,e=this.taille()/(this.echelle(m)*1.74),vu=new Set<number>(),a:number[]=[],l:number[]=[]
      for(let i=0,fin=this.etages.find(e=>e.G===G)?.plein??I.count;i<fin;i+=3)for(const [x,y] of [[0,1],[1,2],[2,0]]){const u=I.getX(i+x),v=I.getX(i+y),c=Math.min(u,v)*P.count+Math.max(u,v);if(vu.has(c))continue;vu.add(c);a.push(u,v);l.push(Math.hypot(P.getX(u)-P.getX(v),P.getY(u)-P.getY(v),P.getZ(u)-P.getZ(v))*e)}
      return {a:new Uint32Array(a),l:new Float32Array(l),p:new Float32Array(P.count*3),o:Array.from({length:P.count},(_,i)=>os(m,i))}})
    const r:[number,number,string][]=[],v=new T.Vector3()
    this.mailles.forEach((m,k)=>{const {a,l,p,o}=this.aretes![k];m.skeleton.update();for(let i=0;i<p.length/3;i++){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);p.set([v.x,v.y,v.z],i*3)}
      l.forEach((L,i)=>{const u=a[i*2]*3,w=a[i*2+1]*3,d=Math.hypot(p[u]-p[w],p[u+1]-p[w+1],p[u+2]-p[w+2]);if(d-L>seuil&&d>L*2)r.push([d-L,d/L,[o[u/3],o[w/3]].sort().join(' ')])})})
    return r.sort((x,y)=>y[0]-x[0])
  }
  private tronc?:[T.SkinnedMesh,number[]][]
  /** Abscisse de la surface du tronc (ou de la tête) tournée vers -x, à la hauteur y, dans la pose en cours. */
  surface(y:number,marge=.07){
    this.tronc??=this.mailles.map(m=>{const J=m.geometry.getAttribute('skinIndex'),W=m.geometry.getAttribute('skinWeight'),l:number[]=[];for(let i=0;i<J.count;i+=2){let w=0;for(let k=0;k<4;k++)if(/^(Head|Neck|Spine\d?|Hips)$/.test(nom(m.skeleton.bones[J.getComponent(i,k)])))w+=W.getComponent(i,k);if(w>.6)l.push(i)}return [m,l]})
    let x=Infinity;const v=new T.Vector3();for(const [m,l] of this.tronc){m.skeleton.update();for(const i of l){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);if(Math.abs(v.y-y)<marge&&v.x<x)x=v.x}}return x
  }
  private echelle(m:T.SkinnedMesh){const b=new T.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as T.BufferAttribute);return (b.max.y-b.min.y)/1.74}
  /** Prépare la copie des gestes d'un rig vers celui-ci : même orientation des membres dans l'espace. */
  private async transposer(url:string){
    const g=(await L.loadAsync(url)).scene,S:Source={racine:g,os:new Map(),q0:new Map(),h0:new T.Vector3(),mix:new T.AnimationMixer(g)};g.updateMatrixWorld(true);this.root.updateMatrixWorld(true)
    g.traverse(o=>{if((o as T.Bone).isBone){S.os.set(nom(o),o);S.q0.set(nom(o),o.getWorldQuaternion(new T.Quaternion()))}});S.os.get('Hips')!.getWorldPosition(S.h0);this.src=S
    this.hanche=this.lieu('Hips').y/S.h0.y
    for(const [n,b] of this.os){if(!S.os.has(n))continue;const q=b.getWorldQuaternion(new T.Quaternion()),s=SUITE[n];if(s&&this.os.has(s)&&S.os.has(s)){const a=this.lieu(s).sub(this.lieu(n)).normalize(),c=S.os.get(s)!.getWorldPosition(new T.Vector3()).sub(S.os.get(n)!.getWorldPosition(new T.Vector3())).normalize();q.premultiply(new T.Quaternion().setFromUnitVectors(a,c))}this.align.set(n,q)}
  }
  /** sol : pose les pieds par terre. Sinon la hauteur du geste est gardée. */
  async poser(geste:string,image=0,sol=true){
    this.placer(await clip(geste,this.dossier),image);if(sol)this.poserAuSol()
  }
  charger(gestes:string[]){return Promise.all(gestes.map(g=>clip(g,this.dossier)))}
  /** Même chose sans attendre, pour le jeu en direct. La hauteur du sol, longue à mesurer, est retenue pour chaque image du geste. */
  poserPret(geste:string,image=0,sol=true){
    this.placer(prets.get(this.dossier+geste+'.glb')!,image);if(!sol)return
    const k=this.dossier+geste+Math.round(image*2),b=sols.get(k);if(b===undefined){this.poserAuSol();sols.set(k,this.root.position.y)}else{this.root.position.y=b;this.root.updateMatrixWorld(true)}
  }
  private tourner(n:string,q:T.Quaternion){const b=this.os.get(n);if(!b)return;const p=b.parent!.getWorldQuaternion(new T.Quaternion());b.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p));b.updateMatrixWorld(true)}
  /** Direction épaule vers main, ou hanche vers pied, dans la pose courante. */
  visee(m:Membre){return this.lieu(m.fin).sub(this.lieu(m.haut)).normalize()}
  /** Tend un membre qui frappe : le coude ou le genou s'ouvre jusqu'à `angle`, dans la direction `dir`, et le buste pousse l'épaule derrière le coup.
   *  À appeler juste après poserPret, avant de placer le combattant. k : part du mouvement, de 0 à 1. */
  tendre(m:Membre,dir:T.Vector3,angle:number,k:number,buste=1,penche=0){
    if(k<=0)return
    const Y=new T.Vector3(0,1,0),X=new T.Vector3(1,0,0),r=(axe:T.Vector3,d:number)=>new T.Quaternion().setFromAxisAngle(axe,d*Math.PI/180*k*buste)
    if(m.haut.endsWith('Arm')&&buste){
      // L'épaule qui frappe part vers l'avant ; la tête, elle, continue de regarder la cible.
      const s=m.haut.startsWith('Right')?1:-1;for(const n of ['Spine','Spine1','Spine2']){this.tourner(n,r(Y,s*7));this.tourner(n,r(X,3+penche/3))}
      this.tourner(m.haut.replace('Arm','Shoulder'),r(Y,s*16));this.tourner('Neck',r(Y,-s*10));this.tourner('Head',r(Y,-s*9))
    }
    const A=this.lieu(m.haut),B=this.lieu(m.milieu),C=this.lieu(m.fin),u=B.clone().sub(A).normalize(),w=C.clone().sub(B).normalize(),plie=u.angleTo(w),but=Math.min(plie,Math.PI-angle*Math.PI/180),axe=u.clone().cross(w)
    const vers=C.clone().sub(A).normalize().lerp(dir,k).normalize()
    if(axe.lengthSq()>1e-6&&plie>but)this.tourner(m.milieu,new T.Quaternion().setFromAxisAngle(axe.normalize(),(but-plie)*k))
    this.tourner(m.haut,new T.Quaternion().setFromUnitVectors(this.lieu(m.fin).sub(this.lieu(m.haut)).normalize(),vers))
  }
  private placer(c:T.AnimationClip,image:number){
    const m=this.src?.mix??this.mix;m.stopAllAction();const a=m.clipAction(c);a.play();a.clampWhenFinished=true;a.setLoop(T.LoopOnce,1);m.setTime(Math.min(c.duration-.001,Math.max(0,image/60)))
    this.root.position.set(0,0,0);this.root.rotation.set(0,0,0);this.root.scale.set(1,1,1)
    if(this.src){
      const S=this.src,M=new Map<T.Object3D,T.Quaternion>(),q=new T.Quaternion();S.racine.updateMatrixWorld(true)
      for(const o of this.ordre){const n=nom(o),r=this.repos.get(o)!,pa=o.parent&&M.get(o.parent)||new T.Quaternion(),A=this.align.get(n);o.position.copy(r[0]);o.quaternion.copy(r[1]);
        if(A){S.os.get(n)!.getWorldQuaternion(q);const w=q.clone().multiply(S.q0.get(n)!.clone().invert()).multiply(A);o.quaternion.copy(pa.clone().invert().multiply(w));M.set(o,w)}else M.set(o,pa.clone().multiply(o.quaternion))}
      this.root.updateMatrixWorld(true);const h=this.os.get('Hips')!,d=S.os.get('Hips')!.getWorldPosition(new T.Vector3()).multiplyScalar(this.hanche);h.position.copy(h.parent!.worldToLocal(d))
    }
    this.root.updateMatrixWorld(true)
  }
  private poserAuSol(){let bas=9;const v=new T.Vector3();for(const m of this.mailles){m.skeleton.update();const p=m.geometry.getAttribute('position');for(let i=0;i<p.count;i+=15){m.getVertexPosition(i,v);bas=Math.min(bas,v.applyMatrix4(m.matrixWorld).y)}}this.root.position.y-=bas;this.root.updateMatrixWorld(true)}
  /** Les pans de ceinture (os Pan…) : leurs chaînes, et le volume des jambes sur lesquelles ils glissent. */
  private ceinture(){
    const hanche=this.os.get('Hips');if(!hanche)return
    const suivre=(x:T.Object3D)=>{for(const f of x.children)if((f as T.Bone).isBone&&/^Pan/.test(nom(f))){const s=f.children.find(c=>(c as T.Bone).isBone);if(!s)continue;this.souples.push({os:f as T.Bone,repos:f.quaternion.clone(),axe:s.position.clone(),p:new T.Vector3(),v:new T.Vector3(),raideur:150,frein:11,max:2.4,pan:true,cote:/^PanB/.test(nom(f))?.05:-.055});suivre(f)}}
    const n=this.souples.length;suivre(hanche);if(this.souples.length===n)return
    hanche.updateWorldMatrix(true,true);this.devant.set(0,0,1).applyQuaternion(hanche.getWorldQuaternion(new T.Quaternion()).invert())
    // Points témoins : le devant du pantalon, un tous les quatre centimètres.
    const haut=this.os.get('Pan1')!.getWorldPosition(new T.Vector3()).y-.05,v=new T.Vector3(),cases=new Set<string>()
    for(const m of this.mailles){const G=m.geometry,P=G.getAttribute('position'),N=G.getAttribute('normal'),J=G.getAttribute('skinIndex'),W=G.getAttribute('skinWeight'),b=m.skeleton.bones.map(o=>/^(Hips|(Left|Right)(Up)?Leg)/.test(nom(o)))
      for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);if(N.getZ(i)<.2||v.z<0||v.y>haut||v.y<haut-.65)continue;let w=0;for(let e=0;e<4;e++)if(b[J.getComponent(i,e)])w+=W.getComponent(i,e);if(w<.98)continue
        const c=`${Math.round(v.x/.04)},${Math.round(v.y/.04)}`;if(!cases.has(c)){cases.add(c);this.temoins.push({m,i,p:new T.Vector3()})}}}
  }
  private devant=new T.Vector3();private temoins:{m:T.SkinnedMesh,i:number,p:T.Vector3}[]=[]
  /** Pose un point de tissu sur le pantalon s'il est dedans : le pantalon est lu comme un relief, vu de face et d'un peu au-dessus. */
  private glisser(p:T.Vector3,f:T.Vector3,l:T.Vector3,h:T.Vector3,cote:number){
    let d=0;for(const t of this.temoins){const x=t.p.x-p.x,y=t.p.y-p.y,z=t.p.z-p.z,e=x*f.x+y*f.y+z*f.z;if(e<=d-.014||e>.24)continue;const a=x*l.x+y*l.y+z*l.z-cote,b=x*h.x+y*h.y+z*h.z;if(Math.abs(a)<.07&&Math.abs(b)<.05)d=e+.014}
    if(d>0)p.addScaledVector(f,d);return d
  }
  secouer(dt:number){
    const but=new T.Vector3(),q=new T.Quaternion(),l=new T.Vector3(),n=new T.Vector3(),o=new T.Vector3();if(!dt)this.libre=false
    const f=new T.Vector3(),cote=new T.Vector3(),pente=new T.Vector3(),mi=new T.Vector3()
    if(this.temoins.length){
      for(const t of this.temoins)t.m.getVertexPosition(t.i,t.p).applyMatrix4(t.m.matrixWorld)
      f.copy(this.devant).transformDirection(this.os.get('Hips')!.matrixWorld);f.y+=.45;f.normalize();cote.set(0,1,0).cross(f).normalize();pente.crossVectors(f,cote)
    }
    for(const s of this.souples){
      s.os.quaternion.copy(s.repos);s.os.updateMatrixWorld(true);but.copy(s.axe).applyMatrix4(s.os.matrixWorld)
      const long=s.pan?but.distanceTo(o.setFromMatrixPosition(s.os.matrixWorld)):0
      // Un pan pend vers le sol, à peine retenu par la ceinture.
      if(s.pan){but.sub(o).divideScalar(long).multiplyScalar(.3);but.y-=.7;but.normalize().multiplyScalar(long).add(o)}
      if(!this.libre){s.p.copy(but);s.v.set(0,0,0);if(!s.pan)continue}
      else{const pas=Math.max(1,Math.ceil(dt*240)),h=dt/pas;for(let i=0;i<pas;i++){s.v.addScaledVector(l.subVectors(but,s.p),s.raideur*h).multiplyScalar(Math.exp(-s.frein*h));s.p.addScaledVector(s.v,h)}}
      if(s.pan)for(let i=0;i<5;i++){
        s.p.sub(o).normalize().multiplyScalar(long).add(o);let d=this.glisser(s.p,f,cote,pente,s.cote!)
        mi.lerpVectors(o,s.p,.55);const e=this.glisser(mi,f,cote,pente,s.cote!);if(e>0){s.p.addScaledVector(f,e*1.5);d+=e}
        if(d>0)s.v.multiplyScalar(.6);else break
      }
      l.copy(s.p);s.os.worldToLocal(l).normalize();n.copy(s.axe).normalize();q.setFromUnitVectors(n,l);const a=2*Math.acos(Math.min(1,Math.abs(q.w)));if(a>s.max)q.slerp(new T.Quaternion(),1-s.max/a)
      s.os.quaternion.multiply(q);s.os.updateMatrixWorld(true);if(a>s.max)s.p.copy(l.copy(s.axe).applyMatrix4(s.os.matrixWorld))
    }
    this.libre=true
  }
  /** Rend toute la mémoire de la carte graphique. Le combattant ne peut plus servir ensuite. */
  liberer(){this.root.removeFromParent();this.mix.stopAllAction();this.root.traverse(x=>{const m=x as T.SkinnedMesh;m.geometry?.dispose();m.skeleton?.dispose();const k=m.material as T.ShaderMaterial|undefined;for(const c of ['carte','relief'])(k?.uniforms?.[c]?.value as T.Texture|undefined)?.dispose();k?.dispose()})}
  flammes(v:number,t:number,g=.035){this.aura.vie.value=v;this.aura.temps.value=t;this.aura.gros.value=g;for(const a of this.auras)a.visible=v>.01}
  /** Hauteur au repos, en mètres. */
  taille(){return Math.max(...this.mailles.map(m=>this.echelle(m)))*1.74}
  lieu(n:string){return this.os.get(n)!.getWorldPosition(new T.Vector3())}
}
