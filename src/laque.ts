// Nuancier « laque » de la nouvelle direction artistique : peinture de coque.
// Chaque matière a deux encres, une au jour et une à l'ombre, sans dégradé.
// L'ombre est une autre couleur, pas la même en plus sombre.
import * as T from 'three'

export type Encre={nom:string,jour:string,ombre:string}
/** Peint les deux cartes de couleur à partir de la carte des encres. */
export function teindre(ids:CanvasImageSource,w:number,h:number,encres:Encre[],taille=2048){
  const c=document.createElement('canvas');c.width=w;c.height=h
  const g=c.getContext('2d',{willReadFrequently:true})!
  g.imageSmoothingEnabled=false;g.drawImage(ids,0,0)
  const src=g.getImageData(0,0,w,h),out=g.createImageData(w,h)
  return (['jour','ombre'] as const).map(face=>{
    const rgb=encres.map(e=>{const n=parseInt(e[face].slice(1),16);return [n>>16,n>>8&255,n&255]})
    for(let i=0;i<src.data.length;i+=4){
      const k=rgb[src.data[i]]??rgb[0]
      out.data[i]=k[0];out.data[i+1]=k[1];out.data[i+2]=k[2];out.data[i+3]=255
    }
    g.putImageData(out,0,0)
    const d=document.createElement('canvas');d.width=d.height=taille
    const q=d.getContext('2d')!;q.imageSmoothingQuality='high';q.drawImage(c,0,0,taille,taille)
    return carte(d)
  }) as [T.Texture,T.Texture]
}
export function carte(d:TexImageSource){
  const t=new T.Texture(d as HTMLImageElement)
  t.colorSpace=T.NoColorSpace;t.flipY=true;t.anisotropy=4;t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true
  return t
}
const vertex=`
#include <common>
#include <skinning_pars_vertex>
varying vec3 N,V;
varying vec2 coord;
uniform float inkWeight;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  N=normalize(transformedNormal);V=-mvPosition.xyz;coord=uv;
  #ifdef OUTLINE
    float scale=clamp(-mvPosition.z/(2.18*projectionMatrix[1][1]),.722,1.63);
    mvPosition.xyz+=N*.0052*scale*inkWeight;
    mvPosition.z-=.004;
    gl_Position=projectionMatrix*mvPosition;
  #endif
}`
const fragment=`
varying vec3 N,V;
varying vec2 coord;
uniform sampler2D jour,ombre,visage;
uniform vec4 cadre;
uniform vec2 mimique;
uniform vec3 keyLight,glow;
uniform float flash;
void main(){
  vec3 n=normalize(N),v=normalize(V);
  if(!gl_FrontFacing)n=-n;
  float l=dot(n,normalize(keyLight));
  float w=fwidth(l)*.75+.004;
  float key=smoothstep(-w,w,l-.12);
  vec3 a=texture2D(jour,coord).rgb,b=texture2D(ombre,coord).rgb;
  vec2 f=(coord-cadre.xy)/(cadre.zw-cadre.xy);
  vec4 trait=texture2D(visage,(vec2(mimique.x,1.-mimique.y)+f)/vec2(3.,2.));
  float dedans=step(0.,f.x)*step(f.x,1.)*step(0.,f.y)*step(f.y,1.)*trait.a;
  a=mix(a,trait.rgb,dedans);
  b=mix(b,trait.rgb*vec3(.68,.76,.84),dedans);
  vec3 g=mix(b,a,key);
  // Touche de laque : un reflet net, blanc cassé, sur les parties au jour.
  vec3 h=normalize(normalize(keyLight)+v);
  float spec=dot(n,h),sw=fwidth(spec);
  float chaud=max(max(a.r,a.g),a.b)-min(min(a.r,a.g),a.b);
  g=mix(g,mix(a,vec3(1.,.985,.93),.62),smoothstep(.978-sw,.978+sw,spec)*key*step(.0,chaud)*(1.-dedans));
  g=mix(g,vec3(1.,.985,.93),flash*.85);
  gl_FragColor=vec4(g,1.);
}`
export type Laque={mat:T.ShaderMaterial,line:T.ShaderMaterial}
export function laque(u:Record<string,T.IUniform>,cartes:[T.Texture,T.Texture],visage:T.Texture,cadre:number[],trait='#14222b'):Laque{
  const uniforms={jour:{value:cartes[0]},ombre:{value:cartes[1]},visage:{value:visage},
    cadre:{value:new T.Vector4(...cadre)},mimique:{value:new T.Vector2()},
    keyLight:u.keyLight,glow:u.glow,flash:u.flash,inkWeight:u.inkWeight}
  const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment})
  const n=new T.Color(trait).convertLinearToSRGB()
  const line=new T.ShaderMaterial({uniforms,defines:{OUTLINE:1},vertexShader:vertex,side:T.BackSide,
    fragmentShader:`void main(){gl_FragColor=vec4(${n.r.toFixed(4)},${n.g.toFixed(4)},${n.b.toFixed(4)},1.);}`})
  return {mat,line}
}
