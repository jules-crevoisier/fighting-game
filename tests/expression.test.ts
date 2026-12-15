import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Combat,HZ,INTRO_FRAMES,move,type Action,type Attack} from '../src/combat.ts'
import {expression,type Expression} from '../src/expression.ts'
import {cast} from '../src/data.ts'

const attacks:Attack[]=['jab','cross','hook','kick','sweep','uppercut','airPunch','airKick','throw','skill','super']
const reactions:Record<Exclude<Action,Attack>,number>={
  idle:360,walk:60,back:60,crouch:90,jump:22,fall:21,dash:13,backdash:15,
  guard:90,lowGuard:90,block:7,parry:11,hit:10,launch:28,down:18,rise:13,stun:39,ko:110,win:110
}
const actions:Action[]=[...attacks,...Object.keys(reactions) as Action[]]
const neutral:Expression=[1,1,0,0]

test('Les quatre masques respectent les limites du matériau et la réduction des mouvements',()=>{
  for(const [id,d] of cast.entries()){
    const [f]=new Combat({p1:id,p2:0,mode:'training'}).fighters
    for(const action of actions){
      f.action=action
      f.duration=move(id,action)?.duration??reactions[action as keyof typeof reactions]
      let prior:Expression|undefined
      for(f.age=0;f.age<f.duration;f.age++){
        f.vy=action==='jump'?9.12-.415*f.age:action==='fall'?-.415*f.age:0
        const note=d.name+' · '+action+' · '+f.age,t=f.age/HZ+.56
        const values=expression(id,t,f)
        const [light,open,jaw,ring]=values
        assert.ok(light>=.48&&light<=1.65,note+' · émission')
        assert.ok(open>=.18&&open<=1.16,note+' · ouverture')
        assert.ok(id===3?jaw>=0&&jaw<=1:jaw===0,note+' · mâchoire')
        assert.ok(id===2?Math.abs(ring)<=1.4:ring===0,note+' · réticule')
        const reduced=expression(id,t,f,'fight',f.age,1,true)
        for(let i=0;i<4;i++){
          if(prior)assert.ok(Math.abs(values[i]-prior[i])<[.12,.23,.23,.25][i],note+' · raccord '+i)
          assert.ok(Math.abs(reduced[i]-neutral[i])<=.35*Math.abs(values[i]-neutral[i])+1e-12,note+' · réduction '+i)
        }
        prior=values
      }
    }
  }
})

test('Les phases de présentation et de salut reviennent au regard de combat sans saut',()=>{
  for(const [id,d] of cast.entries()){
    const [f]=new Combat({p1:id,p2:0}).fighters
    assert.deepEqual(expression(id,.74),expression(id,.74,undefined,'display'))
    assert.notDeepEqual(expression(id,.74),expression(id,1.82))
    for(const round of [1,2]){
      let peak=0
      for(let n=0;n<INTRO_FRAMES;n++){
        const t=n/HZ
        const frame=expression(id,t,f,'intro',n,round)
        peak=Math.max(peak,frame[0])
        if(n>=(round===1?60:46))assert.deepEqual(frame,expression(id,t,f),d.name+' · salut '+round)
      }
      assert.ok(peak>1.14,d.name+' · salut sans accent')
    }
    const end=expression(id,1,{...f,action:'ko'},'result')
    assert.ok(end[0]<expression(id,1,{...f,action:'win'},'result')[0])
  }
})

test('Une montée lumineuse par technique, alignée sur les images actives',()=>{
  for(const [id,d] of cast.entries())for(const action of attacks){
    const [f]=new Combat({p1:id,p2:0}).fighters
    f.action=action
    const data=move(id,action)!
    f.duration=data.duration
    const first=data.hits[0],last=data.hits[data.hits.length-1]
    // Horloge constante pour isoler l'enveloppe de la respiration.
    const take=(age:number)=>expression(id,.75,f,'fight',age)
    const start=take(0),crest=take(last.from)
    assert.ok(crest[0]>start[0]+.12,d.name+' · '+action)
    assert.ok(take(first.from-1)[1]<start[1],d.name+' · concentration')
    for(let n=1;n<=last.from;n++)assert.ok(take(n)[0]>=take(n-1)[0]-1e-10,d.name+' · charge '+action)
    for(let n=last.to+1;n<data.duration;n++)assert.ok(take(n)[0]<=take(n-1)[0]+1e-10,d.name+' · retour '+action)
    assert.deepEqual(take(data.duration-1),start)
    if(action==='super'){
      assert.ok(crest[0]>1.5)
      if(id===2)assert.ok(crest[3]>1.1)
      if(id===3)assert.ok(crest[2]>.9)
    }
  }
})

test('Le masque conserve son expression au gel du super et après un retour en arrière',()=>{
  for(const [id,d] of cast.entries()){
    const game=new Combat({p1:id,p2:(id+1)%4,mode:'training'})
    const [f,b]=game.fighters
    f.x=-.58;b.x=.58
    const take=()=>game.fighters.map(actor=>expression(actor.id,game.phaseFrame/HZ,actor))
    const frames=[]
    let held=0
    for(let n=0;n<106;n++){
      const prior=take(),frozen=game.freeze>0
      game.step({super:n===0})
      const state=take()
      if(frozen){held++;assert.deepEqual(state,prior)}
      frames.push({time:game.phaseFrame/HZ,sample:Object.freeze({...f}),values:state[0]})
    }
    assert.ok(held>0,d.name+' · aucun gel')
    for(const frame of frames.reverse())assert.deepEqual(expression(id,frame.time,frame.sample),frame.values)
    const ko={...f,action:'ko' as const,age:39}
    assert.deepEqual(expression(id,1,ko),expression(id,3,{...ko,age:108}))
  }
})
