import {maskVertex} from './masks'
import {foldGuide} from './lift'

// The cloth follows the outside of both knees without inheriting their twists.
// All distances use the same local units as the animation skeleton.
export const vertex=`
attribute vec4 rig;
attribute vec3 curl,knuckle;
attribute vec3 bent;
attribute float section;
attribute float line;
uniform mat4 joints[15];
uniform vec3 rightHip,leftHip,rightKnee,leftKnee,rightAnkle,leftAnkle;
uniform float grip,mantle;
uniform vec4 fingersA,fingersB;
uniform vec2 thumbs;
uniform sampler2D pleatMap,sleeveMap;
uniform vec4 opening;
uniform vec3 foldMetric;
uniform vec2 motion;
uniform float inkWeight;
varying vec3 N,V;
varying vec2 coord;
varying float reversePrint;
varying float metal,paint,lining,hem,partID; attribute vec2 fabric;
attribute vec2 density; varying vec2 thread;
${maskVertex}
${foldGuide}

vec3 avoid(vec3 p,vec3 hip,vec3 knee,float r,vec3 outward){
  vec3 axis=knee-hip;
  vec3 c=hip+axis*clamp(dot(p-hip,axis)/max(.001,dot(axis,axis)),0.,1.);
  vec3 d=p-c;
  float l=length(d);
  float offset=max(0.,r-l);
  return p+(.815*offset)*normalize(d+.092*outward);
}

// Minimal swing around a thigh. Straps follow the bend but never inherit axial twist.
vec3 carry(vec3 point,vec3 root,vec3 rest,vec3 tip,float depth){
  vec3 a=normalize(rest-root),b=normalize(tip-root);
  vec3 d=point-mix(root,rest,depth),k=cross(a,b);
  vec3 q=cross(k,d);
  return q+cross(k,q)/max(.077,1.+dot(a,b));
}

// Glissières et plaques tenues par leur bord haut. Un axe unitaire de
// bascule dans le plan horizontal évite toute dilatation des boucles.
vec3 hinge(vec3 p,vec3 axis,float angle){
  float q=dot(p,axis),c=cos(angle),s=sin(angle);
  return p+axis*(q*(c-1.)-p.y*s)+vec3(0.,q*s+p.y*(c-1.),0.);
}

// Le lin dépasse la dernière plaque du tablier. Dérouler sa longueur sur
// un arc tangent au sol, puis à plat. Le pli est parallèle à la ligne de
// contact, même si le bassin s'incline aussi sur le côté en se relevant.
void linen(inout vec3 p,inout vec3 n,mat4 base,float pitch){
  const float radius=.094;
  vec3 up=vec3(base[0].y,base[1].y,base[2].y);
  vec3 face=vec3(0.,-sin(pitch),cos(pitch));
  float c=clamp(dot(up,face),-1.,1.);
  float relief=position.z+.220;
  float height=dot(up,p)+base[3].y-c*relief;
  // Debout, la pointe seule touche. Sur le dos, ménager aussi l'épaisseur
  // des plis centraux et la largeur du trait d'encre.
  float guard=.014+.009*smoothstep(.06,.22,max(c,abs(up.x)));
  float drop=guard+radius*(1.-c)-height;
  if(drop<=0.)return;
  float slope=sqrt(max(.000001,1.-c*c));
  vec3 down=(face*c-up)/slope;
  float run=drop/slope;
  float angle=min(run/radius,acos(c));
  float tail=run-radius*angle;
  float s=sin(angle),k=cos(angle)-1.;
  p+=down*((radius-relief)*s-radius*angle+k*tail)
     +face*(s*tail-(radius-relief)*k);
  // Les plis sculptés et leur éclairage tournent avec la fibre.
  vec2 q=vec2(dot(n,down),dot(n,face));
  n+=down*(k*q.x-s*q.y)+face*(s*q.x+k*q.y);
}

void fitting(inout vec3 p,inout vec3 n){
  mat4 base=joints[0];
  vec3 right=((joints[6]*vec4(rightKnee,1.)).xyz-(base*vec4(rightHip,1.)).xyz)*mat3(base);
  vec3 left=((joints[12]*vec4(leftKnee,1.)).xyz-(base*vec4(leftHip,1.)).xyz)*mat3(base);
  vec3 a=normalize(right),b=normalize(left);
  vec3 pivot,axis,offset=vec3(0.);
  float pitch=0.;
  if(section==9.||section==10.){
    bool back=section==10.;
    float signum=sign(p.x);
    vec3 leg=p.x<0.?a:b;
    axis=back?vec3(.96,0.,-.28):vec3(.8*signum,0.,.6);
    pivot=back?vec3(.327,1.278,-.067):vec3(.246*signum,1.407,.137);
    float open=smoothstep(-.44,.638,leg.y);
    float outLeg=smoothstep(.086,.862,dot(leg,axis));
    pitch=(back?1.07:.97)*open+(back?.211:.146)*outLeg;
    offset=vec3(0.,(back?.197:.154)*open+.022*outLeg,0.)+axis*(.025*open+.012*outLeg);
  }else{
    bool front=section!=11.;
    bool heavy=section==7.;
    float dz=front?1.:-1.;
    axis=vec3(0.,0.,dz);
    pivot=heavy?vec3(0.,1.317,.241):vec3(0.,1.326,dz*.179);
    float drive=max(a.z*dz+a.y*.282,b.z*dz+b.y*.282);
    pitch=smoothstep(.018,1.074,drive)*(heavy?.99:.714);
    pitch+=.054*abs(motion.y)*sin(motion.x*4.3);
    if(!front)pitch*=smoothstep(.2,.48,(base*vec4(pivot,1.)).y);
    offset=vec3(0.,.038*pitch,0.);
  }
  p=pivot+hinge(p-pivot,axis,pitch)+offset;
  n=hinge(n,axis,pitch);
  if(section==11.&&position.y<.977)linen(p,n,base,pitch);
}

// La dragonne d'Echo sort des deux cuisses. Les brins droits cèdent de la
// longueur au demi-cercle quand les jambes s'écartent. L'arc de chaque
// anneau et son angle autour de la fibre sont inscrits dans la forme 12.
void strap(out vec3 p,out vec3 n){
  const float halfPi=1.570796327,halfLen=.41003;
  mat4 base=joints[0];
  vec3 a=mix((base*vec4(leftHip,1.)).xyz,(joints[12]*vec4(leftKnee,1.)).xyz,.265)/1.335;
  vec3 b=mix((base*vec4(rightHip,1.)).xyz,(joints[6]*vec4(rightKnee,1.)).xyz,.265)/1.335;
  vec3 mid=.5*(a+b)-.022*base[1].xyz-.009*base[2].xyz;
  vec3 span=.5*(a-b)+.008*base[0].xyz;
  float radius=max(.001,length(span)),leg=max(0.,halfLen-halfPi*radius);
  vec3 axis=span/radius;
  float tilt=.2+.72*(1.-smoothstep(.28,.64,mid.y));
  float sway=.109*motion.y+.037*sin(motion.x*4.);
  vec3 pull=vec3(-sway,-.8,0.)-tilt*base[1].xyz-.515*base[2].xyz;
  vec3 down=normalize(pull-dot(pull,axis)*axis);
  // Au sol, rabattre tout le plan de la boucle, sans aplatir son profil.
  vec3 up=normalize(vec3(0.,1.,0.)-axis*axis.y);
  float bound=max(0.,mid.y-.028-radius*abs(axis.y))/max(.001,(leg+radius)*up.y);
  float slope=-dot(down,up);
  if(slope>bound){
    vec3 side=down+up*slope;
    down=side*(sqrt(max(0.,1.-bound*bound))/max(.001,length(side)))-up*bound;
  }
  float arc=(bent.x+bent.y*(1./127.))*halfLen;
  float angle=clamp(arc/radius,-halfPi,halfPi);
  float s=sin(angle),c=cos(angle);
  float drop=leg+radius*c-max(0.,abs(arc)-halfPi*radius);
  float phi=bent.z*(127.*1.047197551);
  vec3 u=(axis*s-down*c)*cos(phi),v=cross(down,axis)*sin(phi);
  p=(mid-axis*(radius*s)+down*drop+.00585*u+.009*v)*1.335;
  n=(.009/.00585)*u+v;
}

void main(){
  int i=int(rig.x),j=int(rig.y);
  mat4 pose=joints[i]*(1.-rig.z/255.)+joints[j]*(rig.z/255.);
  vec3 p=position;
  vec3 n=normal;
  reversePrint=determinant(mat3(modelViewMatrix))<0.?1.:0.;
  if(section==13.&&reversePrint>.5){
    p+=(curl+256.*knuckle)*(1.335/9500.);
    n=bent;
  }
  articulate(p,n);
  if(section>=7.&&section<12.)fitting(p,n);
  if(section==1.){
    // Flexion relative au poing global. La pose neutre de chaque doigt
    // garde ses deux phalanges intermédiaires et son axe d'opposition.
    int digit=int(faceMap.y);
    float addFlex=0.;
    if(digit==5)addFlex=i==5?thumbs.x:thumbs.y;
    else if(digit>0&&digit<=4)addFlex=(i==5?fingersA:fingersB)[digit-1];
    float fold=clamp(grip+addFlex,0.,1.);
    p+=curl*(1.335/800.)*fold;
    p+=knuckle*(1.335/2500.)*(4.*fold*(1.-fold));
    n=mix(n,bent,fold);
  }
  vec3 skinned=(pose*vec4(p,1.)).xyz;
  n=mat3(pose)*n;
  if(section==12.)strap(skinned,n);
  if(section==0.&&knuckle.z>0.&&opening.w>0.){
    vec2 sampleUV=vec2((knuckle.x+128.5+knuckle.y*256.)*opening.z,i==3?opening.x:opening.y);
    vec3 fold=texture(sleeveMap,sampleUV).rgb*255.-128.;
    skinned+=mat3(joints[i])*fold*opening.w;
    vec3 bevel=texture(sleeveMap,sampleUV+vec2(0.,.5)).rgb*255.-128.;
    n+=mat3(joints[i])*(bevel/56.);
  }
  float h=rightHip.y-p.y;
  if((section>=2.&&section<=4.||section==6.)&&h>-.26){
    float onLeg=smoothstep(-.26,.051,h);
    bool loose=section==4.;
    bool under=section==3.;
    bool pocket=section==6.;
    mat4 hip=joints[0];
    vec3 r=(joints[6]*vec4(rightKnee,1.)).xyz;
    vec3 l=(joints[12]*vec4(leftKnee,1.)).xyz;
    vec3 df=l-(hip*vec4(leftKnee,1.)).xyz;
    vec3 dn=r-(hip*vec4(rightKnee,1.)).xyz;
    float x=(pocket?-.31:p.x);
    float u=clamp(x/.334,-1.,1.);
    float side=.5+.5*u*(1.162-.162*u*u);
    float height=pocket?.31:(loose?min(h,.361):h);
    vec3 shift=mix(dn,df,side);
    float depth=clamp(height/(rightHip.y-rightKnee.y),0.,1.02);
    float speed=clamp((length(dn)+length(df))*.8,0.,1.);
    vec3 world=(hip*vec4(p,1.)).xyz;
    float fly=motion.x*3.93+dot(p,vec3(3.,11.,2.));
    float layer=under?-.001:.008;
    vec3 outDir=mat3(hip)*normalize(vec3(p.x,.005,p.z));
    vec3 hr=(hip*vec4(rightHip,1.)).xyz;
    vec3 hl=(hip*vec4(leftHip,1.)).xyz;
    vec3 tr=r-dn,tl=l-df;
    vec3 ankleR=(joints[7]*vec4(rightAnkle,1.)).xyz;
    vec3 ankleL=(joints[13]*vec4(leftAnkle,1.)).xyz;
    vec3 thigh=mix(r-hr,l-hl,side);
    vec3 up=mat3(hip)*vec3(0.,1.,0.);
    float lift=max(0.,dot(shift,up)-.356);
    float raise=smoothstep(-.44,.36,dot(thigh,up));
    float swing=smoothstep(-.27,.28,height);
    float fold=swing*mix(.35,.784,raise);
    float skim=smoothstep(.33,.698,height);
    float openLeg=smoothstep(.14,1.05,length(dn-df));
    float reach=rightHip.y-rightKnee.y;
    float joint=height/reach-.927;
    float hem=(joint+sqrt(joint*joint+.011))*.5;
    float sliding=under?(.244-.185*u*u):(.217-.16*u*u);
    float ease=(height/reach-hem)*(1.-openLeg*sliding*depth);
    vec3 tail=vec3(0.,max(0.,h-ease*reach),0.);
    vec3 anchor=world+mat3(hip)*tail;
    vec3 qn=carry(anchor,hr,tr,r,ease);
    vec3 qf=carry(anchor,hl,tl,l,ease);
    vec3 foldOffset=mix(qn,qf,side)*fold;
    world+=shift*ease+foldOffset;
    world+=up*lift*(.38*(1.-ease));
    world+=hem*mix(ankleR-r-tr+hr,ankleL-l-tl+hl,side);
    world-=mix(vec3(0.,1.,0.),up,.64)*(speed*skim*(.018+.043*(1.-u*u)));
    world+=outDir*depth*(layer+.041*speed);
    // La doublure longue suit le bissecteur formé par le fémur et le
    // tibia. La réserve de tissu passe sur la rotule quand elle monte.
    if(mantle>.5&&(under||loose)&&height>.0){
      vec3 axis=normalize(thigh);
      vec3 cuff=mix(ankleR-r,ankleL-l,side);
      vec3 arc=axis-cuff/max(.07,length(cuff));
      vec3 tilt=arc/max(.103,length(arc));
      float upper=smoothstep(-.76,.12,dot(axis,up));
      if(loose)upper*=1.24*smoothstep(.363,.687,h);
      world+=.079*upper*depth*normalize(outDir+.65*tilt);
      world+=.093*upper*skim*tilt;
    }
    if(!loose&&!pocket){
      float radius=(under?.127:.184)+.036*(1.-depth);
      world=avoid(world,hr,r,radius,outDir);
      world=avoid(world,hl,l,radius,outDir);
      if(under&&height>.27){
        world=avoid(world,r,ankleR,.102,outDir);
        world=avoid(world,l,ankleL,.102,outDir);
      }
    }
    else if(loose){
      float lift=smoothstep(.274,.551,h);
      vec3 reachDir=mix(r-hr,l-hl,side);
      world+=lift*(.035*outDir+.119*speed*normalize(reachDir)+.138*raise*normalize(thigh));
      world+=lift*min(h-height,.344)*.59*(mat3(hip)*vec3(0.,1.,0.)-vec3(0.,1.,0.));
    }
    float sway=loose?smoothstep(.44,.81,h):smoothstep(.21,.72,h);
    bool guided=mantle>.5&&under&&foldMetric.z>0.;
    vec3 draft=outDir*(sway*.013*sin(fly));
    draft.x-=sway*(loose?.176:.061)*(motion.y+.13*cos(fly));
    if(!guided)world+=draft;
    if(foldMetric.z!=0.){
      // La même adresse sur les deux côtés d'une couture. Déplacement
      // local du patron, orienté vers le monde par le bassin déjà animé.
      vec3 code=knuckle+128.;
      vec2 patchUV=code.xy+256.*vec2(mod(code.z,16.),floor(code.z/16.));
      vec2 chart=(patchUV*(1./32.)+.5)*foldMetric.xy;
      vec3 offset=(texture(pleatMap,chart).rgb*255.-128.)*foldMetric.z;
      world+=mat3(hip)*offset;
    }
    if(mantle>.5&&under&&h>0.304&&foldMetric.z>0.){
      // La pointe libre du pan peut revenir sur le genou d'appui, en
      // dehors de la nappe principale. Préserver son volume au passage.
      vec3 gap=world-(p.x<0.?r:l);
      float dist=length(gap);
      float fall=max(0.,0.152-dist);
      world+=gap*(fall*smoothstep(0.,0.084,fall)*smoothstep(0.304,0.554,h)/max(.029,dist));
    }
    if(guided&&sway>0.){
      float space=min(airGap(world,hr,r,0.121),airGap(world,hl,l,0.121));
      space=min(space,min(airGap(world,r,ankleR,0.105),airGap(world,l,ankleL,0.105)));
      world+=space*draft;
    }
    if(loose&&world.y<.018){world.x-=(.018-world.y)*.65;world.y=.018;}
    skinned=mix(skinned,world,onLeg);
    vec3 foldN=mat3(hip)*normal;
    vec3 rest=mix(tr-hr,tl-hl,side);
    foldN+=fold*carry(foldN,vec3(0.),rest,thigh,0.);
    n=mix(n,foldN,onLeg*.88);
  }
  float tuck=0.;
  if(mantle>.5&&section==2.&&foldMetric.z>0.&&h>-.71&&h<.212){
    mat4 hip=joints[0];
    vec3 up=mat3(hip)*vec3(0.,1.,0.);
    float panel=smoothstep(-.71,-.395,h)*(1.-smoothstep(.026,.212,h));
    vec3 before=skinned;
    kneeLift(skinned,p,up,(hip*vec4(rightHip,1.)).xyz,(joints[6]*vec4(rightKnee,1.)).xyz,-1.,panel);
    kneeLift(skinned,p,up,(hip*vec4(leftHip,1.)).xyz,(joints[12]*vec4(leftKnee,1.)).xyz,1.,panel);
    tuck=smoothstep(.001,.054,length(skinned-before));
  }
  if(section==5.){
    // Le premier coude suit l'embout. Au-delà, la spirale garde son
    // diamètre et coulisse sur le harnais sans hériter du roulis du crâne.
    if(i==1 && j==2){
      vec3 arm=p-vec3(0.,1.505,.185)*1.335;
      float amount=smoothstep(.0,.105,length(arm))*(rig.z/255.);
      mat3 delta=(mat3(joints[2])-mat3(joints[1]))*amount;
      skinned-=delta*arm;
      n-=delta*normal;
    }
    skinned.x+=sin(motion.x*4.+p.y*6.)*.0025;
  }
  vec4 view=modelViewMatrix*vec4(skinned,1.);
  N=normalize(normalMatrix*n);
  lining=section==3.?1.:0.;
  hem=(section==2.||section==3.)&&foldMetric.z>0.?max(tuck,smoothstep(-.156,.116,h)):0.;
  V=-view.xyz;coord=uv;metal=rig.w/255.;paint=fabric.x;partID=fabric.y;
  thread=uv*density/11.52;
  #ifdef OUTLINE
    float scale=clamp(-view.z/(2.18*projectionMatrix[1][1]),.722,1.63);
    view.xyz+=N*line*.000045*scale*inkWeight;
    view.z-=.0028;
  #endif
  gl_Position=projectionMatrix*view;
}
`
