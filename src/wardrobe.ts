import * as T from 'three'
import {loadAtlas} from './atlas'
import type {GpuRelease} from './gpu-release'
import {vertex} from './sewing'
import {fibers} from './fibers'
import {clayLight,cavityLight} from './clay'
import {inks,inking} from './inking'
import {rigMask} from './masks'
import {printSource,printBox,embroidery,printFragment} from './insignia'
import {cuts} from './garments'
import {gleam} from './dyes'
import {slots} from './palette-data'
import {chart} from './pleats'
import {tailor} from './sleeves'
import {weave,paletteUniforms,paletteFragment} from './palette'
import kf from '../assets/kiba.form'
import sf from '../assets/smog.form'
import ef from '../assets/echo.form'
import of from '../assets/oni.form'
import {gunzipSync} from 'fflate'
import kiba from '../assets/kiba.mesh'
import kibaTex from '../assets/kiba.webp'
import smog from '../assets/smog.mesh'
import smogTex from '../assets/smog.webp'
import echo from '../assets/echo.mesh'
import echoTex from '../assets/echo.webp'
import oni from '../assets/oni.mesh'
import oniTex from '../assets/oni.webp'
import om from '../assets/oni-map.webp'
import kb from '../assets/kiba.fold'
import sb from '../assets/smog.fold'
import eb from '../assets/echo.fold'
import ob from '../assets/oni.fold'
import kl from '../assets/kiba.lod'
import sl from '../assets/smog.lod'
import el from '../assets/echo.lod'
import ol from '../assets/oni.lod'
const low=[kl,sl,el,ol]
const knuckles=[kb,sb,eb,ob]
const forms=[kf,sf,ef,of]
const packed=[kiba,smog,echo,oni]
const maps=[kibaTex,smogTex,echoTex,oniTex]
import km from '../assets/kiba-map.webp'
import sm from '../assets/smog-map.webp'
import em from '../assets/echo-map.webp'
const channels=[km,sm,em,om]
export type Model={id:number,field:ReturnType<typeof chart>,sleeve:ReturnType<typeof tailor>,ready:Promise<void>,g:T.BufferGeometry,lite?:T.BufferGeometry,bind:T.Vector3[],map:T.Texture,ma:T.Texture,print?:T.Texture}
// Le dessin allégé réutilise tous les attributs du modèle, la même
// armature, les normales du visage et l'atlas d'encre pleine résolution.
export function gameGeometry(m:Model,eco:boolean){
  if(!eco)return m.g
  if(m.lite)return m.lite
  const id=m.id,input=low[id],data=new DataView(input.buffer,input.byteOffset,input.byteLength)
  const crc=(a:Uint8Array)=>new DataView(a.buffer,a.byteOffset+a.byteLength-8,4).getUint32(0,true)
  const n=m.g.attributes.position.count,count=data.getUint32(16,true)
  // Les maillages en cours d'essayage peuvent précéder le dernier calcul
  // de réduction. Un indice ne peut jamais être réutilisé sur une autre coupe.
  if(data.getUint32(0,true)!==1||data.getUint32(4,true)!==crc(packed[id])||
     data.getUint32(8,true)!==crc(forms[id])||data.getUint32(12,true)!==n||!count||count%3||count>m.g.index!.count)return m.g
  const src=gunzipSync(input.subarray(20)),ids=new Uint16Array(count)
  let pos=0,previous=0
  for(let i=0;i<count;i++){
    let word=0,shift=0,value=0
    do{
      if(pos>=src.length||shift>=21)return m.g
      word=src[pos++]
      value|=(word&127)<<shift
      shift+=7
    }while(word&128)
    previous+=(value>>>1)^-(value&1)
    if(previous<0||previous>=n)return m.g
    ids[i]=previous
  }
  if(pos!==src.length)return m.g
  const g=new T.BufferGeometry()
  for(const [name,attribute] of Object.entries(m.g.attributes))g.setAttribute(name,attribute)
  g.setIndex(new T.BufferAttribute(ids,1))
  m.lite=g
  return g
}
const models:Model[]=[]
// Un seul duel à l'écran. Les 4 paires d'atlas à 2048² occuperaient
// 170,67 Mio en RGBA8 avec les niveaux de détail. Après un changement
// de page, ne conserver que deux jeux de tampons et de textures côté GPU.
// L'image HTML reste sous la gestion du navigateur, qui peut en évincer
// les pixels décodés. Les objets Three se réinitialisent au prochain rendu.
const residents=new Set<number>()
const users=new Uint8Array(4)
function modelResources(m:Model){
  return [m.map,m.ma,m.print,m.lite,m.g,m.sleeve?.texture]
}
export function collectWardrobe(batch:GpuRelease){
  // Les tenues en cache peuvent ne plus avoir de personnage à l'écran.
  // Conserver les compteurs d'utilisation et l'ordre du cache à la reprise.
  for(const id of residents)batch.add(...modelResources(models[id]))
  if(residents.size)batch.add(fibers())
}
function trim(){
  if(residents.size<=2)return
  for(const id of residents){
    if(users[id])continue
    for(const resource of modelResources(models[id]))resource?.dispose()
    residents.delete(id)
    if(residents.size<=2)break
  }
}
export function enterWardrobe(id:number){
  const m=model(id)
  users[id]++
  residents.delete(id);residents.add(id)
  trim()
  return m
}
export function leaveWardrobe(id:number){
  if(users[id])users[id]--
  trim()
}
export function model(id:number){
  if(models[id])return models[id]
  const bytes=gunzipSync(packed[id]),buffer=bytes.buffer
  const head=new Uint32Array(buffer,0,2),n=head[0],elements=head[1]
  const bind=Array.from({length:15},(_,j)=>new T.Vector3().fromArray(new Float32Array(buffer,8+j*12,3)).multiplyScalar(1.335))
  const g=new T.BufferGeometry()
  let offset=8+15*12
  const pos=new Int16Array(buffer,offset,n*3);offset+=pos.byteLength
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(pos,x=>x*1.335/9500),3))
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,offset,n*3),3,true));offset+=n*3
  g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(buffer.slice(offset,offset+n*4)),2,true));offset+=n*4
  g.setAttribute('rig',new T.BufferAttribute(new Uint8Array(buffer,offset,n*4),4));offset+=n*4
  g.setAttribute('line',new T.BufferAttribute(new Uint8Array(buffer,offset,n),1));offset+=n
  weave(g,id,n)
  rigMask(g,id)
  g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,offset,elements),1))
  const aux=gunzipSync(forms[id])
  if(aux.byteLength!==n*7)throw Error('Atelier • nombre de sommets incompatible')
  const morph=new T.InterleavedBuffer(new Int8Array(aux.buffer,aux.byteOffset,aux.byteLength),7)
  g.setAttribute('curl',new T.InterleavedBufferAttribute(morph,3,0,false))
  g.setAttribute('bent',new T.InterleavedBufferAttribute(morph,3,3,true))
  g.setAttribute('section',new T.InterleavedBufferAttribute(morph,1,6,false))
  const guide=gunzipSync(knuckles[id])
  const correction=new Int8Array(n*3)
  let pick=0
  for(let i=0;i<n;++i){
    if(aux[i*7+6]!==1)continue
    correction[i*3]=guide[pick++]
    correction[i*3+1]=guide[pick++]
    correction[i*3+2]=guide[pick++]
  }
  if(pick!==guide.length)throw Error('Atelier • nombre de phalanges incompatible')
  const field=chart(id,packed[id],aux,correction)
  const sleeve=tailor(id,packed[id],aux,correction)
  if(id===0)embroidery(aux,correction)
  g.setAttribute('knuckle',new T.BufferAttribute(correction,3))
  let loaded=0,done!:()=>void,failed!:(e:unknown)=>void
  const ready=new Promise<void>((ok,fail)=>{done=ok;failed=fail})
  const transfer=printSource(id)
  const got=()=>{if(++loaded===(transfer?3:2))done()}
  const map=loadAtlas(id,maps[id],got,failed)
  const ma=loadAtlas(id,channels[id],got,failed)
  const print=transfer?loadAtlas(id,transfer,got,failed):undefined
  models[id]={id,field,sleeve,ready,g,bind,map,ma,print}
  return models[id]
}
const fragment=`
varying vec3 N,V;
varying vec2 coord;
varying float metal,lining,hem;
varying vec2 thread;
varying float lamp;
uniform vec4 expression;
uniform sampler2D atlas,ma,fiberTile;
uniform float flash,clay,skin,amb,press;
uniform vec3 tint,hue,keyLight,glow,sun,bounce;
uniform vec3 lightLeft,lightRight;
uniform vec3 panels[${slots}],plateTone[${slots}];
uniform float porcelain,inspect;
varying float partID;
uniform float tone,printIn,graphic;
// La position et la normale proviennent du tissu déformé, avant le grain
// et le trait. La pente dicte le recul du point de test sous la lumière.
uniform highp sampler2DShadow shadeAtlas;
uniform mat4 shadeMatrix;
uniform vec4 shadeOpts;
uniform vec2 shadeTile;
float bodyShade(vec3 p,vec3 n,float direct){
  float gain=shadeOpts.x;
  if(gain<=0.||direct<-.42)return 0.;
  float slope=1.-clamp(direct,0.,1.);
  float bias=shadeOpts.z;
  vec3 q=(shadeMatrix*vec4(p+n*bias*(.47+.61*slope),1.)).xyz*.5+.5;
  float edge=max(abs(q.x-.5),abs(q.y-.5));
  if(edge>.49)return 0.;
  q.z-=(.49+slope*.87)*bias*(1./6.8);
  q.x=(q.x+shadeTile.x)*shadeTile.y;
  float unlit;
  if(shadeOpts.y<0.)unlit=1.-texture(shadeAtlas,q);
  else{
    vec2 texel=vec2(shadeTile.y,1.)*shadeOpts.y;
    vec2 a=texel*vec2(.615,.61),b=texel*vec2(.61,-.615);
    unlit=1.-.25*(
      texture(shadeAtlas,q+vec3(a,0.))+
      texture(shadeAtlas,q-vec3(a,0.))+
      texture(shadeAtlas,q+vec3(b,0.))+
      texture(shadeAtlas,q-vec3(b,0.)));
  }
  float band=mix(unlit,smoothstep(.15,.80,unlit),shadeOpts.w);
  return gain*band*(1.-smoothstep(.461,.49,edge))*smoothstep(-.399,.324,direct);
}
${paletteFragment}
${printFragment}
${clayLight}
${cavityLight}
void main(){
  vec3 L=normalize(keyLight);
  vec3 n=normalize(N),v=normalize(V);
  if(!gl_FrontFacing)n=-n;
  vec4 pigment=texture2D(atlas,coord);
  vec4 surface=texture2D(ma,coord);
  stencil(pigment,surface);
  vec3 c=pigment.rgb;
  vec3 material=surface.rgb;
  float intensity=max(max(c.r,c.g),c.b);
  float chroma=intensity-min(min(c.r,c.g),c.b);
  float ao=clamp(material.r*1.04-.04,0.,1.);
  float light=material.b;
  if(skin>.5){
    c=alternate(c,intensity,chroma,hue,light);
    intensity=max(max(c.r,c.g),c.b);
  }
  // Déplier la normale de la trame d'après la position après déformation.
  // Les dérivées et le mipmap ramènent la matière à l'aplat à distance.
  vec2 du=dFdx(thread), dv=dFdy(thread);
  vec3 px=-dFdx(V), py=-dFdy(V);
  // Sous le genou relevé, le tissu peut se retourner sur lui-même.
  // La normale lissée domine, sauf si le plan de la fibre change de côté.
  vec3 wave=cross(px,py);
  wave*=inversesqrt(max(1.e-26,dot(wave,wave)));
  float strain=1.-clamp(dot(wave,n),-1.,1.);
  float foldWeight=hem*(.097+.641*smoothstep(.219,1.176,strain));
  n=normalize(mix(n,wave,foldWeight));
  float aa=1.-smoothstep(.007,.027,max(length(du),length(dv)));
  vec4 grain=texture2D(fiberTile,thread)-vec4(.50196,.50196,.5,.5);
  aa*=step(.00001,abs(thread.y))*step(.00001,abs(thread.x));
  float yarn=smoothstep(.555,.815,material.g)*(1.-metal);
  float relief=aa*yarn*(1.-light);
  vec3 face=n;
  vec3 side=cross(py,n), up=cross(n,px);
  // La quatrième couche de l'encre est une hauteur en mm, avec 29 pas
  // par mm. Dérivée dans le repère du tissu déformé, elle suit les coudes,
  // les revers et les cils sans interpolation d'une tangente rigide.
  float det=dot(px,side);
  float aaPress=1.-smoothstep(.0035,.012,max(length(px),length(py)));
  float metric=press*aaPress*(.001335*255./29.);
  vec3 grad=side*dFdx(pigment.a)+up*dFdy(pigment.a);
  grad*=sign(det)*metric/max(abs(det),1.e-10);
  grad*=inversesqrt(1.+6.46*dot(grad,grad));
  vec3 t=side*du.x+up*dv.x, b=side*du.y+up*dv.y;
  vec3 slope=(t*grain.r+b*grain.g)*inversesqrt(max(1.e-18,max(dot(t,t),dot(b,b))));
  n=normalize(n-grad+slope*(.135*relief));
  vec3 emboss=normalize(face-grad*.62);
  float shade=bodyShade(-V,face,dot(face,L));
  float l=dot(emboss,L)+.196*(ao-.7);
  float ink=1.-clamp(dot(n,v),0.,1.);
  float edge=smoothstep(.536,.945,ink)*(.26+.74*max(n.y,0.));
  vec3 halfRay=normalize(v+L);
  float spec=max(dot(halfRay,n),0.);
  float gloss=1.-material.g;
  // Deux seuils de lumière dirigent le regard vers les plans du masque.
  // Sur une base sombre on conserve les différences entre poches et manches.
  float soft=smoothstep(-.472,.803,l);
  float mid=smoothstep(-.059,.024,l);
  float high=smoothstep(.496,.55,l);
  float diffuse=.416*soft+.374*mid+.21*high;
  float dark=1.-smoothstep(.2,.87,intensity);
  vec3 sc=mix(vec3(.588,.602,.682),vec3(.99,.994,1.),diffuse);
  vec3 finalColor=c*sc*(1.+dark*.07);
  vec3 reflection=vec3(.854,.91,1.);
  float mirror=metal*metal;
  float band=smoothstep(.86,.909,spec)*(1.-smoothstep(.947,.969,spec));
  float hot=smoothstep(.972,.989,spec);
  float velvet=pow(max(ink,0.),3.)*yarn;
  finalColor+=reflection*((.033+.206*mirror)*pow(spec,12.+56.*gloss)
            +(.116*mirror+.036*metal)*band+.147*hot*mirror);
  finalColor+=reflection*(.025*velvet+.033*max(0.,dot(n-face,L)));
  finalColor+=.149*dot(emboss-face,L)*(.83+.17*metal);
  finalColor+=aa*metal*grain.a*(.092+.198*spec);
  finalColor+=relief*grain.b*(.087+.049*dark);
  finalColor+=vec3(.71,.741,.94)*(.013+.019*max(-n.y,0.))*(1.-intensity);
  finalColor*=.551+.467*ao;
  // Le ciel continue d'éclairer les creux. Les yeux, diodes et liserés
  // gardent leur éclat et les lumières de la rue s'ajoutent ensuite.
  finalColor*=vec3(1.)-shade*vec3(.385,.349,.242)*(1.-smoothstep(.16,.71,max(light,lamp)));
  float exposure=(.077+.164*metal)*(.17+.83*ao)*(1.-.73*intensity);
  finalColor+=edge*reflection*exposure;
  ${inking}
  // La source rasante vient du décor et projette la même ombre au sol.
  // Un seuil franc sur les arêtes garde une découpe dessinée. Le rebond
  // diffus teinte surtout les plans sous les manches et les genoux.
  float inStage=step(.24,dot(sun,sun));
  float back=dot(face,sun);
  float veil=smoothstep(-.30,.63,back);
  float keyRim=smoothstep(.16,.29,back+.4*ink)*smoothstep(.295,.774,ink);
  float softRim=(.4+ink)*(.059+.343*edge)*(n.y+.85);
  float direct=(.088+.116*metal)*veil+(.535+.129*metal+.247*edge)*keyRim;
  float falloff=(.34+.66*ao)*(1.-.36*intensity);
  finalColor+=tint*amb*mix(softRim,direct*falloff+.23*softRim,inStage);
  finalColor+=bounce*falloff*(.185+1.092*max(0.,-face.y)+metal*.24);
  finalColor*=1.-.147*smoothstep(.769,1.,ink)*(1.-.87*edge);
  finalColor=mix(finalColor,c*(1.053+.066*diffuse)+vec3(.014,.019,.016),light);
  // Réduire la luminance sans blanchir le code couleur des combattants.
  float pulse=lamp*light*(expression.x-1.);
  finalColor+=pulse*mix(finalColor,sqrt(max(finalColor,vec3(0.))),.47)*.69;
  // Réflexion locale. Les canaux de teinte suivent le costume, le flux
  // lumineux et l'ouverture des yeux sans surexposer les aplats de la peau.
  float bloom=(1.-surface.a)*2.024;
  float flux=(.46+.54*expression.x)*(.57+.43*expression.y);
  finalColor+=bloom*flux*(.123+.134*dark+.09*mirror)*glow*(1.-light);
  // Les lampes suivent les flancs dans le repère du décor, même lorsque
  // la caméra tourne. Le rebond du sol s'estompe au-dessus des hanches.
  if(dot(lightLeft,lightLeft)>0.){
    float flank=dot(face,viewMatrix[0].xyz);
    vec3 pickup=mix(lightLeft,lightRight,smoothstep(-.4,.4,flank));
    float sideAmount=abs(flank);
    float broad=smoothstep(.22,.77,sideAmount);
    float streak=smoothstep(.23,.48,ink)*smoothstep(.34,.71,sideAmount);
    float bevel=smoothstep(.755,.856,sideAmount+.054*ink);
    float coat=(.14+.86*ao)*(1.-.58*intensity)*(1.-light);
    float scatter=(.011+.027*dark)*broad+(.326+.217*metal)*streak+(.154+.213*mirror)*bevel;
    float altitude=cameraPosition.y-dot(V,viewMatrix[1].xyz);
    float ground=1.-smoothstep(.32,1.96,altitude);
    vec3 spill=pickup*scatter*(.92+.19*ground)+bounce*(.17+.54*max(0.,-face.y))*(.53+.77*ground);
    vec3 room=max(vec3(.958)-finalColor,vec3(0.));
    finalColor+=min(room,spill*coat*smoothstep(vec3(0.),vec3(.267),room));
  }
  if(!gl_FrontFacing)finalColor*=1.-lining*.54;
  if(clay>.5){
    bool pieces=clay>1.5;
    bool picked=pieces&&inspect>=0.;
    bool mute=picked&&abs(inspect-partID)>.5;
    vec3 part=pieces?panels[int(partID+.5)]*1.17:porcelain*vec3(1.,.997,1.003);
    if(mute)part=vec3(.383,.411,.459);
    finalColor=maquette(part,normalize(mix(emboss,n,.46)),v,L,ao,shade,px,py);
    #ifdef SCULPT
    finalColor*=1.-contactShade(-V,face);
    #endif
    if(picked&&!mute)finalColor+=part*.071+vec3(.16,.18,.14)*edge;
  }
  // Tirage deux tons sur les volumes exacts pendant le changement de masque.
  // Une passe d'encre révèle le costume à partir de la tête. Le plan de
  // coupe dépend de la caméra, quelle que soit la taille de l'affiche.
  if(printIn>.0){
    float slope=V.y-.348*V.x;
    float cut=slope+printIn*3.86-1.812;
    vec2 weave=vec2(V.x+.35*V.y,V.y-.35*V.x);
    vec2 xy=fract(weave*32.)-.5;
    float wear=step(.24,dot(xy,xy));
    float border=cut-.025*wear-.052*step(.77,fract(weave.y*13.));
    vec3 plate=mix(vec3(.063,.056,.097),mix(hue,vec3(1.),.085),.094+step(.38,l)*.646+.14*wear);
    plate=mix(plate,vec3(.984,.967,.901),smoothstep(.634,.78,l)*.42+edge*.35);
    plate=mix(plate,vec3(1.,.996,.847),1.-smoothstep(.0,.032,abs(border)));
    finalColor=mix(finalColor,plate,smoothstep(-.044,-.026,border));
  }
  // Style graphique : aplats en deux tons à seuil franc, gris désaturés,
  // contours intérieurs à l'encre et une seule couleur néon par combattant
  // (sa lueur) sur les diodes et les accents saturés du costume.
  if(graphic>0.&&clay<.5&&printIn<=0.){
    float lum=dot(c,vec3(.299,.587,.114));
    vec3 grey=mix(vec3(lum),c,.25)+vec3(.006,.004,.01);
    float key=smoothstep(.0,.05,l-1.15*shade-.02);
    vec3 g=mix(grey*vec3(.5,.49,.56),grey*1.05,key);
    float pocket=1.-smoothstep(.2,.5,ao);
    g=mix(g,g*.45,pocket*.75);
    // Traits : silhouette, cassures de normale et fonds de plis.
    float contour=smoothstep(.8,.9,ink);
    float bend=length(fwidth(face))/max(length(fwidth(V)),1.e-5);
    float crease=smoothstep(14.,34.,bend)*.75;
    float fold=smoothstep(.36,.2,ao)*(1.-smoothstep(.2,.12,ao));
    float stroke=max(max(contour,crease*.85),fold*.6);
    float sat=chroma/max(intensity,.001);
    float vivid=smoothstep(.26,.5,sat)*smoothstep(.18,.4,intensity)*(1.-metal);
    vec3 pure=clamp(mix(vec3(lum),c,1.3)/max(intensity,.001),0.,1.);
    g=mix(g,pure*mix(.62,1.,key),vivid);
    g=mix(g,mix(glow,vec3(1.),.1)*1.08,light);
    // L'arène garde sa place : liseré franc de la source rasante et rebond
    // coloré dans les ombres, pour ne pas découper les combattants du décor.
    float rimCut=smoothstep(.4,.52,keyRim+.25*softRim*(1.-inStage));
    g+=tint*amb*rimCut*(.5+.3*metal)*(1.-light);
    g+=bounce*(.28+.5*max(0.,-face.y))*(1.-key)*(1.-light);
    g=mix(g,vec3(.04,.036,.05),stroke*(1.-light)*.95);
    finalColor=mix(finalColor,g,graphic);
  }
  // Le contact éclaire les volumes de profil et les pans exposés. Les creux
  // des plis et les optiques gardent le contraste propre à chaque costume.
  if(flash>0.){
    float response=(.086+.148*smoothstep(-.28,.52,l)+1.65*smoothstep(.325,.712,ink+.26*l))
      *(.154+.846*ao)*(1.-.89*light);
    vec3 hitLight=mix(vec3(1.,.945,.84),glow,.121);
    finalColor=mix(finalColor,hitLight,flash*response);
  }
  gl_FragColor=vec4(finalColor,1.);
}
`
// Le style encré est actif par défaut ; ?graphic=0 rend l'ancien nuancier en développement.
const graphicDefault=typeof __DEV__!=='undefined'&&__DEV__&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('graphic')==='0'?0:1
export function shader(m:Model,skin:number,hue:string){
  const rgb=new T.Color(hue).convertLinearToSRGB()
  const uniforms={
    ...paletteUniforms(m.g,skin),press:{value:1.64},plateTone:{value:inks(m.id)},tone:{value:1},
    glow:{value:new T.Color(gleam(m.id,skin)).convertLinearToSRGB()},
    sun:{value:new T.Vector3()},bounce:{value:new T.Vector3()},
    lightLeft:{value:new T.Vector3()},lightRight:{value:new T.Vector3()},
    shadeAtlas:{value:null as T.DepthTexture|null},shadeMatrix:{value:new T.Matrix4()},
    shadeOpts:{value:new T.Vector4(0,0,0,0)},shadeTile:{value:new T.Vector2(0,1)},
    panels:{value:cuts[m.id]},keyLight:{value:new T.Vector3(-.44,.714,.563)},
    porcelain:{value:[.887,.804,.821,.854][m.id]},inspect:{value:-1},
    printIn:{value:0},graphic:{value:graphicDefault},inkWeight:{value:graphicDefault?2.3:1},joints:{value:m.bind.map(()=>new T.Matrix4())},
    rightHip:{value:m.bind[6]},leftHip:{value:m.bind[12]},rightKnee:{value:m.bind[7]},leftKnee:{value:m.bind[13]},
    rightAnkle:{value:m.bind[8]},leftAnkle:{value:m.bind[14]},
    expression:{value:new T.Vector4(1,1,0,0)},
    sleeveMap:{value:m.sleeve?.texture??null},opening:{value:new T.Vector4()},
    overprint:{value:m.print??null},printBox:{value:printBox(m.id)},radioBox:{value:printBox(m.id,1)},
    pleatMap:{value:null as T.Texture|null},foldMetric:{value:new T.Vector3()},
    fingersA:{value:new T.Vector4()},fingersB:{value:new T.Vector4()},thumbs:{value:new T.Vector2()},
    mantle:{value:m.id===1?1:0},grip:{value:0},atlas:{value:m.map},ma:{value:m.ma},fiberTile:{value:fibers()},
    motion:{value:new T.Vector2()},flash:{value:0},clay:{value:0},skin:{value:skin},hue:{value:rgb},tint:{value:new T.Color('#ffeab7')},amb:{value:0}
  }
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment})
  const line=new T.ShaderMaterial({uniforms,defines:{OUTLINE:1},side:T.BackSide,vertexShader:vertex,fragmentShader:'void main(){gl_FragColor=vec4(.036,.029,.056,1.);}'})
  return {mat,line}
}
