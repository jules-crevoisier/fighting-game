import {type Built,type P,cablePostX,cableStationX,cos,lockerX,lockersOnRoof,parapetX,seed,sides,sin,tau} from './stage-kit'

const frost='#effbff',glaze='#b9daef',ice='#89a8d1',steel='#3e6186',shade='#283f5e',
  ink='#162c48',black='#0c2036',flare='#ff7827',salmon='#ffb665',ember='#bd4632'
const metal=[shade,steel,ice,glaze,steel,shade,ink,shade]

// Des glaçons accrochés aux rebords exposés indiquent le sens du courant.
function rime({g}:Built,x:number,y:number,z:number,n:number,s:number){
  const random=seed(3911+x*1711+z*541)
  for(let i=0;i<n;i++){
    const r=random(.014,.041),depth=random(.037,.193)
    const u=x+random(-.104,.104),v=z+random(-.063,.063)
    g.pipe([u,y,v],[u+.04*depth,y-depth,v],r,[ice,glaze,frost,steel],4,.001)
    x+=.062*s
  }
}

/** La poudrerie s'accumule au pied du garde-corps. Chaque bourrelet est
 * fermé sur le devant et la surface supérieure rejoint une arête éclatée. */
function drifts({g}:Built) {
  const rand=seed(9387)
  const front=(x:number)=>.13+.16*Math.cos(x*3.1)+.065*Math.cos(x*10.4)
  const height=(x:number)=>.063+.029*Math.sin(x*4.6)+.041*Math.sin(x*7.7)
  const snow=(x:number,y:number,z:number,r:number,m:number)=>{
    const y0=y+.014
    const cross=(u:number):[P,P,P,P]=>{
      const a=x+u*r,fac=Math.max(.017,1-Math.abs(u)**1.37)
      const h=fac*(m+height(a))
      return [
        [a,y,z-.32],[a,y0+h,z-.08],[a,y0+h*.7,z+fac*(.11+front(a)*.35)],
        [a,y-.012,z+fac*(.21+front(a)*.68+m*.47)]
      ]
    }
    const n=Math.max(7,Math.floor(13*r))
    let prev=cross(-1)
    for(let i=1;i<=n;i++){
      const next=cross(i/n*2-1)
      g.quad(prev[0],prev[1],next[1],next[0],glaze)
      g.quad(prev[1],prev[2],next[2],next[1],frost)
      g.tri(prev[2],prev[3],next[2],glaze)
      g.tri(next[3],prev[3],next[2],i%3?ice:'#a1c2dc')
      prev=next
    }
  }
  for(let i=-13;i<=13;i++){
    const x=i*.66
    snow(x,.012,-2.889,rand(.37,.84),rand(.044,.144))
    if(i%4===0)snow(x+.314,.009,-2.714,.421,rand(.01,.067))
  }
  for(let i=0;i<137;i++){
    const x=rand(-6,6),z=rand(-2.831,-2.27)
    const w=rand(.015,.1),h=rand(.009,.051)
    g.tri([x-w,0,z],[x,.007+h,z],[x+w,0,z],glaze)
    g.tri([x-w,0,z],[x,.007+h,z],[x+w*.48,.023,z-.038],frost)
  }
  for(const s of sides)snow(s*4.96,.004,-2.12,1.26,.312)
}

function rails({g,shine}:Built) {
  const z=-3.09
  g.box(0,.067,z,18,.153,.44,ink,steel,shade)
  g.box(0,.149,z,18,.061,.421,steel,glaze,shade)
  g.box(0,.593,z,18,.067,.089,flare,salmon,ember)
  g.box(0,.563,z,18,.021,.095,ink,steel,shade)
  g.box(0,.638,z,18,.024,.094,glaze,frost,ice)
  g.box(0,.31,z,18,.026,.041,steel,ice,shade)
  g.box(0,.426,z,18,.022,.041,shade,ice,ink)
  for(let i=-8;i<=7;i++){
    const x=1.124*(i+.5)
    g.box(x,.359,z,.075,.561,.112,shade,steel,ink)
    g.box(x,.597,z,.127,.106,.183,steel,glaze,shade)
    g.box(x,.64,z,.139,.034,.196,glaze,frost,ice)
    g.box(x,.162,z,.196,.231,.467,shade,ice,ink)
    g.face(x,.229,z+.242,.114,.044,'#e1fbff')
    g.face(x,.594,z+.099,.068,.042,'#ffa65d')
    for(let k=0;k<5;k++)g.face(x+.159+k*.199,.582,z+.048,.083,.05,ember)
    if(i%3===0){
      g.box(x,.378,z+.103,.176,.238,.117,ink,steel,shade)
      g.box(x,.412,z+.169,.138,.09,.026,flare,salmon,ember)
      g.face(x,.411,z+.193,.104,.052,'#fff5b5')
      shine.add(x,.413,z+.197,.587,.41,'#ff912a')
    }
  }
}

function winch(b:Built,s:number){
  const {g,shine}=b
  const x=s*4.995,z=-2.284
  // Le pied repose juste en dehors de la distance maximale des personnages.
  g.box(x,.153,z,1.541,.325,1.07,ink,steel,black)
  g.box(x,.333,z,1.497,.114,1.152,steel,ice,shade)
  g.box(x,.509,z,1.262,.327,.973,shade,steel,ink)
  for(const d of sides){
    const px=x+d*.448
    g.box(px,.822,z,.179,.619,.897,ember,salmon,ink)
    g.box(px,.916,z,.243,.139,1.003,flare,salmon,shade)
    g.face(px,.994,z+.464,.074,.074,ink)
    g.box(px,.656,z+.498,.208,.126,.118,shade,ice,ink)
    g.circle(px,.656,z+.565,.044,ice,6)
    g.circle(px,.656,z+.571,.023,steel,6)
    g.box(px,1.049,z+.426,.178,.134,.057,ink,glaze,black)
    g.face(px,1.049,z+.461,.118,.043,'#ffd991')
    g.box(px,1.144,z,.221,.053,.939,glaze,frost,ice)
    g.box(px,.476,z+.571,.18,.184,.076,steel,ice,shade)
    g.circle(px,.483,z+.62,.053,ink,8)
    g.circle(px,.483,z+.632,.029,ice,6)
    const u=px+d*.093
    // Disque de frein, plaques concentriques, capot et vis de flasque.
    for(const [a,end,r,r2,col] of [
      [0,.061,.274,.261,metal],[.061,.063,.261,.219,[steel,shade,ink,shade]],
      [.063,.132,.219,.176,metal],[.132,.135,.176,.136,[black]],
      [.135,.14,.136,.105,[flare,salmon,ember]],[.14,.154,.105,.094,metal],
      [.154,.157,.094,.001,[ink]]
    ] as const){
      g.pipe([u+a*d,.856,z],[u+end*d,.856,z],r,[...col],12,r2)
    }
    for(let i=0;i<8;i++){
      const a=i*tau/8
      g.box(u+.072*d,.856+.237*cos(a),z+.237*sin(a),.041,.033,.036,steel,glaze,ice)
    }
    rime(b,px-.029,1.135,z+.436,3,1)
  }
  // Bobine, collier de serrage et gaine rayée du câble porteur.
  g.pipe([x-.414,.879,z],[x+.414,.879,z],.314,metal,12)
  for(let j=0;j<12;j++){
    const dx=x+(j-6)*.054
    g.pipe([dx,.879,z],[dx+.044,.879,z],.322,[shade,ink,steel,shade,ink,steel],8)
  }
  for(let i=0;i<2;i++){
    const foot=x+s*(i-.5)*.51
    const p=(u:number):P=>[foot+s*u*.36,.993+u,z+.091*u]
    g.pipe(p(0),p(7.43),.068,[ink,shade,steel,ice,steel,shade],6)
    for(let j=0;j<4;j++)g.pipe(p(.186+j*.131),p(.255+j*.131),.079,[ember,flare,salmon,ember],6)
    g.pipe(p(.097),p(.199),.114,metal,8)
    g.pipe(p(.647),p(.797),.101,metal,8)
    g.pipe(p(2.281),p(2.517),.118,metal,8)
  }
  const front=z+.612
  g.face(x,.461,front,1.07,.164,black)
  for(let i=0;i<10;i++){
    const dx=x-.49+i*.1
    g.quad([dx,.39,front+.011],[dx+.056,.39,front+.011],[dx+.112,.535,front+.011],[dx+.056,.535,front+.011],flare)
  }
  g.box(x,.148,z+.456,.536,.184,.259,black,steel,ink)
  for(const a of sides){
    g.box(x+a*.553,.187,z+.524,.23,.164,.071,shade,steel,black)
    for(let j=0;j<3;j++)g.face(x+a*(.493+j*.059),.188,z+.579,.036,.091,ink)
    g.box(x+a*.542,.316,z+.564,.261,.059,.067,ice,frost,steel)
  }
  g.face(x,.156,front,.456,.082,flare)
  g.face(x,.156,front+.011,.374,.043,'#ffd989')
  shine.add(x,.17,front+.013,1.184,.419,'#ff6626')
}

function beacon(b:Built,s:number) {
  const {g,shine,motion}=b
  const x=3.592*s,z=-2.99
  g.box(x,.461,z,.226,.941,.264,shade,steel,ink)
  g.box(x,.187,z,.388,.369,.477,ink,steel,black)
  g.box(x,.301,z,.419,.101,.515,shade,ice,ink)
  for(const a of sides)g.circle(x+a*.112,.312,z+.261,.026,ice,6)
  g.box(x,.576,z,.266,.287,.308,flare,salmon,ember)
  g.face(x,.575,z+.162,.257,.077,frost)
  g.box(x,.921,z,.301,.104,.416,ink,steel,shade)
  g.box(x,.873,z,.332,.036,.436,steel,ice,shade)
  g.box(x,1.092,z,.195,.261,.181,flare,salmon,ember)
  g.face(x,1.091,z+.099,.157,.216,'#ffe899')
  g.face(x,1.116,z+.106,.143,.132,'#fffcea')
  for(const dx of [-.119,.119]){
    g.box(x+dx,1.09,z,.039,.266,.274,shade,steel,ink)
  }
  g.box(x,1.234,z,.364,.074,.356,ink,steel,shade)
  g.box(x,1.286,z,.371,.038,.363,glaze,frost,ice)
  rime(b,x-s*.144,1.281,z+.155,3,s)
  shine.add(x,1.092,z+.178,.981,.981,'#ff6a1a')
  shine.add(x,1.092,z+.181,1.693,.082,'#ff9023')
  motion.lamp(x,1.092,z+.182,.287,.196,'#ff9b43',.64)
  motion.lamp(x+s*1.404,.156,-1.676,.379,.114,'#ff6428',.48)
}

function lockers(b:Built,s:number) {
  const {g,shine}=b
  // Armoires de maintenance orientées vers la piste. La face de service
  // devient visible au mouvement de caméra latéral avant la manche.
  for(const [j,locker] of lockersOnRoof.entries()){
    // Laisser libre la diagonale au-dessus des pieds lors d'un plan au ras
    // du sol en bout de piste. Les deux caissons proches sont en retrait.
    const x=locker.x*s,{z,h}=locker
    g.box(x,h*.5,z,1.038,h,1.239,steel,ice,shade)
    g.box(x,h+.064,z,1.103,.109,1.28,shade,glaze,ink)
    g.box(x,h+.132,z,1.096,.046,1.279,glaze,frost,ice)
    rime(b,x-s*.462,h+.137,z+.617,8,s)
    const front=x-s*.56
    g.box(front,h*.54,z,.218,h*.79,1.094,ink,steel,j%3?steel:ember)
    for(let k=0;k<5;k++){
      const z1=z+(k-2)*.178
      g.box(x-s*.674,h*.536,z1,.052,h*.659,.057,shade,ice,j%3?shade:flare)
    }
    for(const level of [.19,h-.121])g.box(x-s*.617,level,z,.211,.085,1.18,steel,ice,ink)
    for(const d of sides){
      const zz=z+.519*d
      g.box(x-s*.632,h*.5,zz,.173,h,.094,shade,ice,ink)
      g.box(x-s*.699,h-.248,zz,.083,.179,.133,ice,frost,steel)
    }
    g.box(x-s*.718,h*.439,z,.051,.201,.341,shade,ice,ink)
    g.box(x-s*.75,h*.471,z,.042,.044,.209,flare,salmon,'#ffda79')
    // Repères de maintenance de la face avant.
    const f=z+.627
    g.face(x,h*.48,f,.81,h*.717,ink)
    g.face(x,h*.48,f+.005,.746,h*.646,shade)
    for(let i=0;i<5;i++){
      const halt=h*(.287+i*.091)
      g.face(x,halt,f+.011,.631,h*.052,ink)
      g.face(x,halt+.016,f+.018,.622,.017,steel)
    }
    for(const n of sides)for(const y of [.083,h-.083]){
      g.circle(x+n*.404,y,f+.023,.031,ice,6)
    }
    g.face(x,h-.046,f+.013,.361,.056,flare)
  }
  const x=lockerX*s
  const z=-3.291,post=cablePostX*s,support=cableStationX*s
  g.pipe([post,-3,z],[post,4.23,z],.136,metal,8,.121)
  g.box(post,3.98,z,.354,.543,.389,flare,salmon,ember)
  g.box(post,4.251,z,.443,.068,.429,shade,ice,ink)
  g.box(post,4.352,z,.224,.151,.219,'#ff4629','#fff1b1',ember)
  shine.add(post,4.364,z+.177,.991,.862,'#ff3e1a')
  for(let k=0;k<4;k++){
    const height=3.841-.121*k
    g.cable([post,height,z],[support,height-.53,-8.817],.821+.139*k,.026,shade)
  }
  g.pipe([support,-4,-8.817],[support,4.5,-8.817],.204,metal,8,.127)
  g.box(support,3.221,-8.817,.459,.746,.624,steel,ice,shade)
  g.box(support,3.244,-8.817,.521,.183,.66,flare,salmon,ember)
  for(const dz of [1.71,2.669,3.641]){
    g.box(x+s*1.41,.379,dz,.146,.748,.12,ink,glaze,shade)
  }
  g.box(x+s*1.41,.751,2.65,.161,.07,2.84,steel,glaze,flare)
}

// Quand le regard suit le bord de la terrasse, la piste s'arrête sur le
// garde-corps. La toiture plus basse du bâtiment se couvre de neige.
function parapet({g}:Built,s:number){
  const x=s*parapetX
  g.quad([x,-.008,4.55],[x,-.008,-3.45],[x,-2.337,-3.45],[x,-2.337,4.55],steel,ink)
  g.quad([x,-.017,4.55],[s*30,-.017,4.55],[s*30,-2.06,2.65],[x,-2.06,2.65],shade,ink)
  g.quad([x,-2.064,2.65],[s*30,-2.064,2.65],[s*30,-2.064,-3.45],[x,-2.064,-3.45],steel,glaze)
  g.box(x,.249,.563,.216,.513,7.743,shade,ice,steel)
  g.box(x,.52,.563,.281,.079,7.743,glaze,frost,ice)
  g.box(x,.936,.563,.077,.081,7.772,shade,glaze,flare)
  for(let i=0;i<8;i++){
    const z=-3.257+1.092*i
    g.box(x,.733,z,.112,.517,.112,steel,ice,shade)
    if(i%2===0)g.box(x,.91,z,.125,.212,.118,shade,glaze,ember)
  }
  // Sécuriser le retour du garde-corps jusqu'au pilier d'angle.
  g.box(s*9.418,.062,-3.09,1.166,.149,.44,ink,steel,shade)
  g.box(s*9.418,.603,-3.09,1.166,.078,.099,flare,glaze,shade)
}

export function landing(b:Built){
  rails(b)
  drifts(b)
  for(const s of sides){winch(b,s);beacon(b,s);lockers(b,s);parapet(b,s)}
}
