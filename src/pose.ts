import {type P, sin,cos,pi,mix,clamp} from './mesh'

// Les mains sont relatives au bassin, les pieds au sol. Le côté proche est
// d'indice 0. La pose entière est réfléchie pour le combattant orienté vers -X.
export type Pose={
  hip:P,body:P,head:P,far:P,near:P,fl:P,nl:P,fp:P,np:P,ft:P,nt:P,
  fr:P,nr:P,waist:number,tilt:number,fk:P,nk:P,
  /** 0 pour les doigts détendus, 1 pour les poings serrés. */
  grip:number
  /** Rotation de l'ensemble du corps autour de la verticale du bassin. */
  turn?:number
}
// Après le franchissement, la racine change de signe. Dans le nouveau
// repère, échanger aussi les côtés conserve la silhouette et la position
// de chaque main. Il reste à jouer le pivot vers la nouvelle garde.
function oppositePoint([x,y,z]:P):P{return [-x,y,z]}
function oppositeAngles([x,y,z]:P):P{return [x,-y,-z]}
export function oppositePose(p:Pose):Pose{
  return {
    hip:oppositePoint(p.hip),body:oppositeAngles(p.body),head:oppositeAngles(p.head),
    near:oppositePoint(p.far),far:oppositePoint(p.near),
    np:oppositePoint(p.fp),fp:oppositePoint(p.np),
    nr:oppositeAngles(p.fr),fr:oppositeAngles(p.nr),
    nl:oppositePoint(p.fl),fl:oppositePoint(p.nl),
    nk:oppositePoint(p.fk),fk:oppositePoint(p.nk),
    nt:oppositeAngles(p.ft),ft:oppositeAngles(p.nt),
    waist:-p.waist,tilt:-p.tilt,grip:p.grip,turn:p.turn?-p.turn:0
  }
}
// En garde, les quatre combattants gardent leurs semelles au sol. Le poids
// se transfère entre les appuis, puis les épaules et les gants suivent.
export function ready(t:number,id:number):Pose{
  const tempo=[3.35,2.38,4.96,2.59][id]
  const angle=t*tempo+id, swing=sin(angle),breath=cos(angle),follow=sin(angle-.53)
  const accent=Math.max(0,cos(angle*.53-.72))**4
  const p:Pose={
    hip:[-.056+.042*swing-.041*accent,1.005+.027*breath-.025*accent,.019*follow],
    body:[.059+.012*follow,.74+.048*swing+.094*accent,-.162+.026*swing-.057*accent],
    head:[.071+.009*follow,1.002+.027*follow,-.047+.017*breath-.054*accent],
    far:[.762+.058*breath-.126*accent,.583+.045*follow+.075*accent,-.131],near:[.314+.04*follow,.477-.036*breath+.031*accent,.36],
    fl:[.51,.141,-.19],nl:[-.537,.141,.174],fp:[.32,-1,-.28],np:[-.36,-1,.49],
    ft:[0,1.36,0],nt:[0,.51,0],fr:[0,0,.19],nr:[-.036,.07,-.143],
    waist:.776+.038*follow,tilt:.015*breath,fk:[.985,.025,-.256],nk:[.57,.025,.79],grip:.959+.028*swing
  }
  if(id===1){
    p.hip=[-.082+.053*follow,.93+.034*breath,-.025*swing]
    p.body=[.194+.037*breath,.762+.078*follow,-.291-.052*follow+.077*accent]
    p.head=[.11+.024*breath,1.009+.038*follow,-.086-.021*follow]
    p.far=[.853+.038*swing,.406+.064*follow,-.221]
    p.near=[.105+.064*follow-.073*accent,.235-.058*breath-.092*accent,.601]
    p.np=[-.691,-.477,.59]
    p.fp=[.21,-.815,-.585]
    p.nl=[-.611,.141,.192]
    p.fl=[.518,.141,-.227]
    p.waist=.752+.052*swing
    p.grip=.814+.098*swing-.372*accent
  }
  if(id===2){
    const bounce=.057*breath+.012*cos(angle*2)
    p.hip=[-.034+.042*swing,1.021+bounce,.023*swing]
    p.body=[.087+.028*swing,.452+.076*swing-.147*accent,-.067+.043*breath]
    p.head=[.084-.017*follow,.896+.043*follow,-.018-.046*breath+.041*accent]
    p.far=[.828+.057*follow+.066*accent,.484+.058*breath+.134*accent,-.222]
    p.near=[.282+.044*swing,.62-.053*follow,.466]
    p.np=[-.49,-.953,.284]
    p.fp=[.339,-.875,-.492]
    p.fl=[.453,.141,-.178]
    p.nl=[-.45,.141,.194]
    p.waist=.673+.051*follow
    p.nt=[0,.288,0]
    p.fr=[.077,-.13-.49*accent,.251+.123*accent]
    p.grip=.763+.129*follow-.41*accent
  }
  if(id===3){
    p.hip=[-.111+.054*swing,.864+.031*breath-.046*accent,.022*follow]
    p.body=[.189+.036*swing,.598+.073*follow+.102*accent,-.216+.034*breath-.045*accent]
    p.head=[.109-.019*follow,1.049+.032*follow,-.081+.028*breath]
    p.near=[-.12+.054*follow-.097*accent,.285-.044*breath+.132*accent,.561]
    p.far=[.872+.058*breath,.472+.049*swing-.081*accent,-.135]
    p.fp=[.256,-.869,-.584]
    p.np=[-.78,-.503,.49]
    p.fl=[.607,.141,-.249]
    p.nl=[-.644,.141,.239]
    p.nt=[0,.164,0]
    p.ft=[0,1.266,0]
    p.waist=.564+.035*swing
    p.nk=[.212,.01,.944]
    p.fk=[.93,.017,-.18]
    p.grip=.939+.049*breath
  }
  return p
}
// Présentation de la sélection. Les accents plus rares sont décalés du
// souffle pour que le même personnage ne rejoue pas un simple balancement.
export function display(t:number,id:number):Pose{
  const tempo=[2.09,1.52,2.83,1.84][id]
  const a=sin(t*tempo),b=cos(t*tempo)
  const beat=Math.max(0,cos(2*pi*(t/(5.17+.52*id)-.37)))**6
  const p=ready(t,id)
  p.hip=[-.026+.013*a,1.126+.012*b,0]
  p.body=[-.015+.017*b,.521+.031*a-.069*beat,-.059+.013*a]
  p.head=[.093+.017*a+.049*beat,.343+.073*sin(t*.71)-.085*beat,-.084+.031*b]
  p.near=[.052+.034*b+.211*beat,.203+.014*a+.136*beat,.422+.055*beat]
  p.far=[.568+.019*b-.069*beat,.728+.022*a-.075*beat,.297]
  p.fl=[.345,.141,-.116]
  p.nl=[-.32,.141,.127]
  p.fp=[.3,-1,-.58]
  p.np=[-.28,-1,.51]
  p.waist=.48+.025*a
  p.tilt=.023*b
  p.ft=[0,1.03,0]
  p.nt=[0,.03,0]
  p.nk=[.142,.022,.986]
  p.fk=[.794,.019,.607]
  p.grip=.935+.052*beat
  if(id===1){
    p.hip=[-.028+.018*a,1.174+.008*b-.019*beat,0]
    p.head=[.063+.022*a-.116*beat,.484+.068*b-.115*beat,.031-.063*beat]
    p.body=[.052+.027*a-.066*beat,.282+.027*b,.005+.022*b]
    p.near=[-.407-.053*beat,-.129+.023*b+.099*beat,.345+.036*a]
    p.far=[.557+.051*beat,-.098+.019*a+.142*beat,.215+.024*b]
    p.np=[-.729,-.49,.126]
    p.fp=[.485,-.54,-.437]
    p.fl=[.302,.141,-.091]
    p.nl=[-.256,.141,.091]
    p.waist=.273+.012*a
    p.ft=[0,.736,0]
    p.nt=[0,-.093,0]
    p.grip=.251+.065*b+.384*beat
  }
  if(id===2){
    p.hip=[.036+.018*a,1.154+.013*b,.009*b]
    p.body=[.046+.019*b,.619+.043*a,.105+.034*b]
    p.head=[.074+.014*a+.066*beat,.316+.091*sin(.89*t),.161+.034*b+.065*beat]
    p.far=[.517+.021*a,-.088+.021*b,.158+.033*beat]
    p.near=[-.456+.019*b-.069*beat,.921+.028*a-.121*beat,.327+.024*a+.113*beat]
    p.np=[-.848,-.267,.373]
    p.fp=[.743,-.632,-.298]
    p.nl=[-.303,.141,.105]
    p.fl=[.206,.141,-.106]
    p.waist=.374-.031*a
    p.tilt=-.075+.013*b
    p.ft=[0,.727,0]
    p.nt=[0,-.168,0]
    p.grip=.238+.032*b+.26*beat
  }
  if(id===3){
    p.hip=[-.034+.017*a,1.076+.013*b-.029*beat,.013]
    p.body=[.019+.019*b-.087*beat,.362+.041*a,.027+.023*b]
    p.near=[.192+.027*a,.603+.014*b+.058*beat,.508]
    p.far=[-.062+.028*b,.287+.018*a,.468+.015*beat]
    p.fp=[.857,-.316,-.395]
    p.np=[-.845,-.386,.374]
    p.head=[.124+.017*a-.121*beat,.337+.072*b-.075*beat,.044+.026*b+.041*beat]
    p.fl=[.454,.141,-.146]
    p.nl=[-.441,.141,.168]
    p.waist=.393+.017*a
    p.ft=[0,.914,0]
    p.nt=[0,-.205,0]
    p.nk=[-.112,.015,.986]
    p.grip=.717+.056*b+.198*beat
  }
  return p
}
export function blend(a:Pose,b:Partial<Pose>,k:number):Pose{
  k=clamp(k)
  const out={...a}
  for(const key in b){
    if(key==='turn')continue
    if(key==='waist'||key==='tilt'||key==='grip'){out[key]=mix(a[key],b[key]!,k);continue}
    const n=key as Exclude<keyof Pose,'waist'|'tilt'|'grip'|'turn'>
    out[n]=a[n].map((x,i)=>mix(x,b[n]![i],k)) as P
  }
  if(a.turn||b.turn){
    const start=a.turn??0,d=(b.turn??0)-start
    out.turn=start+Math.atan2(sin(d),cos(d))*k
  }
  return out
}
