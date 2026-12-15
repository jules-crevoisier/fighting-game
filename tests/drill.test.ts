import test from 'node:test'
import assert from 'node:assert/strict'
import {Combat,LIMIT,type Input,type FighterState} from '../src/combat'
import {cast} from '../src/data'
import {Drill,DrillShelf,MAX_TAKE,COUNT_IN,RECOVERY} from '../src/drill'
import {checksum} from '../src/career-replay'
import {encodeInput,decodeInput,INPUT_LIMIT} from '../src/lan-types'

function memory(){
  const data=new Map<string,string>()
  const shelf=new DrillShelf(()=>({
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
  }))
  return {shelf,data}
}
function training(p2=3,p1=0){return new Combat({mode:'training',p1,p2,dummy:'attack'})}
function pose(f:FighterState){
  return [f.id,f.x,f.y,f.vx,f.vy,f.facing,f.hp,f.meter,f.guard,f.skillCooldown,f.combo,f.comboDamage,
    f.comboTimer,f.action,f.age,f.duration,f.onGround,f.armored]
}
function snapshot(c:Combat){
  return [c.fighters.map(pose),c.phaseFrame,c.freeze,
    c.projectiles.map(p=>[p.owner,p.x,p.y,p.vx,p.vy,p.super]),c.stats.map(s=>({...s}))]
}

test('Prise armée sans délai, prévisualisation et répétition exacte des quatre mannequins, gels compris',()=>{
  const {shelf}=memory()
  for(let id=0;id<cast.length;id++){
    const c=training(id),d=new Drill(c,undefined,shelf)
    c.fighters[0].x=-.55;c.fighters[1].x=.55
    d.record()
    assert.equal(d.phase,'armed')
    for(let i=0;i<180;i++)assert.equal(d.tick({}),undefined)
    assert.equal(c.frame,0)
    d.finish()
    assert.equal(d.save(),undefined)
    const previous=[],keys=[]
    let freeze=0
    for(let i=0;i<MAX_TAKE;i++){
      const input:Input={
        left:i>104&&i%60<19,right:i>150&&i%80>=74,up:i===246,down:i>320&&i%90<17,
        dash:i===212,light:i%13===0,heavy:i%44===27,guard:i>145&&i%51<8,
        skill:i%109===46,super:i===152||i===339
      }
      keys.push(encodeInput(input))
      const events=d.tick(input)
      if(c.freeze)freeze++
      previous.push([events,snapshot(c)])
    }
    assert.ok(freeze>0)
    assert.equal(d.phase,'review')
    assert.equal(d.cursor,MAX_TAKE)
    assert.equal(d.tick({up:true}),undefined)
    assert.equal(c.frame,MAX_TAKE)
    assert.deepEqual(d.draft?.keys,keys)
    assert.equal(d.save(),true)
    assert.deepEqual(shelf.load(id),{x:[-.55,.55],keys})
    assert.equal(c.fighters[0].hp,c.fighters[0].maxHp)
    assert.equal(c.fighters[1].skillCooldown,0)
    assert.equal(c.projectiles.length,0)
    d.play()
    for(let i=0;i<COUNT_IN;i++)assert.equal(d.tick({up:true}),undefined)
    for(let i=0;i<MAX_TAKE;i++){
      assert.deepEqual([d.tick({}),snapshot(c)],previous[i],'mannequin '+id+' · image '+i)
    }
    assert.equal(d.phase,'done')
    assert.equal(c.frame,2*MAX_TAKE)
    assert.equal(c.stats[0].damage,0)
  }
})

test('Position inversée, écart exact, remise en place et défense réelle au retour de boucle',()=>{
  const {shelf}=memory(),c=training(0),resets:boolean[]=[]
  const d=new Drill(c,auto=>resets.push(auto),shelf)
  const [a,b]=c.fighters
  a.x=2.41;b.x=1.27
  d.record()
  assert.equal(b.facing,1)
  assert.equal(a.facing,-1)
  d.tick({light:true})
  for(let i=0;i<30;i++)d.tick({})
  assert.ok(a.hp<a.maxHp)
  d.finish();d.save()
  a.x=-2.3;b.x=-1.24
  d.loop=true;d.play()
  assert.equal(a.x,2.41);assert.equal(b.x,1.27)
  for(let i=0;i<COUNT_IN+31;i++)d.tick({guard:true})
  assert.equal(a.hp,a.maxHp)
  assert.ok(c.stats[0].blocks+c.stats[0].parries>0)
  assert.equal(d.cursor,31)
  for(let i=0;i<RECOVERY;i++)d.tick({right:true})
  assert.equal(d.phase,'done')
  assert.equal(d.after,RECOVERY)
  d.tick({})
  assert.equal(d.phase,'play')
  assert.equal(d.cursor,0)
  assert.equal(a.x,2.41);assert.equal(b.x,1.27)
  assert.equal(c.stats[0].blocks+c.stats[0].parries,0)
  assert.deepEqual(resets,[false,false,false,true])
  d.close()
  assert.equal(c.dummy,'attack')
  assert.equal(d.visible,false)
})

test('Croisement aérien près des deux bords et gabarit du nouveau partenaire',()=>{
  const {shelf}=memory()
  for(const sign of [-1,1]){
    const c=training(2,2),[a,b]=c.fighters,d=new Drill(c,undefined,shelf)
    a.x=sign*LIMIT;b.x=sign*(LIMIT-.08);a.y=1.18
    d.record()
    assert.ok(Math.abs(a.x-b.x)>.77)
    assert.equal(a.y,0)
    assert.ok(Math.abs(a.x)<=LIMIT&&Math.abs(b.x)<=LIMIT)
    d.tick({left:true});d.finish();d.save()
    const another=training(2,3),e=new Drill(another,undefined,shelf)
    e.play()
    const [p,q]=another.fighters
    assert.ok(Math.abs(p.x-q.x)>.92)
    assert.equal(p.facing,-sign)
    assert.equal(q.facing,sign)
  }
})

test('Le pas unique fonctionne en enregistrement, à la relance et pendant le gel d’impact',()=>{
  const c=training(),d=new Drill(c,undefined,memory().shelf)
  c.fighters[0].x=-.52;c.fighters[1].x=.52
  d.record();d.hold()
  d.tick({light:true})
  assert.equal(c.frame,0)
  for(let i=0;i<35;i++){
    d.advance()
    const input={light:i===0||i===11}
    d.tick(input)
    assert.equal(c.frame,i+1)
    assert.equal(d.tick(input),undefined)
  }
  d.finish();d.advance()
  assert.equal(d.tick({}),undefined)
  d.save();d.hold();d.play()
  assert.equal(d.lead,0)
  d.advance();d.cancelSteps()
  assert.equal(d.tick({}),undefined)
  let freeze=0
  for(let i=0;i<35;i++){
    if(i===7)d.speed()
    if(i===13)d.speed()
    if(i===28)d.speed()
    d.advance();d.tick({})
    if(c.freeze)freeze++
    assert.equal(c.frame,36+i)
    assert.equal(d.tick({}),undefined)
  }
  assert.ok(freeze>0)
  assert.equal(d.rate,1)
  assert.equal(d.phase,'done')
  d.advance();d.tick({})
  assert.equal(d.after,1)
})

test('Abandon, remplacement et suppression explicites, par personnage, hors de la carrière',()=>{
  const {shelf,data}=memory(),d=new Drill(training(),undefined,shelf)
  shelf.write(1,{x:[-.8,.8],keys:[64]})
  data.set('carriere','originale')
  d.record();d.tick({dash:true});d.finish();d.save()
  assert.deepEqual(shelf.load(3)?.keys,[256])
  d.record();d.tick({right:true})
  assert.equal(d.erase(),undefined)
  d.finish()
  assert.equal(d.erase(),undefined)
  d.close()
  assert.deepEqual(shelf.load(3)?.keys,[256])
  d.record();d.tick({super:true});d.finish();d.save()
  assert.deepEqual(shelf.load(3)?.keys,[512])
  d.play();d.erase()
  assert.equal(d.saved,undefined)
  assert.equal(shelf.load(3),undefined)
  assert.deepEqual(shelf.load(1)?.keys,[64])
  assert.equal(data.get('carriere'),'originale')
  assert.equal(data.size,2)
})

test('Stockage bloqué, plein, effacement indisponible et essai ultérieur',()=>{
  const c=training(),saved=new Map<string,string>()
  let denied=true
  const shelf=new DrillShelf(()=>{
    if(denied)throw new Error('Désactivé')
    return {
      getItem:key=>saved.get(key)??null,
      setItem:(key,value)=>saved.set(key,value),
      removeItem:key=>saved.delete(key)
    }
  })
  const d=new Drill(c,undefined,shelf)
  d.record();d.tick({super:true});d.finish()
  assert.equal(d.save(),false)
  assert.ok(d.volatile)
  assert.ok(new Drill(c,undefined,shelf).saved)
  denied=false
  d.record();d.tick({super:true});d.finish()
  assert.equal(d.save(),true)
  assert.equal(d.volatile,false)
  denied=true
  assert.equal(d.erase(),false)
  assert.equal(shelf.load(3),undefined)
  denied=false
  d.record();d.tick({guard:true});d.finish();d.save()
  assert.equal(d.volatile,false)
  assert.deepEqual(shelf.load(3)?.keys,[128])
  assert.equal(d.erase(),true)
  assert.equal(saved.size,0)
})

test('Quitter le ralenti libre ou supprimer une prise inactive préserve la position et les coups en cours',()=>{
  const {shelf}=memory(),c=training(),d=new Drill(c,undefined,shelf)
  d.record();d.tick({dash:true});d.finish();d.save();d.close()
  for(let i=0;i<11;i++)d.tick({right:true})
  d.tick({up:true})
  const state=snapshot(c)
  d.speed();d.hold();d.advance();d.close()
  assert.deepEqual(snapshot(c),state)
  d.erase()
  assert.deepEqual(snapshot(c),state)
})

test('Lecture de données corrompues ou mal formées et bornes de la séquence',()=>{
  const {shelf,data}=memory(),x=[-1.3,1.3]
  shelf.write(0,{x:[-1.3,1.3],keys:[1]})
  const key=[...data.keys()][0]
  for(const raw of ['','[','null','X'.repeat(4097),'123','{"x":[1,2],"keys":[1]}']){
    data.set(key,raw);assert.equal(shelf.load(0),undefined)
  }
  for(const [v,rival,p,keys] of [[1,0,x,[]],[1,1,x,[1]],[2,0,x,[1]],[1,0,x,[0]],[1,0,x,[1,.3]],
    [1,0,x,[-1]],[1,0,x,[INPUT_LIMIT]],[1,0,x,Array(MAX_TAKE+1).fill(1)],
    [1,0,[0,0],[1]],[1,0,[0,12],[2]],[1,0,['1',2],[1]],[1,0,x,['1']]]){
    const hash=checksum(JSON.stringify([v,rival,p,keys]))
    data.set(key,JSON.stringify({v,rival,x:p,keys,hash}))
    assert.equal(shelf.load(0),undefined)
  }
  shelf.write(0,{x:[-LIMIT,LIMIT],keys:Array(MAX_TAKE).fill(INPUT_LIMIT-1)})
  assert.equal(shelf.load(0)?.keys.length,MAX_TAKE)
  data.set(key,data.get(key)!.replace('1023','1022'))
  assert.equal(shelf.load(0),undefined)
})

test('Le pilote manuel est réservé au Dojo et ne change aucun pas en duel ou contre l’IA',()=>{
  for(const mode of ['local','cpu'] as const){
    const a=new Combat({mode,p1:0,p2:1}),b=new Combat({mode,p1:0,p2:1})
    assert.throws(()=>new Drill(a),/Dojo/)
    for(let i=0;i<700;i++){
      const input=decodeInput((i*131)%INPUT_LIMIT)
      assert.deepEqual(a.step(input,input),b.step(input,input,true))
      assert.deepEqual(snapshot(a),snapshot(b))
    }
  }
})
