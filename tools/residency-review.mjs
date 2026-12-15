// node tools/residency-review.mjs [--dev] [--baseline] [--long]
// Mesure les allocations réelles des atlas RGBA8 sur WebGL 2, mipmaps compris.
// Les objets WebGL sont uniquement les clés d'une WeakMap.
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {writeFile,mkdir} from 'node:fs/promises'
const dev=process.argv.includes('--dev'),long=process.argv.includes('--long')
const base=process.argv.includes('--baseline')
const url=dev?'http://127.0.0.1:5174/':pathToFileURL(resolve('release/Fangshift.html')).href
const target='output/eco/'
await mkdir(target,{recursive:true})
const web=await chromium.launch({channel:'chrome',headless:true})
const p=await web.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2})
const errors=[],samples=[],times=[]
p.on('pageerror',e=>errors.push(String(e)))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await p.addInitScript(()=>{
  const proto=WebGL2RenderingContext.prototype
  const textures=new WeakMap(),buffers=new WeakMap()
  const t=window.memory={atlas:0,peak:0,other:0,bytes:0,fresh:0,calls:0}
  const track=(method,fn)=>{
    const origin=proto[method]
    proto[method]=function(...args){
      const res=origin.apply(this,args)
      if(this.canvas.id==='view')fn(this,...args)
      return res
    }
  }
  track('texStorage2D',(gl,target,n,format,w,h)=>{
    if(target!==gl.TEXTURE_2D)return
    const key=w===2048&&h===2048&&n===12?'atlas':'other'
    const object=gl.getParameter(gl.TEXTURE_BINDING_2D)
    let size=0
    for(let i=0;i<n;++i)size+=Math.max(1,w>>i)*Math.max(1,h>>i)*4
    textures.set(object,{key,size})
    t[key]+=size
    if(key==='atlas')t.fresh++
    t.peak=Math.max(t.peak,t.atlas)
  })
  track('deleteTexture',(gl,tex)=>{
    const a=textures.get(tex)
    if(a){t[a.key]-=a.size;textures.delete(tex)}
  })
  track('bufferData',(gl,target,data)=>{
    if(target!==gl.ARRAY_BUFFER&&target!==gl.ELEMENT_ARRAY_BUFFER)return
    const object=gl.getParameter(target===gl.ARRAY_BUFFER?gl.ARRAY_BUFFER_BINDING:gl.ELEMENT_ARRAY_BUFFER_BINDING)
    const size=+data?.byteLength||0
    t.bytes+=size-(buffers.get(object)||0)
    buffers.set(object,size)
  })
  track('deleteBuffer',(gl,b)=>{t.bytes-=buffers.get(b)||0;buffers.delete(b)})
  track('drawElements',(gl,type,count)=>{if(count>30000)t.calls++})
  window.raf=async n=>new Promise(r=>{const step=()=>--n?requestAnimationFrame(step):r();requestAnimationFrame(step)})
})
const selector=key=>p.locator(`[data-cmd="${key}"]:visible:not([inert] *)`).first()
const hit=async(...keys)=>{for(const key of keys)await selector(key).tap({timeout:4200})}
const frame=key=>p.evaluate(n=>window.raf(n),key)
async function measure(id,delay=8){
  await frame(delay)
  const m=await p.evaluate(()=>memory)
  const mb=k=>+(m[k]/1048576).toFixed(2)
  const row={id,atlas:mb('atlas'),peak:mb('peak'),other:mb('other'),buffers:mb('bytes'),uploads:m.fresh,draws:m.calls}
  console.log(id,row.atlas,'Mio atlas |',row.buffers,'Mio maillages |',row.uploads,'envois')
  samples.push(row)
}
async function turn(id){
  // Déclencher et mesurer la première image du nouveau masque. Les avatars
  // en tête du menu ne dessinent pas de grands maillages.
  const dt=await p.evaluate(async x=>{
    const ref=performance.now(),n=memory.calls
    document.querySelector('[data-cmd="pick:'+x+'"]').click()
    do{await raf(1)}while(memory.calls<=n&&performance.now()-ref<2500)
    return performance.now()-ref
  },id)
  times.push(Math.round(dt))
}
try{
  await p.goto(url)
  await selector('play').waitFor()
  await measure('accueil')
  await hit('gallery')
  for(let i=0;i<(long?6:1);i++){
    for(const id of [1,2,3,2,0,1,3]){
      await turn(id)
      if(i===0)await measure('galerie-'+id,3)
    }
  }
  await measure('galerie-fin',33)
  await hit('photo','ph:sheet')
  await measure('studio')
  await hit('back')
  if(await selector('ph:sheet').isVisible())await hit('back')
  await hit('back','play','duel','pick:0','side:1','pick:1','accept','stage:3')
  await measure('selection',32)
  for(let i=0;i<(long?8:1);i++){
    await hit('go')
    await selector('pause').waitFor()
    await measure('match-'+i,32)
    await hit('pause','cancel','home')
    await measure('retour-'+i)
    if(long&&i<7)await hit('play','duel','pick:'+((i+1)%4),'side:1','pick:'+((i+2)%4),'accept','stage:'+(i%4))
  }
}finally{
  await web.close()
  await writeFile(target+(base?'resident-initial':'resident')+'.json',JSON.stringify({samples,times,errors},null,2))
}
console.log('première image après sélection',times,'ms')
assert.deepEqual(errors,[])
assert(samples[0].atlas>=42)
assert(times.every(v=>v<900))
if(!base){
  assert(samples.every(s=>s.atlas<=86))
  assert(samples.at(-1).buffers<18)
}
