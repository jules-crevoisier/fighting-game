import * as T from 'three'
import type {GpuRelease} from './gpu-release'
import {Location} from './direction'
import type {Lookbook} from './lookbook'
import {preferences as pref} from './preferences'
import {ecume} from './poster'
import {viewport} from './viewport'

/** La lame d'écume des menus, posée devant l'arène. Le décor et le vainqueur
 * continuent à jouer leurs propres animations à côté de ce calque. */
function cutout(aspect:number,accent:string,left:boolean){
  const film=document.createElement('canvas'),s=film.getContext('2d')!,w=1000*aspect
  film.width=Math.min(1880,Math.round(w*.87))
  film.height=Math.round(film.width/aspect)
  s.scale(film.width/w,film.height/1000)
  ecume(s,w*(left?.47:.5),left?-1:1,w)
  // Liston à la couleur du combattant, au bord extérieur de la coque.
  s.fillStyle=accent;s.fillRect(left?w-14:0,0,14,1000)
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
