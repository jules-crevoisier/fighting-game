import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Combat,type CombatEvent,type Input} from '../src/combat.ts'
import {TrialRun,trials} from '../src/trials.ts'

const dojo=(hero:number,enemy=0)=>new Combat({p1:hero,p2:enemy,mode:'training'})
const held:Input={up:true,left:true,dash:true,light:true,heavy:true,super:true,skill:true}
function run(t:TrialRun,n:number,input:Input={}){
  for(let i=0;i<n;i++)t.step(input)
}

test('Seize épreuves, trois sceaux et des libellés courts par masque',()=>{
  const titles=new Set<string>()
  for(let hero=0;hero<4;hero++){
    const list=trials(hero)
    assert.equal(list.length,4)
    for(const trial of list){
      assert.ok(trial.name.length<=20&&trial.name.length>0,trial.name)
      titles.add(trial.name)
      assert.equal(trial.tiers.length,3)
      for(const row of trial.tiers){
        assert.ok(row.text.length>0&&row.text.length<=60,row.text)
        assert.ok(row.steps.length>0&&row.steps.join(' → ').length<=35,row.steps.join(' → '))
      }
    }
  }
  assert.equal(titles.size,16)
  assert.throws(()=>trials(4),RangeError)
  assert.throws(()=>trials(-1),RangeError)
  assert.throws(()=>new TrialRun(new Combat({p1:0,p2:1,mode:'local'}),0))
  const attempt=new TrialRun(dojo(2),2,1)
  for(const [index,tier] of [[4,0],[0,3],[-1,0],[2,1.5],[1,NaN]])assert.throws(()=>attempt.reset(index,tier),RangeError)
  assert.equal(attempt.index,2)
  assert.equal(attempt.tier,1)
})

// Partir des seules commandes de la démo, les jouer dans un essai neuf
// ainsi que dans un dojo libre sans logique d'épreuve, puis vérifier les
// événements et les deux corps à chaque pas. Aucun impact injecté.
for(let id=0;id<4;id++)test('Les douze prises du masque '+id+' sont jouables sur les quatre gabarits',()=>{
  for(const [index,trial] of trials(id).entries())for(const [tier,goal] of trial.tiers.entries())for(let enemy=0;enemy<4;enemy++){
    const title=trial.name+' · sceau '+(tier+1)+' · cible '+enemy
    const c=dojo(id,enemy),game=dojo(id,enemy),free=dojo(id,enemy)
    const demo=new TrialRun(c,index,tier,true)
    const attempt=new TrialRun(game,index,tier)
    assert.equal(demo.goal,goal)
    assert.equal(demo.trial,trial)
    free.dummy=goal.dummy
    for(const i of [0,1])free.fighters[i].x=c.fighters[i].x
    const events:CombatEvent[]=[]
    let steps=0,progress=0,awards=0
    while(demo.status==='demo'&&steps++<210){
      const recorded=demo.step(held)
      assert.equal(demo.earned,0,title)
      const input={...demo.keys}
      const real=attempt.step(input)
      assert.deepEqual(real,recorded,title)
      assert.deepEqual(real,free.step(input),title)
      assert.deepEqual(game.fighters,free.fighters,title)
      assert.ok(demo.progress>=progress&&demo.progress<=goal.steps.length,title)
      assert.equal(demo.progress,attempt.progress,title)
      assert.equal(demo.restarted,false)
      assert.ok(demo.tip.length<=32&&demo.command.length<=32,title+' · '+demo.tip)
      assert.ok(attempt.tip.length<=32&&attempt.command.length<=32,title+' · '+attempt.tip)
      if(attempt.earned)awards++
      progress=demo.progress
      events.push(...real)
    }
    assert.equal(demo.status,'shown',title+' · '+demo.tip)
    assert.equal(attempt.status,'won',title+' · '+attempt.tip)
    assert.equal(attempt.progress,goal.steps.length)
    assert.equal(attempt.earned,tier+1)
    assert.equal(awards,1)
    assert.deepEqual(c.stats,free.stats,title)
    assert.deepEqual(game.stats,free.stats,title)
    assert.ok(events.some(e=>e.player===0&&['hit','block','break'].includes(e.type)),title)
    for(let n=0;n<100;n++){
      attempt.step(held)
      assert.equal(attempt.earned,0)
      assert.equal(attempt.status,'won')
    }
    run(demo,59,held)
    assert.equal(demo.status,'shown')
    demo.step(held)
    assert.equal(demo.status,'play')
    assert.equal(demo.restarted,true)
    assert.equal(demo.progress,0)
    assert.equal(demo.earned,0)
    assert.deepEqual(demo.keys,{})
    assert.equal(c.dummy,goal.dummy)
    assert.equal(c.projectiles.length,0)
    assert.equal(c.stats[0].damage,0)
    demo.step()
    assert.equal(demo.restarted,false)
  }
})

function show(hero:number,index:number,tier:number,enemy=0){
  const game=dojo(hero,enemy)
  const demo=new TrialRun(game,index,tier,true)
  const input:Input[]=[],events:CombatEvent[]=[]
  while(demo.status==='demo'&&input.length<210){
    events.push(...demo.step())
    input.push(demo.keys)
  }
  assert.equal(demo.status,'shown')
  return {game,input,events}
}
test('Les sceaux exigent les techniques propres à chaque masque',()=>{
  const kiba=show(0,3,2)
  assert.deepEqual(kiba.events.filter(e=>e.type==='hit').map(e=>e.action),['jab','cross','hook','kick','super','super','super'])
  assert.equal(kiba.game.stats[0].maxCombo,7)
  assert.equal(show(0,2,2).game.stats[0].parries,1)

  const smog=show(1,1,2)
  assert.equal(smog.game.stats[1].blocks,6)
  assert.equal(smog.events.at(-1)?.type,'break')
  assert.equal(smog.game.fighters[1].guard,0)
  assert.deepEqual(show(1,2,2).events.filter(e=>e.type==='dash'||e.type==='hit').map(e=>e.action),['backdash','skill','super','super','super'])
  assert.equal(show(1,3,2).game.stats[0].maxCombo,5)

  assert.equal(show(2,0,2).events.filter(e=>e.type==='projectile').length,2)
  assert.equal(show(2,1,1).game.fighters[0].facing,-1)
  assert.deepEqual(show(2,2,2).events.filter(e=>e.type==='hit').map(e=>e.action),['jab','uppercut','airPunch','airKick'])
  assert.equal(show(2,3,2).game.stats[0].maxCombo,8)

  const grip=show(3,1,2)
  assert.equal(grip.game.stats[0].throws,1)
  assert.equal(grip.game.fighters[0].facing,-1)
  const armor=show(3,2,2)
  assert.deepEqual(armor.events.filter(e=>e.type==='hit').map(e=>[e.player,e.action,e.counter]),[[1,'jab',true],[0,'skill',true],[0,'super',false]])
  assert.equal(show(3,3,2).game.stats[0].maxCombo,6)
})

test('Un échec reste lisible 75 pas, puis libère le même placement sans rejouer le bouton tenu',()=>{
  const c=dojo(0,1),t=new TrialRun(c,0)
  const before=c.fighters.map(f=>f.x)
  t.step({heavy:true})
  assert.equal(t.status,'failed')
  assert.match(t.tip,/Spécial/)
  run(t,74,{skill:true})
  assert.equal(t.status,'failed')
  assert.equal(t.earned,0)
  t.step({skill:true})
  assert.equal(t.restarted,true)
  assert.equal(t.status,'play')
  assert.deepEqual(before,c.fighters.map(f=>f.x))
  run(t,50,{skill:true})
  assert.equal(c.stats[0].specials,0)
  t.step()
  t.step({skill:true})
  run(t,55)
  assert.equal(t.status,'won')
  assert.equal(c.stats[0].specials,1)
})

test('Une onde au contact, un crochet non annulé et une fausse parade ne donnent pas de sceau',()=>{
  const c=dojo(0,1),close=new TrialRun(c,0)
  run(close,40,{right:true})
  close.step({skill:true})
  assert.equal(close.status,'failed')
  assert.match(close.tip,/distance/)
  assert.equal(close.earned,0)

  const pressure=new TrialRun(dojo(1),3,1)
  run(pressure,23,{skill:true})
  assert.equal(pressure.status,'failed')
  assert.match(pressure.tip,/crochet/)
  assert.equal(pressure.earned,0)

  const block=new TrialRun(c,2,0)
  run(block,54,{guard:true})
  assert.equal(block.status,'failed')
  assert.match(block.tip,/trop tôt/)
  assert.equal(block.earned,0)
})

test('Un mouvement à contretemps, du mauvais côté ou sans interception est refusé',()=>{
  const echo=new TrialRun(dojo(2),1,1)
  echo.step({up:true})
  assert.equal(echo.status,'failed')
  assert.match(echo.tip,/avant/)
  const oni=new TrialRun(dojo(3),2)
  run(oni,58,{skill:true})
  assert.equal(oni.status,'failed')
  assert.equal(oni.earned,0)
  const t=new TrialRun(dojo(0),3,2)
  run(t,61,{light:true})
  assert.equal(t.status,'failed')
  assert.match(t.tip,/interrompue/)
  assert.equal(t.earned,0)
})

test('Replacer pendant un projectile ou le gel annule le geste et la progression',()=>{
  const c=dojo(2),t=new TrialRun(c,0,0,true)
  run(t,37)
  assert.ok(c.projectiles.length)
  t.reset(3,0)
  assert.equal(t.command,'')
  assert.equal(c.projectiles.length,0)
  t.step({super:true})
  assert.ok(c.freeze)
  t.reset(2,1,true)
  assert.equal(c.freeze,0)
  assert.equal(t.status,'demo')
  assert.equal(t.progress,0)
  assert.equal(t.goal, trials(2)[2].tiers[1])
  run(t,14)
  t.reset()
  assert.equal(t.status,'play')
  assert.equal(t.progress,0)
  assert.equal(c.stats[0].hits,0)
  assert.equal(c.fighters[0].meter,100)
})

test('Les prises serrées acceptent plusieurs instants de pression au tactile',()=>{
  // Décaler un seul appui sans modifier les suivants. Un toucher dure
  // au moins un dixième de seconde, même si la démo fait plus court.
  const cases:[number,number,number,keyof Input,number][]=[
    [0,2,2,'guard',4],[1,2,0,'dash',5],[2,1,2,'light',4],
    [3,2,2,'dash',30],[3,2,2,'skill',9]
  ]
  for(const [id,index,tier,key,minimum] of cases)for(let enemy=0;enemy<4;enemy++){
    const {input}=show(id,index,tier,enemy)
    const attempt=new TrialRun(dojo(id,enemy),index,tier)
    const start=input.findIndex(k=>k[key])
    assert.ok(start>=0)
    let end=start
    while(input[end]?.[key])end++
    const length=Math.max(6,end-start)
    let largest=0,streak=0
    for(let n=0;n<Math.min(end+35,input.length);n++){
      const seq=input.slice()
      seq.fill({},start,end)
      for(let j=n;j<n+length;j++)seq[j]={...seq[j],...input[start]}
      attempt.reset()
      for(let j=0;j<seq.length+42&&attempt.status==='play';j++)attempt.step(seq[j])
      streak=attempt.status==='won'?streak+1:0
      largest=Math.max(largest,streak)
    }
    assert.ok(largest>=minimum,attempt.trial.name+' · '+key+' · cible '+enemy+' · '+largest)
  }
})
