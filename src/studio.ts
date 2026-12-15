import * as T from 'three'
import {Performer as Fighter} from './performer'
import {display,ready,oppositePose} from './pose'
import {motion} from './motions'
import {Combat,type Action} from './combat'
import {model} from './wardrobe'
import {wear} from './lookbook'
import {cover} from './cover'
import {bakeoff} from './bakeoff'

// Atelier local de comparaison. Retiré de la distribution par esbuild.
export function studio(){
  const p=new URLSearchParams(location.search)
  const n=(x:string,y=0)=>Number(p.get(x)??y)
  document.body.style.cssText='margin:0;overflow:hidden;background:'+(p.has('clear')?'transparent':p.has('clay')?'#35353b':p.has('bg')?'#'+p.get('bg'):'#d9cfb8')
  for(const el of document.querySelectorAll('canvas'))el.style.cssText='position:absolute;inset:0'
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('#view')!,alpha:true,antialias:true,preserveDrawingBuffer:true})
  const scene=new T.Scene()
  const camera=p.has('ortho')?new T.OrthographicCamera(-1,1,1,-1,.1,80):new T.PerspectiveCamera(26,innerWidth/innerHeight,.1,80)
  const shots=p.has('shots')
  const turns=(p.get('shots')??p.get('turns')??'').split(',')
  const count=n('cols',turns.length)
  const height=n('ortho',2.8),rows=Math.ceil(turns.length/count)
  const fighters=turns.map((entry,i)=>{
    const [move,age,angle,who,key,side]=shots?entry.split('@'):[undefined,undefined,entry]
    const f=new Fighter(who?Number(who):n('id'),n('skin'))
    if(side&&move==='rest')f.root.scale.x=Number(side)
    if(p.has('eco'))f.quality(true)
    if(p.has('elbow'))f.sleeveGain=n('elbow',1)
    if(p.has('tailor'))f.tailoring(n('tailor',1))
    f.mat.uniforms.printIn.value=n('printIn')
    if(p.has('graphic'))f.mat.uniforms.graphic.value=n('graphic')
    if(p.has('inkWeight'))f.mat.uniforms.inkWeight.value=n('inkWeight')
    scene.add(f.root)
    const state=new Combat({p1:f.index,p2:1,mode:'training'}).fighters[0]
    state.age=age?Number(age):n('frame')
    state.action=(move==='rest'?null:move??p.get('action')) as Action
    state.duration=n('duration',state.duration)
    if(state.action==='jump'||state.action==='airPunch'||state.action==='airKick'){
      const flight=state.age+(state.action==='jump'?1:state.action==='airPunch'?10:12)
      state.vy=9.12-flight*24.9/60
      state.y=Math.max(0,flight*(9.12-.5*24.9*(flight+1)/60)/60)
      state.onGround=false
    }
    f.root.rotation.y=angle?Number(angle):n('angle')
    f.root.position.x=(i%count-(count-1)*.5)*n('span',1.8)+n('kx')
    f.root.position.y=((rows-1)*.5-Math.floor(i/count))*height/rows
    if(p.has('detail')){
      const bone=n('detail')
      const offset=f.bind[bone].clone().add(new T.Vector3(n('dx'),n('dy'),n('dz'))).applyEuler(f.root.rotation)
      f.root.position.sub(offset)
    }
    f.mat.uniforms.clay.value=Number(p.has('clay'))
    if(p.has('tone'))f.mat.uniforms.tone.value=n('tone')
    if(p.has('stamp'))f.mat.uniforms.press.value=n('stamp')
    f.mat.uniforms.grip.value=n('grip')
    f.mat.uniforms.expression.value.set(n('lit',1),n('eye',1),n('jaw'),n('spin'))
    if(p.has('study')){
      const g=model(f.index).g,{position,rig,section}=g.attributes
      const palette=new Float32Array(position.count*3)
      for(let j=0;j<position.count;j++){
        const s=section.getX(j),b=rig.getX(j)
        let col=[.25,.25,.29]
        if(s===2)col=[.05,.26,.45]
        else if(s===3)col=[.97,.59,.22]
        else if(s===4)col=[.56,.96,.72]
        else if(b===6)col=[.49,.18,.41]
        else if(b===7)col=[.08,.44,.28]
        else if(b===12)col=[.83,.08,.07]
        else if(b===13)col=[.1,.95,.1]
        palette.set(col,j*3)
      }
      g.setAttribute('layerCheck',new T.BufferAttribute(palette,3))
      f.mat.vertexShader='attribute vec3 layerCheck;varying vec3 study;'+f.mat.vertexShader.replace('void main(){','void main(){study=layerCheck;')
      f.mat.fragmentShader='varying vec3 study,N;void main(){ gl_FragColor=vec4((gl_FrontFacing?study:vec3(.06,.018,.14))*(.56+.44*abs(N.z)),1.); }'
    }
    f.line.visible=!p.has('noInk')&&!p.has('study')
    return {f,state,key,side}
  })
  const bench=p.has('glb')?bakeoff(scene,p):null
  ;(window as any).studioBench={p,fighters,bench}
  let loaded=false
  // ?mix=<clip Meshy> : joue un clip Mixamo sur les modèles (rig.driven=false).
  const mixers:{f:typeof fighters[number]['f'],m:T.AnimationMixer}[]=[]
  const mixing=__DEV__&&p.has('mix')?import('./clips').then(({loadClips})=>Promise.all(fighters.map(async({f})=>{
    await f.rigReady
    if(!f.rig)return
    const clip=(await loadClips(f.index)).find(c=>c.name===p.get('mix'))
    if(!clip)return
    const m=new T.AnimationMixer(f.rig.root);m.clipAction(clip).play()
    f.rig.driven=false;mixers.push({f,m})
  }))):null
  Promise.all([...fighters.map(({f})=>model(f.index).ready),...fighters.map(({f})=>f.rigReady),bench?.ready,mixing]).then(()=>loaded=true)
  function tick(){
    if(renderer.domElement.width!==innerWidth||renderer.domElement.height!==innerHeight){
      renderer.setSize(innerWidth,innerHeight)
      if(camera instanceof T.OrthographicCamera){
        camera.top=n('ortho',2.8)*.5;camera.bottom=-camera.top
        camera.right=camera.top*innerWidth/innerHeight;camera.left=-camera.right
      }else camera.aspect=innerWidth/innerHeight
      camera.updateProjectionMatrix()
    }
    for(const {f,state,key,side} of fighters){
      const t=key?Number(key):n('time',performance.now()/1000)
      if(p.has('pattern'))f.pattern()
      else if(p.has('cover'))cover(f,t,1,p.has('reduced'),p.has('greeting')?t:99)
      else if(p.has('wear'))wear(f,t)
      else if(state.action){
        const stance=motion(state,t)
        if(side||p.has('versus'))f.duelPose(stance,t,n('wind'),Number(side)||n('versus',1))
        else{
          if(p.has('inverse'))f.root.scale.x=-1
          f.pose(p.has('inverse')?oppositePose(stance):stance,t,n('wind'))
        }
        f.express(t,false,state)
      }
      else if(!p.has('rest')&&!shots)f.pose(p.has('fight')?ready(t,f.index):display(t,f.index),t)
      if(p.has('grip'))f.mat.uniforms.grip.value=key?Number(key):n('grip')
    }
    bench?.update(n('at',performance.now()/1000))
    for(const {m} of mixers)m.setTime(n('at',performance.now()/1000))
    const y=n('y',p.has('close')?1.98:1.28)
    camera.position.set(0,y,n('distance',p.has('close')?2.82:6.25))
    camera.lookAt(0,y,0)
    if(p.has('detail')){
      renderer.setScissorTest(true)
      for(const {f} of fighters)f.root.visible=false
      const w=innerWidth/count,h=innerHeight/rows
      fighters.forEach(({f},i)=>{
        renderer.setScissor((i%count)*w,(rows-1-Math.floor(i/count))*h,w,h)
        f.root.visible=true;renderer.render(scene,camera);f.root.visible=false
      })
      renderer.setScissorTest(false)
    }else renderer.render(scene,camera)
    if(loaded)document.documentElement.dataset.loaded='1'
    requestAnimationFrame(tick)
  }
  tick()
}
