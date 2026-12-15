import assert from 'node:assert/strict'
import {Combat,type Side,type CombatOptions,type Input} from '../src/combat.ts'
import {Rival} from '../src/combat-ai.ts'
import {Recording,emptyStats,type Replay} from '../src/career-replay.ts'

type Pair=[Input,Input]
type Driver=(game:Combat)=>Pair

export function record(options:CombatOptions,play:Driver):Replay{
  const c=new Combat(options)
  let result:Replay|undefined
  const writer=new Recording(c.mode==='cpu'?'duel':'local',options,3,[3,2],(m,_,encode)=>{
    result=encode?.({...m,id:'controle-28',at:1})
    return {won:m.won,xp:0,coins:0,levelUp:false,masteryUp:false}
  })
  while(c.phase!=='end'&&c.frame<50000){
    const [a,b]=play(c)
    c.step(a,b)
    writer.push(a,c.mode==='cpu'?c.cpuInput:b)
  }
  writer.finish(c)
  assert.ok(result)
  return result
}

export function versus(id:number):Replay{
  const pilot=new Rival(7583+id,2)
  let command:Input={},round=0
  return record({p1:id,p2:(id+1)%4,difficulty:2,seed:123+id*71,mode:'cpu'},c=>{
    if(round!==c.round){pilot.reset();round=c.round;command={}}
    if(c.phase==='fight'&&!c.freeze){
      const incoming=c.projectiles.filter(p=>p.owner===1).map(p=>({...p,owner:0 as const}))
      command=pilot.think(...c.fighters,incoming)
    }
    return [command,{}]
  })
}

export function local(intro=true):Replay{
  return record({p1:2,p2:0,mode:'local',intro},c=>{
    const f=c.frame,side:Side=c.round===2?1:0
    const a=c.fighters[side],b=c.fighters[1-side]
    const gesture:Input=a.meter===100?{super:f%2===0}:
      a.skillCooldown===0?{skill:f%2===0}:{light:true,right:b.x>a.x,left:b.x<a.x}
    return side?[{},gesture]:[gesture,{}]
  })
}

// Captures produites par les deux premiers sérialiseurs, avant les règles 2.
const common={
  hero:3,opponent:2,stage:1,won:false,score:[0,1] as [number,number],
  skins:[1,0] as [number,number],at:1797334200000,version:1 as const
}
export const original:Replay={
  ...common,mode:'local',id:'mxomdkg0-2',frames:4924,stats:emptyStats(),
  options:{p1:3,p2:2,mode:'local',wins:1,intro:false,difficulty:2,seed:42},
  data:'HoAIniaAiAE=',checksum:'176nnpg'
}
export const legacy:Replay[]=[original,{...original,version:2,checksum:'fbj03f'},{
  ...common,mode:'duel',id:'mxomdkg0-1',frames:1585,stats:{...emptyStats(),blocks:18},
  options:{p1:3,p2:2,mode:'cpu',wins:1,intro:false,difficulty:2,seed:42},data:'sQwB',checksum:'q3v11b'
}]


// Sauter, attendre quatre pas libres puis donner un coup de pied jusqu'au
// K.-O. La célébration ne doit commencer qu'après la récupération au sol.
export function aerialVictory(id:number):Replay{
  let age=-1
  return record({p1:id,p2:(id+1)%4,mode:'local',intro:false,wins:1},c=>{
    const [f,b]=c.fighters
    if(f.onGround)age=-1
    else if(!c.freeze)age++
    return [{up:f.onGround&&c.frame%2===0,right:b.x-f.x>1.3,left:f.x-b.x>1.3,heavy:age===4},{}]
  })
}

export function crossing(rules:2|3=3):Replay{
  return record({rules,p1:1,p2:3,mode:'local',intro:false,wins:1},c=>
    c.frame<195?[{left:true},{right:true}]:
    c.frame<412?[{right:true},{left:true}]:[{light:true,right:true},{}])
}
