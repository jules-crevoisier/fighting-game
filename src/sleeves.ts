import * as T from 'three'
import {gunzipSync} from 'fflate'
import smog from '../assets/smog.sleeve'
import echo from '../assets/echo.sleeve'

// Une colonne par sommet du coude ou de sa couture, une ligne par angle
// simulé. Le filtrage vertical fait la transition entre deux flexions.
// Le haut et le bas de la même carte pilotent la forme et l'éclairage.
const cloth=[null,smog,echo,null]
type Sleeve={
  texture:T.DataTexture,bytes:Uint8Array,width:number,steps:number,unit:number,limit:number
}
export function tailor(id:number,packed:Uint8Array,form:Uint8Array,keys:Int8Array):Sleeve|undefined{
  const src=cloth[id]
  if(!src)return
  const b=gunzipSync(src),head=new DataView(b.buffer,b.byteOffset,b.byteLength)
  const crc=new DataView(packed.buffer,packed.byteOffset+packed.byteLength-8,4).getUint32(0,true)
  if(head.getUint32(0,true)!==1||head.getUint32(4,true)!==crc)return
  const width=head.getUint32(8,true),steps=head.getUint32(12,true)
  const unit=head.getFloat32(16,true),limit=head.getFloat32(20,true)
  const pixels=width*steps*2
  if(!width||width>2048||steps<2||!limit||!unit||b.length!==24+width*2+pixels*3)
    throw Error('Atelier • table de flexion incorrecte')
  for(let j=0;j<width;j++){
    const i=head.getUint16(24+j*2,true)
    if(form[i*7+6]!==0||keys[3*i+2])throw Error('Atelier • patron de manche incompatible')
    keys[i*3]=(j&255)-128
    keys[i*3+1]=j>>8
    keys[i*3+2]=1
  }
  const bytes=new Uint8Array(pixels*4)
  for(let i=0,k=24+width*2;i<bytes.length;i+=4){
    bytes[i]=b[k++];bytes[i+1]=b[k++];bytes[i+2]=b[k++];bytes[i+3]=255
  }
  const texture=new T.DataTexture(bytes,width,steps*2,T.RGBAFormat,T.UnsignedByteType)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.needsUpdate=true
  return {texture,bytes,width,steps,unit,limit}
}

const arm=new T.Vector3(),forearm=new T.Vector3()
function fraction(s:Sleeve,b:T.Vector3[],j:T.Matrix4[],i:number){
  arm.subVectors(b[i+1],b[i]).transformDirection(j[i])
  forearm.subVectors(b[i+2],b[i+1]).transformDirection(j[i+1])
  const a=Math.acos(Math.max(-1,Math.min(1,arm.dot(forearm))))
  return (.5+Math.min(1,a/s.limit)*(s.steps-1))/(2*s.steps)
}
// N'appliquer le drapé qu'aux poses du solveur. Un mannequin au repos
// et une tenue à l'essayage conservent les plis originaux du patron.
export function tension(dst:T.Vector4,s:Sleeve,b:T.Vector3[],j:T.Matrix4[],gain=1){
  return dst.set(fraction(s,b,j,3),fraction(s,b,j,9),1/s.width,s.unit*.001335*gain)
}
