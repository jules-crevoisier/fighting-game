import * as T from 'three'
import type {Impulse} from './stage-light'

export type P = [number, number, number]
export type XY = [number, number]
export type Ctx = CanvasRenderingContext2D
export const pi = Math.PI, tau = pi * 2, sin = Math.sin, cos = Math.cos, sides = [-1, 1]
// Repères communs aux volumes, à leurs ombres peintes et au téléphérique.
export const porticoX=8.95
export const lockerX=7.923,parapetX=9.923,cablePostX=lockerX+.54,cableStationX=cablePostX+4.41
export const lockersOnRoof=[1.468,.881,.743,.562].map((h,i)=>({
  x:lockerX+[0,0,.512,1.438][i],z:-1.477+1.293*i,h
}))
export function seed(initial: number) {
  let s = initial >>> 0
  return (a = 0, b = 1) => {
    s = Math.imul(s, 1664525) + 1013904223 >>> 0
    return a + (b - a) * (s / 4294967296)
  }
}
export function canvas(w: number, h: number,scale=1) {
  const c = document.createElement('canvas')
  c.width = w*scale
  c.height = h*scale
  const ctx=c.getContext('2d')!
  if(scale!==1)ctx.scale(scale,scale)
  return ctx
}
export function texture(ctx: Ctx) {
  const t = new T.CanvasTexture(ctx.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 2
  return t
}
/** Les deux grandes peintures occupent jusqu'à 20 Mio en plus de leurs
 * textures WebGL. Après le transfert on garde la recette et les dimensions.
 * Un autre contexte (ou le premier rendu après une perte de contexte) lit
 * image au moment de transférer les pixels et les obtient immédiatement. */
export class Painting extends T.CanvasTexture {
  private readonly w:number
  private readonly h:number
  constructor(private readonly draw:()=>Ctx){
    const image=draw().canvas
    super(image)
    this.w=image.width
    this.h=image.height
    this.colorSpace=T.SRGBColorSpace
    this.anisotropy=2
    this.onUpdate=()=>{
      const c=this.source.data
      c.width=0
      c.height=0
    }
  }
  override get width(){return this.w}
  override get height(){return this.h}
  override get image(){
    if(!this.source.data.width)this.source.data=this.draw().canvas
    return this.source.data
  }
}
export function polygon(c: Ctx, fill: string | CanvasGradient, ...points: XY[]) {
  c.beginPath()
  c.moveTo(...points[0])
  for (let i=1;i<points.length;i++) c.lineTo(...points[i])
  c.closePath()
  c.fillStyle = fill
  c.fill()
}
export function glow(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  const g = c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color)
  g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}
export function text(c: Ctx, label: string, x: number, y: number, w: number, h: number, col: string) {
  c.save()
  c.fillStyle=col
  c.font='900 100px Arial, sans-serif'
  c.textBaseline='alphabetic'
  c.translate(x,y+h)
  c.scale(w/c.measureText(label).width,h/73)
  c.fillText(label,0,0)
  c.restore()
}
// Static geometry is combined on creation. A skyline, truss, sign or pipe adds
// vertices to the current batch, not another scene node and draw call.
export class Batch {
  pos:number[]=[]; col:number[]=[]; uv:number[]=[]; idx:number[]=[]
  private colors = new Map<string,T.Color>()
  private vertex(p:P, color:string, u=0,v=0) {
    this.pos.push(...p)
    let t=this.colors.get(color)
    if(!t){t=new T.Color(color); this.colors.set(color,t)}
    this.col.push(t.r,t.g,t.b)
    this.uv.push(u,v)
  }
  tri(a:P,b:P,c:P,color:string){
    const n=this.pos.length/3
    this.vertex(a,color);this.vertex(b,color);this.vertex(c,color)
    this.idx.push(n,n+1,n+2)
  }
  quad(a:P,b:P,c:P,d:P,low:string,high=low,u1=0,v1=0,u2=1,v2=1){
    const n=this.pos.length/3
    this.vertex(a,low,u1,v1);this.vertex(b,low,u2,v1)
    this.vertex(c,high,u2,v2);this.vertex(d,high,u1,v2)
    this.idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  face(x:number,y:number,z:number,w:number,h:number,low:string,high=low) {
    this.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],low,high)
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,front:string,top=front,side=front,under=side){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2
    this.quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],front)
    this.quad([l,t,f],[r,t,f],[r,t,k],[l,t,k],top)
    this.quad([l,b,k],[r,b,k],[r,b,f],[l,b,f],under)
    this.quad([l,b,k],[l,b,f],[l,t,f],[l,t,k],side)
    this.quad([r,b,k],[r,b,f],[r,t,f],[r,t,k],side)
    this.quad([l,b,k],[r,b,k],[r,t,k],[l,t,k],side)
  }
  // Stroke in the plane of the backdrop. Width is in stage metres.
  line(a:P,b:P,w:number,color:string) {
    const dx=b[0]-a[0],dy=b[1]-a[1],f=w*.5/(Math.hypot(dx,dy)||1)
    const x=dy*f,y=-dx*f
    this.quad([a[0]+x,a[1]+y,a[2]],[b[0]+x,b[1]+y,b[2]],
      [b[0]-x,b[1]-y,b[2]],[a[0]-x,a[1]-y,a[2]],color)
  }
  cable(a:P,b:P,sag:number,w:number,col:string,n=16) {
    let v=a
    for(let i=1;i<=n;i++){
      const q=i/n
      const u:P=[a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q-4*sag*q*(1-q),a[2]+(b[2]-a[2])*q]
      this.line(v,u,w,col); v=u
    }
  }
  circle(x:number,y:number,z:number,r:number,col:string,n=24,h=r) {
    for(let i=0;i<n;i++){
      const a=i*tau/n,b=(i+1)*tau/n
      this.tri([x,y,z],[x+r*cos(a),y+h*sin(a),z],[x+r*cos(b),y+h*sin(b),z],col)
    }
  }
  ring(x:number,y:number,z:number,r:number,width:number,col:string,n=48,start=0,end=tau,h=r) {
    for(let i=0;i<n;i++){
      const a=start+i*(end-start)/n,b=start+(i+1)*(end-start)/n
      this.quad([x+r*cos(a),y+h*sin(a),z],[x+r*cos(b),y+h*sin(b),z],
        [x+(r-width)*cos(b),y+(h-width)*sin(b),z],[x+(r-width)*cos(a),y+(h-width)*sin(a),z],col)
    }
  }
  pipe(a:P,b:P,r:number,colors:string[],n=8,r2=r){
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const right=new T.Vector3(0,0,1).cross(dir).normalize()
    if(right.lengthSq()<.5) right.set(1,0,0)
    const front=dir.clone().cross(right)
    const v=(p:P,i:number,s:number):P=>{
      const t=tau*(i-.5)/n
      const u=s*cos(t),w=s*sin(t)
      return [p[0]+right.x*u+front.x*w,p[1]+right.y*u+front.y*w,p[2]+right.z*u+front.z*w]
    }
    for(let i=0;i<n;i++) this.quad(v(a,i,r),v(a,i+1,r),v(b,i+1,r2),v(b,i,r2),colors[i%colors.length])
  }
  build(parent:T.Object3D,name:string,map?:T.Texture,kind:'solid'|'alpha'|'glow'='solid'){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    if(map)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.idx)
    const m=new T.MeshBasicMaterial({side:T.DoubleSide, vertexColors:true,toneMapped:false,
      map:map??null,transparent:kind!=='solid', depthWrite:kind==='solid',blending:kind==='glow'?T.AdditiveBlending:T.NormalBlending})
    m.forceSinglePass=true
    const mesh=new T.Mesh(g,m)
    mesh.name=name;parent.add(mesh)
    this.pos=[];this.col=[];this.uv=[];this.idx=[];this.colors.clear()
    return mesh
  }
}
export class Shine extends Batch {
  private tint?:T.BufferAttribute
  private hasDimmers=false
  add(x:number,y:number,z:number,w:number,h:number,col:string){
    this.face(x,y,z,w,h,col)
  }
  /** Une rampe utilise le même halo et la même passe que les autres lampes.
   * Le variateur ne modifie que l'opacité de ses quatre sommets. */
  dimmer(x:number,y:number,z:number,w:number,h:number,col:string){
    const first=this.pos.length/3
    this.hasDimmers=true
    this.add(x,y,z,w,h,col)
    let value=1
    return (power:number)=>{
      if(value===power||!this.tint)return
      value=power
      for(let j=first;j<first+4;j++)this.tint.setW(j,power)
      this.tint.needsUpdate=true
    }
  }
  bake(root:T.Object3D) {
    const c=canvas(128,128)
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ffffffaa');g.addColorStop(.15,'#ffffff56')
    g.addColorStop(.55,'#ffffff1d');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,128,128)
    const mesh=this.build(root,'Halos',texture(c),'glow')
    if(this.hasDimmers){
      const rgb=mesh.geometry.getAttribute('color')
      const rgba=this.tint=new T.BufferAttribute(new Float32Array(rgb.count*4),4)
      for(let i=0;i<rgb.count;i++)rgba.setXYZW(i,rgb.getX(i),rgb.getY(i),rgb.getZ(i),1)
      mesh.geometry.setAttribute('color',rgba.setUsage(T.DynamicDrawUsage))
    }
    return mesh
  }
}
export type Update=(t:number,camera:T.PerspectiveCamera)=>void
export type Built={root:T.Group, g:Batch, shine:Shine, updates:Update[],motion:Impulse}
