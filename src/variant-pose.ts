import {cast} from './data'
import {blend,ready,type Pose} from './pose'
import {clamp,mix} from './mesh'
import {move,type Action,type FighterState} from './combat'

type Draw=(f:FighterState,t:number,foe?:FighterState)=>Pose
type Key=[number,Partial<Pose>,('drive'|'snap'|'linear')?]
const ease=(t:number)=>t*t*(3-2*t)
const progress=(t:number,a:number,b:number)=>ease(clamp((t-a)/(b-a)))
function curve(start:Pose,t:number,frames:Key[]){
  let p=start,time=-1
  for(const [to,delta,kind] of frames){
    const q={...p,...delta}
    if(t<=to){
      const u=clamp((t-time)/(to-time))
      return blend(p,q,kind==='drive'?u*u:kind==='snap'?1-(1-u)**3:kind==='linear'?u:ease(u))
    }
    p=q
    time=to
  }
  return p
}

// Repère du combat, mains dans l'espace du bassin, appuis dans celui du sol.
// Deux repères distincts permettent de fixer le pied chargé pendant l'élan.
const pull:Key[]=[
  [4,{hip:[-.174,.824,.025],body:[.18,.68,-.414],head:[.072,.99,-.119],near:[-.04,.187,.565],far:[.45,.177,-.43],grip:.29}],
  [9,{hip:[-.238,.857,-.02],body:[.077,1.22,-.116],near:[-.42,.39,.759],far:[.1,.725,-.797],np:[-.87,.04,.48],fp:[-.89,.42,-.57],waist:1.04,grip:.05},'snap'],
  [13,{hip:[.206,.807,.044],body:[.141,1.49,-.632],head:[.016,1.214,-.28],near:[1.059,.44,.432],far:[1.129,.529,-.274],np:[.393,-.88,.59],fp:[.42,-.861,-.566],waist:1.22,grip:.025},'drive'],
  [16,{hip:[.179,.851,.028],near:[1.143,.552,.312],far:[1.149,.487,-.21],grip:.39},'linear'],
  [20,{hip:[-.124,.842,.012],body:[.173,1.35,.122],head:[.119,1.111,-.046],near:[.239,.42,.481],far:[.337,.476,-.418],np:[-.926,-.183,.377],fp:[-.921,-.242,-.3],grip:1},'drive'],
  [24,{hip:[-.235,.901,0],body:[.121,.737,.05],near:[-.098,.393,.539],far:[.431,.656,-.214],waist:.879},'snap']
]
const broadcast:Key[]=[
  [3,{hip:[-.122,.801,.034],body:[.1,.22,-.136],near:[.407,.554,.393],far:[.077,.54,-.58],fp:[-.719,-.322,-.63],grip:.44}],
  [6,{hip:[.047,.653,.03],body:[.104,.32,-.495],head:[.137,1.125,-.209],near:[-.267,.671,.592],far:[.575,.134,-.44],fl:[.609,.149,-.25],nl:[-.495,.236,.123],nt:[.13,.84,-.466],waist:.832}],
  [9,{hip:[-.07,.608,.025],body:[.243,.784,-.773],head:[.052,1.103,-.32],near:[-.557,.741,.547],far:[.644,-.224,-.06],fp:[.26,-.97,-.398],fl:[.762,.141,-.217],nl:[-.581,.141,.182],nt:[0,.316,0],waist:.749,grip:.03},'drive'],
  [12,{hip:[-.22,.701,.018],body:[.122,.87,-.475],near:[-.491,.893,.59],far:[.998,.006,.004],fl:[.801,.238,-.224],ft:[.03,1.24,.184],nl:[-.46,.141,.2],grip:.077},'snap'],
  [18,{hip:[-.145,.823,.055],body:[.091,.848,.094],near:[-.114,.485,.509],far:[.912,.501,-.019],fl:[.538,.141,-.191],ft:[0,1.36,0],waist:.624}]
]
const haul:Key[]=[
  [5,{hip:[-.197,.723,.049],body:[.161,1.182,-.453],head:[.137,1.218,-.381],near:[-.172,.089,.641],far:[.157,.081,-.624],waist:1.17,grip:.058}],
  [9,{hip:[.01,.651,0],body:[.126,1.391,-.619],near:[.797,.064,.674],far:[.897,.129,-.464],np:[-.44,-.69,.784],fp:[-.13,-.78,-.644],grip:.024}],
  [12,{hip:[.189,.678,0],body:[.057,1.524,-.638],head:[.085,1.21,-.293],near:[.926,.307,.251],far:[.99,.321,-.247],np:[.514,-.85,.413],fp:[.512,-.85,-.411],waist:1.234,grip:.864},'drive'],
  [16,{hip:[.183,.999,-.034],body:[-.07,1.595,.121],head:[.115,1.277,.382],near:[.83,.862,.287],far:[.888,.846,-.3],np:[.324,-.893,.24],fp:[.287,-.886,-.216],waist:1.008,grip:.899},'drive'],
  [19,{hip:[.047,1.059,.008],body:[-.193,1.693,.421],near:[.483,1.327,.461],far:[.438,1.365,-.372],head:[.022,1.16,.696],grip:.14},'snap'],
  [26,{hip:[-.15,.952,-.04],body:[-.089,1.021,.319],near:[-.067,.967,.765],far:[.829,.975,-.584],head:[.094,1.051,.368],waist:.837}],
  [35,{hip:[-.17,.801,.014],body:[.132,.846,-.277],head:[.061,1.124,-.123],near:[-.161,.155,.699],far:[.516,.478,-.544],grip:.57}]
]
const jet:Key[]=[
  [3,{hip:[-.156,.985,.039],body:[.139,.661,-.32],near:[.08,.613,.504],far:[.807,.562,-.093],nl:[-.38,.614,.158],fl:[.33,.797,-.178],waist:.886,grip:.98}],
  [5,{hip:[.047,1.021,.01],body:[.013,1.938,-1.013],head:[.052,1.031,-.28],near:[.645,.762,.338],np:[1.115,-.02,.12],far:[.71,.626,-.445],fp:[-.445,-.653,-.357],fl:[-.745,.356,-.386],nl:[-.88,.622,.154],ft:[.114,1.318,-.88],nt:[.207,1.199,-1.187],waist:1.315,tilt:-.306},'drive'],
  [12,{hip:[.1,.934,.03],body:[.079,2.067,-.846],near:[.673,.654,.279],far:[.537,.58,-.291],fl:[-.558,.296,-.369],nl:[-.943,.424,.239],waist:1.443},'linear'],
  [18,{hip:[-.041,.915,.067],body:[.18,1.559,-.44],near:[.509,.561,.404],far:[.921,.398,-.311],np:[-.327,-.762,.436],fl:[.461,.464,-.201],nl:[-.694,.292,.247],ft:[.077,1.241,-.251],nt:[.188,.579,-.48],waist:.954,tilt:0}]
]
const dropBeat:Key[]=[
  [3,{hip:[-.031,.937,-.042],body:[.082,.418,-.29],near:[.433,.516,.452],far:[.467,.797,-.653],fl:[.338,.693,-.216],nl:[-.693,.524,.245],grip:.253}],
  [6,{hip:[-.081,.931,.027],body:[.153,.392,-.522],head:[.002,1.13,-.376],near:[-.642,.784,.396],far:[.768,.176,-.081],np:[-.619,.144,.49],fp:[.211,-.855,-.389],fl:[.699,.295,-.216],nl:[-.688,.604,.296],waist:.586,grip:.09},'drive'],
  [9,{hip:[-.117,.991,.044],body:[.1,.188,.186],head:[.091,1.154,-.292],near:[-.737,.968,.269],far:[.953,.222,.056],fl:[.877,.507,-.286],nl:[-.543,.485,.43],waist:.473},'snap'],
  [16,{hip:[.055,1.063,.016],body:[.166,.651,.233],near:[-.346,.627,.516],far:[.779,.398,-.368],fl:[.632,.499,-.083],nl:[-.414,.209,.204],np:[-.52,-.65,.412],waist:.647}]
]
const hammer:Key[]=[
  [3,{hip:[-.059,.974,.041],body:[.13,.416,.159],head:[.106,.962,-.67],near:[-.292,1.021,.579],far:[.635,.96,-.528],np:[-.6,.5,.534],fp:[.47,.711,-.69],fl:[.299,.821,-.323],nl:[-.611,.375,.235],ft:[.036,1.36,.18],fk:[.84,.981,-.213],grip:.974}],
  [6,{hip:[.133,1.031,.066],body:[.227,.973,-.377],head:[.114,1.132,-.601],near:[-.253,.27,.754],far:[.746,.296,-.489],np:[-.41,-.601,.748],fp:[.313,-.502,-.801],fl:[.53,.125,-.154],ft:[.02,1.288,.216],fk:[.92,.11,-.236],nl:[-.658,.632,.322],nt:[.125,.816,-.569],waist:.781},'drive'],
  [14,{hip:[.129,.925,.054],body:[.193,1.027,-.546],fl:[.568,.127,-.212],nl:[-.719,.285,.283],waist:.847},'linear'],
  [16,{hip:[.151,.604,.019],body:[.344,1.091,-.852],head:[.116,1.166,-.38],near:[-.246,.036,.741],far:[.903,-.134,-.234],fl:[.583,.141,-.211],nl:[-.642,.141,.193],ft:[0,1.267,0],nt:[0,.32,0]},'snap'],
  [21,{hip:[.071,.688,.013],body:[.234,1.211,-.612],near:[-.398,.09,.63],far:[.914,.173,-.29],waist:.868}]
]

export function variantPose(f:FighterState,t:number,foe:FighterState|undefined,draw:Draw){
  const n=f.age,air=f.variant==='air',end=ready(t,f.id)
  const pose=(action:Action,age:number,onGround=!air)=>draw({...f,action,age,variant:'ground',onGround,duration:move(f.id,action)?.duration??0},t,foe)
  const d=foe?(foe.x-f.x)*f.facing/cast[f.id].scale:2
  if(f.id===0&&!air){
    const slide=pose('sweep',Math.min(11,n*1.25+.5))
    const rise=pose('uppercut',clamp(n-7,1,25))
    // Le tibia glisse au sol puis revient sous le bassin avant la poussée.
    return blend(slide,rise,progress(n,8,12))
  }
  const inFlight=air?pose('fall',Math.max(1,n),false):end
  if(f.id===0){
    const q=pose('airKick',Math.min(11,n+2),false)
    const w=progress(n,1,4)
    q.fl[1]=mix(q.fl[1],clamp(.377-(n-4)*.03,.21,.38),w)
    q.ft[2]=mix(q.ft[2],-.51,w)
    q.body[2]-=.39*w
    q.near[1]+=.31*w
    const release=f.contact?progress(n,f.duration-9,f.duration):progress(n,18,25)
    return blend(q,inFlight,release)
  }
  const clip=(air?[jet,dropBeat,hammer]:[pull,broadcast,haul])[f.id-1]
  const terminate=air&&f.id===3?end:inFlight
  const p=curve(inFlight,n,clip)
  if(!air&&f.id===3&&d>0){
    const force=progress(n,8,12)*(1-progress(n,15,20))
    for(const hand of [p.near,p.far])hand[0]=mix(hand[0],clamp(d-p.hip[0]-.143,.456,.916),force)
  }
  const time=clip[clip.length-1][0]
  return blend(p,terminate,progress(n,time,Math.max(time+1,f.duration-1)))
}
