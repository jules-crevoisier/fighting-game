import * as T from 'three'
import {probes} from './stage-life'
import {Batch,cos,sides,sin,type Built,type P} from './stage-kit'

const shadow='#11283a',ink='#0d2032',slate='#234251',coat='#2a535e',ice='#3f777b',
  red='#aa5739',amber='#e79141',rim='#ffc974',lamp='#c6f68b',teal='#6ac6b1'
const oil=[slate,coat,ice,coat,slate,shadow,ink,shadow]
const steel=[shadow,slate,coat,slate,shadow,ink,shadow,slate]
const brass=[red,amber,rim,amber,red,red,slate,red]

/** L'équipe d'entretien observe les duels depuis la passerelle. Les visières
 * et les avant-bras ont chacun un pivot. Tout le personnel est groupé dans
 * une seule géométrie de décor, indépendante des squelettes des joueurs. */
export function crew({root,updates,motion,g:structure}:Built){
  const g=new Batch()
  const workers:{x:number,z:number,feet:number,body:number,hand:number,head:number,end:number,elbow:P}[]=[]
  for(const s of sides){
    const x=s*(s<0?4.822:5.927),z=s<0?-6.166:-6.334
    const feet=g.pos.length
    for(const dir of sides){
      const offset=dir*.103
      g.pipe([offset,.048,.03],[offset,.346,.043],.073,steel,6,.067)
      g.pipe([offset,.345,.037],[dir*.082,.651,0],.083,oil,6,.108)
      g.box(offset,.054,.084,.162,.109,.266,ink,slate,shadow)
      g.box(offset,.123,.052,.154,.039,.127,red,amber,shadow)
      g.box(offset,.327,.088,.128,.139,.064,slate,coat,ink)
    }
    const body=g.pos.length
    g.pipe([0,.573,0],[0,.722,0],.195,steel,8,.159)
    g.pipe([0,.689,0],[0,1.067,0],.159,oil,8,.221)
    g.pipe([0,.736,0],[0,.789,0],.174,[slate,ice,teal,teal,ice,coat],8,.181)
    g.pipe([0,.677,0],[0,.738,0],.182,steel,8)
    g.pipe([0,1.052,0],[0,1.143,0],.221,oil,8,.134)
    g.box(0,.935,-.178,.311,.476,.152,slate,ice,shadow)
    g.box(s*.131,.873,-.202,.157,.41,.145,shadow,coat,slate)
    g.box(s*.131,1.06,-.217,.162,.046,.15,red,amber,slate)
    g.box(0,.875,.194,.093,.092,.032,shadow,ice,slate)
    g.face(0,.889,.215,.071,.032,lamp)
    for(const dir of sides){
      g.line([dir*.132,1.074,.159],[dir*.089,.753,.178],.039,ink)
      g.line([dir*.131,1.034,.163],[dir*.092,.771,.185],.012,amber)
      g.box(dir*.171,.705,.082,.083,.125,.095,slate,coat,shadow)
    }
    g.pipe([.188*s,1.044,0],[.263*s,.821,.092],.098,oil,6,.079)
    g.pipe([.249*s,.859,.067],[.264*s,.812,.098],.088,[ice,teal,slate,ice],6)
    g.pipe([.264*s,.812,.098],[.17*s,.724,.266],.079,oil,6,.052)
    g.box(.168*s,.723,.264,.098,.101,.117,shadow,slate,ink)
    const elbow:P=[-.279*s,.826,.151]
    g.pipe([-.187*s,1.046,.009],elbow,.092,oil,6,.077)
    const hand=g.pos.length
    const grip:P=s<0?[-s*.16,1.172,.215]:[-s*.032,.902,.273]
    g.pipe(elbow,grip,.081,oil,6,.053)
    const cuff:P=[(grip[0]*2+elbow[0])/3,(grip[1]*2+elbow[1])/3,(grip[2]*2+elbow[2])/3]
    g.pipe(cuff,[cuff[0]+s*.008,cuff[1]+.027,cuff[2]+.012],.072,[amber,red,amber,rim],6)
    g.box(...grip,.104,.123,.097,shadow,slate,ink)
    if(s>0){
      g.box(.035,.914,.275,.246,.165,.044,ink,teal,shadow)
      g.face(.035,.928,.306,.174,.071,ice)
      g.face(.066,.923,.312,.067,.028,lamp)
    }
    const head=g.pos.length
    g.pipe([0,1.059,0],[0,1.194,.024],.093,steel,6,.105)
    g.pipe([0,1.123,.042],[0,1.245,.025],.118,oil,8,.147)
    g.pipe([0,1.243,.025],[0,1.315,.026],.147,brass,8,.103)
    g.pipe([0,1.314,.026],[0,1.349,.028],.103,brass,8,.023)
    g.box(0,1.252,.155,.245,.023,.118,red,amber,shadow)
    g.box(0,1.198,.138,.222,.098,.075,ink,slate,shadow)
    g.face(-.031*s,1.199,.181,.113,.029,lamp)
    g.box(0,1.118,.147,.117,.103,.119,slate,ice,ink)
    for(const dir of sides){
      g.box(.135*dir,1.187,.054,.065,.132,.115,slate,coat,shadow)
      g.circle(.135*dir,1.183,.119,.024,amber,6)
    }
    workers.push({x,z,feet,body,hand,head,end:g.pos.length,elbow})
  }
  const inspect=probes(g,structure)
  const mesh=g.build(root,'Équipe de filtration')
  mesh.frustumCulled=false
  const p=mesh.geometry.getAttribute('position') as T.BufferAttribute
  p.setUsage(T.DynamicDrawUsage)
  const base=p.array.slice()
  updates.push(t=>{
    for(const w of workers){
      const {x,z,feet,body,hand,head,end,elbow}=w
      const face=x<0?1:-1
      const pulse=motion.at(x,z),lean=face*(.047+.036*sin(t*1.72+x)-.164*pulse)
      const yaw=face*(.346+.285*cos(t*1.168+z)+.33*pulse)
      const handAngle=.083*sin(1.675*t+z)+pulse*.326
      const breath=.016*sin(2.911*t+x)
      const a=cos(lean),b=sin(lean),c=cos(yaw),d=sin(yaw),e=cos(handAngle),f=sin(handAngle)
      for(let j=feet;j<end;j+=3){
        let px=base[j],py=base[j+1],pz=base[j+2]
        if(j>=head){
          const u=px*c+pz*d
          pz=pz*c-px*d;px=u
          py+=breath
        }else if(j>=hand){
          const y=py-elbow[1],v=pz-elbow[2]
          py=elbow[1]+y*e-v*f
          pz=elbow[2]+v*e+y*f
        }
        if(j>=body){
          const h=py-.635
          py=.635+h*a-px*b;px=px*a+h*b
        }
        p.setXYZ(j/3,x+px,1.936+py,z+pz)
      }
    }
    inspect(t,p)
    p.needsUpdate=true
  })
}
