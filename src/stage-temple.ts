import {Batch, type Built, type P, sides,seed,sin,cos,pi,tau,canvas,texture,polygon} from './stage-kit'
import {shrineDetails} from './stage-shrine'
import {banners} from './stage-silk'
import {openCrystal} from './stage-transmission'

const obsidian='#141537',lapis='#302563',red='#b73368',edge='#fc6181',cyan='#79fafa',gold='#ffb077'
export function pagoda(g:Batch,x:number,y:number,z:number,scale:number,levels:number,distant=false) {
  const tile=distant?'#474998':'#212658',shade=distant?'#3f4384':'#191f4c',rim=distant?'#8b7bdf':'#8c79e4',c=distant?'#bd79c7':'#f18bb1'
  for(let i=0;i<levels;i++){
    const w=scale*(2.08-.18*i),wy=y+i*.883*scale,h=scale*.91
    g.box(x,wy+h*.37,z,w*.94,h*.76,w*.84,shade,rim,tile)
    const f=z+w*.42
    g.face(x,wy+h*.358,f+.018,w*.73,h*.36,c)
    for(let n=-4;n<=4;n++)g.face(x+n*w*.079,wy+h*.362,f+.025,.053*scale,h*.43,shade)
    g.face(x,wy+h*.47,f+.025,w*.88,.034*scale,shade)
    for(const s of sides) {
      // Swept ridge and eave profile on each level.
      const a:P=[x,wy+h*.58,f+.16],b:P=[x+s*w*.73,wy+h*.62,f+.16],m:P=[x+s*w*.38,wy+h*.806,f+.042],d:P=[x,wy+h*.946,f-.43]
      g.quad(a,b,m,d,tile)
      const tip:P=[x+s*w*.944,wy+h*1.024,f+.11]
      g.tri(b,m,tip,tile)
      g.line(a,b,.055*scale,rim);g.line(b,tip,.055*scale,rim)
      g.line([x+s*w*.39,wy+h*.115,f+.046],[x+s*w*.61,wy+h*.572,f+.122],.092*scale,tile)
      g.face(x+s*w*.732,wy+h*.504,f+.127,.068*scale,.183*scale,c)
      if(!distant){
        g.face(x+s*w*.436,wy+h*.329,f+.08,.075*scale,h*.524,'#873a75')
        g.face(x+s*w*.334,wy+h*.365,f+.044,.035*scale,.348*scale,'#ffd092')
      }
    }
  }
  const cap=y+levels*.883*scale
  g.tri([x-.854*scale,cap-.105*scale,z],[x+.854*scale,cap-.105*scale,z],[x,cap+.611*scale,z],shade)
  g.face(x,cap+.684*scale,z,.052*scale,1.023*scale,tile)
  for(let i=0;i<4;i++)g.face(x,cap+(.534+.121*i)*scale,z+.051,(.35-i*.058)*scale,.051*scale,rim)
  g.circle(x,cap+1.198*scale,z,.083*scale,cyan,8)
}
function ridge({g,shine}:Built) {
  const rand=seed(5100)
  for(const s of sides){
    for(let i=0;i<7;i++){
      const x=s*(4.813+i*3.748+rand(-.52,.52))
      const h=rand(1.1,4.2),z=rand(-23,-19)
      g.box(x,-2.083,z,3.54,4.67,1.4,'#42498a','#8874c1','#4d55a1')
      pagoda(g,x,-.36,z,rand(.48,1.02),Math.round(h),true)
      const a:P=[x,.245,z],b:P=[x+s*4.371,.583,z]
      g.cable(a,b,.344,.034,'#445299')
      for(let j=0;j<12;j++){
        const t=j/12,xx=x+s*4.371*t
        g.face(xx,.248+.338*t-1.376*t*(1-t),z+.04,.033,.119,'#ffa0d8')
      }
    }
    const x=s*(s<0?6.25:7.13),z=s<0?-14.6:-15.85
    pagoda(g,x,-.47,z,1.29,s<0?5:4)
    pagoda(g,x+s*4.239,-.75,z+1.197,1.03,4)
    for(let j=-1;j<3;j++){
      shine.add(x,.292+j*1.162,z+1.35,2.4,.797,'#e34764')
    }
    g.box(x,-1.34,z,5.25,2.34,2.8,'#2b2b65','#6763ba',lapis)
    shine.add(s*3.59,.48,-11.3,9.44,2.4,'#734cd8')
  }
}
function blossoms({g,root}:Built) {
  // Angular, tapered branches and layered blossom clusters. The near trees
  // have volume on all sides and still read as paint at fighting distance.
  const rand=seed(11623)
  const canopy=new Batch()
  const petals=canvas(512,512),dots=seed(20017)
  petals.fillStyle='#dedede';petals.fillRect(0,0,512,512)
  for(let i=0;i<1806;i++) {
    const u=dots(-7,523),v=dots(-8,521),r=dots(3,18)
    const c=dots()<.32?'#9b93bf':dots()<.45?'#fff5ff':'#bcb8d6'
    polygon(petals,c,[u-r,v],[u,v-r*.56],[u+r*.7,v-.32*r],[u+.21*r,v+r*.42],[u-r*.63,v+r*.76])
  }
  const bark=['#281334','#492044','#37173c','#662959','#2b1a3b','#1f1633','#2e2345','#602555']
  function limb(a:P,b:P,w:number,tip:number){
    g.pipe(a,b,w,bark,7,tip)
  }
  function crown(x:number,y:number,z:number,r:number) {
    const h=r*rand(.41,.69),d=r*.85
    const bands=[['#411d51','#542054'],['#781c5b','#9c2667'],['#c03479','#ee5295'],['#ff80ae','#ffa2c9']]
    const ring=(j:number,t:number):P=>{
      const a=j*.628319+.105*t
      const w=t===0?.493:t===1?.976:t===2?1:t===3?.721:.129
      return [x+cos(a)*w*r*rand(.851,1.131),y+((t-2)*.478+rand(-.198,.15))*h,z+sin(a)*d*w*rand(.884,1.126)]
    }
    const rings=Array.from({length:5},(_,t)=>Array.from({length:10},(_,j)=>ring(j,t)))
    for(let i=0;i<4;i++){
      const colors=bands[i]
      for(let j=0;j<10;j++){
        const k=(j+1)%10
        canopy.quad(rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j],colors[j%2],colors[1-j%2],j/10,i*.219,(j+1)/10,(i+1)*.219)
      }
    }
    for(let n=0;n<66;n++) {
      const t=rand(-1,1),a=rand(0,tau),w=rand(.909,1.167)*Math.sqrt(1-t*t)
      const u=x+r*w*cos(a),v=y+h*t,b=z+d*w*sin(a)
      const m=rand(.032,.118)*r
      const color=t>.16?rand()<.37?'#ffdee5':'#ff9aca':t>-.34?'#fb639d':rand()<.4?'#b23578':'#772060'
      g.tri([u-m,v,b],[u+m*.627,v+m*.676,b+m*.253],[u+m*.31,v-m*.482,b-m*.714],color)
    }
  }
  for(const s of sides) {
    const z=s===1?-8.767:-8.841
    const base=7.579
    const mid:P=[s*(base-.26),1.199,z+.29]
    limb([s*base,-.63,z],mid,.47,.334)
    const high:P=[s*(base-.881),2.646,z+.004]
    limb(mid,high,.351,.231)
    const top:P=[s*(base-.772),4.932,z-.357]
    limb(high,top,.26,.139)
    for(let i=0;i<5;i++){
      const from=i<2?mid:i<4?high:top,dir=i%2===0?-s:s
      const to:P=[from[0]+dir*rand(1.089,1.667),from[1]+rand(.39,.91),from[2]+rand(-.88,.97)]
      limb(from,to,.187,.134)
      for(let j=0;j<3;j++){
        const x=to[0]+rand(.317,1.279)*dir,y=to[1]+rand(-.23,1.398),a=to[2]+(j-1)*.745
        limb(to,[x,y,a],.119,.046)
        limb([x,y,a],[x+dir*.674,y+.289,a-.34],.066,.028)
        crown(x,y+.195,a,rand(.719,1.254))
        if(j===1)crown(x+dir*.784,y+.416,a-.286,rand(.619,.893))
      }
    }
  }
  canopy.build(root,'Fleurs du sanctuaire',texture(petals))
}
function lantern({g,shine,motion,updates}:Built,x:number,y:number,z:number,k:number){
  const orange='#f75962'
  g.pipe([x,y-.207*k,z],[x,y+.206*k,z],.145*k,[red,orange,'#ffb665','#ff7163',red,lapis,lapis,red],8)
  for(const s of sides){
    g.pipe([x,y+s*.2*k,z],[x,y+s*.26*k,z],.145*k,[red,edge,gold,orange,red,lapis,lapis,red],8,.092*k)
    g.box(x,y+s*.272*k,z,.184*k,.045*k,.185*k,obsidian,red,lapis)
    g.face(x,y+s*.228*k,z+.132*k,.171*k,.021*k,'#ffb46f')
  }
  for(let j=-3;j<=3;j++)g.face(x,y+j*.052*k,z+.137*k,.257*k,.01*k,'#eb5367')
  g.face(x,y,z+.143*k,.073*k,.29*k,'#ffce87')
  g.face(x,y-.33*k,z,.024*k,.101*k,gold)
  g.tri([x,y-.367*k,z],[x-.048*k,y-.51*k,z],[x+.035*k,y-.51*k,z],red)
  g.line([x,y-.369*k,z+.001],[x-.03*k,y-.495*k,z+.001],.013*k,edge)
  const warm=shine.dimmer(x,y,z+.159*k,k*1.372,k*1.294,'#fa413e')
  const receiver=Math.abs(x)<6.4?motion.lamp(x,y,z+.16*k,k*.276,.23*k,'#ff5070',.38):null
  updates.push(t=>{
    const light=.91+.156*sin(t*2.39+x+z*.87)+.049*sin(t*4.77+x+y*1.69)+motion.at(x,z)*.51
    warm(light)
    if(receiver)receiver.power=.38*light
  })
}
function gateway(b:Built){
  const {g,shine}=b
  const z=-5.18,front=z+.227
  for(const s of sides){
    const x=3.36*s
    g.pipe([x,-.4,z],[x,4.249,z],.255,[lapis,'#9b2861',red,'#781f5a',lapis,lapis,obsidian,lapis],12,.213)
    g.face(x-s*.177,2,front,.018,3.98,edge)
    g.box(x,.251,z,.729,.77,.744,obsidian,'#5e3b87',lapis)
    g.box(x,.588,z,.829,.109,.829,lapis,cyan,'#453a8d')
    for(let j=0;j<3;j++){
      const y=[.794,2.874,3.401][j]
      g.box(x,y,z,.546,.194,.55,obsidian,lapis,'#3b336b')
      g.face(x,y+.046,z+.282,.532,.021,cyan)
      g.face(x,y-.026,z+.282,.532,.018,edge)
      shine.add(x,y+.042,z+.307,.9,.22,'#29e4ff')
    }
    g.cable([x,3.717,z],[6.536*s,3.22,z],.086,.034,obsidian,12)
    for(let j=0;j<4;j++) {
      const px=x+s*(.683+j*.492),py=3.136-j*.343
      const u=(.683+j*.492)/3.176,h=3.728-.497*u-.344*u*(1-u)-py
      g.face(px,py+h*.5,z,.021,h,obsidian)
      lantern(b,px,py,z,1.326-j*.135)
    }
    g.box(x,3.749,z,1.26,.267,.607,red,edge,'#691852')
    g.line([x-s*.824,3.57,z],[x,2.83,z],.137,lapis)
    g.box(x,2.092,front,.318,.932,.073,obsidian,red,lapis)
    for(const a of sides)g.face(x+a*.14,2.087,front+.048,.015,.887,gold)
    for(let j=0;j<3;j++){
      const y=1.816+j*.267
      g.ring(x,y,front+.063,.102,.016,j===1?cyan:gold,4)
      g.face(x,y,front+.068,.031,.085,gold)
    }
    g.face(x-s*.551,2.79,z,.015,1.17,obsidian)
    lantern(b,x-s*.551,2.175,z,1.14)
  }
  g.box(0,3.812,z,9.93,.222,.49,red,edge,'#751e50')
  g.face(0,3.758,z+.253,9.93,.049,edge)
  g.box(0,4.037,z,10.48,.146,.537,obsidian,lapis,'#43336a')
  g.face(0,3.99,z+.276,10.49,.018,cyan)
  g.cable([-3.37,3.698,front],[3.37,3.698,front],.387,.068,obsidian,24)
  g.cable([-3.37,3.702,front+.009],[3.37,3.702,front+.009],.387,.027,gold,24)
  for(let i=-5;i<=5;i++){
    const t=i*.089,x=t*6.74,y=3.321+1.548*t*t,zz=front+.034
    g.face(x,y-.056,zz,.029,.167,red)
    if(i===0) {
      g.ring(x,y-.153,zz,.104,.026,gold,8)
      shine.add(x,y-.155,zz+.017,.487,.477,'#ffa648')
    } else {
      for(let j=0;j<3;j++) {
        const a:P=[x-.048+j*.023,y-.073-.079*j,zz],d:P=[x+.024+j*.023,y-.155-.079*j,zz]
        g.line(a,d,.048,j===0?gold:'#efd8ef')
      }
    }
  }
}
function altar(b:Built){
  const {g,shine,root,updates,motion}=b
  for(let j=0;j<11;j++){
    const y=.035+j*.089,z=-3.672-j*.439
    g.box(0,y-.103,z,48,.21,.449,'#282658','#464599','#2c3164')
    g.face(0,y-.016,z+.231,48,.012,j%3===0?'#69ddd8':'#746bb5')
  }
  g.box(0,.437,-9,25,1.08,1.867,'#1d214e','#543c88',lapis)
  g.box(0,1.027,-8.544,2.592,.118,.911,'#292d68','#7b8ade',obsidian)
  g.box(0,1.121,-8.544,1.865,.125,.869,'#362660',cyan,lapis)
  for(const s of sides) {
    for(let j=0;j<7;j++){
      const x=s*(1.393+.967*j),z=-8.65
      g.box(x,1.234,z,.094,.529,.117,lapis,'#b578df',obsidian)
      g.box(x+.486*s,1.34,z,.972,.068,.117,lapis,red,obsidian)
      g.box(x+.486*s,1.119,z,.972,.063,.117,lapis,'#7856ab',obsidian)
      if(j%2===0&&j!==0)lantern(b,x,1.663,z,.82)
    }
    for(let k=0;k<22;k++){
      const x=(2.226+k*.976)*s,z=-3.04
      g.box(x,.283,z,.123,.648,.152,red,edge,lapis)
      g.box(x,.611,z,.183,.081,.18,lapis,cyan,obsidian)
      g.box(x+.49*s,.471,z,1.003,.064,.149,'#7c2554',edge,lapis)
      g.box(x+.49*s,.178,z,1.003,.078,.147,lapis,red,obsidian)
      if(k%2===1&&k<10)lantern(b,x,.93,z,.79)
    }
  }
  shine.add(0,1.84,-8.05,5.47,2.815,'#3d9ac8')
  const core=new Batch()
  const point=(a:number,h:number,r:number):P=>[r*cos(a),h,r*sin(a)]
  for(let i=0;i<6;i++){
    const a=i*pi/3,d=(i+1)*pi/3
    const u=point(a,.065,.218),v=point(d,.065,.218)
    const w=point(d,-.035,.199),r=point(a,-.035,.199)
    core.tri([0,.517,0],u,v,[cyan,'#4d6dbd','#5e55c3'][i%3])
    core.quad(u,v,w,r,lapis,'#9b69e3')
    core.tri([0,-.493,0],w,r,['#3852af','#524aab','#605ad6'][i%3])
    core.line(u,r,.012,'#e1fff8')
    core.line(point(a,.036,.223),point(d,.036,.223),.023,gold)
    core.tri(point(a,.213,.164),point(a,.499,.021),point(a+.318,.263,.137),'#e2ddff')
  }
  const crystal=core.build(root,'Diapason')
  openCrystal(motion.relay,root,crystal)
  const halo=new Batch()
  for(let i=0;i<6;i++) {
    const a=i*pi/3
    halo.ring(0,0,0,.729,.041,'#6253a4',12,a,a+.834)
    halo.ring(0,0,.004,.723,.017,cyan,12,a+.041,a+.809)
    halo.ring(0,0,.009,.641,.013,'#9072cf',9,a+.26,a+.89)
    halo.ring(.716*cos(a+.942),.716*sin(a+.942),.014,.042,.028,lapis,4)
    halo.circle(.716*cos(a+.942),.716*sin(a+.942),.019,.023,gold,4)
  }
  const ring=halo.build(root,'Résonance')
  const gleam=motion.lamp(0,1.98,-8.4,.51,.63,'#54e7ff',.51)
  updates.push(t=>{
    const energy=motion.at(0,-8.4)
    const k=motion.relay.level
    const y=1.981+.112*sin(1.8*t)+energy*.152+k*.264
    gleam.y=y
    gleam.power=.51+.198*k
    ring.scale.setScalar(1+energy*.282+.235*k)
    crystal.position.set(0,y,-8.42);crystal.rotation.y=t*.853+motion.relay.age*1.163
    ring.position.set(0,y,-8.68);ring.rotation.z=t*.243+motion.relay.age*.861
  })
}
export function temple(b:Built) {
  ridge(b);blossoms(b);altar(b);gateway(b);shrineDetails(b);banners(b)
}
