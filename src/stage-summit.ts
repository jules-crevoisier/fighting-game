import {Batch,cos,sin,seed,tau,sides,type Built,type P} from './stage-kit'

// Stations en retrait, reflétant la lumière rasante au-dessus de la mer de nuages.
function ridge(g:Batch) {
  const rand=seed(17441)
  const receivers:P[]=[]
  for(const [z,ice,rock,side,light,rim,pale] of [
    [-33,'#accced','#9abadd','#799dc5','#f8ead5','#dceafa','#a6c8ef'],
    [-23,'#a9c5e1','#729cca','#6580ac','#ffd48f','#e9f4ff','#92bce6']
  ] as const){
    let x=-34
    while(x<34){
      const size=rand(.5,2.1),loc=z+rand(-2.2,2.7),d=rand(.6,2.2)
      const depth=Math.min(1,Math.abs(x)/15)
      const y=rand(-1.22,1.42)+rand(.25,2.74)*depth
      const top=y+rand(.07,.53)
      if(z===-23&&Math.abs(x)<19){
        const px=x+.118*size,pz=loc+.177*d,h=.598+.173*sin(x*3.1)
        // Chaque antenne de l'épilogue s'appuie sur le véritable toit.
        g.box(px,top+.036,pz,.193,.103,.15,side,rim,rock)
        g.face(px,top+h*.5,pz,.052,h,side)
        g.face(px,top+h,pz,.126,.069,rock)
        receivers.push([px,top+h,pz+.014])
      }
      g.box(x,(y-8)*.5,loc,size,y+8,d,ice,rim,side)
      g.box(x,(top+y)*.5,loc,size*.625,top-y,d*.62,side,rim,rock)
      const face=loc+d*.5
      g.face(x,y-.11,face+.021,size,.1,rim)
      g.face(x+size*.36,y-2.7,face+.021,size*.17,5.08,rock)
      const rows=Math.floor(rand(4,11))
      const style=Math.floor(3*rand())
      if(style===0){
        for(let j=-1;j<2;j++){
          const xx=x-.07*size+j*size*.234
          g.face(xx,y-2.46,face+.027,size*.142,4.311,side)
          for(let k=0;k<rows;k+=2)if(rand()>.36){
            g.face(xx,y-.38-k*.27,face+.042,size*.123,.118,rand()>.34?pale:light)
          }
        }
      }else if(style===1){
        g.face(x-size*.065,y-2.46,face+.027,size*.697,4.512,rock)
        for(let j=0;j<rows;j++){
          const yy=y-.46-.421*j
          g.face(x-size*.06,yy,face+.047,size*.734,.263,side)
          g.face(x-.141*size,yy+.063,face+.063,size*rand(.12,.48),.054,rand()>.72?light:pale)
        }
      }else for(let j=0;j<rows;j++){
        g.face(x-size*.095,y-.36-.295*j,face+.024,size*.638,.105,rand()>.21?side:light)
      }
      if(rand()<.38)g.face(x-size*.285,top+.318,loc,.055,.87,side)
      if(rand()<.17)g.box(x+.273,top+.69,loc,.14,1.34,.08,rock,pale,side)
      x+=size+rand(-.18,1.68)
    }
  }
  return receivers
}

function turbine({g,root}:Pick<Built,'g'|'root'>,x:number,y:number,z:number,r:number,moving:Batch) {
  const base='#8eb0cf',side='#586f9e',light='#e2f6ff'
  g.pipe([x,-6,z],[x,y,z],r*.094,[side,base,light,base,base,side],6,.058*r)
  g.box(x,y,z,.22*r,.184*r,.469*r,base,light,side)
  g.face(x,y+.119*r,z,.071*r,.072*r,'#ff8368')
  const blade=(angle:number,l:number,w:number):P=>[r*(cos(angle)*l-sin(angle)*w),r*(sin(angle)*l+cos(angle)*w),0]
  for(let i=0;i<3;i++){
    const a=i*tau/3
    moving.quad(blade(a,.05,-.023),blade(a,.07,.059),blade(a,.34,.071),blade(a,.31,-.041),side,light)
    moving.quad(blade(a,.31,-.041),blade(a,.34,.071),blade(a,1,.021),blade(a,1,-.002),base,light)
    moving.quad(blade(a,.784,.003),blade(a,.784,.037),blade(a,.91,.029),blade(a,.91,-.001),'#df8669')
  }
  moving.circle(0,0,r*.015,r*.1,side,10)
  moving.circle(0,0,r*.021,r*.072,light,10)
  const rotor=moving.build(root,'Éolienne de crête')
  rotor.position.set(x,y,z+.281*r)
  return rotor
}

function bridge({g,root,updates}:Built) {
  const steel='#546f98',deck='#6b8eb6',frost='#c1e3fa',shadow='#3d5a82',tip='#fa9968'
  const z=-14.12
  const road=(x:number)=>-.88+.021*x+.0022*x*x
  // La chaussée passe derrière le pylône principal. Sa silhouette se révèle
  // lors des plongées de la caméra et sur les bords de l'aire de combat.
  for(let k=-13;k<=12;k++){
    const x=k*1.72,px=x+1.72,y=road(x),py=road(px)
    g.quad([x,y,z-.86],[px,py,z-.86],[px,py,z],[x,y,z],frost)
    g.quad([x,y-.244,z],[px,py-.244,z],[px,py,z],[x,y,z],shadow,deck)
    g.quad([x,y-.069,z+.016],[px,py-.069,z+.016],[px,py,z+.016],[x,y,z+.016],frost)
    g.box(x,y+.173,z,.043,.341,.045,steel,frost,shadow)
    for(const level of [.158,.34]){
      g.line([x,y+level,z],[px,py+level,z],.032,steel)
    }
    if(k%2===0)g.face(x,y+.348,z+.041,.102,.056,'#ffe2a6')
    if((k+4)%8===0){
      const top=y+2.656+Math.abs(x)*.071
      for(const depth of [z-.85,z+.088]){
        g.box(x,(top-6)*.5,depth,.212,top+6,.207,steel,frost,shadow)
        g.box(x,top-.24,depth,.324,.337,.314,tip,frost,steel)
        g.box(x,y-.244,depth,.362,.895,.346,deck,frost,shadow)
        for(const s of sides)for(let i=0;i<4;i++){
          const xx=x+s*(i+1)*1.292
          g.line([x,top-.49-i*.15,depth],[xx,road(xx),depth],.022,steel)
        }
      }
      g.box(x,top-.022,z-.39,.249,.19,1.151,steel,frost,shadow)
      g.face(x,top+.133,z+.108,.112,.13,'#ffcf80')
    }
  }
  const rotor=new Batch()
  const a=turbine({g,root},-10.73,3.535,-18.441,1.98,rotor)
  const b=turbine({g,root},9.144,3.056,-19.79,1.612,rotor)
  updates.push(t=>{a.rotation.z=-t*.73;b.rotation.z=.914-t*.595})
}

/** Transporteur de charge au loin. Les quatre nacelles inclinées et le
 * conteneur suspendu se déplacent en un seul lot devant les crêtes. */
function freighter({root,updates}:Built){
  const g=new Batch()
  const ink='#304668',metal='#475f83',lit='#94bad8',caps='#e2f0f8',tint='#e57745',cabin='#20476c'
  const shape=(offset:number)=>[
    [-1.242,.077,offset],[-1.42,.321,offset],[-.985,.243,offset],
    [.805,.256,offset],[1.224,.072,offset],[1.323,-.071,offset],[1.114,-.211,offset],
    [.561,-.224,offset],[.271,-.026,offset],[-.91,-.051,offset]
  ] as P[]
  const left=shape(-.242),right=shape(.242)
  for(let j=0;j<left.length;j++){
    const m=(j+1)%left.length
    g.quad(left[j],right[j],right[m],left[m],j<4?caps:ink)
  }
  for(const list of [left,right])for(let i=0;i<list.length;i++){
    g.tri(list[i],list[(i+1)%list.length],[.591,.155,list[i][2]],metal)
  }
  g.quad([.56,.225,.245],[.801,.238,.245],[1.244,.059,.245],[.694,.038,.245],cabin)
  g.quad([.665,.217,.25],[.807,.218,.25],[1.193,.079,.25],[.71,.14,.25],lit)
  g.face(.527,.063,.251,.084,.257,tint)
  g.face(1.218,-.076,.248,.075,.054,'#ffe5a0')
  g.box(-.311,-.269,0,1.223,.459,.572,tint,'#fdb575','#82455b')
  for(let j=0;j<7;j++)g.face(-.815+j*.166,-.297,.29,.034,.315,'#ad5345')
  g.face(-.318,-.099,.296,1.18,.047,ink)
  g.face(-.318,-.471,.296,1.18,.038,ink)
  for(const s of sides) {
    g.box(-.32,.196,s*.479,.39,.148,.684,ink,lit,metal)
    for(const j of sides) {
      const px=-.332+j*.59,pz=s*.565
      g.box(px,.207,pz,.295,.286,.306,ink,lit,metal)
      g.box(px,.316,pz,.519,.111,.469,metal,caps,ink)
      g.box(px,.155,pz,.454,.069,.407,cabin,lit,metal)
      g.box(px,.036,pz,.219,.082,.304,'#ffad65',caps,tint)
      g.tri([px-.11,-.006,pz+.155],[px+.111,-.006,pz+.155],[px-.269,-.182,pz+.155],'#ffd996')
    }
  }
  const air=g.build(root,'Fret haute altitude')
  updates.push(t=>{
    const d=(t+11.851)%40
    air.position.set(-42+2.111*d,2.62+.26*sin(t*.71)-.09*cos(t*1.971),-20.42+3.29*sin(.171*t))
    air.rotation.set(-.158+.06*cos(.631*t),.29+.171*sin(.391*t),.023*sin(.63*t))
  })
}
export function summit(b:Built) {
  // Mer de nuages sous les gares. Les piliers s'y enfoncent jusqu'au fond
  // de la vallée, y compris dans les plongées les plus hautes du studio.
  const {g}=b,rnd=seed(214)
  g.quad([-36,-3.883,-3.25],[36,-3.883,-3.25],[36,-3.883,-37],[-36,-3.883,-37],'#7e9bc0','#e0f6ff')
  for(let i=0;i<59;i++){
    const x=rnd(-29,29),z=rnd(-29.7,-5.22),h=rnd(.073,.463),w=rnd(.7,3.8)
    const y=-3.878+h
    g.quad([x-w,-3.876,z+.64],[x+w,-3.876,z+.64],[x+w*.43,y,z],[x-w*.41,y,z],'#8cacd0','#bddaf2')
    g.quad([x-w*.41,y,z],[x+w*.43,y,z],[x+w,-3.878,z-.697],[x-w,-3.878,z-.697],'#c4ddf7','#a1bcdc')
  }
  const receivers=ridge(b.g)
  bridge(b)
  freighter(b)
  return receivers
}
