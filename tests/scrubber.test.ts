import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Combat,HZ,type CombatEvent} from '../src/combat.ts'
import {playback,playbackOptions,type Replay} from '../src/career-replay.ts'
import {packFrame} from '../src/lan-types.ts'
import {ReplayDeck,type ReplayMark} from '../src/scrubber.ts'
import {record,versus,local,original,legacy,aerialVictory,crossing} from './scrubber-fixtures.ts'
type Sample={state:string,time:number,animated:number}
function state(c:Combat,e:CombatEvent[]){
  return JSON.stringify([packFrame(c,0,e),c.cpuInput])
}
function reference(film:Replay){
  const c=new Combat(playbackOptions(film)),next=playback(film)
  const frames:Sample[]=[{state:state(c,[]),time:0,animated:0}]
  let time=0
  while(c.frame<film.frames){
    const previous=c.round
    const animated=(c.phase==='fight'&&c.freeze>0)?0:1/HZ
    const events=c.step(...next())
    if(c.round!==previous||events.some(e=>e.type==='round'))time=0
    time+=animated
    frames.push({state:state(c,events),time,animated})
  }
  assert.equal(c.phase,'end')
  return frames
}
function compare(deck:ReplayDeck,samples:Sample[]){
  const expected=samples[deck.frame]
  assert.equal(state(deck.combat,deck.events),expected.state,'Divergence à l’image '+deck.frame)
  assert.equal(deck.animated,expected.animated)
  assert.equal(deck.time,expected.time)
  assert.equal(deck.elapsed,deck.frame/HZ)
}

test('relecture directe, accélérée, ralentie ou par lots avec les quatre couples v2',()=>{
  let observations=0
  for(const id of [0,1,2,3]){
    const film=versus(id),expected=reference(film)
    const deck=new ReplayDeck(film)
    for(const pattern of [[1],[0,1],[2],[3,0,1,5,12]]){
      deck.seek(0)
      let n=0
      while(deck.frame<deck.length){
        const steps=pattern[n++%pattern.length]
        for(let i=0;i<steps&&deck.frame<deck.length;i++){
          const events=deck.step()
          assert.equal(events,deck.events)
          observations+=events.length
        }
        compare(deck,expected)
      }
      assert.equal(deck.frame,film.frames)
      assert.equal(deck.events.at(-1)?.type,'end')
      assert.deepEqual(deck.step(),[])
      assert.deepEqual(deck.combat.wins,film.score)
      assert.deepEqual(deck.combat.stats[0],film.stats)
    }
  }
  assert.ok(observations>1000)
})

test('retours aléatoires et reconstitution exacte des 120 derniers pas, avec ou sans salut',()=>{
  for(const film of [local(),local(false)]){
    const expected=reference(film)
    const screen=new Combat(playbackOptions(film))
    const deck=new ReplayDeck(film,screen)
    const pointers=(c:Combat)=>[c,c.wins,c.projectiles,c.stats,...c.stats,c.fighters,...c.fighters]
    const refs=pointers(screen)
    assert.equal(deck.frame,0)
    assert.equal(deck.prepared,0)
    assert.deepEqual(deck.marks,[])
    for(let i=0;i<80;i++){
      const target=i?Math.imul(i,271)%film.frames:film.frames
      let start=Math.max(target-120,0),visits=0
      const position=deck.seek(target,120,(p,first)=>{
        assert.equal(first,visits===0)
        assert.equal(p.frame,start+visits)
        compare(p,expected)
        visits++
      })
      assert.equal(position,target)
      assert.equal(visits,target-start+1)
      pointers(deck.combat).forEach((value,i)=>assert.equal(value,refs[i]))
      if(position<deck.length){deck.step();compare(deck,expected)}
    }
    assert.equal(deck.seek(-32),0)
    compare(deck,expected)
    assert.equal(deck.seek(.6),1)
    assert.equal(deck.seek(1e9),film.frames)
    compare(deck,expected)
  }
})

test('captures v1 locale et CPU et v2 historique, aucune perte de file ni de décision entre deux sauts',()=>{
  for(const film of legacy){
    const raw=JSON.stringify(film),next=playback(film)
    const deck=new ReplayDeck(film),c=new Combat(playbackOptions(film))
    deck.prepare(film.frames)
    for(let i=1;i<=film.frames;i++){
      const events=c.step(...next())
      if(i%101===0||i===film.frames){
        deck.seek(Math.max(0,i-73))
        deck.seek(i)
        assert.deepEqual(deck.combat,c)
        assert.deepEqual(deck.events,events)
      }
    }
    deck.seek(0)
    while(deck.frame<deck.length)deck.step()
    assert.deepEqual(deck.combat,c)
    assert.deepEqual(deck.combat.wins,film.score)
    assert.equal(JSON.stringify(film),raw)
  }
})

test('l’indexation par tranches reste invisible et un repère désigne une seule série complète',()=>{
  const film=local(),deck=new ReplayDeck(film)
  for(let f=0;f<104;f++)deck.step()
  const current=JSON.stringify(deck.combat),events=deck.events
  assert.equal(deck.prepared,104)
  assert.equal(deck.prepare(),224)
  assert.equal(deck.prepare(0),224)
  while(deck.prepared<deck.length){
    const previous:number=deck.prepared
    assert.equal(deck.prepare(37),Math.min(previous+37,film.frames))
    assert.equal(JSON.stringify(deck.combat),current)
    assert.equal(deck.events,events)
  }
  const c=new Combat(playbackOptions(film)),next=playback(film)
  const marks:ReplayMark[]=[]
  const hits:{frame:number,round:number,e:CombatEvent}[][]=[]
  const streaks:(typeof hits[number])[]=[[],[]]
  while(c.frame<film.frames){
    const events=c.step(...next())
    const {round,frame}=c
    for(const e of events){
      const {type,player}=e
      if(type==='hit'){
        if(e.combo===1){
          streaks[player]=[]
          hits.push(streaks[player])
        }
        streaks[player].push({round,frame,e})
      }else if(type==='super'||type==='ko'||(type==='round'&&round>1)){
        const portrait=type==='super'&&!marks.some(m=>m.portrait&&m.player===player)
        marks.push({type,round,frame,end:frame,player,hits:0,damage:0,portrait})
      }
    }
  }
  for(const chain of hits.filter(s=>s.length>=2)){
    const {round,frame,e}=chain[0]
    marks.push({type:'combo',round,frame,end:chain.at(-1)!.frame,player:e.player,
      hits:chain.length,damage:chain.reduce((sum,h)=>sum+h.e.damage,0),portrait:false})
  }
  marks.sort((a,b)=>a.frame-b.frame)
  assert.deepEqual(deck.marks,marks)
  assert.equal(marks.filter(m=>m.type==='round').length,2)
  assert.equal(marks.filter(m=>m.type==='ko').length,3)
  assert.ok(marks.some(m=>m.type==='combo'&&m.hits>3))
  assert.ok(marks.some(m=>m.type==='super'))
  for(const m of [...marks].reverse()){
    deck.seek(m.frame)
    const event=deck.events.find(e=>e.type===(m.type==='combo'?'hit':m.type)&&e.player===m.player)
    assert.ok(event)
    if(m.type==='combo'){
      assert.equal(event.combo,1)
      deck.seek(m.end)
      assert.equal(deck.combat.fighters[m.player].combo,m.hits)
      assert.equal(deck.combat.fighters[m.player].comboDamage,m.damage)
    }
  }
  assert.deepEqual(deck.marks,marks)
})

test('deux supers simultanés conservent les deux repères et laissent les portraits disponibles',()=>{
  const film=record({p1:0,p2:0,mode:'local',intro:false,wins:2},c=>{
    if(c.frame<560){
      const input={skill:c.frame%90===0&&c.frame<=360,super:c.frame===500}
      return [input,input]
    }
    return [{skill:c.frame%90===0,super:c.frame%60===0},{}]
  })
  const deck=new ReplayDeck(film)
  deck.prepare(film.frames)
  const supers=deck.marks.filter(m=>m.type==='super')
  assert.equal(supers[0].frame,supers[1].frame)
  assert.deepEqual(supers.map(m=>[m.round,m.player,m.portrait]),[[1,0,false],[1,1,false],[2,0,true]])
  assert.equal(deck.marks.filter(m=>m.type==='round').length,1)
  deck.seek(supers[2].frame)
  assert.equal(deck.combat.freeze,8)
  assert.equal(deck.combat.fighters[0].action,'super')
})

test('une prolongation de 31 000 pas reste navigable sans parcourir le film depuis le début',t=>{
  const film=record({p1:0,p2:1,mode:'local',intro:false,wins:1},c=>
    c.frame===31000?[{skill:true},{}]:[{},{}])
  assert.ok(film.frames>31000)
  const deck=new ReplayDeck(film)
  deck.prepare(30000)
  assert.equal(deck.marks.length,0)
  deck.prepare(film.frames)
  assert.deepEqual(deck.marks.map(m=>m.type),['ko'])
  const calls=t.mock.method(Combat.prototype,'step')
  let previous=0
  for(const f of [29999,1,30500,15893,4500,film.frames]){
    deck.seek(f,120,()=>{})
    assert.equal(deck.frame,f)
    assert.ok(calls.mock.callCount()-previous<=120+Math.ceil(film.frames/239))
    previous=calls.mock.callCount()
  }
  assert.equal(deck.combat.phase,'end')
  assert.deepEqual(deck.combat.wins,film.score)
})

test('les traversées gardent leur origine, les appuis au mur ou sous pression terminent la trace de marche',()=>{
  for(const rules of [2,3] as const){
  const deck=new ReplayDeck(crossing(rules))
  deck.seek(62)
  const state0=JSON.stringify(deck.combat),events=deck.events
  for(const n of [4700,150,380,248,420,460,269,319,232,350,380,256]){
    const poses=deck.poseHistory(n)
    if(n>=232&&n<=(rules===3?256:269))assert.ok(n-poses<195,'Appui de départ manquant à '+n)
    else assert.equal(poses,48)
    assert.equal(JSON.stringify(deck.combat),state0)
    assert.equal(deck.events,events)
  }
  }
})

test('une empreinte encore visible retrouve la marche qui a déterminé la position du pied',()=>{
  const deck=new ReplayDeck(crossing())
  for(const window of [0,37,51,64,79]){
    for(const n of [10,240,289,301,324,580,4700]){
      const from=Math.max(0,n-window)
      let origin=Infinity
      for(let f=from;f<=n;f++)origin=Math.min(origin,f-deck.poseHistory(f))
      assert.equal(deck.poseHistory(n,window),n-origin)
    }
  }
})

test('un coup de pied décisif en vol conserve la réception avant le salut de victoire',()=>{
  for(const id of [0,1,2,3]){
    const deck=new ReplayDeck(aerialVictory(id))
    const history=deck.poseHistory(deck.length)
    const mark=deck.marks.find(m=>m.type==='ko')
    assert.ok(mark)
    assert.equal(mark.player,0)
    assert.ok(deck.length-history<mark.frame)
    deck.seek(mark.frame)
    assert.ok(deck.events.some(e=>e.type==='hit'&&e.action==='airKick'))
    assert.equal(deck.combat.fighters[0].onGround,false)
    deck.seek(deck.length)
    assert.equal(deck.combat.fighters[0].onGround,true)
  }
})

test('rejet d’une piste altérée avant toute écriture dans la vue en cours',()=>{
  const screen=new Combat({p1:3,p2:1})
  screen.step()
  const before=JSON.stringify(screen)
  assert.throws(()=>new ReplayDeck({...original,data:'invalid'},screen))
  assert.equal(JSON.stringify(screen),before)
})
