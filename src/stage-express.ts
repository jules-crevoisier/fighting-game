import {Batch,seed,sides,type Built,type P} from './stage-kit'
import {lightTrain} from './stage-transmission'

export const trainX=(time:number)=>45-(time+4.075)%17.82*5.128

const ink='#36243f',dark='#4c2b4a',metal='#803653',garnet='#a83248',red='#d44548',bright='#ef5e44',
  rim='#ffa66d',cream='#ffca84',glass='#594267',shade='#624057',sun='#ffda91'

/** Chaque silhouette est placée dans une baie vitrée. Les bras relevés et
 * les courroies s'arrêtent au montant supérieur, y compris en vue oblique. */
function passengers(g:Batch,x:number,z:number,r:ReturnType<typeof seed>){
  g.face(x,1.173,z,.379,.337,'#d66f66',sun)
  g.face(x,1.297,z+.002,.372,.088,cream,'#ffe899')
  g.face(x,1.018,z+.004,.375,.047,'#a24e59')
  if(r()>.6)g.face(x+.097,1.205,z+.006,.021,.263,'#ac615e')
  for(const s of sides){
    const u=x+s*.112
    g.face(u,1.307,z+.008,.011,.094,'#b9645b')
    g.ring(u,1.255,z+.008,.026,.008,'#a05359',5)
  }
  const people=Math.floor(r(.34,2.95))
  for(let i=0;i<people;i++){
    const u=x+(people===2?(i-.5)*.167:r(-.074,.074))
    const y=r(1.088,1.195),rad=r(.032,.048)
    const col=r()<.44?shade:'#865064'
    const dir=r()<.5?1:-1
    g.circle(u,y,z+.01,rad,col,7,rad*1.14)
    g.line([u,y,z+.01],[u,1.032,z+.01],rad*1.12,col)
    g.quad([u-.082,.998,z+.01],[u+.081,.998,z+.01],[u+.058,y-.041,z+.01],[u-.051,y-.05,z+.01],col)
    if(r()<.32)g.circle(u+dir*.043,y+.021,z+.01,.021,col,5)
    if(y>1.131&&r()<.36)g.line([u+dir*.039,y-.047,z+.01],[u+dir*.053,1.244,z+.01],.024,col)
    if(r()<.09)g.tri([u-.037,y+.018,z+.01],[u-.03,y+.061,z+.01],[u+.022,y+.032,z+.01],col)
  }
  g.face(x,1.09,z+.013,.375,.013,'#c9826f')
  g.face(x,1.341,z+.014,.366,.016,'#fff6bb')
  if(r()<.34){
    g.quad([x-.132,1.152,z+.013],[x-.094,1.152,z+.013],[x+.024,1.333,z+.013],[x-.023,1.333,z+.013],rim)
  }
}

// Coupe progressive de la cabine. Les deux faces latérales et les traverses
// du nez sont visibles lorsque la caméra vient longer le quai.
function cab(g:Batch,x:number,z:number,s:number){
  const sections=[
    // avancée, demi-largeur, hauteur du seuil, montant du vitrage, pavillon
    [0,.297,.441,1.061,1.597],[.268,.294,.451,1.058,1.576],[.558,.26,.463,.995,1.312],
    [.739,.217,.507,.873,1.06],[.811,.146,.562,.786,.846],[.84,.086,.614,.701,.775]
  ]
  function point(i:number,d:number,j:number):P{
    const [u,w,a,m,b]=sections[i]
    return [x+s*u,[a,a+.066,m,b-.061,b][j],z+w*d*(j===4?.82:j===0?.81:1)]
  }
  for(let i=0;i<sections.length-1;i++){
    const p=(j:number,d:number)=>point(i,d,j),q=(j:number,d:number)=>point(i+1,d,j)
    for(const dir of sides){
      g.quad(p(0,dir),q(0,dir),q(1,dir),p(1,dir),metal)
      g.quad(p(1,dir),q(1,dir),q(2,dir),p(2,dir),garnet,bright)
      g.quad(p(2,dir),q(2,dir),q(3,dir),p(3,dir),i>=3?red:dark,i>=3?rim:glass)
      g.quad(p(3,dir),q(3,dir),q(4,dir),p(4,dir),bright,rim)
    }
    const window=i===1||i===2
    g.quad(p(4,-1),q(4,-1),q(4,1),p(4,1),window?glass:bright,window?'#ad6668':rim)
    g.quad(p(0,-1),q(0,-1),q(0,1),p(0,1),dark)
  }
  g.quad(point(5,-1,0),point(5,1,0),point(5,1,4),point(5,-1,4),garnet)
  g.quad([x,.669,z+.302],[x+.466*s,.703,z+.298],[x+.437*s,.816,z+.292],[x,.79,z+.302],cream)
  g.line([x+.11*s,1.487,z+.313],[x+.27*s,1.061,z+.312],.033,garnet)
  g.line([x+.308*s,1.43,z+.311],[x+.477*s,1.213,z+.295],.022,'#e99072')
  g.line([x+.477*s,.84,z+.287],[x+.696*s,.808,z+.239],.091,dark)
  g.line([x+.51*s,.856,z+.299],[x+.681*s,.832,z+.247],.049,s<0?'#fff5b4':'#ff6149')
  g.face(x+.174*s,.94,z+.31,.117,.037,cream)
}

export function express({root,updates,motion}:Built,z:number){
  const g=new Batch(),r=seed(48193),f=z+.308
  for(let j=0;j<4;j++){
    const x=(j-1.5)*4.33
    g.box(x,1.018,z,4.212,1.163,.594,red,rim,garnet)
    g.face(x,1.569,f,4.194,.101,bright,rim)
    g.face(x,1.47,f,4.194,.126,metal)
    g.face(x,1.172,f,4.198,.476,ink,glass)
    g.face(x,.731,f,4.196,.13,cream)
    g.face(x,.574,f,4.222,.159,garnet,red)
    g.face(x,.483,f,4.224,.059,metal)
    g.face(x,.931,f+.019,4.193,.023,rim)
    g.box(x,.409,z,4.03,.168,.421,ink,metal,dark)
    g.box(x,1.623,z,2.605,.102,.419,metal,rim,red)
    g.box(x+.747,1.693,z,.814,.073,.357,shade,cream,metal)
    for(let i=0;i<6;i++)g.face(x-.922+i*.144,1.628,z+.216,.078,.043,dark)
    // Articulation captant le courant sous la caténaire.
    if(j===1||j===3){
      const zz=z+.133
      g.line([x-.593,1.658,zz],[x-.843,1.765,zz],.029,dark)
      g.line([x-.843,1.765,zz],[x-.479,1.923,zz],.029,metal)
      g.face(x-.479,1.927,zz,.412,.034,ink)
    }
    if(j!==0){
      g.box(x-2.168,1.02,z,.149,1.038,.534,dark,rim,ink)
      for(let k=0;k<3;k++)g.face(x-2.216+.04*k,1.02,z+.278,.022,1.026,metal)
    }
    for(const s of sides){
      g.box(x+s*1.423,.411,z,.727,.173,.535,ink,metal,dark)
      for(const k of sides){
        const u=x+s*1.423+k*.219
        g.circle(u,.397,z+.272,.107,ink,8)
        g.circle(u,.397,z+.277,.062,shade,7)
      }
      g.face(x+s*1.72,.595,f+.012,.316,.044,rim)
    }
    for(let i=0;i<9;i++){
      const px=x+(i-4)*.448
      if(i===2||i===6){
        g.face(px,1.001,f+.026,.479,.973,metal)
        g.face(px,1.001,f+.03,.411,.894,red)
        g.face(px,1.17,f+.034,.376,.39,glass)
        g.face(px,1.209,f+.036,.34,.264,'#a35a68',rim)
        g.face(px,.718,f+.038,.41,.098,cream)
        g.face(px,1.001,f+.042,.023,.898,dark)
        g.face(px+.127,1.455,f+.043,.195,.055,sun)
      }else passengers(g,px,f+.006,r)
    }
    g.face(x+.12,1.47,f+.025,.872,.099,ink)
    g.face(x+.281,1.47,f+.029,.481,.028,cream)
    g.face(x-.161,1.47,f+.029,.246,.046,bright)
  }
  for(const s of sides)cab(g,s*8.599,z,s)
  const moving=g.build(root,'Express Est')
  const lamps=Array.from({length:16},()=>motion.lamp(0,1.211,f,.46,.294,'#ff9348',.22))
  const light=motion.lamp(0,.847,f,.287,.222,'#ffca5f',.48)
  lightTrain(motion.relay,root,moving,z,lamps,light,trainX)
  updates.push(t=>{
    // Le décalage d'une longueur de ligne arrive hors champ.
    moving.position.x=trainX(t)
    for(let i=0;i<lamps.length;i++)lamps[i].x=moving.position.x+(i-7.5)*1.063
    light.x=moving.position.x-9.16
  })
}
