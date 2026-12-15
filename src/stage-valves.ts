import * as T from 'three'
import {Batch,canvas,glow,texture,seed,sides,sin,cos,tau,type Built,type P} from './stage-kit'

const deep='#0d1d2b',ink='#122637',steel='#234350',panel='#345e68',mint='#65a499',ice='#a5d6ac',
  ochre='#9c5e33',gold='#e49536',lemon='#ffca55',lit='#dcf883'
const valve=[steel,panel,mint,panel,steel,ink,deep,ink]
const band=[ink,ochre,lemon,gold,ochre,panel,steel,ink]

/** Deux compresseurs, plus bas près des combattants, reçoivent le contre-jour
 * du conduit. Les volumes, y compris les câbles, se lisent sur les travellings. */
function generator({g,shine}:Built,s:number,i:number){
  const x=s*(4.456+i*.917),z=-2.41,w=.791,d=.866,h=i?1.384:.755
  g.box(x,h*.5,z,w-.071,h-.038,d-.073,steel,panel,ink)
  g.box(x,.082,z,w+.046,.156,d,ink,panel,deep)
  g.box(x,h-.087,z,w+.051,.105,d+.026,steel,mint,panel)
  g.box(x,h-.022,z,w-.039,.062,d-.103,panel,mint,steel)
  g.box(x,h+.011,z,w-.184,.036,d-.198,steel,panel,deep)
  const front=z+d/2
  g.box(x,h*.5,front-.04,w-.162,h-.226,.084,ink,panel,deep)
  for(const a of sides){
    const u=x+a*(w*.5-.026)
    g.box(u,h*.5,z,.076,h-.169,d-.019,steel,mint,panel)
    g.box(u,h*.5,z,.092,h-.287,d-.025,ink,panel,steel)
    g.box(u,h-.165,front,.109,.081,.079,ochre,lemon,steel)
    g.box(u,.161,front,.101,.092,.057,panel,mint,ink)
    g.circle(u,.172,front+.036,.018,deep,6)
    g.box(u,h+.015,z,.055,.04,d-.259,ink,steel,panel)
    for(const dy of [.088,h-.082]){
      g.box(u,dy,front-.057,.115,.129,.137,deep,panel,ink)
      g.circle(u,dy,front+.021,.018,mint,6)
    }
  }
  const xl=x-s*(w*.5+.019)
  for(let j=0;j<4;j++)g.box(xl,h*.5,z-.242+j*.156,.033,h-.421,.069,ink,panel,deep)
  g.face(x,.305,front+.011,.533,.254,panel)
  for(let j=0;j<4;j++){
    const y=.224+j*.053
    g.face(x,y,front+.016,.446,.041,deep)
    g.face(x,y+.019,front+.019,.465,.009,mint)
  }
  // Poignées rabattues, cadran, tampons, témoin et repères de maintenance.
  g.box(x,h-.129,front+.014,.323,.114,.044,deep,steel,ink)
  g.box(x,h-.098,front+.044,.242,.029,.035,panel,mint,ink)
  for(let j=0;j<3;j++){
    const u=x+.154*s-j*.067*s
    g.face(u,.507,front+.019,.046,.026,j===0?lit:j===1?gold:panel)
  }
  if(i){
    g.box(x,.883,front-.008,.55,.497,.053,steel,panel,ink)
    g.circle(x-s*.092,.93,front+.031,.144,deep,12)
    g.circle(x-s*.092,.93,front+.036,.113,mint,12)
    g.circle(x-s*.092,.93,front+.039,.094,steel,12)
    g.ring(x-s*.092,.93,front+.044,.087,.018,lemon,10,.23,1.614)
    g.line([x-s*.092,.93,front+.052],[x-s*.124,1.017,front+.052],.017,ice)
    g.circle(x-s*.092,.93,front+.057,.021,ink,6)
    g.box(x+.162*s,.92,front+.027,.142,.294,.035,ink,panel,deep)
    for(let j=0;j<6;j++)g.face(x+.162*s,.837+j*.033,front+.057,.106,.019,j<4?ice:panel)
    g.face(x,.697,front+.028,.483,.052,deep)
    for(let j=0;j<7;j++){
      const u=x-.21+j*.067
      g.line([u,.673,front+.035],[u+.034,.721,front+.035],.04,j<5?gold:panel)
    }
    shine.add(x+.142*s,.913,front+.071,.568,.616,'#3f7b5b')
    const cable:P[]=[[x-s*.256,1.27,z],[x-s*.363,1.24,z],[x-s*.479,1.11,z],
      [x-s*.597,.726,z],[x-s*.747,.693,z]]
    for(let j=1;j<cable.length;j++)g.pipe(cable[j-1],cable[j],.051,valve,6)
  }
}

export function valves(stage:Built){
  const {root,g,shine,motion,updates}=stage
  const radiance=canvas(128,128),r=seed(5639)
  glow(radiance,64,64,62,62,'#ffffffaa')
  for(let i=0;i<18;i++){
    const a=tau*i/18,b=r(17,34),w=r(13,29)
    glow(radiance,64+b*cos(a),64+b*sin(a),w,w,'#ffffff45')
  }
  const vents=new Batch(),n=24,z=-3.562,offset=3.734,y0=.86
  for(const s of sides){
    generator(stage,s,0);generator(stage,s,1)
    const x=offset*s
    g.pipe([x,-.21,z],[x,.744,z],.119,valve)
    g.pipe([x,.497,z],[x,.543,z],.157,band)
    g.pipe([x,.67,z],[x,.763,z],.143,band,8,.164)
    g.pipe([x,.764,z],[x,.798,z],.17,valve,8,.138)
    g.pipe([x,.793,z],[x,.859,z],.138,valve,8,.127)
    g.pipe([x,.859,z],[x,.858,z],.128,band,8,.083)
    g.pipe([x,.859,z],[x,.817,z],.083,[deep])
    g.pipe([x,.811,z],[x,.816,z],.081,[steel],8,.001)
    shine.add(x,y0,z,.717,.772,'#459686')
    for(let i=0;i<n;i++)vents.face(0,0,0,1,1,'#c7ffeb','#73bbb6')
  }
  const smoke=vents.build(root,'Purge des clapets',texture(radiance),'alpha')
  smoke.frustumCulled=false
  const geo=smoke.geometry,colors=geo.getAttribute('color')
  const rgba=new T.BufferAttribute(new Float32Array(colors.count*4),4)
  for(let j=0;j<colors.count;j++)rgba.setXYZW(j,colors.getX(j),colors.getY(j),colors.getZ(j),.25)
  geo.setAttribute('color',rgba.setUsage(T.DynamicDrawUsage))
  const p=geo.getAttribute('position') as T.BufferAttribute
  p.setUsage(T.DynamicDrawUsage)
  const seeds=Array.from({length:n},()=>[r(0,tau),r(.377,.771),r(.244,.481)])
  updates.push(t=>{
    let j=0
    for(const s of sides){
      const x0=s*offset,k=motion.at(x0,z)
      const jet=Math.pow(.5+.5*sin(t*.838+3.16*(s+1)*.5),4)
      const opacity=.043+jet*.182+.172*k
      const lift=.873+.653*jet+.494*k
      for(let i=0;i<n;i++){
        const [a,v,spread]=seeds[i],u=(i/n+t*v)%1
        const rot=a+t*2.317+u,wind=sin(rot)*.37
        const x=x0+u*(wind-.27*s+motion.gust*.196)
        const y=y0+lift*u*(.928+v*.211)
        const zz=z+.112*u*cos(rot)
        const w=.083+u*spread,h=.173+u*.323
        const alpha=opacity*(1-u*u)*Math.min(u*10,1)
        p.setXYZ(j,x-w,y-h,zz);p.setXYZ(j+1,x+w,y-h,zz)
        p.setXYZ(j+2,x+w,y+h,zz);p.setXYZ(j+3,x-w,y+h,zz)
        for(let l=0;l<4;l++)rgba.setW(j+l,alpha)
        j+=4
      }
    }
    p.needsUpdate=rgba.needsUpdate=true
  })
}
