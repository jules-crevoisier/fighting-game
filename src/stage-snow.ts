import * as T from 'three'
import {Batch,type Built,type Ctx,type XY,glow,seed,sin,cos,tau,polygon,pi,canvas,texture} from './stage-kit'

// Chaque versant possède son propre dessin de corniche. Les petites failles
// suivent le sens de la pente et rejoignent la ligne d'ombre du glacier.
function glacier(c:Ctx,x:number,y:number,width:number,height:number,far:boolean){
  const random=seed(x*3917)
  c.save()
  c.translate(x,y)
  c.scale(width/400,height/280)
  const warm=far?'#ffe9d0':'#fff4d9'
  const ice=far?'#b8c5d9':'#7ba7ce'
  const shape=x===1360?0:x===2138||x===570?3:x===2399||x===155?4:Math.round(x/35)%3
  c.transform(1,0,shape===1?.193:shape===2?-.235:shape===4?.135:0,1,0,0)
  const crest:XY[]=shape===3?[
    [-325,274],[-315,242],[-271,199],[-243,181],[-212,115],[-183,111],[-171,128],
    [-145,97],[-121,88],[-112,61],[-96,41],[-81,38],[-74,74],[-52,68],[-38,39],
    [-29,33],[-14,2],[-7,1],[9,9],[26,19],[38,56],[52,57],[63,81],[74,79],
    [109,124],[125,104],[151,109],[175,133],[189,138],[215,183],[255,207],[311,284]
  ]:shape===4?[
    [-319,223],[-269,196],[-247,145],[-210,141],[-190,129],[-157,143],[-146,123],
    [-127,102],[-92,92],[-71,71],[-56,76],[-27,37],[-20,19],[-6,14],[1,1],
    [14,7],[24,54],[34,47],[42,78],[71,82],[97,43],[127,19],[149,32],[160,94],
    [176,76],[189,115],[211,152],[233,155],[266,193],[281,198],[336,251]
  ]:shape===1?[
    [-313,287],[-242,171],[-213,151],[-190,115],[-162,124],[-139,89],[-128,97],
    [-103,37],[-79,24],[-71,41],[-33,31],[-24,16],[-8,14],[0,0],[12,7],[32,61],
    [61,106],[81,108],[109,144],[142,136],[183,191],[196,189],[243,241],[312,266]
  ]:shape===2?[
    [-316,251],[-235,216],[-209,188],[-147,139],[-129,137],[-101,94],[-97,69],[-77,71],
    [-61,32],[-42,45],[-19,43],[-4,3],[0,0],[21,21],[33,11],[53,25],[62,84],[107,94],
    [123,83],[131,103],[165,133],[168,152],[247,190],[298,245]
  ]:[
    [-316,246],[-236,192],[-211,177],[-202,155],[-171,153],[-140,129],
    [-103,80],[-76,75],[-33,22],[-13,17],[0,0],[16,8],[39,53],
    [61,61],[84,98],[120,116],[131,142],[158,141],[203,196],[297,228]
  ]
  const outline:XY[]=[]
  function crack(a:XY,b:XY,n:number){
    if(n===0){outline.push(a);return}
    const d=Math.hypot(a[0]-b[0],a[1]-b[1])
    const k=random(.38,.62)
    const m:XY=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k+random(-.161,.161)*d]
    crack(a,m,n-1);crack(m,b,n-1)
  }
  for(let i=0;i<crest.length-1;i++)crack(crest[i],crest[i+1],3)
  const slope=c.createLinearGradient(0,0,9,270)
  slope.addColorStop(0,far?'#fff5ce':'#fff8dd')
  slope.addColorStop(.24,far?'#ffdeca':'#ffdfc8')
  slope.addColorStop(.59,far?'#cccfdf':'#b0cdee')
  slope.addColorStop(1,'#93b7d6')
  polygon(c,slope,...outline,[312,328],[-318,326])
  c.clip()
  // Arête principale en escalier, éperons et ravines dans la face sombre.
  const cool=c.createLinearGradient(0,-5,0,256)
  cool.addColorStop(0,far?'#c9bbd8':'#a48bb7')
  cool.addColorStop(.45,far?'#a6b0d5':'#646fa6')
  cool.addColorStop(1,far?'#99b3ce':'#4a70a8')
  polygon(c,cool,[0,-6],[-8,29],[3,51],[-7,53],[10,87],[2,81],[8,109],
    [-5,105],[-9,136],[-17,142],[-22,169],[-39,172],[-74,216],[-160,278],
    [-211,338],[326,338],[331,-32])
  polygon(c,ice,[-33,47],[-23,38],[-86,128],[-79,106],[-136,161],[-89,93],[-81,99])
  polygon(c,ice,[-8,39],[-43,102],[-66,118],[-47,85],[-17,47],[-27,70])
  polygon(c,ice,[-20,98],[-31,138],[-64,173],[-59,150],[-144,222],[-78,150],[-90,173])
  polygon(c,ice,[-113,94],[-102,109],[-135,127],[-175,179],[-174,156])
  polygon(c,warm,[-121,170],[-91,124],[-131,155],[-74,89],[-78,102],[-85,120],[-66,110])
  polygon(c,warm,[7,-1],[38,54],[28,49],[41,84],[18,44],[23,47])
  polygon(c,warm,[42,52],[60,53],[98,138],[68,102],[62,84],[54,79])
  polygon(c,ice,[23,46],[55,88],[82,147],[59,127],[40,91],[42,116],[23,73])
  polygon(c,ice,[4,65],[21,109],[14,136],[19,132],[41,196],[14,170],[13,144])
  polygon(c,ice,[79,70],[127,136],[161,183],[127,155],[124,143],[121,151],[112,129],[96,120])
  polygon(c,'#56538958',[13,11],[19,50],[30,71],[41,76],[67,150],[67,129],[121,215],
    [52,183],[50,157],[39,151],[36,109],[26,101],[19,76],[17,87])
  polygon(c,'#42558377',[-94,128],[-67,114],[-102,138],[-91,132],[-176,209],[-140,173])
  for(let j=0;j<175;j++){
    const k=random(0,1),h=k*214
    const x=random(-h*.91,h*.93),step=random(3,29)*(1+k)
    const w=step*(x<0?-.92:.5)*random(.42,1.33)
    const col=random()<.61?(x<0?'#fff9ee90':'#cfeaff7c'):(x<0?'#77659372':'#373b7177')
    polygon(c,col,[x,h],[x+w*.48,h+step*.28],[x+w*.41,h+step*.39],[x+w,h+step],[x+.33*w,h+.51*step])
  }
  // Reste de neige soufflé au-dessus des falaises.
  c.lineWidth=far?1.9:3.1;c.lineJoin='round';c.strokeStyle='#fff5d9'
  c.beginPath();c.moveTo(...outline[0])
  for(const p of outline)c.lineTo(...p)
  c.stroke()
  c.restore()
}

function cirrus(c:Ctx,x:number,y:number,w:number,h:number,ink:string,under:string,rim:string,n:number){
  const random=seed(n)
  const edge:XY[]=[],rimline:XY[]=[]
  for(let j=0;j<=41;j++){
    const q=j/41,s=sin(q*pi)
    const fold=sin(q*14.64+n)*.33+sin(q*7.51-n)*.34+.67
    const lift=s*h*(fold+random(-.13,.14))
    edge.push([x+w*q,y-lift+q*h*.19])
    rimline.push([x+w*q,y+q*h*.19+s*h*(.13+.39*fold+random(-.046,.046))])
  }
  polygon(c,rim,...edge,...rimline.map(([x,y])=>[x-5,y+2.6] as XY).reverse())
  polygon(c,under,...edge,...rimline.reverse())
  polygon(c,ink,...edge,[x+w*.6,y+h*.223],[x+w*.81,y+h*.129],[x+w*.42,y+h*.145],
    [x+w*.318,y+h*.074],[x+w*.446,y+h*.039])
  for(let j=0;j<8;j++){
    const a=x+w*random(.14,.81),b=y+h*random(.49,.95)
    const length=w*random(.052,.51)
    polygon(c,j%2?rim:under,[a-length,b-2],[a-length*.33,b-1],[a,b+3],[a-length*.57,b+1.5])
  }
}

export function dawn(c:Ctx) {
  const g=c.createLinearGradient(0,0,0,1024)
  const palette=['#142b5c','#275697','#589ed8','#8cd8ff','#ffdbb0','#ffe2d1','#8abfdc','#4f7fb0','#224168']
  for(let i=0;i<palette.length;i++)g.addColorStop([0,.14,.245,.31,.392,.425,.552,.691,1][i],palette[i])
  c.fillStyle=g;c.fillRect(0,0,2560,1024)
  const random=seed(928471)
  for(let i=0;i<64;i++){
    const x=random(-360,2450),y=random(79,326)
    const h=(346-y)*random(.18,.62)
    cirrus(c,x,y,random(220,642),h,'#31458d73','#5d6aaa8c','#ffc6be9d',i)
  }
  for(let i=0;i<58;i++){
    const x=random(0,2560),y=random(256,376),w=random(22,400)
    polygon(c,'#ffe7ca77',[x-w,y-7],[x+w*.3,y-2],[x+w,y+7],[x-w*.46,y+1],[x-w*.29,y-1])
  }
  const sunX=1173,sunY=362
  glow(c,sunX,sunY,418,188,'#ffbd73e0')
  glow(c,sunX,sunY,237,131,'#fff8a4c7')
  c.beginPath();c.arc(sunX,sunY,58,0,tau);c.fillStyle='#fffeec';c.fill()
  for(let j=0;j<5;j++){
    const x=random(1106,1228),y=random(344,403)
    polygon(c,'#ffe59db7',[x-148,y-4],[x+42,y-1],[x+101,y+4],[x-75,y+2])
  }
  for(let i=0;i<20;i++)glacier(c,i*145-20,random(296,412),random(158,346),random(194,298),true)
  glow(c,sunX,sunY,275,68,'#ffcc7aa7')
  for(const [x,y,w,h] of [
    [155,251,351,281],[570,314,441,271],[875,270,535,256],
    [1478,318,335,260],[1724,298,432,293],[2138,241,533,349],[2399,286,437,323],
    [1360,234,406,292],[1016,334,250,220]
  ])glacier(c,x,y,w,h,false)
  for(let i=0;i<12;i++){
    const x=1365+random(-19,121),y=246+random(-9,33)
    polygon(c,'#ffe7db8f',[x-38,y-4],[x+57,y-1],[x+192,y+11],[x+8,y+5])
  }
  const haze=c.createLinearGradient(0,343,0,785)
  haze.addColorStop(0,'#e1fbff00');haze.addColorStop(.21,'#bbdeff79')
  haze.addColorStop(.5,'#abcdea');haze.addColorStop(1,'#5e8cb6')
  c.fillStyle=haze;c.fillRect(0,343,2560,681)
  for(let i=0;i<48;i++){
    cirrus(c,random(-382,2341),random(398,551),random(216,612),random(8,41),'#d0e7f986','#97b4d987','#ffefe083',i+88)
  }
  glow(c,sunX,sunY,289,94,'#ffb65351')
  glow(c,sunX,sunY,126,97,'#fff4a861')
  glow(c,sunX,sunY,362,13,'#fff7d199')
  // Le bord supérieur du ciel se prolonge jusque dans les contre-plongées.
  const zenith=c.createLinearGradient(0,0,0,118)
  zenith.addColorStop(0,'#142b5c');zenith.addColorStop(.14,'#142b5c')
  zenith.addColorStop(1,'#142b5c00')
  c.fillStyle=zenith;c.fillRect(0,0,2560,118)
}

// L'air froid absorbe les ombres les plus éloignées. Les zones de contact
// autour des treuils et de la rambarde reçoivent moins de ciel.
function bounce(g:Batch) {
  const {pos,col}=g
  const blue=new T.Color('#c7ddf6')
  for(let i=0;i<pos.length;i+=3){
    const x=pos[i],y=pos[i+1],z=pos[i+2]
    const depth=Math.min(1,Math.max(0,(-z-4.1)/18))
    const low=Math.min(1,Math.max(0,(2.75-y)*.31))
    const mist=depth*(.027+.341*low)
    const rim=Math.max(0,1-Math.abs(x+2.9)*.159)*depth
    const ao=z>-4?.43*Math.max(0,1-Math.abs(y)/.479):0
    const f=(1-mist)*(1-ao)
    col[i]=Math.min(1,col[i]*f+blue.r*mist+.127*rim)
    col[i+1]=Math.min(1,col[i+1]*f+blue.g*mist+.066*rim)
    col[i+2]=Math.min(1,col[i+2]*f+blue.b*mist+.023*rim)
  }
}

function fog({root,updates}:Built) {
  const c=canvas(512,192),rand=seed(16878),b=new Batch()
  glow(c,256,89,255,86,'#ffffff70')
  for(let i=0;i<62;i++)glow(c,rand(112,399),rand(44,149),rand(36,111),rand(13,42),'#ffffff2c')
  for(let i=0;i<63;i++){
    const x=rand(137,384),y=rand(43,152),w=rand(52,127)
    polygon(c,'#ffffff2b',[x-w,y-1],[x+5,y-3],[x+w,y+2],[x-24,y+3])
  }
  for(let i=-2;i<=2;i++){
    const x=7.8*i
    b.face(x,.14,-17.118,13.43,2.073,'#def0ff')
    b.face(x+1.87,-1.89,-11.453,9.672,1.862,'#cce2f7')
    b.face(x+.179,.229,-2.613,6.829,.464,'#e1f4ff')
  }
  const cloud=b.build(root,'Brume du col',texture(c),'alpha')
  cloud.material.opacity=.342
  updates.push(t=>{cloud.position.x=2.49*sin(.378*t)+.779*sin(.839*t);cloud.position.y=.044*cos(.873*t)})

  const sun=canvas(256,512)
  const k=sun.createLinearGradient(0,0,0,512)
  k.addColorStop(0,'#ffffff00');k.addColorStop(.21,'#ffffff85')
  k.addColorStop(.66,'#ffffff44');k.addColorStop(1,'#ffffff00')
  sun.fillStyle=k;sun.fillRect(0,0,256,512)
  const grad=sun.createLinearGradient(0,0,256,0)
  grad.addColorStop(0,'#ffffff00');grad.addColorStop(.25,'#ffffffff')
  grad.addColorStop(.77,'#ffffff9a');grad.addColorStop(1,'#ffffff00')
  sun.globalCompositeOperation='destination-in'
  sun.fillStyle=grad;sun.fillRect(0,0,256,512)
  sun.globalCompositeOperation='destination-out'
  for(let i=0;i<52;i++){
    sun.fillStyle='#0000000e';sun.fillRect(rand(0,256),0,rand(1,6),512)
  }
  for(const [x,w,s] of [[-1.771,.653,2.9],[-1.291,.264,3.54],[-1.917,.171,-1.29]]){
    const z=-9.431
    b.quad([x+s-1.6*w,-.99,z],[x+s+w*2.83,-.99,z],[x+w,3.155,z],[x-w,3.155,z],'#fdb67c','#ffae62')
  }
  const flare=b.build(root,'Jour levant',texture(sun),'glow')
  flare.material.opacity=.285
}

/** Une rafale change la direction des flocons sur toutes les profondeurs.
 * La dérive au vent et la chute dans le champ sont périodiques. */
export function snow(stage:Built) {
  const {root,updates,motion}=stage
  bounce(stage.g)
  fog(stage)
  const b=new Batch(),random=seed(63832),n=644
  const flakes=Array.from({length:n},(_,i)=>{
    const close=i%9===0
    b.quad([0,0,0],[0,0,0],[0,0,0],[0,0,0],i%4?'#ffffff':'#bbe4ff')
    return [random(0,20),random(0,7),close?random(.4,2.1):random(-9.85,-.44),
      random(.71,1.51),random(0,tau),close?random(.018,.035):random(.01,.031)]
  })
  // La crête de neige déposée sous la rambarde ne se soulève qu'au passage
  // d'une onde, avec un décalage selon la distance au point d'impact.
  const loose=Array.from({length:94},()=>{
    b.face(0,0,0,1,1,'#b4d7f0','#ffffff')
    return [random(-5.71,5.71),random(-2.992,-2.324),random(.051,.193),random(.213,.764),random(.043,.129)]
  })
  const f=b.build(root,'Poudrerie',undefined,'alpha')
  // Les rares grains qui passent devant un combattant sont translucides.
  const colors=f.geometry.getAttribute('color')
  const tint=new T.BufferAttribute(new Float32Array(4*colors.count),4)
  for(let i=0;i<colors.count;i++){
    const close=i<n*4&&flakes[Math.floor(i/4)][2]>0
    const a=close?i%2?.54:.06:i%2?.924:.42
    tint.setXYZW(i,colors.getX(i),colors.getY(i),colors.getZ(i),a)
  }
  f.geometry.setAttribute('color',tint)
  f.frustumCulled=false
  const pos=f.geometry.getAttribute('position') as T.BufferAttribute
  pos.setUsage(T.DynamicDrawUsage)
  updates.push(t=>{
    const gust=.8*sin(t*.9)+.5*sin(t*1.62)+motion.gust*.86
    const speed=.4*cos(t*.9)+.23*cos(t*1.62)+motion.wash*.98
    for(let i=0;i<n;i++){
      const [x0,y0,z,v,a,r]=flakes[i],angle=t*1.8+a
      const y=7-(y0+t*v+.04*sin(angle)+.1)%7+motion.wash*.31*r*v
      const x=(x0+2.86*t*v+.287*sin(angle)+gust+20)%20-10
      const length=r*(1.07+v*.49+speed)
      const width=r*(.541+.315*cos(a+2.75*t))
      pos.setXYZ(4*i,x-length,y+length*.39,z)
      pos.setXYZ(4*i+1,x+width*.39,y+width,z)
      pos.setXYZ(4*i+2,x+length,y-length*.39,z)
      pos.setXYZ(4*i+3,x-width*.39,y-width,z)
    }
    for(let i=0;i<loose.length;i++){
      const [x0,z0,y0,height,size]=loose[i]
      const u=motion.at(x0,z0)
      const x=x0+u*(.24*height+.492*motion.gust),y=y0+height*u,z=z0+u*.481
      const r=size*u,w=r*.244,j=(n+i)*4
      pos.setXYZ(j,x-r,y+w,z)
      pos.setXYZ(j+1,x,y+w,z)
      pos.setXYZ(j+2,x+r,y-w,z)
      pos.setXYZ(j+3,x,y-w,z)
    }
    pos.needsUpdate=true
  })
}
