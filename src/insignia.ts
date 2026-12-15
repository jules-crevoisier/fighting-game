import * as T from 'three'
import {stamps,stitch} from './palette-data'
import smog from '../assets/smog-print.webp'
import echo from '../assets/echo-print.webp'

// La racine d'un combattant se retourne pour garder son bras fort au
// premier plan. La broderie de Kiba suit la capuche dans les deux sens.
// L'écart entre les courbes tient dans les deux triplets signés laissés
// libres par les phalanges sur ce tissu.
export function embroidery(aux:Uint8Array,extra:Int8Array){
  const [offset,encoded]=stitch
  const samples=atob(encoded)
  if(!samples.length||samples.length%9||offset+samples.length/9>aux.length/7)throw Error('Insigne de capuche incompatible')
  for(let i=0,v=offset;i<samples.length;i+=9,v++){
    if(aux[v*7+6]!==0)throw Error('Broderie hors du patron')
    for(let d=0;d<3;d++){
      aux[v*7+d]=samples.charCodeAt(i+d)
      extra[v*3+d]=samples.charCodeAt(i+d+3)
      aux[v*7+d+3]=samples.charCodeAt(i+d+6)
    }
    aux[v*7+6]=13
  }
}
export function printBox(id:number,slot=0){return new T.Vector4().fromArray(stamps[id],slot*4)}
export function printSource(id:number){return id===1?smog:id===2?echo:null}

// Sur les manches les plis sous l'impression n'ont pas changé de place.
// Le haut de la petite texture contient la teinte et le relief, le bas
// contient les quatre canaux de finition du même rectangle.
export const printFragment=`
uniform sampler2D overprint;
uniform vec4 printBox,radioBox;
varying float reversePrint;
void stencil(inout vec4 pigment,inout vec4 surface){
  if(reversePrint<.5||printBox.z<=0.)return;
  vec2 original=coord*2048.;
  vec2 shrink=1./vec2(textureSize(overprint,0));
  vec2 px=dFdx(original)*shrink,py=dFdy(original)*shrink;
  vec2 texel=original-printBox.xy;
  vec2 screenMin=min(texel,printBox.zw-texel);
  if(min(screenMin.x,screenMin.y)<4.){
    if(radioBox.z<=0.)return;
    texel=original-radioBox.xy;
    screenMin=min(texel,radioBox.zw-texel);
    texel.y+=printBox.w;
  }
  float space=min(screenMin.x,screenMin.y);
  if(space<4.)return;
  vec2 p=texel*shrink;
  float a=smoothstep(4.,14.,space);
  pigment=mix(pigment,textureGrad(overprint,p,px,py),a);
  surface=mix(surface,textureGrad(overprint,p+vec2(0.,.5),px,py),a);
}`
