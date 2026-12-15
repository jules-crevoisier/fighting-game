// Prévisualisation du cadrage et vérification des positions projetées.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {config} from './config.mjs'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const source=String.raw`
import * as T from 'three'
import {Director} from './src/direction'
import {Hud} from './src/hud'
import {Combat} from './src/combat'
import {model} from './src/wardrobe'
import {preferences} from './src/preferences'
import {resize,viewport} from './src/viewport'
import {styling} from './src/styling'
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#view'),alpha:true,antialias:true,preserveDrawingBuffer:true})
document.querySelector('#boot').remove()
let game,film,hud,frame,side,t0,maneuver
const p=new T.Vector3(),events=[],drawn=[0,0]
window.ready=Promise.all([styling(),...[0,1,2,3].map(id=>model(id).ready)])
window.checkPause=()=>{
  const b=document.querySelector('button[data-cmd="pause"]')
  if(!b||b.ariaLabel!=='Pause'||b.disabled)throw Error('Pause inaccessible')
  const box=b.getBoundingClientRect()
  if(box.width<48||box.height<44)throw Error('Pause trop petite')
  const salute=document.querySelector('#ui').classList.contains('salute')
  const target=salute?box:b.querySelector('.timer').getBoundingClientRect()
  for(const u of [.15,.5,.85])for(const v of [.15,.5,.85]){
    const control=document.elementFromPoint(target.left+target.width*u,target.top+target.height*v)
    if(control?.closest('button')!==b)throw Error('Zone de pause inerte ou recouverte')
  }
}
window.start=({id,other,stage,second=false,intro=false,reduce=false,dist=2.1,hudOff=false,skins=[0,0],eco=false,pattern=0})=>{
  film?.dispose()
  preferences.reduced=reduce
  preferences.quality=eco?0:1
  resize(renderer)
  game=new Combat({p1:second?other:id,p2:second?id:other,mode:'local',intro,wins:2})
  film=new Director(renderer,stage,game,skins)
  for(const [i,actor] of film.team.entries()){
    const mesh=actor.root.children.find(child=>child.material===actor.mat)
    const before=mesh.onBeforeRender
    mesh.onBeforeRender=function(...args){drawn[i]++;return before.apply(this,args)}
  }
  hud=new Hud({mode:'duel',hero:game.fighters[0].id,rival:game.fighters[1].id},0,game,false,false,skins)
  side=second?1:0
  game.fighters[side].meter=100
  if(!intro){
    game.fighters[0].x=-dist/2
    game.fighters[1].x=dist/2
  }
  t0=intro?76:0; maneuver=pattern
  frame=0;events.length=0
  document.querySelector('#ui').style.visibility=hudOff?'hidden':'visible'
  film.render(0,0)
}
window.advance=(to)=>{
  const frames=[]
  const clock=document.querySelector('.timer').getBoundingClientRect().bottom
  for(;frame<=to;frame++){
    const d=side?-1:1
    const play=maneuver===1?{up:frame===3||frame===52,right:d===1,left:d<0,heavy:frame===20,light:frame===70}:maneuver===2?{up:frame===0,skill:frame===20}:{super:frame===t0}
    const freeze=game.freeze
    const list=game.step(side?{}:play,side?play:{})
    for(const ev of list){
      film.event(ev);hud.event(ev,game)
      events.push([frame,ev.type,ev.action,ev.damage])
    }
    hud.update(game,1/60)
    drawn.fill(0)
    film.render(1/60,freeze?0:1/60)
    const fighters=film.team.map((hero,i)=>{
      const project=joint=>{
        p.copy(joint).applyMatrix4(hero.root.matrixWorld).project(film.screenCamera(i))
        if(!isFinite(p.x+p.y+p.z))throw Error('Projection non finie')
        return [+(p.x*.5+.5).toFixed(4),+(.5-.5*p.y).toFixed(4)]
      }
      const state=game.fighters[i]
      let clearance
      if(maneuver&&i===side&&state.y>.35){
        // Mesurer le contour haut du vrai masque, oreilles et cornes incluses.
        // L'articulation seule peut rester visible sous un bouton trop bas.
        const mesh=hero.root.children.find(child=>child.material===hero.mat)
        const {position,rig}=mesh.geometry.attributes
        let top=1
        for(let v=0;v<position.count;v++){
          if(rig.getX(v)!==2)continue
          p.fromBufferAttribute(position,v).applyMatrix4(hero.bones[2]).applyMatrix4(hero.root.matrixWorld).project(film.screenCamera(i))
          top=Math.min(top,.5-.5*p.y)
        }
        clearance=+(top*viewport.h-clock).toFixed(2)
      }
      return {drawn:drawn[i],head:project(hero.joints.head),feet:hero.joints.feet.map(project),action:state.action,age:state.age,clearance}
    })
    for(const a of document.getAnimations()){
      if(a.pending||a.playState!=='paused'){a.pause();a.currentTime=0}
      a.currentTime+=1000/60
    }
    const double=film.screenCamera(0)!==film.camera
    if(double!==document.getElementById('ui').classList.contains('salute'))throw Error('Projection et interface désynchronisées')
    frames.push({frame,fighters,freeze:game.freeze,phase:game.phase,double})
  }
  return {frames,events}
}
window.finish=()=>film.dispose()
`
const {outputFiles}=await build({...config,write:false,entryPoints:[],stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'}})
const html=await readFile('index.html','utf-8')
const browser=await chromium.launch({channel:'chrome',headless:true})
const captures=process.argv.includes('--captures'),full=process.argv.includes('--full')
const dest='output/playwright/camera/'
await mkdir(dest,{recursive:true})
const issues=[],failures=[]
const combos=[
 {id:0,other:1,stage:1,dist:1.55,last:50},
 {id:1,other:2,stage:2,dist:1.696,last:54},
 {id:2,other:3,stage:0,dist:2.495,last:51},
 {id:3,other:0,stage:3,dist:2.37,last:30}
]
let count=0,runs=0,portraits=0,posters=0
const clearances=[null,null,null,null]
try{
 const page=await browser.newPage({viewport:{width:896,height:414},isMobile:true,hasTouch:true})
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
 page.on('pageerror',err=>failures.push(err.message))
 await page.setContent(html.replace(/<script[^>]*>.*?<\/script>/g,'').replace(/<link[^>]*>/g,''))
 await page.addScriptTag({content:outputFiles[0].text})
 await page.evaluate(()=>window.ready)
 async function run(spec,times,tag,shot=false){
    await page.evaluate(data=>window.start(data),spec)
    let latest=[]
    const bounds=[]
    runs++
    for(const t of times){
      const {frames,events}=await page.evaluate(to=>window.advance(to),t)
      if(!spec.hudOff)await page.evaluate(()=>window.checkPause())
      latest=events
      for(const {frame,fighters,freeze,phase,double} of frames){
        if(double)posters++
        if(!!(spec.intro&&!spec.reduce&&frame<41)!==double)failures.push({tag,frame,double})
        count++
        // Déduire l'acteur visible des vrais appels WebGL. Pendant les
        // huit images du portrait, le plan de jeu est hors antenne.
        const visible=fighters.filter(f=>f.drawn!==0)
        if(visible.length===1){
          portraits++
          const actor=visible[0],[x,y]=actor.head
          const allowed=phase==='fight'&&freeze>0&&actor.action==='super'&&actor.age===0&&!spec.reduce
          if(!allowed||x<.26||x>.74||y<.28||y>.68)failures.push({tag,frame,portrait:actor,allowed})
        }else if(visible.length!==2)failures.push({tag,frame,empty:true})
        for(const [i,f] of fighters.entries()){
          if(!f.drawn)continue
          const [x,y]=f.head
          if(f.clearance!==undefined){
            const id=spec.id
            clearances[id]=Math.min(clearances[id]??Infinity,f.clearance)
            if(f.clearance<0)failures.push({tag,i,frame,clearance:f.clearance})
          }
          if(double&&(Math.abs(x-(i?.75:.25))>.095||y<.30||y>.414))failures.push({tag,i,frame,mask:f.head})
          if((x<.02||x>.98||y<.036||y>.98))failures.push({tag,i,frame,head:f.head})
          if(x<.097||x>.903||y<.148||y>.95)bounds.push({tag,i,frame,head:f.head})
        }
      }
      if(shot&&captures)await page.screenshot({path:dest+tag+'-'+t+'.png'})
    }
    if(bounds.length)issues.push([tag,bounds.length,bounds[0]])
    if(shot)console.log(tag,latest.filter(x=>x[1]==='hit').map(a=>a[0]))
 }
 for(const spec of combos){
   const tag='hero'+spec.id
   await run(spec,[9,17,spec.last,spec.last+8,78],tag,true)
 }
 await run({...combos[0],intro:true},[0,6,16,26,32,37,41,44,54,68,82,97],'entree',true)
 if(captures)await run({...combos[0],stage:2,id:2,other:3,intro:true},[0,6,15,23,31,36,39,42,45,49],'entree-b',true)
 if(captures||full){
    for(const [width,height] of [[572,572],[1064,412]]){
      await page.setViewportSize({width,height})
      for(const row of combos){
        const id=row.id,other=width===572?3-id:id
        await run({...row,id,other,intro:true,eco:width===572,skins:[id,3-id]},[6,22,32,49],'salut-'+width+'-'+id,true)
      }
    }
 }
 if(full)for(const [width,height] of [[600,600],[640,480],[760,360],[980,396]]){
    await page.setViewportSize({width,height})
    for(const data of combos){
      for(let other=0;other<4;other++)await run({...data,other,intro:true,reduce:height===480&&other===data.id,skins:[other,data.id]},[76],[width,data.id,'duel',other].join('-'))
      for(const pattern of [1,2])await run({...data,dist:3.26,pattern},[101],[width,data.id,'jump',pattern].join('-'))
      for(const [dist,second,reduce] of [[.93,true,false],[data.dist,true,false],[5.41,false,false],[data.dist,false,true]]){
        await run({...data,dist,second,reduce},[101],[width,data.id,dist,second,reduce].join('-'))
      }
    }
 }
 if(full){
    await page.setViewportSize({width:480,height:270})
    await run({...combos[0],intro:true},[10,63],'pause-480',true)
    for(const data of combos){
      await run({...data,dist:3.26,pattern:1},[22,71],'saut-480-'+data.id,true)
    }
    if(clearances.some(v=>!Number.isFinite(v)))throw Error('Un des quatre masques manque au contrôle aérien')
    console.log('Marge minimale des masques en saut (px)',clearances)
 }
 await page.evaluate(()=>window.finish())
}finally{await browser.close()}
await writeFile(dest+'audit.json',JSON.stringify({runs,count,portraits,posters,clearances,issues,failures},null,2))
console.log({runs,count,portraits,posters,issueCount:issues.length,failures:failures.length},issues.slice(0,3))
if(!portraits)throw Error('Aucun très gros plan pendant les Supers')
if(failures.length)throw Error('Cadrage ou compilation '+JSON.stringify(failures[0]))
