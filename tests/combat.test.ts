import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Combat, HZ, INTRO_FRAMES, KO_FRAMES, LIMIT, move,
  type CombatEvent, type Input} from '../src/combat.ts'
import {cast} from '../src/data.ts'
import {Rival} from '../src/combat-ai.ts'
import {decodeInput,encodeInput,packFrame} from '../src/lan-types.ts'

const arena=(p1=0,p2=0)=>new Combat({p1,p2,mode:'local',intro:false})
function close(c:Combat,gap=1){
  c.fighters[0].x=-gap/2
  c.fighters[1].x=gap/2
  return c
}
function run(c:Combat,steps:number,a:Input={},b:Input={}){
  const events:CombatEvent[]=[]
  for(let n=0;n<steps;n++) events.push(...c.step(a,b))
  return events
}
const hits=(events:CombatEvent[])=>events.filter(e=>e.type==='hit')
const has=(events:CombatEvent[],type:CombatEvent['type'])=>events.some(e=>e.type===type)
function randomInput(seed:number){
  let s=seed|0
  function random(){ s^=s<<13; s^=s>>>17; s^=s<<5; return (s>>>0)/4294967296 }
  return ()=>{
    const x=random(),y=random()
    return {left:x<.3,right:x>.61,down:y<.2,up:y>.94,guard:random()<.12,light:random()<.16,
      heavy:random()<.094,skill:random()<.041,dash:random()<.026,super:random()<.025}
  }
}
function mirror(input:Input):Input{ return {...input,left:input.right,right:input.left} }

test('Durées en frames, phases de début et identifiants des combattants',()=>{
  const c=new Combat({p1:2,p2:3,mode:'local'})
  assert.equal(c.fighters[0].maxHp,cast[2].life)
  assert.equal(c.fighters[1].maxHp,cast[3].life)
  assert.equal(c.phase,'intro')
  assert.equal(c.time,80)
  assert.equal(c.target,2)
  assert.deepEqual(run(c,INTRO_FRAMES,{right:true,light:true}).map(e=>e.type),['round','fight'])
  assert.equal(c.phase,'fight')
  assert.equal(c.fighters[0].x,-1.35)
  run(c,HZ)
  assert.equal(c.time,79)
  assert.throws(()=>arena(4),RangeError)
  assert.throws(()=>arena(-1),RangeError)
})

test('Un coup ne peut toucher que dans sa fenêtre active, une seule fois',()=>{
  for(let id=0;id<cast.length;id++){
    const c=close(arena(id))
    const start=move(id,'jab')!.hits[0].from
    const before=run(c,start,{light:true})
    assert.equal(hits(before).length,0)
    const impact=hits(c.step())[0]
    assert.equal(impact.action,'jab')
    assert.equal(c.fighters[0].age,start)
    const after=run(c,31)
    assert.equal(hits(after).length,0)
    assert.equal(c.stats[0].damage,impact.damage)
    assert.equal(c.fighters[1].hp,c.fighters[1].maxHp-impact.damage)
  }
  assert.equal(hits(run(arena(),30,{light:true})).length,0)
})

test('Maintenir le poing enchaîne trois attaques distinctes puis s’arrête',()=>{
  for(let id=0;id<cast.length;id++){
    const c=close(arena(id))
    const events=hits(run(c,72,{light:true}))
    assert.deepEqual(events.map(e=>e.action),['jab','cross','hook'])
    assert.deepEqual(events.map(e=>e.combo),[1,2,3])
    assert.equal(c.fighters[0].comboDamage,events.reduce((sum,e)=>sum+e.damage,0))
    assert.equal(c.stats[0].maxCombo,3)
    run(c,100,{light:true})
    assert.equal(c.fighters[0].combo,0)
    assert.equal(c.stats[0].hits,3)
  }
})

test('Un appui bref au milieu du gel est conservé, le monde reste immobile',()=>{
  const c=close(arena())
  run(c,5,{light:true})
  const freeze=c.freeze
  assert.ok(freeze>1)
  const before=c.fighters.map(f=>[f.x,f.age,f.hp])
  c.step({heavy:true})
  run(c,freeze-1)
  assert.deepEqual(c.fighters.map(f=>[f.x,f.age,f.hp]),before)
  assert.equal(c.freeze,0)
  c.step()
  assert.equal(c.fighters[0].action,'kick')
  assert.equal(hits(run(c,20))[0].combo,2)
})

test('L’uppercut se prolonge par un saut et une série aérienne',()=>{
  const c=close(arena())
  const events:CombatEvent[]=[]
  for(let n=0;n<100;n++){
    const input=n<7?{down:true,light:true}:n<14?{up:true}:n<26?{light:true}:{heavy:true}
    for(const event of c.step(input)){
      events.push(event)
      if(event.type==='hit'){
        assert.equal(c.fighters[1].action,'launch')
        assert.equal(c.fighters[1].age,0,'Réaction au coup '+event.action)
      }
    }
  }
  assert.deepEqual(hits(events).map(e=>e.action),['uppercut','airPunch','airKick'])
  assert.equal(c.stats[0].maxCombo,3)
  assert.equal(events.filter(e=>e.type==='land').length,2)
  assert.ok(c.fighters.every(f=>f.y===0&&f.onGround))
})

test('Garde haute, basse, recul et parade de dernière seconde',()=>{
  const high=close(arena())
  const blocked=run(high,24,{heavy:true},{guard:true})
  assert.ok(has(blocked,'block'))
  assert.equal(high.stats[1].blocks,1)
  assert.equal(high.fighters[1].hp,high.fighters[1].maxHp)
  assert.ok(high.fighters[1].guard<100)
  assert.ok(has(run(close(arena()),14,{light:true},{right:true}),'block'))
  const sweep={down:true,heavy:true}
  assert.equal(hits(run(close(arena()),15,sweep,{guard:true}))[0].action,'sweep')
  assert.ok(has(run(close(arena()),15,sweep,{guard:true,down:true}),'block'))
  const parry=close(arena())
  run(parry,3,{light:true})
  const result=run(parry,2,{},{guard:true})
  assert.ok(has(result,'parry'))
  assert.equal(result.find(e=>e.type==='parry')!.player,1)
  assert.equal(parry.fighters[0].action,'stun')
  assert.equal(parry.stats[1].parries,1)
  assert.equal(parry.stats[0].damage,0)
})

test('Les coups gardés épuisent la défense et sa rupture ouvre une riposte',()=>{
  const c=close(arena())
  c.fighters[1].guard=10
  const events=run(c,12,{heavy:true},{guard:true})
  assert.ok(has(events,'break'))
  assert.equal(c.fighters[1].guard,0)
  assert.equal(c.fighters[1].action,'stun')
  run(c,85)
  assert.ok(c.fighters[1].guard>=55)
  assert.equal(c.fighters[1].action,'idle')
})

test('Une projection traverse la garde, un saut l’esquive, deux saisies se neutralisent',()=>{
  for(let id=0;id<cast.length;id++){
    const c=close(arena(id,id))
    const events=run(c,14,{right:true,heavy:true},{guard:true})
    assert.equal(hits(events)[0].action,'throw')
    assert.equal(c.stats[0].throws,1)
  }
  const jump=run(close(arena()),14,{right:true,heavy:true},{up:true})
  assert.equal(hits(jump).length,0)
  const tech=run(close(arena()),16,{right:true,heavy:true},{left:true,heavy:true})
  assert.equal(hits(tech).length,0)
  assert.equal(tech.filter(e=>e.type==='parry').length,2)
})

test('Contre, échange simultané et égalité exacte',()=>{
  const counter=close(arena())
  const first=hits(run(counter,12,{light:true},{heavy:true}))[0]
  assert.equal(first.counter,true)
  assert.ok(first.damage>move(0,'jab')!.hits[0].damage)
  const trade=close(arena())
  for(const f of trade.fighters) f.hp=10
  const events=hits(run(trade,6,{light:true},{light:true}))
  assert.deepEqual(events.map(e=>e.damage),[10,10])
  assert.equal(trade.overtime,true)
  assert.equal(trade.winner,-1)
  assert.ok(trade.fighters.every(f=>f.hp===1))
  run(trade,26)
  run(trade,6,{light:true})
  assert.equal(trade.winner,0)
})

test('Dash avant, arrière, double appui et distances aux murs',()=>{
  const dash=arena()
  dash.step({dash:true})
  assert.equal(dash.fighters[0].action,'dash')
  run(dash,13)
  assert.ok(dash.fighters[0].x>-.32)
  assert.equal(dash.stats[0].dashes,1)
  const back=arena()
  back.step({left:true})
  back.step({})
  back.step({left:true})
  assert.equal(back.fighters[0].action,'backdash')
  run(back,140,{left:true},{right:true})
  assert.equal(back.fighters[0].x,-LIMIT)
  assert.equal(back.fighters[1].x,LIMIT)
  run(back,180,{right:true})
  assert.ok(back.fighters[1].x-back.fighters[0].x>.8)
  assert.ok(back.fighters[1].x<=LIMIT)
})

test('Les appuis et les directions changent après un saut croisé',()=>{
  const c=close(arena())
  run(c,53,{up:true,right:true})
  const [a,b]=c.fighters
  assert.ok(a.onGround)
  assert.ok(a.x>b.x)
  assert.equal(a.facing,-1)
  assert.equal(b.facing,1)
  for(let n=0;n<60&&a.x-b.x>1;n++) c.step({left:true})
  assert.ok(a.x-b.x<=1)
  const fwd=c.step({left:true,heavy:true})
  assert.equal(fwd.find(e=>e.type==='swing')?.action,'throw')
})

test('Spéciaux différenciés et utilisables à distance de départ',()=>{
  for(let id=0;id<cast.length;id++) for(let enemy=0;enemy<cast.length;enemy++){
    const c=arena(id,enemy)
    const events=run(c,100,{skill:true})
    assert.equal(hits(events).length,[1,2,2,1][id])
    assert.equal(events.filter(e=>e.type==='projectile').length,[1,0,2,0][id])
    assert.equal(c.stats[0].specials,1)
    assert.equal(c.fighters[0].skillCooldown,0)
    assert.equal(c.projectiles.length,0)
    assert.ok(hits(events).every(e=>e.action==='skill'))
  }
})

test('Le délai de recharge empêche la répétition immédiate du spécial',()=>{
  const c=arena(0,3)
  run(c,32,{skill:true})
  c.step()
  c.step({skill:true})
  assert.ok(c.fighters[0].skillCooldown>0)
  assert.equal(c.stats[0].specials,1)
  run(c,45)
  c.step({skill:true})
  assert.equal(c.stats[0].specials,2)
})

test('L’armure d’Oni absorbe un seul impact et ne donne pas une invincibilité totale',()=>{
  const c=close(arena(0,3))
  run(c,2,{}, {skill:true})
  const event=hits(run(c,5,{light:true}))[0]
  assert.equal(event.player,0)
  assert.ok(event.damage>0)
  assert.equal(c.fighters[1].action,'skill')
  assert.equal(c.fighters[1].armored,false)
  const events=hits(run(c,17,{light:true}))
  assert.equal(events[0].action,'cross')
  assert.equal(c.fighters[1].action,'hit')
})

test('Les quatre supers exigent et dépensent toute la jauge',()=>{
  for(let id=0;id<cast.length;id++){
    const c=close(arena(id))
    c.fighters[0].meter=99
    c.step({super:true})
    assert.equal(c.stats[0].supers,0)
    run(c,10)
    c.fighters[0].meter=100
    const events=run(c,112,{super:true})
    assert.equal(events.filter(e=>e.type==='super').length,1)
    assert.equal(c.stats[0].supers,1)
    assert.equal(c.fighters[0].meter,0)
    assert.equal(hits(events).length,[3,3,4,1][id])
    assert.ok(c.stats[0].damage>250)
  }
})

test('Le K.-O. en deux manches conserve les identités et ne distribue rien deux fois',()=>{
  const c=close(arena())
  const pair=[...c.fighters]
  for(let round=1;round<=2;round++){
    close(c)
    c.fighters[1].hp=1
    const events=run(c,5,{light:true})
    assert.ok(has(events,'ko'))
    assert.equal(c.phase,'ko')
    assert.equal(c.winner,0)
    assert.deepEqual(c.wins,[round,0])
    assert.equal(c.fighters[0].action,'win')
    assert.equal(c.fighters[1].action,'ko')
    const after=run(c,KO_FRAMES)
    assert.equal(has(after,'end'),round===2)
    assert.equal(c.phase,round===1?'fight':'end')
    assert.ok(pair.every((f,i)=>c.fighters[i]===f))
  }
  assert.equal(c.round,2)
  assert.equal(c.stats[0].damage,2)
  assert.deepEqual(run(c,300,{skill:true}),[])
  assert.deepEqual(c.wins,[2,0])
})

test('Au gong, les pourcentages de vie décident. Une égalité joue au premier impact',()=>{
  const c=arena(2,3)
  c.fighters[0].hp=900
  c.fighters[1].hp=1000
  run(c,80*HZ)
  assert.equal(c.winner,0)
  const tie=arena(0,3)
  run(tie,80*HZ)
  assert.equal(tie.overtime,true)
  assert.equal(tie.phase,'fight')
  run(tie,30,{skill:true})
  assert.equal(tie.winner,0)
})

test('Le dojo ne se termine pas, rétablit la vie et permet une remise à zéro',()=>{
  const c=close(new Combat({p1:0,p2:2,mode:'training'}))
  assert.equal(c.phase,'fight')
  run(c,33,{light:true})
  assert.ok(c.fighters[1].hp<c.fighters[1].maxHp)
  run(c,140)
  assert.equal(c.fighters[1].hp,c.fighters[1].maxHp)
  run(c,80*HZ)
  assert.equal(c.time,80)
  assert.equal(c.phase,'fight')
  c.step({super:true})
  assert.ok(c.freeze>0)
  c.resetTraining()
  assert.equal(c.freeze,0)
  assert.equal(c.phaseFrame,0)
  assert.equal(c.fighters[0].meter,100)
  assert.equal(c.fighters[0].x,-1.35)
  assert.equal(c.stats[0].damage,0)
  assert.equal(c.stats[0].supers,0)
})

test('Mannequins du dojo et garde après impact',()=>{
  const c=new Combat({p1:0,p2:1,mode:'training',dummy:'guard'})
  assert.ok(has(run(c,30,{skill:true}),'block'))
  c.resetTraining()
  c.dummy='jump'
  assert.ok(has(c.step(),'jump'))
  c.resetTraining()
  c.dummy='attack'
  assert.ok(hits(run(c,90)).some(e=>e.player===1))
  c.resetTraining()
  close(c)
  c.dummy='crouch'
  assert.ok(has(run(c,16,{heavy:true,down:true}),'block'))
  c.resetTraining()
  close(c)
  c.dummy='react'
  assert.equal(hits(run(c,31,{light:true})).length,2)
  run(c,35)
  assert.ok(has(run(c,12,{heavy:true}),'block'))
})

test('Même graine et mêmes intentions redonnent les mêmes événements et statistiques',()=>{
  const make=()=>new Combat({p1:1,p2:3,mode:'cpu',difficulty:2,seed:3932112})
  const c=make(),d=make(),input=randomInput(27015)
  for(let f=0;f<15000&&c.phase!=='end';f++){
    const a=input()
    assert.deepEqual(c.step(a),d.step(a))
  }
  assert.equal(c.phase,'end')
  assert.deepEqual(c.fighters,d.fighters)
  assert.deepEqual(c.stats,d.stats)
  assert.deepEqual(c.wins,d.wins)
})

test('Parade et rupture de garde démarrent une nouvelle série sauf en relecture historique',()=>{
  for(const legacyAI of [false,true])for(const kind of ['parry','break'] as const){
    const c=close(new Combat({p1:0,p2:1,mode:'local',intro:false,legacyAI}),.96)
    const events:CombatEvent[]=[]
    for(let f=0;f<80;f++){
      if(kind==='break'&&f===28)c.fighters[1].guard=1
      events.push(...c.step(
        {light:f===0||f===43||(kind==='break'&&f===28),guard:kind==='parry'&&f>=31&&f<=32},
        {light:kind==='parry'&&f===28,guard:kind==='break'&&f>=22}
      ))
    }
    assert.ok(has(events,kind))
    assert.deepEqual(hits(events).map(e=>e.combo),[1,legacyAI?2:1])
    assert.equal(c.stats[0].maxCombo,legacyAI?2:1)
    const expected=kind==='parry'?(legacyAI?44:46):(legacyAI?55:57)
    assert.equal(hits(events)[1].damage,expected)
  }
})

test('Replays v1, les douze suites de commandes de l’ancienne IA restent inchangées',()=>{
  // Références relevées avant l’évolution de Rival, une manche par héros et niveau.
  const rows:number[][]=[]
  for(const p1 of [0,1,2,3])for(const difficulty of [0,1,2] as const){
    const c=new Combat({p1,p2:3-p1,seed:0x5ca7a+17*p1,difficulty,wins:1,legacyAI:true})
    let stamp=2166136261
    while(c.phase!=='end'&&c.frame<7000){
      const f=c.frame
      c.step({right:f%250<86,light:f%75<30,heavy:f%73===43,guard:f%50>38,down:f%62>44,
              skill:f%34===11,super:f%41===22,up:f%220===83})
      stamp=Math.imul(stamp^encodeInput(c.cpuInput),16777619)>>>0
    }
    rows.push([c.frame,c.winner,c.stats[0].damage,c.stats[1].damage,stamp])
  }
  assert.deepEqual(rows,[
    [1171,0,1120,112,881266150],[1036,1,608,1000,3954267181],[701,1,101,1000,3542632945],
    [1081,0,930,667,3877094058],[1178,0,930,800,1197716590],[981,1,242,1060,2797641706],
    [1375,0,1060,607,3349591645],[1159,0,1060,284,894474303],[580,1,0,930,2591303950],
    [785,0,1000,58,2679154355],[1095,0,1000,606,2558502915],[1088,1,745,1120,1613612601]
  ])
})

test('Replays v2, les deux masques rejoués en local restituent chaque trame du duel CPU',()=>{
  const phases=new Set<string>()
  for(const p1 of [0,1,2,3])for(const difficulty of [0,1,2] as const){
    const live=new Combat({p1,p2:3-p1,seed:120+81*p1,difficulty})
    const replay=new Combat({p1,p2:3-p1,mode:'local',seed:42})
    const play=randomInput(497+25*p1)
    while(live.phase!=='end'&&live.frame<21000){
      const input=play()
      const events=live.step(input)
      const mirrored=replay.step(decodeInput(encodeInput(input)),decodeInput(encodeInput(live.cpuInput)))
      assert.deepEqual(packFrame(replay,0,mirrored),packFrame(live,0,events))
      phases.add(live.freeze?'freeze':live.phase)
    }
    assert.equal(live.phase,'end')
    assert.ok(live.round>=2)
  }
  assert.deepEqual(phases,new Set(['intro','fight','freeze','ko','end']))
})

test('Les quatre exercices de série du guide passent face à la garde après impact',()=>{
  const plans=[
    {follow:[{heavy:true},{super:true}],expected:'jab cross hook kick super super super'},
    {follow:[{skill:true},{super:true}],expected:'jab skill super super super'},
    {follow:[{down:true,light:true},{up:true},{light:true},{heavy:true}],expected:'jab uppercut airPunch airKick'},
    {follow:[{heavy:true},{skill:true},{super:true}],expected:'jab cross hook kick skill super'}
  ]
  for(const [p1,plan] of plans.entries())for(let p2=0;p2<cast.length;p2++){
    const c=close(new Combat({p1,p2,mode:'training',dummy:'react'}))
    const events:CombatEvent[]=[]
    let hold=p1===0||p1===3,next=-1,index=0
    for(let n=0;n<150;n++){
      const input=n===next?plan.follow[index++]:n===0||hold?{light:true}:{}
      for(const event of c.step(input)){
        events.push(event)
        if(event.type==='jump')next=n+2
        if(event.type==='hit'&&(!hold||event.combo===3)){
          next=n+3
          hold=false
        }
      }
    }
    assert.ok(!has(events,'block'))
    assert.equal(hits(events).map(e=>e.action).join(' '),plan.expected)
    assert.equal(c.stats[0].maxCombo,hits(events).length)
  }
})

test('La difficulté s’adapte aux répétitions et l’expert varie ses enchaînements',()=>{
  // Même pilote, mêmes graines et mêmes personnages aux trois niveaux. Un
  // nouveau réglage conserve une marge, sans contraindre un score précis.
  const defeats=[0,0,0]
  let aerial=0,ground=0
  const moves=new Set<string>()
  for(const difficulty of [0,1,2] as const)for(let p1=0;p1<4;p1++)for(let p2=0;p2<4;p2++)for(let n=0;n<6;n++){
    const seed=Math.imul(n+131,1838379)^Math.imul(155,71123729)
    const c=new Combat({p1,p2,seed,difficulty,intro:false,wins:1})
    while(c.phase==='fight'&&c.frame<6500){
      const events=c.step({guard:true,skill:c.frame%10<4})
      for(const e of events)if(difficulty===2&&e.type==='hit'&&e.player===1){
        moves.add(e.action)
        if(e.combo>1&&(e.action==='airPunch'||e.action==='airKick'))aerial++
        if(e.combo>3&&e.action==='kick')ground++
      }
    }
    assert.equal(c.phase,'ko')
    if(c.winner===0)defeats[difficulty]++
  }
  assert.ok(defeats[0]>=60&&defeats[2]<=31)
  assert.ok(defeats[0]>defeats[1]+10&&defeats[1]>defeats[2]+10)
  assert.ok(aerial>=10&&ground>=4)
  assert.equal(moves.size,11)
})

test('Inverser les deux joueurs et les directions laisse le duel symétrique',()=>{
  for(let id=0;id<cast.length;id++){
    const c=arena(id,3-id),d=arena(3-id,id)
    const a=randomInput(131+id),b=randomInput(16+id)
    for(let f=0;f<7000&&c.phase!=='end';f++){
      const left=a(),right=b()
      c.step(left,right)
      d.step(mirror(right),mirror(left))
      for(const i of [0,1]){
        const x=c.fighters[i],y=d.fighters[1-i]
        assert.equal(x.hp,y.hp)
        assert.equal(x.action,y.action)
        assert.ok(Math.abs(x.x+y.x)<1e-8)
        assert.equal(x.y,y.y)
        assert.equal(x.meter,y.meter)
      }
    }
  }
})

test('Stress de 96 manches en entrée aléatoire : ressources bornées et résultats valides',()=>{
  for(let n=0;n<96;n++){
    const c=new Combat({p1:n%4,p2:(n>>2)%4,mode:n<48?'cpu':'local',difficulty:(n%3) as 0|1|2,wins:1,seed:n*997})
    const a=randomInput(99+n),b=randomInput(590+n)
    for(let f=0;f<8000&&c.phase!=='end';f++){
      c.step(a(),b())
      for(const j of c.fighters){
        assert.ok(j.x>=-LIMIT-1e-8&&j.x<=LIMIT+1e-8)
        assert.ok(j.y>=0&&j.y<8)
        assert.ok(j.hp>=0&&j.hp<=j.maxHp)
        assert.ok(j.guard>=0&&j.guard<=100)
        assert.ok(j.meter>=0&&j.meter<=100)
        assert.ok(j.combo>=0&&j.combo<30)
      }
      assert.ok(c.projectiles.length<=10)
    }
    assert.equal(c.phase,'end')
    assert.equal(c.wins[0]+c.wins[1],1)
    assert.ok(c.winner===0||c.winner===1)
  }
})

// Passe longue facultative. Chaque paire joue des deux côtés avec les mêmes
// suites de tirages de l'IA. Ce contrôle ne remplace pas un test de joueurs.
if(process.env.FANGSHIFT_BALANCE==='1') test('Mesure croisée par combattant et difficulté',()=>{
  const summary=cast.map(f=>({name:f.name,wins:0,rounds:0,frames:0}))
  let matches=0
  for(let left=0;left<cast.length;left++) for(let right=left+1;right<cast.length;right++){
    for(const level of [0,1,2] as const) for(let run=1;run<=100;run++) for(const [p1,p2] of [[left,right],[right,left]]){
      const c=new Combat({p1,p2,mode:'local',difficulty:level,intro:false,wins:1})
      const cpuA=new Rival(run*5783213,level),cpuB=new Rival(run*75209851,level)
      const [a,b]=c.fighters
      let cmdA:Input={},cmdB:Input={}
      for(let f=0;f<8000&&c.phase!=='end';f++){
        if(!c.freeze&&c.phase==='fight'){
          const incoming=c.projectiles.filter(p=>p.owner===1).map(p=>({...p,owner:0 as const}))
          cmdA=cpuA.think(a,b,incoming)
          cmdB=cpuB.think(b,a,c.projectiles)
        }
        c.step(cmdA,cmdB)
      }
      assert.equal(c.phase,'end')
      assert.ok(c.winner===0||c.winner===1)
      for(const fighter of c.fighters){
        const row=summary[fighter.id]
        row.frames+=c.frame
        row.rounds++
      }
      summary[c.fighters[c.winner].id].wins++
      matches++
    }
  }
  console.table(summary.map(s=>({...s,percent:(100*s.wins/s.rounds).toFixed(2),seconds:(s.frames/HZ/s.rounds).toFixed(2)})))
  assert.equal(matches,3600)
  for(const s of summary) assert.ok(s.wins/s.rounds>.32&&s.wins/s.rounds<.68,s.name+' hors de la plage de surveillance')
})
