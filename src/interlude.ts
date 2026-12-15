import * as T from 'three'
import type {GpuRelease} from './gpu-release'
import {Location} from './direction'
import type {Lookbook} from './lookbook'
import {preferences as pref} from './preferences'
import {viewport} from './viewport'

/** Encre sur l'écran de projection. Le décor et le vainqueur continuent à
 * jouer leurs propres animations de part et d'autre de ce calque. */
function cutout(aspect:number,accent:string,left:boolean){
  const film=document.createElement('canvas'),s=film.getContext('2d')!
  const w=1000*aspect,h=1000
  film.width=Math.min(1880,Math.round(w*.87))
  film.height=Math.min(944,Math.round(film.width/aspect))
  s.scale(film.width/w,film.height/h)
  if(left){s.translate(w,0);s.scale(-1,1)}
  let seed=1058
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const ink='#11111b',dark='#0b0b13',paper='#ffffed'
  const flat=(col:string|CanvasGradient)=>{
    s.fillStyle=col;s.fillRect(0,0,w,h)
  }
  const poly=(col:string,path:number[])=>{
    s.fillStyle=col;s.beginPath()
    for(let i=0;i<path.length;i+=2)s.lineTo(path[i],path[i+1])
    s.closePath();s.fill()
  }
  // Diffusion en contre-jour et trame imprimée. Aucun flou plein écran.
  const x=w*(left?.731:.681)
  const light=s.createRadialGradient(x,371,60,x,395,509)
  light.addColorStop(0,paper+'d9')
  light.addColorStop(.58,paper+'40')
  light.addColorStop(1,paper+'00')
  flat(light)
  const shade=s.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,dark+'9c')
  shade.addColorStop(.19,dark+'07')
  shade.addColorStop(.56,dark+'00')
  shade.addColorStop(.87,dark+'58')
  shade.addColorStop(1,dark+'c8')
  flat(shade)
  s.save();s.translate(x,353);s.rotate(-.246)
  for(const [rad,width,alpha] of [[315,5.7,.64],[326,1.4,.51],[287,1.8,.82]]){
    s.strokeStyle=paper;s.globalAlpha=alpha;s.lineWidth=width;s.beginPath()
    s.arc(0,0,rad,.31,Math.PI*2+.04);s.stroke()
  }
  s.fillStyle=accent
  s.globalAlpha=.72
  for(let u=-314;u<314;u+=10.5){
    s.beginPath()
    for(let v=-314;v<314;v+=10.5){
      const f=1-(u*u+v*v)/96800
      if(f<=0)continue
      const r=5.6*Math.pow(f,.45)
      s.moveTo(u+r,v);s.arc(u,v,r,0,Math.PI*2)
    }
    s.fill()
  }
  s.restore()
  // La découpe est verticale sur les formats les plus carrés pour garder
  // de l'espace au texte, y compris au pied de la page.
  const seam=w*(left?.577:.462)
  const skew=Math.min(.351,w*.000186)
  const pos=(y:number)=>seam+skew*(480-y)
  const layer=s.createLinearGradient(seam-w*.215,0,seam+w*.116,0)
  layer.addColorStop(0,ink)
  layer.addColorStop(.68,ink+'dd')
  layer.addColorStop(1,ink+'00')
  flat(layer)
  poly(ink,[0,0,pos(0),0,pos(1000),1000,0,1000])
  for(const [i,d] of [[27,1],[9,1],[14,-1],[22,1],[36,1]]){
    const y=rand()*890
    for(let k=0;k<23;k++){
      const len=rand()*604+180;
      const a=y-rand()*350
      const off=i+rand()*53
      const thickness=rand()*9+2
      poly(d<0?accent:ink,[pos(a)+off,a,pos(a)+off+thickness,a,pos(a+len)+off-rand()*46,a+len])
    }
  }
  for(const [off,col,sz] of [[11,dark,5],[33,accent,7],[79,ink,11],[103,ink,2]] as const){
    const y1=rand()*740-180,y2=y1+rand()*440+310
    poly(col,[pos(y1)+off,y1,pos(y1)+off+sz,y1,pos(y2)+off,y2,pos(y2)+off-sz*.65,y2])
  }
  for(let i=0;i<382;i++){
    const y=rand()*1000,d=rand()**2*153-28
    s.fillStyle=i%8?ink:i%3===0?accent:paper
    const radius=rand()**4*9+.5
    s.beginPath();s.ellipse(pos(y)+d+46,y,radius*.57,radius,-2.83,0,Math.PI*2);s.fill()
  }
  // Macule de sérigraphie sur la zone réservée aux lettres.
  const grain=document.createElement('canvas')
  grain.width=grain.height=152
  const g=grain.getContext('2d')!,bits=g.createImageData(152,152)
  for(let i=0;i<bits.data.length;i+=4){
    const b=rand()>.65?253:11
    bits.data[i]=b;bits.data[i+1]=b;bits.data[i+2]=b+2
    bits.data[i+3]=Math.floor(rand()**2*29)
  }
  g.putImageData(bits,0,0)
  s.fillStyle=s.createPattern(grain,'repeat')!
  s.fillRect(0,0,w,h)
  return film
}

export class Interlude {
  private screen=new T.Scene()
  private lens=new T.OrthographicCamera(-1,1,1,-1,.1,10)
  private plate=new T.PlaneGeometry(2,2)
  private ink=new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false})
  private plane=new T.Mesh(this.plate,this.ink)
  private aspect=0
  private age=0
  constructor(readonly place:Location,readonly color:string,private left:boolean){
    this.lens.position.z=2
    this.screen.add(this.plane)
    this.place.pan(left?.16:-.12)
  }
  draw(renderer:T.WebGLRenderer,cast:Lookbook,dt:number){
    const aspect=viewport.ratio
    if(aspect!==this.aspect){
      this.ink.map?.dispose()
      const map=new T.CanvasTexture(cutout(aspect,this.color,this.left))
      map.colorSpace=T.SRGBColorSpace
      map.generateMipmaps=false
      map.minFilter=T.LinearFilter
      this.ink.map=map
      this.ink.needsUpdate=true
      this.aspect=aspect
    }
    this.age+=dt
    this.place.preview(dt)
    const time=pref.reduced?0:Math.pow(1-Math.min(this.age/.31,1),3)
    this.plane.scale.x=1+.64*time
    this.plane.position.x=(this.left?-1:1)*.64*time
    const clear=renderer.autoClear
    try{
      renderer.autoClear=false
      renderer.render(this.screen,this.lens)
      renderer.clearDepth()
      cast.draw(dt,aspect)
    }finally{
      renderer.autoClear=clear
    }
  }
  collectGPU(batch:GpuRelease){
    batch.collect(this.screen)
    this.place.collectGPU(batch)
  }
  dispose(){
    this.place.dispose()
    this.ink.map?.dispose()
    this.ink.dispose()
    this.plate.dispose()
  }
}
