import assert from 'node:assert/strict'
import test from 'node:test'
import {Career,type CareerStorage} from '../src/career.ts'
import {INPUT_LIMIT,profileCode,readProfile} from '../src/career-code.ts'
import {checksum} from '../src/career-replay.ts'
import {LESSON_MASK} from '../src/career-store.ts'
import {Combat,type CombatOptions} from '../src/combat.ts'
import {chapterStages,ladder} from '../src/routes.ts'
import {local} from './scrubber-fixtures.ts'

const key='fangshift.career',backup=key+'.backup',replays=key+'.replays'
const prefs='fangshift.options.1'
const today=()=>new Date(2026,11,15,12).getTime()
const tomorrow=()=>new Date(2026,11,16,12).getTime()
class Memory implements CareerStorage {
  data=new Map<string,string>()
  blocked=''
  fail=''
  interrupt=false
  mutations=0
  getItem(k:string){
    if(k===this.blocked)throw Error('refus')
    return this.data.get(k)??null
  }
  setItem(k:string,v:string){
    if(k===this.fail)throw new DOMException('quota','QuotaExceededError')
    this.mutations++
    this.data.set(k,v)
    if(this.interrupt){this.interrupt=false;this.blocked=k}
  }
  removeItem(k:string){this.mutations++;this.data.delete(k)}
}
function match(c:Career,p1=1,difficulty:0|1|2=1,wins:1|2=1,chapter=0,win=true){
  const options:CombatOptions={p1,p2:ladder(p1)[chapter],mode:'cpu',difficulty,wins}
  const combat=new Combat(options)
  combat.phase='end';combat.frame=527;combat.winner=win?0:1
  combat.wins[combat.winner]=wins
  Object.assign(combat.stats[0],{damage:1146,hits:15,maxCombo:6,blocks:4,parries:2,supers:1,throws:1,specials:4,dashes:8})
  c.begin('arcade',options,chapterStages[chapter],[0,0],chapter).finish(combat,chapter===2)
}
function finished(){
  const c=new Career(null,today)
  c.rename('Éclat·acier')
  for(let i=0;i<10;i++)assert.equal(c.learn(i),true)
  for(const hero of [0,1,2,3]){
    for(const level of [0,1,2] as const)for(const wins of [1,2] as const){
      for(const n of [0,1,2])match(c,hero,level,wins,n)
      // Les six reprises de chaque héros restent indépendantes des épilogues.
      for(let n=0;n<(wins+level+hero)%3;n++)match(c,hero,level,wins,n)
    }
    for(let i=0;i<4;i++)assert.equal(c.prove(hero,i,3),3)
    for(const n of [1,2,3])assert.ok(c.unlock(hero,n))
    assert.ok(c.equip(hero,hero))
  }
  match(c,2,2,2,1,false)
  for(const g of [...c.daily,...c.achievements])assert.ok(c.claim(g.id))
  return c
}

test('Transfert · 24 parcours, 48 sceaux, 12 livrées, toutes les leçons, missions et maîtrises',()=>{
  const source=finished(),code=source.exportCode()
  assert.match(code,/^FS1\.[A-Z0-9]{7}\.[-_a-zA-Z0-9]{1,854}$/)
  assert.ok(code.length<400)
  const data=readProfile(code),target=new Memory()
  assert.equal(data.rescue,undefined)
  assert.deepEqual(data.profile.history,[])
  assert.deepEqual(data.profile.replays,[])
  assert.equal(profileCode(data),code)
  const c=new Career(target,today)
  const t=c.previewCode(' \n'+code.replace(/.{18}/g,'$& \n')+'\t')
  assert.equal(target.mutations,0)
  assert.equal(t.expired,false)
  assert.deepEqual(t.after,source.summary)
  assert.equal(t.after.colors,12)
  assert.equal(t.after.tours,24)
  assert.equal(t.after.seals,48)
  assert.equal(t.after.achievements,9)
  assert.equal(t.after.today,3)
  t.after.name='FALSIFIÉ'
  assert.equal(t.confirm(),'saved')
  assert.equal(t.confirm(),'conflict')
  const reopened=new Career(target,today)
  assert.equal(reopened.exportCode(),code)
  assert.deepEqual(reopened.profile,{...source.profile,history:[]})
  assert.deepEqual(reopened.daily,source.daily)
  assert.deepEqual(reopened.achievements,source.achievements)
  assert.equal(reopened.lessons,LESSON_MASK)
  for(const g of [...reopened.daily,...reopened.achievements])assert.equal(reopened.claim(g.id),false)
  for(const n of [0,1,2,3]){
    assert.deepEqual(reopened.mastery(n),source.mastery(n))
    assert.equal(reopened.prove(n,1,3),0)
  }
  const ops=target.mutations
  assert.equal(reopened.previewCode(code).confirm(),'same')
  assert.equal(target.mutations,ops)
})

test('Transfert · les films et réglages restent locaux, un seul secours réversible suit les nouveaux gains',()=>{
  const target=new Memory(),film=local()
  target.setItem(prefs,JSON.stringify({lessons:9,mute:true,buttons:106}))
  target.setItem('fangshift.drill.1.1','exercice local')
  target.setItem('fangshift.pad.1','tactile')
  const first=new Career(target,today)
  first.rename('Mistral')
  match(first)
  target.setItem(replays,JSON.stringify([film]))
  const c=new Career(target,today),before=c.exportCode(),beforeData=new Map(target.data)
  const other=new Career(null,today)
  other.rename('Sillage')
  other.learn(9)
  const after=other.exportCode(),ticket=c.previewCode(after)
  assert.deepEqual(target.data,beforeData)
  assert.equal(ticket.confirm(),'saved')
  assert.equal(c.exportCode(),after)
  assert.equal(c.rescueCode,before)
  assert.equal(c.lessons,512)
  assert.deepEqual(c.profile.history,first.profile.history)
  assert.equal(c.profile.replays[0].checksum,film.checksum)
  for(const [k,v] of beforeData)if(k!==key&&k!==backup)assert.equal(target.getItem(k),v)
  match(c,0)
  c.prove(0,0,3)
  const earned=c.exportCode()
  const back=new Career(target,today)
  assert.equal(back.previewCode(back.rescueCode!).confirm(),'saved')
  assert.equal(back.exportCode(),before)
  assert.equal(back.lessons,9)
  assert.equal(back.rescueCode,earned)
  assert.equal(back.profile.history.length,2)
  assert.notEqual(back.profile.history[0].id,back.profile.history[1].id)
  assert.equal(back.profile.replays[0].checksum,film.checksum)
  assert.equal(back.previewCode(back.rescueCode!).confirm(),'saved')
  assert.equal(back.exportCode(),earned)
  assert.equal(back.rescueCode,before)
  target.setItem(key,'corrompu')
  assert.equal(new Career(target,today).exportCode(),earned)
})

test('Transfert · minuit et changements dans un autre onglet invalident la confirmation',()=>{
  const source=finished(),code=source.exportCode(),target=new Memory()
  let now=today
  const c=new Career(target,()=>now()),ticket=c.previewCode(code)
  now=tomorrow
  assert.equal(ticket.confirm(),'conflict')
  assert.equal(target.mutations,0)
  const current=c.previewCode(code)
  assert.equal(current.expired,true)
  assert.equal(current.after.today,0)
  assert.equal(current.after.achievements,9)
  assert.equal(current.confirm(),'saved')
  assert.ok(c.daily.every(d=>!d.current&&!d.claimed))
  assert.equal(c.summary.coins,source.summary.coins)
  const retry=c.previewCode(c.rescueCode!)
  const second=new Career(target,now)
  second.rename('AUTRE')
  const ops=target.mutations
  assert.equal(retry.confirm(),'conflict')
  assert.equal(target.mutations,ops)
  assert.equal(c.profile.name,'AUTRE')
})

test('Transfert · les leçons des réglages survivent aux erreurs de lecture, d’écriture et au redémarrage',()=>{
  const t=new Memory(),old=JSON.stringify({lessons:37,reduced:true})
  t.setItem(prefs,old)
  const oldSave=new Career(t,today)
  t.fail=key
  oldSave.learn(8)
  assert.equal(oldSave.saved,false)
  assert.equal(oldSave.lessons,37|256)
  assert.equal(new Career(t,today).lessons,37)
  t.fail=''
  t.blocked=prefs
  const waiting=new Career(t,today)
  assert.throws(()=>waiting.exportCode(),/leçons/)
  waiting.learn(9)
  waiting.rename('Écho')
  assert.equal(new Career(t,today).lessons,512)
  t.blocked=''
  const migrated=new Career(t,today)
  assert.equal(migrated.lessons,37|512)
  assert.equal(migrated.learn(9),false)
  assert.equal(migrated.learn(10),false)
  migrated.learn(7)
  assert.equal(t.getItem(prefs),old)
  t.setItem(prefs,'{}')
  assert.equal(new Career(t,today).lessons,37|512|128)
})

test('Transfert · quota, lecture refusée, miroir bloqué, sauvegarde future ou absente',()=>{
  const from=new Career(null,today)
  from.rename('EXTERNE')
  const code=from.exportCode()
  for(const kind of ['quota','before','after','future','mirror','partial']){
    const t=new Memory(),c=new Career(t,today)
    c.rename('ACTUEL')
    match(c)
    t.setItem(replays,JSON.stringify([local()]))
    const before=c.exportCode()
    const preview=c.previewCode(code)
    if(kind==='future')t.setItem(backup,JSON.stringify({version:2}))
    if(kind==='quota')t.fail=key
    if(kind==='before')t.blocked=key
    if(kind==='after')t.interrupt=true
    if(kind==='mirror')t.blocked=backup
    if(kind==='partial')t.fail=backup
    const saved=new Map(t.data)
    const result=preview.confirm()
    t.fail=t.blocked=''
    if(kind==='partial'){
      assert.equal(result,'saved')
      assert.equal(new Career(t,today).rescueCode,before)
      assert.equal(new Career(t,today).exportCode(),code)
    }else{
      assert.equal(result,kind==='future'?'future':kind==='quota'?'quota':'storage',kind)
      assert.deepEqual(t.data,saved)
      assert.equal(c.exportCode(),before)
      assert.equal(new Career(t,today).exportCode(),before)
    }
  }
  const t=new Memory()
  t.setItem(key,JSON.stringify({version:2}))
  assert.throws(()=>new Career(t,today).previewCode(code),/récente/)
  assert.equal(t.mutations,1)
  assert.equal(new Career(null,today).previewCode(code).confirm(),'storage')
})

test('Transfert · un réglage audio après un démarrage sans lecture préserve les anciennes leçons',async()=>{
  const t=new Memory(),before=JSON.stringify({lessons:329,music:56})
  t.setItem(prefs,before)
  t.blocked=prefs
  const keys=['localStorage','matchMedia']
  const descriptors=keys.map(k=>Object.getOwnPropertyDescriptor(globalThis,k))
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:t})
    Object.defineProperty(globalThis,'matchMedia',{configurable:true,value:()=>({matches:false})})
    const {preferences,savePreferences}=await import('../src/preferences.ts')
    const c=new Career(t,today)
    c.learn(5)
    preferences.music=30
    assert.equal(savePreferences(),false)
    assert.equal(t.data.get(prefs),before)
    t.blocked=''
    assert.equal(savePreferences(),true)
    const saved=JSON.parse(t.getItem(prefs)!)
    assert.equal(saved.lessons,329)
    assert.equal(saved.music,30)
    assert.equal(new Career(t,today).lessons,329|32)
  }finally{
    for(const [i,k] of keys.entries()){
      if(descriptors[i])Object.defineProperty(globalThis,k,descriptors[i]!)
      else Reflect.deleteProperty(globalThis,k)
    }
  }
})

// Un checksum détecte les erreurs de saisie. On le recalcule ici pour
// vérifier indépendamment les limites et la structure des données.
function signed(body:string){
  return 'FS1.'+checksum('FS1.'+body).padStart(7,'0').toUpperCase()+'.'+body
}
const forge=(bytes:number[])=>signed(Buffer.from(bytes).toString('base64url'))
test('Transfert · bornes et cohérence vérifiées même avec une somme de contrôle recalculée',()=>{
  const raw=[4,...Buffer.from('TEST'),...Array(27).fill(0)],code=forge(raw)
  assert.equal(readProfile(code).profile.name,'TEST')
  const change=(index:number,...n:number[])=>forge([...raw.slice(0,index),...n,...raw.slice(index+1)])
  const bad=[
    '',code+'x',code.slice(0,-1),code.replace('FS1','FS2'),code+' '.repeat(INPUT_LIMIT),
    signed('A'.repeat(855)),signed('x'),signed('AA'+'='),forge([...raw,0]),forge(raw.slice(0,-1)),
    forge([31,139,8,0,0,0]),change(0,57),change(1,255),change(1,97),change(1,60),
    change(5,128,8),change(6,128,0),change(7,...Array(7).fill(255),1),change(7,...Array(6).fill(255),16),
    change(8,1),change(9,1),change(10,1),change(11,1),change(11,2),change(11,3),change(11,128,64),
    change(12,1),change(13,1,2,0),change(13,1,0,4,1),change(13,1,0,64,1),change(13,1,0,1,0),
    change(14,1),change(14,64),change(14,255,255,3),change(27,255,255,255,2),change(28,16),change(28,1),
    change(29,1,0,0),change(30,1),change(30,128,4),change(31,1),change(31,8)
  ]
  const storage=new Memory(),career=new Career(storage,today)
  for(const input of bad)assert.throws(()=>career.previewCode(input),input.slice(0,50))
  assert.equal(storage.mutations,0)
})
