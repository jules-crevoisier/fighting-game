import {kataFor,kataPose} from './kata-pose'
import {cast} from './data'
import {variantPose} from './variant-pose'
import {type Action, type FighterState, HZ, move} from './combat'
import {type P, clamp, cos, sin, pi, mix} from './mesh'
import {type Pose, ready, blend} from './pose'

// Les poses sont écrites dans le repère du corps tourné vers +X. L'animation
// suit l'âge du geste et reste donc immobile pendant le gel d'impact du moteur.
type Patch=Partial<Pose>
type Ease='smooth'|'snap'|'drive'|'flow'|'brake'
type Key=[at:number,target:Patch|null,ease?:Ease]
// La même accélération verticale que dans le simulateur, en mètres / s².
const gravity=24.9
const smooth=(a:number)=>a*a*(3-2*a)
const span=(t:number,a:number,b:number)=>clamp((t-a)/(b-a))
function tween(x:number,e:Ease='smooth'){
  switch(e){
    case 'snap':return 1-(1-x)**3
    case 'drive':return x*x*(1.55-.55*x)
    case 'brake':return 1-(1-x)**2
    case 'flow':return x
    default:return smooth(x)
  }
}
// Une clé définit seulement les articulations qui changent. La cible nulle
// referme un mouvement sur la garde propre au personnage.
function play(base:Pose,age:number,keys:Key[]):Pose{
  let from=base,previous=-1
  for(const [at,target,ease] of keys){
    const to=target?{...from,...target}:base
    if(age<=at) return blend(from,to,tween(span(age,previous,at),ease))
    from=to
    previous=at
  }
  return from
}
// Chacune des quatre entrées tient dans le décompte de la manche. Les quinze
// dernières images sont la garde de jeu, dans le même cycle de respiration.
const greetings:Key[][]=[
  [ // Kiba ajuste son gantelet, le verrouille puis engage l'épaule.
    [0,{hip:[-.074,1.091,-.021],body:[.105,.413,-.019],head:[.235,.536,-.204],waist:.438,
      near:[-.156,.238,.451],far:[.523,.567,.251],np:[-.36,-.77,.33],fp:[.62,-.854,-.26],grip:.474}],
    [10,{hip:[-.058,1.068,.011],body:[.158,.512,-.063],head:[.28,.621,-.276],
      near:[.141,.387,.58],far:[.421,.647,.396],grip:.512}],
    [19,{hip:[-.037,1.063,.033],body:[.166,.558,-.092],head:[.244,.633,-.285],
      near:[.249,.536,.542],far:[.354,.627,.424],np:[-.364,-.652,.625],fp:[.615,-.742,-.263],grip:.869},'brake'],
    [25,{body:[.132,.643,-.068],head:[.086,.961,-.115],near:[.243,.558,.531],far:[.359,.674,.412],grip:1},'drive'],
    [31,{hip:[-.132,1.006,.035],body:[.026,.344,.111],head:[.033,1.055,-.036],waist:.595,
      near:[-.48,.241,.494],far:[.811,.621,.097],np:[-.771,-.365,.539],fp:[.497,-.812,-.233]},'snap'],
    [38,{hip:[.038,.935,-.035],body:[.104,.882,-.431],head:[.036,1.088,-.13],waist:.821,
      near:[-.171,.327,.588],far:[.857,.57,-.083],np:[-.691,-.554,.524],grip:.915},'brake'],
    [47,{hip:[.086,.987,-.021],body:[.086,1.059,-.186],head:[.053,1.082,-.087],waist:.909,
      near:[.355,.632,.418],far:[.775,.706,-.094],np:[-.161,-.962,.37],fp:[.314,-.889,-.371]}],
    [59,null,'brake']
  ],
  [ // Smog vérifie le plastron, déploie les bras puis rabat son col.
    [0,{hip:[.017,1.019,.029],body:[.26,.438,-.289],head:[.21,.641,-.272],waist:.409,
      near:[-.344,-.159,.402],far:[.59,.138,.027],np:[-.67,-.272,.57],fp:[.718,-.542,-.323],grip:.212}],
    [10,{hip:[-.052,.997,.06],body:[.301,.628,-.219],head:[.217,.559,-.262],
      near:[-.122,.252,.654],far:[.521,.335,.188],grip:.548}],
    [17,{hip:[-.115,1.018,.007],body:[.087,.362,-.031],head:[.108,.681,-.118],waist:.38,
      near:[.059,.432,.565],far:[.498,.441,.315],np:[-.802,-.333,.41],fp:[.733,-.383,-.273],grip:.986},'drive'],
    [23,{hip:[-.054,1.084,-.014],body:[-.083,.202,.143],head:[-.106,.57,.153],waist:.309,
      near:[-.727,.424,.347],far:[.823,.393,.211],np:[-.724,-.622,.313],fp:[.742,-.599,-.134],grip:.961},'snap'],
    [32,{hip:[-.137,1.102,.003],body:[-.043,.289,.162],head:[-.042,.814,.087],waist:.386,
      near:[-.792,.262,.438],far:[.842,.236,.195],grip:.478},'brake'],
    [40,{hip:[-.126,.973,.024],body:[.169,.712,-.151],head:[.046,1.044,-.074],waist:.592,
      near:[-.259,.579,.647],far:[.617,.46,.159],np:[-.921,-.261,.407],fp:[.715,-.45,-.484],grip:.543}],
    [47,{hip:[.047,.821,.003],body:[.262,.938,-.451],head:[.171,1.043,-.119],waist:.78,
      near:[.109,.145,.565],far:[.831,.283,-.178],grip:.929},'drive'],
    [60,null,'brake']
  ],
  [ // Echo prend la pulsation à l'oreille et lance la main vers les gradins.
    [0,{hip:[.036,1.104,.001],body:[.044,.314,.118],head:[.122,.451,.19],waist:.438,
      near:[-.367,.314,.546],far:[.589,-.058,.061],np:[-.846,-.399,.419],fp:[.734,-.661,-.374],grip:.191}],
    [10,{hip:[-.062,1.056,.038],body:[.086,.284,.037],head:[.139,.537,.024],waist:.372,
      near:[-.459,.746,.436],far:[.52,-.088,.195],np:[-.863,-.277,.4],grip:.095}],
    [16,{hip:[-.081,1.121,.015],body:[.013,.42,.056],head:[.136,.707,.061],
      near:[-.266,.898,.317],far:[.401,.048,.193],np:[-.817,-.415,.399],nr:[-.196,.198,-.104],grip:.166},'brake'],
    [21,{hip:[-.062,1.03,-.001],body:[.098,.361,.121],head:[.107,.712,.188],
      near:[-.352,.899,.368],far:[.539,.105,.133],grip:.278}],
    [26,{hip:[.054,1.069,-.021],body:[.029,.54,-.068],head:[.012,.812,-.04],
      near:[-.223,.87,.308],far:[.686,.304,-.06],grip:.121}],
    [32,{hip:[.116,1.034,.007],body:[-.038,.723,-.174],head:[-.039,.994,-.063],waist:.72,
      near:[-.802,1.096,.424],far:[.879,.46,-.212],np:[-.7,-.52,.514],fp:[.323,-.793,-.416],grip:.041},'snap'],
    [40,{hip:[.094,.982,.012],body:[.124,.303,-.127],head:[.092,.913,-.114],waist:.534,
      near:[-.663,.37,.599],far:[.86,.628,-.082],np:[-.752,-.572,.322],grip:.29},'drive'],
    [47,{hip:[-.029,.914,.026],body:[.168,.568,-.247],head:[.08,1.024,-.05],waist:.617,
      near:[.011,.388,.611],far:[.687,.651,-.184],grip:.75},'brake'],
    [58,null]
  ],
  [ // Oni ferme les poings à hauteur du sternum, s'incline et prend appui.
    [0,{hip:[-.018,1.016,.031],body:[-.046,.356,.047],head:[-.056,.779,.013],waist:.394,
      near:[-.755,.397,.38],far:[.782,.386,.011],np:[-.74,-.47,.405],fp:[.783,-.419,-.45],grip:.53}],
    [10,{hip:[-.092,1.053,.009],body:[-.093,.208,.107],head:[-.069,.625,.067],waist:.337,
      near:[-.869,.63,.319],far:[.958,.64,.123],np:[-.615,-.629,.328],fp:[.64,-.718,-.172],grip:.895}],
    [18,{hip:[-.122,.907,.014],body:[.114,.376,-.078],head:[.118,.731,-.078],
      near:[-.081,.443,.609],far:[.469,.448,.402],np:[-.847,-.332,.188],fp:[.854,-.339,-.388],grip:1},'drive'],
    [21,{hip:[.007,.842,.037],body:[.097,.564,-.139],head:[.097,.785,-.087],waist:.519,
      near:[.219,.407,.628],far:[.514,.449,.463],np:[-.791,-.354,.393],fp:[.827,-.338,-.429]},'snap'],
    [26,{hip:[.038,.917,.029],body:[.077,.575,-.136],head:[.093,.79,-.077],
      near:[.193,.438,.644],far:[.552,.46,.433]},'brake'],
    [34,{hip:[-.032,.825,-.014],body:[.304,.652,-.428],head:[.243,.85,-.37],waist:.641,
      near:[.263,.228,.674],far:[.567,.215,.461]}],
    [41,{hip:[.019,.871,.005],body:[.187,.782,-.204],head:[.063,.993,-.06],
      near:[.193,.358,.599],far:[.634,.384,.415]}],
    [49,{hip:[-.046,.79,.016],body:[.283,.535,-.267],head:[.087,1.056,-.12],waist:.593,
      near:[-.489,.245,.596],far:[.864,.458,-.124],np:[-.743,-.458,.453],fp:[.411,-.777,-.46],grip:.906},'snap'],
    [60,null]
  ]
]

const entrySteps=[[27,39,43,55],[34,49,15,29],[17,31,37,48],[9,22,39,54]]
export function entrance(id:number,age:number,round=1,t=age/HZ):Pose{
  const b=ready(t,id)
  if(age>=60)return b
  if(round>1){
    // Aux reprises, un rappel bref du geste suffit. Aucun pied ne quitte
    // son appui et l'adversaire reste en vue pendant le décompte.
    if(age>=46)return b
    const mark=[25,23,16,26][id]
    const gesture=play(b,mark,greetings[id])
    const weight=smooth(span(age,0,14))*(1-smooth(span(age,20,46)))
    const salute=blend(b,gesture,weight*.92)
    // En reprenant la garde, la paume d'Echo décrit un arc devant le masque.
    if(id===2)salute.near[2]+=.32*weight*(1-.85*weight)
    return salute
  }
  const p=play(b,age,greetings[id])
  const [a,c,d,e]=entrySteps[id]
  const front=smooth(span(age,a,c)),back=smooth(span(age,d,e))
  const step=(goal:P,k:number,side:number):P=>[
    goal[0]-.191*side*(1-k),goal[1]+.118*sin(pi*k),goal[2]+.051*side*(1-k)
  ]
  p.fl=step(b.fl,front,1)
  p.nl=step(b.nl,back,-1)
  p.ft=[b.ft[0],b.ft[1]-.341*(1-front),-.199*sin(pi*front)]
  p.nt=[b.nt[0],b.nt[1]-.19*(1-back),-.165*sin(pi*back)]
  return p
}

// Une attente prolongée laisse le temps d'un geste. Les cycles n'ont ni la
// même période ni la même phase que la respiration. En reprenant la main le
// joueur interrompt le geste sans attente ni changement de garde physique.
const habits:Key[][]=[
  [ // Kiba remonte le coude et feinte deux fois, les yeux sur le rival.
    [20,null],
    [33,{hip:[-.108,.981,.037],body:[.108,.943,-.217],head:[.104,1.118,-.134],
      near:[.284,.601,.456],far:[.648,.649,-.091],np:[-.686,-.632,.57],grip:.821}],
    [40,{hip:[.035,.909,.014],body:[.074,.527,-.341],head:[.053,1.13,-.081],
      near:[.073,.384,.489],far:[.886,.593,-.144],np:[-.76,-.613,.373],waist:.645,grip:1},'snap'],
    [47,{hip:[-.069,.951,.047],body:[.082,.844,-.252],near:[.239,.524,.445],far:[.708,.606,-.158]}],
    [52,{hip:[-.022,.906,.039],body:[.103,.66,-.353],head:[.072,1.067,-.124],near:[.138,.356,.526],far:[.828,.45,-.142]},'brake'],
    [70,null,'brake']
  ],
  [ // Smog déverrouille le col d'un roulement de l'épaule, puis expire.
    [23,null],
    [42,{hip:[-.157,.981,-.026],body:[.072,1.044,-.087],head:[.027,.958,.053],waist:.851,
      near:[-.096,.369,.632],far:[.751,.442,-.293],np:[-.783,-.359,.579],grip:.319}],
    [56,{hip:[-.092,1.004,.054],body:[.298,.693,-.088],head:[.208,.846,-.07],
      near:[-.227,.063,.684],far:[.842,.238,-.144],nr:[-.17,.276,-.384],grip:.151}],
    [67,{hip:[-.026,.833,.022],body:[.243,.577,-.462],head:[.127,1.121,-.186],
      near:[-.024,.114,.588],far:[.866,.365,-.272],grip:.937},'drive'],
    [94,null,'brake']
  ],
  [ // Echo marque le contretemps, paume ouverte, puis change d'épaule.
    [13,null],
    [28,{hip:[-.13,1.041,.051],body:[.141,.249,.088],head:[.126,.747,.161],waist:.598,
      near:[-.158,.746,.628],far:[.752,.298,-.175],np:[-.793,-.563,.402],nr:[.107,-.201,.147],grip:.078}],
    [35,{hip:[-.085,.949,.045],body:[.117,.414,-.058],head:[.088,.846,-.019],
      near:[.051,.555,.638],far:[.765,.477,-.261],nr:[.093,.165,-.161],grip:.583},'drive'],
    [44,{hip:[.045,1.025,-.03],body:[.008,.73,-.148],head:[.012,1.068,-.079],
      near:[.425,.581,.429],far:[.846,.781,-.138],np:[-.42,-.869,.487],fr:[.114,-.632,.359],grip:.162},'snap'],
    [61,null]
  ],
  [ // Oni referme lentement les doigts avant d'ancrer son poids vers l'avant.
    [25,null],
    [45,{hip:[-.142,.901,-.023],body:[.148,.483,-.107],head:[.184,.936,-.15],waist:.559,
      near:[-.372,.226,.582],far:[.793,.495,.026],fr:[.157,.531,.302],np:[-.947,-.364,.247],grip:.367}],
    [55,{body:[.132,.41,-.112],head:[.156,.979,-.186],far:[.775,.555,.043],grip:1},'snap'],
    [69,{hip:[.023,.755,.035],body:[.28,.867,-.406],head:[.068,1.126,-.081],
      near:[.115,.388,.659],far:[.848,.356,-.222],fr:[-.062,.105,.176],nk:[.158,.02,.985],np:[-.813,-.584,.42],waist:.736},'brake'],
    [90,null]
  ]
]
function idle(f:FighterState,b:Pose):Pose{
  const age=f.age%[211,283,178,256][f.id],keys=habits[f.id]
  return age<=keys[0][0]||age>=keys[keys.length-1][0]?b:play(b,age,keys)
}

const PLAIN:Patch={fr:[-.04,0,.24],nr:[-.04,0,-.24],grip:1}
const planted:Patch={fl:[.51,.141,-.19],nl:[-.537,.141,.174],ft:[0,1.36,0],nt:[0,.51,0]}
const highGuard:Patch={
  grip:.996,
  body:[.095,.94,-.195],head:[.082,1.07,-.09],waist:1.04,
  far:[.586,.758,-.146],near:[.467,.524,.245],fp:[.23,-.88,-.36],np:[-.16,-1,.27],
  fr:[-.16,-.12,.28],nr:[-.13,.14,-.28]
}
const lowStance:Patch={
  grip:.777,
  hip:[-.103,.634,.009],body:[.15,.84,-.345],head:[.026,1.076,-.084],waist:.82,
  fl:[.573,.141,-.231],nl:[-.495,.142,.225],ft:[0,1.32,0],nt:[0,.11,0],
  fk:[.97,.016,-.41],nk:[.53,.022,.86],
  far:[.72,.451,-.129],near:[.31,.385,.339],fp:[.13,-1,-.28],np:[-.49,-.71,.387]
}
// Pointes de garde lisibles de profil. Kiba protège le haut du corps,
// Smog ferme l'espace avec l'épaule, Echo ouvre les paumes et Oni pare
// avec ses deux brassards. Les deux gardes utilisent le même gabarit de jeu.
const shields:(Patch&Pick<Pose,'near'|'far'|'waist'>)[]=[
  {waist:.877,near:[.455,.541,.334],far:[.681,.754,-.139]},
  {waist:1.074,body:[.138,1.123,-.227],head:[.123,1.034,-.181],near:[.418,.346,.489],far:[.696,.719,-.217],np:[-.631,-.777,.117]},
  {waist:.544,body:[.134,.442,-.068],head:[.095,.846,.039],near:[.366,.64,.494],far:[.881,.753,-.153],grip:.199,nr:[.023,.482,-.274],fr:[.092,-.453,.167]},
  {waist:.735,body:[.208,.857,-.269],head:[.132,1.111,-.132],near:[.581,.585,.346],far:[.843,.688,-.12],np:[-.473,-.682,.586],fp:[.426,-.661,-.598]}
]
function defensive(f:FighterState,t:number,base:Pose):Pose{
  const v=sin(t*3.1+f.id)
  if(f.action==='crouch')return {
    ...base,...lowStance,hip:[-.103,.634+.014*v,.009],fl:base.fl,nl:base.nl,
    far:[base.far[0],base.far[1]-.116,base.far[2]],near:[base.near[0],base.near[1]-.124,base.near[2]]
  }
  const shield=shields[f.id]
  if(f.action==='guard'||f.action==='lowGuard'){
    const low=f.action==='lowGuard'
    const p:Pose=low?{
      ...base,...lowStance,...highGuard,...shield,body:[.143,shield.waist,-.287],hip:[-.116,.597+.01*v,.014],
      fl:base.fl,nl:base.nl,far:[shield.far[0],.587,shield.far[2]],near:[shield.near[0],.314,shield.near[2]]
    }:{...base,...highGuard,...shield,hip:[-.09,[.968,.869,1.023,.811][f.id]+.018*v,0]}
    // Les coudes se rapprochent par réflexe, puis reprennent un peu de jeu.
    const a=sin(t*[3.9,2.38,4.92,2.67][f.id]+f.id),brace=1-smooth(span(f.age,3,14))
    const u=.027*a+.046*brace
    p.hip[0]-=u
    p.body=[p.body[0]+u*.34,p.body[1]+u,p.body[2]-u*.71]
    p.head=[p.head[0]+.019*v,p.head[1]-.027*a,p.head[2]-.064*brace]
    p.near=[p.near[0]+.049*brace,p.near[1]+.63*u,p.near[2]+.021*v+.024*brace]
    p.far=[p.far[0]-.026*v,p.far[1]+.027*v,p.far[2]-.034*brace]
    p.grip=f.id===2?.247+.079*v+.238*brace:.956+.039*a
    return p
  }
  if(f.action==='block'){
    const brace:Pose={...base,...highGuard,hip:[-.093,.949,0]}
    return play(brace,f.age,[
      [0,{hip:[-.154,.893,-.02],body:[.06,1.06,-.082],head:[.008,1.045,.039],near:[.399,.582,.243],far:[.524,.711,-.095]}],
      [2,{hip:[-.2,.882,-.016],body:[.08,1.11,.042],head:[.065,1.01,.102],near:[.363,.601,.214],far:[.483,.69,-.108]}],
      [f.duration-1,null,'brake']
    ])
  }
  return play(base,f.age,[
    [0,{...highGuard,grip:.29,hip:[-.068,.952,.01],body:[-.11,.545,-.128],far:[.849,.744,-.064],near:[.28,.431,.41]}],
    [3,{hip:[-.123,1.012,.03],grip:.091,body:[-.187,.227,.017],head:[.016,.917,.024],far:[.727,.916,-.39],near:[.273,.312,.365],fp:[.31,-.42,-.726],fr:[.097,1.206,.33]},'snap'],
    [6,{body:[-.102,.411,-.055],far:[.71,.796,-.31],near:[.249,.429,.335]}],
    [Math.max(9,f.duration-1),null]
  ])
}

const strides=[.966,1.018,.902,1.04]
const advances=[1.132,1.158,1.077,1.186]
function distancePerStep(f:FighterState){
  return (f.airSteps===undefined||!f.vx?strides:advances)[f.id]
}
const widths=[.368,.395,.302,.44]
const stance=strides.map((_,id)=>ready(0,id))
const walking=(a:Action)=>a==='walk'||a==='back'
const waiting=(a:Action)=>a==='idle'||a==='guard'||a==='crouch'||a==='lowGuard'
const jumping=(a:Action)=>a==='jump'||a==='fall'||a==='airKick'||a==='airPunch'
type Ankle='fl'|'nl'
type Stop={from:Pose,support:Ankle}
const ankles:Ankle[]=['fl','nl']

/** Un changement de direction conserve le pied d'appui, même en milieu de
 * pas. Seule la pose visuelle a une mémoire. Les collisions, le temps de
 * récupération et les entrées restent entièrement pilotés par Combat. */
export class Footwork {
  phase?:number
  landing=false
  pressure=0
  private brake?:Stop
  private push?:{from:Pose,shift:number}
  private flying=false
  space=Infinity
  private wall?:Stop&{age:number,pace:number,shift:number}
  private root=0
  private dx=0
  begin(f:FighterState,last:Action,previous:Pose|undefined,changed:boolean,lastAge:number){
    const {id,action}=f
    const rush=last==='dash'||last==='backdash'
    const air=this.flying
    this.flying=!f.onGround
    this.dx=previous?(f.x-this.root)*f.facing/cast[id].scale:0
    this.root=f.x
    // Au mur, le pied libre se repose au lieu de rester en l'air. Un second
    // rendu d'un même pas du simulateur ne doit pas compter comme un arrêt.
    const ticks=changed?1:Math.max(0,f.age-lastAge)
    const pace=ticks?this.dx/ticks:(this.wall?.pace??0)
    const drag=waiting(action)&&!this.brake&&!this.landing&&Math.abs(pace)<.071&&(Math.abs(pace)>.001||!!this.wall)
    const stopped=previous&&!changed&&(walking(action)&&Math.abs(pace)<(f.airSteps===undefined?.015:.034)||drag)
    if(!walking(action)||!previous||changed)this.pressure=0
    else this.pressure=clamp(this.pressure+ticks*(stopped?.125:-.25))
    if(!stopped)this.wall=undefined
    else if(ticks){
      const speed=Math.abs(pace)>.001?pace:0
      if(!this.wall||Math.abs(this.wall.pace-speed)>.0005){
        this.wall={from:previous,support:previous.fl[1]<=previous.nl[1]?'fl':'nl',age:0,pace:speed,shift:0}
      }
      this.wall.age+=ticks
      this.wall.shift+=this.dx
      this.wall.pace=speed
      if(drag&&!speed&&this.wall.age>=9)this.wall=undefined
    }
    if(!previous||Math.abs(this.dx)>.43){
      this.push=undefined
      this.phase=this.brake=undefined
      this.landing=false
      return
    }
    if(changed){
      this.landing=action==='idle'&&(jumping(last)||rush&&air)
      this.push=f.airSteps!==undefined&&(walking(last)||rush)&&(action==='jab'||action==='uppercut'||action==='kick'||action==='sweep'||action==='skill'||action==='super'||action==='throw')?{from:previous,shift:0}:undefined
      this.phase=this.brake=undefined
      if(walking(action)||(walking(last)||rush&&!air)&&waiting(action)){
        const d=action==='walk'?1:-1
        const diff=previous.fl[1]-previous.nl[1]
        const front=Math.abs(diff)<.009?d===1:diff<0
        const support=front?'fl':'nl'
        if(walking(action)){
          const x=previous[support][0]-this.dx-(front?1:-1)*widths[id]
          this.phase=(front?0:.5)+clamp(.25-d*x/distancePerStep(f),0,.47)
        }else {
          // Une garde peut interrompre la ruée au milieu de l'impulsion.
          // Poser le premier appui avant que l'autre pied revienne en place.
          const from={...previous}
          for(const key of ankles){
            const [x,y,z]=previous[key]
            from[key]=[x-this.dx,y,z]
          }
          if(rush){
            const rot=front?'ft':'nt'
            const [x,y,z]=from[support]
            from[support]=[y>.154?clamp(x,-.67,.58):x,.141,z]
            from[rot]=[0,previous[rot][1],0]
          }
          this.brake={from,support}
        }
      }
    }else if(walking(action)&&this.wall&&this.wall.age>=9){
      // Une fois les deux pieds reposés, le départ suivant se fait depuis
      // la garde, quelle que soit la phase à laquelle le mur a été atteint.
      const front=action==='walk',d=front?1:-1
      const x=stance[id][front?'fl':'nl'][0]-d*widths[id]
      this.phase=(front?0:.5)+clamp(.25-d*x/distancePerStep(f),0,.47)
    }else if(this.phase!==undefined){
      // À la limite de l'arène, c'est la distance réellement parcourue qui
      // règle la cadence, et non le déplacement théorique de la manette.
      this.phase=(this.phase+Math.max(0,this.dx*(action==='walk'?1:-1))/distancePerStep(f))%1
    }
    if(this.push)this.push.shift+=this.dx
    if(f.age>=10)this.brake=undefined
    if(f.age>=14)this.landing=false
  }
  align(f:FighterState,p:Pose,previous:Pose){
    const stop=this.brake??this.wall
    if(this.landing&&f.airSteps!==undefined){
      const b=stance[f.id]
      p.nl=b.nl;p.fl=b.fl;p.nt=b.nt;p.ft=b.ft
    }else if(stop){
      // Freinage en deux temps. Le pied libre se pose, le pied d'appui
      // rejoint la garde en décrivant un court arc au-dessus du sol.
      const {from,support}=stop
      const age=this.wall?.age??f.age
      const b=stance[f.id]
      // Deux combattants avançant l’un contre l’autre ralentissent au
      // contact. Celui qui recule doit pouvoir reposer lui aussi ses pieds.
      const speed=this.wall?.pace??0,shift=this.wall?.shift??0
      const half=walking(f.action)?[10,11,9,12][f.id]:6
      const effort=speed?smooth(span(age,9,14)):0
      if(effort){
        const weight=sin(pi*(f.age+f.id)/half)*effort
        p.hip=[p.hip[0],p.hip[1]+.011*weight*weight,p.hip[2]]
        p.body=[p.body[0],p.body[1]+.036*weight,p.body[2]]
      }
      for(const foot of ankles){
        const urgent=!this.wall&&Math.abs(from[support][0])>.65
        const a=from[foot],delay=foot===support?(urgent?2:4):this.wall?0:-1
        let z=b[foot]
        if(speed){
          const step=(f.age+f.id+(foot==='fl'?0:half))%(2*half)
          const swing=clamp(step/half-1)
          const x=speed*(.5*half-step+2*half*smooth(swing))
          const y=effort*sin(pi*swing)*(.018+2.8*Math.min(.015,Math.abs(speed)))
          z=[z[0]+x,z[1]+y,z[2]]
        }
        const k=smooth(span(age,delay,delay+(urgent?3:5)))
        // À l'arrêt, l'angle de la semelle suit la cheville et non le
        // balancement du buste, qui se poursuit encore quelques pas.
        if(this.wall){
          const rot=foot==='fl'?'ft':'nt'
          const v=from[rot],goal=walking(f.action)?b[rot]:p[rot]
          p[rot]=k===1?goal:[v[0]*(1-k),mix(v[1],goal[1],k),v[2]*(1-k)]
        }
        if(k===1){p[foot]=z;continue}
        const height=Math.min(.097,Math.abs(a[0]-z[0])*.48)
        p[foot]=[mix(a[0]-shift,z[0],k),mix(a[1],z[1],k)+height*sin(pi*k),mix(a[2],z[2],k)]
      }
    }else if(this.push){
      // Un coup après une ruée conserve de l'élan. Transférer l'appui
      // avant vers le talon arrière avant d'étendre le bras ou la jambe.
      const {from,shift}=this.push
      const n=f.age,kick=f.action==='kick'||f.action==='sweep'
      const contact=move(f.id,f.action)!.hits[0].from
      let drift=0
      if(n<contact&&(kick||f.action==='uppercut')){
        const stride=move(f.id,f.action)!.stride!
        const [start,end,distance]=stride
        const advance=(age:number)=>distance*.5*(1-cos(pi*span(age,start-1,end)))
        // Seul l'élan supplémentaire n'est pas déjà dans la courbe du coup.
        const extra=Math.max(0,f.vx*f.facing/HZ-advance(n)+advance(n-1))
        drift=Math.min(Math.max(0,this.space-.91),9*extra*(1-.9**(contact-n)))/cast[f.id].scale
      }
      if(n<6&&(!kick||n<3)&&p.fl[1]<.22){
        const k=smooth(span(n,3,6))
        const land=smooth(span(n,-1,1))
        p.fl=[mix(from.fl[0]-shift,p.fl[0]+drift,k),mix(from.fl[1],.141,land)+.092*sin(pi*k),mix(from.fl[2],p.fl[2],k)]
        p.ft=[0,mix(from.ft[1],p.ft[1],k),0]
      }else if(!kick&&drift)p.fl=[p.fl[0]+drift,p.fl[1],p.fl[2]]
      if(n<4&&p.nl[1]<.24){
        const back=smooth(span(n,-1,4))
        p.nl=[mix(from.nl[0]-.5*shift,p.nl[0]+drift,back),mix(from.nl[1],p.nl[1],back)+.106*sin(pi*back),mix(from.nl[2],p.nl[2],back)]
        p.nt=[0,mix(from.nt[1],p.nt[1],back),0]
      }else if(drift)p.nl=[p.nl[0]+drift,p.nl[1],p.nl[2]]
      if(n>=4)for(const foot of ankles){
        const a=previous[foot],goal=p[foot]
        if(a[1]>.154||goal[1]>.154)continue
        const x=a[0]-this.dx
        if(Math.abs(x-goal[0])<.23)p[foot]=[x,goal[1],a[2]]
      }
    }else if(walking(f.action)||f.onGround&&(f.action==='dash'||f.action==='backdash')){
      // Le raccord de l'animateur mélange les poses locales. Il faut
      // déduire le déplacement de la racine pour conserver un appui fixe.
      if(this.phase!==undefined){
        const front=this.phase<.5
        const leg=front?'fl':'nl',orientation=front?'ft':'nt'
        const goal=p[leg]
        p[leg]=[goal[0],.141,goal[2]]
        p[orientation]=[0,p[orientation][1],0]
      }
      for(const foot of ankles){
        const a=previous[foot],b=p[foot]
        if(a[1]>.154||b[1]>.154)continue
        const x=a[0]-this.dx
        if(Math.abs(x-b[0])<.39)p[foot]=[x,b[1],a[2]]
      }
    }
  }
}

/** Un appui au sol dure un demi-cycle. Sa vitesse par rapport au bassin
 * compense exactement celle de la racine. Le retour dessine un arc de pied. */
function step(f:FighterState,b:Pose,path?:Footwork,foe?:FighterState):Pose{
  const d=f.action==='walk'?1:-1
  const {id}=f,profile=cast[id]
  const speed=f.airSteps!==undefined&&f.vx?Math.abs(f.vx)/profile.scale:(d===1?3.46:2.55)*profile.speed/profile.scale
  const stride=distancePerStep(f),spread=widths[id]
  const height=[.961,.901,1.01,.851][id],rise=[.074,.06,.086,.085][id]
  const lead=[.105,.156,.064,.127][id],twist=[.186,.234,.271,.171][id]
  const hands=[.104,.154,.181,.146][id]
  const phase=path?.phase??(f.age*speed/(HZ*stride)+(d===1?0:.5))%1
  const w=2*pi*phase,c=cos(w),s=sin(w),spring=sin(w)**2
  const foot=(side:number):[P,P]=>{
    const f=(phase+(side===1?0:.5))%1
    const u=clamp(2*f-1)
    const x=f<=.5?.25-f:-.25-.5*u+smooth(u)
    const lift=sin(pi*u)
    const angle=(side===1?b.ft[1]:b.nt[1])+.148*d*s*lift
    return [
      [side*spread+d*stride*x,.141+lift*[.156,.116,.184,.128][id]*(d===1?1:.81),(side===1?b.fl:b.nl)[2]-side*.069*lift],
      [.054*lift,angle,-.178*d*sin(2*pi*u)]
    ]
  }
  const [fl,ft]=foot(1),[nl,nt]=foot(-1)
  const p:Pose={...b,fl,nl,ft,nt,
    hip:[-.023+.035*d*s,height+rise*spring,-.038*s],
    body:[b.body[0]+.032*s,b.body[1]+twist*c,b.body[2]-lead*d+.047*spring],
    waist:[.913,.867,.722,.651][id]-.205*c,
    head:[b.head[0]+.021*c,1.038+.054*s,b.head[2]-.052*d],
    far:[b.far[0]-hands*c,b.far[1]+.056*s,b.far[2]-.041*c],
    near:[b.near[0]+hands*c,b.near[1]-.056*s,b.near[2]+.045*c+(id===0?.049:0)]
  }
  // Le pas a deux accents. Les épaules répondent au transfert d'appui,
  // le regard anticipe la prochaine pose du talon.
  const drive=d*sin(w+.52),after=d*sin(w-.67),beat=sin(2*w+.42)
  p.tilt+=.047*drive
  p.head[1]+=.048*drive
  if(id===0){
    // Course ramassée, le poing avant en éclaireur.
    p.body[2]-=.08+.054*beat
    p.hip[1]-=.028+.023*beat
    p.near[1]+=.046+.028*drive
    p.far[0]+=.056
    p.far[1]+=.071*after
    p.fr=[-.034,-.14*drive,.198+.092*after]
    p.grip=.921+.074*after
  }else if(id===1){
    // Le haut du manteau bascule d'un appui à l'autre avec retard.
    p.body[0]+=.088*after
    p.body[2]+=.073*beat
    p.head[2]-=.084*after
    p.near[0]-=.109+.057*drive
    p.near[1]-=.047+.056*beat
    p.near[2]+=.056*drive
    p.np=[-.73,-.437+.141*drive,.546]
    p.grip=.483+.275*after
  }else if(id===2){
    // Pas dansant et mains ouvertes. Le regard reste levé au recul.
    p.hip[2]+=.068*drive
    p.body[1]+=.094*drive
    p.head[0]+=.055*after
    p.head[2]+=.063*beat+(d<0?.035:0)
    p.near[1]+=.096*drive
    p.near[2]+=.064*after
    p.far[1]+=.094*after
    p.nr=[.121*drive,.246*after,-.138+.127*beat]
    p.fr=[-.063*after,-.293+.174*drive,.264+.183*beat]
    p.grip=.401+.27*beat
  }else{
    // Appuis larges, épaule et genou du même côté poussent ensemble.
    p.hip[1]-=.042*(1-spring)
    p.hip[2]-=.028*after
    p.body[0]+=.072*drive
    p.body[2]-=.061*beat
    p.head[2]+=.056*drive
    p.near[1]+=.135*after
    p.near[2]+=.039
    p.nk=[.244+.084*after,.016,.958]
    p.fk=[.912,.022,-.302-.099*drive]
    p.grip=.929+.066*beat
  }
  // Au corps à corps, absorber la poussée avec les avant-bras. Anticiper
  // le contact permet d'écarter les deux masques avant que les bassins
  // atteignent la limite de séparation. Ne pas interrompre le pas.
  if(d===1&&foe){
    const edge=.43*(profile.body+cast[foe.id].body)
    const close=(1-smooth(span(Math.abs(f.x-foe.x)-edge,0,.65)))*(1-smooth(span(foe.y,.35,.85)))
    const k=Math.max(close,smooth(path?.pressure??0))
    if(k>0){
      const strain=sin((f.age+id)*.117)
      return blend(p,{
        ...b,fl:p.fl,nl:p.nl,ft:p.ft,nt:p.nt,
        hip:[[-.134,-.172,-.127,-.154][id]+.012*strain,b.hip[1]-.072,b.hip[2]],
        body:[.083+.012*strain,b.body[1]+.151,[-.236,-.223,-.214,-.299][id]-.017*strain],
        head:[b.head[0],b.head[1],b.head[2]-.047],
        far:[[.614,.689,.583,.724][id]+.023*strain,[.395,.405,.401,.445][id],-.213],
        near:[[.418,.354,.438,.25][id],[.467,.426,.512,.481][id]-.044*strain,.44],
        fp:[.443,-.963,-.47],np:[-.36,-.824,.643],grip:[.824,.487,.173,.927][id]
      },k)
    }
  }
  if(!path?.pressure)return p
  return blend(p,{
    ...b,hip:[b.hip[0]+.072*d,b.hip[1]-.069,b.hip[2]],
    body:[b.body[0],b.body[1]+.088,b.body[2]-.178*d],
    head:[b.head[0],b.head[1],b.head[2]-.047*d]
  },smooth(path.pressure))
}

function rush(f:FighterState,b:Pose){
  const advance=f.action==='dash',id=f.id
  const updated=f.duration>0&&f.duration<(advance?13:15)&&f.airSteps!==undefined
  const span=updated?f.duration:advance?13:15
  const n=f.age
  const a=updated?n*(advance?12:14)/(span-1):n
  const speed=(updated?(advance?10.1:7.1)*(.5+.5*cast[id].speed):(advance?8.1:6.02)*cast[id].speed)/(cast[id].scale*HZ)
  const travel=(n:number)=>{
    let dx=0
    for(let i=0;i<n;i++) {
      const wave=sin(pi*(i+.5)/span)
      dx+=speed*(updated?.77+.39*wave:.44+.56*wave)
    }
    return dx
  }
  const dx=travel(n+1),left=travel(span)-dx
  const p=advance?play(b,a,[
    [0,{hip:[-.085,.822,0],body:[.06,.573,-.39],head:[.079,1.046,-.158],far:[.828,.411,-.303],fp:[.17,-.431,-.754],near:[.169,.336,.401],np:[-.771,-.341,.351],waist:.603}],
    [3,{hip:[.08,.754,.02],body:[.17,.89,-.717],head:[.092,1.125,-.214],far:[.904,.482,-.312],near:[-.293,.243,.517],fp:[.326,-.876,-.073],np:[-.77,-.331,.374],fl:[.497,.504,-.211],ft:[.22,1.294,-.34],nl:[-.783,.235,.145],nt:[.25,.78,-.32],fk:[.899,.51,-.283]},'brake'],
    [6,{hip:[.085,.836,-.03],body:[.094,1.386,-.652],far:[.296,.346,-.637],near:[.218,.182,.642],fp:[.022,-.837,-.441],np:[-.89,-.226,.344],fl:[.719,.43,-.132],ft:[.08,1.302,.194],nl:[-.872,.327,.16],nt:[.21,1.107,-.463],waist:.752},'flow'],
    [9,{hip:[.13,.838,0],body:[.15,1.5,-.436],far:[.586,.556,-.393],near:[.621,.438,.399],fp:[-.098,-.852,-.531],np:[-.568,-.622,.323],fl:[.796,.141,-.164],ft:[0,1.355,0],nl:[-.663,.366,.132],nt:[.34,.81,-.381],waist:.936},'flow'],
    [12,null,'brake']
  ]):play(b,a,[
    [1,{...highGuard,hip:[-.084,.841,0],body:[.119,.875,-.292]},'snap'],
    [5,{hip:[-.106,1.034,.025],body:[-.034,.824,.265],head:[.04,1.086,.1],near:[.484,.548,.304],far:[.641,.706,-.211],fl:[.796,.362,-.21],ft:[.134,1.299,.133],nl:[-.517,.389,.24],nt:[.076,.65,.081]}],
    [8,{hip:[-.109,.99,.015],body:[-.02,.695,.195],fl:[.678,.438,-.185],ft:[.06,1.088,-.281],nl:[-.796,.323,.196],nt:[0,.53,.215]},'flow'],
    [11,{hip:[-.14,.838,.014],body:[.092,.916,-.048],fl:[.564,.335,-.164],ft:[.184,1.253,-.219],nl:[-.721,.141,.168],nt:[0,.491,0]},'drive'],
    [14,null,'brake']
  ])
  if(!f.onGround&&updated){
    const hover=airborne(f,b)
    const fold=.44+.25*cos(pi*n/(span-1))
    return touchdown(f,b,blend(p,{fl:hover.fl,nl:hover.nl,ft:hover.ft,nt:hover.nt},fold))
  }
  if(advance&&n<=1){
    p.nl=[b.nl[0]-dx,.141,b.nl[2]]
    p.nt=b.nt
  }
  if(advance&&n>=span-(updated?3:4)){
    p.fl=[b.fl[0]+left,.141,b.fl[2]]
    p.ft=b.ft
  }
  if(!advance&&n<=2){
    p.fl=[b.fl[0]+dx,.141,b.fl[2]]
    p.ft=b.ft
    p.nl=[p.nl[0],.166+.024*a,p.nl[2]]
  }
  if(!advance&&n>=span-(updated?3:4)){
    p.nl=[b.nl[0]-left,.141,b.nl[2]]
    p.nt=b.nt
  }
  // Entre impulsion et freinage les pieds sont libres. Les écarts de
  // hauteur et la rotation de bassin restent nuls aux deux contacts.
  const air=sin(pi*clamp(advance?(n-1)/(updated?span-4:8):(n-2)/(updated?span-5:9)))**2
  if(air>.0001){
    const id=f.id
    const lead=(advance?[.109,-.081,-.104,.082]:[.052,-.066,.136,.047])[id]
    const trail=(advance?[-.046,-.074,.159,-.037]:[.133,-.049,.051,.103])[id]
    p.fl=[p.fl[0]+air*[.024,-.042,-.13,.027][id],p.fl[1]+lead*air,p.fl[2]-air*[.032,.094,-.08,.157][id]]
    p.nl=[p.nl[0]+air*[.117,.06,.147,.079][id],p.nl[1]+trail*air,p.nl[2]+air*[.055,.097,.097,.162][id]]
    p.ft=[p.ft[0],p.ft[1],p.ft[2]+air*[.052,.133,-.238,-.126][id]]
    p.nt=[p.nt[0],p.nt[1],p.nt[2]-air*[.154,-.056,.243,.173][id]]
    p.tilt+=air*[.053,-.067,.14,-.095][id]
    if(!advance&&id===2)p.turn=-.273*air
  }
  const pace=sin(pi*(n+1)/span)
  if(!advance){
    if(f.id===1)return blend(p,{hip:[-.171,.924,.041],body:[.157,1.103,.16],near:[.108,.245,.512],far:[.72,.319,-.33]},pace)
    if(f.id===2)return blend(p,{body:[.084,.378,.251],head:[.065,.816,.073],grip:.258,near:[-.637,.774,.63],far:[.752,.618,.061],np:[-.832,-.142,.268]},pace)
    if(f.id===3)return blend(p,{body:[.223,.489,.129],near:[-.279,.46,.571],far:[.834,.587,-.112]},pace)
    return p
  }
  if(f.id===1)return blend(p,{hip:[.142,.751,.027],body:[.21,.814,-.743],head:[.051,1.117,-.31],near:[-.126,.119,.513],far:[.783,.207,.064],np:[-.85,-.437,.42],fp:[.694,.084,-.712]},pace)
  if(f.id===2){
    // L'avant-bras dessine un arc à l'extérieur de l'épaule. Revenir
    // directement en ligne droite repliait le poignet contre l'aisselle.
    const r=blend(p,{hip:[.081,.972,.034],body:[.123,.54,-.434],head:[.044,.889,-.109],far:[.793,.533,-.385],fp:[.325,-.613,-.582],grip:.187},pace)
    const w=sin(pi*pace)
    r.near=[mix(b.near[0],-.69,pace),mix(b.near[1],.58,pace)-.198*w,mix(b.near[2],.49,pace)+.26*w]
    r.np=[mix(b.np[0],-.715,pace)-.266*w,mix(b.np[1],-.439,pace)-.378*w,mix(b.np[2],.36,pace)-.51*w]
    return r
  }
  if(f.id===3)return blend(p,{hip:[.092,.762,.014],body:[.171,1.731,-.574],near:[.718,.346,.413],far:[.515,.221,-.566],np:[-.189,.27,.87],fp:[-.541,.133,-.75]},pace)
  return p
}

// La réception se prépare dans la descente. La semelle cherche le sol.
function touchdown(f:FighterState,b:Pose,p:Pose):Pose{
  if(f.vy>=0||f.y>=.53)return p
  const h=[.826,.818,.896,.81][f.id]
  const crouch=smooth(1-f.y/.53)
  const settle:Patch={
    hip:[-.048,h,.015],fl:b.fl,nl:b.nl,ft:b.ft,nt:b.nt,fk:b.fk,nk:b.nk,
  }
  if(f.action==='jump'||f.action==='fall'){
    settle.body=[b.body[0]+.086,b.body[1]+.103,b.body[2]-.236]
    settle.head=[b.head[0]+.063,b.head[1],b.head[2]-.073]
    settle.near=[b.near[0]-.086,b.near[1]-.183,b.near[2]+.086]
    settle.far=[b.far[0]+.038,b.far[1]-.135,b.far[2]-.031]
    settle.waist=b.waist
    settle.tilt=b.tilt
  }
  if(f.action==='airKick'&&f.age>=5&&f.age<=11){
    // Le talon arrière revient en premier. Le pied avant peut encore toucher.
    delete settle.fl;delete settle.ft;delete settle.fk
  }
  return blend(p,settle,crouch)
}

// Les semelles sont déjà posées lorsque le torse arrive au point bas.
// Echo rebondit immédiatement, Smog et Oni amortissent plus longtemps.
const compression:Patch[]=[
  {hip:[.035,.685,.04],body:[.149,.82,-.533],head:[.115,1.104,-.158],waist:.823,
    near:[.035,.069,.582],far:[.819,.383,-.244],np:[-.822,-.382,.458],grip:.711},
  {hip:[-.098,.729,.064],body:[.306,.987,-.587],head:[.187,1.04,-.259],waist:.837,
    near:[-.224,.012,.618],far:[.749,.197,-.379],np:[-.797,-.483,.328],grip:.397},
  {hip:[-.055,.742,-.029],body:[.087,.31,-.364],head:[.121,.925,-.167],waist:.56,
    near:[-.323,.157,.592],far:[.827,.416,-.211],np:[-.804,-.474,.365],grip:.112},
  {hip:[.018,.622,.045],body:[.29,.666,-.472],head:[.132,1.092,-.243],waist:.682,
    near:[-.246,.073,.684],far:[.879,.306,-.199],np:[-.872,-.365,.29],nk:[.103,.016,.969],grip:.973}
]
function absorbLanding(f:FighterState,b:Pose):Pose{
  const stop=[2,4,2,4][f.id],rise=[10,13,8,13][f.id]
  const u=smooth(span(f.age,stop,rise))
  const k=(.69+.31*smooth(span(f.age,-1,stop)))*(1-u)
  const p=blend(b,compression[f.id],k)
  // Le regard remonte d'abord. Les épaules et les mains suivent le bassin.
  const arc=sin(pi*u)
  p.hip[1]+=.046*arc
  p.head[2]+=.085*arc
  p.near[1]-=.073*arc
  p.far[1]-=.056*arc
  return p
}

function airborne(f:FighterState,b:Pose){
  const steer=clamp(f.vx*f.facing/4,-1,1)
  const u=clamp((9.15-f.vy)/18.3)
  const pose=play(b,u*40,[
    [0,{hip:[.032,.888,0],body:[.073,.723,-.316],head:[.04,1.119,-.145],fl:[.47,.229,-.174],nl:[-.526,.222,.18],nt:[.18,.623,-.245],ft:[.065,1.29,-.23]}],
    [6,{hip:[.021,.975,0],body:[.023,.91,-.168],head:[.004,1.019,-.017],fl:[.364,.652,-.087],nl:[-.493,.138,.166],ft:[.061,1.168,-.454],nt:[.191,.871,-.672],far:[.667,.74,-.171],near:[.04,.403,.513],waist:1.088,fk:[.85,.56,-.27]},'brake'],
    [17,{hip:[.021,.928,.01],body:[.124,1.42,-.039],head:[.064,1.112,-.098],fl:[.417,.711,-.142],nl:[-.505,.51,.24],ft:[.087,1.226,-.34],nt:[.143,.87,-.674],far:[.412,.296,-.526],near:[.534,.511,.338],waist:1.16,fk:[.951,.39,-.285],nk:[.711,.076,.607]}],
    [27,{hip:[-.043,.963,.005],body:[.037,1.159,.019],head:[.066,1.121,-.131],fl:[.502,.419,-.19],nl:[-.402,.527,.297],ft:[.072,1.315,-.18],nt:[.194,.82,-.489],far:[.682,.519,-.204],near:[.335,.526,.427],waist:.95},'flow'],
    [39,{...b,hip:[-.025,.934,0],body:[.096,.857,-.228]}]
  ])
  pose.body[2]-=.162*steer
  pose.head[2]-=.053*steer
  if(f.action==='airPunch'||f.action==='airKick')return pose
  const apex=sin(pi*u)**2
  if(f.id===1)return blend(pose,{
    hip:[-.056,.884,.04],body:[.259,1.031,-.379-.138*steer],head:[.101,1.081,-.137],
    near:[-.389,.303,.607],far:[.683,.69,-.32],np:[-.8,-.321,.534],
    fl:[.563,.339,-.264],ft:[.22,1.121,-.477],fk:[.962,.226,-.173],nl:[-.681,.382,.255],nt:[.082,.521,-.329]
  },apex)
  if(f.id===2){
    const glide=blend(pose,{
      hip:[.021,1.043,.021],body:[.046,.692,.104-.158*steer],head:[.11,.845,.084],
      near:[-.834,.761,.371],far:[.739,.791,-.433],np:[-.342,-.572,.783],fp:[.199,-.537,-.658],
      fl:[.306,.383,-.252],ft:[.171,1.059,-.735],nl:[-.528,.886,.214],nt:[.19,.617,-.649],
      fk:[.829,.105,-.314],nk:[.509,.192,.795],waist:.731,grip:.187
    },apex)
    // La vitesse initiale distingue le saut complet d'un retour en vol
    // après une attaque. Pas de deuxième tour en fin de frappe aérienne.
    if(f.action==='jump'&&f.age>1&&f.age<20&&f.vy+gravity*f.age/HZ>8.62){
      glide.turn=-2*pi*smooth(span(f.age,1,20))
    }
    return glide
  }
  if(f.id===3)return blend(pose,{
    hip:[.039,.836,.021],body:[.256,.65,-.335-.106*steer],head:[.098,1.062,-.229],
    near:[-.426,.892,.578],far:[.714,.967,-.222],np:[-.881,.024,.266],fp:[.371,-.174,-.883],
    fl:[.563,.558,-.478],ft:[.05,1.004,-.454],nl:[-.502,.628,.481],nt:[.096,-.09,-.382],
    fk:[.651,.27,-.69],nk:[.096,.089,.959],waist:.651,grip:.981
  },apex)
  return pose
}

/** Images clés de contact calculées en visant le bout du poing. La rotation
 * de l'épaule précède l'extension. Le poignet suit l'avant-bras en fin de geste. */
function strike(far:boolean,hip:P,body:P,tip:P,pole:P,extras:Patch):Patch{
  const side=far?1:-1
  const [pitch,yaw,roll]=body
  const sx=.287*side*cos(yaw),sz=-.287*side*sin(yaw)
  const sy=.557*cos(pitch)-sz*sin(pitch)
  const x=sx*cos(roll)-sy*sin(roll)
  const y=sx*sin(roll)+sy*cos(roll)
  const z=sz*cos(pitch)+.557*sin(pitch)
  const vx=tip[0]-hip[0]-x,vy=tip[1]-hip[1]-y,vz=tip[2]-hip[2]-z
  const r=Math.hypot(vx,vy,vz)||1
  const nx=vx/r,ny=vy/r,nz=vz/r
  const dot=nx*pole[0]+ny*pole[1]+nz*pole[2]
  const px=pole[0]-dot*nx,py=pole[1]-dot*ny,pz=pole[2]-dot*nz
  const d=clamp(r,.159,.94),arm=.403,fore=.383,hand=.158
  const k=(d*d+arm*arm-(fore+hand)**2)/(2*d)
  const v=hand/(fore+hand)
  const h=v*Math.sqrt(Math.max(0,arm*arm-k*k))/(Math.hypot(px,py,pz)||1)
  const u=mix(d,k,v)
  const wrist:P=[x+u*nx+h*px,y+u*ny+h*py,z+u*nz+h*pz]
  return {hip,body,...PLAIN,...extras,...(far?{far:wrist,fp:pole}:{near:wrist,np:pole})}
}

// Les temps de frappe sont des clés fixes. Seul le retour change en fonction
// de la masse du personnage. Le poing du premier plan porte le deuxième direct.
const punches:Partial<Record<Action,Key[]>>={
  jab:[
    [1,{hip:[-.083,.978,.012],body:[.074,1.034,-.108],far:[.538,.492,-.207],near:[.348,.526,.312],waist:.9},'brake'],
    [4,strike(true,[.003,.994,.012],[.064,.436,-.222],[1.252,1.516,-.078],[.09,-1,-.38],{
      head:[.065,1.079,-.083],near:[.207,.41,.437],np:[-.65,-.84,.316],waist:.619,
      fl:[.462,.141,-.19],nl:[-.6,.141,.174]
    }),'drive'],
    [6,{body:[.014,.378,-.235],hip:[.017,.97,.014],far:[1.126,.529,-.063],near:[.188,.407,.4]},'flow'],
    [9,{body:[.073,.723,-.117],hip:[-.055,.954,.009],far:[.584,.41,-.185],fl:[.49,.192,-.203],nl:[-.571,.158,.171]},'brake']
  ],
  cross:[
    [2,{hip:[-.077,.915,.082],body:[.069,.691,-.218],near:[-.035,.396,.443],far:[.754,.539,-.178],np:[-.78,-.468,.2],waist:.777},'brake'],
    [5,strike(false,[.136,.928,-.01],[-.016,2.348,-.318],[1.367,1.389,.084],[0,-.8,.675],{
      head:[.069,1.13,-.11],far:[.284,.348,-.348],fp:[-.725,-.47,-.37],waist:1.336,
      fl:[.413,.141,-.17],nl:[-.552,.229,.152],nt:[.149,.998,-.258]
    }),'drive'],
    [7,{hip:[.166,.915,.012],body:[.011,2.451,-.328],near:[1.089,.451,.017],nl:[-.52,.25,.13]},'flow'],
    [11,{body:[.116,1.385,-.227],hip:[.012,.924,-.012],near:[.384,.288,.36],np:[-.586,-.626,.44],far:[.568,.526,-.24],fl:[.477,.19,-.178],nl:[-.472,.165,.173],nt:[.062,.682,-.04],waist:.995},'brake']
  ],
  hook:[
    [2,{hip:[-.046,.826,-.015],body:[.163,1.61,-.169],head:[.072,1.002,-.081],waist:1.28,far:[.098,.2,-.54],near:[.62,.445,.187],fp:[-.64,-.49,-.53]},'brake'],
    [4,{hip:[-.029,.881,-.029],body:[.064,1.04,-.24],far:[.525,.525,-.732],near:[.28,.416,.427],fp:[-.41,.09,-.9],waist:.876},'flow'],
    [7,strike(true,[.119,.978,.034],[.093,.218,-.223],[1.222,1.644,.011],[.118,.012,-.993],{
      head:[.02,.985,-.037],near:[-.147,.317,.367],np:[-.777,-.62,.35],waist:.394,
      nl:[-.506,.159,.178],fl:[.432,.141,-.204]
    }),'drive'],
    [10,{body:[.147,-.129,-.143],head:[.005,.845,.035],hip:[.138,.979,.053],far:[.903,.734,.356],near:[-.392,.393,.338],waist:.136,fp:[.934,.15,-.436]},'brake'],
    [15,{hip:[.028,.867,.014],body:[.065,.063,-.214],far:[.662,.46,.217],near:[-.158,.162,.25],fp:[.33,-.791,-.331],fl:[.514,.212,-.196],waist:.33}],
    [19,{hip:[-.087,.91,-.017],body:[.031,.662,-.157],head:[.061,.938,-.055],far:[.649,.429,-.071],near:[.323,.36,.359],...planted},'brake']
  ],
  uppercut:[
    [2,{...lowStance,body:[.164,.596,-.483],hip:[-.096,.721,.053],near:[-.036,.217,.483],far:[.769,.625,-.257],head:[.055,.964,-.129],np:[-.823,-.393,.34]},'brake'],
    [4,{hip:[-.043,.66,.027],body:[.211,1.018,-.567],near:[.327,.04,.364],far:[.455,.426,-.422],waist:1.035},'flow'],
    [7,strike(false,[.133,.93,-.001],[-.034,2.145,-.31],[1.072,1.772,.141],[.17,-.91,.128],{
      head:[.039,1.108,.019],far:[.061,.288,-.357],fp:[-.92,-.61,-.12],waist:1.154,
      fl:[.427,.141,-.177],nl:[-.466,.224,.153],nt:[.149,.906,-.226]
    }),'drive'],
    [10,strike(false,[.163,1.102,-.007],[-.097,2.376,.057],[.769,2.47,.113],[.81,-.442,.12],{
      head:[.006,1.138,.26],far:[-.437,.291,-.411],fp:[-.751,-.515,-.231],waist:1.412,
      nl:[-.314,.304,.197],nt:[.248,1.1,-.443],fl:[.428,.141,-.156]
    }),'brake'],
    [13,{hip:[.14,1.093,.003],body:[-.056,2.306,.101],head:[.046,1.142,.129],near:[.397,1.182,.228],far:[-.318,.345,-.316],nl:[-.299,.32,.227],waist:1.342}],
    [18,{hip:[.03,.86,-.016],body:[.052,1.67,-.271],head:[.114,1.066,-.158],near:[.554,.572,.338],far:[.455,.239,-.493],nl:[-.475,.206,.19],nt:[.08,.672,-.169],fl:[.488,.141,-.181],np:[.05,-.896,.337],waist:1.031},'brake'],
    [22,{...planted,hip:[-.079,.925,.023],body:[.126,1.012,-.236],near:[.51,.343,.337],far:[.64,.414,-.211]}]
  ],
  throw:[
    [1,{grip:.477,hip:[-.056,.854,.04],body:[.073,1.104,-.282],head:[.079,1.051,-.118],near:[.176,.298,.487],far:[.519,.328,-.414],waist:.937},'brake'],
    [5,{grip:.076,hip:[.101,.793,.02],body:[.087,1.332,-.456],head:[.094,1.122,-.172],near:[.718,.361,.238],far:[.735,.246,-.26],fp:[.25,-.78,-.64],np:[.1,-.813,.62],fr:[.255,.21,.347],nr:[-.275,-.213,-.376],fl:[.456,.141,-.192],nl:[-.57,.163,.161],waist:1.05},'drive'],
    [8,{grip:.967,hip:[.162,.934,.028],body:[.034,1.586,-.251],near:[.737,.609,.17],far:[.77,.6,-.195],head:[.03,1.16,-.052],nl:[-.477,.244,.148],nt:[.145,.778,-.21],waist:1.1},'flow'],
    [12,{hip:[.156,1.007,-.023],body:[-.064,2.256,-.318],near:[1.081,.755,-.033],far:[.599,.826,-.354],head:[.008,1.118,.058],nl:[-.39,.344,.179],nt:[.287,.939,-.355],waist:1.363},'snap'],
    [16,{grip:.174,hip:[.118,.939,-.041],body:[.036,2.494,-.337],near:[1.089,.438,-.134],far:[.427,.54,-.437],waist:1.575,nl:[-.44,.246,.176]}],
    [23,{hip:[-.04,.895,.036],body:[.124,1.479,-.264],head:[.061,1.071,-.147],far:[.447,.323,-.431],near:[.54,.21,.458],waist:.974,...planted},'brake']
  ]
}

const kicks:Partial<Record<Action,Key[]>>={
  kick:[
    [2,{hip:[-.125,.88,.083],body:[.128,1.023,-.163],head:[.061,1.071,-.119],far:[.622,.572,-.189],near:[.278,.448,.31],fl:[.443,.226,-.168],ft:[.093,1.338,-.251],waist:.918},'brake'],
    [5,{hip:[-.038,1.006,.064],body:[.163,.695,.095],head:[.039,1.026,-.036],far:[.571,.617,-.149],near:[.006,.342,.473],fl:[.224,.789,-.377],ft:[.204,1.089,-.461],fk:[.719,.871,-.411],nl:[-.407,.143,.162],nt:[0,.224,0],waist:.631},'brake'],
    [7,{hip:[.056,1.056,.033],body:[.149,.479,.278],near:[-.141,.299,.434],far:[.464,.567,-.174],fl:[.593,1.026,-.385],ft:[.152,1.214,-.385],fk:[.492,.941,-.255],nl:[-.332,.141,.143],nt:[0,.072,0],waist:.36},'flow'],
    [10,{hip:[.126,1.012,.036],body:[.127,.431,.436],head:[.078,1.048,.079],near:[-.637,.253,.367],far:[.421,.552,-.038],np:[-.812,-.4,.42],fp:[.28,-.892,-.373],fl:[1.313,1.224,-.096],ft:[-.022,1.346,.162],fk:[.238,.96,-.201],nl:[-.348,.141,.166],nt:[0,.026,0],nk:[.53,.031,.85],waist:.322},'drive'],
    [13,{hip:[.136,1.008,.046],body:[.077,.21,.477],head:[.09,.945,.062],near:[-.862,.231,.314],far:[.361,.485,.08],fl:[1.289,1.344,.161],ft:[.17,1.24,.249],fk:[-.078,1,.063],waist:.055},'brake'],
    [17,{hip:[.008,.982,.057],body:[.133,.423,.271],head:[.097,1.015,-.02],near:[-.356,.263,.406],far:[.47,.536,.025],fl:[.568,.822,.067],fk:[.677,.937,-.143],ft:[.035,1.226,-.431],waist:.399}],
    [22,{hip:[-.066,.853,.051],body:[.134,1.062,-.309],head:[.115,1.112,-.149],near:[.581,.393,.28],far:[.633,.286,-.31],fl:[.514,.141,-.195],nl:[-.419,.215,.199],ft:[0,1.338,0],nt:[.112,.485,-.22],waist:.925,fk:[.991,.069,-.236]},'drive']
  ],
  sweep:[
    [2,{...lowStance,hip:[-.102,.7,.045],body:[.151,1.062,-.13],far:[.481,.458,-.233],near:[-.116,.244,.394],fl:[.451,.282,-.254],ft:[.133,1.275,-.348]},'brake'],
    [5,{hip:[-.111,.563,.052],body:[.224,.614,.246],head:[.121,1.012,-.004],waist:.487,far:[.477,.522,-.254],near:[-.563,-.068,.457],fl:[.685,.493,-.575],fk:[.69,.728,-.338],ft:[.013,1.514,.051],nl:[-.383,.141,.24],nt:[0,-.185,0],nk:[.475,.06,.91]}],
    [8,{hip:[.061,.553,.027],body:[.179,.369,.435],head:[.071,1.018,.036],waist:.159,far:[.417,.512,.006],near:[-.778,-.223,.399],np:[-.957,.12,.385],nr:[-.061,.25,-.127],fl:[1.264,.265,-.179],ft:[.071,1.369,.028],fk:[.213,.98,-.11],nl:[-.397,.141,.25],nt:[0,-.246,0],nk:[.43,.04,.942]},'drive'],
    [11,{hip:[.108,.555,.057],body:[.145,.053,.426],head:[.091,.883,.013],waist:-.132,far:[.329,.46,.172],near:[-.753,-.214,.357],fl:[1.24,.198,.407],ft:[.002,.942,.036],fk:[.262,.96,.032],nl:[-.432,.141,.218],nt:[0,-.214,0]},'flow'],
    [15,{hip:[.039,.567,.039],body:[.182,.261,.306],waist:.14,fl:[.707,.367,.297],ft:[.013,1.005,-.151],fk:[.713,.786,.17],near:[-.62,-.159,.497],far:[.384,.369,.239]}],
    [20,{...lowStance,body:[.199,.908,-.285],hip:[-.037,.677,.04],near:[.166,.283,.439],far:[.568,.426,-.221],head:[.114,1.02,-.16]},'brake']
  ],
  airPunch:[
    [0,{near:[.241,.369,.574],np:[-.629,-.566,.346],fp:[.214,-.623,-.772]}],
    [1,{hip:[-.07,.901,.001],body:[.073,1.174,-.235],far:[.413,.613,-.52],near:[.389,.572,.406],fl:[.248,.642,-.146],nl:[-.53,.422,.146],ft:[.105,1.312,-.521],nt:[.151,.867,-.562],fk:[.892,.569,-.267],waist:.922}],
    [4,strike(true,[.025,.931,.023],[.042,.323,-.532],[1.227,1.23,-.023],[.024,.315,-.919],{
      near:[-.512,.308,.389],np:[-.631,.2,.417],head:[.112,1.06,-.157],fl:[.374,.598,-.128],nl:[-.754,.351,.153],waist:.542
    }),'drive'],
    [7,{body:[.081,.14,-.663],head:[.152,.97,-.284],far:[1.118,.061,.084],near:[-.702,.355,.28],np:[-.921,-.21,.372],nl:[-.879,.485,.133],fl:[.27,.451,-.107],waist:.423},'brake'],
    [10,{body:[.155,.619,-.444],far:[.68,.176,-.081],near:[-.204,.143,.63],np:[-.943,.106,.315],fl:[.4,.353,-.09],nl:[-.623,.419,.233],waist:.679}]
  ],
  airKick:[
    [0,{near:[-.241,.374,.571],np:[-.81,.027,.441]}],
    [2,{hip:[-.065,.923,.068],body:[.132,.931,-.119],head:[.042,1.099,-.078],near:[.241,.465,.615],np:[-.584,-.319,.561],far:[.537,.496,-.18],fl:[.182,.801,-.278],nl:[-.617,.544,.109],ft:[.23,1.207,-.467],nt:[.151,.869,-.667],fk:[.875,.849,-.192],waist:.787},'brake'],
    [4,{hip:[.024,1.025,.031],body:[.034,.519,.387],head:[.081,1.08,-.095],far:[.341,.507,-.102],near:[-.563,.677,.521],np:[-.438,.077,.697],fl:[.689,1.069,-.202],fk:[.52,.928,-.096],ft:[.085,1.171,-.074],nl:[-.79,.622,.181],nk:[-.08,.191,.945],waist:.487}],
    [6,{hip:[.067,1.017,.055],body:[.091,.316,.644],head:[.142,1.077,-.063],far:[.286,.596,.108],near:[-.983,.605,.281],np:[-.82,-.46,.267],fl:[1.273,.839,-.051],fk:[.286,.97,-.059],ft:[.04,1.406,-.171],nl:[-.959,.491,.193],nt:[.132,1.055,-.886],nk:[-.143,.733,.411],waist:.287},'drive'],
    [11,{hip:[.099,1.024,.031],body:[.048,.123,.719],head:[.054,.994,-.021],far:[.228,.353,.142],near:[-1.071,.701,.23],np:[-.96,-.15,-.033],fl:[1.24,.633,.188],fk:[.369,.962,.023],ft:[.157,1.336,-.299],nl:[-.892,.515,.194],waist:.064},'flow'],
    [15,{hip:[-.018,.935,.029],body:[.172,.475,.267],head:[.134,1.039,-.121],near:[-.341,.231,.403],np:[-.56,-.66,-.148],far:[.44,.453,-.159],fl:[.649,.637,.018],ft:[.043,1.21,-.477],fk:[.795,.432,-.155],nl:[-.396,.403,.256],nt:[.21,.679,-.355],nk:[.405,.051,.906],waist:.641}]
  ]
}
// La frappe déplace la racine selon le même demi-cosinus que Combat.
// Les appuis sont écrits dans le repère du sol. Le pied libre change de
// position tant que la semelle est levée et s'y fixe à la réception.
const support:Partial<Record<Action,[number,number,number,number]>>={
  jab:[6,9,9,12],cross:[7,12,2,5],hook:[11,17,5,9],
  uppercut:[14,21,4,7],throw:[16,23,4,8]
}
function supports(f:FighterState,b:Pose,p:Pose):Pose{
  if(!f.onGround)return p
  const action=f.action,a=f.age
  const definition=move(f.id,action),stride=definition?.stride
  const advance=(age:number)=>{
    if(!stride)return 0
    const [start,end,length]=stride
    return length*.5*(1-cos(pi*span(age,start-1,end)))/cast[f.id].scale
  }
  const travel=advance(a)
  const settle=(home:P,foot:P):P=>{
    const u=smooth(span(foot[1],.142,.259))
    return [mix(home[0],foot[0],u),foot[1],mix(home[2],foot[2],u)]
  }
  const plant=(foot:P,x:number,z:number,u:number,lift=0):P=>[
    mix(foot[0],x-travel,u),Math.max(foot[1],.141+lift),mix(foot[2],z,u)
  ]
  const timing=support[action]
  if(timing){
    const [fa,fb,na,nb]=timing
    const front=smooth(span(a,fa,fb)),rear=smooth(span(a,na,nb))
    const heel=action==='jab'?.037:action==='hook'?.046:0
    p.fl=plant(b.fl,b.fl[0],b.fl[2],1-front,.055*sin(pi*front))
    p.nl=plant(settle(b.nl,p.nl),b.nl[0],b.nl[2],1-rear,heel*sin(pi*rear))
    return p
  }
  if(action==='kick'||action==='sweep'){
    const high=action==='kick'
    const step=smooth(span(a,0,4)),recover=smooth(span(a,20,(f.duration||definition!.duration)-1))
    const x=(high?-.348:-.402)+advance(12)
    const planted=plant(p.nl,mix(b.nl[0],x,step),mix(b.nl[2],high?.166:.242,step),1,.096*sin(pi*step))
    p.nl=plant(planted,b.nl[0]+travel,b.nl[2],recover,.071*sin(pi*recover))
    if(a<5){
      const start=smooth(span(a,2,5))
      p.fl=plant(p.fl,b.fl[0],b.fl[2],1-start)
      p.fl[1]=mix(.141,p.fl[1],start)
      p.ft=b.ft.map((v,i)=>mix(v,p.ft[i],start)) as P
    }else if(a>=15) p.fl=settle(b.fl,p.fl)
    return p
  }
  if(action==='skill'||action==='super'){
    if(f.id===2){
      p.nl=settle(b.nl,p.nl)
      p.fl=settle(b.fl,p.fl)
    }else if(action==='skill'&&f.id===0){
      p.nl=settle(b.nl,p.nl)
      const step=smooth(span(a,0,7))*(1-smooth(span(a,19,24)))
      p.fl=plant(b.fl,.66,-.147,step,.093*sin(pi*step))
    }else if(action==='skill'&&f.id===1&&a>=9){
      p.fl=plant(p.fl,b.fl[0]+advance(12),b.fl[2],smooth(span(a,9,11)))
      if(a>18)p.nl=settle(b.nl,p.nl)
    }else if(action==='skill'&&f.id===3){
      const step=smooth(span(a,4,9)),release=smooth(span(a,14,17))
      const heel=mix(b.nl[0],-.459+advance(9),step)
      p.nl=plant(p.nl,heel,mix(b.nl[2],.178,step),1-release,.098*sin(pi*step))
      if(a>21)p.nl=settle(b.nl,p.nl)
      if(a>=16)p.fl=plant(p.fl,b.fl[0]+advance(15),b.fl[2],smooth(span(a,16,18)))
    }else if(action==='super'&&f.id===0){
      const step=smooth(span(a,3,8))*(1-smooth(span(a,11,14)))
      if(a<=14)p.fl=plant(p.fl,.577+advance(9),-.18,step,.071*sin(pi*step))
      const kick=smooth(span(a,11,14))*(1-smooth(span(a,19,23)))
      p.nl=plant(p.nl,-.348+advance(16),.094,kick)
      if(a>=23){
        const leave=smooth(span(a,33,40))
        p.fl=plant(settle(b.fl,p.fl),.747+advance(23),-.164,1-leave,.109*sin(pi*leave))
      }
    }else if(action==='super'&&(f.id===1||f.id===3)){
      if(a<=(f.id===1?5:4)){
        if(f.id===3)p.fl=plant(p.fl,b.fl[0],b.fl[2],1)
        p.nl=plant(p.nl,b.nl[0],b.nl[2],1)
      }
      if(a>=(f.id===1?37:22))p.nl=settle(b.nl,p.nl)
      if(a>=(f.id===1?37:29))p.fl=settle(b.fl,p.fl)
    }
  }
  return p
}
// La main libre, le regard et le transfert de poids distinguent les écoles
// de combat. Les clés d'impact du membre qui frappe restent inchangées.
const countermoves:Partial<Record<Action,Patch>>[]=[
  {
    jab:{near:[.332,.486,.417],np:[-.652,-.874,.217]},
    uppercut:{head:[.037,1.055,.168]},
    kick:{near:[-.869,.317,.386],far:[.353,.653,-.069],np:[-.954,-.221,.2]}
  },
  {
    jab:{near:[-.148,.126,.583],np:[-.813,-.408,.42],head:[.177,1.008,-.199]},
    cross:{far:[.173,.184,-.561],fp:[-.768,-.447,-.242],head:[.152,1.124,-.18]},
    hook:{near:[.274,.41,.526],np:[-.611,-.726,.305],head:[.136,.962,-.149]},
    uppercut:{far:[.056,.167,-.56],fp:[-.737,-.564,-.308]},
    kick:{near:[-.267,.195,.552],far:[.478,.451,-.129],np:[-.839,-.328,.491],head:[.154,1.119,-.081]},
    sweep:{near:[-.649,-.081,.384],far:[.532,.426,-.103],np:[-.867,-.238,.41]},
    airPunch:{near:[-.372,.136,.563],np:[-.846,-.096,.379],head:[.159,1.132,-.326]},
    airKick:{near:[-.714,.391,.482],far:[.412,.503,.004],np:[-.715,-.421,.434]}
  },
  {
    jab:{near:[-.58,.639,.594],np:[-.633,.087,.518],head:[.041,.816,.091],grip:.662},
    cross:{far:[-.218,.673,-.655],fp:[-.731,-.264,-.629],head:[.051,1.38,-.048],grip:.593},
    hook:{near:[-.847,.471,.325],np:[-.73,.013,.745],head:[.085,.76,.101],grip:.629},
    uppercut:{far:[-.48,.241,-.699],fp:[-.742,-.636,-.211],grip:.673},
    kick:{near:[-.684,.837,.464],far:[.694,.74,-.133],np:[-.446,.031,.725],fp:[.162,-.681,-.532],head:[-.029,.868,.126],grip:.154},
    sweep:{near:[-.957,.281,.377],far:[.527,.843,.089],np:[-.726,.252,.458],fp:[.434,-.311,-.698],head:[.011,.741,.145],grip:.108},
    airPunch:{near:[-.29,.214,.652],np:[-.681,-.231,.632],head:[.059,.949,-.184],grip:.597},
    airKick:{near:[-.839,.842,.454],far:[.583,.591,-.162],np:[-.714,-.414,.45],grip:.217}
  },
  {
    jab:{near:[-.392,.495,.742],np:[-.675,.171,.711],head:[.175,1.001,-.236]},
    cross:{far:[.521,.568,-.401],fp:[-.488,-.652,-.557],head:[.139,1.328,-.217]},
    hook:{near:[-.411,.172,.51],np:[-.842,-.218,.459],head:[.191,.923,-.164]},
    uppercut:{far:[-.31,.089,-.691],fp:[-.608,.043,-.79]},
    kick:{near:[-.61,.118,.577],far:[.584,.713,-.042],np:[-.601,-.327,.539],fp:[.517,-.684,-.48],head:[.083,1.149,-.021]},
    sweep:{near:[-.793,-.013,.573],far:[.336,.707,-.176],np:[-.57,-.042,.673],fp:[.652,-.631,-.419]},
    airPunch:{near:[-.376,.894,.611],np:[-.832,.199,.403],head:[.193,1.012,-.326]},
    airKick:{near:[-.812,.793,.409],far:[.492,.602,-.174],np:[-.954,-.221,.2]}
  }
]
// Le poids est pris sur la jambe arrière avant le contact. La détente
// d'Echo monte au retour, celle de Smog et d'Oni repart vers le bas.
const windups=[
  [-.049,-.038,.052,-.014],
  [-.084,-.116,.138,-.076],
  [-.091,.055,-.192,.076],
  [-.107,-.144,.169,-.079]
].map(w=>w.map(v=>v*1.35))
function signature(f:FighterState,p:Pose,duration:number){
  const pose=countermoves[f.id][f.action]
  if(!pose&&f.action!=='throw')return p
  const {from,to}=move(f.id,f.action)!.hits[0]
  const a=f.age,returnAt=Math.min(to+6,duration-1)
  if(pose&&a<=returnAt){
    // Echo conserve le bras déjà ouvert de sa pirouette pendant le pied sauté.
    const start=f.id===2&&f.action==='airKick'?-6:0
    const accent=smooth(span(a,start,from))*(1-smooth(span(a,to,returnAt)))
    p=blend(p,pose,accent)
  }
  if(f.onGround&&(a<from||a>to)){
    const [x,y,twist,lean]=windups[f.id]
    const charge=a<from
    const weight=charge?sin(pi*span(a+1,0,from+1)):sin(pi*span(a,to,duration-1))
    const power=weight*(charge?1:.64)
    const side=charge?1:-1
    p.hip=[p.hip[0]+x*power*side,p.hip[1]+y*power,p.hip[2]]
    p.body=[p.body[0],p.body[1]+twist*power*side,p.body[2]+lean*power]
  }
  return p
}
// Privilégier les poses clés (principe des « favour keys ») : la charge
// s'attarde sur l'anticipation puis fouette jusqu'au contact, la pose de
// contact reste tenue pendant les images actives, et le retour reprend
// ensuite la courbe d'origine. L'image de contact reste celle du moteur.
const favoured=new Set(['jab','cross','hook','kick','sweep'])
function favour(f:FighterState,age:number){
  const data=move(f.id,f.action)
  if(!data||data.hits.length!==1||!f.onGround||!favoured.has(f.action))return age
  const {from,to}=data.hits[0]
  if(from<3)return age
  if(age<=from)return from*Math.pow(age/from,1.45)
  const held=from+(to-from)*.4
  if(age<=to)return from+(age-from)*.4
  const end=f.duration||data.duration
  return held+(age-to)*(end-held)/Math.max(1,end-to)
}
function normal(f:FighterState,b:Pose,keys:Key[]){
  const p=play(b,favour(f,f.age),keys)
  const last=keys[keys.length-1][0]
  const duration=f.duration||move(f.id,f.action)?.duration||last+2
  const pose=f.age<=last?p:blend(p,b,smooth(span(f.age,last,duration-1)))
  return supports(f,b,signature(f,pose,duration))
}

// Réception. Le bassin bascule avec le manteau. La nuque et les avant-bras
// ont leur propre rebond bref avant l'arrêt complet.
const sprawl:Pose={
  grip:.096,
  hip:[.042,.265,-.006],body:[-.044,1.485,1.558],head:[.015,1.238,1.496],
  near:[-.084,-.057,.638],far:[-1.189,.003,-.534],
  np:[-.13,.06,.918],fp:[.052,.051,-1],
  nr:[.186,.104,-.219],fr:[.059,-.097,.205],
  nl:[.896,.194,.344],fl:[1.087,.151,-.295],
  nt:[-.128,.919,1.114],ft:[.047,1.343,1.338],
  nk:[.092,.672,.638],fk:[.118,.816,-.36],waist:1.482,tilt:1.419
}
const falling:Patch={
  grip:.219,
  hip:[.053,.675,.01],body:[.087,1.217,.946],head:[-.046,.963,1.02],
  near:[-.684,.608,.627],far:[.12,.692,-.57],np:[.951,-.07,.355],fp:[.378,.68,-.586],
  nl:[.382,.316,.436],fl:[.973,.541,-.038],nt:[-.013,.696,.393],ft:[-.027,1.31,.968],
  nk:[.095,.843,.545],fk:[.383,.865,-.23],waist:1.332,tilt:.778
}
const recoil:Patch={
  grip:.672,
  hip:[-.072,.929,.014],body:[.084,1.136,.349],head:[-.074,.89,.471],
  far:[.522,.761,-.374],near:[.239,.435,.514],fp:[.193,-.628,-.776],np:[-.623,-.671,.62],
  fl:[.593,.239,-.203],ft:[-.026,1.292,.218],nl:[-.456,.141,.201],waist:.963,tilt:.093
}
const landing:Patch={
  hip:[.065,.449,.002],body:[.123,1.374,1.212],head:[.019,1.109,1.077],
  near:[-.587,.233,.744],far:[-.729,.288,-.758],np:[.081,.9,.47],fp:[.068,.535,-.811],
  fl:[1.024,.347,-.262],nl:[.687,.241,.439],waist:1.422,tilt:1.106
}
const slam:Key[]=[
  [0,{hip:[.055,.282,.003],body:[.031,1.47,1.517],head:[.068,1.163,1.252],near:[-.22,.049,.692],far:[-1.062,.062,-.547],fl:[1.01,.324,-.239],nl:[.806,.318,.316],waist:1.419,tilt:1.286}],
  [2,{hip:[.062,.321,.003],body:[.024,1.46,1.586],head:[.01,1.158,1.509],near:[-.252,.144,.753],far:[-1.068,.128,-.603],fl:[1.044,.418,-.231],nl:[.747,.447,.331],waist:1.469,tilt:1.348},'brake'],
  [6,{hip:[.046,.264,-.011],body:[-.037,1.485,1.529],head:[.057,1.314,1.394],near:[-.131,-.057,.66],far:[-1.156,.03,-.568],nl:[.862,.188,.345],fl:[1.08,.199,-.297]},'drive'],
  [10,null]
]
// La masse apparente se lit dans le rebond. Le sac de Smog lui garde les
// épaules hautes. Echo laisse un genou replié. Les brassards d'Oni s'écartent.
const rest:Patch[]=[
  {head:[-.134,1.103,1.387],near:[-.231,-.059,.733],far:[-1.071,.055,-.597]},
  {head:[.132,1.164,1.392],near:[-.342,.201,.588],np:[-.149,.104,.98],far:[-.863,.092,-.682],nl:[.69,.211,.357]},
  {head:[-.038,1.056,1.349],near:[.084,-.057,.671],np:[.189,.085,.934],nl:[.487,.195,.267],nt:[-.058,.894,.43],nk:[.223,.949,.34],fl:[1.034,.158,-.19]},
  {head:[-.032,1.019,1.397],near:[-.641,-.057,.865],np:[.035,.236,.971],far:[-.713,.052,-.854],fp:[.228,.128,-.938],nl:[.873,.186,.472],fl:[.933,.177,-.438]}
]
function settle(f:FighterState,p:Pose):Pose{
  const age=f.age-(f.action==='ko'?20:0)
  let k=f.action==='rise'?1-smooth(span(age,0,5)):smooth(span(age,1,[10,7,12,6][f.id]))
  if(!f.onGround)k*=1-smooth(span(f.y,0,.739))
  return k>0?blend(p,rest[f.id],k):p
}
const getup:Key[]=[
  [0,sprawl],
  [3,{grip:.311,hip:[.012,.351,.035],body:[.168,1.016,1.029],head:[.091,1.052,.702],near:[-.477,-.176,.471],far:[-.422,-.084,-.447],np:[-.849,.142,.397],fp:[-.744,.39,-.44],nl:[.261,.184,.491],fl:[.787,.183,-.315],ft:[.014,1.231,.326],nt:[-.024,.733,.261],waist:1.046,tilt:.84},'brake'],
  [6,{grip:.177,hip:[-.083,.538,.013],body:[.214,.865,.158],head:[.217,.949,-.184],near:[-.416,-.211,.447],far:[.429,.163,-.424],nl:[-.216,.227,.403],fl:[.623,.141,-.264],nt:[.123,.43,-.322],ft:[0,1.318,0],nk:[.519,.449,.64],fk:[.804,.496,-.506],waist:.734,tilt:.254},'flow'],
  [9,{...lowStance,body:[.216,1.028,-.436],head:[.144,1.081,-.231],hip:[-.04,.758,.017],near:[.174,.209,.43],far:[.635,.467,-.218],tilt:-.098},'brake'],
  [12,null,'brake']
]
// La gravité discrète de Combat s'applique avant chaque déplacement. En
// retrouvant le temps restant, une balayette et un uppercut ont leur propre
// rythme de chute, sans mémoriser d'image précédente sur le client réseau.
export function untilLanding(f:FighterState){
  if(f.onGround) return 0
  const v=f.vy-gravity/(2*HZ)
  return Math.ceil((v+Math.sqrt(v*v+2*gravity*f.y))*HZ/gravity)
}
function reactionBase(f:FighterState,b:Pose):Pose{
  if(f.action==='hit'){
    const force=clamp((f.duration-10)/11)
    const p=play(b,f.age,[
      [0,{...recoil,body:[.04,.985,.19+.24*force],head:[-.099,.803,.36+.38*force],hip:[-.045,.955,.014]}],
      [2,{hip:[-.18,.93,.034],body:[.087,1.239,.25+.32*force],head:[.028,.899,.42+.33*force],far:[.432,.735,-.392],near:[.157,.531,.535],fl:[.594,.231+.101*force,-.23],ft:[-.019,1.358,.333]},'brake'],
      [Math.max(5,f.duration*.49),{hip:[-.158,.856,.021],body:[.231,.907,-.177],head:[.128,1.036,-.236],near:[.329,.318,.476],far:[.492,.47,-.227],fl:[.542,.141,-.195],ft:[0,1.326,0],tilt:0,waist:.916}],
      [f.duration-1,null,'brake']
    ])
    return p
  }
  if(f.action==='stun'){
    const s=sin(f.age*.381),u=cos(f.age*.242)
    const slack:Pose={...b,grip:.273,hip:[-.095+.078*s,.831+.047*u,.036*u],body:[.216+.077*s,.733+.188*u,-.342-.183*u],head:[.173+.119*s,.916+.149*s,-.467-.165*u],far:[.554+.049*u,-.007+.084*s,-.286],near:[-.131+.137*u,-.139+.054*s,.468],np:[-.84,-.426,.313],fp:[.097,-.792,-.669],fr:[.329,-.116,.038],nr:[-.223,.176,-.116]}
    return play(slack,f.age,[
      [0,{...recoil,far:[.053,.96,-.625],near:[-.152,.839,.731],np:[-.93,.23,.31]}],
      [5,{body:[.191,.581,.112],head:[.072,.831,.298],near:[-.55,.252,.385],far:[.541,.396,-.38]}],
      [10,null,'drive'],
      [f.duration-7,null],
      [f.duration-1,b]
    ])
  }
  if(f.action==='down')return settle(f,play(sprawl,f.age,slam))
  if(f.action==='rise')return settle(f,play(b,f.age,getup))
  if(f.action==='ko'){
    if(f.onGround&&f.age>=20)return settle(f,play(sprawl,f.age-20,slam))
    const land=Math.max(20,f.age+untilLanding(f))
    return settle(f,play(sprawl,f.age,[
      [0,{...b,...recoil,hip:[-.039,.926,.006],body:[.057,.91,.448],head:[.034,.875,.653]}],
      [5,{hip:[-.113,.983,.024],body:[.087,1.172,.623],head:[-.104,.888,.79],near:[-.562,.762,.62],far:[.32,.851,-.53],nl:[-.339,.242,.292],fl:[.711,.417,-.115],nt:[.171,.626,-.287],ft:[-.065,1.336,.364],tilt:.346},'brake'],
      [land*.6,falling],
      [land-3,landing,'drive'],
      [land,play(sprawl,land-20,slam),'drive']
    ]))
  }
  const left=untilLanding(f),length=Math.max(1,f.age+left)
  const recovery=clamp(length*.34,6,13)
  const k=length<=8?1:clamp((f.age+.6)/(length-recovery))
  const flight=blend({...b,...recoil},falling,smooth(k))
  const arch=sin(k*pi),hook=arch*smooth(1-span(length,10,22))
  flight.body[2]+=.119*arch
  flight.head[2]+=.174*arch
  flight.fl[1]+=.304*arch+.219*hook
  flight.nl[1]+=.201*arch+.116*hook
  flight.tilt+=.24*hook
  flight.hip[1]-=.081*hook
  const close=1-clamp(left/recovery)
  if(close===0)return flight
  if(close<.55)return blend(flight,landing,smooth(close/.55))
  return blend({...flight,...landing},play(sprawl,0,slam),smooth((close-.55)/.45))
}

// L’image de contact appartient au coup. Les gestes propres à chaque masque
// commencent ensuite, puis rejoignent la garde ou la réception de référence.
function rocked(f:FighterState,p:Pose):Pose{
  const time=f.duration-1
  const hard=clamp((time-(f.id===3?15:12))/8)
  const peak=Math.min(3,time*.23),release=time*.63
  if(f.id===1){
    // Smog cale les coudes contre le gilet. Le casque revient en dernier.
    return play(p,f.age,[
      [1,null],
      [peak,{grip:.821,hip:[-.163,.918,.04],body:[.147,.636,.157+.162*hard],head:[.034,.835,.277+.192*hard],
        near:[.146,.382,.683],far:[.588,.425,.078],np:[-.881,-.397,.292],fp:[.421,-.596,-.693],
        fl:[.51,.178+.082*hard,-.205],ft:[-.04,1.202,.157],nl:[-.608,.141,.205],waist:.758},'brake'],
      [peak+1.6,{body:[.296,.47,.088],head:[.121,.92,.189],near:[.185,.324,.639],far:[.522,.386,.239],grip:.987}],
      [release,{hip:[-.203,.835,.03],body:[.354,.711,-.309-.182*hard],head:[.313,.832,-.336-.144*hard],
        near:[.36,.222,.674],far:[.682,.11,.083],np:[-.684,-.625,.261],fp:[.453,-.619,-.55],
        fl:[.528,.141,-.223],ft:[0,1.324,0],waist:.65,tilt:-.098,grip:.681},'drive'],
      [time,null,'brake']
    ])
  }
  if(f.id===2){
    // Echo vrille les épaules et protège le côté de la visière, main ouverte.
    return play(p,f.age,[
      [0,null],
      [peak,{grip:.346,hip:[-.112,.97,.061],body:[.216,.348,.361+.122*hard],head:[-.055,.671,.421+.211*hard],
        near:[-.668,.777,.61],far:[.838,.377,-.156],np:[-.915,-.45,.249],fp:[.31,-.86,-.382],
        fl:[.63,.304+.176*hard,-.118],ft:[.043,1.286,.384],nl:[-.442,.141,.22],waist:.821,tilt:.184},'brake'],
      [peak+1.7,{near:[-.711,.884,.598],far:[.843,.292,-.148],nr:[-.223,.243,-.335],grip:.108}],
      [release,{hip:[-.117,.899,-.041],body:[.115,.877,-.282],head:[.168,.912,-.336],
        near:[.121,.771,.551],far:[.792,.131,-.311],np:[-.738,-.571,.375],fp:[.276,-.894,-.437],
        fl:[.49,.141,-.179],ft:[0,1.344,0],grip:.346,waist:.56,tilt:-.043},'drive'],
      [time,null,'brake']
    ])
  }
  // Oni reçoit le choc dans les épaules et repose tout son poids entre les appuis.
  return play(p,f.age,[
    [0,null],
    [peak,{grip:.93,hip:[-.156,.792,.027],body:[.139,.342,.143+.153*hard],head:[.015,.805,.212+.059*hard],
      near:[-.672,.455,.649],far:[.818,.621,-.119],np:[-.878,-.413,.371],fp:[.417,-.808,-.338],
      fl:[.624,.141,-.258],ft:[0,1.211,0],nl:[-.652,.141,.24],nt:[0,.178,0],waist:.59,tilt:.021},'brake'],
    [peak+2,{hip:[-.224,.748,.064],body:[.148,.237,.125],head:[.125,.885,.127],
      near:[-.773,.404,.498],far:[.868,.486,-.047],grip:.974}],
    [release,{hip:[-.168,.716,.036],body:[.287,.582,-.287],head:[.195,1.063,-.188],
      near:[-.313,.102,.727],far:[.803,.258,-.189],np:[-.937,-.277,.244],fp:[.493,-.741,-.386],
      waist:.624,tilt:-.074},'drive'],
    [time,null]
  ])
}
function dazed(f:FighterState,p:Pose):Pose{
  const a=f.age,wave=sin(a*.318),nod=cos(a*.446)
  const k=smooth(span(a,1,7))*(1-smooth(span(a,f.duration-9,f.duration-2)))
  if(!k)return p
  if(f.id===1)return blend(p,{
    hip:[-.178+.057*wave,.803+.046*nod,.053],body:[.308+.066*wave,.621+.083*wave,-.492-.123*nod],
    head:[.353,.659+.156*nod,-.537+.119*wave],
    near:[.262,.18+.068*wave,.679],far:[.722+.049*wave,.214+.124*nod,.038],
    np:[-.715,-.641,.33],fp:[.418,-.672,-.633],grip:.414+.226*nod
  },k)
  if(f.id===2)return blend(p,{
    hip:[-.146+.046*wave,.929+.038*nod,.06*wave],body:[.187,.435+.176*wave,-.21+.215*nod],
    head:[.256,.727+.227*wave,-.268+.224*nod],
    near:[-.339+.116*wave,.828+.108*wave,.622],far:[.637+.147*nod,.019+.078*wave,-.223],
    np:[-.889,-.665,.263],fp:[.19,-.773,-.659],grip:.175+.146*wave
  },k)
  return blend(p,{
    hip:[-.149+.063*wave,.658+.042*nod,.012],body:[.383,.697+.154*nod,-.427+.089*nod],
    head:[.31,.865+.188*wave,-.439+.122*wave],
    near:[.019+.097*wave,.042,.727],far:[.805,.188+.088*wave,-.191],
    np:[-.946,-.113,.409],fp:[.367,-.616,-.708],grip:.645+.246*wave
  },k)
}
// Au sommet de la trajectoire, le buste continue son mouvement après les
// jambes. La même courbe s'adapte aux trois temps de vol d'une balayette,
// d'une saisie et d'un uppercut. Les chutes très courtes gardent la réception.
function tossed(f:FighterState,p:Pose):Pose{
  const a=f.age,left=untilLanding(f)
  const duration=Math.max(f.action==='ko'?20:0,a+left)
  if(duration<=8||a>=duration-2)return p
  const k=smooth(span(duration,8,24))*smooth(span(a,0,duration*.254))*
    (1-smooth(span(a,duration*.622,duration-2)))
  if(!k)return p
  const u=smooth(span(a,duration*.197,duration*.726)),lift=sin(pi*u)
  if(f.id===1)return blend(p,{
    grip:.748-.491*u,body:[.304,.798+.311*u,p.body[2]-.176],head:[.135,.91,p.head[2]-.153],
    near:[.064-.657*u,.488-.132*lift+.06*u,.676+.162*lift+.122*u],far:[.51-.287*u,.446+.251*u,-.147],
    np:[-.629+1.398*u,-.668+.711*u,.331],fp:[.485,-.39+.575*u,-.746],
    fl:[.824,.752-.236*u,-.221],nl:[.031+.389*u,.292+.21*u,.427],
    nt:[.081,.517,.135+.596*u],ft:[.014,1.22,.733+.301*u],waist:1.101+.117*u
  },k)
  if(f.id===2)return blend(p,{
    grip:.127,body:[.225,.57+.506*u,p.body[2]+.187*lift],head:[-.043,.752+.284*u,p.head[2]+.116*lift],
    near:[-.844-.277*u,.776-.228*u,.634],far:[.789-.688*u,.215+.718*u,-.355],
    np:[-.822+.352*u,-.208+.451*u,.639],fp:[.551,-.508+.886*u,-.539],
    fl:[.965-.293*u,.549+.719*u,-.084],nl:[-.152+.612*u,.311+.017*u,.404],
    nt:[-.128,.439,.276+.238*u],ft:[-.06,1.169,.661+.642*u],
    waist:1.21+.194*u,tilt:p.tilt+.138*lift
  },k)
  return blend(p,{
    grip:.79-.412*u,body:[.021,.705+.293*u,p.body[2]-.067],head:[.048,.972,p.head[2]-.098],
    near:[-.858-.237*u,.319+.062*lift,.872],far:[.684-.442*u,.458-.159*lift,-.671],
    np:[-.756+.766*u,-.36+.116*u,.349],fp:[.342,.265,-.739],
    fl:[1.073,.668-.161*u,-.267],nl:[-.318+.974*u,.204+.068*u,.389+.208*u],
    nt:[-.035,.551,.088+.341*u],ft:[.012,1.162,.891],waist:1.102+.139*u
  },k)
}
function stagger(f:FighterState,b:Pose):Pose{
  const p=reactionBase(f,b)
  if(f.id===0||f.age===0)return p
  if(f.action==='hit'){
    // Sur une touche brève, garder le buste à portée de la relance.
    // Les trois pas supplémentaires d’Oni ne traduisent pas un coup plus fort.
    const d=f.duration-(f.id===3?3:0)
    const k=smooth(span(d,f.id===2?13:9,19))
    if(!k)return p
    const accent=rocked(f,p)
    return k<1?blend(p,accent,k):accent
  }
  if(f.action==='stun')return dazed(f,p)
  if(f.action==='launch'||f.action==='ko')return tossed(f,p)
  return p
}

// Kiba rassemble les mains du même côté avant la détente. Smog avance
// derrière son épaule. Echo alterne deux hauteurs et Oni arme au-dessus du crâne.
const windup:Patch={
  grip:.265,
  hip:[-.149,.839,.018],body:[.067,.106,-.218],head:[.082,.948,-.079],
  near:[-.367,.285,.388],far:[.082,.479,.259],np:[-.976,-.273,.05],fp:[.871,-.132,-.445],
  nr:[-.13,.477,-.372],fr:[.08,-.318,.284],waist:.377,fl:[.637,.16,-.116],nl:[-.54,.141,.182]
}
const palm:Patch={
  grip:.066,
  hip:[.138,.825,.015],body:[.068,1.416,-.466],head:[.116,1.087,-.142],
  near:[.714,.432,.143],far:[.735,.391,-.124],np:[.005,-.423,.944],fp:[.032,-.343,-.976],
  nr:[.216,.164,-.586],fr:[.216,-.164,.586],
  waist:1.04,fl:[.66,.141,-.147],nl:[-.57,.171,.179],ft:[0,1.405,0],nt:[.082,.724,-.094]
}
const charge:Patch={
  grip:.97,
  hip:[.138,.769,.037],body:[.186,.562,-.731],head:[.091,1.149,-.237],
  near:[-.136,.224,.438],far:[.744,.354,.178],np:[-.873,-.212,.439],fp:[.637,-.612,-.45],
  nr:[.062,.17,-.28],fr:[.07,.08,.23],waist:.683,nl:[-.789,.282,.097],fl:[.577,.409,-.23],
  nt:[.094,.946,-.386],ft:[.187,1.164,-.071],fk:[.8,.19,-.65],nk:[.521,.084,.813]
}
const raised:Patch={
  grip:.859,
  hip:[-.119,1.058,.03],body:[.081,1.126,.15],head:[.029,1.038,.052],
  near:[-.417,1.262,.263],far:[-.15,1.263,-.257],np:[-.043,.224,.973],fp:[.41,.138,-.82],
  fr:[-.01,-.16,.11],nr:[-.134,.16,-.169],waist:.807,
  fl:[.425,.665,-.173],nl:[-.459,.141,.178],ft:[.186,1.316,-.342],fk:[.875,.672,-.368]
}
const hammer:Patch={
  grip:1,
  hip:[.126,.606,.04],body:[.097,1.951,-.981],head:[.174,1.108,-.547],
  near:[.887,-.412,.287],far:[.495,.129,-.437],np:[.42,-.45,.53],fp:[-.349,-.852,-.187],
  nr:[-.047,.01,-.226],fr:[-.107,.055,.222],waist:1.043,
  fl:[.649,.141,-.361],nl:[-.618,.224,.23],ft:[0,1.504,0],nt:[.213,.975,-.192],
  fk:[.824,.39,-.684],nk:[.243,-.03,.921]
}
const kicksOff:Patch={
  grip:.44,
  hip:[-.084,.897,.033],body:[.192,.507,-.257],head:[.064,.983,-.164],waist:.538,
  far:[.381,.364,-.36],near:[-.577,.641,.293],fp:[.791,-.257,-.574],np:[-.633,.207,.521],
  fl:[.514,.335,-.244],ft:[.176,1.193,-.354],nl:[-.401,.141,.209],fk:[.866,.377,-.377]
}
const skills:Key[][]=[
  [
    [3,{grip:.497,hip:[-.086,.941,.024],body:[.078,.333,-.077],head:[.078,.945,-.064],near:[-.112,.578,.547],far:[.564,.322,.053],fl:[.546,.234,-.172]},'brake'],
    [7,windup],
    [9,{body:[.097,-.119,-.164],hip:[-.193,.805,.023],head:[.145,.89,-.202],near:[-.498,.27,.273],far:[-.012,.405,.247],fl:[.641,.141,-.137],waist:.212},'flow'],
    [12,palm,'drive'],
    [15,{hip:[.172,.846,.013],body:[.038,1.54,-.411],head:[.032,1.121,-.011],near:[.949,.494,.115],far:[.979,.454,-.097],nl:[-.564,.221,.172],nt:[.153,.868,-.253]},'brake'],
    [19,{hip:[.061,.885,-.007],body:[.019,1.227,-.101],head:[-.053,1.125,.039],near:[.668,.482,.398],far:[.703,.568,-.392],nl:[-.526,.141,.19],nt:[0,.652,0]},'brake'],
    [24,{grip:.538,hip:[-.085,.884,.014],body:[.126,.666,-.307],near:[.177,.22,.415],far:[.628,.293,-.216],fl:[.567,.229,-.174],waist:.845}]
  ],
  [
    [2,{hip:[-.11,.819,.025],body:[.193,1.176,-.48],head:[.085,1.086,-.21],far:[.704,.277,-.347],fp:[.181,-.264,-.937],near:[.296,.271,.458],fl:[.388,.316,-.19],nt:[.062,.527,-.106]},'brake'],
    [5,{...charge,body:[.161,.766,-.799],far:[.821,.297,-.013],fp:[.27,.14,-.96],fl:[.431,.563,-.216],nl:[-.823,.306,.11]},'drive'],
    [7,{...charge,far:[.839,.374,.068],fp:[.82,.25,-.4]},'brake'],
    [11,{hip:[.191,.778,.024],body:[.084,.377,-.801],head:[.125,1.09,-.284],far:[.795,.266,.21],fp:[.62,.176,-.58],near:[-.29,.279,.379],fl:[.744,.141,-.185],ft:[0,1.396,0],nl:[-.647,.362,.19],waist:.539},'flow'],
    [13,{hip:[.155,.747,.029],body:[.111,.838,-.433],near:[.204,.102,.492],np:[-.704,-.526,.39],far:[.589,.294,-.093],fp:[-.27,.129,-.931],nl:[-.458,.239,.226],nt:[.143,.973,-.265],waist:.916}],
    [15,strike(false,[.157,.946,.023],[.016,2.127,-.339],[1.193,1.698,.136],[.127,-.782,.064],{
      head:[.029,1.077,.018],far:[.163,.347,-.45],fp:[-.741,-.611,-.147],nl:[-.383,.241,.15],nt:[.157,.944,-.304],fl:[.53,.141,-.207],waist:1.241
    }),'drive'],
    [18,strike(false,[.135,1.065,.017],[.036,2.416,-.007],[.884,2.336,.08],[.755,-.433,.118],{
      head:[.017,1.159,.155],far:[-.173,.35,-.429],waist:1.523,nl:[-.311,.323,.187],nt:[.248,1.122,-.552]
    }),'brake'],
    [23,{hip:[.041,.962,.02],head:[.049,1.083,-.085],body:[.217,1.751,-.294],near:[.663,.589,.258],far:[.369,.105,-.496],nl:[-.435,.186,.202],nt:[.079,.774,-.106],waist:1.183}],
    [27,{hip:[-.086,.834,.03],body:[.187,1.012,-.384],far:[.62,.185,-.171],near:[.397,.189,.448],np:[-.879,.096,.313],...planted,waist:.876}]
  ],
  [
    [3,{...kicksOff,near:[-.342,1.005,.617],fp:[.506,-.722,-.214],fl:[.334,.63,-.251],fk:[.846,.643,-.269]},'brake'],
    [5,{hip:[-.136,.994,.065],body:[.134,.912,.024],far:[.211,.328,-.483],fp:[.696,-.227,-.674],near:[-.355,1.052,.534],fl:[.438,.466,-.214],ft:[.03,1.398,-.334]},'flow'],
    [8,strike(true,[.092,.797,.034],[.053,.212,-.448],[.863,1.038,-.023],[.253,-.593,-.844],{
      grip:.134,head:[.125,.964,-.138],near:[-.717,.742,.464],np:[-.506,.229,.8],waist:.36,fl:[.573,.141,-.202],ft:[0,1.389,0],nl:[-.429,.196,.21],nt:[.128,.818,-.155]
    }),'drive'],
    [11,{body:[.212,.67,-.089],hip:[-.05,.929,.048],far:[.46,.262,.015],near:[.122,.188,.686],np:[.067,-.249,.845],waist:.856,nl:[-.465,.141,.225],nt:[0,.625,0]},'brake'],
    [14,strike(false,[.039,1.021,.002],[.066,2.221,-.165],[.91,1.551,.063],[.142,-.663,.842],{
      grip:.073,far:[.034,.714,-.463],fp:[-.212,.294,-.879],head:[.019,1.09,.06],waist:1.39,nl:[-.413,.261,.176],nt:[.228,1.101,-.326]
    }),'drive'],
    [18,{hip:[.084,1.071,.029],body:[.102,2.464,.018],near:[.776,.853,.123],far:[-.526,.347,-.517],head:[.024,1.157,.074],waist:1.475,nl:[-.471,.408,.204],nt:[.216,1.177,-.608]},'brake'],
    [23,{grip:.49,hip:[-.073,.862,.031],body:[.168,1.098,-.326],near:[.375,.211,.534],far:[.403,.33,-.486],head:[.084,1.062,-.142],waist:.923,...planted}]
  ],
  [
    [4,{hip:[-.106,.785,.033],body:[.17,1.398,-.346],head:[.084,1.069,-.183],near:[.593,.249,.433],far:[.834,.478,-.486],waist:.967}],
    [6,{hip:[-.143,.939,.036],body:[.101,1.273,-.121],near:[.467,.857,.601],far:[.58,.891,-.66],np:[-.451,.134,.894],fp:[.116,.152,-.915],fl:[.423,.461,-.221],ft:[.127,1.219,-.384]},'brake'],
    [7,{hip:[-.151,1.015,.034],body:[.091,1.211,.031],near:[.109,1.151,.619],far:[.249,1.174,-.568],np:[-.286,.163,.963],fp:[.32,.08,-.975],fl:[.423,.582,-.2]},'flow'],
    [9,raised,'brake'],
    [13,{hip:[-.08,1.078,.038],body:[.024,1.488,.241],head:[.121,1.13,-.032],near:[-.249,1.304,.219],far:[-.028,1.18,-.411],fl:[.506,.699,-.181],waist:.937},'flow'],
    [16,{hip:[.071,.914,.026],body:[.091,1.784,-.284],near:[.73,.972,.502],far:[.048,.642,-.569],fp:[.189,.903,-.396],fl:[.677,.333,-.254],ft:[.009,1.388,.082],nl:[-.602,.211,.201],nt:[.079,.726,-.123],waist:1.052},'drive'],
    [17,{hip:[.108,.788,.032],body:[.124,1.873,-.679],head:[.154,1.139,-.349],near:[1.026,.061,.41],far:[.109,.256,-.667],np:[.165,-.451,.777],fp:[-.958,-.302,-.878],fl:[.68,.221,-.335],nl:[-.618,.235,.215]},'flow'],
    [18,hammer,'drive'],
    [21,{hip:[.127,.606,.042],body:[.066,2.083,-1.06],head:[.154,1.189,-.643],near:[.947,-.414,.22],far:[.353,.197,-.52],nl:[-.676,.224,.22]},'brake'],
    [27,{hip:[.106,.738,.025],body:[.144,1.766,-.752],head:[.109,1.124,-.327],near:[.738,-.161,.369],far:[.442,.067,-.447],nl:[-.511,.141,.159],nt:[0,.495,0],waist:1.06}],
    [32,{hip:[-.105,.831,.013],body:[.194,.953,-.486],head:[.102,.993,-.154],near:[.149,.171,.46],far:[.523,.174,-.326],fl:[.534,.243,-.198],waist:.92},'brake']
  ]
]

const roar:Patch={
  hip:[-.079,.977,.013],body:[.116,.533,.085],head:[.015,.885,.076],
  near:[-.804,.641,.308],far:[.918,.716,-.413],np:[-.65,-.675,.029],fp:[.51,-.654,-.46],
  fl:[.53,.141,-.208],nl:[-.509,.141,.182],waist:.731
}
const echoLow=strike(true,[.066,.849,.023],[.022,.259,-.342],[.963,1.083,-.008],[.16,-.527,-.668],{
  grip:.121,head:[.065,.975,-.159],near:[-.797,.613,.379],np:[-.726,.013,.41],waist:.382,
  fl:[.606,.141,-.15],ft:[0,1.327,0],nl:[-.458,.197,.183],nt:[.122,.852,-.19]
})
const echoHigh=strike(false,[.112,1.001,-.017],[-.045,2.127,-.119],[.946,1.647,.072],[.083,-.714,.83],{
  grip:.073,far:[-.261,.366,-.549],fp:[-.262,-.418,-.749],head:[.017,1.122,.097],waist:1.298,
  nl:[-.397,.297,.178],nt:[.272,1.05,-.431],fl:[.506,.141,-.189],fk:[.91,.068,-.343]
})
const superClips:Key[][]=[
  [
    [0,{hip:[-.106,.896,.031],body:[.137,.504,-.222],head:[.139,.787,-.183],near:[.348,.479,.473],far:[.462,.398,.278],np:[-.847,-.281,.49],fp:[.761,-.256,-.514],waist:.633}],
    [4,{hip:[-.11,.687,.051],body:[.186,.735,-.648],head:[.147,1.06,-.272],near:[-.237,.132,.426],far:[.854,.304,.083],np:[-.984,-.171,.108],fp:[.335,-.844,-.382],fl:[.664,.152,-.187],nl:[-.622,.188,.169],nt:[.082,.762,-.127],waist:.864},'brake'],
    [7,{hip:[.055,.775,.041],body:[.087,1.486,-.618],near:[.398,.291,.447],far:[.448,.064,-.536],fp:[.09,.12,-.934],nl:[-.745,.287,.172],nt:[.17,1.028,-.419],waist:1.08},'drive'],
    [9,strike(false,[.203,.876,-.012],[-.019,2.365,-.416],[1.381,1.347,.052],[.036,-.748,.663],{
      head:[.087,1.101,-.129],far:[-.284,.173,-.353],fp:[-.751,-.521,-.35],nl:[-.622,.33,.193],nt:[.283,1.276,-.494],fl:[.577,.141,-.18],waist:1.292
    }),'drive'],
    [11,{hip:[.218,.831,.013],body:[.068,2.431,-.448],near:[1.121,.427,-.041],nl:[-.365,.347,.231],nt:[.132,.876,-.33],fl:[.444,.141,-.136],waist:1.4},'brake'],
    [14,{hip:[.035,1.028,.048],body:[.091,1.194,.126],head:[.063,1.066,-.013],near:[-.356,.094,.554],np:[.05,-.682,.715],far:[.52,.484,-.263],fp:[.264,-.871,-.33],nl:[-.337,.141,.094],nt:[0,.193,0],fl:[.417,.947,-.264],ft:[.176,1.138,-.316],fk:[.671,.887,-.313],waist:.814}],
    [16,{hip:[.177,1.034,.036],body:[.044,.381,.586],head:[.054,1.015,.052],near:[-.937,.379,.32],np:[-.19,-.84,.4],far:[.247,.523,.056],nl:[-.348,.142,.094],nt:[0,-.061,0],fl:[1.292,1.484,-.117],ft:[-.015,1.397,.24],fk:[-.212,.975,-.246],waist:.261},'drive'],
    [18,{hip:[.199,1.024,.065],body:[.078,.124,.62],near:[-.942,.561,.597],far:[.316,.362,.224],fp:[-.126,-.13,-.97],fl:[1.309,1.364,.217],fk:[-.079,1,.05],ft:[.132,1.128,.237],waist:-.048},'brake'],
    [21,{hip:[-.043,.768,.038],body:[.166,.958,-.277],head:[.157,1.017,-.136],near:[.363,.161,.616],far:[.05,.216,-.502],fp:[-.586,-.144,-.753],nl:[-.474,.172,.182],nt:[.079,.633,-.104],fl:[.637,.416,-.182],ft:[.122,1.374,-.39],fk:[.87,.252,-.346],waist:.85}],
    [23,{hip:[.063,.724,-.012],body:[.101,1.453,-.562],near:[.374,.283,.533],np:[-.054,-.157,.924],far:[.276,.249,-.474],fp:[-.342,-.788,-.809],fl:[.822,.189,-.184],ft:[.024,1.34,.174],nl:[-.647,.254,.139],nt:[.183,1.079,-.286],waist:1.067},'drive'],
    [25,strike(true,[.241,.879,.037],[.022,.481,-.463],[1.53,1.341,-.009],[.034,-.829,-.52],{
      head:[.117,1.069,-.183],near:[-.447,.241,.383],np:[-.247,-.257,.912],fl:[.747,.141,-.164],ft:[0,1.412,0],nl:[-.547,.277,.128],nt:[.075,1.183,-.455],waist:.652
    }),'drive'],
    [28,{hip:[.246,.873,.054],body:[.018,.199,-.503],far:[1.226,.347,.109],near:[-.646,.301,.349],waist:.485},'brake'],
    [32,{hip:[.153,.768,.028],body:[.156,.128,-.433],far:[.89,.165,.118],near:[-.496,.214,.368],head:[.159,.917,-.257],nl:[-.57,.221,.153],nt:[.145,.871,-.233],waist:.315}],
    [39,{hip:[-.115,.866,.012],body:[.129,.931,-.394],head:[.097,1.063,-.164],far:[.502,.263,-.309],near:[.204,.36,.374],nl:[-.532,.141,.172],nt:[0,.631,0],fl:[.589,.272,-.206],ft:[.046,1.275,-.136],waist:.784}]
  ],
  [
    [0,roar],
    [5,{hip:[-.139,.845,.017],body:[.24,.967,-.489],head:[.139,.963,-.27],near:[-.272,.338,.527],far:[.751,.176,-.335],fp:[.036,.273,-.971],fl:[.457,.267,-.221],ft:[.082,1.185,-.218],waist:.875}],
    [9,{...charge,body:[.155,.418,-.884],far:[.993,.252,.024],fp:[.285,.217,-.832],nl:[-.847,.332,.143],fl:[.573,.588,-.272]},'drive'],
    [12,{...charge,body:[.153,.132,-.865],hip:[.233,.793,.02],head:[.122,.934,-.294],far:[.959,.343,.142],fp:[.615,.078,-.76],near:[-.425,.17,.479],nl:[-.704,.386,.134],fl:[.745,.165,-.161],ft:[0,1.431,.065],waist:.476},'drive'],
    [15,{hip:[.211,.772,-.022],body:[.211,.046,-.831],far:[.962,.158,.267],near:[-.589,.391,.199],nl:[-.388,.406,.219],fl:[.495,.141,-.156],waist:.389},'brake'],
    [18,{hip:[.061,.879,.037],body:[.155,1.067,-.355],head:[.062,1.112,-.119],far:[.757,.237,-.469],fp:[-.19,-.193,-.94],near:[.148,.226,.59],np:[-.812,.062,.589],nl:[-.452,.291,.186],nt:[.103,.837,-.246],waist:1.034}],
    [20,strike(false,[.184,.939,.012],[-.071,2.415,-.297],[1.321,1.373,.069],[.006,.038,.973],{
      head:[.062,1.17,-.033],far:[-.274,.356,-.395],fp:[-.913,-.354,-.264],nl:[-.518,.321,.143],nt:[.236,1.068,-.356],fl:[.47,.141,-.193],waist:1.454
    }),'drive'],
    [23,{hip:[.172,.875,-.031],body:[.096,2.517,-.419],near:[.892,.501,-.188],far:[-.262,.25,-.437],waist:1.582},'brake'],
    [26,{hip:[-.023,.766,.025],body:[.166,1.268,-.596],head:[.163,.973,-.317],near:[.362,.024,.277],far:[.322,.087,-.243],np:[-.626,-.407,.617],fp:[-.403,-.524,-.658],nl:[-.567,.174,.165],fl:[.594,.141,-.184],nt:[.06,.762,-.108],waist:1.029}],
    [29,strike(true,[.241,.936,.028],[.057,.623,-.299],[1.339,1.706,-.05],[.092,-.923,-.151],{
      near:[.72,.667,.215],np:[.378,-.639,.613],head:[.061,1.11,.021],nl:[-.365,.281,.154],nt:[.19,1.12,-.352],fl:[.529,.141,-.165],waist:.916
    }),'drive'],
    [32,{hip:[.218,1.076,.042],body:[.074,.954,.131],head:[.028,.982,.194],near:[.503,1.054,.227],far:[.621,1.087,-.117],nl:[-.262,.523,.157],nt:[.294,1.128,-.716],waist:1.045},'brake'],
    [37,{hip:[.051,1.021,.04],body:[.113,1.17,.142],head:[.021,1.039,.111],near:[.388,.917,.571],far:[.593,.891,-.478],nl:[-.382,.301,.163],nt:[.203,.923,-.347],waist:.966}],
    [43,{hip:[-.105,.82,.057],body:[.243,.93,-.399],head:[.134,1.035,-.268],near:[.145,.033,.478],far:[.427,.126,-.449],...planted,waist:.814},'drive']
  ],
  [
    [0,{...roar,hip:[-.032,1.011,.033],body:[.019,.067,.039],head:[.041,.681,.083],near:[-.945,.596,.33],np:[-.583,-.275,-.049],far:[.99,.599,-.139],waist:.307}],
    [4,{...kicksOff,hip:[-.054,.779,.013],head:[.103,.895,-.224],near:[-.106,.481,.498],np:[-.326,-.324,.479],far:[.395,.212,.167],fl:[.552,.141,-.175],ft:[0,1.378,0]},'brake'],
    [8,echoLow,'drive'],
    [11,{hip:[.062,.952,.039],body:[.062,1.274,-.358],far:[.569,.529,-.348],near:[.119,.442,.627],np:[-.64,-.489,.591],waist:.954,nl:[-.463,.207,.185]},'flow'],
    [13,echoHigh,'drive'],
    [15,{hip:[.015,.887,.011],body:[.228,1.441,-.201],near:[.594,.647,.405],far:[.309,.149,-.461],waist:1.095,nl:[-.436,.213,.194]},'flow'],
    [18,strike(true,[.123,.915,.025],[.064,.294,-.213],[.986,1.291,-.084],[.168,-.782,-.652],{
      grip:.089,head:[.052,.998,-.018],near:[-.461,.892,.676],np:[-.667,-.293,.478],waist:.507,
      nl:[-.427,.141,.205],nt:[0,.572,0],fl:[.551,.292,-.161],ft:[.136,1.313,-.341]
    }),'drive'],
    [20,{hip:[-.094,.833,.031],body:[.184,.812,-.476],head:[.124,1.037,-.246],near:[.403,.315,.583],far:[.517,.288,.093],np:[-.556,-.789,-.022],fp:[.264,-.462,-.825],fl:[.514,.24,-.173],waist:.835},'snap'],
    [23,{...palm,hip:[.175,.767,.021],body:[.109,1.581,-.516],near:[.849,.437,.116],far:[.872,.404,-.092],nl:[-.617,.274,.197],nt:[.191,.96,-.294]},'drive'],
    [26,{hip:[.199,.862,.037],body:[.127,1.707,-.555],near:[1.041,.442,.144],far:[.977,.391,-.153],head:[.094,1.155,-.221],nl:[-.529,.441,.124],nt:[.221,1.016,-.59]},'brake'],
    [31,{grip:.396,hip:[-.007,1.03,.026],body:[.061,.85,.153],head:[.04,.883,.089],near:[.024,.924,.625],np:[-.87,.16,.38],far:[.657,.897,-.324],nl:[-.432,.141,.176],nt:[0,.652,0],fl:[.315,.643,-.179],ft:[.12,1.276,-.43],waist:.779}],
    [37,{grip:.795,hip:[-.077,.912,.023],body:[.153,.599,-.191],head:[.153,.962,-.134],far:[.607,.414,-.205],near:[-.34,.337,.439],np:[-.89,.17,.46],...planted,waist:.685}]
  ],
  [
    [0,{...roar,hip:[-.073,.809,.048],body:[.19,.684,-.181],near:[-.882,.479,.423],np:[-.218,-.044,.89],far:[.898,.414,-.344],head:[.128,.944,-.163]}],
    [4,{hip:[-.109,.669,.024],body:[.269,1.061,-.541],near:[.39,.191,.377],np:[-.638,.02,.79],far:[.583,.199,-.123],fp:[.07,-.949,-.235],head:[.172,1.041,-.348],fl:[.673,.141,-.196],nl:[-.653,.141,.233],waist:.868},'brake'],
    [6,{hip:[-.073,.918,.047],body:[.153,1.184,-.346],near:[.377,.748,.738],far:[.523,.764,-.617],np:[-.592,.118,.864],fp:[.259,.123,-.926],fl:[.535,.428,-.169],nl:[-.599,.184,.197],waist:1.021},'drive'],
    [8,{...raised,hip:[-.028,1.161,.04],body:[.042,1.441,.102],head:[.073,1.138,-.017],near:[-.372,1.258,.257],far:[-.14,1.253,-.22],fl:[.407,.832,-.142],nl:[-.46,.346,.184],nt:[.261,.94,-.512],fk:[.827,.572,-.28],waist:1.035},'drive'],
    [12,{hip:[.047,1.214,.028],body:[.076,1.392,.24],near:[-.466,1.284,.232],far:[-.354,1.277,-.226],nl:[-.551,.548,.21],nt:[.284,1.042,-.686],fl:[.468,.732,-.252],ft:[.095,1.413,-.429],waist:.99},'brake'],
    [13,{hip:[.096,1.14,.033],body:[.077,1.511,-.021],near:[.354,1.304,.464],far:[.411,1.276,-.368],np:[-.158,.093,.891],fp:[-.326,.181,-.851],nl:[-.593,.515,.218],fl:[.643,.597,-.319]},'flow'],
    [14,{hip:[.151,.948,.033],body:[.168,1.536,-.509],head:[.093,1.132,-.267],near:[.984,.589,.315],far:[.982,.577,-.267],fp:[-.735,.198,-.735],nl:[-.651,.439,.226],fl:[.695,.393,-.397],ft:[.095,1.386,.022]},'drive'],
    [15,{hip:[.19,.751,.022],body:[.14,1.525,-.851],head:[.114,1.149,-.402],near:[1.081,-.057,.288],far:[1.047,-.093,-.206],np:[.152,-.065,.97],fp:[.188,-.157,-.955],nl:[-.645,.323,.217],fl:[.772,.216,-.364]},'flow'],
    [16,{...hammer,hip:[.213,.626,.016],body:[.133,1.522,-1.167],head:[.122,1.157,-.559],near:[.911,-.456,.239],far:[.872,-.429,-.197],np:[.284,-.085,.924],fp:[.294,-.135,-.932],nr:[-.044,.052,-.217],fr:[-.046,-.059,.221],fl:[.821,.141,-.362],nl:[-.628,.276,.25],nt:[.241,.982,-.244]},'drive'],
    [19,{hip:[.228,.602,.025],body:[.084,1.495,-1.131],head:[.143,1.216,-.629],near:[.937,-.419,.216],far:[.913,-.407,-.17],nl:[-.623,.237,.247]},'brake'],
    [23,{hip:[.176,.65,.028],body:[.142,1.435,-1.067],head:[.148,1.112,-.556],near:[.856,-.396,.392],far:[.831,-.338,-.361],nl:[-.568,.16,.22],nt:[.021,.634,-.059]}],
    [29,{hip:[.043,.788,.023],body:[.163,.935,-.679],head:[.117,1.031,-.23],near:[.015,-.09,.523],np:[.11,-.084,.96],far:[.561,-.004,-.55],fl:[.654,.304,-.193],ft:[.136,1.254,-.253],nl:[-.544,.141,.159],nt:[0,.592,0],waist:.84}],
    [35,{...roar,hip:[-.077,.948,.037],body:[.125,.621,.024],head:[.061,.961,.049],near:[-.588,.487,.491],np:[-.231,.282,.89],far:[.793,.517,-.217]},'brake']
  ]
]

// Victoires. Le jeu reste en vue latérale, puis les torses s'ouvrent vers
// le public. Le pas d'approche est commun et les gestes finaux sont propres à chacun.
const presentation:Patch={
  hip:[-.063,1.052,.017],body:[.096,.44,-.128],head:[.085,.836,-.139],waist:.541,tilt:0,
  near:[-.176,.136,.449],far:[.421,.101,-.162],np:[-.756,.201,.602],fp:[.312,-.25,-.895],
  nl:[-.455,.141,.201],fl:[.496,.269,-.148],nt:[0,.124,0],ft:[.155,.912,-.235]
}
const square:Patch={
  hip:[-.021,1.116,.016],body:[.052,.237,.013],head:[.058,.416,-.062],waist:.287,
  nl:[-.408,.141,.146],fl:[.356,.141,-.109],nt:[0,-.078,0],ft:[0,.671,0],
  nk:[.035,.051,.985],fk:[.683,.045,.737]
}
const wins:Key[][]=[
  [
    [11,presentation],
    [20,{...square,head:[.129,.499,-.145],near:[-.442,-.111,.264],far:[.309,.309,.356]},'brake'],
    [30,{hip:[-.052,1.104,.016],body:[.05,.403,-.031],head:[.155,.446,-.123],far:[.414,.859,.234],fr:[.154,.21,.306],fp:[.664,-.644,.274]}],
    [38,{head:[.041,.292,.021],far:[.445,.865,.25],near:[-.489,-.079,.299]}],
    [47,{grip:1,hip:[.018,1.137,.017],body:[-.046,.179,.027],head:[.007,.215,.067],far:[.641,1.249,.14],fp:[.743,.07,.221],fr:[-.046,.058,.222],near:[-.407,-.095,.256]},'snap'],
    [60,{body:[-.015,.237,.066],head:[.028,.168,.006],far:[.69,1.18,.153]}],
    [79,{hip:[-.068,1.104,.014],body:[.069,.44,-.064],head:[.134,.348,-.082],far:[.13,.492,.353],fp:[.809,-.423,.244],near:[-.481,-.106,.266],waist:.361}]
  ],
  [
    [13,{...presentation,hip:[-.084,.951,.025],body:[.238,.557,-.267],near:[-.259,.028,.436],far:[.535,.174,-.141]}],
    [24,{...square,hip:[-.015,.919,.024],body:[.187,.236,-.071],head:[.232,.373,-.157],near:[-.058,.438,.413],far:[.166,.366,.371],np:[-.986,.084,.144],fp:[.893,.063,-.077],fl:[.516,.141,-.095],nl:[-.53,.141,.11]}],
    [33,{grip:.083,hip:[.018,1.056,.027],body:[-.094,.139,.113],head:[-.236,.426,.068],near:[-.867,.227,.332],far:[.837,.814,.28],np:[-.684,-.569,.246],fp:[.674,-.706,-.211],fr:[.19,-.201,.321]},'snap'],
    [43,{hip:[.031,1.038,.023],body:[-.03,.241,.157],head:[-.18,.647,.137],near:[-.741,.114,.373],far:[.593,.933,.243],np:[-.874,-.296,.115],fp:[.891,-.325,-.243],fr:[.342,-.36,.067]}],
    [52,{grip:.938,body:[.038,.299,.11],head:[-.042,.557,.068],near:[-.683,.095,.349],far:[.428,.866,.277],fr:[.058,-.126,-.142]},'brake'],
    [61,{grip:.972,hip:[-.038,.93,.055],body:[.254,.258,-.107],head:[.219,.381,-.135],near:[-.543,.011,.454],far:[.583,.046,.198],np:[-.815,-.412,.244],fp:[.842,-.284,-.085],fr:[0,0,.19]},'drive'],
    [80,{hip:[-.076,1.027,.007],body:[.085,.342,-.018],head:[.069,.173,-.058],near:[-.475,-.057,.37],far:[.494,-.053,.132]}]
  ],
  [
    [8,{...presentation,grip:.311,body:[.079,.273,-.099],near:[-.622,.719,.583],far:[.582,.534,.186]}],
    [17,{...square,body:[.081,-.149,.093],head:[.073,.22,.186],near:[-.617,.847,.263],far:[.854,.336,.346],waist:-.14,fl:[.233,.398,-.108],ft:[.331,.371,-.363],fk:[.579,.213,.821]}],
    [27,{hip:[.046,1.009,.025],body:[.23,.444,-.135],head:[.213,.199,-.125],near:[.026,.343,.455],far:[.613,.133,.366],fl:[.371,.141,-.122],ft:[0,.634,0],waist:.313}],
    [34,{grip:.053,hip:[-.054,1.112,.008],body:[-.013,.142,.133],head:[-.141,.156,.014],near:[-.719,1,.273],far:[.613,1.115,.177],np:[-.76,.079,.263],fp:[.878,.052,-.19]},'snap'],
    [44,{body:[.052,.377,-.101],head:[.115,.327,-.167],near:[-.307,.937,.275],far:[.801,.629,.265],np:[-.961,.055,.134],fp:[.71,-.277,-.479]}],
    [59,{grip:.327,hip:[-.109,1.108,.049],body:[.088,.45,-.126],head:[.043,.244,-.149],near:[-.217,.864,.432],far:[.369,.091,.149],np:[-.978,.01,.215],fp:[.926,-.236,-.21],waist:.116}],
    [78,{head:[.14,.165,.027],near:[-.204,.871,.434],far:[.314,.137,.2],body:[.072,.401,-.084]}]
  ],
  [
    [12,{...presentation,body:[.27,.552,-.199],near:[-.341,.104,.443],far:[.536,.151,-.189]}],
    [22,{...square,hip:[-.049,.841,.021],body:[.264,.344,-.231],head:[.217,.481,-.195],near:[.039,.475,.501],far:[.214,.499,.483],np:[-.894,-.228,.376],fp:[.97,-.226,-.169],nl:[-.58,.141,.174],fl:[.592,.141,-.131]}],
    [36,{hip:[-.005,.817,.032],body:[.134,.217,-.113],head:[.159,.176,-.114],near:[.002,.316,.617],far:[.163,.321,.598]}],
    [45,{grip:1,hip:[.014,1.038,.017],body:[-.082,.144,.035],head:[-.241,.244,.056],near:[-.732,1.071,.243],far:[.741,1.07,.089],np:[-.887,.189,.205],fp:[.894,.201,-.16]},'snap'],
    [58,{body:[-.09,.06,.113],head:[-.233,.18,.148],near:[-.741,1.025,.266],far:[.812,1.073,.057]}],
    [69,{hip:[-.036,.804,.062],body:[.249,.203,-.171],head:[.215,.32,-.231],near:[-.705,.148,.4],far:[.745,.165,.224],np:[-.784,.318,.118],fp:[.924,.267,-.321]},'drive'],
    [80,{hip:[-.064,.961,.036],body:[.076,.259,-.057],head:[.094,.208,-.066],near:[-.619,.108,.443],far:[.681,.123,.123]},'brake']
  ]
]
function celebrate(f:FighterState,b:Pose):Pose{
  const p=play(b,f.age,wins[f.id])
  const s=sin(f.age*.067+f.id)*smooth(span(f.age,63,90))
  const bounce=f.id===2?sin(f.age*.316)*.023:0
  return {...p,
    hip:[p.hip[0]+s*.012,p.hip[1]+s*.008+bounce,p.hip[2]],
    body:[p.body[0]+s*.017,p.body[1]+s*.031,p.body[2]],
    head:[p.head[0]-.031*s,p.head[1]+.063*s,p.head[2]+bounce*1.6]
  }
}

// Le joueur garde tout son élan au sol mais redresse le buste à l'arrivée.
// Partager la place disponible couvre aussi deux dashes simultanés. Si le
// rival feinte à l'arrêt, laisser de la place à son masque en avant du pied.
function maskReach(id:number,p:Pose){
  // Projection horizontale de la distance bassin / nuque, capuche incluse.
  const length=id===0?.835:.947
  return (p.hip[0]-length*cos(p.body[0])*sin(p.body[2])+.044)*cast[id].scale
}
function brakeDash(f:FighterState,p:Pose,t:number,foe?:FighterState){
  if(!foe||foe.y>=.78)return p
  const gap=(foe.x-f.x)*f.facing
  if(gap>2.42||gap<=0)return p
  const space=gap-.456
  let room=.5*space
  if(foe.action==='idle'&&room<.52){
    const waiting=idle(foe,ready(t,foe.id))
    room=Math.min(room,space-maskReach(foe.id,waiting))
  }
  const scale=cast[f.id].scale
  const brake=(maskReach(f.id,p)-Math.max(-.063*scale,room))/scale*(1-smooth(span(foe.y,.09,.78)))
  if(brake>0){
    p.hip[0]-=.36*brake
    p.body[2]+=.84*brake
    p.head[2]+=.28*brake
  }
  return p
}

function sample(f:FighterState,t:number,path?:Footwork,foe?:FighterState):Pose{
  const b=ready(t,f.id)
  if(kataFor(f.id)){const k=kataPose(f,t,b);if(k)return k}
  if(f.action==='win')return celebrate(f,b)
  if(f.action==='skill') return normal(f,b,skills[f.id])
  if(f.action==='super') return normal(f,b,superClips[f.id])
  const attack=punches[f.action]??kicks[f.action]
  if(attack){
    if(f.action==='airPunch'||f.action==='airKick')return touchdown(f,b,normal(f,airborne(f,b),attack))
    return normal(f,b,attack)
  }
  switch(f.action){
    case 'hit':case 'stun':case 'launch':case 'down':case 'rise':case 'ko':return stagger(f,b)
    case 'walk':case 'back':return step(f,b,path,foe)
    case 'guard':case 'lowGuard':case 'crouch':case 'parry':case 'block':return defensive(f,t,b)
    case 'jump':case 'fall':return touchdown(f,b,airborne(f,b))
    case 'dash':return brakeDash(f,rush(f,b),t,foe)
    case 'backdash':return rush(f,b)
    default:return path?.landing?absorbLanding(f,b):idle(f,b)
  }
}

// Hauteur utile des accessoires arrière et des pans de manteau. Les rotations
// du bassin ne doivent pas faire traverser la scène au tissu lors d'une chute.
const restPad=[.041,.186,.051,.051]
const hemHeight=[.535,.723,.601,.535]
const rollingPad=[.078,.204,.179,.078]
const heelDepth=[.108,.134,.116,.108]
function fitFloor(f:FighterState,p:Pose):Pose{
  const lying=f.action==='rise'||f.action==='down'||f.action==='ko'||f.action==='launch'
  // En plongée, le bassin peut descendre sous la hauteur normale du
  // manteau. La marge s’annule avant que les semelles touchent le sol.
  const room=f.action==='airKick'?clamp(f.y-.35,0,.32):0
  let lift=lying?restPad[f.id]*smooth(span(p.tilt,.462,1.265)):Math.max(0,hemHeight[f.id]-p.hip[1]-room)
  if(f.action==='rise'){
    const brace=smooth(span(f.age,0,1.52))*(1-smooth(span(f.age,5,8)))
    lift=mix(lift,rollingPad[f.id],brace)
  }
  if(lift>0) p={
    ...p,hip:[p.hip[0],p.hip[1]+lift,p.hip[2]],
    near:[p.near[0],p.near[1]-lift*.69,p.near[2]],
    far:[p.far[0],p.far[1]-lift*.56,p.far[2]]
  }
  return p
}
// Projection de l'enveloppe de la semelle sur Y après rotation ZXY. Le pivot
// passe du talon à la pointe quand un combattant pousse sur son pied arrière.
function shoe(ankle:P,rotation:P,heel:number):P{
  const [x,y,z]=rotation
  if((x===0&&z===0)||ankle[1]>.483) return ankle
  const sy=sin(y),cy=cos(y),sz=sin(z),cz=cos(z),sx=sin(x)
  const rx=sz*cy+cz*sx*sy,rz=sz*sy-cz*sx*cy
  const pad=.093*Math.abs(rx)+Math.max(-.285*rz,heel*rz)+.14*(cz*cos(x)-1)
  return [ankle[0],Math.max(ankle[1],.141+pad),ankle[2]]
}
// Le coude décrit un arc devant le buste en passant de la garde au
// zénith. Une interpolation droite ferait basculer l’axe du bras.
function verticalPunch(p:Pose,near:boolean,gap:number,tall:number,weight:number,windup:boolean):Pose{
  const x=clamp(gap*.86,.026,.91)
  const reach:P=[x,1.479-.202*x,near?.503:-.497]
  const pull:P=[.794,-.466,near?.399:-.362]
  const arc=blend(p,{
    hip:[.086,1.071+.058*tall,.014],body:[-.058,near?2.104:.613,.122-.349*x],
    head:[-.083,1.109,.213-.145*x],
    ...(near?{near:reach,np:pull}:{far:reach,fp:pull})
  },weight)
  const glove=near?arc.near:arc.far,k=sin(pi*weight)
  if(windup){
    glove[0]+=.589*k
    glove[1]-=.202*k
    glove[2]+=.088*k
  }else{
    glove[0]+=.451*k
    glove[2]+=(near?.088:-.194)*k
  }
  return arc
}

// Retrouver la hauteur initiale avec la gravité discrète. Une cible debout
// qui vient de décoller ne doit pas faire replonger le poing à la reprise.
function launchOrigin(y:number,vy:number,n:number,scale:number){
  return y-(vy*n/HZ+.5*gravity*n*(n-1)/HZ**2)/scale
}

// Une relance peut trouver l'adversaire déjà à l'horizontale, ou presque
// au-dessus de la tête. L'épaule guide le poing vers le haut et la cheville
// accompagne les frappes plongeantes. Les appuis gardent leur trajectoire.
function fitHeight(f:FighterState,p:Pose,foe:FighterState):Pose{
  const a=f.action,def=move(f.id,a)
  if(!def||def.hits[0].shot||a==='throw'||a==='sweep')return p
  const scale=cast[f.id].scale,gap=(foe.x-f.x)*f.facing/scale,y=(foe.y-f.y)/scale
  // Le premier pas après le gel peut séparer deux sauteurs qui ont
  // échangé leurs côtés. Le poing conserve son élan au-dessus du masque,
  // puis redescend. Retrancher toute la visée ici inverserait le coude.
  const opening=def.hits[0],impactAge=f.age-foe.age
  const follow=a==='airPunch'&&gap<0&&y>.58&&foe.action==='launch'&&foe.age>0&&
    impactAge>=opening.from&&impactAge<=opening.to?1-smooth(span(foe.age,0,6)):0
  if(gap<-.55&&!follow||gap>2.12)return p
  // Dans les séries, la main suivante prend le relais au milieu des
  // deux fenêtres. Le dernier coup dispose d’un élan plus long.
  const {hits}=def
  const hit=hits.find((h,i)=>h.to+3>=f.age&&(!hits[i+1]||f.age<(h.to+hits[i+1].from)*.5))
  if(!hit)return p
  const start=hit.from-(hits[2]===hit?3.064:hits.length>1?2.36:3)
  const end=hit.to+(hits.length>1?2.36:4)
  const phase=smooth(span(f.age,start,hit.from))*(1-smooth(span(f.age,hit.to,end)))
  const amount=phase*Math.max(follow,smooth(span(gap,-.55,-.07)))*(1-smooth(span(gap,1.61,2.12)))
  if(!amount)return p
  const high=smooth(span(y,.58,1.33))
  const falling=foe.action==='launch'&&foe.y>0
  // La relance basse remonte sur plusieurs pas après le gel. L'autre gant
  // dégage la joue pendant le passage éventuel au Super. Un adversaire qui
  // commence seulement son saut en fin de fenêtre se traite à part.
  if(a==='uppercut'&&falling&&f.age<=10&&foe.age>=f.age-7){
    const origin=launchOrigin(y,foe.vy,Math.max(f.age-7,0),scale)
    const weight=amount*(1-smooth(span(origin,.202,.58)))*(1-smooth(span(f.age,7,10.6)))
    if(origin>.001&&weight)return blend(p,{
      far:[-.39,.166,-.712],near:[.964,-.076,.285],np:[.137,-.857,.394],body:[.119,2.172,-.441]
    },weight)
  }
  if(a==='uppercut'&&high){
    const reach=smooth(span(y,1.83,2.29))
    const height=amount*high*(1-smooth(span(f.age,7,10))*(1-reach))
    const arc=.492*(1-smooth(span(f.age,5,7)))
    const close=1-smooth(span(gap,.04,.636))
    return blend(p,{
      body:[-.073,2.202,.043],head:[.008,1.108,.163],
      hip:[p.hip[0],p.hip[1]+.113*reach,p.hip[2]],
      near:[clamp(gap-.13,.326,.861)+arc-.279*close,1.224+.1*reach,.365+.128*close],np:[.327,-.762,.745]
    },height)
  }
  if(a==='uppercut'){
    const late=amount*smooth(span(f.age,7,10))*smooth(span(gap,1.015,1.318))
    if(late)return blend(p,{near:[1.07,.786,.185],body:[.02,2.184,-.211],np:[.116,-.877,.402]},late)
  }
  // Après la charge de Smog, le crochet peut cueillir un rival
  // au ras du sol ou le relancer au-dessus de sa propre épaule.
  if(a==='skill'&&f.id===1&&f.age>11&&f.age<19){
    const wind=smooth(span(f.age,12,15))*(1-smooth(span(f.age,15,19)))
    const n=falling?Math.max(0,Math.min(f.age-15,foe.age)):0
    const origin=launchOrigin(y,foe.vy,n,scale)
    const scoop=wind*(1-smooth(span(y,.06,.47)))*(falling&&origin>.001?1:.27)
    if(scoop)return blend(p,{
      near:[.959,.01,.242],np:[.174,-.838,.349],
      body:[.116,2.185,-.622],head:[.188,1.128,-.252]
    },scoop)
    const close=falling?wind*high*(1-smooth(span(gap,.11,.73))):0
    if(close)return blend(p,{
      near:[.226,1.242,.417],np:[.178,-.621,.744],
      body:[-.076,2.313,.156],head:[-.046,1.071,.171]
    },close)
  }
  // Le crochet cueille une cible à la verticale en diagonale. Le bassin
  // recule juste assez pour dégager le masque sous les jambes du rival.
  if(a==='hook'&&high){
    const weight=amount*high*(1-smooth(span(gap,.235,.89)))
    if(weight)return blend(p,{
      hip:[-.131,1.023,.022],body:[-.026,.657,.261],head:[-.055,1.129,.307],
      far:[.739,1.265,-.461],fp:[.556,-.29,-.733]
    },weight)
  }
  // Sous une cible à la verticale, le buste se déplie et le poing
  // monte en longeant le masque au lieu de passer devant le regard.
  const roundhouse=a==='super'&&f.id===0&&hit===hits[1]
  if(high&&!roundhouse&&(a==='jab'||a==='cross'||a==='super'&&f.id<2||a==='skill'&&f.id===1&&hit===hits[0])){
    const near=a==='cross'||a==='super'&&(f.id===0&&hit===hits[0]||f.id===1&&hit===hits[1])
    const close=1-smooth(span(gap,.26,1.123))
    const tall=smooth(span(y,1.39,1.94))
    const release=near&&f.id===0?1-smooth(span(f.age,10,13)):1
    const weight=amount*high*Math.max(close,tall,.424)*release
    if(weight)return verticalPunch(p,near,gap,tall,weight,f.id===0&&hit===hits[2]&&f.age<hit.from)
  }
  if(roundhouse||a==='kick'){
    if(foe.action==='launch'&&y<.56){
      const weight=amount*(1-smooth(span(y,.117,.56)))
      return blend(p,{
        hip:[.176,.917,.029],body:[.125,.438,.261],
        fl:[1.36,.511,-.101],ft:[.049,1.459,-.425],fk:[.617,.865,-.171]
      },weight)
    }
    if(roundhouse&&high){
      const weight=amount*high*(1-smooth(span(gap,.823,1.327)))
      return blend(p,{
        fl:[clamp(gap,.345,.932),2.054,-.481],ft:[.057,1.327,.623],
        fk:[-.84,.22,-.167],body:[.058,.464,.788]
      },weight)
    }
  }
  if(a==='airKick'){
    if(y<-.22){
      const weight=amount*(falling?smooth(span(-y,.22,.528)):.407*smooth(span(-y,.14,.79)))
      const steep=smooth(span(-y,.65,1.32))
      return blend(p,{
        hip:[.136+.246*steep,.929-.477*steep,.051],body:[.107,.488,.412-.39*steep],
        fl:[clamp(gap,.354,1.25),Math.max(-.767,y+.694),-.103],
        ft:[.104,1.376,-.596-.392*steep],fk:[.881,.502,-.215]
      },weight)
    }
    const angle=amount*high
    if(!angle)return p
    // Au croisement des deux sauts, le genou se replie avant que le pied
    // ne reparte vers le haut. Un coup tendu passerait sous l'adversaire.
    const fold=.791*amount*high*(1-smooth(span(gap,.04,.648)))
    // Pour une cible presque à la verticale, ouvrir le genou devant le
    // plastron. À l’aplomb, ramener aussi le talon pour garder le contact
    // si l’adversaire est déjà passé de l’autre côté du bassin.
    const open=1.78*fold*smooth(span(y,.78,1.14))
    const heel=.072*open*(1-smooth(span(gap,0,.24)))
    return {...p,
      fl:[p.fl[0]-.093*angle-fold-heel,p.fl[1]+angle*(.767+.225*smooth(span(f.age,8,11))),p.fl[2]],
      ft:[p.ft[0],p.ft[1],p.ft[2]+angle*.489],
      fk:[p.fk[0]-angle*.441,p.fk[1],p.fk[2]+open]
    }
  }
  if(a==='airPunch'&&falling&&y<.153){
    const weight=amount*(1-smooth(span(y,-.147,.153)))
    return blend(p,{
      hip:[.183,.711,.006],body:[.132,.311,-.741],head:[.154,1.12,-.414],
      far:[1.074,-.184,-.14],fp:[.15,-.742,-.659]
    },weight)
  }
  if(a==='jab'&&gap>1.174&&!high&&!falling){
    const weight=amount*smooth(span(gap,1.174,1.407))
    return blend(p,{
      hip:[.164,.932,.012],body:[.066,.389,-.435],
      far:[1.267,.482,-.05],fp:[.036,-.516,-.816]
    },weight)
  }
  if(falling&&a==='super'&&f.id===1&&f.age>=18&&f.age<=25&&y<.54){
    const weight=amount*(1-smooth(span(y,.091,.54)))
    return blend(p,{
      near:[1.112,-.124,.142],np:[.289,-.744,.589],body:[.084,2.117,-.533],
      head:[.14,1.074,-.198]
    },weight)
  }
  if(f.id===1&&high&&a==='skill'&&f.age<=14){
    return blend(p,{
      body:[.155,.418,-.405],head:[.097,1.116,-.161],
      far:[1.151,.817,-.409],fp:[.417,-.158,-.862]
    },amount*high)
  }
  // Après un franchissement, le dos d'un rival penché peut être bien
  // plus bas que le poing. L'épaule et le bassin accompagnent la descente.
  if(a==='airPunch'&&y<-.24){
    const dive=amount*smooth(span(-y,.24,.63))
    return blend(p,{
      hip:[.201,.73,.011],body:[.082,.311,-.838],head:[.167,1.121,-.46],
      far:[1.226,-.181,-.071],fp:[.13,-.819,-.573]
    },dive)
  }
  if(a==='airPunch'&&high){
    const close=(1-smooth(span(gap,.145,.715)))*smooth(span(y,.58,1.015))
    const weight=amount*Math.max(high,.854*close)
    const pose=blend(p,{
      hip:[p.hip[0]-.062*close,p.hip[1],p.hip[2]],
      body:[.069,.463,.019+.104*close],head:[.04,1.013,.064+.124*close],
      far:[clamp(gap-.065,.106,.994),1.337,-.386],fp:[.401,-.183,-.894]
    },weight)
    // Au passage du point haut, le poing décrit un arc devant la visière.
    // Une ligne droite pourrait inverser le coude à la reprise de garde.
    const arc=sin(pi*weight)
    pose.far[0]+=.342*arc
    pose.far[2]-=.121*arc
    return pose
  }
  if(a==='kick'&&high)return {...p,fl:[p.fl[0],p.fl[1]+amount*high*.564,p.fl[2]]}
  const low=falling?1-smooth(span(y,.099,.612)):0
  const first=a==='super'&&f.id===0&&f.age<=12
  const finisher=a==='super'&&f.id===0&&f.age>23
  if(a==='jab'||a==='cross'||a==='hook'||first||finisher||(a==='super'&&f.id===1&&f.age>=27)){
    const rise=first?.434*(1-smooth(span(f.age,10,13))):finisher?.434*smooth(span(f.age,23,25)):.277
    const adjust=amount*(rise*high-(a==='jab'?.603:a==='hook'?.754:.445)*low)
    const late=first?.241*amount*smooth(span(f.age,10,12))*smooth(span(gap,1.103,1.421)):0
    if(!adjust&&!late)return p
    const near=a==='cross'||first
    const arm=near?p.near:p.far
    const wrist:P=[arm[0]+late,arm[1]+adjust,arm[2]]
    return {...p,body:[p.body[0],p.body[1],p.body[2]+.248*adjust],
      near:near?wrist:p.near,far:near?p.far:wrist}
  }
  return p
}
// À courte portée, le bassin absorbe une partie de l'allonge. L'autre partie
// se replie au coude ou au genou. Le réglage reste visuel, sans déplacement
// du personnage dans le moteur ni modification des fenêtres de contact.
function fitReach(f:FighterState,p:Pose,foe:FighterState):Pose{
  const a=f.action,def=move(f.id,a)
  if(!def||def.hits[0].shot||a==='throw')return p
  const gap=(foe.x-f.x)*f.facing/cast[f.id].scale
  if(gap>1.61||gap<0||Math.abs(foe.y-f.y)>1.32)return p
  const hit=def.hits,horizon=hit[hit.length-1].to
  const facing=smooth(span(gap,.2,.77))*(1-smooth(span(Math.abs(foe.y-f.y),.9,1.32)))
  const pace=facing*smooth(span(f.age,hit[0].from-4,hit[0].from))*(1-smooth(span(f.age,horizon,horizon+5)))
  if(!pace)return p
  const reach=Math.max(.815,gap)
  const kick=a==='kick'||a==='sweep'||a==='airKick'||(a==='super'&&f.id===0&&f.age>12&&f.age<22)
  if(kick){
    const load=Math.min(.49,Math.max(0,p.fl[0]-reach+(a==='sweep'?.025:.091)))*pace*.923
    if(!load)return p
    return {...p,fl:[p.fl[0]-load,p.fl[1],p.fl[2]]}
  }
  const front=p.hip[0]+Math.max(p.near[0],p.far[0])
  const load=Math.min(.39,Math.max(0,front-reach+.083))*pace
  if(!load)return p
  const special=(a==='skill'||a==='super')&&f.id!==0
  const shoulder=a==='super'&&f.id===1?1-smooth(span(f.age,12,17)):0
  const lean=load*(special?.63:.36)
  const wrist=(v:P):P=>[
    v[0]-Math.max(0,load-lean-(front-p.hip[0]-v[0]))*.86*(1-.82*shoulder),v[1],v[2]
  ]
  return {...p,hip:[p.hip[0]-lean,p.hip[1],p.hip[2]],near:wrist(p.near),far:wrist(p.far)}
}
export function motion(f:FighterState,t:number,foe?:FighterState,path?:Footwork):Pose{
  if(path)path.space=foe?(foe.x-f.x)*f.facing:Infinity
  const alternate=f.action==='skill'&&(f.variant==='low'||f.variant==='air')
  const base=alternate?variantPose(f,t,foe,motion):sample(f,t,path,foe)
  const p=fitFloor(f,foe&&!alternate?fitReach(f,fitHeight(f,base,foe),foe):base)
  if(!f.onGround&&f.y>.29) return p
  const heel=heelDepth[f.id]
  return {...p,fl:shoe(p.fl,p.ft,heel),nl:shoe(p.nl,p.nt,heel)}
}
