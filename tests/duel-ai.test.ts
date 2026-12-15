import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Combat,type FighterState,type Input,type Projectile} from '../src/combat.ts'
import {CPU} from '../src/duel-ai.ts'
import {Scout,settings,free} from '../src/duel-plan.ts'

const ids=[0,1,2,3]
const levels=[0,1,2] as const
const seed=(a:number,b:number,n:number)=>Math.imul(n+131,1838379)^Math.imul(a*811+b*137+155,71123729)

test('La perception retarde réellement le mouvement et les projectiles, sans réutiliser leurs références',()=>{
  const [foe,me]=new Combat({p1:2,p2:1,mode:'local'}).fighters
  for(const {lag} of settings){
    const scout=new Scout(lag)
    const p:Projectile={id:1,owner:0,x:0,y:1.55,vx:8.1,vy:0,radius:.2,super:false}
    for(let i=0;i<lag;i++){
      foe.action='skill'
      foe.age=i+1
      p.x=i*.03
      const seen=scout.see(me,foe,[p])
      assert.equal(seen.action,'idle')
      assert.equal(seen.waveVX,0)
    }
    const seen=scout.see(me,foe,[])
    assert.equal(seen.action,'skill')
    assert.equal(seen.age,1)
    assert.equal(seen.waveX,0)
    assert.equal(seen.waveVX,8.1)
    assert.equal(scout.repeats,1)
    scout.reset()
    assert.equal(scout.see(me,foe,[]).action,'idle')
    assert.equal(scout.repeats,0)
  }
})

test('Pendant le délai de lecture, ni une frappe ni une onde ne changent la commande',()=>{
  const [foe,me]=new Combat({p1:0,p2:2,mode:'local'}).fighters
  const p:Projectile={id:1,owner:0,x:0,y:1,vx:8,vy:0,radius:.2,super:false}
  // Lire des propriétés privées de Combat (touches, file, masques) échoue.
  // La variante appartient à la pose publique du spécial. Le pilote
  // n'accède toujours pas à la combinaison de boutons qui l'a déclenchée.
  const allowed=new Set(['id','x','y','vx','vy','action','age','onGround','variant'])
  const visible=(actor:FighterState)=>new Proxy(actor,{
    get(target,key){
      assert.ok(allowed.has(String(key)),'Lecture hors observation '+String(key))
      return Reflect.get(target,key)
    }
  })
  for(const level of levels)for(let k=0;k<8;k++){
    const a=new CPU(k,level),b=new CPU(k,level)
    for(let i=0;i<settings[level].lag;i++){
      const left=a.think(me,visible(foe),[])
      const right=b.think(me,visible({...foe,action:'skill',variant:k%2?'low':'air',age:i+1}),[p])
      assert.deepEqual(left,right)
    }
  }
})

test('La mémoire distingue une série de quatre coups et quatre ouvertures identiques',()=>{
  const [foe,me]=new Combat({p1:0,p2:2,mode:'local'}).fighters
  const scout=new Scout(1)
  for(const i of [1,2,3,4]){
    for(const action of ['walk','jab','cross','hook','kick','idle'] as const){
      scout.see(me,{...foe,action},[])
    }
    assert.equal(scout.opening,'jab')
    assert.equal(scout.repeats,i)
    assert.equal(scout.advancing,true)
  }
  for(let n=0;n<200;n++)scout.see(me,foe,[])
  assert.equal(scout.repeats,0)
})

test('Une nouvelle ouverture après le crochet est comptée même sans retour à la garde',()=>{
  const [foe,me]=new Combat({p1:0,p2:2,mode:'local'}).fighters
  for(const {lag} of settings){
    const scout=new Scout(lag)
    for(const action of ['walk','jab','cross','hook','jab'] as const)scout.see(me,{...foe,action},[])
    for(let n=0;n<lag-1;n++)scout.see(me,foe,[])
    assert.equal(scout.opening,'jab')
    assert.equal(scout.repeats,1)
    scout.see(me,foe,[])
    assert.equal(scout.repeats,2)
    scout.reset()
    assert.equal(scout.repeats,0)
  }
})

test('Les ouvertures laissent la main, changent de rythme et emploient plusieurs attaques',()=>{
  const means=[]
  for(const difficulty of levels){
    const starts=new Set<string>(),attacks=new Set<string>()
    let total=0
    for(const p1 of ids)for(const p2 of ids)for(let n=0;n<4;n++){
      const c=new Combat({p1,p2,seed:seed(p1,p2,n),difficulty,intro:false,wins:1})
      let swing=false
      while(c.frame<450&&!swing){
        const events=c.step()
        if(c.frame===1)starts.add(c.fighters[1].action)
        for(const e of events)if(e.type==='swing'){
          attacks.add(e.action)
          swing=true
        }
      }
      assert.ok(swing)
      assert.ok(c.frame>settings[difficulty].opening)
      total+=c.frame
    }
    assert.ok(starts.size>=3&&attacks.size>=5)
    means.push(total/64)
  }
  assert.ok(means[0]>means[1]&&means[1]>means[2],String(means))
})

test('Un poing répété à distance fixe reste jouable en novice et devient lisible en expert',()=>{
  const victories=[0,0,0]
  for(const difficulty of levels)for(const p1 of ids)for(const p2 of ids)for(let n=0;n<4;n++){
    const c=new Combat({p1,p2,seed:seed(p1,p2,n),difficulty,intro:false,wins:1})
    while(c.phase==='fight'&&c.frame<7000)c.step({light:c.frame%8===0})
    assert.equal(c.phase,'ko')
    if(c.winner===0)victories[difficulty]++
  }
  assert.ok(victories[0]>=32&&victories[0]>victories[1]+12,String(victories))
  assert.ok(victories[1]>=victories[2]&&victories[2]<20,String(victories))
})

test('Les rivaux se replacent entre deux séries et exploitent les manœuvres du duel',()=>{
  let neutral=0,active=0,pauses=0,escapes=0,aerial=0,extended=0,bursts=0
  for(const p1 of ids)for(const p2 of ids)for(let n=0;n<3;n++){
    const c=new Combat({p1,p2,seed:seed(p1,p2,n),difficulty:2,intro:false,wins:1})
    const bot=new CPU(seed(p2,p1,n+1),2)
    const [a,b]=c.fighters
    let mask:Input={},run=0
    const used=new Set<number>()
    while(c.phase==='fight'&&c.frame<7200){
      const frozen=!!c.freeze
      if(!frozen){
        const incoming=c.projectiles.filter(p=>p.owner===1).map(p=>({...p,owner:0 as const}))
        mask=bot.think(a,b,incoming)
      }
      const events=c.step(mask)
      if(frozen)continue
      active++
      if(free(a.action)&&free(b.action)){
        neutral++
        if(++run===9)pauses++
      }else run=0
      for(const e of events)if(e.type==='dash'){
        if(e.escape)escapes++
        if(e.air&&!e.burst)aerial++
        if(e.cancel)extended++
        if(e.burst){
          assert.ok(!used.has(e.player))
          used.add(e.player)
          bursts++
        }
      }
    }
    assert.equal(c.phase,'ko')
  }
  // Planchers conservateurs. Il s'agit de repérer une boucle de pression,
  // une manœuvre qui ne sort plus ou une ressource consommée deux fois.
  assert.ok(neutral/active>.065&&pauses>=50)
  assert.ok(bursts>0&&escapes>0&&extended>0&&aerial>0)
})
