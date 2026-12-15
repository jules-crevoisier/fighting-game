import {Batch,type Built,type P,sides,tau,cos,sin,pi,porticoX} from './stage-kit'

// Local coordinate side set. Facing transversely down the arena allows the
// camera to seek profiles and three-quarter views without finding a set edge.
type Side = {
  s:number
  b:Built
  box:(x:number,y:number,z:number,w:number,h:number,d:number,front:string,top?:string,side?:string)=>void
  beam:(a:P,b:P,w:number,col:string)=>void
  face:(x:number,y:number,z:number,w:number,h:number,col:string)=>void
  post:(a:P,b:P,w:number,cols:string[])=>void
  light:(x:number,y:number,z:number,w:number,h:number,col:string)=>void
  disk:(x:number,y:number,z:number,r:number,col:string,n?:number)=>void
}
function facing(b:Built,s:number):Side {
  const {g,shine}=b
  // Laisser libre la diagonale caméra → masque pour les prises à 47°.
  function move([x,y,z]:P):P{return [s*(porticoX-z),y,s*x]}
  function rect(target:Batch,x:number,y:number,z:number,w:number,h:number,col:string){
    target.quad(move([x-w/2,y-h/2,z]),move([x+w/2,y-h/2,z]),move([x+w/2,y+h/2,z]),move([x-w/2,y+h/2,z]),col)
  }
  return {
    s,b,
    box:(x,y,z,w,h,d,f,t=f,l=f)=>g.box(...move([x,y,z]),d,h,w,l,t,f),
    face:(...params)=>rect(g,...params),
    light:(...params)=>rect(shine,...params),
    beam:(a,c,w,col)=>{
      const ax=a[0],ay=a[1],bx=c[0],by=c[1],len=Math.hypot(ax-bx,ay-by)||1,dx=(by-ay)*w*.5/len,dy=(ax-bx)*w*.5/len
      g.quad(move([ax+dx,ay+dy,a[2]]),move([bx+dx,by+dy,c[2]]),move([bx-dx,by-dy,c[2]]),move([ax-dx,ay-dy,a[2]]),col)
    },
    post:(a,c,w,cols)=>g.pipe(move(a),move(c),w,cols),
    disk:(x,y,z,r,col,n=12)=>{
      const at=(i:number):P=>move([x+r*cos(i*tau/n),y+r*sin(i*tau/n),z])
      for(let j=0;j<n;j++)g.tri(move([x,y,z]),at(j),at(j+1),col)
    }
  }
}
function terminal({s,b,box,beam,face,post,light,disk}:Side) {
  const dark='#1a182d',shade='#332341',rust='#a7435b',pale='#f59973',electric='#ffce69'
  // Road ends, steel arch and service barriers.
  for(let j=0;j<3;j++){
    const z=-3.722*j
    for(const n of sides){
      const x=n*2.761
      box(x,2.218,z,.434,4.412,.593,shade,rust,dark)
      box(x,.444,z,.703,.913,.771,dark,rust,shade)
      box(x,2.274,z+.319,.174,3.211,.113,rust,pale,shade)
      box(x,3.996,z,.633,.313,.807,dark,rust,shade)
      beam([x,3.032,z+.159],[x-n*1.21,4.139,z+.153],.23,shade)
      beam([x,3.147,z+.164],[x-n*1.21,4.244,z+.164],.039,rust)
      for(const y of [.873,2.981]){
        box(x,y,z,.529,.19,.724,shade,rust,dark)
        face(x,y+.059,z+.37,.513,.023,pale)
        for(const a of sides)face(x+.178*a,y-.02,z+.38,.051,.056,rust)
      }
      if(j===1){
        box(x,1.929,z+.371,.389,1.72,.094,dark,rust,shade)
        face(x,1.924,z+.425,.239,1.588,rust)
        for(let l=0;l<4;l++){
          const y=1.354+.348*l
          for(const d of sides)beam([x+.081*d,y-.056,z+.432],[x,y+.071,z+.432],.052,pale)
        }
      }
      if(j!==0)continue
      for(let i=0;i<5;i++){
        face(x,.167+i*.14,z+.391,.483,.077,pale)
        face(x,.167+i*.14,z+.403,.378,.087,dark)
      }
      post([x,.813,z+.421],[x,2.063,z+.421],.045,[shade,rust,shade,dark])
      box(x,1.914,z+.521,.456,.801,.263,dark,shade,shade)
      for(let i=0;i<3;i++){
        box(x,1.774+.25*i,z+.632,.396,.039,.266,shade,rust,dark)
        disk(x,1.659+.25*i,z+.665,.097,i===2?'#ff3e42':'#73213b')
        disk(x-.013,1.678+.25*i,z+.674,.057,i===2?'#ffdf95':'#923444',8)
      }
      light(x,2.159,z+.689,.78,.78,'#fe4723')
    }
    box(0,4.394,z,5.84,.438,.583,shade,rust,dark)
    box(0,4.444,z+.314,6.095,.071,.074,rust,pale,dark)
    box(0,4.213,z+.267,5.361,.07,.131,dark,rust,shade)
    for(const x of [-1.22,0,1.22]) {
      box(x,4.104,z+.211,.899,.177,.339,dark,shade,shade)
      face(x,4.053,z+.396,.818,.071,electric)
    }
  }
  for(const x of [-1.614,0,1.614]){
    box(x,.338,.194,1.546,.66,.54,shade,rust,dark)
    box(x,.667,.199,1.548,.104,.417,dark,pale,shade)
    box(x,.113,.231,1.613,.206,.746,dark,rust,dark)
    face(x,.381,.472,1.422,.24,electric)
    for(let i=0;i<6;i++)beam([x-.673+i*.227,.257,.484],[x-.561+i*.227,.51,.484],.108,dark)
    face(x,.532,.477,1.419,.027,pale)
    face(x,.668,.419,1.284,.048,rust)
    for(const n of sides){
      box(x+n*.737,.423,.411,.059,.43,.192,dark,rust,shade)
      disk(x+n*.737,.559,.519,.019,pale,6)
      box(x+n*.479,.156,.521,.164,.143,.193,dark,rust,shade)
      face(x+n*.479,.153,.631,.118,.043,electric)
    }
  }
  // Portique de la gare, tableau fléché et feux de position.
  const end=-7.262
  for(const n of sides){
    box(n*.863,3.427,end,.052,1.767,.087,shade,rust,dark)
    box(n*1.63,1.052,end,.827,2.145,.788,shade,rust,dark)
    box(n*1.63,2.113,end,1.032,.182,1.014,dark,pale,shade)
    face(n*1.63,1.473,end+.408,.539,.529,dark)
    face(n*1.63,1.473,end+.415,.457,.372,rust)
    for(let i=0;i<4;i++)face(n*1.63,.982-.132*i,end+.416,.542,.062,dark)
    face(n*1.63,1.899,end+.413,.639,.081,electric)
    beam([n*1.174,1.808,end+.446],[n*1.128,.128,end+.446],.062,dark)
  }
  box(0,2.695,end,2.273,.766,.234,dark,rust,shade)
  face(0,2.695,end+.126,2.117,.636,rust)
  face(0,2.695,end+.143,2.057,.581,shade)
  disk(-.646*s,2.695,end+.151,.229,electric,12)
  disk(-.646*s,2.695,end+.157,.172,dark,12)
  face(-.646*s,2.695,end+.164,.185,.054,electric)
  for(let i=0;i<4;i++){
    const x=(-.223+i*.254)*s
    for(const n of sides)beam([x,2.695+n*.174,end+.155],[x+.129*s,2.695,end+.155],.084,i<1?rust:electric)
  }
  light(0,2.681,end+.193,3.165,1.721,'#c84d38')
  for(const n of sides){
    const x=1.896*n
    post([x,.607,.221],[x,1.166,.221],.046,[rust,pale,shade,dark])
    box(x,1.197,.23,.234,.231,.261,dark,rust,shade)
    disk(x,1.215,.369,.086,'#ffe491')
    light(x,1.216,.384,.625,.571,'#ff9941')
  }
  // Pole line on the street below.
  for(let k=0;k<4;k++){
    const x=(7.583+3.701*k)*s
    b.g.box(x,.436,-4.573,.085,5.514,.116,dark,shade,rust)
    b.g.box(x,3.214,-4.573,.972,.068,.119,dark,rust,shade)
    for(let i=0;i<3;i++)b.g.cable([x+.224*i,3.265,-4.517],[x+3.701*s+.224*i,3.265,-4.517],.328+.139*i,.014,dark,8)
  }
}
function shrine({s,b,box,face,beam,light,post,disk}:Side){
  const dark='#131735',violet='#342764',red='#ae2c61',berry='#912759',coral='#f56391',yellow='#ffb468',cyan='#79fafa'
  for(let j=0;j<3;j++){
    const z=-2.461*j
    for(const n of sides){
      const x=2.354*n
      box(x,2.01,z,.348,4.163,.467,red,coral,berry)
      box(x,.416,z,.688,.821,.674,dark,violet,berry)
      box(x,.777,z,.789,.122,.782,violet,cyan,red)
      box(x,3.751,z,.693,.257,.656,red,coral,berry)
      for(let i=0;i<3;i++) {
        const y=.995+i*1.111
        box(x,y,z,.462,.093,.552,dark,coral,violet)
        face(x,y+.017,z+.282,.47,.02,cyan)
      }
      box(x,2.991,z,.431,.106,.544,dark,coral,violet)
      box(x-n*.548,3.444,z,.163,.149,.531,dark,red,violet)
      beam([x,2.992,z+.253],[x-.564*n,3.448,z+.253],.103,violet)
      beam([x,2.975,z+.272],[x-.559*n,3.431,z+.272],.021,yellow)
      if(j!==0)continue
      box(x,1.967,z+.248,.259,1.412,.048,dark,berry,violet)
      face(x,1.967,z+.279,.199,1.323,violet)
      for(const k of [-1,0,1]){
        disk(x,1.947+k*.368,z+.291,.107,yellow,4)
        disk(x,1.947+k*.368,z+.298,.084,dark,4)
        disk(x,1.947+k*.368,z+.301,.04,cyan,4)
      }
      box(x,.445,z+.34,.541,.488,.067,dark,violet,berry)
      face(x,.444,z+.383,.451,.387,berry)
      disk(x,.436,z+.393,.156,yellow,4)
      disk(x,.436,z+.402,.124,violet,4)
      for(const n of sides)face(x+n*.221,.457,z+.386,.019,.317,coral)
      for(let i=0;i<2;i++){
        const xx=x-n*(.433+i*.472),y=2.343+.496*i
        box(xx,(y+3.475)*.5,z+.197,.028,3.475-y,.029,dark,red,violet)
        post([xx,y-.263,z+.235],[xx,y+.263,z+.235],.16,[red,coral,'#f77c5d',yellow,'#f77c5d',coral,red,berry])
        for(const m of sides){
          box(xx,y+.268*m,z+.247,.314,.048,.329,dark,red,violet)
          post([xx,y+.243*m,z+.235],[xx,y+.207*m,z+.235],.163,[violet,red,coral,red,berry,violet])
        }
        for(let l=-2;l<=2;l++){
          const a:[number,number,number]=[xx,y+l*.071,z+.235]
          post(a,[xx,a[1]+.01,a[2]],.169,[red,coral,red,berry])
        }
        box(xx,y-.351,z+.249,.016,.176,.019,yellow,red,coral)
        disk(xx,y-.432,z+.246,.045,yellow,4)
        light(xx,y,z+.426,.937,.94,'#ff4834')
      }
    }
    box(0,3.5,z,5.802,.211,.413,red,coral,berry)
    box(0,3.413,z,5.949,.069,.481,violet,coral,dark)
    face(0,3.552,z+.218,5.753,.033,coral)
    for(const n of sides){
      box(n*2.355,3.86,z,.483,.077,.69,dark,yellow,violet)
      box(n*2.355,3.621,z,.624,.09,.718,violet,yellow,dark)
    }
    box(0,4.003,z,6.817,.276,.596,red,coral,dark)
    box(0,4.2,z,7.2,.173,.734,dark,violet,violet)
    face(0,4.175,z+.378,6.992,.027,cyan)
  }
  // Lacquered shutters, geometric bronze crest and threshold.
  box(0,1.796,-5.015,6.442,3.751,.347,violet,red,dark)
  for(const s1 of sides){
    box(1.11*s1,1.624,-4.765,2.156,3.24,.146,berry,red,violet)
    for(let k=0;k<4;k++)box((.174+k*.493)*s1,1.624,-4.672,.092,3.26,.084,red,coral,violet)
    for(const y of [1.046,2.706,3.171]){
      face(1.11*s1,y,-4.622,2.133,.096,dark)
      face(1.11*s1,y+.032,-4.611,2.133,.022,yellow)
      for(let j=0;j<4;j++)disk((.174+j*.493)*s1,y,-4.598,.041,coral,4)
    }
    box(1.44*s1,1.841,-4.621,.349,.951,.088,dark,yellow,violet)
    for(let i=-1;i<=1;i++)disk(1.44*s1,1.841+i*.256,-4.569,.077,yellow,4)
  }
  disk(0,1.677,-4.524,.877,dark,8);disk(0,1.677,-4.502,.786,yellow,8)
  disk(0,1.677,-4.48,.718,violet,8);disk(0,1.677,-4.457,.522,cyan,4)
  disk(0,1.677,-4.446,.461,dark,4)
  for(let k=0;k<8;k++){
    const a=pi*(k+.5)/4
    disk(.615*cos(a),1.677+.615*sin(a),-4.425,.054,yellow,4)
  }
  for(const n of sides){
    beam([0,1.392,-4.432],[.296*n,1.746,-4.432],.074,yellow)
    beam([.067*n,1.721,-4.432],[.203*n,1.808,-4.432],.055,cyan)
    beam([.292*n,1.722,-4.432],[.293*n,1.999,-4.432],.069,yellow)
    beam([.293*n,1.999,-4.432],[.103*n,1.832,-4.432],.057,yellow)
  }
  disk(0,1.529,-4.427,.053,cyan,4)
  light(0,1.677,-4.413,1.913,1.659,'#2484b4')
  for(let i=0;i<5;i++){
    box(0,.075+i*.147,-.228-.362*i,4.344,.153,.416,violet,'#555197',dark)
    face(0,.135+i*.147,-.011-.362*i,4.306,.014,i===4?cyan:'#7875bc')
  }
  for(let j=0;j<5;j++){
    const x=(6.3+2.559*j)*s
    b.g.box(x,1.42,-5.57,.319,3.018,.478,berry,coral,violet)
    b.g.box(x,2.991,-5.57,2.602,.299,.677,berry,coral,violet)
    b.g.box(x,3.183,-5.57,2.602,.171,.798,dark,'#4c468a',violet)
  }
}
function mechanical({box,beam,face,light,post,disk}:Side) {
  const deep='#121e2c',base='#1d3b4b',cold='#355b69',silver='#6b9993',yellow='#e5b342',signal='#cafd78'
  const pipe=[base,cold,silver,'#4f8190',cold,base,deep,base]
  box(0,2.496,-.526,7.723,5.128,.877,base,cold,deep)
  box(0,2.252,-.092,4.459,4.398,.198,deep,base,base)
  // Les grands angles découvrent la face de service de la porte.
  for(let j=-2;j<=2;j++){
    const x=1.465*j
    face(x,2.49,-.973,1.336,4.821,deep)
    face(x,2.419,-.994,1.236,4.535,base)
    for(let i=0;i<6;i++)face(x,1.421+.174*i,-1.017,.917,.078,deep)
    face(x,3.98,-1.022,.789,.05,cold)
    face(x,.454,-1.022,.724,.045,j%2?cold:yellow)
    box(x+.692,2.496,-1.045,.098,5.081,.162,cold,base,deep)
  }
  for(const s of sides){
    box(3.88*s,2.474,-.549,.089,4.969,.602,deep,cold,base)
    for(let i=0;i<=6;i++)box(3.94*s,.346+i*.708,-.547,.083,.086,.687,base,cold,deep)
    box(3.946*s,3.349,-.547,.057,.679,.069,signal,silver,signal)
  }
  for(const s of sides){
    box(1.009*s,1.875,.082,1.928,3.689,.147,cold,silver,base)
    for(let j=0;j<9;j++){
      const y=.295+j*.395
      box(1.01*s,y,.197,1.864,.342,.143,base,cold,deep)
      face(1.01*s,y+.109,.277,1.764,.031,cold)
      face(1.01*s,y-.126,.277,1.739,.027,deep)
      for(const u of [.173,1.826]){
        disk(u*s,y,.282,.043,deep,8)
        disk(u*s,y,.287,.019,silver,6)
      }
    }
    box(1.791*s,1.896,.319,.127,3.535,.125,deep,cold,base)
    for(let i=0;i<5;i++){
      const y=.411+i*.714
      box(1.791*s,y,.373,.201,.266,.131,cold,silver,base)
      face(1.791*s,y,.447,.116,.169,deep)
      face(1.791*s,y,.455,.079,.049,yellow)
    }
    for(const y of [.689,3.059]){
      box(.894*s,y,.316,1.477,.19,.076,deep,cold,base)
      for(let j=0;j<9;j++){
        const x=(.211+.155*j)*s
        beam([x,y-.061,.358],[x+s*.083,y+.069,.358],.085,j<6?yellow:cold)
      }
    }
    box(1.232*s,1.863,.314,.392,.972,.091,deep,cold,base)
    for(let i=0;i<9;i++){
      const y=1.512+.091*i
      face(1.232*s,y,.364,.286,.043,cold)
      face(1.232*s,y+.023,.366,.256,.013,silver)
    }
    for(let i=0;i<2;i++){
      const x=(2.49+.331*i)*s
      post([x,-.096,.242],[x,4.987,.242],.148,pipe)
      for(let j=0;j<4;j++)post([x,.436+1.182*j,.242],[x,.602+1.182*j,.242],.186,[deep,base,cold,base])
    }
    box(2.289*s,.45,.251,.948,.878,.768,deep,cold,base)
    box(2.289*s,.81,.266,.988,.104,.851,base,silver,deep)
    for(let j=0;j<3;j++)face(2.289*s,.218+.194*j,.641,.679,.069,yellow)
    box(2.188*s,2.181,.244,.421,2.477,.408,deep,cold,base)
    face(2.188*s,2.182,.457,.133,2.291,signal)
    light(2.188*s,2.2,.492,.878,3.4,'#82e857')
  }
  box(0,4.033,.257,5.893,.633,.947,base,cold,deep)
  for(let i=-1;i<=1;i++) {
    box(i*1.38,4.019,.789,1.273,.324,.133,deep,cold,base)
    face(i*1.38,4.033,.868,1.126,.21,'#c9ffdc')
    light(i*1.38,4.049,.896,2,.81,'#7ad997')
  }
  post([0,1.831,.271],[0,1.831,.349],.75,[deep,base,deep,cold])
  disk(0,1.831,.351,.748,deep,20);disk(0,1.831,.366,.701,cold,20)
  disk(0,1.831,.372,.646,yellow,20);disk(0,1.831,.377,.59,deep,20)
  disk(0,1.831,.38,.554,cold,20);disk(0,1.831,.385,.463,base,20)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    const x=.667*cos(a),y=1.831+.667*sin(a)
    disk(x,y,.384,.031,deep,6)
    disk(x,y,.39,.015,silver,6)
  }
  for(let i=0;i<3;i++){
    const angle=tau*i/3-pi/2
    beam([0,1.831,.393],[.591*cos(angle),1.831+.591*sin(angle),.393],.131,deep)
    beam([0,1.852,.403],[.562*cos(angle),1.852+.562*sin(angle),.403],.052,cold)
  }
  disk(0,1.831,.409,.215,deep,12)
  disk(0,1.831,.416,.178,yellow,12)
  disk(0,1.831,.424,.12,base,8)
  disk(0,1.831,.432,.06,silver,6)
}
export function sideSets(b:Built,index:number) {
  for(const s of sides){
    const side=facing(b,s)
    ;[terminal,shrine,mechanical][index](side)
  }
}
