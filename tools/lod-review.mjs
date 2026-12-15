import {build} from 'esbuild'
import {chromium} from 'playwright'
import {config} from './config.mjs'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const full=process.argv.includes('--full'),folder='output/eco/'
await mkdir(folder,{recursive:true})
const script=String.raw`
import * as T from 'three'
import {Study} from './src/study'
import {Performer} from './src/performer'
import {model} from './src/wardrobe'
const width=464,height=390
const scene=new T.Scene()
const r=new T.WebGLRenderer({antialias:true,alpha:true})
r.setSize(width,height)
const gl=r.getContext()
const a=new Uint8Array(width*height*4),b=new Uint8Array(a.length)
function compare(){
  let diff=0,pixels=0,sum=0,large=0
  for(let i=0;i<a.length;i+=4){
    if(a[i+3]<128&&b[i+3]<128)continue
    pixels++
    if(a[i+3]<128||b[i+3]<128)diff++
    const d=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3
    sum+=d
    if(d>45)large++
  }
  return {pixels,outline:diff/pixels,mean:sum/pixels,strong:large/pixels}
}
window.draw=async function(id,count){
  const m=model(id)
  await m.ready
  const p=new Performer(id,0)
  scene.add(p.root)
  const study=new Study(id),data=[]
  const camera=new T.PerspectiveCamera(30,width/height,.1,80)
  for(const [j,take] of study.clips.entries()){
    study.select(j)
    for(let s=0;s<count;s++){
      study.seek(Math.round((take.count-1)*((s*.371+.184)%1)))
      p.dye((j+s)%4)
      study.pose(p)
      p.root.rotation.y=[0,.57,-.8,1.56,2.4,-3.14,-.34,.16][s]
      p.root.updateMatrixWorld()
      const y=p.root.position.y+1.23
      camera.position.set(0,y+.34,6.45)
      camera.lookAt(0,y,0)
      function image(low,buffer){
        p.quality(low)
        r.render(scene,camera)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
        return r.info.render.triangles
      }
      const normal=image(false,a),lite=image(true,b)
      const delta=compare()
      data.push({id,j,cue:take.cue,age:study.frame,angle:s,normal,lite,...delta})
    }
  }
  p.dispose()
  return data
}
`
const b=await build({...config,write:false,entryPoints:[],stdin:{loader:'ts',contents:script,resolveDir:resolve('.')},define:{__DEV__:'false'}})
const web=await chromium.launch({channel:'chrome',headless:true})
const page=await web.newPage()
const errs=[]
page.on('pageerror',e=>errs.push(e.message))
page.on('console',e=>{if(e.type()==='error')errs.push(e.text())})
const data=[]
try{
  await page.addScriptTag({content:b.outputFiles[0].text})
  for(const id of [0,1,2,3]){
    const all=await page.evaluate(([i,n])=>window.draw(i,n),[id,full?8:2])
    data.push(...all)
    const sum=k=>all.reduce((a,f)=>a+f[k],0)/all.length
    const worst=all.reduce((a,b)=>a.outline>b.outline?a:b)
    console.log(id,all.length,'poses, triangles (couleur et encre)',sum('normal'),sum('lite'),
      '| silhouette Δ', (sum('outline')*100).toFixed(3),'% max',(worst.outline*100).toFixed(2),worst.cue,worst.age,
      '| RVB Δ',sum('mean').toFixed(2),'/255 | Δ>45', (sum('strong')*100).toFixed(2),'%')
  }
}finally{
  await web.close()
  await writeFile(folder+'positions.json',JSON.stringify(data,null,2))
}
assert.deepEqual(errs,[])
assert(data.every(f=>f.lite<f.normal*.42&&f.pixels>2600&&f.mean<12&&f.outline<.048))
