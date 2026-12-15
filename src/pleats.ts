import * as T from 'three'
import {gunzipSync} from 'fflate'
import smog from '../assets/smog.drape'
import echo from '../assets/echo.drape'

// Champ de déformation appris sur les panneaux cousus à leur topologie
// de repos. Les valeurs sont exprimées dans le repère du bassin, jamais
// dans celui de la caméra. Le temps et les numéros de coups n'interviennent pas.
const sources=[null,smog,echo,null]
const isDraped=(s:number)=>s===2||s===3||s===4||s===6
type Cut={
  w:number,h:number,n:number,k:number,step:number,rate:number,ridge:number,gain:number,
  points:Float32Array,weights:Float32Array,modes:Int8Array
}
export function chart(id:number,packed:Uint8Array,form:Uint8Array,keys:Int8Array):Cut|undefined{
  const src=sources[id]
  if(!src)return
  const b=gunzipSync(src),head=new DataView(b.buffer,b.byteOffset,b.byteLength)
  const crc=new DataView(packed.buffer,packed.byteOffset+packed.byteLength-8,4).getUint32(0,true)
  if(head.getUint32(0,true)!==1||head.getUint32(4,true)!==crc)return
  const w=head.getUint32(8,true),h=head.getUint32(12,true)
  const n=head.getUint32(16,true),k=head.getUint32(20,true)
  const step=head.getFloat32(24,true),rate=head.getFloat32(28,true)
  const ridge=head.getFloat32(32,true),gain=head.getFloat32(36,true)
  let pos=b.byteOffset+40
  const points=new Float32Array(b.buffer,pos,n*12);pos+=points.byteLength
  const weights=new Float32Array(b.buffer,pos,n*k);pos+=weights.byteLength
  const modes=new Int8Array(b.buffer,pos,w*h*k*3);pos+=modes.byteLength
  // Attribut partagé. Les 3 octets de la phalange intermédiaire, libres
  // sur le drap, codent ses coordonnées U,V à 1/32 de maille.
  const coord=new Int8Array(b.buffer,pos,b.byteLength+b.byteOffset-pos)
  let offset=0
  for(let i=0;i<keys.length/3;i++){
    if(!isDraped(form[7*i+6]))continue
    for(let d=0;d<3;d++)keys[3*i+d]=coord[offset++]
  }
  if(offset!==coord.length)throw Error('Atelier • points de couture incompatibles')
  return {w,h,k,n,step,rate,ridge,gain,points,weights,modes}
}

// Le héros affiché et son rival ont des dimensions de drapé différentes.
// Garder le produit sur les seules vues typées préserve sa cadence pendant
// la préparation du second patron. Une addition et un arrondi par mode.
function addMode(value:Float32Array,modes:Int8Array,offset:number,amplitude:number){
  for(let i=0;i<value.length;i++)value[i]+=modes[offset+i]*amplitude
}

export class Drape {
  readonly texture:T.DataTexture
  private coords=new Float32Array(12)
  private prior=new Float32Array(12).fill(NaN)
  private pixels:Uint8Array
  private coeff:Float32Array
  private value:Float32Array
  private p=new T.Vector3()
  private q=new T.Vector3()
  private inv=new T.Matrix4()
  constructor(readonly field:Cut){
    const {w,h,k}=field
    this.pixels=new Uint8Array(w*h*4).fill(128)
    this.coeff=new Float32Array(k)
    this.value=new Float32Array(w*h*3)
    const tex=this.texture=new T.DataTexture(this.pixels,w,h,T.RGBAFormat,T.UnsignedByteType)
    tex.minFilter=tex.magFilter=T.LinearFilter
    tex.wrapS=T.RepeatWrapping
    tex.flipY=false
    tex.generateMipmaps=false
    tex.needsUpdate=true
  }
  get bytes(){return this.pixels}
  // Les axes sont normalisés après la mise à longueur par la cinématique
  // inverse. Les chevilles ont moins d'influence que les genoux.
  fit(bind:T.Vector3[],joints:T.Matrix4[]){
    const inv=this.inv.copy(joints[0]).invert()
    const {p,q,coords:x,prior}=this
    for(let a=0;a<4;a++){
      const leg=6+(a%2)*6
      const end=a<2?leg+1:leg+2
      p.copy(bind[end]).applyMatrix4(joints[end-1]).applyMatrix4(inv)
      q.copy(bind[end-1])
      if(a>=2)q.applyMatrix4(joints[leg]).applyMatrix4(inv)
      p.sub(q).normalize().multiplyScalar(a>=2?.52:1).toArray(x,a*3)
    }
    let same=true
    for(let i=0;i<12;i++)if(prior[i]!==x[i]){same=false;break}
    if(same)return
    prior.set(x)
    this.solve(x)
  }
  private solve(x:Float32Array){
    const {field,coeff,value,pixels}=this
    const {points,weights,modes,k,n}=field
    let norm=field.ridge,offset=0
    coeff.fill(0)
    for(let i=0;i<n;++i){
      let d=0
      for(let j=0;j<12;j++){
        const s=x[j]-points[12*i+j]
        d+=s*s
      }
      const f=Math.exp(-field.rate*d)
      norm+=f
      for(let j=0;j<k;j++)coeff[j]+=weights[offset++]*f
    }
    const size=value.length
    value.fill(0)
    // Parcours séquentiel des modes en mémoire, une seule texture bilinéaire
    // de quelques kilo-octets par acteur et une lecture par sommet de tissu.
    for(let j=0;j<k;j++){
      const a=coeff[j]/(norm*field.step)
      addMode(value,modes,j*size,a)
    }
    for(let i=0,j=0;i<size;j+=4){
      for(let c=0;c<3;c++){
        const amount=Math.max(-127,Math.min(127,value[i++]))
        pixels[j+c]=128+Math.round(amount)
      }
    }
    this.texture.needsUpdate=true
  }
  dispose(){this.texture.dispose()}
}
