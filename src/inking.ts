import * as T from 'three'
import {materials,slots} from './palette-data'

/** Valeurs de la sérigraphie originale en unités sRGB sur 255. Les pigments de
 * chaque variante ont déjà leur propre courbe. On règle séparément la densité
 * des traits, le ton du tissu et le voile bleu laissé par la source froide. */
type Density=[shadow:number,body:number,cold:number]
const recipe:Record<string,Density>[]=[
  {
    foundation:[6,5,3],jaw:[3,0,2],mask:[2,1,1],kimono:[5,9,3],
    jacket:[7,7,3],silk:[1,15,4],harness:[6,1,2],linen:[3,11,2],metal:[9,-4,5],
    lamella:[4,8,2],articulation:[9,-2,4],knee:[7,5,2],shell:[8,2,2]
  },
  {
    foundation:[9,-1,4],hood:[9,7,4],visor:[16,1,3],visorMetal:[9,9,1],
    shell:[11,-2,4],strap:[13,1,3],hardware:[11,-2,4],lettering:[10,-1,4],
    lining:[9,-3,1],piping:[12,0,4],trim:[10,-2,3],boot:[10,0,4],coil:[6,0,1]
  },
  {
    foundation:[16,2,5],visor:[15,0,4],visorMetal:[13,0,4],
    hood:[12,4,4],jacket:[13,6,3],stripe:[12,3,2],pants:[6,5,4],
    collar:[12,2,3],metal:[17,-6,7],titanium:[16,-5,7],sleeve:[14,6,4],
    pauldron:[14,2,4],edging:[15,-1,3]
  },{}
]
export function inks(hero:number){
  return Array.from({length:slots},(_,i)=>{
    const chip=recipe[hero][materials[hero][i]]??[0,0,0]
    return new T.Vector3(...chip).multiplyScalar(1/255)
  })
}
export const inking=`
  if(skin<.5){
    vec3 curve=plateTone[int(paint+.5)];
    float value=dot(finalColor,vec3(.243,.682,.075));
    float low=1.-smoothstep(.102,.231,value);
    float mid=smoothstep(.068,.206,value)*(1.-smoothstep(.488,.796,value));
    vec3 extra=vec3(curve.y*mid-curve.x*low);
    extra.b-=curve.z*(1.-smoothstep(.186,.565,value));
    finalColor=max(vec3(.016,.016,.019),finalColor+extra*(1.-light)*tone);
  }
`
