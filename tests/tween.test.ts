import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Tween,Cadence} from '../src/tween'

const fake=()=>({root:new T.Group(),bones:[new T.Matrix4(),new T.Matrix4()]}) as any
test('une image entre deux pas mélange pose et caméra puis rend le dernier pas exact',()=>{
  const team=[fake(),fake()],cam=new T.PerspectiveCamera(),tw=new Tween()
  tw.step(team,cam)
  team[0].root.position.x=.2;team[0].bones[1].makeTranslation(.1,0,0);cam.position.x=.4
  tw.step(team,cam)
  tw.apply(.25,team,cam)
  assert.ok(Math.abs(team[0].root.position.x-.05)<1e-9)
  assert.ok(Math.abs(team[0].bones[1].elements[12]-.025)<1e-6)
  assert.ok(Math.abs(cam.position.x-.1)<1e-9)
  tw.restore(team,cam)
  assert.equal(team[0].root.position.x,.2)
  assert.ok(Math.abs(team[0].bones[1].elements[12]-.1)<1e-6)
  assert.equal(cam.position.x,.4)
})
test('une téléportation ne traîne pas',()=>{
  const team=[fake(),fake()],cam=new T.PerspectiveCamera(),tw=new Tween()
  tw.step(team,cam);team[1].root.position.x=3;tw.step(team,cam)
  tw.apply(.5,team,cam)
  assert.equal(team[1].root.position.x,3)
})
test('la cadence repère un écran rapide et verrouille un pas par image à 60 Hz',()=>{
  const c=new Cadence()
  for(let i=0;i<200;i++)c.sample(1/60)
  assert.equal(c.fast,false);assert.equal(c.locked(1/61),true);assert.equal(c.locked(1/30),false)
  for(let i=0;i<200;i++)c.sample(1/144)
  assert.equal(c.fast,true);assert.equal(c.locked(1/144),false)
})
