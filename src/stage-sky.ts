import * as T from 'three'
import {dawn} from './stage-snow'
import {Batch,canvas,Painting,glow,polygon,pi,cos,sin,seed,tau,sides,type XY,type Ctx} from './stage-kit'

function wash(c:Ctx,colors:[number,string][]) {
  const g=c.createLinearGradient(0,0,0,1024)
  for(const [a,t] of colors)g.addColorStop(a,t)
  c.fillStyle=g;c.fillRect(0,0,2560,1024)
}
function clouds(c:Ctx,night:boolean) {
  const rand=seed(524921)
  const bank=(x:number,y:number,w:number,h:number,fill:string,shine:string)=>{
    const pts:XY[]=[]
    for(let i=0;i<31;i++){
      const t=i/30, f=h*sin(pi*t)
      const curve=.28+.64*Math.pow(sin(pi*t*3),2)
      pts.push([x+w*t,y-f*(curve+rand(-.15,.42))+t*h*.23])
    }
    const p:XY[]=[[x+w*.85,y+h*.32],[x+w*.56,y+h*.22],[x+w*.35,y+h*.34],[x+w*.52,y+h*.17],[x+w*.11,y+h*.09]]
    polygon(c,shine,...pts.map(([a,b])=>[a,b+3] as XY),...p.map(([a,b])=>[a,b+5] as XY))
    polygon(c,fill,...pts,...p)
    for(let i=0;i<3;i++){
      const a=x+w*rand(.12,.95),b=y+h*rand(.4,1),d=w*rand(.04,.44)
      polygon(c,shine,[a-d,b],[a,b+1],[a+8,b+3],[a-d*.48,b+2])
    }
  }
  for(const s of sides){
    for(let i=0;i<28;i++){
      const x=1280+s*rand(170,1170),y=rand(110,485),w=rand(100,480)
      const h=rand(8,68)*(1-y/610)
      const fill=night?'#5c5ec58a':y>320?'#ff8b777d':'#d7487290'
      bank(x-w*.5,y,w,h,fill,night?'#6a9aed59':'#ffb96a97')
    }
    for(let i=0;i<9;i++){
      const x=1280+s*rand(500,1150),y=rand(80,380),w=rand(160,700)
      bank(x-w*.5,y,w,rand(14,86),night?'#262771c3':'#8c386f9c',night?'#7169ce79':'#ff9b63b5')
    }
  }
}
function sunset(c:Ctx) {
  const rand=seed(15683)
  wash(c,[[0,'#5c2c75'],[.11,'#aa396e'],[.24,'#ed4e67'],[.38,'#ff934b'],[.47,'#ffd586'],[.6,'#ff8262'],[1,'#754068']])
  glow(c,1280,404,660,352,'#ffca4bcc')
  clouds(c,false)
  glow(c,1280,400,338,261,'#fff797ce')
  glow(c,1280,400,167,163,'#fffecf')
  const sun=c.createLinearGradient(0,253,0,529)
  sun.addColorStop(0,'#fffde6');sun.addColorStop(.57,'#fffba5');sun.addColorStop(1,'#ffbd50')
  c.beginPath();c.arc(1280,396,136,0,tau);c.fillStyle=sun;c.fill()
  c.strokeStyle='#ffe186af';c.lineWidth=1.3
  c.beginPath();c.arc(1280,396,142,0,tau);c.stroke()
  for(let i=0;i<7;i++){
    const s=i%2?1:-1,x=1280+s*rand(80,180),y=rand(290,459),w=rand(110,265)
    polygon(c,'#fff392c9',[x+s*w,y-3],[x+s*w*.11,y-1],[x-s*w*.53,y+3],[x+s*w,y+6])
  }
  for(let j=0;j<4;j++) {
    const x=rand(325,2315),y=rand(131,280)
    polygon(c,'#ffbcac77',[x-90,y-20],[x+155,y+28],[x+95,y+19])
    c.fillStyle='#ffddb7';c.fillRect(x+152,y+27,3,3)
  }
  for(let d=0;d<3;d++){
    const col=['#f18a5e','#d76762','#ba5769'][d]
    let x=0
    while(x<2560){
      const size=rand(8,49),height=rand(22,108)+d*6+Math.min(1,Math.abs(x-1280)/300)*rand(38,134)
      const y=571+d*38-height
      c.fillStyle=col;c.fillRect(x,y,size,height+100)
      c.fillRect(x+size*.3,y-rand(6,22),size*.55,31)
      if(rand()<.38){c.fillRect(x+size*.52,y-rand(26,61),2,66)}
      if(d!==0) {
        c.fillStyle='#ffae6f76'
        for(let l=0;l<8;l++)if(rand()<.57)c.fillRect(x+3,y+l*9+4,size*.48,2)
      }
      x+=size+rand(-3,4)
    }
  }
  glow(c,1280,489,466,96,'#ffca77c7')
}
function moonlight(c:Ctx) {
  const rand=seed(53088)
  wash(c,[[0,'#090e39'],[.18,'#252572'],[.36,'#4b51b7'],[.5,'#959bee'],[.66,'#6140a6'],[1,'#1f2358']])
  for(let j=0;j<940;j++){
    const x=rand(0,2560),y=rand(60,395),r=rand(.3,1.37)
    c.fillStyle=rand()<.44?'#b8e3ff9f':'#aabbffa7';c.fillRect(x,y,r,r)
    if(rand()<.042){
      c.fillRect(x-4,y,9,1.6);c.fillRect(x,y-5,1.6,11)
      glow(c,x,y,10,10,'#7efffcab')
    }
  }
  for(let i=0;i<4;i++){
    c.strokeStyle=i===1?'#6dfdedb4':'#81f1ff36';c.lineWidth=i===2?3:1.75
    c.beginPath();c.ellipse(1280,331,720+i*38,50+i*15,-.161,0,tau);c.stroke()
  }
  clouds(c,true)
  glow(c,1280,365,442,382,'#54e6ffd4')
  glow(c,1280,360,198,200,'#affffea9')
  c.save()
  c.beginPath();c.arc(1280,360,126,0,tau);c.clip()
  c.fillStyle='#ccfff7';c.fillRect(1130,190,300,330)
  for(let i=0;i<74;i++){
    const x=rand(1120,1410),y=rand(205,506),r=rand(9,43)
    c.fillStyle=i%2?'#66d8ff28':'#ffffff53';c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  c.restore()
  for(let i=0;i<5;i++){
    c.strokeStyle=i===1?'#94ffffad':'#cdfff98a'
    c.beginPath();c.arc(1280,360,[134,143,147,155,198][i],0,tau);c.lineWidth=i===1?4:1.4;c.stroke()
  }
  for(let i=0;i<96;i++){
    const a=i/96*tau,w=i%8?.004:.014
    c.beginPath();c.arc(1280,360,167,a-w,a+w)
    c.lineWidth=i%8?8:15;c.strokeStyle='#9ffdfdcc';c.stroke()
  }
  for(let d=0;d<3;d++){
    const col=['#4b5fb895','#474a9cb2','#343a8bd5'][d]
    const path:XY[]=[[0,1024]]
    for(let x=0;x<2580;x+=16){
      const mult=Math.min(1,Math.abs(x-1280)/476)
      const y=500+39*d+sin(x*.013+d)*43+cos(x*.007+2.7*d)*38+rand(-10,10)-mult*104
      path.push([x,y])
    }
    polygon(c,col,...path,[2560,1024])
  }
  glow(c,1280,502,600,154,'#80e2ffe0')
}
function chamber(c:Ctx) {
  const rand=seed(9025)
  wash(c,[[0,'#13253c'],[.2,'#194354'],[.38,'#438e92'],[.56,'#62b6a2'],[.7,'#307377'],[1,'#192a41']])
  for(let i=0;i<32;i++){
    const x=i*82,w=rand(20,66),y=rand(160,410)
    c.fillStyle='#1231436c'
    c.fillRect(x,y,w,610)
    c.fillRect(x+w*.6,y-rand(19,100),w*.25,104)
    for(let j=0;j<12;j++){
      c.fillStyle='#53b3a599';c.fillRect(x,y+21*j+.5,w,2)
    }
  }
  for(let j=0;j<11;j++){
    const y=rand(170,640),x=rand(0,1960),w=rand(190,695)
    c.fillStyle='#15394b8f';c.fillRect(x,y,w,20)
    for(let i=0;i<w;i+=65)c.fillRect(x+i,y-4,9,28)
  }
  for(let i=0;i<32;i++){
    const x=rand(125,2440),y=rand(462,665)
    glow(c,x,y,rand(90,353),rand(36,136),'#96edd767')
  }
  glow(c,1280,398,433,331,'#b4ff9588')
}
export function sky(root:T.Group,index:number,density=1) {
  const t=new Painting(()=>{
    const c=canvas(2560,1024,density)
    ;[sunset,moonlight,chamber,dawn][index](c)
    return c
  })
  const b=new Batch()
  // Panorama cylindrique. Le retour des bords et les calottes évitent toute
  // coupure lors des plongées et des changements d'angle de la caméra.
  const sweep=93.1/80
  function section(a:number,beta:number,u1:number,u2:number){
    const x=40*sin(a),z=-40*cos(a),x2=40*sin(beta),z2=-40*cos(beta)
    for (const [low,high,v1,v2] of [[-46,-18.62,0,0],[-18.62,18.62,0,1],[18.62,46,1,1]]){
      b.quad([x,low,z],[x2,low,z2],[x2,high,z2],[x,high,z],'#ffffff','#ffffff',u1,v1,u2,v2)
    }
  }
  for(let j=0;j<60;j++)section(sweep*(2*j/60-1),sweep*(2*(j+1)/60-1),j/60,(j+1)/60)
  for(const s of sides)for(let j=0;j<28;j++){
    const step=(pi-sweep)/28
    const uv=(a:number)=>(s===1?1:0)-s*(.228-.228*cos(pi*a/14))*.655
    section(s*(sweep+step*j),s*(sweep+step*(j+1)),uv(j),uv(j+1))
  }
  const mesh=b.build(root,'Horizon',t)
  // Dessiner les lointains après les volumes opaques évite d'échantillonner
  // la grande texture du ciel aux endroits déjà cachés.
  mesh.renderOrder=5
  mesh.frustumCulled=false
  return mesh
}
