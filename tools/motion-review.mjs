// Rendu de contrôle des quatre mannequins avec le moteur, les modèles et les
// raccords du jeu. Sans serveur de développement ni modification du build.
import {build} from 'esbuild'
import {createServer} from 'node:http'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdir,rename,rm,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {config} from './config.mjs'
import {samplePlugins} from './essayage.mjs'
import {chromium} from 'playwright'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const check=process.argv.includes('--check'),captures=process.argv.includes('--captures')
const reactions=process.argv.includes('--reactions')
const slow=!reactions&&process.argv.includes('--slow')
const samples=reactions?[11,19,65,71,77,137,156,194,208,223,241,288,310,344,388,407,425]:
  slow?[33,48,64,140,171,264,329,361,431,496,560]:[30,162,291,303,420,553,688,807,908]
const base='output/playwright/'+(reactions?'motion-reactions':slow?'motion-footwork':'motion-study')
const temp=base+'-'+process.pid+'.mp4'
if(!check&&spawnSync('ffmpeg',['-version'],{stdio:'ignore',windowsHide:true}).status!==0){
  throw Error('Installer FFmpeg dans le PATH pour encoder le film, ou utiliser --check pour vérifier le cadrage seul.')
}
if(!check||captures)await mkdir('output/playwright',{recursive:true})

// Ce module est compilé en mémoire. Un scénario alimente les entrées de Combat,
// sans forcer une succession de poses hors des transitions et du hitstop réels.
const program=String.raw`
import * as T from 'three'
import {Performer} from './src/performer'
import {cast,stages} from './src/data'
import {Combat} from './src/combat'
import {Animator} from './src/direction'
import {model} from './src/wardrobe'
import Drive from '@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2'
import Cut from '@fontsource/anton/files/anton-latin-400-normal.woff2'
import Body from '@fontsource/barlow/files/barlow-latin-600-normal.woff2'
const W=1536,H=864,w=W/2,h=H/2
const canvas=document.createElement('canvas'),out=canvas.getContext('2d',{alpha:false})
canvas.width=W;canvas.height=H
document.body.style.cssText='margin:0;overflow:hidden';document.body.appendChild(canvas)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true})
renderer.setPixelRatio(1);renderer.setSize(W,H,false);renderer.setScissorTest(true)
const camera=new T.PerspectiveCamera(26,w/h,.05,30)
const scene=new T.Scene()
const slow=${slow}
const reactions=${reactions}
const clipList=reactions?[
 // Le dernier champ attend la succession des états provoqués par la commande.
 ['Direct',44,'jab',{light:true},['hit','idle']],
 ['Coup de pied',54,'kick',{heavy:true},['hit','idle']],
 ['Garde brisée',75,'kick',{heavy:true},['stun','idle']],
 ['Projection',87,'throw',{left:true,heavy:true},['launch','down','rise','idle']],
 ['Uppercut',101,'uppercut',{down:true,light:true},['launch','down','rise','idle']],
 ['K.-O.',70,'kick',{heavy:true},['ko']]
]:slow?[
 ['Attente',126],['Appuis',108],['Gardes',89],['Esquives',66],['Réceptions',192]
]:[
 ['Salut',90],['Déplacements',80],['Garde',63],['Ruée',46],['Saut',58],['Série rapide',72],['Pied',45],['Spécial',73],['Super',96],['Série aérienne',98],['Chute',94],['Victoire',105]
]
const length=clipList.reduce((n,x)=>n+x[1],0)
let seed=17
function rand(){seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296}
function polygon(c,color,p){
 c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
 c.closePath();c.fillStyle=color;c.fill()
}
function bg(id){
 const bg=document.createElement('canvas')
 bg.width=w;bg.height=h
 const c=bg.getContext('2d')
 const data=cast[id]
 const grad=c.createLinearGradient(0,0,w,h)
 grad.addColorStop(0,'#1b1b26');grad.addColorStop(.4,'#282936');grad.addColorStop(1,'#111219')
 c.fillStyle=grad;c.fillRect(0,0,w,h)
 polygon(c,'#373849',[w*.46,0,w,0,w,280,0,391,0,253])
 c.fillStyle=data.color;c.globalAlpha=.88
 c.beginPath();c.arc(w*.63,h*.451,148,0,6.284);c.fill();c.globalAlpha=1
 c.save();c.translate(458,0);c.transform(1,0,-.203,1,0,0)
 c.globalAlpha=.21;c.font='186px Cut';c.fillStyle='#16171d';c.fillText(data.id,-6,286)
 c.restore()
 for(let n=0;n<66;n++){
  const y=rand()*h,x=rand()*w,l=rand()*305
  c.globalAlpha=.2*rand();polygon(c,rand()>.5?'#161722':'#c9cbd0',[x,y,x+l,y-l*.14,x+rand()*39,y+rand()*2.2])
 }
 c.globalAlpha=1
 polygon(c,'#17171eee',[0,371,w,357,w,h,0,h]);polygon(c,'#a4a4b354',[0,371,w,357,w,358,0,373])
 c.fillStyle='#ffffff25'
 for(let n=0;n<24000;n++){const x=rand()*w,y=rand()*h,px=rand()*1.8;c.fillRect(x,y,px,px)}
 c.fillStyle='#10101955'
 for(let n=0;n<3500;n++){const x=rand()*w,y=rand()*h,px=.5+rand()*3;c.fillRect(x,y,px,px*.4)}
 c.save();c.translate(22,31)
 c.fillStyle=data.color;c.font='16px Body';c.fillText('FANGSHIFT   /   '+data.id,4,0)
 c.fillStyle='#fcf9ef';c.font='74px Drive';c.fillText(data.name,0,62)
 c.font='18px Body';c.fillStyle='#dedfea';c.fillText(data.title,4,88)
 c.restore()
 return bg
}
const font=async(name,url)=>document.fonts.add(await new FontFace(name,'url('+url+')').load())
const clamp=x=>Math.min(1,Math.max(0,x))
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
let actors=[]
let clip=0,local=0
function setup(item,index){
 const mode=reactions||clip>=10?'local':'training',special=clip===7||clip===8
 const c=new Combat({p1:index,p2:0,mode,intro:false,wins:1})
 if(reactions){
   // Même allonge pour les quatre essais. À distance de saisie, le modèle
   // masquerait le tibia au contact du coup de pied.
   const gap=[1.184,1.425,1.425,.904,1.251,1.425][clip]
   c.fighters[0].x=-gap*.5
   c.fighters[1].x=gap*.5
   if(clip===2)c.fighters[0].guard=1
   if(clip===5)c.fighters[0].hp=1
   item.c=c;item.impact=-1;item.progress=0
   item.a.reset();item.rival.reset()
   return
 }
 // Laisser assez de terrain au saut d'Echo pour que le mannequin hors
 // champ ne déclenche pas un gel d'impact au milieu de l'étude au ralenti.
 c.fighters[0].x=slow&&clip===4?-1.7:0
 c.fighters[1].x=clip<5?3.5:special?1.31:.966
 if(clip===10)c.fighters[0].hp=1
 if(clip===11)c.fighters[1].hp=1
 item.c=c;if(clip===11)item.a.reset()
}
function footwork(k,n){
 if(k===1)return {right:n>=12&&n<41||n>=84&&n<95,left:n>=41&&n<69}
 if(k===2)return {guard:n>=5&&n<69,down:n>=28&&n<53}
 if(k===3)return {dash:n===5||n===35,left:n===35}
 if(k===4)return {up:n%64===4,right:n>=68&&n<81,left:n>=132&&n<145,heavy:n===89,light:n===156}
 return {}
}
function drive(item,k,d,n){
 const {m,a,c}=item
 const input=reactions?{guard:k===2&&n<24}:slow?footwork(k,n)
 :k===1?{right:n<41&&n>=12,left:n>=41&&n<69}
 :k===2?{guard:n<49,down:n>24&&n<46}
 :k===3?{dash:n===0||n===21,left:n===21}
 :k===4?{up:n===0}
 :k===5?{light:n<45}
 :k===6?{heavy:n===0}
 :k===7?{skill:n===0}
 :k===8?{super:n===0}
 :k===9?n<7?{down:true,light:true}:n<14?{up:true}:n<26?{light:true}:{heavy:true}
 :k===11?{light:n===0}:{}
 const advance=!c.freeze||c.phase!=='fight'
 const [f,b]=c.fighters
 const previous=b.action
 const enemyInput=reactions?(n===7?clipList[k][3]:{}):k===10&&n===0?{down:true,light:true}:{}
 const events=c.step(input,enemyInput)
 if(slow&&c.freeze)throw Error('Gel d’impact inattendu dans le ralenti')
 if(advance)item.t+=1/60
 for(const e of events)if(e.type==='hit'&&e.player===0)a.contact(e,f,b,previous)
 if(reactions){
   const [label,,expected,,states]=clipList[k]
   for(const e of events)if(e.player===1&&(e.type==='hit'||e.type==='break')){
     if(item.impact>=0||e.action!==expected)throw Error(label+' · frappe inattendue')
     item.impact=n
     item.rival.contact(e,b,f,a)
   }
   if(item.impact>=0&&f.action===states[item.progress])item.progress++
   if(n===d-1&&item.progress!==states.length)throw Error(label+' · état absent '+states[item.progress])
   item.rival.update(b,item.t,1/60,0,f)
 }
 // L'étude des attaques montre l'allonge libre. La série des réactions
 // conserve les positions des deux adversaires et les corrections de visée.
 const greeting=!reactions&&!slow&&k===0
 const intro=greeting?1-smooth((n-68)/21):0
 a.update(f,item.t,1/60,intro,reactions?b:undefined,greeting?n:undefined,1)
 m.root.rotation.y+=intro*(-.39+.29*Math.sin(n*.034))
 const tall=(k===7||k===8||k===11||k===9)?.38*smooth(n/9)*(1-smooth((n-(d-12))/12)):0
 const dz=Math.max(tall,1.08*f.y)
 const cx=f.x+(reactions?Math.min(.4,.26*(b.x-f.x)):.067),cy=1.339+dz*.412
 camera.position.set(cx,cy+.199,7.19+dz*2.15)
 camera.lookAt(cx,cy,0)
 m.root.updateMatrixWorld();camera.updateMatrixWorld()
 item.player=f;item.lift=f.y
 const ground=new T.Vector3(f.x,0,0).project(camera)
 item.shadow=(.5+.5*ground.x)*w
 const feet=m.joints.feet.map(p=>p.clone().applyMatrix4(m.root.matrixWorld).project(camera))
 item.feet=feet.map(p=>[(p.x*.5+.5)*w,(.5-p.y*.5)*h])
}
function paint(item,index,n,d){
 const data=cast[index],f=item.player,k=clip,label=k===7?data.skill:k===8?data.ult:clipList[k][0]
 const ox=index%2*w,oy=(index>1?1:0)*h
 out.save();out.translate(ox,oy)
 out.beginPath();out.rect(0,0,w-2,h-2);out.clip()
 out.drawImage(item.bg,0,0)
 const c=out
 for(let j=-1;j<11;j++){
   const x=j*92-((f.x*h/(2*7.085*Math.tan(13*Math.PI/180)))%92)
   polygon(c,'#acacbc1e',[x,375,x+23,375,x-15,408,x-44,408])
 }
 const alpha=.72-.27*clamp(item.lift)
 c.fillStyle='rgba(4,4,9,'+alpha+')';c.beginPath()
 c.ellipse(reactions?item.shadow:w*.496,h*.902,121+Math.abs(item.feet[0][0]-item.feet[1][0])*.25,12,0,0,6.285);c.fill()
 if(item.lift<.18)for(const [x,y] of item.feet){
  if(y<h*.765)continue
  c.fillStyle='rgba(4,4,9,'+(.87*(1-item.lift/.18))+')'
  c.beginPath();c.ellipse(x+8,Math.min(h*.965,y+16),34,4,0,0,6.285);c.fill()
 }
 if(reactions){
   // L'attaquant a son propre passage WebGL. Le relâchement du geste
   // reste lisible sans masquer la main ou la tête de la cible.
   const dim=item.impact<0?0:smooth((n-item.impact-4)/18)
   c.globalAlpha=.63*(1-dim)
   c.drawImage(item.ghost.canvas,0,0)
   c.globalAlpha=1
   const cue={hit:'RECUL',stun:'ÉTOURDI',launch:'EN VOL',down:'AU SOL',rise:'RELEVÉ',guard:'GARDE',ko:f.age<20?'CHUTE':'AU SOL'}
   const freeze=item.impact>=0&&(item.c.freeze||n===item.impact)
   const title=freeze?'IMPACT':cue[f.action]??(item.impact>=0?'REPRISE':'EN PLACE')
   c.save();c.textAlign='right';c.font='23px Drive'
   c.fillStyle=freeze?data.color:'#fcf9ef';c.fillText(title,w-25,38)
   c.restore()
 }
 c.drawImage(renderer.domElement,ox,oy,w,h,0,0,w,h)
 c.font='29px Drive';c.fillStyle='#fffcf2';c.fillText(label.toUpperCase(),25,h-37)
 polygon(c,'#696973',[25,h-25,229,h-25,226,h-20,22,h-20])
 const bar=25+204*(n+1)/d
 polygon(c,data.color,[25,h-25,bar,h-25,bar-3,h-20,22,h-20])
 c.fillStyle='#c2c3d2';c.font='15px Body';c.textAlign='right'
 const counter=slow||reactions?'× 0,25    /    '+String(n+1).padStart(3,'0')+'   /   '+d:String(k+1).padStart(2,'0')+'   /   '+clipList.length
 c.fillText(counter,w-23,h-23)
 if(reactions&&((n<4&&k)||(n>d-6&&k<clipList.length-1))){
   c.globalAlpha=smooth(n<4?1-n/4:(n-d+5)/4)
   c.fillStyle='#13131a';c.fillRect(0,0,w,h)
 }
 if(k===10&&n>d-9||k===11&&n<9){
  const u=k===10?(n-(d-9))/8:1-n/9
  c.globalAlpha=smooth(u)
  c.fillStyle='#13131a';c.fillRect(0,0,w,h)
 }
 c.restore()
}
const clipped=[]
function checkClip(){
 const gl=renderer.getContext()
 const pixels=new Uint8Array(W*4)
 for(const j of [3,h-4,h+3,H-4]){
  gl.readPixels(0,j,W,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  for(let x=0;x<W;x++)if(pixels[x*4+3]>64){
   if(clipped.length<12)clipped.push([clip,local,x,j])
   break
  }
 }
}
async function run(){
 await Promise.all([font('Drive',Drive),font('Cut',Cut),font('Body',Body),...cast.map((_,i)=>model(i).ready)])
 actors=cast.map((_,id)=>{
  const m=new Performer(id)
   const item={m,a:new Animator(m,0,id%stages.length),bg:bg(id),t:id*.18}
   if(reactions){
     const layer=document.createElement('canvas')
     layer.width=w;layer.height=h
     item.ghost=layer.getContext('2d')
     item.rival=new Animator(new Performer(0),1,id%stages.length)
   }
   return item
 })
 window.draw=(type='image/jpeg')=>{
   if(clip>=clipList.length)return null
   const d=clipList[clip][1]
   if(!local)actors.forEach(setup)
   for(let id=0;id<4;id++){
     const item=actors[id],x=id%2*w,y=id<2?h:0
     drive(item,clip,d,local)
     renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h)
     if(reactions&&type!=='check'){
       const root=item.rival.hero.root
       scene.add(root);renderer.render(scene,camera);scene.remove(root)
       item.ghost.clearRect(0,0,w,h)
       item.ghost.drawImage(renderer.domElement,x,H-y-h,w,h,0,0,w,h)
     }
     scene.add(item.m.root);renderer.render(scene,camera);scene.remove(item.m.root)
   }
   checkClip()
   if(type!=='check')for(let id=0;id<4;id++)paint(actors[id],id,local,d)
   if(++local===d){clip++;local=0};if(clip===clipList.length)window.clipReport=clipped
   if(type==='check')return ''
   const data=canvas.toDataURL(type,.971)
   return data.slice(data.indexOf(',')+1)
 }
 window.framesTotal=length
}
run().catch(e=>{
  window.issue=e?.message||('Chargement du rendu interrompu · '+String(e?.type??e))
  console.error(window.issue)
})

`

const app=await build({stdin:{contents:program,resolveDir:process.cwd()},loader:config.loader,plugins:samplePlugins,bundle:true,write:false,format:'iife',target:'es2020'})
const host=createServer((req,res)=>{
 if(req.url==='/preview.js'){
   res.writeHead(200,{'Content-Type':'text/javascript'})
   res.end(app.outputFiles[0].contents)
 }else if(req.url==='/'){
   res.writeHead(200,{'Content-Type':'text/html'})
   res.end('<!doctype html><meta charset="utf-8"><body><div hidden id="game"><canvas id="back"></canvas><canvas id="view"></canvas><canvas id="fx"></canvas><div id="ui"></div><div id="overlay"></div></div><script src="/preview.js"></script>')
 }else{res.writeHead(204);res.end()}
})
host.listen(0,'127.0.0.1')
await once(host,'listening')
let browser,encoder,failure
try{
 browser=await chromium.launch({channel:'chrome',headless:true}).catch(()=>chromium.launch({headless:true}))
 const page=await browser.newPage({viewport:{width:1536,height:864}})
 page.on('console',e=>{if(e.type()==='error')failure??=Error(e.text())})
 page.on('pageerror',err=>failure??=err)
 await page.goto('http://127.0.0.1:'+host.address().port)
 await page.waitForFunction(()=>window.framesTotal||window.issue,undefined,{timeout:30000})
 const count=await page.evaluate(()=>window.framesTotal||window.issue)
 if(typeof count!=='number')throw Error(count)
 console.log('Contrôle de '+count+' images × 4 combattants')
 let complete
 if(!check){
   encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',slow||reactions?'15':'60','-vcodec','mjpeg','-i','-','-pix_fmt','yuv420p','-vcodec','libx264','-preset','veryfast','-crf','15','-movflags','+faststart',temp],{stdio:['pipe','ignore','inherit'],windowsHide:true})
   encoder.stdin.on('error',err=>failure??=err)
   complete=once(encoder,'close')
 }
 for(let n=0;n<count;n++){
   if(failure)throw failure
   const capture=captures&&samples.includes(n)
   const data=await page.evaluate(type=>window.draw(type),check&&!capture?'check':'image/jpeg')
   if(data===null)throw Error('Séquence interrompue à la trame '+n)
   if(!data)continue
   const frame=Buffer.from(data,'base64')
   if(encoder&&!encoder.stdin.write(frame))await once(encoder.stdin,'drain')
   if(capture)await writeFile(base+'-'+n+'.jpg',frame)
 }
 if(encoder){
   encoder.stdin.end()
   const [code]=await complete
   if(code!==0)throw Error('Échec FFmpeg '+code)
 }
 if(failure)throw failure
 const report=await page.evaluate(()=>window.clipReport)
 if(!Array.isArray(report)||report.length)throw Error('Hors cadre [séquence, trame, x, y] '+JSON.stringify(report))
 if(encoder)await rename(temp,base+'.mp4')
 console.log('Cadrage vérifié'+(check?'':' · '+base+'.mp4'))
}finally{
 if(encoder?.exitCode===null){encoder.kill();await once(encoder,'close')}
 await browser?.close()
 host.close()
 if(encoder)await rm(temp,{force:true})
}
