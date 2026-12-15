import * as T from 'three'
import {features,vertices} from './palette-data'

// Une classe par îlot et le profil de fermeture de la fente. Les fissures
// de la laque, la cornée sous le verre et le bord de l'orbite restent fixes.
export function rigMask(mesh:T.BufferGeometry,id:number){
  const pos=mesh.getAttribute('position'),uv=mesh.getAttribute('uv')
  const mask=new Int8Array(pos.count*2)
  if(vertices[id]===pos.count){
    for(const [start,count,role] of features[id]){
      if(role<0){
        for(let i=start;i<start+count;i++)mask[2*i+1]=-role
        continue
      }
      for(let i=start;i<start+count;i++)mask[2*i]=role
      if(role!==1)continue
      // Les rangs UV d'un iris ont les mêmes abscisses et un axe non rectiligne.
      let cols=1
      while(cols<count&&uv.getY(start+cols)===uv.getY(start))cols++
      if(cols===count||count%cols!==0)throw Error('Anneau de paupière incomplet')
      for(let x=0;x<cols;x++){
        const upper=pos.getY(start+x),lower=pos.getY(start+x+count-cols)
        const center=.493*upper+.507*lower
        for(let i=start+x;i<start+count;i+=cols){
          // Un incrément représente 1/5 mm.
          mask[2*i+1]=Math.round(T.MathUtils.clamp((pos.getY(i)-center)*5000/1.335,-127,127))
        }
      }
    }
  }
  mesh.setAttribute('faceMap',new T.BufferAttribute(mask,2))
}

export const maskVertex=`
attribute vec2 faceMap;
uniform vec4 expression;
varying float lamp;

// Profil ajusté aux deux anneaux de la visière. Le curseur tourne dans
// le plan du masque et épouse la courbure au lieu de traverser le verre.
float shellDepth(vec2 q){
  float x=q.x,y=q.y;
  return x*(-.37838-x*(8.10313+70.969*x))+y*(.04436-y*(2.5553+34.373*y)-1.91014*x);
}
mat2 swing(float angle){
  float c=cos(angle),s=sin(angle);
  return mat2(c,s,-s,c);
}
void articulate(inout vec3 p,inout vec3 n){
  lamp=0.;
  float part=faceMap.x;
  if(part==0.)return;
  const float size=1.335;
  if(part==1.){
    lamp=1.;
    p.y+=size*.0002*faceMap.y*(expression.y-1.);
  }else if(part==2.){
    lamp=1.;
    vec2 origin=vec2(.0435,1.699);
    vec2 q=p.xy/size-origin;
    mat2 rotation=swing(expression.w);
    vec2 next=rotation*q;
    p.xy=(origin+next)*size;
    p.z+=size*(shellDepth(next)-shellDepth(q));
    n.xy=rotation*n.xy;
  }else if(part==3.||part==4.){
    float hinge=part==4.?1.-smoothstep(1.539,1.613,p.y/size):1.;
    vec2 pivot=vec2(1.634,.032)*size;
    mat2 rotation=swing(expression.z*.326*hinge);
    p.yz=pivot+rotation*(p.yz-pivot);
    n.yz=rotation*n.yz;
  }else if(part==5.){
    lamp=.64;
  }else if(part==6.){
    p.y+=size*.006*(expression.y-1.);
  }
}
`
