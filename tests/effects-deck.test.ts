import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {Combat,HZ} from '../src/combat.ts'
import {Footfalls} from '../src/effects-deck.ts'
import type {Burst} from '../src/effects-style.ts'
import type {Trails} from '../src/effects-trails.ts'
import type {Space} from '../src/effects-space.ts'
import type {Performer} from '../src/performer.ts'

// Le sol du Temple ajoute des pétales triangulaires. Les arcs restants
// permettent de mesurer les traits de pression sans contexte graphique.
function rig(){
  const c=new Combat({p1:2,p2:3,mode:'local',intro:false})
  const floor=new Footfalls(1)
  const left=new Vector3(-1.7,.14,.21),right=new Vector3(.89,.14,-.28)
  const hands=[{joints:[new Vector3(),new Vector3(),left,right]}] as Trails[]
  const actor={
    root:{matrixWorld:new Matrix4().makeTranslation(-.9,0,0)},
    joints:{head:new Vector3(-.84,.46,.23)},
    bind:[new Vector3(0,.35,.17)],bones:[new Matrix4().makeTranslation(.24,0,0)]
  } as Performer
  const draw=(dt=0,bursts:Burst[]=[],posed=true,reduced=false)=>{
    const arcs:number[][]=[]
    const view={triangle(){},arc(x:number,y:number,z:number,r:number){arcs.push([x,y,z,r])}} as unknown as Space
    floor.update(view,bursts,hands,[actor],c,dt,reduced,posed)
    return arcs
  }
  const event=(type:Burst['type'],action:Burst['action'],x=0)=>({
    type,action,x,dir:action==='backdash'?-1:1,side:0,id:2,seed:123,fresh:true
  } as Burst)
  return {c,floor,left,right,draw,event}
}

test('Le talon freine une fois, dans le sens réel du déplacement et à distance du départ',()=>{
  for(const action of ['dash','backdash'] as const){
    const {c,left,right,draw,event}=rig(),f=c.fighters[0]
    const forward=action==='dash',dir=forward?1:-1
    f.action=action;f.facing=1;f.duration=forward?13:15;f.age=0;f.x=0
    // Dans le Théâtre le départ peut précéder la fenêtre des poses.
    draw(1/HZ,[event('dash',action)],false)
    for(let i=1;i<=f.duration-5;i++){
      f.age=i
      assert.equal(draw(1/HZ).length,0)
    }
    const foot=forward?right:left
    f.age++;f.x=dir*1.24
    const arcs=draw(1/HZ)
    assert.ok(arcs.length>0)
    assert.equal(arcs[0][0],foot.x)
    assert.equal(arcs[0][2],foot.z)
    assert.equal(Math.sign(arcs[0][3]),dir)
    foot.x+=.6
    assert.deepEqual(draw(),arcs)
    assert.equal(draw(1/HZ,[],true,true).length,0)
    assert.equal(draw().length,0)
  }
})

test('Un freinage raccourci rétrécit la marque et une interruption ou un mur l’annule',()=>{
  const width=(travel:number,interrupt=false)=>{
    const {c,draw,event}=rig(),f=c.fighters[0]
    f.action='dash';f.facing=1;f.duration=13;f.age=0;f.x=0
    draw(0,[event('dash','dash')])
    if(interrupt){f.action='hit';draw(1/HZ)}
    f.action='dash';f.age=9;f.x=travel
    draw(1/HZ)
    return draw(4/HZ)[0]?.[3]??0
  }
  assert.equal(width(.06),0)
  assert.equal(width(1.3,true),0)
  assert.ok(width(.36)>0&&width(.36)<width(1.3))
})

test('Le dos et les hanches remplacent les chevilles à la réception d’une projection',()=>{
  for(const action of ['down','ko'] as const){
    const {left,right,draw,event,floor}=rig()
    left.y=right.y=.63
    assert.equal(draw(0,[event('land','idle')]).length,0)
    const arcs=draw(1/HZ,[event('land',action)])
    const x=arcs.map(a=>a[0])
    assert.ok(x.some(v=>v< -1.74))
    assert.ok(x.some(v=>v>-.66&&v<0))
    assert.deepEqual(draw(),arcs)
    floor.clear()
    assert.equal(draw().length,0)
  }
})
