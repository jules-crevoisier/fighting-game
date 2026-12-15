import {Batch, type Built,type P,canvas,texture,text,polygon,seed,sides,sin,cos,tau,pi} from './stage-kit'
import {crew} from './stage-shift'
import {valves} from './stage-valves'
import {restartMotor} from './stage-transmission'
const indigo='#112438',ink='#101d31',cold='#214455',teal='#366979',aqua='#4e9094',shine='#7fc5b1',lime='#d7ff70',gold='#fdad3d',bronze='#996439'
const pipeColors=[cold,teal,shine,aqua,cold,indigo,ink,indigo]
const ochre=[bronze,'#c27d35','#ffcd57',gold,'#c17d35','#8a5847',indigo,cold]
function turbine({g,root,updates,shine:halos,motion}:Built) {
  const cy=2.31,z=-11.325
  const rotor=new Batch()
  const at=(a:number,r:number,zz:number):P=>[r*cos(a),r*sin(a),zz]
  // Le disque arrière diffuse la lumière à travers la profondeur du conduit.
  g.pipe([0,cy,z-1.771],[0,cy,z+.1],3.532,[cold,'#356775','#2e5969',indigo],48)
  const chamber=(a:number,r:number):P=>[r*cos(a),cy+r*sin(a),z-1.762]
  for(let i=0;i<64;i++){
    const a=i/64*tau,b=(i+1)/64*tau
    g.tri(chamber(0,0),chamber(a,.88),chamber(b,.88),'#8edba3')
    g.quad(chamber(a,.88),chamber(b,.88),chamber(b,2.139),chamber(a,2.139),'#8edba3','#bded98')
    g.quad(chamber(a,2.139),chamber(b,2.139),chamber(b,3.54),chamber(a,3.54),'#bded98','#6bc59d')
  }
  g.ring(0,cy,z-1.74,2.781,.052,'#7ac597',72)
  g.ring(0,cy,z-1.732,1.228,.029,'#6fb89d',48)
  // Les aubes sont vrillées et légèrement décalées en profondeur. Le bord
  // d'attaque découpé reçoit le jour tandis que l'intrados reste vert sombre.
  for(let j=0;j<10;j++){
    const a=j*tau/10
    const blade=(u:number,k:number,offset=0)=>{
      const r=.657+u*2.744-.069*k
      const angle=a+.42*k+.242*u*u-.12*u-.096*k*u
      const height=.133-.19*u-.279*k-.17*u*k+.094*sin(k*pi)
      return at(angle,r,height+offset)
    }
    const bands=[0,.21,.438,.672,.793,.879,1]
    for(let i=0;i<bands.length-1;i++){
      const lo=bands[i],hi=bands[i+1]
      const strip=(p:number,q:number,c:string,h:string)=>{
        rotor.quad(blade(lo,p),blade(lo,q),blade(hi,q),blade(hi,p),c,h)
      }
      const line=i===4
      strip(0,.067,line?'#e1ed83':'#72bea2',line?'#f1ec93':'#85b59b')
      strip(.067,.621,line?'#89b878':'#518d87',line?'#9cc67a':'#469887')
      strip(.621,.944,line?'#498770':'#386970',line?'#638e70':'#347575')
      strip(.944,1,'#305d6a','#2e5e68')
      rotor.quad(blade(lo,1),blade(hi,1),blade(hi,1,-.078),blade(lo,1,-.078),'#1c455b')
      rotor.quad(blade(lo,0),blade(hi,0),blade(hi,0,-.071),blade(lo,0,-.067),teal)
    }
    rotor.quad(blade(1,0),blade(1,1),blade(1,1,-.072),blade(1,0,-.071),cold)
  }
  rotor.pipe([0,0,-.361],[0,0,.181],.877,[teal,cold,'#42767e',aqua],36,.823)
  rotor.pipe([0,0,.181],[0,0,.284],.823,['#317479',aqua,shine,teal],36,.716)
  rotor.circle(0,0,.288,.728,'#244e68',36)
  rotor.ring(0,0,.293,.693,.047,'#74a878')
  rotor.ring(0,0,.297,.571,.093,'#367374',32)
  rotor.circle(0,0,.301,.453,'#457c83',24)
  rotor.circle(0,0,.309,.349,'#2d616f',12)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    rotor.circle(.595*cos(a),.595*sin(a),.31,.041,'#183c53',6)
    if(i%2===0)rotor.ring(0,0,.321,.531,.039,'#a8e784',8,a+.089,a+.768)
  }
  rotor.ring(0,0,.323,.269,.031,'#6fb694',16)
  rotor.circle(0,0,.331,.077,lime,8)
  const fan=rotor.build(root,'Extracteur 93')
  fan.position.set(0,cy,z-.62)
  restartMotor(motion.relay,root,fan,cy,z)
  const bounce=motion.lamp(0,cy,z,1.22,.84,'#afffa5',.249)
  updates.push(t=>{
    // Les pales ralentissent et reprennent, sans remettre le rotor à zéro.
    const age=motion.relay.age
    fan.rotation.z=t*.336+.121*sin(.33*t)+.043*sin(.825*t)+.93*(age-(1-Math.exp(-2.51*age))/2.51)
    bounce.power=.247+.036*cos(fan.rotation.z*10)+motion.relay.level*.113
  })
  const front=z+.122
  g.ring(0,cy,front,3.998,.58,'#214752',84)
  g.ring(0,cy,front+.011,3.97,.086,teal,84)
  g.ring(0,cy,front+.022,3.47,.062,shine,84)
  for(let i=0;i<40;i++) {
    const a=i/40*tau
    const x=3.705*cos(a),y=cy+3.705*sin(a)
    if(i%5===0){
      g.ring(0,cy,front+.036,3.862,.326,'#437584',4,a-.086,a+.086)
      g.circle(x,y,front+.048,.092,indigo,8)
      g.circle(x,y,front+.054,.049,'#80b595',6)
    }else{
      g.ring(0,cy,front+.043,3.806,.176,i%2?lime:'#bfd284',3,a-.058,a+.056)
      const vane=halos.dimmer(x,y,front+.063,.924,.941,'#d7ff70')
      updates.push(()=>{
        const facing=Math.max(0,cos(2*(fan.rotation.z-a)))
        vane(.031+.63*facing**4)
      })
    }
  }
  for(const s of sides){
    g.box(s*4.452,cy-.232,z+.326,.7,7.89,1.641,cold,aqua,indigo)
    g.face(s*4.452,cy-.232,z+1.151,.633,7.89,teal)
    g.face(s*4.452,cy-.232,z+1.168,.437,7.89,cold)
    for(let i=0;i<8;i++){
      const y=cy-3.54+i*.989
      g.box(s*4.452,y,z+1.214,.818,.346,.215,indigo,teal,ink)
      g.face(s*4.452,y,z+1.338,.527,.062,shine)
    }
    halos.add(s*1.092,cy-.41,z+.341,4.35,4.92,'#719348')
    halos.add(s*3.46,cy+.25,z+.61,4.358,5.928,'#4ba25c')
  }
}
function infrastructure({g,shine:halos}:Built){
  const rand=seed(91273)
  for(const s of sides){
    for(let j=0;j<9;j++){
      const x=s*(5.34+j*2.7),z=-13.21+rand(-1.48,1.01)
      g.box(x,1.274,z,2.712,12,1.114,'#23505c',teal,indigo)
      g.box(x,1.825,z+.813,1.921,3.662,.517,indigo,teal,cold)
      g.face(x,1.989,z+1.083,1.593,2.787,'#548f90')
      for(let k=0;k<8;k++) {
        const y=.768+k*.35
        g.face(x,y,z+1.093,1.573,.178,cold)
        g.face(x,y+.087,z+1.104,1.573,.043,'#80b3a5')
      }
      g.box(x-s*1.292,1.498,z+.439,.234,11.081,.827,indigo,teal,cold)
      g.box(x,4.6,z+.455,2.48,.575,.743,indigo,teal,cold)
      g.face(x,4.62,z+.837,2.237,.261,'#a0ddb0')
      halos.add(x,4.62,z+.863,3.178,1.767,'#63b58f')
    }
    for(let j=0;j<5;j++){
      const x=s*(5.104+j*.75),z=-8.79+j*.256,y=2.698+j*.668
      const r=j%3===0?.266:.146,col=j===2?ochre:pipeColors
      g.pipe([x,-1.34,z],[x,y,z],r,col)
      g.pipe([x,y,z],[x+.312*s,y+.327,z],r,col)
      g.pipe([x+.292*s,y+.316,z],[s*22,y+.307,z],r,col)
      for(let k=0;k<8;k++){
        const py=-.154+k*1.142
        if(py<y) g.pipe([x,py-.063,z],[x,py+.063,z],r+.045,pipeColors)
        const px=x+s*(1.192+k*1.671)
        g.pipe([px-.068,y+.307,z],[px+.068,y+.307,z],r+.032,pipeColors)
      }
    }
    for(let j=0;j<2;j++){
      const y=4.375+j*.48,z=-7.66-j*.13
      g.pipe([s*.09,y,z],[16*s,y,z],.191,pipeColors)
      for(let k=0;k<9;k++){
        const x=s*(.157+1.941*k)
        g.pipe([x-.087,y,z],[x+.087,y,z],.227,[indigo,teal,cold,indigo])
      }
    }
    // Suspended service bridge, built through the depth of the chamber.
    const x=s*5.238,z=-6.435
    g.box(s*9.671,1.803,z,12.51,.238,1.491,indigo,teal,ink)
    g.box(s*9.671,1.915,z+.684,12.51,.081,.224,cold,aqua,indigo)
    for(let i=0;i<11;i++){
      const px=s*(3.52+i*1.173)
      g.box(px,2.24,z+.64,.057,.69,.067,bronze,gold,cold)
      for(let j=0;j<2;j++){
        g.box(px+s*.581,2.243+j*.294,z+.638,1.167,.044,.059,bronze,gold,cold)
      }
      g.line([px,1.61,z+.72],[px+s*.63,.778,z+.72],.085,indigo)
      g.line([px+s*1.16,1.61,z+.72],[px+s*.63,.778,z+.72],.085,indigo)
    }
    g.box(x,1.857,z,.261,6.704,1.536,indigo,teal,cold)
    g.box(x,2.048,z+.084,.198,6.643,1.513,cold,teal,indigo)
    g.box(x,3.56,z+.907,.983,.186,.31,indigo,teal,cold)
    g.face(x,3.513,z+1.064,.824,.069,'#e1ffc2')
    halos.add(x,3.535,z+1.085,2.561,1.495,'#9bffba')
    for(let j=0;j<6;j++){
      const w=j*.072,sz=z+.716+w*.133
      g.cable([x,4.453+w,sz],[s*10.763,4.75-w,sz-1.651],.983+w*1.622,.029+w*.03,ink)
    }
    g.box(x,3.87,z+.795,.318,.138,.152,indigo,teal,cold)
    g.box(x-s*2.486,4.459,-7.622,.246,.283,.768,indigo,teal,cold)
    g.cable([x,3.87,z+.82],[x-s*2.486,4.459,z-.857],.541,.037,ink)
  }
}
function signs({g,shine:halos,root,motion}:Built) {
  const c=canvas(1024,512)
  c.fillStyle='#182a39';c.fillRect(0,0,1024,512)
  c.fillStyle='#c9ef74';c.fillRect(9,8,498,494)
  c.fillStyle='#172632';c.fillRect(17,17,479,479)
  text(c,'93',50,40,418,272,'#e4ff80')
  text(c,'EXTRACTION',53,375,409,71,'#a4d9af')
  c.fillStyle='#f9b138';c.fillRect(525,11,483,491)
  polygon(c,'#222c35',[743,39],[806,39],[967,332],[578,332])
  text(c,'!',750,130,48,146,'#ffb235')
  text(c,'ZONE 93',572,385,388,67,'#1c2833')
  const rand=seed(93230)
  for(let i=0;i<366;i++){
    const x=rand(0,1024),y=rand(0,512)
    c.fillStyle=i%3?'#17253236':'#c1fab32d';c.fillRect(x,y,rand(1,10),rand(.82,3.8))
    if(i%11===0)polygon(c,'#08233027',[x,y],[x+2,y+2],[x-28,y+42])
  }
  for(const x of [32,473,551,982]){
    for(const y of [28,472]){
      c.fillStyle='#13202a';c.beginPath();c.arc(x,y,8,0,tau);c.fill()
      c.fillStyle='#a1bbaa';c.fillRect(x-4,y-4,9,6)
    }
  }
  const b=new Batch()
  for(const s of sides){
    const x=s*(s===-1?3.285:3.673),y=s===-1?2.283:1.923,z=-4.557
    motion.lamp(x,y,z+.118,.589,.532,s===-1?'#bce760':'#ffa133',.278)
    g.box(x,y,z,1.146,1.328,.207,ink,teal,cold)
    g.box(x,y+.638,z+.031,1.238,.073,.331,teal,aqua,indigo)
    g.box(x,y-.638,z+.031,1.238,.073,.331,indigo,teal,ink)
    for(const n of sides){
      const px=x+n*.411
      g.pipe([px,-.244,z-.094],[px,4.631,z-.094],.067,pipeColors)
      g.box(px,.75,z-.083,.186,.238,.179,indigo,teal,cold)
      g.face(px,.75,z+.018,.158,.037,gold)
    }
    const u=s===-1?0:.5
    b.quad([x-.534,y-.579,z+.11],[x+.534,y-.579,z+.11],[x+.534,y+.579,z+.11],[x-.534,y+.579,z+.11],'#ffffff','#ffffff',u,0,u+.5,1)
    g.face(x,y+.601,z+.151,.734,.039,'#edffd5')
    halos.add(x,y+.596,z+.177,1.514,.489,s===-1?'#73d34f':'#e2af4a')
  }
  b.build(root,'Quai de filtration',texture(c))
}
function apron({g,shine:halos,motion}:Built) {
  const z=-3.172
  const dark='#142537',rim='#76a284'
  g.box(0,.068,z,33,.166,.35,ink,teal,indigo)
  g.box(0,.164,z,33,.051,.281,dark,shine,indigo)
  for(let i=-10;i<=10;i++) {
    const x=i*.992
    g.box(x,.328,z,.113,.681,.129,dark,rim,indigo)
    g.box(x,.66,z,.151,.078,.164,bronze,gold,cold)
    g.box(x+.499,.66,z,.93,.068,.094,bronze,gold,dark)
    if(Math.abs(x)<6.31){
      g.face(x,.661,z+.086,.106,.074,ink)
      g.circle(x,.661,z+.095,.023,rim,6)
      g.face(x+.499,.688,z+.049,.903,.012,'#ffb554')
      g.face(x,.513,z+.069,.092,.032,teal)
      g.face(x,.291,z+.069,.094,.058,teal)
    }
    g.box(x+.499,.398,z,.93,.046,.069,teal,shine,dark)
    g.box(x,.118,z+.151,.163,.228,.076,indigo,teal,cold)
    if(i%2===0) {
      g.face(x,.118,z+.196,.117,.094,lime)
      halos.add(x,.127,z+.226,1,.54,'#8bd64a')
      if(Math.abs(x)<8)motion.lamp(x,.127,z+.226,.224,.128,'#beff65',.457)
    }
  }
}
export function dock(b:Built) {
  turbine(b);infrastructure(b);signs(b);apron(b);crew(b);valves(b)
}
