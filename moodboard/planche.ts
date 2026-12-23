import * as T from 'three'
import {Combattant,type Allure} from './combattant'
const q=new URLSearchParams(location.search)
const NAYA={peau:'#c98a5e',haut:'#f4efe6',veste:'#ff5a1f',bord:'#26202e',bord2:'#26202e',doublure:'#ffc24a',pantalon:'#2d3a5c',ceinture:'#26202e',accent:'#ffc24a',bande:'#f4efe6',bande2:'#d9cfc0',chaussure:'#f4efe6',semelle:'#26202e',lacet:'#ff5a1f',bout:'#ff5a1f',cheveux:'#2b1d2e',blanc:'#ffffff',iris:'#2b1d2e',trait:'#1a1220',sourcil:'#2b1d2e',levre:'#a5503f'}
const BROK={peau:'#e0a07a',pantalon:'#4a3a52',ceinture:'#2a2230',bord2:'#2a2230',accent:'#16b8a6',metal:'#8d97ad',chaussure:'#5a3b30',semelle:'#241c24',lacet:'#241c24',bout:'#8d97ad',barbe:'#d6562c',barbe2:'#f07a3c',blanc:'#ffffff',iris:'#24506a',trait:'#2a1a1a',sourcil:'#b8451f'}
;(async()=>{
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(innerWidth,innerHeight);document.body.append(r.domElement);document.body.style.margin='0'
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
  const s=new T.Scene();s.background=new T.Color('#9fb4c4')
  s.add(new T.HemisphereLight('#dfeaff','#8a7a70',1.6));const d=new T.DirectionalLight('#fff0d8',3);d.position.set(3,6,5);d.castShadow=true;d.shadow.mapSize.set(2048,2048);s.add(d)
  const sol=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshLambertMaterial({color:'#8fa0aa'}));sol.rotation.x=-Math.PI/2;sol.receiveShadow=true;s.add(sol)
  const lisse=Number(q.get('lisse')??0),pose=q.get('pose')??'garde',im=Number(q.get('im')??0)
  let i=0
  for(const [qui,c] of [['naya',NAYA],['brok',BROK]] as const)for(const tour of [-.1,-1.1]){
    const a:Allure={lisse,facettes:!lisse,tete:1.12,main:1.08,pied:1,couleurs:c}
    const f=await Combattant.creer(qui,a,()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide}))
    await f.poser(pose,im,-2.1+i*1.4,1,0,qui==='brok'?1.12:1);f.root.rotation.y=Math.PI/2+tour-.0;f.root.rotation.y=tour<-.5?1.45:.35;s.add(f.root);i++
    console.log('INFO',qui,f.triangles)
  }
  const cam=new T.PerspectiveCamera(24,innerWidth/innerHeight,.1,100);cam.position.set(0,1.25,Number(q.get('z')??8));cam.lookAt(0,.98,0)
  if(q.get('gros')){cam.position.set(Number(q.get('gros')),1.6,3);cam.lookAt(Number(q.get('gros')),1.5,0)}
  r.render(s,cam);(window as any).fini=true
})()
