import {type Built,type P,cos,pi,sides,sin,tau} from './stage-kit'

const stone='#262350',cobalt='#47418c',violet='#6657a6',blue='#8086cc',ink='#17193d',
  warm='#d3846d',gold='#ffd589',red='#bc3767',coral='#fb7390',cool='#7cf3ff'

/** Les sentinelles de part et d'autre du diapason sont sculptées à la même
 * échelle que le garde-corps. La crête et la queue restent visibles de côté. */
function guardian({g,shine}:Built,s:number){
  const x=s*1.548,y=.86,z=-7.36
  const p=(u:number,h:number,w:number):P=>[x+s*(u*.946-w*.324),y+h,z+u*.324+w*.946]
  const pipe=(a:P,b:P,w:number,r:number,cols:string[])=>g.pipe(p(...a),p(...b),w,cols,6,r)
  const stoneEdge=[ink,cobalt,blue,violet,cobalt,stone]
  const body=[stone,cobalt,violet,blue,cobalt,stone,ink,stone]
  const coat=(loops:number[][],colors=body)=>{
    let edge:P[]=[]
    for(const [h,b,d,u,w] of loops){
      const ring=Array.from({length:8},(_,j)=>p(u+b*cos((j+.5)*pi*.25),h,w+d*sin((j+.5)*pi*.25)))
      if(edge.length)for(let j=0;j<8;j++){
        const next=(j+1)%8
        g.quad(edge[j],edge[next],ring[next],ring[j],colors[j],colors[next])
      }
      edge=ring
    }
    for(let i=1;i<7;i++)g.tri(edge[0],edge[i],edge[i+1],violet)
  }
  g.box(x,y+.094,z,.793,.239,.785,ink,blue,stone)
  g.box(x,y+.215,z,.647,.195,.699,stone,cobalt,ink)
  g.box(x,y+.337,z,.733,.072,.75,violet,blue,cobalt)
  g.face(x,y+.238,z+.357,.527,.032,warm)
  g.ring(x,y+.205,z+.368,.101,.024,ink,4)
  g.ring(x,y+.205,z+.376,.064,.017,gold,4)
  coat([[.361,.219,.299,.022,-.016],[.496,.273,.252,.02,.025],[.712,.171,.196,0,.063],
    [.908,.18,.173,0,.132],[1.046,.129,.124,0,.144]])
  for(const d of sides){
    pipe([.111*d,.411,.212],[.146*d,.797,.152],.067,.084,stoneEdge)
    pipe([.111*d,.397,.225],[.117*d,.45,.225],.083,.062,stoneEdge)
    g.line(p(.112*d,.468,.282),p(.168*d,.739,.224),.014,blue)
  }
  // Queue et arête saillante de la pierre.
  const tail:P[]=[[.14,.466,-.094],[.358,.535,-.096],[.442,.683,-.025],[.417,.836,.028],[.315,.916,.057],[.282,1.005,.086]]
  const widths=[.103,.137,.112,.103,.057,.006]
  for(let i=0;i<5;i++)pipe(tail[i],tail[i+1],widths[i],widths[i+1],stoneEdge)
  g.line(p(.469,.666,.085),p(.443,.822,.122),.028,warm)
  coat([[.847,.169,.16,0,.125],[.927,.198,.187,0,.116],[.978,.154,.16,0,.121]],
    [red,red,coral,warm,coral,red,ink,red])
  g.tri(p(-.127,.928,.28),p(.127,.928,.28),p(.009,.663,.287),red)
  g.line(p(-.114,.931,.291),p(.012,.684,.3),.018,warm)
  g.line(p(.119,.931,.286),p(.012,.684,.3),.018,coral)
  g.circle(...p(0,.881,.302),.044,gold,6)
  coat([[.975,.13,.144,0,.142],[1.08,.208,.212,0,.156],[1.207,.185,.171,0,.142],[1.243,.096,.112,0,.13]])
  for(const d of sides){
    const a=p(.061*d,1.182,.243),b=p(.224*d,1.118,.163)
    const tip=p(.213*d,1.447,.122),c=p(.115*d,1.16,.024)
    g.tri(a,b,tip,stone)
    g.tri(a,c,tip,blue)
    g.tri(b,c,tip,cobalt)
    g.tri(p(.111*d,1.21,.231),p(.181*d,1.187,.19),p(.201*d,1.369,.162),warm)
    g.tri(p(.192*d,1.107,.194),p(.271*d,1.049,.135),p(.122*d,.978,.224),violet)
    g.tri(p(.057*d,1.083,.351),p(.169*d,1.171,.284),p(.127*d,1.094,.33),ink)
    g.line(p(.069*d,1.092,.361),p(.134*d,1.126,.336),.022,cool)
    g.tri(p(.145*d,1.102,.324),p(0,1.109,.39),p(0,.996,.449),cobalt)
    g.tri(p(.161*d,1.093,.326),p(.058*d,1.021,.336),p(0,.996,.449),stone)
    g.line(p(.177*d,1.067,.299),p(.085*d,1.031,.361),.014,gold)
  }
  g.tri(p(-.052,1.025,.445),p(.052,1.025,.445),p(0,.955,.416),ink)
  g.line(p(0,1.146,.355),p(0,1.207,.331),.027,gold)
  shine.add(...p(0,1.107,.461),.695,.43,'#42b5e8')
}

function processional({g}:Built){
  // L'axe de pierre suit réellement le dénivelé des onze marches.
  for(let i=0;i<11;i++){
    const y=.038+i*.089,z=-3.672-i*.439
    const width=1.375-.033*i
    g.quad([-width,y,z+.218],[width,y,z+.218],[width-.033,y,z-.218],[-width+.033,y,z-.218],'#3e377a')
    g.face(0,y-.034,z+.232,width*2,.063,'#221d52')
    for(const s of sides){
      const x=s*width
      g.quad([x-.017,y+.003,z+.218],[x+.017,y+.003,z+.218],
        [x-s*.033+.017,y+.003,z-.218],[x-s*.033-.017,y+.003,z-.218],i%3?warm:gold)
      g.face(x,y-.033,z+.246,.039,.079,warm)
      g.face(x+s*.241,y-.042,z+.246,.095,.013,blue)
      for(let j=1;j<=6;j++){
        const u=(j*1.687+i%2*.844)*s
        g.face(u,y-.037,z+.235,.017,.089,ink)
        if((j+i)%2===0)g.face(u+.19,y-.037,z+.235,.318,.016,stone)
      }
    }
  }
  for(const [y,h,r] of [[1.117,.123,1.102],[1.191,.094,.92],[1.255,.067,.841],[1.302,.041,.777]]){
    g.pipe([0,y-h*.5,-8.408],[0,y+h*.5,-8.408],r,[stone,cobalt,violet,cobalt,stone,cobalt,stone,ink],8,r-.025)
    g.pipe([0,y+h*.5,-8.408],[0,y+h*.5+.016,-8.408],r,[cool,gold,warm,cobalt,warm,violet,cobalt,blue],8,r-.031)
  }
  for(let j=0;j<12;j++){
    const x=.72*sin(tau*j/12),z=-8.418+.72*cos(tau*j/12)
    g.box(x,1.307,z,.057,.133,.062,violet,gold,stone)
    g.face(x,1.357,z+.037,.026,.041,cool)
  }
}

function joinery({g}:Built){
  const z=-5.18
  for(const s of sides){
    const x=3.36*s
    for(const h of [.712,2.77,3.291,3.599]){
      g.pipe([x,h-.023,z],[x,h+.023,z],.267,[ink,warm,gold,warm,red,ink,stone,ink],8)
      for(const d of sides)g.circle(x+d*.199,h,z+.19,.026,gold,6)
    }
    g.box(x,.314,z+.382,.556,.412,.042,stone,violet,ink)
    g.face(x,.314,z+.409,.492,.335,ink)
    g.ring(x,.313,z+.421,.126,.024,warm,4)
    g.circle(x,.313,z+.433,.041,cool,4)
    // Têtes de poutres et sous-face du portique.
    for(let i=0;i<4;i++){
      const u=x+s*(i*.279-.411)
      g.box(u,3.582,z,.207,.142,.736,stone,red,ink)
      g.face(u,3.592,z+.379,.144,.034,warm)
    }
    for(let i=0;i<7;i++){
      const u=s*(.267+i*.448)
      g.box(u,3.846,z-.128,.146,.094,.873,ink,warm,stone)
      g.face(u,3.846,z+.316,.094,.062,warm)
    }
    g.box(x,3.863,z+.263,.691,.299,.177,ink,cobalt,stone)
    for(const d of sides)g.face(x+d*.245,3.861,z+.358,.041,.231,warm)
    g.ring(x,3.86,z+.359,.123,.021,gold,8)
    g.ring(x,3.86,z+.363,.076,.025,cool,4)
    for(let i=0;i<6;i++){
      const u=s*(2.226+i*.976)
      g.box(u,.17,-3.04,.179,.324,.179,stone,violet,ink)
      g.face(u,.24,-2.945,.106,.022,warm)
      g.circle(u,.147,-2.943,.031,warm,6)
      g.face(u,.442,-2.953,.036,.113,coral)
    }
  }
}

export function shrineDetails(b:Built){
  processional(b)
  joinery(b)
  for(const s of sides)guardian(b,s)
}
