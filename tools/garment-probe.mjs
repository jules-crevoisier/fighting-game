// Mesures comparatives du drapé après déformation réelle par WebGL 2.
// Les aires pondèrent les panneaux. On mesure des écarts de présentation,
// sans transformer les mains, rubans, coutures ou vis en tissu simulé.
export function garmentProbe(g,groups,bind) {
  const pos=g.attributes.position.array
  const nk=g.attributes.normal
  const tri=g.index.array
  const cloth=/^(Doublure • poncho|Jupe • pan gauche|Imperméable|Pagne|Sous-veste)$/
  const panels=[]
  const a=[0,0,0], b=[0,0,0], c=[0,0,0]
  const edge=(target,v,i,j,s)=>{
    target[0]=v[i*s]-v[j*s]
    target[1]=v[i*s+1]-v[j*s+1]
    target[2]=v[i*s+2]-v[j*s+2]
  }
  const sq=t=>t[0]*t[0]+t[1]*t[1]+t[2]*t[2]
  const cp=()=>{
    c[0]=a[1]*b[2]-a[2]*b[1]
    c[1]=a[2]*b[0]-a[0]*b[2]
    c[2]=a[0]*b[1]-a[1]*b[0]
  }
  const over=(p,q,r)=>c[0]*p+c[1]*q+c[2]*r
  for(const [name,start,count] of groups){
    if(!cloth.test(name))continue
    const panel={name,start,count,t:[],area:0}
    for(let k=0;k<tri.length;k+=3){
      const i=tri[k], j=tri[k+1], l=tri[k+2]
      if(i<start||i>=start+count)continue
      if(pos[3*i+1]>bind[6].y+.031)continue
      edge(a,pos,j,i,3);edge(b,pos,l,i,3);cp()
      const area=Math.sqrt(sq(c))
      const signed=over(nk.getX(i),nk.getY(i),nk.getZ(i))/area
      if(area<.000001||Math.abs(signed)<.4)continue
      const x=sq(a),z=sq(b)
      edge(a,pos,l,j,3)
      panel.t.push({i,j,l,x,z,y:sq(a),area,s:Math.sign(signed)})
      panel.area+=area
    }
    if(panel.t.length)panels.push(panel)
  }
  const stats={}
  const measure=(v,key,frame)=>{
    for(const panel of panels) {
      let inverted=0,stretched=0,compressed=0,flattened=0,max=0
      for(const {i,j,l,x,z,y,area,s} of panel.t){
        edge(a,v,j,i,6);edge(b,v,l,i,6);cp()
        const scale=Math.sqrt(sq(c))/area
        const check=-s*over(v[i*6+3]+v[j*6+3]+v[l*6+3],v[i*6+4]+v[j*6+4]+v[l*6+4],v[i*6+5]+v[j*6+5]+v[l*6+5])/(3*area*scale)
        // The output vector from the shader is -position; its two edge
        // signs cancel in the cross product.
        if(check>.2)inverted+=area
        if(scale<.4)compressed+=area
        if(Math.abs(check)<=.2)flattened+=area
        const m=sq(a)/x,n=sq(b)/z;edge(a,v,l,j,6)
        const q=Math.max(m,n,sq(a)/y)
        if(q>4)stretched+=area
        if(q>max)max=q
      }
      const percent=x=>Math.round(x/panel.area*10000)/100
      const row={frame,flips:percent(inverted),shear:percent(stretched),fold:percent(compressed),edgeOn:percent(flattened),max:+Math.sqrt(max).toFixed(3)}
      const group=stats[panel.name]??={}
      ;(group[key]??=[]).push(row)
    }
  }
  return {stats,measure}
}
