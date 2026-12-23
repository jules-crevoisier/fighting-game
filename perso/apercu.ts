// Une planche de vues du personnage. Piloté par apercu.mjs.
import * as T from 'three'
import {Perso,lumieres} from './rendu'
type Vue={cadre:string,angle:number,haut?:number,geste?:string,image?:number,zoom?:number}
;(async()=>{
  const {vues,w,h,dpr}=(window as any).demande as {vues:Vue[],w:number,h:number,dpr:number}
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(dpr);r.setSize(w,h);r.shadowMap.enabled=true;r.shadowMap.type=T.BasicShadowMap;r.toneMapping=T.NoToneMapping
  const s=new T.Scene();s.background=new T.Color('#b9b4c4');const l=lumieres(s),p=await Perso.charger('/perso.glb');s.add(p.root)
  const sol=new T.Mesh(new T.CircleGeometry(.5,48),new T.MeshBasicMaterial({color:'#9b93ab'}));sol.rotation.x=-Math.PI/2;sol.position.y=-.002;s.add(sol)
  const cols=Math.min(vues.length,Math.max(1,Math.round(1640/w))),c=document.createElement('canvas');c.width=w*dpr*cols;c.height=h*dpr*Math.ceil(vues.length/cols);const g=c.getContext('2d')!
  for(const [i,v] of vues.entries()){
    await p.poser(v.geste??'A',v.image??0)
    const L=(n:string)=>p.lieu(n),H=L('Head').lerp(L('HeadTop_End'),.42)
    const [o,t]=({tete:[H,.40],visage:[H.clone().add(new T.Vector3(0,-.01,0)),.27],buste:[L('Spine2').lerp(L('Neck'),.6),.78],jambes:[L('LeftLeg').lerp(L('RightLeg'),.5),1.15],pieds:[L('LeftFoot').lerp(L('RightFoot'),.5).add(new T.Vector3(0,.06,0)),.5],
      mainG:[L('LeftHandMiddle1'),.3],mainD:[L('RightHandMiddle1'),.3],bassin:[L('Hips'),.62],corps:[new T.Vector3(L('Hips').x,.92,L('Hips').z),2.02]} as Record<string,[T.Vector3,number]>)[v.cadre]
    const f=22,k=new T.PerspectiveCamera(f,w/h,.05,40),taille=t/(v.zoom??1),d=taille/2/Math.tan(f*Math.PI/360),a=v.angle*Math.PI/180,e=(v.haut??4)*Math.PI/180
    k.position.set(o.x+Math.sin(a)*Math.cos(e)*d,o.y+Math.sin(e)*d,o.z+Math.cos(a)*Math.cos(e)*d);k.lookAt(o)
    // La lumière suit la caméra : on juge toujours le jour et l'ombre dans la même image.
    const q=new T.Vector3(-2.2,4.2,4.2).applyAxisAngle(new T.Vector3(0,1,0),a);l.position.copy(q)
    r.render(s,k);g.drawImage(r.domElement,(i%cols)*w*dpr,Math.floor(i/cols)*h*dpr)
  }
  r.domElement.remove();document.body.style.margin='0';document.body.append(c);console.log('INFO triangles',p.triangles);(window as any).planche=()=>c.toDataURL('image/png');(window as any).fini=true
})()
