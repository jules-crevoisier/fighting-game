import * as T from 'three'
import {patrol} from './stage-life'
import {Batch,seed,sides,sin,cos,polygon,porticoX,type Built,type Ctx} from './stage-kit'

const wall='#432a47',edge='#8b4258',lit='#c96060',shadow='#30233d',warm='#ffac70'

// Enseignes peintes au pochoir. Ces quelques tracés restent identiques sur
// les appareils qui n'ont aucune police japonaise installée.
const script:Record<string,string>={
  '東':'M1 2.4H15 M3 5H13V10H3Z M3 7.5H13 M8 1V15 M7.6 10L4.9 12.6L1.3 14.6 M8.4 10L11.1 12.6L14.7 14.6',
  '区':'M14.4 1.6H1.5V14.6H14.6 M4.5 4.1L12.1 12 M12.1 4L9.1 8.3L4.1 12.2',
  '夜':'M7.3 1L8.3 2.6 M1.1 3.2H14.9 M5.4 4.7L3.8 7.2L1.2 9.8 M3.8 7.2V15 M9.4 4.6L7.4 7.5L5.7 9 M8.6 6.1H14L12.4 10L9.6 12.8L6.6 14.5 M7.4 8.2L8.8 10.7L11.5 13L14.9 14.6 M10.4 8.3L11.1 9',
  '市':'M7.4 1L8.4 2.8 M1 3.5H15 M2.7 13V6.8H13.5V13H11.4 M8 4.5V15',
  '音':'M7.5 1L8.2 2.4 M2 2.8H14 M4.5 3.6L5.4 6.1 M11.4 3.6L10.6 6.1 M1 6.4H15 M3.2 8.7H12.8V14.7H3.2Z M3.2 11.7H12.8',
  '楽':'M1.5 2.3L3 3.7 M1.5 7.1L3.2 5.7 M7.8 1L7.2 2.5 M5.6 2.5H10.4V7.5H5.6Z M5.6 5H10.4 M14.5 2.3L13 3.7 M14.5 7.1L12.8 5.7 M1 10H15 M8 8.4V15 M7.3 10.6L4.6 12.9L1.3 14.4 M8.7 10.6L11.4 12.9L14.7 14.4',
  '口':'M2.1 2H13.9V14H2.1Z'
}
export function glyph(c:Ctx,k:string,x:number,y:number,w:number,h:number,ink:string){
  c.save()
  c.translate(x,y)
  c.scale(w/16,h/16)
  c.lineCap='square';c.lineJoin='miter';c.lineWidth=1.48
  c.strokeStyle=ink
  c.stroke(new Path2D(script[k]))
  c.restore()
}

// Les affiches partagent l'atlas des balises ferroviaires. Les couleurs
// désaturées les laissent un plan derrière les feux du premier plan.
function banners({g,shine}:Built,c:Ctx,b:Batch){
  const words=['夜市','音楽','東口']
  for(let i=0;i<3;i++){
    const u=1024+170*i
    const base=['#b43c56','#3b305c','#674075'][i]
    const letter=['#ffce87','#ffa081','#fd7779'][i]
    c.fillStyle=base;c.fillRect(u,0,172,512)
    c.lineWidth=7;c.strokeStyle=letter;c.fillStyle=letter;c.strokeRect(u+13,11,144,490)
    c.beginPath();c.arc(u+85,85,49,0,Math.PI*2);c.stroke()
    for(let j=0;j<3;j++){
      const x=u+60+j*24,m=[26,57,38][j]
      if(i===1)c.fillRect(x-6,85-m/2,12,m)
      else polygon(c,letter,[x-12,112],[x-3,62],[x+8,62],[x+1,112])
    }
    for(let j=0;j<2;j++)glyph(c,words[i][j],u+24,177+136*j,123,111,letter)
    for(let j=0;j<8;j++)c.fillRect(u+30+j*14,455,9,22)
  }
  for(const s of sides)for(let k=0;k<4;k++){
    const x=s*([8.63,10.89,13.43,18.27][k]+(s<0?-.44:.27))
    const z=-10.067+k*.03,y=[2.095,2.54,1.732,1.516][k]+(s>0?.11:.531),i=(k+(s>0?1:0))%3
    const w=.326,h=.98
    g.box(x+s*.952,y-2.833,z-.517,1.267,8.294,.882,wall,lit,edge)
    g.box(x+s*.962,y+1.273,z-.461,.415,.232,.518,edge,lit,wall)
    for(let n=0;n<6;n++){
      const py=y+1.064-n*.489
      g.face(x+s*.976,py,z-.043,1.045,.256,shadow)
      g.face(x+s*.683,py+.009,z-.027,.212,.231,n%3?edge:lit)
      g.face(x+s*.816,py+.119,z-.016,.482,.021,warm)
      g.box(x+s*.981,py-.187,z-.037,1.164,.052,.237,edge,lit,shadow)
    }
    for(const sy of sides)g.box(x+.23*s,y+sy*.831,z,.819,.071,.132,wall,edge,shadow)
    g.box(x,y,z+.145,.733,2.057,.177,shadow,lit,wall)
    const f=z+.241,u=(1027+i*170)/1536
    b.quad([x-w,y-h,f],[x+w,y-h,f],[x+w,y+h,f],[x-w,y+h,f],
      '#ebc4d2','#ffddd9',u,.008,u+163/1536,.991)
    shine.add(x,y,f+.033,1.1,2.746,'#952b53')
  }
}

function terminal({g}:Built){
  for(const s of sides){
    const x=porticoX*s,z=-2.761
    // Goussets, rivets, boîte d'abonné et protections sur les piles du pont.
    for(let i=0;i<4;i++){
      const y=.898+i*.818
      g.box(x,y,z,.658,.146,.526,wall,edge,shadow)
      g.face(x,y+.033,z+.269,.528,.041,lit)
      for(const a of sides){
        g.face(x+a*.216,y-.034,z+.272,.038,.038,warm)
        g.face(x+a*.239,y+.414,z+.229,.029,.666,edge)
      }
    }
    g.box(x,1.472,z+.286,.419,.736,.245,shadow,edge,wall)
    g.face(x,1.472,z+.413,.382,.668,wall,edge)
    for(let i=0;i<5;i++)g.face(x,1.551+i*.04,z+.427,.21,.019,shadow)
    g.face(x-.064,1.238,z+.437,.105,.061,warm)
    g.box(x+s*.345,.491,z+.389,.251,.235,.234,wall,edge,shadow)
    g.face(x+s*.345,.537,z+.51,.126,.041,warm)
    for(let j=0;j<4;j++)g.cable([x+.034*j,1.109,z+.341],[x+s*.245,.511,z+.329+j*.044],.278,.018,shadow,8)
    // Mains courantes plus proches, avec des attaches réfléchissantes.
    for(let i=0;i<6;i++){
      const px=s*(.526+1.052*i)
      g.face(px,.514,-2.962,.047,.155,edge)
      g.face(px,.559,-2.958,.047,.039,lit)
      g.face(px,.113,-2.876,.037,.021,'#ffb376')
      g.face(px,.677,-2.96,.033,.019,'#cc7777')
    }
    const tx=3.35*s
    g.face(tx-.182*s,1.853,-3.324,.014,.657,lit)
    for(let j=0;j<3;j++){
      g.box(tx,1.692+j*.245,-3.249,.336,.039,.21,wall,lit,shadow)
      g.face(tx,1.668+j*.245,-3.147,.269,.013,edge)
    }
    g.box(tx,2.245,-3.432,.495,.052,.324,edge,lit,shadow)
    g.cable([tx-s*.086,1.53,-3.51],[tx-s*.217,.951,-3.41],.234,.027,shadow)
  }
}

/** Vol au-dessus des caténaires. Les deux articulations de chaque aile
 * battent à des phases différentes, sans déplacer d'objet Three par oiseau. */
function swifts({root,updates,motion}:Built){
  const b=new Batch(),rnd=seed(4696)
  const birds=Array.from({length:9},(_,i)=>{
    const tone=i%3?'#8f4756':'#b75d5f'
    for(let k=0;k<4;k++)b.tri([0,0,0],[0,0,0],[0,0,0],tone)
    return {x:rnd(-1.85,1.61),y:rnd(-.32,.42),z:rnd(-12.193,-10.511),size:rnd(.073,.139),phase:rnd(0,6.28)}
  })
  const convoy=patrol(b)
  const mesh=b.build(root,'Martinets de la ligne Est')
  mesh.frustumCulled=false
  const p=mesh.geometry.getAttribute('position') as T.BufferAttribute
  p.setUsage(T.DynamicDrawUsage)
  updates.push(t=>{
    const lead=((t+6.57)%26)*1.885-18.47
    mesh.visible=lead<16
    if(!mesh.visible)return
    let j=0
    for(const bird of birds){
      const {z,phase,size}=bird
      const x=lead+bird.x+.371*cos(t*.81+phase)
      const y=3.517+bird.y+.27*sin(t*.762+phase)+.337*motion.at(x,z)
      const beat=sin(14.1*t+phase)*(.58+.42*cos(1.754*t+phase))
      for(const s of sides){
        const dx=size*s,dy=(beat*.46+.22)*size,dz=size*.53*s
        const tip=y+size*(beat*.96+.14)
        p.setXYZ(j++,x-size*.22,y-.044,z)
        p.setXYZ(j++,x+dx*.61,y+dy,z+dz)
        p.setXYZ(j++,x+size*.24,y-.013,z)
        p.setXYZ(j++,x+dx*.42,y+dy-.017,z+dz*.7)
        p.setXYZ(j++,x+dx*.61,y+dy,z+dz)
        p.setXYZ(j++,x+dx,tip,z+dz*1.52)
      }
    }
    convoy(t,p)
    p.needsUpdate=true
  })
}

export function district(b:Built,labels:Ctx,signs:Batch){
  banners(b,labels,signs)
  terminal(b)
  swifts(b)
}
