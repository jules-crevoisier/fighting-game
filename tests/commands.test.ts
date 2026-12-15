import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Combat,INTRO_FRAMES,type Input,type CombatEvent} from '../src/combat.ts'
import {canEscape} from '../src/defense.ts'
import {packFrame,readFrame} from '../src/lan-types.ts'
import {serverPacket} from '../src/lan-validation.ts'

const ids=[0,1,2,3]
function arena(id=0,rival=1,gap=1,invert=false){
  const c=new Combat({p1:id,p2:rival,mode:'local',intro:false})
  c.fighters[0].x=(invert?.5:-.5)*gap
  c.fighters[1].x=-c.fighters[0].x
  return c
}
function run(c:Combat,n:number,a:Input={},b:Input={}){
  const out:CombatEvent[]=[]
  for(let i=0;i<n;i++)out.push(...c.step(a,b))
  return out
}
const hits=(out:CombatEvent[])=>out.filter(e=>e.type==='hit')
const escape={guard:true,dash:true}
test('Les deux directions ensemble sont neutres. La plus récente prime en cas de chevauchement',()=>{
  for(const a of ['left','right']){
    const b=a==='left'?'right':'left'
    const c=arena(0,0,4)
    const p=c.fighters[0]
    c.step({left:true,right:true})
    assert.equal(p.action,'idle')
    c.step({})
    c.step({[a]:true})
    const sign=Math.sign(p.vx)
    assert.equal(sign,a==='left'?-1:1)
    c.step({[a]:true,[b]:true})
    assert.equal(Math.sign(p.vx),-sign)
    c.step({[a]:true})
    assert.equal(Math.sign(p.vx),sign)
    c.step({})
    assert.equal(p.vx,0)
  }
})
test('Les huit dernières images de présentation retiennent un appui bref, les précédentes expirent',()=>{
  for(const n of [1,8,9,16]){
    const c=new Combat({p1:0,p2:1,mode:'local'})
    run(c,INTRO_FRAMES-n)
    c.step({light:true},{up:true})
    run(c,n)
    assert.equal(c.fighters[0].action,n<=8?'jab':'idle')
    assert.equal(c.fighters[1].action,n<=8?'jump':'idle')
  }
})
test('Retaper le saut à la réception part au premier pas libre. Maintenir ou presser trop tôt ne suffit pas',()=>{
  for(const hero of ids)for(const trigger of [-1,24,35,36,39,42,44,45]){
    const c=arena(hero,1,6)
    const trace:string[]=[]
    for(let n=0;n<100;n++){
      const ev=c.step({up:n===0||n===trigger||trigger===-1,left:n===trigger})
      for(const e of ev)if(e.type==='jump'||e.type==='land')trace.push(e.type+n)
      if(n===44)assert.equal(c.fighters[0].onGround,true)
      if(n===45&&trigger>=36)assert.ok(c.fighters[0].vx<0)
    }
    const first=['jump0','land44']
    assert.deepEqual(trace,trigger>=36?[...first,'jump45','land89']:first)
  }
})
test('Les deux touches Saut + Poing restent ensemble pendant les neuf pas avant le sol. Les films précédents sont inchangés',()=>{
  for(const rules of [3,4] as const)for(const hero of ids)for(let press=36;press<=44;press++){
    const c=new Combat({rules,p1:hero,p2:1,mode:'local',intro:false})
    c.fighters[0].x=-3
    c.fighters[1].x=3
    const trace:string[]=[]
    for(let n=0;n<54;n++)for(const e of c.step({up:n===0||n===press,light:n===press})){
      if(e.type==='jump'||e.type==='land')trace.push(e.type+n)
      if(e.type==='swing')trace.push(e.action+n.toString())
    }
    assert.deepEqual(trace,rules===3?['jump0','airPunch'+press,'land44']:['jump0','land44','jump45','airPunch46'])
  }
})
test('Relâcher puis défendre annule le saut préparé à la réception sans retarder la garde',()=>{
  const c=arena()
  c.step({up:true})
  run(c,39)
  c.step({up:true,light:true})
  assert.equal(c.fighters[0].action,'fall')
  const history=run(c,16,{guard:true})
  assert.equal(history.some(e=>e.type==='swing'||e.type==='jump'),false)
  assert.equal(c.fighters[0].action,'guard')
})
test('Depuis la ligne de départ, ruée et poing sortent ensemble en un geste, dans les deux sens',()=>{
  for(const p of ids)for(const r of ids)for(const reverse of [false,true]){
    const c=arena(p,r,2.7,reverse)
    const actions=run(c,46,{light:true,dash:true})
    assert.deepEqual(hits(actions).map(e=>e.action),['jab','cross','hook'])
    assert.equal(actions.filter(e=>e.type==='dash').length,1)
  }
})
test('Deux pas de tolérance pour le poing avant la ruée. Une vraie relance après touche reste payante',()=>{
  for(const distance of [1.12,2.70])for(const d of [1,2])for(const flip of [true,false]){
    const c=arena(0,1,distance,flip)
    const trace:CombatEvent[]=[]
    for(let n=0;n<60;n++)trace.push(...c.step({light:true,dash:n===d}))
    assert.equal(trace.filter(e=>e.type==='dash').length,1)
    assert.equal(trace.filter(e=>e.cancel).length,0)
    assert.deepEqual(hits(trace).map(e=>e.action),['jab','cross','hook'])
  }
  const old=arena()
  const trace:CombatEvent[]=[]
  for(let n=0;n<20;n++)trace.push(...old.step({light:n===0,dash:n===4}))
  assert.equal(trace.filter(e=>e.cancel).length,1)
})
test('Le pied ou le spécial en deuxième position restent derrière le poing de la ruée, y compris en miroir',()=>{
  for(const rules of [4,5] as const)for(const key of ['heavy','skill'])for(const reverse of [true,false]){
    const c=new Combat({p1:0,p2:1,mode:'local',rules,intro:false})
    if(reverse){c.fighters[0].x=1.35;c.fighters[1].x=-1.35}
    const trace:CombatEvent[]=[]
    for(let n=0;n<50;n++)trace.push(...c.step({light:n===0,dash:n===0,[key]:n===2}))
    const action=key==='heavy'?'kick':'skill'
    assert.deepEqual(hits(trace).map(e=>e.action),rules===5?['jab',action]:[action])
  }
})
test('La poursuite aérienne conserve deux appuis distincts pendant un même gel',()=>{
  for(const rules of [4,5] as const)for(const press of [8,10,12,13]){
    const c=new Combat({p1:2,p2:1,mode:'training',rules,dummy:'react'})
    c.fighters[0].x=-.55
    c.fighters[1].x=.55
    const trace:CombatEvent[]=[]
    for(let n=0;n<65;n++){
      if(n===press)assert(c.freeze>0)
      trace.push(...c.step({down:n===0,light:n===0||n===7,up:n===7,heavy:n===press}))
    }
    assert.deepEqual(hits(trace).map(e=>e.action),rules===5?['uppercut','airPunch','airKick']:['uppercut','airKick'])
  }
})
test('La garde annule la file de la ruée et aucun poing fantôme ne sort',()=>{
  for(const key of ['heavy','skill']){
    const c=arena(0,1,2.7)
    const trace:CombatEvent[]=[]
    for(let n=0;n<36;n++)trace.push(...c.step({light:n===0,dash:n===0,[key]:n===1,guard:n>=2}))
    assert.equal(trace.some(e=>e.type==='swing'),false)
    assert.equal(c.fighters[0].action,'guard')
  }
})
test('Les quatre spéciaux bas et les quatre attaques en vol touchent en miroir et reviennent au sol',()=>{
  for(const hero of ids)for(const reverse of [true,false])for(const air of [true,false]){
    const gap=(air?[2.1,2.1,2.65,2.12]:[2.30,2.45,3.35,1.66])[hero]
    const c=arena(hero,(hero+1)%4,gap,reverse)
    if(air)run(c,7,{up:true,[reverse?'left':'right']:true})
    const events=[...c.step({skill:true,down:!air}),...run(c,110)]
    const variant=air?'air':'low'
    const contacts=hits(events)
    assert.equal(contacts.length,hero===0&&!air?2:1,hero+' '+variant)
    assert(contacts.every(e=>e.variant===variant&&e.action==='skill'))
    assert.equal(c.fighters[0].variant,'ground')
    assert.equal(c.projectiles.length,0)
    assert(c.fighters.every(p=>p.onGround&&p.y===0&&p.action==='idle'))
  }
})
test('Saut enchaîné sur les projections de Kiba et Oni, série après aspiration de Smog',()=>{
  for(const hero of [0,1,3]){
    const c=arena(hero,1,1.28)
    const out=c.step({skill:true,down:true})
    for(let n=0;n<73;n++){
      const count=hits(out).length
      const follow=hero===1?{light:true}:{up:true,light:c.fighters[0].action==='jump'}
      out.push(...c.step(count?follow:{}))
    }
    const combo=hits(out)
    if(hero===1)assert.deepEqual(combo.slice(0,4).map(e=>e.action),['skill','jab','cross','hook'])
    else assert.equal(combo[hero===0?2:1].action,'airPunch')
    assert(c.stats[0].maxCombo>=(hero===1?4:hero===0?3:2))
  }
})
test('Relance après un impact, une fois par série et seulement avec 25 points disponibles',()=>{
  for(const guard of [true,false])for(const meter of [0,30]){
    const c=arena()
    const p=c.fighters[0]
    p.meter=meter
    const contact=run(c,5,{light:true},{guard})
    assert(contact.some(e=>e.type===(guard?'block':'hit')))
    const charge=p.meter
    const events=run(c,8,{dash:true})
    const paid=!guard&&meter===30
    assert.equal(events.some(e=>e.cancel),paid)
    assert.equal(p.meter,charge-(paid?25:0))
    if(paid){
      run(c,5,{light:true})
      p.meter=100
      assert.equal(run(c,7,{dash:true}).some(e=>e.cancel),false)
    }
  }
})
test('Garde et ruée pendant l’arrêt sur impact défont une seule série par manche pour chaque côté',()=>{
  for(const flip of [true,false])for(const guarded of [true,false]){
    const c=arena(),defender=flip?0:1,attacker=1-defender
    const step=(a:Input,b:Input)=>flip?c.step(b,a):c.step(a,b)
    for(let i=0;i<5;i++)step({light:true},{guard:guarded})
    const b=c.fighters[defender]
    assert(canEscape(b))
    const events=step({},escape)
    for(let i=0;i<10;i++)events.push(...step({},{}))
    assert.equal(events.filter(e=>e.burst&&e.player===defender).length,1)
    assert.equal(b.burst,0)
    assert.equal(c.fighters[attacker].combo,0)
    run(c,32)
    c.fighters[0].x=-.5
    c.fighters[1].x=.5
    for(let i=0;i<5;i++)step({light:true},{})
    assert.equal(b.action,'hit')
    assert(!canEscape(b))
    for(let i=0;i<18;i++)assert(!step({},escape).some(e=>e.type==='dash'))
  }
})
test('Une projection normale se défait pendant sa préparation, jamais une fois le contact passé',()=>{
  for(const flip of [true,false])for(const delay of [0,1,2,3,4,5,6]){
    const c=arena(0,1,.9,flip)
    const out:CombatEvent[]=[]
    for(let n=0;n<36;n++)out.push(...c.step({heavy:true,[flip?'left':'right']:true},
      n<delay?{}:{heavy:true,[flip?'right':'left']:true}))
    assert.equal(hits(out).length,delay<=5?0:1)
    if(delay<=5)assert.equal(out.filter(e=>e.type==='parry').length,2)
  }
})
test('Les supers lointains et les deux types de saisie verrouillent l’évasion, y compris côté Wi-Fi',()=>{
  for(const key of ['onde','prise','étau']){
    const far=key==='onde',id=far?2:3,distance=far?6.25:.94
    const c=arena(id,1,distance),remote=arena(id,1,distance)
    const [a,b]=c.fighters
    a.meter=100
    let contacts=0,late=false
    const attack=far?{super:true}:key==='prise'?{right:true,heavy:true}:{down:true,skill:true}
    for(let i=0;i<146;i++){
      const e=c.step(i===0?attack:{},contacts&&i%2===0?escape:{})
      const f=packFrame(c,1,e)
      assert(serverPacket(f))
      assert(readFrame(remote,f))
      contacts+=hits(e).length
      assert(!e.some(e=>e.burst))
      if(b.action==='launch'||b.action==='hit'){
        if(a.action==='idle')late=true
        assert(!canEscape(b))
        assert(!canEscape(remote.fighters[1]))
      }
    }
    assert(contacts>=1,key)
    if(far)assert(late)
    assert.equal(b.burst,100)
  }
})
test('Au relevé, une commande tenue après la chute reste active et un appui trop ancien est oublié',()=>{
  for(const flip of [false,true])for(const intent of ['maintenir','relâcher','changer','garder','avant la chute']){
    const c=arena(0,2,2.7,flip),[p]=c.fighters
    const events:CombatEvent[]=[]
    for(let i=0;i<99;i++){
      const skill=intent==='avant la chute'?i>=24&&i<28:i>=51&&(intent!=='relâcher'||i<55)
      const input={skill,heavy:intent==='changer'&&i>=60,guard:intent==='garder'&&i>=67}
      events.push(...c.step(input,{skill:i===0}))
      if(i===51)assert.equal(p.action,'down')
    }
    const strikes=events.filter(e=>e.player===0&&e.type==='swing')
    if(intent==='maintenir'||intent==='changer')assert.deepEqual(strikes.map(e=>e.action),[intent==='changer'?'kick':'skill'])
    else assert.equal(strikes.length,0)
  }
})
