import type {BufferAttribute} from 'three'
import {Batch,cableStationX,cos,seed,sides,sin,type P} from './stage-kit'

// Chaque objet est inséré dans un lot animé existant. Les coordonnées
// d'origine restent immuables pour les allers-retours dans le théâtre.
function piece(batch:Batch,build:(g:Batch)=>void){
  const first=batch.pos.length
  build(batch)
  const p=new Float32Array(batch.pos.slice(first))
  return (attr:BufferAttribute,x:number,y:number,z:number,yaw:number,roll:number,k=1)=>{
    const a=cos(roll)*k,b=sin(roll)*k,c=cos(yaw),d=sin(yaw)
    for(let i=0;i<p.length;i+=3){
      const vx=a*p[i]-b*p[i+1],vy=b*p[i]+a*p[i+1],vz=k*p[i+2]
      attr.setXYZ((first+i)/3,x+c*vx+d*vz,y+vy,z+c*vz-d*vx)
    }
  }
}
function clamp(u:number){return Math.max(0,Math.min(1,u))}

/** Les navettes d'entretien longent la caténaire à contresens du train.
 * La lumière de fin de journée détache les nacelles sur le disque solaire. */
export function patrol(b:Batch){
  const dark='#783b50',ink='#542e4b',lit='#ef8661',hull='#ac5055',fire='#ffd580'
  const units=Array.from({length:3},(_,j)=>piece(b,g=>{
    g.box(-.011,0,0,.76,.166,.281,ink,lit,dark)
    g.box(.149,.111,0,.281,.079,.185,hull,lit,dark)
    g.face(.216,.014,.149,.22,.059,fire)
    g.face(-.168,.021,.15,.251,.041,hull)
    for(const s of sides){
      const x=.403*s
      g.box(x,.042,0,.109,.141,.174,dark,hull,ink)
      g.box(x,.117,0,.338,.036,.232,dark,lit,ink)
      g.face(x,.124,.121,.19,.021,s===1?fire:lit)
      g.line([x,-.013,.079],[x*.57,-.217,.079],.028,dark)
    }
    g.box(0,-.249,0,.523,.228,.234,j===0?hull:dark,lit,ink)
    g.face(0,-.166,.121,.532,.038,ink)
    for(const s of sides)g.face(.166*s,-.257,.122,.042,.193,ink)
    g.face(.034,-.228,.124,.13,.036,j===0?fire:lit)
  }))
  return (t:number,p:BufferAttribute)=>{
    // Même fenêtre hors champ que les martinets auxquels le lot est lié.
    const u=(t+6.57)%26,x=(u-14.28)*3.81
    const k=clamp((14.98-Math.abs(x))*.56)
    for(let j=0;j<units.length;j++){
      const a=t*2.7+j*2.581
      units[j](p,x-j*1.711,4.158+.067*sin(a)+.21*(j%2),-14.38-.631*j,
        -.294-.074*cos(a*.46),.018*sin(a)-.036,k*(j?.633:.879))
    }
  }
}

/** Envol en quinconce dans le ciel du sanctuaire. Au centre, la fenêtre
 * entre les deux statues reste libre pour la lecture du cristal. */
function festival(b:Batch){
  const rnd=seed(140)
  const list=Array.from({length:8},(_,j)=>{
    const s=j%2?1:-1
    const set=piece(b,g=>{
      const orange=j%3?'#fb7e55':'#f15876',paper=j%3?'#ffd482':'#ffaf8a'
      const point=(y:number,x:number):P=>[x,y,0]
      g.quad(point(-.126,-.062),point(-.126,.062),point(.092,.091),point(.092,-.091),orange,'#fa5b7f')
      g.quad(point(-.07,-.052),point(-.07,.052),point(.104,.062),point(.104,-.062),paper,orange)
      g.face(0,.098,.003,.164,.039,'#ffb785')
      g.face(0,-.123,.006,.095,.023,'#b14b74')
      g.face(0,-.065,.01,.057,.083,'#fff6aa',paper)
      g.face(0,-.166,.006,.011,.078,'#fc7162')
    })
    return {set,s,x:rnd(1.318,2.964),z:rnd(-11.63,-8.756),phase:rnd(.017,.051)+j/8,size:rnd(.622,1.08)}
  })
  return (t:number,p:BufferAttribute)=>{
    for(const {set,s,x,z,phase,size} of list){
      const u=(t/19.4+phase)%1,a=t*1.64+phase*17.82
      const k=size*clamp(Math.min(u,1-u)*7.08)
      set(p,s*(x+.42*u+.23*cos(2.831*u+phase*6)),.871+5.623*u+.061*sin(a),z+.53*u,
        .326*s+.211*sin(a*.67),.133*sin(a),k)
    }
  }
}

// Les deux sondes partagent leur position entre le boîtier opaque et son
// cône translucide, dans les repères des passerelles du Quai.
const railX=(s:number)=>s<0?-3.965:4.849
const scanX=(s:number,t:number)=>railX(s)+s*.319*sin(.615*t+1.184*s)
const sweep=(s:number,t:number)=>.434*sin(1.43*t+2.83*s)+.115*cos(t*2.487)
export function probes(batch:Batch,structure:Batch){
  const ink='#102737',casing='#24505b',edge='#95bdb2',amber='#df9243',lime='#d0ff8f'
  const pair=sides.map(s=>{
    const x=railX(s)
    structure.box(x,3.535,-5.549,1.677,.082,.14,casing,edge,ink)
    for(const n of sides)structure.box(x+n*.685,3.535,-5.568,.083,.194,.169,ink,casing,casing)
    const head=piece(batch,g=>{
      g.box(0,.09,0,.312,.156,.232,amber,edge,ink)
      g.box(0,-.032,0,.324,.154,.31,ink,casing,casing)
      g.face(0,-.023,.162,.209,.059,lime)
      g.box(0,-.111,0,.219,.061,.282,edge,lime,casing)
      for(const d of sides)g.box(d*.171,0,0,.045,.146,.119,casing,edge,ink)
    })
    return {s,head}
  })
  return (t:number,p:BufferAttribute)=>{
    for(const {s,head} of pair)head(p,scanX(s,t),3.369,-5.552,s*.136,sweep(s,t)*.61)
  }
}
function inspection(b:Batch){
  const first=b.pos.length/3
  for(const s of sides){
    b.quad([s,0,0],[s,0,0],[s,0,0],[s,0,0],'#65c494','#c1ff9d')
    b.face(0,0,0,1,1,'#bcffad')
  }
  return (t:number,p:BufferAttribute)=>{
    let i=first
    for(const s of sides){
      const angle=sweep(s,t),x=scanX(s,t)+.087*angle,y=3.253
      const u=x+angle*.87,z=-5.743
      const w=.193+.077*cos(t*1.68+s)
      p.setXYZ(i++,u-w,1.961,z);p.setXYZ(i++,u+w,1.961,z)
      p.setXYZ(i++,x+.068,y,-5.462);p.setXYZ(i++,x-.068,y,-5.462)
      p.setXYZ(i++,u-w,1.962,z+.086);p.setXYZ(i++,u+w,1.962,z+.086)
      p.setXYZ(i++,u+w,1.962,z-.064);p.setXYZ(i++,u-w,1.962,z-.064)
    }
  }
}
export function ambiance(b:Batch,id:number){
  return id===1?festival(b):id===2?inspection(b):undefined
}

/** Le câble décrit un arc de flèche 0,77 m. La pince suit la tangente,
 * la cabine reste suspendue à la verticale et réagit aux bourrasques. */
export function gondola(b:Batch,g:Batch){
  const half=cableStationX,z=-11.437,top=4.449,drop=.771
  const ink='#294061',edge='#8aa6bd',steel='#53779e',ice='#f4fbff',red='#e66335'
  for(const s of sides){
    const x=s*half
    g.box(x,top-.12,-10.141,.249,.273,2.966,steel,ice,ink)
    g.pipe([x,3.075,-8.817],[x,top-.167,z],.086,[steel,ink,steel,edge],5)
    g.box(x,top+.033,z,.281,.232,.463,red,ice,ink)
  }
  g.cable([-half,top,z],[half,top,z],drop,.026,steel,36)
  const clip=piece(b,g=>{
    g.box(0,0,0,.387,.052,.109,ink,steel,ink)
    for(const s of sides)g.circle(s*.12,.008,.062,.047,ink,7)
  })
  const cabin=piece(b,g=>{
    g.box(0,-.116,0,.071,.213,.063,ink,steel,steel)
    g.box(0,-.507,0,1.012,.539,.529,red,edge,ink)
    g.box(0,-.269,0,1.107,.11,.603,ink,ice,steel)
    g.box(0,-.204,0,1.096,.037,.597,edge,ice,ice)
    g.box(0,-.79,0,.905,.093,.494,ink,ink,steel)
    for(const s of sides){
      g.face(.238*s,-.464,.271,.431,.252,ink,steel)
      g.face(.238*s,-.372,.274,.43,.042,edge)
      g.face(.26*s,-.575,.278,.387,.028,steel)
      g.face(.384*s,-.698,.275,.081,.045,ice)
      g.box(.509*s,-.456,0,.021,.245,.391,ink,steel,steel)
      g.line([.356*s,-.208,0],[.041*s,-.097,0],.033,ink)
    }
    g.face(0,-.634,.273,1.006,.037,ice)
    g.face(0,-.691,.274,.193,.054,'#ffb35d')
  })
  return (t:number,p:BufferAttribute,gust:number)=>{
    const phase=t*.115-.437,x=(half-.824)*sin(phase)
    const y=top-drop*(1-(x/half)**2)
    clip(p,x,y,z,0,Math.atan(2*drop*x/(half*half)))
    cabin(p,x,y,z,.063*cos(phase),.027*sin(1.913*t)+.104*gust-.018*sin(phase))
  }
}
