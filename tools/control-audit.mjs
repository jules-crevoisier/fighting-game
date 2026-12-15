/** Parcours d'entrées à 60 Hz. Exécution avec node --import tsx tools/control-audit.mjs. */
import {Combat,INTRO_FRAMES} from '../src/combat.ts'
import {writeFileSync,mkdirSync} from 'node:fs'
const trials={}
function sample(label,ok) {
  const d=trials[label]??={ok:0,n:0}
  d.n++
  if(ok)d.ok++
}
function series(id,j,space,fn,n=64,opts={}){
  const c=new Combat({p1:id,p2:j,mode:'local',intro:false,...opts})
  const [a,b]=c.fighters
  a.x=-space/2
  b.x=space/2
  a.meter=100
  let events=[],firstAt=Infinity,far=0
  for(let i=0;i<n;i++){
    const [p,q]=fn(i,a,b,c,events)
    const list=c.step(p,q)
    if(list.some(e=>e.type==='hit'))firstAt=Math.min(i,firstAt)
    far=Math.max(far,a.x+space/2)
    events.push(...list)
  }
  return {c,events,firstAt,far,hits:events.filter(e=>e.type==='hit'&&!e.player).map(e=>e.action)}
}
const xAxis=[[],[],[],[]]
for(let id=0;id<4;id++){
  const far=series(id,1,6,()=>[{right:true}],12).far
  xAxis[id].push(+far.toFixed(2))
  for(let j=0;j<4;j++){
    for(let n=1;n<=8;n++){
      const runs=series(id,j,1,i=>[i===INTRO_FRAMES-n?{light:true}:{}],INTRO_FRAMES+12,{intro:true})
      sample('Appui Poing dans les 8 pas avant le signal',runs.hits[0]==='jab')
    }
    for(let delay=0;delay<=4;delay++){
      const jump=series(id,j,1,i=>[{up:i===0,light:i===delay}])
      sample('Saut + Poing à 0…4 pas d’intervalle',jump.hits[0]==='airPunch')
      const run=series(id,j,2.7,i=>[{right:true,dash:i===0,light:i===delay}])
      sample('Dash + Poing depuis les positions initiales',run.hits[0]==='jab')
      if(isFinite(run.firstAt))xAxis[id].push(run.firstAt)
    }
    for(let n=1;n<=9;n++){
      const retry=series(id,j,4,i=>[{up:i===0||i===45-n,light:i===45-n}],53)
      const events=retry.events.filter(e=>['jump','land','swing'].includes(e.type))
      sample('Saut + Poing anticipé à la réception',events.map(e=>e.action==='airPunch'?'airPunch':e.type).join()==='jump,land,jump,airPunch')
    }
    for(let d=1;d<=2;d++){
      const rush=series(id,j,2.7,i=>[{light:true,dash:i===d}])
      sample('Poing légèrement avant Dash · série maintenue',rush.hits.join()==='jab,cross,hook'&&!rush.events.some(e=>e.cancel))
    }
    for(let d=1;d<=5;d++)for(const key of ['heavy','skill']){
      const rush=series(id,j,2.7,i=>[{light:i===0,dash:i===0,[key]:i===d}])
      sample('Dash + Poing puis Pied ou Spécial avant le premier impact',rush.hits[0]==='jab'&&rush.hits[1]===(key==='skill'?'skill':'kick'))
    }
    for(let d=1;d<=9;d++){
      const juggle=series(id,j,1.15,i=>[{down:i===0,light:i===0||i===7,up:i===7,heavy:i===7+d}])
      sample('Uppercut puis Saut + Poing et Pied pendant le gel ou la montée',juggle.hits.join()==='uppercut,airPunch,airKick')
    }
    const hold=series(id,j,4,()=>[{up:true}],96)
    sample('Saut maintenu sans répétition',hold.events.filter(e=>e.type==='jump').length===1&&hold.c.fighters[0].onGround)
    for(let d=0;d<6;d++){
      const atk=series(id,j,1.3,i=>[{right:true,dash:i===0,guard:i>=d},{heavy:i===0}])
      sample('Stopper la ruée pour se défendre',atk.c.fighters[0].hp===atk.c.fighters[0].maxHp)
    }
    const low=series(id,j,1,i=>[{left:true,down:true},{heavy:i===0,down:true}])
    sample('Bas + Arrière face au balayage',low.events.some(e=>e.type==='block'&&e.player===1))
    for(let space=.86;space<1.38;space+=.05){
      const on=series(id,j,space,(i,a,b,c,list)=>[{skill:i===0,super:list.some(e=>e.type==='hit'&&!e.player)}],130)
      sample(['Kiba','Smog','Echo','Oni'][id]+' · Spécial confirmé vers Super',on.hits.includes('super')&&on.c.stats[0].maxCombo>1)
    }
    for(let d=0;d<=10;d++){
      const k=series(id,j,2.7,(i,a,b,c)=>[{right:true,dash:i===0,light:i>=d}],105)
      sample('Dash puis Poing tenu depuis le départ · 3 coups',k.hits.slice(0,3).join()==='jab,cross,hook')
    }
  }
}
for(const [what,{ok,n}] of Object.entries(trials))console.log(`${String(ok).padStart(3)}/${String(n).padStart(3)} ${what}`)
const front=xAxis.map(([gap,...a])=>({gap,min:a.length?Math.min(...a):null,max:a.length?Math.max(...a):null}))
console.log('Avance 12 pas · première touche de Dash + Poing',JSON.stringify(front))
mkdirSync('output/jouabilite',{recursive:true})
const name=process.argv.find(a=>a.startsWith('--nom='))?.split('=')[1]??'courant'
writeFileSync('output/jouabilite/'+name+'.json',JSON.stringify({trials,front},null,2))
if(Object.values(trials).some(t=>t.ok!==t.n))process.exitCode=1
