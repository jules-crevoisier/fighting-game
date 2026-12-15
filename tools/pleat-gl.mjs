import * as T from 'three'
import {Drape} from '../src/pleats'
import {tension} from '../src/sleeves'

// Les bancs de mesure travaillent en transform feedback, sans moteur de
// scène. Indiquer exactement la même carte et les mêmes uniformes au GPU.
export function prepareDrape(gl,program,model,gain=1){
  const field=model.field
  if(!(field||model.sleeve)||!gain)return ()=>{}
  const bones=Array.from({length:15},()=>new T.Matrix4())
  const opening=new T.Vector4()
  const at=gl.getUniformLocation(program,'opening')
  const s=model.sleeve
  if(s){
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,s.width,s.steps*2,0,gl.RGBA,gl.UNSIGNED_BYTE,s.bytes)
    gl.uniform1i(gl.getUniformLocation(program,'sleeveMap'),1)
  }
  const before=matrices=>{
    for(let i=0;i<15;i++)bones[i].fromArray(matrices,16*i)
    if(s){
      tension(opening,s,model.bind,bones)
      gl.uniform4f(at,opening.x,opening.y,opening.z,opening.w)
    }
  }
  if(!field)return before
  const drape=new Drape(field)
  const {w,h,step}=field
  const tex=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.uniform1i(gl.getUniformLocation(program,'pleatMap'),0)
  gl.uniform3f(gl.getUniformLocation(program,'foldMetric'),1/w,1/h,step*gain*field.gain)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h)
  return matrices=>{
    before(matrices)
    drape.fit(model.bind,bones)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,drape.bytes)
  }
}
