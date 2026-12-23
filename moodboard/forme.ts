// Modeleur à facettes : le corps est écrit en anneaux le long des os, sans
// modèle importé. Chaque sommet garde ses poids, y compris après lissage.
import * as T from 'three'

export type Poids=[string,number][]
type Sommet={p:T.Vector3,w:Poids}
type Face={v:number[],m:string}
export type Anneau={c:number[],r:[number,number][],w:Poids,axe?:'x'|'y'|'z'}

const mel=(l:Poids[]):Poids=>{
  const m=new Map<string,number>()
  for(const w of l)for(const [b,k] of w)m.set(b,(m.get(b)??0)+k/l.length)
  return [...m].sort((a,b)=>b[1]-a[1]).slice(0,4)
}
export class Forme {
  s:Sommet[]=[]
  f:Face[]=[]
  v(x:number,y:number,z:number,w:Poids){this.s.push({p:new T.Vector3(x,y,z),w});return this.s.length-1}
  face(m:string,...v:number[]){this.f.push({v,m})}
  /** Tube fermé. Les points d'un anneau tournent dans le même sens, vus depuis le début de l'axe. */
  tube(anneaux:Anneau[],m:string|((i:number,k:number)=>string|null),bouts:[boolean,boolean]=[true,true]){
    const mat=typeof m==='string'?()=>m:m,rangs:number[][]=[]
    for(const a of anneaux)rangs.push(a.r.map(([u,v])=>{
      const [x,y,z]=a.c,axe=a.axe??'y'
      return axe==='y'?this.v(x+u,y,z+v,a.w):axe==='x'?this.v(x,y+u,z+v,a.w):this.v(x+u,y+v,z,a.w)
    }))
    const n=rangs[0].length,centre=(r:number[])=>r.reduce((q,i)=>q.add(this.s[i].p),new T.Vector3()).divideScalar(n)
    // Orienter les faces vers l'extérieur, quel que soit l'axe.
    const a=centre(rangs[0]),b=centre(rangs[rangs.length-1]),p=this.s[rangs[0][0]].p.clone().sub(a),q=this.s[rangs[0][1]].p.clone().sub(a)
    const sens=p.cross(q).dot(b.sub(a))>0
    for(let i=0;i<rangs.length-1;i++)for(let k=0;k<n;k++){
      const l=(k+1)%n,c=mat(i,k)
      if(c===null)continue
      const w=[rangs[i][k],rangs[i][l],rangs[i+1][l],rangs[i+1][k]]
      this.face(c,...sens?w:w.reverse())
    }
    if(bouts[0])this.face(mat(0,0)??'peau',...sens?[...rangs[0]].reverse():rangs[0])
    if(bouts[1]){const r=rangs[rangs.length-1];this.face(mat(rangs.length-2,0)??'peau',...sens?r:[...r].reverse())}
    return rangs
  }
  /** Pavé biseauté entre deux points, rigide sur un os. */
  boite(a:T.Vector3,b:T.Vector3,la:number,ha:number,lb:number,hb:number,w:Poids,m:string,haut=new T.Vector3(0,1,0)){
    const z=b.clone().sub(a).normalize(),x=haut.clone().cross(z).normalize(),y=z.clone().cross(x)
    const coin=(o:T.Vector3,l:number,h:number)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{const p=o.clone().addScaledVector(x,i*l).addScaledVector(y,j*h);return this.v(p.x,p.y,p.z,w)})
    const A=coin(a,la,ha),B=coin(b,lb,hb)
    for(let k=0;k<4;k++){const l=(k+1)%4;this.face(m,A[k],A[l],B[l],B[k])}
    this.face(m,...[...A].reverse());this.face(m,...B)
  }
  /** Construit le côté gauche puis son reflet. */
  deux(f:()=>void){
    const s0=this.s.length,f0=this.f.length;f()
    const n=this.s.length-s0,m=this.f.length-f0
    for(let i=0;i<n;i++){const {p,w}=this.s[s0+i];this.v(-p.x,p.y,p.z,w.map(([b,k])=>[b.replace('Left','Right'),k]))}
    for(let i=0;i<m;i++){const a=this.f[f0+i];this.f.push({m:a.m,v:a.v.map(j=>j+n).reverse()})}
  }
  /** Une passe de Catmull-Clark. Les couleurs restent nettes, face par face. */
  lisser(){
    const o=new Forme(),aretes=new Map<string,{a:number,b:number,f:number[],i:number}>()
    o.s=this.s.map(s=>({p:s.p.clone(),w:s.w}))
    const cle=(a:number,b:number)=>a<b?a+'_'+b:b+'_'+a
    const centres=this.f.map(f=>{const c=new T.Vector3();for(const i of f.v)c.add(this.s[i].p);c.divideScalar(f.v.length);return o.v(c.x,c.y,c.z,mel(f.v.map(i=>this.s[i].w)))})
    this.f.forEach((f,n)=>f.v.forEach((a,k)=>{
      const b=f.v[(k+1)%f.v.length],c=cle(a,b),e=aretes.get(c)
      if(e)e.f.push(n);else aretes.set(c,{a,b,f:[n],i:-1})
    }))
    const parS=this.s.map(()=>({f:[] as number[],e:[] as T.Vector3[],bord:[] as T.Vector3[]}))
    for(const e of aretes.values()){
      const A=this.s[e.a].p,B=this.s[e.b].p,mi=A.clone().add(B).multiplyScalar(.5),p=mi.clone()
      if(e.f.length===2)p.multiplyScalar(2).add(o.s[centres[e.f[0]]].p).add(o.s[centres[e.f[1]]].p).multiplyScalar(.25)
      e.i=o.v(p.x,p.y,p.z,mel([this.s[e.a].w,this.s[e.b].w]))
      for(const i of [e.a,e.b]){parS[i].e.push(mi);if(e.f.length!==2)parS[i].bord.push(mi)}
    }
    this.f.forEach((f,n)=>f.v.forEach(i=>parS[i].f.push(centres[n])))
    parS.forEach((t,i)=>{
      const p=this.s[i].p,q=o.s[i].p
      if(t.bord.length>=2){q.copy(p).multiplyScalar(6).add(t.bord[0]).add(t.bord[1]).multiplyScalar(1/8);return}
      const n=t.f.length;if(n<3)return
      const F=new T.Vector3(),R=new T.Vector3()
      for(const c of t.f)F.add(o.s[c].p);F.divideScalar(n)
      for(const e of t.e)R.add(e);R.divideScalar(t.e.length)
      q.copy(p).multiplyScalar(n-3).add(F).addScaledVector(R,2).divideScalar(n)
    })
    this.f.forEach((f,n)=>f.v.forEach((a,k)=>{
      const N=f.v.length,b=f.v[(k+1)%N],z=f.v[(k+N-1)%N]
      o.face(f.m,a,aretes.get(cle(a,b))!.i,centres[n],aretes.get(cle(z,a))!.i)
    }))
    return o
  }
  triangles(){return this.f.reduce((n,f)=>n+f.v.length-2,0)}
  geometrie(os:T.Bone[],couleurs:Record<string,string>,facettes:boolean){
    const id=new Map(os.map((b,i)=>[b.name.replace('mixamorig',''),i]))
    const doux=this.s.map(()=>new T.Vector3()),nf=this.f.map(f=>{
      const n=new T.Vector3()
      f.v.forEach((a,k)=>{const p=this.s[a].p,q=this.s[f.v[(k+1)%f.v.length]].p;n.x+=(p.y-q.y)*(p.z+q.z);n.y+=(p.z-q.z)*(p.x+q.x);n.z+=(p.x-q.x)*(p.y+q.y)})
      for(const i of f.v)doux[i].add(n)
      return n.clone().normalize()
    })
    doux.forEach(n=>n.normalize())
    const P:number[]=[],N:number[]=[],C:number[]=[],D:number[]=[],I:number[]=[],W:number[]=[],M:number[]=[]
    const noms=Object.keys(couleurs),c=new T.Color()
    this.f.forEach((f,n)=>{
      c.set(couleurs[f.m]??'#ff00ff')
      for(let k=1;k<f.v.length-1;k++){
        const tri=[f.v[0],f.v[k],f.v[k+1]]
        for(const i of tri){
          const s=this.s[i],g=facettes?nf[n]:doux[i]
          P.push(...s.p.toArray());N.push(...g.toArray());D.push(...doux[i].toArray());C.push(c.r,c.g,c.b);M.push(noms.indexOf(f.m))
          const w=s.w.slice(0,4),t=w.reduce((q,x)=>q+x[1],0)
          for(let j=0;j<4;j++){const b=w[j]?id.get(w[j][0]):0;if(b===undefined)throw Error('os '+w[j][0]);I.push(b);W.push(w[j]?w[j][1]/t:0)}
        }
      }
    })
    const g=new T.BufferGeometry(),F=(a:number[],k:number)=>new T.Float32BufferAttribute(a,k)
    g.setAttribute('position',F(P,3)).setAttribute('normal',F(N,3)).setAttribute('doux',F(D,3)).setAttribute('color',F(C,3)).setAttribute('matiere',F(M,1))
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(I,4)).setAttribute('skinWeight',F(W,4))
    return g
  }
}
