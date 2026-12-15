// Étude des volumes avec les mêmes matériaux, décors et caméras que le Studio.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {mkdir,writeFile} from 'node:fs/promises'
import {config} from './config.mjs'
import {samplePlugins} from './essayage.mjs'
const arg=(name,def)=>process.argv.find(s=>s.startsWith('--'+name+'='))?.split('=')[1]??def
const tag=arg('name','argile')
if(!/^[a-z0-9_-]+$/i.test(tag))throw Error('Nom de séance invalide')
const folder='output/qa/'+tag
await mkdir(folder,{recursive:true})
const program=`
  import {Exhibit} from './src/exhibit'
  import {model} from './src/wardrobe'
  import {viewport as v} from './src/viewport'
  import {preferences} from './src/preferences'
  import * as T from 'three'
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('#view'),alpha:true,antialias:true,preserveDrawingBuffer:true})
  preferences.reduced=true
  let view,who=-1
  window.plate=async ([id,width,height,material,light,tilt,pose,time,background=1,group=1,scale=1,quality=2])=>{
    preferences.quality=quality
    if(who!==id){
      view?.dispose()
      view=new Exhibit(renderer,id,0)
      who=id
      await model(id).ready
    }
    v.w=width;v.h=height;v.ratio=width/height
    renderer.setSize(width,height)
    view.materials=material
    view.light=light
    view.sheet=!!group;view.clean=true
    view.changeFloor(background)
    view.choose(pose)
    if(pose>0)view.study.seek(time)
    view.zoom=scale
    view.angle=tilt
    view.pitch=.033
    if(!group&&scale>1.82){view.portrait=true;view.lift=-.09}
    view.draw(0,true,quality===2)
    const gl=renderer.getContext()
    const issue=gl.getError()
    if(issue)throw Error('WebGL '+issue)
    return renderer.domElement.toDataURL('image/png').split(',')[1]
  }
`
const script=await build({...config,write:false,plugins:samplePlugins,define:{__DEV__:'false'},minify:true,entryPoints:[],stdin:{contents:program,resolveDir:process.cwd(),loader:'ts'}})
const browser=await chromium.launch({channel:'chrome',headless:true}).catch(()=>chromium.launch({headless:true}))
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.setContent('<div id="game"><canvas id="view"></canvas></div>')
  await page.addScriptTag({content:script.outputFiles[0].text})
  const full=process.argv.includes('--full'),hd=process.argv.includes('--hd')
  const ids=arg('ids','0,1,2,3').split(',').map(Number)
  for(const id of ids){
    let count=0
    const render=async (name,...config)=>{
      const png=await page.evaluate(opts=>window.plate(opts),[id,...config])
      if(errors.length)throw Error(errors.join('\n'))
      await writeFile(folder+'/'+id+'-'+name+'.png',Buffer.from(png,'base64'))
      count++
    }
    for(const material of arg('mat','1,2').split(',').map(Number)){
      const mode=['encre','argile','pieces'][material]
      await render(mode,hd?2100:1254,hd?1080:660,material,0,0,0,0)
      if(material===1||full)await render(mode+'-masque',hd?970:670,hd?980:602,material,0,id===1?.371:-.439,0,0,1,0,3.37)
      if(full){
        for(const light of [0,1,2,3]){
          await render(mode+'-lumiere'+light,808,722,material,light,.41,3,14,1,0,1.3,1)
          await render(mode+'-scene'+light,752,372,material,light,-.57,5,21,light+3,0,1,light%3)
        }
      }
    }
    console.log(id,count,'vues')
  }
}finally{await browser.close()}
