import * as T from 'three'
import type {Performer} from './performer'
import {clamp,INK,noise,projectVisor,TAU,WHITE,type Paint} from './effects-style'

// Deux ultimes simultanés peuvent superposer plusieurs images à vitesse de
// replay élevée. La mise à jour GPU reste limitée à la plage de sommets actifs.
const CAP=32766
/** Les rubans et les éclats partagent un tampon. Les volumes traversant une
 * silhouette passent bien devant ou derrière selon la profondeur des membres. */
export class Space {
  private xyz=new Float32Array(CAP*3)
  private rgba=new Uint8Array(CAP*4)
  private pos=new T.BufferAttribute(this.xyz,3).setUsage(T.DynamicDrawUsage)
  private rgb=new T.BufferAttribute(this.rgba,4,true).setUsage(T.DynamicDrawUsage)
  private geometry=new T.BufferGeometry()
  private material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:'attribute vec4 tint;varying vec4 col;void main(){col=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec4 col;void main(){gl_FragColor=col;}'
  })
  private mesh=new T.Mesh(this.geometry,this.material)
  private eye=new T.Vector3()
  private clip=new T.Matrix4()
  private visor=new T.Vector4()
  private aspect=1
  private focal=1
  private n=0
  private ax=0;private ay=0;private az=0
  private bx=0;private by=0;private bz=0
  private ac=0;private bc=0;private aa=0;private ba=0
  private initial=true
  reduced=false
  constructor(scene:T.Scene){
    this.geometry.setAttribute('position',this.pos)
    this.geometry.setAttribute('tint',this.rgb)
    this.mesh.name='Énergie'
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=18
    this.mesh.visible=false
    scene.add(this.mesh)
  }
  begin(reduced:boolean,camera:T.PerspectiveCamera){
    this.reduced=reduced
    this.eye.copy(camera.position)
    this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    this.aspect=camera.aspect
    this.focal=camera.projectionMatrix.elements[5]
    this.n=0
  }
  /** Réserver le regard du défenseur pendant la descente du poing d'Oni.
   * Évaluer une fois par section du ruban, avant ses huit couches d'encre. */
  reserve(actor:Performer){
    const p=this.visor,r=1.41*projectVisor(actor,p,this.clip,this.focal)
    if(!r){p.z=0;return}
    p.x/=p.w;p.y/=p.w;p.z=1/(r*r)
  }
  clearance(x:number,y:number,z:number){
    const p=this.visor,e=this.clip.elements,w=x*e[3]+y*e[7]+z*e[11]+e[15]
    if(!p.z||w<.04||w>p.w+.25)return 1
    const dx=((x*e[0]+y*e[4]+z*e[8]+e[12])/w-p.x)*this.aspect
    const dy=(x*e[1]+y*e[5]+z*e[9]+e[13])/w-p.y
    const u=clamp((1-(dx*dx+dy*dy)*p.z)*1.31)
    return 1-.964*u*u*(3-2*u)*clamp((p.w+.25-w)*4)
  }
  /** Effiler la peinture au bord supérieur sans décaler le geste en 3D. */
  headroom(x:number,y:number,z:number){
    const e=this.clip.elements,w=x*e[3]+y*e[7]+z*e[11]+e[15]
    return w>.04?clamp((1-(x*e[1]+y*e[5]+z*e[9]+e[13])/w)*4.91):0
  }
  clear(){
    this.mesh.visible=false
    this.geometry.setDrawRange(0,0)
    this.n=0
    this.initial=true
  }
  send(){
    this.mesh.visible=this.n>0
    if(!this.n)return
    this.geometry.setDrawRange(0,this.n)
    this.pos.clearUpdateRanges()
    this.pos.addUpdateRange(0,this.n*3)
    this.pos.needsUpdate=true
    this.rgb.clearUpdateRanges()
    this.rgb.addUpdateRange(0,this.n*4)
    this.rgb.needsUpdate=true
  }
  dispose(){
    this.mesh.removeFromParent()
    this.geometry.dispose()
    this.material.dispose()
  }
  private vertex(x:number,y:number,z:number,rgb:number,a:number){
    const i=this.n++,s=i*3,c=i*4
    this.xyz[s]=x;this.xyz[s+1]=y;this.xyz[s+2]=z
    this.rgba[c]=rgb>>16;this.rgba[c+1]=rgb>>8;this.rgba[c+2]=rgb
    this.rgba[c+3]=Math.round(255*clamp(a))
  }
  triangle(
    x1:number,y1:number,z1:number,x2:number,y2:number,z2:number,x3:number,y3:number,z3:number,
    c:number,a:number,c3=c,a3=a
  ){
    if(this.n+3>CAP)return
    this.vertex(x1,y1,z1,c,a)
    this.vertex(x2,y2,z2,c,a)
    this.vertex(x3,y3,z3,c3,a3)
  }
  start(){this.initial=true}
  /** Relie à la section précédente, avec une couleur par bord. */
  edge(
    ax:number,ay:number,az:number,bx:number,by:number,bz:number,
    ac:number,aa:number,bc=ac,ba=aa
  ){
    if(this.n+6>CAP)return
    if(!this.initial){
      this.vertex(this.ax,this.ay,this.az,this.ac,this.aa)
      this.vertex(this.bx,this.by,this.bz,this.bc,this.ba)
      this.vertex(ax,ay,az,ac,aa)
      this.vertex(this.bx,this.by,this.bz,this.bc,this.ba)
      this.vertex(bx,by,bz,bc,ba)
      this.vertex(ax,ay,az,ac,aa)
    }
    this.ax=ax;this.ay=ay;this.az=az
    this.bx=bx;this.by=by;this.bz=bz
    this.ac=ac;this.bc=bc;this.aa=aa;this.ba=ba
    this.initial=false
  }
  /** Arc dans un plan libre. dx correspond au grand axe dans XZ, dy à Y. */
  arc(
    x:number,y:number,z:number,rx:number,ry:number,start:number,sweep:number,width:number,
    color:number,alpha:number,dx=0,dy=0,taper=true,inner=color,innerAlpha=alpha,density=7
  ){
    if(Math.max(alpha,innerAlpha)<.006||width<.0004||Math.abs(sweep)<.001)return
    const steps=Math.max(3,Math.ceil(Math.abs(sweep)*density*(this.reduced?.73:1)))
    this.start()
    for(let i=0;i<=steps;i++){
      const u=i/steps,t=start+u*sweep,c=Math.cos(t),s=Math.sin(t)
      const w=width*(taper?Math.sin(u*Math.PI)*(.5+u):1)
      const a=rx*c,b=ry*s,d=dx*c+dy*s,k=1-w
      this.edge(x+a,y+b,z+d,x+a*k,y+b*k,z+d*k,color,alpha,inner,innerAlpha)
    }
  }
  /** Anneau projeté sur le sol, interrompu par les appuis du combattant. */
  wake(x:number,z:number,r:number,p:Paint,a:number,angle:number){
    const count=this.reduced?2:4
    for(let i=0;i<count;i++){
      const u=i*TAU/count+angle,d=r*(1+noise(i+57)*.22),s=(.48+noise(i+21)*.48)*TAU/count
      this.arc(x,.024,z,d,0,u,s,.06,i%2?p.core:p.light,a,0,d*.64,true,p.body,.16*a)
      if(!this.reduced)this.arc(x,.029,z,d*.96,0,u-.1,s,.013,WHITE,.76*a,0,d*.61)
    }
  }
  /** Le point virtuel sous les dalles, vu depuis la caméra, donne le reflet
   * spéculaire. La rugosité étire sa traînée vers le pied de la source. */
  reflected(x:number,h:number,r:number,p:Paint,a:number){
    if(this.reduced||a<.015||h>2.65)return
    const height=Math.max(.01,h),k=a*(1-clamp(height*.286))
    const dx=this.eye.x-x,dz=this.eye.z,d=Math.hypot(dx,dz)||.01
    const ux=dx/d,uz=dz/d
    const spec=d*height/(height+Math.max(.15,this.eye.y))
    const start=-r*.64,end=Math.min(3.93,spec+r*.79)
    this.arc(x,.013,0,r,0,0,TAU,1,p.body,0,0,r*1.27,false,p.light,k*.36,3)
    for(let j=-1;j<2;j+=2){
      this.start()
      for(let i=0;i<=7;i++){
        const u=i/7,along=start+(end-start)*u
        const px=x+ux*along,pz=uz*along
        const w=r*j*(.87-.41*u)
        const opacity=k*.216*Math.sin(Math.PI*u)*(.65+.57*u)
        this.edge(px,.015,pz,px+w*uz,.015,pz-w*ux,p.light,opacity,p.body,0)
      }
    }
    for(let i=0;i<17;i++){
      const t=(i+noise(i+92)*.61)/17
      const along=start+(end-start)*t
      const px=x+ux*along+(.5-noise(i+32))*.41*r
      const pos=uz*along
      const w=(.19+.45*noise(i+9))*r*(1-.48*t)
      const alpha=k*(.23+.46*noise(i+21))*Math.sin(Math.PI*t)
      const col=i%4?p.light:p.core
      this.triangle(px,.02,pos-.026,px,.02,pos+.026,px-w,.02,pos,col,alpha,col,0)
      this.triangle(px,.02,pos-.026,px,.02,pos+.026,px+w,.02,pos,col,alpha,col,0)
    }
  }
  /** Bris de roche bicolore. Le profil change avec l'angle des facettes. */
  stone(x:number,y:number,z:number,w:number,h:number,angle:number,a:number,p:Paint){
    const c=Math.cos(angle),s=Math.sin(angle)
    const vx=c*w,vy=-s*w,ux=h*s,uy=h*c
    this.triangle(x-ux,y-uy,z,x+vx,y+vy,z-w,x+ux,y+uy,z,p.deep,a,INK,a)
    this.triangle(x-ux,y-uy,z,x-vx,y-vy,z+w,x+ux,y+uy,z,INK,a,p.deep,a)
    this.triangle(x-.66*vx,y-.66*vy,z+w,x-vx,y-vy,z+w,x+ux,y+uy,z,p.light,a,p.core,a)
    this.triangle(x-.5*ux,y-.5*uy,z,x+vx,y+vy,z-w,x+.44*ux,y+.44*uy,z,p.body,.5*a,p.deep,.4*a)
  }
}
