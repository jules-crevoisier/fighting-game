import {Batch,canvas,texture,polygon,seed,sides,text,type Built} from './stage-kit'
import {express,trainX} from './stage-express'
import {district,glyph} from './stage-east'

function skyline(g:Batch) {
  const rand=seed(58217)
  const layers=[
    {z:-26.5,c:'#ad5368',side:'#eb785f',rim:'#ffb16b',dark:'#924961',w:1.55,h:5.7},
    {z:-18,c:'#7d4567',side:'#c45a63',rim:'#fe8461',dark:'#613c60',w:1.23,h:4.7},
    {z:-12.5,c:'#51345b',side:'#943f61',rim:'#f47863',dark:'#442e59',w:.95,h:4}
  ]
  for(let l=0;l<3;l++) {
    const {z,c,side,rim,dark,w,h}=layers[l]
    for(const s of sides){
      let x=0
      while(x<25){
        const w1=rand(.65,1.67)*w,d=rand(.36,1.54),zz=z+rand(-1.3,1.1),f=zz+d*.5
        const rise=Math.min(1,Math.pow(x/(.36*(6.9-z)),1.6)*1.6)
        const y=rand(-1.25,1.2)+rise*rand(h*.35,h*1.35)+(2-l)*.54
        const cx=s*(x+w1*.5)
        g.box(cx,(y-6)*.5,zz,w1,y+6,d,c,rim,side)
        g.face(cx,y-.04,f+.016,w1,.08,rim)
        g.face(cx-s*w1*.46,(y-5)*.5,f+.016,w1*.072,y+5,side)
        if(rand()<.52){
          const n=Math.floor(w1/.23)
          for(let j=0;j<n;j++){
            const px=cx-s*(j*.23-w1*.37)
            g.face(px,y-2.85,f+.022,.106,5.1,dark)
            for(let k=0;k<6;k++){
              const cy=y-.39-k*.53
              if(cy>-.5&&rand()<.33)g.face(px,cy,f+.027,.09,rand(.06,.32),rand()<.2?'#ffba87':rim)
            }
          }
        }else{
          for(let j=0;j<20;j++){
            const cy=y-.19-j*.27
            if(cy<-1)break
            g.face(cx,cy,f+.024,w1*.76,.097,dark)
            if(rand()<.54)g.face(cx+rand(-.18,.18)*w1,cy,f+.03,w1*rand(.12,.33),.067,rand()<.29?'#ffa77c':side)
          }
        }
        if(rand()<.84){
          const a=rand(.13,.75)
          g.box(cx,y+a*.5,zz,w1*.58,a,d*.74,dark,rim,side)
          g.face(cx-s*w1*.14,y+a,f-.08,w1*.23,.1,rim)
          if(rand()<.67)g.face(cx,y+a+.39,zz,.029,.79,dark)
        }
        x+=w1+rand(-.18,.37)
      }
    }
  }
  // La tour du terminus se détache devant la dernière rangée de bureaux.
  const x=4.41,z=-10.301,col='#763d5b',lit='#ff9964'
  for(const s of sides){
    const foot=x+s*.794
    g.line([foot,.27,z],[x+s*.045,4.117,z],.098,col)
    g.line([foot-.027,.27,z+.006],[x+s*.041-.029,4.117,z+.006],.023,lit)
    for(let i=0;i<10;i++){
      const y=.42+i*.35,a=.776-.067*i
      g.line([x+s*a,y,z],[x,y+.269,z],.039,col)
      g.face(x,y,z,a*2,.037,col)
    }
  }
  for(const y of [2.41,3.54]){
    const w=y===2.41?1.033:.678
    g.box(x,y,z+.04,w,.22,.21,col,lit,'#a64462')
    g.face(x,y+.067,z+.154,w,.044,'#ffb070')
    for(let j=-4;j<=4;j++)g.face(x+j*w/9,y-.052,z+.159,.028,.052,lit)
  }
  g.face(x,4.271,z,.052,.751,col)
  g.face(x,4.649,z+.055,.072,.076,'#fff0ab')
}
function elevated(b:Built) {
  const {g,shine}=b
  const dark='#332641',under='#4c3050',edge='#9d4865'
  const z=-8.74
  g.box(0,.177,z,68,.246,.94,dark,edge,under)
  g.face(0,.304,z+.485,68,.046,'#ff9668')
  g.face(0,.187,z+.49,68,.048,edge)
  g.face(0,.074,z+.49,68,.04,under)
  for(let i=-9;i<=9;i++){
    const x=i*3.7+.51
    g.box(x,-1.31,z,.47,2.77,.68,dark,edge,under)
    g.box(x,-.195,z,1.31,.284,1.017,under,edge,dark)
    for(const s of sides)g.line([x+s*.16,-.815,z+.4],[x+s*.885,.046,z+.4],.156,dark)
    g.face(x,.91,z-.49,.062,2.23,under)
    g.face(x,1.987,z-.49,.56,.052,under)
    g.cable([x,1.94,z-.5],[x+3.7,1.94,z-.5],.083,.014,under)
  }
  express(b,z)
  for(const x of [-5.63,5.63]){
    g.box(x,.392,z+.621,.119,1.08,.1,under,edge,dark)
    g.circle(x,.922,z+.677,.105,dark,10)
    g.circle(x,.922,z+.696,.073,'#ffba61',10)
    shine.add(x,.922,z+.704,.76,.76,'#ffa648')
  }
}
function power({g,shine}:Built) {
  const ink='#211c35',rim='#c25560',glint='#ffbb84',col='#392846'
  for(const s of sides) {
    const x=s*(s<0?4.71:5.24),z=-5.23
    g.pipe([x,-1,z],[x,6,z],.113,[col,ink,ink,ink,col,col,ink,ink],8,.095)
    g.face(x-s*.087,2.6,z+.092,.022,6,rim)
    for(let i=0;i<5;i++){
      const y=2.33+i*.399
      g.box(x,y,z,.287,.167,.289,ink,col,col)
      g.face(x,y+.058,z+.153,.276,.018,rim)
    }
    for(const y of [3.454,4.151]){
      g.box(x,y,z,1.724,.08,.173,ink,rim,col)
      for(let j=-2;j<=2;j++){
        const px=x+.322*j
        g.face(px,y+.112,z,.059,.19,ink)
        for(let l=0;l<3;l++)g.face(px,y+.136+.038*l,z+.081,.121,.023,col)
      }
      g.line([x-.583,y,z],[x,y-.45,z],.034,ink)
      g.line([x+.583,y,z],[x,y-.45,z],.034,ink)
    }
    g.box(x+s*.225,2.4,z+.034,.358,.763,.357,ink,rim,col)
    for(let l=0;l<6;l++)g.face(x+s*.224,2.37+l*.043,z+.228,.216,.013,'#774366')
    g.cable([x+s*.231,2.413,z+.25],[x+s*.679,3.376,z+.073],.689,.038,ink)
    g.cable([x+s*.21,2.622,z+.252],[x+s*.531,3.465,z+.073],.467,.023,ink)
    g.box(x-s*.522,2.731,z-.043,1.03,.058,.119,col,glint,ink)
    g.line([x,2.374,z-.038],[x-s*.77,2.726,z-.038],.038,ink)
    g.box(x-s*.93,2.667,z,.53,.116,.283,ink,rim,col)
    g.face(x-s*.932,2.61,z+.122,.402,.043,'#ffdf95')
    shine.add(x-s*.924,2.63,z+.149,1.187,.539,'#ff8339')
    g.box(x+s*8,1.74,z-2.78,1.404,6.99,1.071,col,rim,ink)
    for(let i=0;i<6;i++) {
      const px=x+.093*s*i
      g.cable([px,3.468+i*.171,z],[px+s*8,2.68+i*.126,z-2.69],.61+i*.035,i%2?.022:.033,ink)
    }
  }
  for(let i=0;i<6;i++){
    const n=i%3
    g.cable([-4.72+.24*n,3.676+i*.158,-5.192],[5.22-.33*n,3.76+i*.131,-5.2],
      .424+(i%2)*.193,i===2?.021:.011,i===2?ink:col,28)
  }
}
function railing(scene:Built) {
  const {g,shine,root,motion}=scene
  const ink='#19172c',col='#32243d',rim='#a45361',glowCol='#ffb860',z=-3.025
  g.box(0,.103,z,58,.213,.25,ink,rim,col)
  g.box(0,.24,z,58,.072,.178,col,glowCol,ink)
  g.box(0,.733,z,58,.062,.105,col,'#ff995d',ink)
  for(let j=-24;j<=24;j++){
    const x=j*1.052+.526
    g.box(x,.46,z,.085,.696,.115,ink,rim,col)
    g.box(x,.725,z,.107,.116,.147,col,glowCol,ink)
    g.box(x,.161,z,.159,.248,.291,col,rim,ink)
    g.face(x,.169,z+.152,.095,.037,glowCol)
    for(let i=0;i<4;i++)g.face(x+.526,.351+i*.097,z,.998,.012,'#60324f')
    if(j%3===0) {
      g.face(x,.709,z+.082,.085,.064,'#ffdf8c')
      shine.add(x,.709,z+.107,.6,.35,'#ff833c')
      if(Math.abs(x)<8)motion.lamp(x,.709,z+.082,.189,.114,'#ffc677',.41)
    }
  }
  for(const s of sides){
    const x=3.35*s
    motion.lamp(x,1.128,z-.19,.533,.32,s<0?'#ff8b38':'#ff502f',.36)
    g.box(x,1.052,z-.468,.139,2.252,.132,ink,rim,col)
    g.box(x,1.82,z-.42,.434,.813,.226,ink,rim,col)
    const signal=[]
    for(let i=0;i<3;i++) {
      const y=1.58+i*.245
      g.box(x,y,z-.26,.282,.197,.167,col,ink,ink)
      g.circle(x,y,z-.152,.086,['#263d46','#6d3b3a','#692537'][i],12)
      const hue=['#36fcd1','#ffb222','#ff3926'][i]
      const glass=shine.dimmer(x,y,z-.14,.46,.46,hue)
      const core=shine.dimmer(x,y,z-.133,.215,.215,'#fff6b8')
      const flare=shine.dimmer(x,y,z-.112,.94,.94,hue)
      const ground=motion.lamp(x,y,z-.146,.24,.31,hue,.29)
      signal.push((power:number)=>{
        glass(power*1.76);core(power*1.62);flare(power*.95)
        ground.power=.28*power
      })
    }
    // Deux passages décalés. La couleur se propage de droite à gauche
    // avec la rame, y compris dans les traînées réfléchies sous la rambarde.
    const [green,amber,red]=signal
    scene.updates.push(t=>{
      const dist=Math.abs(trainX(t)-x-8)
      const go=Math.max(0,Math.min(1,(dist-26)*.85))
      const stop=Math.max(0,Math.min(1,(22-dist)*.85))
      const open=motion.relay.level
      green(go+(1-go)*open);amber((1-stop-go)*(1-open));red(stop*(1-open))
    })
    for(let i=0;i<4;i++)g.face(x,.881+i*.13,z-.385,.143,.047,glowCol)
  }
  const c=canvas(1536,512)
  c.fillStyle='#32243f';c.fillRect(0,0,1024,512)
  c.fillStyle='#ffb260';c.fillRect(8,8,498,496)
  c.fillStyle='#32243f';c.fillRect(18,18,478,476)
  text(c,'E',57,53,127,245,'#ffcc7b')
  text(c,'0',201,50,136,253,'#ffcc7b')
  polygon(c,'#ffcc7b',[360,43],[472,167],[360,286],[360,228],[415,167],[360,99])
  text(c,'LIGNE EST',49,352,397,93,'#ffcc7b')
  c.fillStyle='#ef6449';c.fillRect(520,8,496,496)
  glyph(c,'東',569,53,173,205,'#fff1c7');glyph(c,'区',786,53,173,205,'#fff1c7')
  text(c,'ZÉRO',562,329,392,106,'#fff1c7')
  const b=new Batch()
  for(const s of sides){
    const x=3.35*s,y=1.122
    g.box(x,y,z-.255,.89,.53,.095,ink,rim,col)
    const u=s===-1?0:1/3
    b.quad([x-.422,y-.231,z-.199],[x+.422,y-.231,z-.199],[x+.422,y+.231,z-.199],[x-.422,y+.231,z-.199],'#ffffff','#ffffff',u,0,u+1/3,1)
  }
  district(scene,c,b)
  b.build(root,'Balises Est',texture(c))
}
export function viaduct(b:Built){
  skyline(b.g);elevated(b);power(b);railing(b)
}
