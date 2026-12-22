// Constructeur de décors en laque : chaque surface porte deux encres (jour et
// ombre). L'ombre est décidée par pixel, comme sur les personnages, donc les
// coques et les bidons gardent des bords nets quelle que soit la caméra.
import * as T from 'three'

export type V=[number,number,number]
export type Encre2=[jour:string,ombre:string]
/** Direction de la lumière du port, commune au décor, aux persos et aux ombres au sol. */
export const SOLEIL=new T.Vector3(-.46,.72,.52).normalize()

/** Fond à deux encres : pendant un Super ou un K.-O., tout le décor passe en
 * deux aplats à l'intérieur d'un cercle (x, y, rayon en pixels). */
export const fond={rond:{value:new T.Vector3()},a:{value:new T.Color()},b:{value:new T.Color()},seuil:{value:.56}}
/** Ton des ombres portées de l'arène affichée. */
export const ombreSol={value:new T.Color().setStyle('#7f9799',T.LinearSRGBColorSpace)}
export const fondGLSL=`
uniform vec3 rond,fondA,fondB;uniform float seuil;
vec3 encrer(vec3 c){
  if(rond.z<=0.||distance(gl_FragCoord.xy,rond.xy)>rond.z)return c;
  return dot(c,vec3(.299,.587,.114))>seuil?fondA:fondB;
}`
export const fondUniforms=()=>({rond:fond.rond,fondA:fond.a,fondB:fond.b,seuil:fond.seuil})

const vertex=`
attribute vec3 jour,ombre;
varying vec3 a,b,n;
void main(){a=jour;b=ombre;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const fragment=`
varying vec3 a,b,n;
uniform vec3 soleil;${fondGLSL}
void main(){
  float l=dot(normalize(n),soleil),w=fwidth(l)*.75+.004;
  gl_FragColor=vec4(encrer(mix(b,a,smoothstep(-w,w,l-.1))),1.);
}`
let commun:T.ShaderMaterial|undefined
const matiere=()=>commun??=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,uniforms:{soleil:{value:SOLEIL},...fondUniforms()}})

const p=new T.Vector3(),q=new T.Vector3(),r=new T.Vector3()
export class Decor{
  private pos:number[]=[];private nor:number[]=[];private jour:number[]=[];private ombre:number[]=[];private idx:number[]=[]
  /** Air marin : part de ciel mélangée aux encres selon la distance. */
  constructor(private brume=0,private ciel='#c3d6cd'){}
  private teinte=new Map<string,number[]>()
  private rgb(c:string){
    let t=this.teinte.get(c)
    if(!t){
      const k=(h:string)=>{const n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255].map(x=>x/255)}
      const u=k(c),v=k(this.ciel)
      t=u.map((x,i)=>x+(v[i]-x)*this.brume)
      this.teinte.set(c,t)
    }
    return t
  }
  sommet(v:V,n:V,e:Encre2){
    this.pos.push(...v);this.nor.push(...n);this.jour.push(...this.rgb(e[0]));this.ombre.push(...this.rgb(e[1]))
    return this.pos.length/3-1
  }
  tri(a:number,b:number,c:number){this.idx.push(a,b,c)}
  /** Polygone plan convexe. */
  poly(pts:V[],e:Encre2,n?:V){
    if(!n){
      p.fromArray(pts[0]);q.fromArray(pts[1]).sub(p);r.fromArray(pts[2]).sub(p)
      n=q.cross(r).normalize().toArray() as V
    }
    const s=pts.map(v=>this.sommet(v,n!,e))
    for(let i=2;i<s.length;i++)this.tri(s[0],s[i-1],s[i])
  }
  boite(x:number,y:number,z:number,w:number,h:number,d:number,e:Encre2,dessus:Encre2=e){
    const l=x-w/2,R=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2
    this.poly([[l,b,f],[R,b,f],[R,t,f],[l,t,f]],e,[0,0,1])
    this.poly([[l,t,f],[R,t,f],[R,t,k],[l,t,k]],dessus,[0,1,0])
    this.poly([[l,b,k],[l,b,f],[l,t,f],[l,t,k]],e,[-1,0,0])
    this.poly([[R,b,f],[R,b,k],[R,t,k],[R,t,f]],e,[1,0,0])
  }
  /** Révolution d'un profil [rayon, hauteur, encre] autour d'un axe vertical. */
  tour(x:number,y:number,z:number,profil:[number,number,Encre2][],n=20){
    for(let i=1;i<profil.length;i++){
      const [r0,y0]=profil[i-1],[r1,y1,e]=profil[i],l=Math.hypot(r1-r0,y1-y0)||1,ny=(r0-r1)/l,nr=(y1-y0)/l
      let prev:number[]|undefined
      for(let k=0;k<=n;k++){
        const a=k/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a),N:V=[c*nr,ny,s*nr]
        const cur=[this.sommet([x+c*r0,y+y0,z+s*r0],N,e),this.sommet([x+c*r1,y+y1,z+s*r1],N,e)]
        if(prev){this.tri(prev[0],cur[1],cur[0]);this.tri(prev[0],prev[1],cur[1])}
        prev=cur
      }
    }
  }
  /** Cylindre entre deux points (mât, étai, cordage). */
  barre(a:V,b:V,rayon:number,e:Encre2,n=8,rayon2=rayon){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A).normalize()
    const u=(Math.abs(d.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).cross(d).normalize(),w=d.clone().cross(u)
    let prev:number[]|undefined
    for(let k=0;k<=n;k++){
      const t=k/n*Math.PI*2,N=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w,Math.sin(t)),m=N.toArray() as V
      const cur=[this.sommet(A.clone().addScaledVector(N,rayon).toArray() as V,m,e),this.sommet(B.clone().addScaledVector(N,rayon2).toArray() as V,m,e)]
      if(prev){this.tri(prev[0],cur[0],cur[1]);this.tri(prev[0],cur[1],prev[1])}
      prev=cur
    }
  }
  boule(x:number,y:number,z:number,rx:number,ry:number,rz:number,e:Encre2,n=14){
    const m=n>>1;let prev:number[]=[]
    for(let j=0;j<=m;j++){
      const v=j/m*Math.PI,cur:number[]=[]
      for(let i=0;i<=n;i++){
        const u=i/n*Math.PI*2,a=Math.sin(v)*Math.cos(u),b=Math.cos(v),c=Math.sin(v)*Math.sin(u)
        p.set(a/rx,b/ry,c/rz).normalize()
        cur.push(this.sommet([x+a*rx,y+b*ry,z+c*rz],p.toArray() as V,e))
      }
      if(j)for(let i=0;i<n;i++){this.tri(prev[i],cur[i+1],cur[i]);this.tri(prev[i],prev[i+1],cur[i+1])}
      prev=cur
    }
  }
  /** Surface paramétrée lisse ; l'encre est choisie par bande (v). */
  nappe(f:(u:number,v:number)=>V,nu:number,bandes:{v0:number,v1:number,e:Encre2,n?:number}[]){
    const h=1e-3
    const normal=(u:number,v:number):V=>{
      p.fromArray(f(Math.min(1,u+h),v)).sub(q.fromArray(f(Math.max(0,u-h),v)))
      r.fromArray(f(u,Math.min(1,v+h))).sub(q.fromArray(f(u,Math.max(0,v-h))))
      p.cross(r).normalize()
      if(p.z<0)p.negate()
      return p.toArray() as V
    }
    for(const b of bandes){
      const n=b.n??4;let prev:number[]=[]
      for(let j=0;j<=n;j++){
        const v=b.v0+(b.v1-b.v0)*j/n,cur:number[]=[]
        for(let i=0;i<=nu;i++)cur.push(this.sommet(f(i/nu,v),normal(i/nu,v),b.e))
        if(j)for(let i=0;i<nu;i++){this.tri(prev[i],prev[i+1],cur[i+1]);this.tri(prev[i],cur[i+1],cur[i])}
        prev=cur
      }
    }
  }
  fin(parent:T.Object3D,nom:string){
    const g=new T.BufferGeometry()
    for(const [k,v] of [['position',this.pos],['normal',this.nor],['jour',this.jour],['ombre',this.ombre]] as const)
      g.setAttribute(k,new T.Float32BufferAttribute(v,3))
    g.setIndex(this.idx)
    const m=new T.Mesh(g,matiere());m.name=nom;parent.add(m)
    return m
  }
}
/** Ombre portée : le même maillage aplati au sol dans l'encre d'ombre du béton. */
export const ombreGLSL=`
vec4 aplatir(vec4 monde,vec3 s){
  float h=max(0.,monde.y);
  return vec4(monde.x-s.x/s.y*h,.0035,monde.z-s.z/s.y*h,1.);
}`
export function ombrePortee(m:T.Mesh){
  const o=new T.Mesh(m.geometry,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{soleil:{value:SOLEIL},c:ombreSol,...fondUniforms()},
    vertexShader:`uniform vec3 soleil;${ombreGLSL}void main(){gl_Position=projectionMatrix*viewMatrix*aplatir(modelMatrix*vec4(position,1.),soleil);}`,
    fragmentShader:`uniform vec3 c;${fondGLSL}void main(){gl_FragColor=vec4(encrer(c),1.);}`}))
  o.name='Ombre portée';o.frustumCulled=false;m.parent!.add(o);return o
}
/** Lettrage au pochoir, moulé sur une surface paramétrée (u, v de 0 à 1). */
export function lettrage(parent:T.Object3D,texte:string,couleur:string,police:string,f:(u:number,v:number)=>V,w=1024,h=160){
  const c=document.createElement('canvas');c.width=w;c.height=h
  const draw=()=>{
    const g=c.getContext('2d')!;g.clearRect(0,0,w,h);g.fillStyle=couleur
    g.font=`800 ${h*1.05}px ${police}`;g.textBaseline='middle';g.textAlign='center'
    const m=g.measureText(texte).width;g.save();g.translate(w/2,h*.55);g.scale(Math.min(1.3,(w-20)/m),1);g.fillText(texte,0,0);g.restore()
  }
  draw()
  const t=new T.CanvasTexture(c);t.anisotropy=4;t.colorSpace=T.NoColorSpace
  document.fonts?.load(`800 40px ${police}`).then(()=>{draw();t.needsUpdate=true})
  const pos:number[]=[],uv:number[]=[],idx:number[]=[],n=16
  for(let i=0;i<=n;i++)for(let j=0;j<=4;j++){
    pos.push(...f(i/n,j/4));uv.push(i/n,j/4)
    if(i&&j){const k=i*5+j;idx.push(k-6,k-1,k,k-6,k,k-5)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
  const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{map:{value:t},...fondUniforms()},
    vertexShader:'varying vec2 c;void main(){c=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D map;varying vec2 c;${fondGLSL}void main(){vec4 k=texture2D(map,c);gl_FragColor=vec4(encrer(k.rgb),k.a);}`}))
  m.name='Lettrage';m.renderOrder=1;parent.add(m);return m
}
