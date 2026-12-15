import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Combat,type Input,type Side} from '../src/combat.ts'
import {Coach,type AdviceKey,type Advice} from '../src/coach.ts'
import {lessons} from '../src/lessons.ts'
import {trials} from '../src/trials-book.ts'
import {packFrame,readFrame} from '../src/lan-types.ts'
import {playback,playbackOptions} from '../src/career-replay.ts'
import {legacy,versus,aerialVictory} from './scrubber-fixtures.ts'

type Pair=[Input,Input]
type Plan=(n:number,c:Combat)=>Pair
function duel(plan:Plan,p1=0,p2=1){
  const c=new Combat({p1,p2,mode:'local',intro:false,wins:1})
  const coach=new Coach(0)
  assert.equal(coach.advice(c),undefined)
  while(c.phase!=='end'&&c.frame<5500)coach.observe(c,c.step(...plan(c.frame,c)))
  assert.equal(c.phase,'end')
  return {c,coach,stats:coach.stats,advice:coach.advice(c)}
}
function valid(a:Advice|undefined){
  assert.ok(a)
  for(const [text,limit] of [[a.fact,34],[a.tip,64],[a.label,23]] as const)
    assert.ok(text.length>0&&text.length<=limit,text)
  if(!a.trial)assert.equal(a.label,lessons[a.lesson].name)
  else{
    assert.equal(a.lesson,-1)
    const {index,tier}=a.trial
    const exercise=trials(a.hero)[index]
    assert.equal(a.tip,exercise.tiers[tier].text)
    assert.equal(a.label,exercise.name+' '+['I','II','III'][tier])
  }
}

test('Mesurer les départs trop loin, sans attribuer un raté sur approche ou interruption',()=>{
  const {stats,advice}=duel(n=>[{heavy:n<120&&n%36===0,skill:n===150},{}])
  assert.equal(stats.attempts,4)
  assert.equal(stats.misses,4)
  assert.equal(stats.longestMiss,2.7)
  assert.equal(advice?.fact,'4 coups de pied hors de portée')
  // Si le joueur reste ensuite immobile, le dernier coup est compté au gong.
  const final=duel(n=>[{skill:n===0,heavy:n===90},{}])
  assert.equal(final.stats.misses,1)
  const close=duel(n=>[{heavy:n===7,skill:n===75},{left:n<20}])
  assert.ok(close.stats.distanceSum>2)
  assert.equal(close.stats.misses,0)
  assert.equal(close.c.stats[0].hits,2)
  const cut=duel(n=>[{heavy:n===18,skill:n===120},{skill:n===0}],0,0)
  assert.equal(cut.stats.interruptions,1)
  assert.equal(cut.stats.misses,0)
})

test('Un spécial en deux temps est une seule ouverture de garde',()=>{
  const {stats,advice}=duel(n=>[{},{skill:n===0}],0,2)
  assert.equal(stats.waves,2)
  assert.equal(stats.waveStarts,1)
  assert.equal(advice?.key,'opening')
})

// Les seize diagnostics sont produits par de vraies commandes. Ni compteur
// fictif ni modification des PV, de la position de départ ou du chronomètre.
const situations:Record<AdviceKey,[Plan,number?,number?]>={
  range:[n=>[{heavy:n<120&&n%36===0,skill:n===150},{}]],
  jump:[n=>[{},{left:true,up:n%64===0,heavy:n%64===20}]],
  low:[n=>[{},{skill:n%85===0}],0,3],
  grabs:[n=>[{guard:true},{left:true,heavy:n%60===37}]],
  interrupt:[n=>[{heavy:n%60===37},{left:true,light:n%60===35}]],
  parry:[n=>[{right:n<24,heavy:n<180&&n%55===30,skill:n===232},{guard:n%55>=38&&n%55<=42}]],
  guard:[n=>[{guard:true},{skill:n%85===0}],0,2],
  blocked:[n=>[{skill:n%85===0},{guard:true}],0,2],
  projectiles:[n=>[{},{skill:n%85===0}],0,2],
  meter:[n=>[{skill:n%85===0},{}]],
  super:[(n,c)=>[{skill:c.fighters[0].meter<100&&n%85===0,super:c.fighters[0].meter===100},
    {guard:c.fighters[0].meter===100||c.fighters[0].action==='super'}]],
  combo:[n=>[{skill:n===0},{}]],
  pressure:[n=>[{right:n<24,light:n===25||n===34},{}],2,0],
  opening:[n=>[{},{skill:n===0}],0,2],
  pursuit:[n=>[{right:true,light:n%50===30,down:n%50===30},{}],2,0],
  practice:[n=>[{skill:n===0},{}],2,0]
}
test('Chaque conseil conduit à un exercice existant et reprend la consigne du sceau choisi',()=>{
  for(const [key,[plan,p1,p2]] of Object.entries(situations)){
    const {coach,c,advice}=duel(plan,p1,p2)
    assert.equal(advice?.key,key)
    valid(advice)
    for(const n of [0,1,2,3]){
      const next=coach.advice(c,()=>n)
      valid(next)
      if(next?.trial)assert.equal(next.trial.tier,Math.min(n,2))
    }
  }
})

test('Le conseil choisit le prochain sceau sans ignorer les exercices déjà terminés',()=>{
  const {coach,c}=duel(...situations.practice)
  const first=coach.advice(c)
  assert.equal(first?.trial?.index,0)
  assert.deepEqual(coach.advice(c,i=>i===0?2:0)?.trial,{index:0,tier:2})
  assert.notEqual(coach.advice(c,i=>i===0?3:0)?.trial?.index,0)
  assert.equal(coach.advice(c,()=>3)?.trial?.tier,2)
  const lab=new Combat({p1:0,p2:1,mode:'training'})
  const absent=new Coach()
  absent.observe(lab,lab.step({heavy:true}))
  assert.equal(absent.stats.attempts,0)
  assert.equal(absent.advice(lab),undefined)
})

test('Même lecture pour J1 et J2 après transport, trames sans événement omises et doublons ignorés',()=>{
  for(const film of [...legacy,...[0,1,2,3].map(versus),aerialVictory(2)]){
    const c=new Combat(playbackOptions(film)),next=playback(film)
    const mirror=new Combat({p1:film.hero,p2:film.opponent,mode:'local',wins:c.target})
    const sides:Side[]=[0,1]
    const direct=sides.map(side=>new Coach(side)),remote=sides.map(side=>new Coach(side))
    while(c.phase!=='end'&&c.frame<film.frames){
      const events=c.step(...next())
      if(!events.length)continue
      const packet=packFrame(c,1,events)
      const json=JSON.stringify(packet)
      const frame=JSON.parse(json)
      assert.ok(readFrame(mirror,frame))
      for(const i of sides){
        direct[i].observe(c,events)
        remote[i].observe(mirror,frame.e)
        remote[i].observe(mirror,frame.e)
      }
      assert.equal(JSON.stringify(packFrame(c,1,events)),json)
    }
    assert.equal(c.frame,film.frames)
    assert.deepEqual(c.stats[0],film.stats)
    for(const i of sides){
      assert.deepEqual(remote[i].stats,direct[i].stats)
      const result=direct[i].advice(c)
      assert.deepEqual(remote[i].advice(mirror),result)
      if(!result)continue
      valid(result)
      assert.equal(result.hero,c.fighters[i].id)
      assert.equal(result.rival,c.fighters[1-i].id)
    }
  }
})
test('Le bilan distingue les huit variantes par leur effet, sur place et à distance',()=>{
  for(const hero of [0,1,2,3])for(const air of [true,false]){
    const opponent=(hero+1)%4
    const make=()=>new Combat({p1:hero,p2:opponent,mode:'local',intro:false})
    const c=make(),remote=make(),a=new Coach(1),b=new Coach(1)
    const gap=(air?[2.1,2.1,2.65,2.12]:[2.30,2.45,3.35,1.66])[hero]
    c.fighters[0].x=-gap/2
    c.fighters[1].x=gap/2
    for(let n=0;n<75;n++){
      const e=c.step(air&&n<7?{up:true,right:true}:{skill:n===(air?7:0),down:!air})
      a.observe(c,e)
      readFrame(remote,packFrame(c,1,e))
      b.observe(remote,e)
    }
    assert.deepEqual(a.stats,b.stats)
    const {lows,grabs,waves,jumps}=a.stats
    const actual=[lows,grabs,waves,jumps]
    const expected=air?[[0,0,0,1],[0,0,0,1],[0,0,1,0],[1,0,0,0]]:
      [[1,0,0,0],[0,0,0,0],[1,0,0,0],[0,1,0,0]]
    assert.deepEqual(actual,expected[hero],hero+' '+air)
  }
})
