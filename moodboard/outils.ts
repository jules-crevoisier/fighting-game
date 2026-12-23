import * as T from 'three'
export const hasard=(n:number)=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
/** Assemble des primitives colorées dans un seul maillage, à facettes ou non. */
export class Decor {
  private p:number[]=[];private c:number[]=[];private n:number[]=[]
  ajouter(g:T.BufferGeometry,col:string,x=0,y=0,z=0,ry=0,rx=0,rz=0,sx=1,sy=1,sz=1,vari=0,r=Math.random){
    const a=g.index?g.toNonIndexed():g.clone();a.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz)));a.computeVertexNormals()
    const P=a.getAttribute('position'),N=a.getAttribute('normal'),c=new T.Color()
    for(let i=0;i<P.count;i++){if(i%3===0){c.set(col);if(vari)c.multiplyScalar(1+(r()-.5)*vari)};this.p.push(P.getX(i),P.getY(i),P.getZ(i));this.n.push(N.getX(i),N.getY(i),N.getZ(i));this.c.push(c.r,c.g,c.b)}
    return this
  }
  boite(col:string,x:number,y:number,z:number,l:number,h:number,p:number,ry=0,vari=0,r=Math.random){return this.ajouter(new T.BoxGeometry(l,h,p),col,x,y+h/2,z,ry,0,0,1,1,1,vari,r)}
  maille(m:T.Material,ombre=true){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=ombre;return o
  }
}
export function ciel(bandes:[number,string][],net=false){
  const c=document.createElement('canvas');c.width=16;c.height=1024;const g=c.getContext('2d')!
  if(net){bandes.forEach(([t,k],i)=>{g.fillStyle=k;g.fillRect(0,t*1024,16,1024)})}
  else{const d=g.createLinearGradient(0,0,0,1024);for(const [t,k] of bandes)d.addColorStop(t,k);g.fillStyle=d;g.fillRect(0,0,16,1024)}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
/** Dessin 2D posé dans la scène, face caméra. */
export function dessin(l:number,h:number,res:number,f:(g:CanvasRenderingContext2D)=>void,o:{add?:boolean,test?:boolean}={}){
  const c=document.createElement('canvas');c.width=l*res;c.height=h*res;const g=c.getContext('2d')!;g.scale(res,res);f(g)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return new T.Mesh(new T.PlaneGeometry(l,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,depthTest:o.test??true,toneMapped:false,blending:o.add?T.AdditiveBlending:T.NormalBlending,side:T.DoubleSide}))
}
/** Étoile d'impact irrégulière. */
export function etoile(g:CanvasRenderingContext2D,x:number,y:number,R:number,r:number,n:number,col:string,al:()=>number,rot=0){
  g.fillStyle=col;g.beginPath()
  for(let i=0;i<n*2;i++){const a=rot+i/n*Math.PI,k=i%2?r*(.8+.4*al()):R*(.55+.6*al());g.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k)}
  g.closePath();g.fill()
}
export const plat=(m:T.Material)=>m
