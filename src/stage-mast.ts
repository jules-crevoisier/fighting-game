import {Batch,canvas,cos,polygon,seed,sides,sin,tau,text,texture,type Built,type P} from './stage-kit'
import {snow} from './stage-snow'
import {summit} from './stage-summit'
import {landing} from './stage-landing'
import {windsock} from './stage-gale'
import {broadcast} from './stage-transmission'

const frost='#edfaff',glaze='#abcfe0',lit='#f5cb92',pale='#91aacc',steel='#3e5778',
  shade='#263e5b',ink='#192e4a',flare='#ff7729',ember='#bd4632',brick='#863848'
const metal=[shade,steel,pale,glaze,steel,shade,ink,shade]
const orange=[brick,ember,flare,'#ffb35a',flare,ember,brick,shade]

/** Une seule pièce orientable. Les pétales suivent le profil de la parabole
 * et la tête se trouve au foyer, sur les quatre montants obliques. */
function antenna({root,g,updates,motion}:Built,receivers:P[]) {
  const dish=new Batch(),n=32
  const r=2.21,rise=.705
  const p=(u:number,a:number,d=0):P=>[r*u*cos(a),r*u*sin(a),rise*u*u+d]
  const panel=(a:number,b:number,u:number,v:number,z:number,col:string,c2=col)=>{
    dish.quad(p(u,a,z),p(u,b,z),p(v,b,z),p(v,a,z),col,c2)
  }
  for(let i=0;i<n;i++){
    const a=i*tau/n,b=(i+1)*tau/n
    const orangeTip=i>=10&&i<13||i>=26&&i<29
    const dark=i%4===0
    const side=sin(a-.9)
    const tint=side<-.23?'#b4d7ee':side<.65?'#d4ecfa':'#ffedde'
    const mid=side<-.23?'#7fa6c7':side<.65?'#a0c2e0':'#c3d6e5'
    const edge=side<-.23?steel:pale
    const back=cos(a)<-.3?'#5c799e':shade
    // Châssis arrière, nervures de l'anneau et paroi de la cuvette.
    dish.quad(p(.1,a,-.223),p(.1,b,-.223),p(.72,b,-.17),p(.72,a,-.17),back,steel)
    dish.quad(p(.72,a,-.17),p(.72,b,-.17),p(1,b,-.109),p(1,a,-.109),back,pale)
    dish.quad(p(1,a,-.109),p(1,b,-.109),p(1,b,.018),p(1,a,.018),ink,orangeTip?brick:steel)
    if(i%2===0){
      dish.pipe(p(.23,a,-.234),p(.73,a,-.195),.048,[shade,steel,pale,shade],4)
      dish.pipe(p(.73,a,-.195),p(1,a,-.101),.041,[shade,steel,pale,shade],4)
    }
    panel(a,b,.09,.43,0,edge,mid)
    panel(a,b,.43,.718,0,mid,dark?mid:tint)
    panel(a,b,.718,.984,0,dark?mid:tint,tint)
    panel(a,b,.407,.421,.009,steel,pale)
    panel(a,b,.704,.718,.009,edge)
    panel(a,b,.933,.985,.01,orangeTip?ember:edge,orangeTip?flare:glaze)
    panel(a,b,.983,1,.019,orangeTip?flare:ink)
    // Les joints radiaux suivent la même courbure que les panneaux.
    const seam=i%4?.004:.01
    for(const [u,v] of [[.11,.43],[.43,.718],[.718,.98]]){
      panel(a,a+seam,u,v,.013,i%4?pale:steel)
    }
    if(i%4===2){
      panel(a+.024,b-.024,.85,.882,.042,frost)
      panel(a+.039,b-.039,.852,.877,.052,orangeTip?flare:steel)
    }
  }
  dish.pipe([0,0,-.426],[0,0,.24],.458,metal,16,.508)
  dish.circle(0,0,.244,.513,ink,24)
  dish.ring(0,0,.251,.482,.061,pale,24)
  dish.ring(0,0,.259,.346,.019,flare,24)
  const focus=r*r/(4*rise)
  for(let i=0;i<4;i++){
    const angle=(5+8*i)*tau/n
    const contact=p(.767,angle,.053)
    const hub:P=[.128*cos(angle),.128*sin(angle),focus+.044]
    dish.pipe(contact,hub,.039,[shade,ink,steel,pale],5,.028)
    dish.pipe(p(.742,angle,.01),p(.755,angle,.128),.084,metal,6)
    dish.pipe(p(.729,angle+.163,.033),[hub[0],hub[1],focus-.13],.013,[steel,shade],4)
  }
  dish.pipe([0,0,focus-.23],[0,0,focus+.07],.225,metal,12,.181)
  dish.pipe([0,0,focus+.059],[0,0,focus+.16],.198,orange,12,.181)
  dish.circle(0,0,focus+.166,.183,ink,12)
  dish.circle(0,0,focus+.172,.131,flare,12)
  dish.circle(0,0,focus+.178,.076,'#fffad1',12)
  const x=-5.72,y=2.67,z=-8.87
  const rotating=dish.build(root,'Parabole orientable')
  rotating.position.set(x,y,z)
  rotating.rotation.order='YXZ'
  broadcast(motion.relay,root,rotating,focus,receivers)
  updates.push(t=>{
    const active=motion.relay.level
    rotating.rotation.x=-.496-.172*sin(.229*t+.6)+.153*active
    rotating.rotation.y=.72+(.522-.336*active)*sin(.264*t-.1)
  })
  g.pipe([x,-4,z],[x,1.67,z],.825,metal,12,.464)
  g.pipe([x,1.48,z],[x,y-.024,z],.377,metal,12,.279)
  for(const [yy,w,h] of [[.55,.771,.24],[.79,.663,.119],[1.44,.703,.156],[1.765,.574,.174],[2.46,.394,.114]]){
    g.pipe([x,yy-h,z],[x,yy,z],w,yy>.9?orange:metal,12)
    g.pipe([x,yy,z],[x,yy+.063,z],w,metal,12,w-.123)
  }
  for(const s of sides){
    g.pipe([x+s*1.41,-1.23,z],[x+s*.24,1.067,z],.128,metal,6)
    g.pipe([x+s*.31,1.52,z],[x+s*.573,2.489,z-.25],.087,metal,6)
    g.pipe([x+s*.573,2.489,z-.25],[x,y-.07,z],.09,metal,6)
  }
  g.box(x,.328,z,3.546,.238,1.976,shade,frost,steel)
  g.box(x,.438,z,3.675,.066,2.083,pale,frost,glaze)
}

function relay({g,shine,root,motion,updates}:Built) {
  // Tour à treillis de section carrée, face au vent dominant.
  const x=5.414,z=-6.271,step=1.641
  const half=(y:number)=>.977-.045*y
  for(let i=-3;i<7;i++){
    const y=i*step+.19,v=y+step,a=half(y),b=half(v)
    const paint=i%2===0?orange:metal
    const side=i%2===0?ember:'#a0c2d5'
    const rim=i%2===0?'#ff8b38':frost
    for(const s of sides){
      for(const h of sides)g.pipe([x+a*s,y,z+a*h],[x+b*s,v,z+b*h],.121,paint,6,.12)
      g.box(x,y,z+s*a,2*a+.21,.142,.159,side,rim,brick)
      g.box(x+s*a,y,z,.159,.142,2*a+.21,side,rim,steel)
      for(const n of sides){
        g.pipe([x+a*n,y,z+a*s],[x-b*n,v,z+b*s],.047,paint,4)
        g.pipe([x+a*s,y,z+a*n],[x+b*s,v,z-b*n],.051,paint,4)
      }
    }
    g.pipe([x,y,z-.43],[x,v,z-.43],.132,metal,6)
    if(i>=0&&i<3){
      const rx=x+a+.029
      g.box(rx,y+step*.5,z-.31,.175,step,.085,steel,pale,shade)
      for(let j=0;j<7;j++)g.box(rx,y+.071+j*.23,z-.15,.373,.046,.33,shade,glaze,steel)
    }
  }
  for(const y of [.34,3.49,6.795]){
    const h=half(y)+.54
    g.box(x,y,z,2*h,.183,2.483,shade,frost,ink)
    g.box(x,y+.107,z,2*h+.036,.049,2.529,glaze,frost,pale)
    g.box(x,y+.531,z+1.191,2*h,.041,.08,flare,lit,ember)
    for(let i=0;i<=7;i++){
      const a=i/7,px=x+(a-.5)*h*2
      g.box(px,y+.317,z+1.19,.042,.457,.087,steel,pale,shade)
      if(i%2===1){
        g.face(px,y-.021,z+1.253,.134,.061,'#fff285')
        const beacon=shine.dimmer(px,y-.02,z+1.261,.76,.53,'#ff752e')
        updates.push(t=>{
          const phase=Math.max(0,cos(2.06*t-i*.47-y*.33))
          beacon(.32+.99*phase**3)
        })
      }
    }
    for(const s of sides){
      g.line([x+s*(h-.17),y-.066,z+1.165],[x+s*(h-.492),y-.487,z+1.165],.094,shade)
      g.box(x+s*h,y+.533,z,.063,.042,2.417,flare,lit,ember)
      g.box(x+s*h,y+.32,z-1.153,.049,.46,.046,steel,pale,shade)
    }
  }
  const f=z+1.146,px=x-.315,py=2.116
  g.box(px,py,f-.16,1.527,1.773,.428,shade,pale,steel)
  g.box(px,py+.909,f-.08,1.613,.091,.53,glaze,frost,pale)
  const c=canvas(512,512),sign=new Batch()
  c.fillStyle='#be4131';c.fillRect(0,0,512,512)
  c.fillStyle='#ff622c';c.fillRect(8,8,496,496)
  c.fillStyle='#1b2f48';c.fillRect(31,35,450,102)
  c.fillRect(31,444,450,35)
  text(c,'RELAIS',59,52,389,62,'#ffddac')
  for(let i=0;i<2;i++){
    text(c,'8',37+i*225,168,208,248,'#381c32')
    text(c,'8',32+i*225,163,208,248,'#fff5cd')
  }
  for(let i=0;i<13;i++){
    const x=41+i*34
    polygon(c,'#f97534',[x,468],[x+13,450],[x+31,450],[x+18,468])
  }
  const rand=seed(589)
  for(let i=0;i<890;i++){
    const x=rand(1,511),y=rand(1,511)
    c.fillStyle=i%3?'#6329374a':'#ffeeb432'
    c.fillRect(x,y,rand(1,19),rand(1,4))
  }
  sign.face(px,py,f+.069,1.421,1.653,'#ffffff')
  sign.build(root,'Réseau 88',texture(c))
  motion.lamp(px,py,f+.069,.684,.96,'#ff7b32',.321)
  for(const s of sides){
    g.box(px+.528*s,py+.914,f+.254,.213,.093,.239,shade,glaze,steel)
    g.face(px+.528*s,py+.879,f+.381,.155,.037,'#fff9cb')
    shine.add(px+.528*s,py+.861,f+.393,.471,.58,'#ff912a')
  }
}

export function mast(b:Built){
  antenna(b,summit(b))
  relay(b)
  windsock(b)
  landing(b)
  snow(b)
}
