// Inspection numérique de la sortie du shader d'animation avec WebGL2.
// Les matrices viennent des poses exportées. Pas de deuxième version du
// calcul du tissu côté CPU. Les valeurs sont dans les unités du moteur.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {config} from './config.mjs'
import {sampleRoot,samplePlugins} from './essayage.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const source=String.raw`
import * as T from 'three'
import {model} from './src/wardrobe'
import {Performer} from './src/performer'
import {cover} from './src/cover'
import {garmentProbe} from './tools/garment-probe.mjs'
import {vertex} from './src/sewing'
import {prepareDrape} from './tools/pleat-gl.mjs'
T.TextureLoader.prototype.load=function(_url,onLoad){const t=new T.Texture();onLoad?.(t);return t}
window.audit=async function({info,ids,clips,id,step,probe,targets,pattern,gain,fitted,poster,wind,offset,greeting}){
 const gl=document.createElement('canvas').getContext('webgl2')
 if(!gl)throw Error('Contexte WebGL 2 requis')
 const program=gl.createProgram()
 function attach(type,code){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,code)
   gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(program,shader)
 }
 const pre='#version 300 es\nprecision highp float;\n#define attribute in\n#define varying out\nuniform mat4 modelViewMatrix,projectionMatrix;uniform mat3 normalMatrix;in vec3 position,normal;in vec2 uv;\n'
 attach(gl.VERTEX_SHADER,pre+vertex)
 attach(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}')
 gl.transformFeedbackVaryings(program,['V','N'],gl.INTERLEAVED_ATTRIBS)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.uniform1f(gl.getUniformLocation(program,'mantle'),id===1?1:0)
 const m=model(id),attrs=m.g.attributes
 for(const [name,a] of Object.entries(attrs)){
   const loc=gl.getAttribLocation(program,name)
   if(loc<0)continue
   const x=new Float32Array(a.count*a.itemSize)
   for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)x[i*a.itemSize+j]=a.getComponent(i,j)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,x,gl.STATIC_DRAW)
   gl.enableVertexAttribArray(loc)
   gl.vertexAttribPointer(loc,a.itemSize,gl.FLOAT,false,0,0)
 }
 const N=attrs.position.count
 if(N!==info.v||m.g.index.count!==3*info.f)throw Error('Géométrie et patron incohérents')
 const i4=new T.Matrix4(),i3=new T.Matrix3()
 const u=k=>gl.getUniformLocation(program,k)
 gl.uniformMatrix4fv(u('modelViewMatrix'),false,i4.elements)
 gl.uniformMatrix4fv(u('projectionMatrix'),false,i4.elements)
 gl.uniformMatrix3fv(u('normalMatrix'),false,i3.elements)
 const pivots={rightHip:6,leftHip:12,rightKnee:7,leftKnee:13,rightAnkle:8,leftAnkle:14}
 for(const [k,i] of Object.entries(pivots))gl.uniform3fv(u(k),m.bind[i].toArray())
 const joints=u('joints'),grip=u('grip'),motion=u('motion'),expression=u('expression')
 const data=new Float32Array(N*6)
 const buffer=gl.createBuffer()
 gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
 gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,data.byteLength,gl.STREAM_READ)
 gl.enable(gl.RASTERIZER_DISCARD)
 const stats={id:ids[id],frames:0,vertices:N,triangles:info.f,peak:0,clips:{}}
 const order=new Uint16Array(N),cloth=new Uint8Array(N),shoe=new Uint8Array(N)
 for(let j=0;j<info.groups.length;j++){
    const [title,start,n]=info.groups[j]
    order.fill(j,start,start+n)
    if(/^(Talon|Tarse|Patte|Basket|Tabi|Pied|Botte|Semelle)/.test(title))shoe.fill(1,start,start+n)
    if(/^(Doublure • poncho|Imperméable|Jupe • |Sous-veste|Ruban|Sangle|Pochette|Sac|Cordon|Dragonne)/.test(title))cloth.fill(1,start,start+n)
 }
 const checker=probe?garmentProbe(m.g,info.groups,m.bind):null
 const sampled=[]
 if(poster){
   const hero=new Performer(id),u=hero.mat.uniforms
   const frames=[]
   for(let i=0;i<poster;i++){
     const t=offset+(greeting?1.77:19.63)*i/poster
     cover(hero,t,1,false,greeting?t-offset:99)
     frames.push({time:t,wind:u.motion.value.y,grip:u.grip.value,height:0,expression:u.expression.value.toArray(),
       bones:hero.bones.map(b=>b.toArray()),a:u.fingersA.value.toArray(),b:u.fingersB.value.toArray(),thumb:u.thumbs.value.toArray()})
   }
   clips=[{key:'portrait',frames,impacts:[]}]
   sampled.push([0,N])
 }
 if(pattern||fitted)for(const [name,start,count] of info.groups){
   if(['Imperméable','Doublure • poncho','Sous-veste','Jupe • pan gauche'].includes(name))sampled.push([start,count])
 }
 const bend=prepareDrape(gl,program,m,pattern?0:gain)
 const last=new Float32Array(16*15)
 for(const clip of clips){
   let a=stats.clips[clip.key]={min:0,worst:0,shoe:100,clipping:0,frames:0,missing:0}
   const size=clip.frames.length
   const drape=new Float32Array(size*3*sampled.reduce((n,[,b])=>n+b,0))
   let cursor=0
   for(let k=0;k<size;k++){
    if(targets.length?!targets.includes(clip.key+'-'+k):k%step!==0&&k!==size-1&&!clip.impacts.includes(k))continue
    const f=clip.frames[k]
    for(let i=0;i<15;i++)last.set(f.bones[i],16*i)
    bend(last)
    gl.uniformMatrix4fv(joints,false,last);gl.uniform1f(grip,f.grip)
    if(poster){
      gl.uniform4fv(u('fingersA'),f.a)
      gl.uniform4fv(u('fingersB'),f.b)
      gl.uniform2fv(u('thumbs'),f.thumb)
    }
    gl.uniform2f(motion,f.time+(poster?0:offset),f.wind??wind)
    gl.uniform4fv(expression,f.expression??[1,1,0,0])
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer)
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArrays(gl.POINTS,0,N)
    gl.endTransformFeedback()
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,data)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Lecture des sommets')
    if(targets.length){
      let binary=''
      const bytes=new Uint8Array(data.buffer)
      for(let j=0;j<bytes.length;j+=8192)binary+=String.fromCharCode(...bytes.subarray(j,j+8192))
      ;(stats.raw??={})[clip.key+'-'+k]=btoa(binary)
    }
    if(poster||pattern||fitted)for(const [start,count] of sampled)for(let j=start*6;j<(start+count)*6;j+=6){
      drape[cursor++]=-data[j];drape[cursor++]=-data[j+1];drape[cursor++]=-data[j+2]
    }
    checker?.measure(data,clip.key,k)
    let sole=10,below=0
    for(let j=0;j<N;j++){
     const x=-data[j*6],y=-data[j*6+1]+f.height,z=-data[j*6+2]
     const q=Math.max(Math.abs(x),Math.abs(y),Math.abs(z))
     const length=data[j*6+3]**2+data[j*6+4]**2+data[j*6+5]**2
     if(!Number.isFinite(q+length)||length<.98||length>1.02||q>6.)throw Error(JSON.stringify({id,clip:clip.key,k,j,x,y,z,length,part:info.groups[order[j]]}))
     stats.peak=Math.max(stats.peak,q)
     if(shoe[j]&&y<sole)sole=y
     if(y<-.022)below++
     if(y<a.min){
       a.min=y
       a.worst=k
       a.piece=info.groups[order[j]][0]
       a.cloth=!!cloth[j]
     }
    }
    a.frames++;stats.frames++
    if(f.height<.001&&!['ko','down','rise','launch','jump','airPunch','airKick'].includes(clip.key)){
      a.shoe=Math.min(a.shoe,sole)
      if(sole>.038&&sole!==10)a.missing++
    }
    a.clipping=Math.max(a.clipping,below)
   }
   if(cursor){
     const x=new Uint8Array(drape.buffer,0,cursor*4)
     for(let i=0;i<x.length;i+=786432){
       let raw=''
       const m=Math.min(x.length,i+786432)
       for(let j=i;j<m;j+=8192)raw+=String.fromCharCode(...x.subarray(j,Math.min(m,j+8192)))
       await window.frameBlock(ids[id],btoa(raw))
     }
   }
   a.min=+a.min.toFixed(5);a.shoe=+a.shoe.toFixed(5)
 }
 gl.getExtension('WEBGL_lose_context')?.loseContext()
 if(checker)stats.stress=checker.stats
 return stats
}
`
const {outputFiles}=await build({...config,plugins:samplePlugins,write:false,entryPoints:[],stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'}})
const ids=['kiba','smog','echo','oni']
const browser=await chromium.launch({channel:'chrome',headless:true})
const gain=Number(process.argv.find(q=>q.startsWith('--gain='))?.slice(7)??1)
const pattern=process.argv.includes('--patron')
const fitted=process.argv.includes('--fitted')
if(fitted&&pattern)throw Error('Choisir soit le patron linéaire, soit la pose du moteur')
const arg=name=>Number(process.argv.find(q=>q.startsWith('--'+name+'='))?.split('=')[1]??0)
const poster=arg('cover'),wind=arg('wind'),offset=arg('offset'),greeting=process.argv.includes('--greeting')
if(poster&&(pattern||fitted))throw Error('Échantillonner une seule séquence')
const step=poster||pattern||fitted||process.argv.includes('--full')?1:7
const probe=process.argv.includes('--panels')
const qa=sampleRoot+'output/qa/'
await mkdir(qa,{recursive:true})
const json=async name=>JSON.parse(await readFile(sampleRoot+'output/mesh/'+name+'.json','utf8'))
try{
 const page=await browser.newPage()
 const frames=[]
 if(pattern||fitted||poster)await page.exposeFunction('frameBlock',(id,b64)=>{frames.push(Buffer.from(b64,'base64'))})
 await page.addScriptTag({content:outputFiles[0].text})
 const inputs=process.argv.filter(x=>ids.includes(x))
 for(const name of (inputs.length?inputs:ids)){
    const info=await json(name)
    const {clips}=await json(name+'.poses')
    const targets=process.argv.find(s=>s.startsWith('--positions='))?.slice(12).split(',')??[]
    const data=await page.evaluate(x=>window.audit(x),{info,ids,id:ids.indexOf(name),clips,step,probe,targets,pattern,gain,fitted,poster,wind,offset,greeting})
    if(frames.length){
      await writeFile(qa+name+(poster?'-cover.bin':fitted?'-fitted.bin':'-drape.bin'),Buffer.concat(frames))
      frames.length=0
    }
    if(targets.length){
      for(const key of targets)await writeFile(qa+name+'-'+key+'.bin',Buffer.from(data.raw[key],'base64'))
      console.log(name,targets.join(' '))
      continue
    }
    await writeFile(qa+(poster?'affiche-':'tissu-')+name+'.json',JSON.stringify(data,null,2))
    console.log(name,data.frames,data.vertices,data.triangles,'max',data.peak.toFixed(3))
    if(probe)for(const [mesh,series] of Object.entries(data.stress)){
      const flat=Object.values(series).flat()
      const span=['flips','shear','fold','edgeOn','max'].map(x=>(flat.reduce((a,f)=>a+f[x],0)/flat.length).toFixed(2)+'/'+Math.max(...flat.map(f=>f[x])))
      console.log(mesh,span.join(' '))
    }
    for(const [key,c] of Object.entries(data.clips))if(c.min<-.006||c.missing)console.log(key,c.worst,Math.round(c.min*1000),c.piece??'',c.clipping,'en vol',c.missing)
 }
}finally{await browser.close()}
