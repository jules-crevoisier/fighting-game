/** Qualité adaptative en combat et compteur d'images (F3).
 * Si l'ordinateur ne tient plus 50 images par seconde pendant deux secondes,
 * on allège d'un cran : contour des personnages en maillage réduit, puis
 * résolution du rendu, puis maillages Éco. On ne remonte pas en cours de
 * duel pour éviter les va-et-vient ; un rechargement repart du plus beau. */
const caps=[1,1,.84,.72]
let level=0
let listeners:(()=>void)[]=[]
const samples:number[]=[]
let skip=0
let hud:HTMLDivElement|undefined
let shown=false
let last=0
let prior=0
let lastDt=0

export const governor={
  get level(){return level},
  get cap(){return caps[level]},
  get liteOutline(){return level>=1},
  get eco(){return level>=3},
  onChange(f:()=>void){listeners.push(f)},
  /** Début d'un duel : ignorer les premières images (chargements, shaders). */
  begin(){samples.length=0;skip=1500;prior=0},
  sample(_dt:number,now:number){
    // Intervalle réel entre deux images, sans le plafond de 100 ms du jeu.
    const dt=prior?(now-prior)/1000:0
    prior=now
    if(dt>0)lastDt=dt
    if(shown&&now-last>250){last=now;draw()}
    if(skip>0){skip-=dt*1000;return}
    if(dt<=0||dt>.25)return
    samples.push(dt)
    if(samples.length>120)samples.shift()
    if(samples.length<120||level>=caps.length-1)return
    const sorted=[...samples].sort((a,b)=>a-b)
    const median=sorted[60]
    if(median>1/50){
      level++
      samples.length=0
      skip=1000
      for(const f of listeners)f()
    }
  },
}

function stats(){
  if(!samples.length)return {fps:lastDt?1/lastDt:0,ms:lastDt*1000,worst:lastDt*1000}
  const s=[...samples].sort((a,b)=>a-b)
  const ms=s[s.length>>1]*1000
  return {fps:1000/ms,ms,worst:s[Math.floor(s.length*.95)]*1000}
}
function draw(){
  if(!hud)return
  const {fps,ms,worst}=stats()
  hud.textContent=`${fps.toFixed(0)} i/s · ${ms.toFixed(1)} ms · pire ${worst.toFixed(1)} ms · qualité ${['pleine','contour allégé','résolution 84 %','Éco 72 %'][level]}`
}
export function toggleMeter(force?:boolean){
  shown=force??!shown
  if(shown&&!hud){
    hud=document.createElement('div')
    hud.style.cssText='position:fixed;left:8px;bottom:8px;z-index:99999;font:600 13px/1.2 system-ui,sans-serif;color:#fff;background:#000a;padding:4px 8px;border-radius:4px;pointer-events:none'
    document.body.append(hud)
  }
  if(hud)hud.style.display=shown?'block':'none'
  if(shown)draw()
}
if(typeof location!=='undefined'&&/[?&#]fps\b/.test(location.href))queueMicrotask(()=>toggleMeter(true))
if(typeof window!=='undefined')window.addEventListener('keydown',e=>{if(e.code==='F3'){e.preventDefault();toggleMeter()}})
