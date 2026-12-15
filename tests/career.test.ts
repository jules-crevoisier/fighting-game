import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Career,SKIN_PRICE,playback,playbackOptions,type CareerMode,type CareerStorage,type Replay} from '../src/career.ts'
import {Combat,type CombatOptions,type Input,type Side} from '../src/combat.ts'
import {decodeInput,encodeInput} from '../src/lan-types.ts'
import {stages} from '../src/data.ts'
import {owns,price} from '../src/dyes.ts'

class Memory implements CareerStorage {
  entries=new Map<string,string>()
  quota=Infinity
  blocked=false
  getItem(key:string){
    if(this.blocked)throw new Error('Lecture désactivée')
    return this.entries.get(key)??null
  }
  setItem(key:string,text:string){
    if(this.blocked)throw new Error('Écriture désactivée')
    let length=key.length+text.length
    for(const [k,v] of this.entries)if(k!==key)length+=k.length+v.length
    if(length>this.quota)throw new Error('QuotaExceededError')
    this.entries.set(key,text)
  }
  removeItem(key:string){
    if(this.blocked)throw new Error('Suppression désactivée')
    this.entries.delete(key)
  }
}
const main='fangshift.career',backup=main+'.backup',tapes=main+'.replays'
const now=()=>new Date(2026,11,15,12,30,0).getTime()

// Résultat synthétique uniquement pour tester les récompenses sans dépendre de l'IA.
function result(career:Career,mode:CareerMode='duel',won=true,hero=0,final=false,side:Side=0){
  const options:CombatOptions={p1:hero,p2:(hero+1)%4,mode:mode==='lan'||mode==='local'?'local':'cpu'}
  const c=new Combat(options)
  c.phase='end';c.frame=532;c.winner=won?side:(1-side) as Side
  c.wins[c.winner]=2
  c.stats[side].damage=1469
  c.stats[side].hits=12
  c.stats[side].maxCombo=5
  c.stats[side].throws=1
  c.stats[side].specials=3
  c.stats[side].supers=1
  c.stats[side].blocks=3
  c.stats[side].dashes=4
  const rec=career.begin(mode,options,1)
  return rec.finish(c,final,side)
}

function actions(n:number,player:Side):Input {
  const phase=(n+player*17)%90
  const raw:Input={
    right:player===0, left:player===1, up:n%317===0,
    down:phase===36||phase===37,
    light:phase<15, heavy:phase===36 || phase===59,
    skill:phase===69, super:phase===81,
    dash:n%149===0, guard:phase>=18&&phase<25
  }
  // Le contrôleur ne transmet que les touches actives.
  return Object.fromEntries(Object.entries(raw).filter(([,pressed])=>pressed))
}
function full(career:Career,mode:CareerMode,options:CombatOptions,stage=2,skins:number[]=[1,0]){
  const c=new Combat(options),rec=career.begin(mode,options,stage,skins)
  const events=[]
  for(let n=0;n<40_000&&c.phase!=='end';n++){
    const a=actions(n,0),b=actions(n,1)
    events.push(c.step(a,b))
    rec.push(a,c.mode==='cpu'?c.cpuInput:b)
  }
  assert.equal(c.phase,'end','Le vrai moteur a terminé le duel')
  const reward=rec.finish(c,mode==='arcade')
  assert.deepEqual(rec.finish(c),reward)
  return {c,events,reward}
}
function verifyReplay(replay:Replay,real:ReturnType<typeof full>) {
  const c=new Combat(playbackOptions(replay)),next=playback(replay)
  assert.equal(replay.version,2)
  assert.equal(replay.options.rules,3)
  assert.equal(playbackOptions(replay).legacyAI,undefined)
  assert.equal(replay.options.mode,'local')
  assert.equal(c.mode,'local')
  assert.equal(replay.frames,real.c.frame)
  for(let i=0;i<replay.frames;i++){
    const [a,b]=next()
    assert.deepEqual(c.step(a,b),real.events[i],'écart au pas '+i)
  }
  assert.deepEqual(next(),[{},{}])
  assert.equal(c.phase,'end')
  assert.equal(c.winner,real.c.winner)
  assert.deepEqual(c.stats,real.c.stats)
  assert.deepEqual(c.wins,real.c.wins)
  // Le masque des commandes distingue les touches actives. Une touche non enfoncée
  // peut être omise par le clavier ou explicitement à false dans la mémoire de l'IA.
  const states=(combat:Combat)=>combat.fighters.map(fighter=>({
    ...fighter,last:encodeInput((fighter as typeof fighter&{last:Input}).last)
  }))
  assert.deepEqual(states(c),states(real.c))
}

test('Profil initial, accents, caractères sûrs et changements de coloris',()=>{
  const storage=new Memory(),career=new Career(storage,now)
  assert.equal(career.profile.name,'RÔDEUR')
  assert.equal(career.profile.coins,250)
  assert.equal(career.profile.heroes.length,4)
  assert.deepEqual(career.rank,{level:1,current:0,next:240})
  assert.deepEqual(career.mastery(0),{level:1,current:0,next:200})
  assert.ok(career.rename('   écho   07  '))
  assert.equal(career.profile.name,'ÉCHO 07')
  for(const name of ['','      ','<img>','123456789012345','z" onclick="x']){
    assert.equal(career.rename(name),false)
  }
  assert.equal(career.equip(0,1),false)
  assert.equal(career.unlock(4),false)
  assert.equal(career.unlock(0),false)
  const reward=result(career)
  assert.equal(career.profile.coins,250+reward.coins)
  assert.equal(career.profile.coins,SKIN_PRICE)
  assert.ok(career.unlock(0))
  assert.equal(career.profile.coins,0)
  assert.equal(career.unlock(0),false)
  assert.equal(career.equip(0,-1),false)
  assert.ok(career.equip(0,1))
  assert.ok(!career.equip(1,1))
  const reloaded=new Career(storage,now)
  assert.equal(reloaded.profile.name,'ÉCHO 07')
  assert.equal(reloaded.profile.heroes[0].skin,1)
  assert.equal(reloaded.profile.heroes[0].unlocked,true)
  assert.ok(reloaded.equip(0,0))
})

test('Progression du seul titulaire et calculs de maîtrise, séries et finale Arcade',()=>{
  const career=new Career(null,now)
  const one=result(career,'arcade',true,1)
  assert.deepEqual(one,{xp:200,coins:200,won:true,levelUp:false,masteryUp:true})
  const two=result(career,'arcade',true,1)
  assert.ok(two.levelUp)
  const three=result(career,'arcade',true,1,true)
  assert.equal(three.xp,380);assert.equal(three.coins,475)
  assert.equal(career.profile.arcadeWins,1)
  assert.equal(career.profile.bestStreak,3)
  assert.equal(career.profile.stats.maxCombo,5)
  assert.equal(career.profile.stats.damage,4407)
  assert.equal(career.profile.heroes[1].wins,3)
  assert.equal(career.profile.heroes[2].xp,0)
  assert.deepEqual(career.rank,{level:3,current:260,next:320})
  assert.deepEqual(career.mastery(1),{level:4,current:30,next:350})
  result(career,'arcade',false,2,true)
  assert.equal(career.profile.arcadeWins,1)
  assert.equal(career.profile.streak,0)
  assert.equal(career.profile.bestStreak,3)
  assert.equal(career.profile.matches,4)
  assert.equal(career.profile.wins,3)
  assert.equal(career.profile.heroes[2].matches,1)
  assert.equal(career.saved,false)
  assert.equal(career.profile.replays.length,0,'Une capture sans entrées ne produit aucun film')
})

test('Le côté réseau est respecté, jamais de replay LAN',()=>{
  const profile=new Career(new Memory(),now)
  result(profile,'lan',true,1,false,1)
  assert.equal(profile.profile.heroes[2].wins,1)
  assert.equal(profile.profile.heroes[1].matches,0)
  assert.equal(profile.profile.stats.damage,1469)
  const m=profile.profile.history[0]
  assert.deepEqual(m.score,[2,0]);assert.equal(m.hero,2);assert.equal(m.opponent,1)
  full(profile,'lan',{p1:1,p2:2,mode:'local',wins:1})
  assert.equal(profile.profile.matches,2)
  assert.equal(profile.profile.replays.length,0)
})

test('Pas de récompense pour entraînement, abandon ou double validation',()=>{
  const career=new Career(new Memory(),now)
  const options:CombatOptions={p1:0,p2:1,mode:'training'}
  const rec=career.begin('duel',options,0)
  const c=new Combat(options)
  rec.push({light:true});c.step({light:true})
  assert.equal(rec.finish(c).xp,0)
  assert.equal(career.profile.matches,0)
  assert.equal(career.begin('duel',{p1:0,p2:1},0).finish(new Combat({p1:0,p2:1})).xp,0)
  const one=full(career,'duel',{p1:0,p2:3,mode:'cpu',wins:1})
  assert.equal(career.profile.matches,1)
  assert.equal(career.profile.xp,one.reward.xp)
})

test('Objectifs renouvelés à minuit local, réclamation unique, succès permanents',()=>{
  let t=now()
  const storage=new Memory(),career=new Career(storage,()=>t)
  const first=career.daily[0]
  assert.equal(career.daily.length,3);assert.equal(career.achievements.length,9)
  assert.equal(career.claim(first.id),false)
  result(career,'duel',true,0);result(career,'duel',true,1)
  const goals=career.daily
  assert.ok(goals.every(g=>g.ready))
  const xp=career.profile.xp,coins=career.profile.coins
  for(const g of goals){assert.ok(career.claim(g.id));assert.equal(career.claim(g.id),false)}
  assert.equal(career.profile.xp,xp+goals.reduce((a,g)=>a+g.xp,0))
  assert.equal(career.profile.coins,coins+goals.reduce((a,g)=>a+g.coins,0))
  const achievement=career.achievements[0]
  assert.ok(career.claim(achievement.id))
  assert.ok(!career.claim(achievement.id))
  assert.ok(new Career(storage,()=>t).daily.every(g=>g.claimed&&!g.ready))
  t=new Date(2026,11,16,0,0,0).getTime()
  assert.ok(career.daily.every(g=>!g.claimed&&!g.ready&&g.current===0))
  assert.notEqual(career.daily[0].id,first.id)
  assert.equal(career.claim(first.id),false)
  result(career)
  const restored=new Career(storage,()=>t)
  assert.ok(restored.achievements[0].claimed)
  assert.equal(restored.claim(achievement.id),false)
  assert.ok(restored.daily[0].current>0)
})

test('Un combat local complet reste identique après compression et rechargement',()=>{
  const storage=new Memory(),career=new Career(storage,now)
  const options:CombatOptions={p1:0,p2:3,mode:'local',wins:2,intro:true,seed:77}
  const played=full(career,'local',options)
  options.p1=2
  const next=new Career(storage,now)
  const replay=next.profile.replays[0]
  assert.deepEqual(replay.skins,[1,0])
  assert.equal(replay.options.p1,0)
  assert.equal(replay.stage,2)
  assert.equal(replay.id,next.profile.history[0].id)
  assert.ok(replay.data.length<played.c.frame*2,'RLE compact y compris les deux joueurs')
  verifyReplay(replay,played)
  assert.equal(next.profile.matches,1,'Lecture sans récompense')
})

test('Relecture déterministe contre les trois IA avec et sans intro',()=>{
  const storage=new Memory(),career=new Career(storage,now)
  const duels=([0,1,2] as const).map(difficulty=>full(career,difficulty===2?'arcade':'duel',
    {p1:2,p2:difficulty,mode:'cpu',difficulty,seed:0x84f86212+difficulty,intro:difficulty!==1,wins:1}))
  const next=new Career(storage,now)
  assert.equal(next.profile.replays.length,3)
  next.profile.replays.forEach((r,i)=>verifyReplay(r,duels[2-i]))
  const old=next.profile.replays[2].id
  full(next,'duel',{p1:3,p2:1,wins:1})
  const replay=new Career(storage,now).profile.replays
  assert.equal(replay.length,3)
  assert.ok(replay.every(r=>r.id!==old))
  assert.equal(replay[0].hero,3)
})

test('Chaque arène du catalogue est préservée dans les replays et l’historique',()=>{
  const storage=new Memory(),career=new Career(storage,now)
  for(let stage=0;stage<stages.length;stage++){
    const played=full(career,'duel',{p1:1,p2:3,mode:'cpu',wins:1},stage)
    const profile=new Career(storage,now).profile
    assert.equal(profile.history[0].stage,stage)
    assert.equal(profile.replays[0].stage,stage)
    verifyReplay(profile.replays[0],played)
  }
})

test('Les deux pistes v2 conservent les commandes IA, les gels et les changements de manche',()=>{
  const storage=new Memory(),career=new Career(storage,now)
  for(let id=0;id<4;id++){
    const options:CombatOptions={p1:(id+1)%4,p2:id,mode:'cpu',difficulty:2,seed:323+id,wins:2}
    const played=full(career,'arcade',options)
    const tape=new Career(storage,now).profile.replays[0]
    assert.equal(tape.mode,'arcade')
    assert.equal(tape.options.legacyAI,undefined)
    assert.equal(options.mode,'cpu')
    assert.ok(played.c.round>=2)
    verifyReplay(tape,played)
    const original=new Combat(options),next=playback(tape)
    for(let i=0;i<tape.frames;i++){
      const [a,b]=next()
      original.step(a)
      const active=Object.fromEntries(Object.entries(original.cpuInput).filter(([,v])=>v))
      assert.deepEqual(b,active,'entrée adverse au pas '+i)
    }
  }
})

test('Les deux formats v1 restent lisibles après sauvegarde aux côtés de la v2',()=>{
  // Captures et sommes de contrôle produites avec le sérialiseur v1.
  const common={
    hero:3,opponent:2,stage:1,won:false,score:[0,1],skins:[1,0],at:1797334200000,version:1
  }
  const stats={hits:0,damage:0,maxCombo:0,blocks:0,parries:0,supers:0,throws:0,specials:0,dashes:0}
  const options=(mode:string)=>({p1:3,p2:2,mode,wins:1,intro:false,difficulty:2,seed:42})
  const legacy=[
    {...common,mode:'local',id:'mxomdkg0-2',frames:4924,options:options('local'),stats,
      data:'HoAIniaAiAE=',checksum:'176nnpg'},
    {...common,mode:'duel',id:'mxomdkg0-1',frames:1585,options:options('cpu'),stats:{...stats,blocks:18},
      data:'sQwB',checksum:'q3v11b'}
  ]
  const storage=new Memory(),clock=()=>now()+12345
  new Career(storage,clock).rename('Noa')
  storage.setItem(tapes,JSON.stringify(legacy))
  const career=new Career(storage,clock)
  const played=full(career,'duel',{p1:3,p2:1,mode:'cpu',difficulty:2,wins:1})
  const films=new Career(storage,clock).profile.replays
  assert.deepEqual(films.map(r=>r.version),[2,1,1])
  verifyReplay(films[0],played)
  for(const film of films.slice(1)){
    const options=playbackOptions(film)
    assert.equal(options.legacyAI,true)
    assert.equal(film.options.legacyAI,undefined)
    const c=new Combat(options),next=playback(film)
    for(let i=0;i<film.frames;i++)c.step(...next())
    assert.equal(c.phase,'end')
    assert.equal(c.frame,film.frames)
    assert.deepEqual(c.wins,film.score)
    assert.deepEqual(c.stats[0],film.stats)
  }
  assert.deepEqual(films.slice(1),legacy)
  const early={...legacy[0],version:2,checksum:'fbj03f'}
  storage.setItem(tapes,JSON.stringify([early]))
  const transition=new Career(storage,clock).profile.replays[0]
  assert.deepEqual(transition,early)
  assert.deepEqual(playbackOptions(transition),{...early.options,legacyAI:true})
})

test('Une piste IA omise ne publie aucun replay erroné et laisse la récompense intacte',()=>{
  const career=new Career(new Memory(),now)
  const options:CombatOptions={p1:0,p2:1,mode:'cpu',wins:1}
  const c=new Combat(options),record=career.begin('duel',options,0)
  for(let i=0;c.phase!=='end'&&i<12000;i++){
    const a=actions(i,0)
    c.step(a)
    record.push(a,i===120?undefined:c.cpuInput)
  }
  assert.ok(record.finish(c).xp>0)
  assert.equal(career.profile.history.length,1)
  assert.equal(career.profile.replays.length,0)
})

test('Les 1 024 combinaisons survivent au flux compact à deux joueurs',()=>{
  const career=new Career(new Memory(),now)
  const options:CombatOptions={p1:0,p2:0,mode:'local',intro:false,wins:1}
  const c=new Combat(options),record=career.begin('local',options,1)
  const mirror=(n:number)=>(n&~3)|((n&1)<<1)|((n&2)>>1)
  for(let i=0;i<1024;i++){
    const a=decodeInput(i),b=decodeInput(mirror(i))
    record.push(a,b)
    c.step(a,b)
  }
  for(let i=0;c.phase!=='end'&&i<12_000;i++){
    const a=actions(i,0)
    record.push(a,{})
    c.step(a,{})
  }
  assert.equal(c.phase,'end')
  record.finish(c)
  const next=playback(career.profile.replays[0])
  for(let i=0;i<1024;i++){
    assert.deepEqual(next(),[decodeInput(i),decodeInput(mirror(i))])
  }
})

test('Une longue égalité en prolongation ne tronque pas le replay',()=>{
  const career=new Career(new Memory(),now)
  const options:CombatOptions={p1:0,p2:1,mode:'local',intro:false,wins:1}
  const c=new Combat(options),record=career.begin('local',options,0)
  for(let i=0;i<20_000;i++){
    record.push()
    c.step()
  }
  assert.ok(c.overtime)
  for(let i=0;c.phase!=='end'&&i<1800;i++){
    const a=actions(i,0)
    record.push(a)
    c.step(a)
  }
  assert.equal(c.phase,'end')
  record.finish(c)
  const replay=career.profile.replays[0]
  assert.ok(replay.data.length<256)
  const copy=new Combat(replay.options),next=playback(replay)
  for(let i=0;i<replay.frames;i++)copy.step(...next())
  assert.equal(copy.frame,c.frame)
  assert.deepEqual(copy.fighters,c.fighters)
})

test('Restauration de copie et rejet d’un replay altéré indépendamment du profil',()=>{
  const storage=new Memory(),career=new Career(storage,now)
  full(career,'local',{p1:1,p2:2,mode:'local',wins:1})
  full(career,'duel',{p1:3,p2:0,wins:1})
  const originals=JSON.parse(storage.getItem(tapes)!) as Replay[]
  originals[0].data=originals[0].data.slice(2)
  assert.throws(()=>playback(originals[0]),/incompatible/)
  storage.setItem(tapes,JSON.stringify(originals))
  storage.setItem(main,'{"version":1,"data":')
  const loaded=new Career(storage,now)
  assert.equal(loaded.profile.xp,career.profile.xp)
  assert.equal(loaded.profile.history.length,2)
  assert.equal(loaded.profile.replays.length,1)
  assert.equal(loaded.profile.replays[0].hero,1)
  assert.equal(storage.getItem(main),storage.getItem(backup))
  storage.setItem(main,'{"version":99}')
  const legacy=new Career(storage,now)
  assert.ok(legacy.rename('Rook'))
  assert.equal(legacy.saved,false)
  assert.equal(storage.getItem(main),'{"version":99}')
})

test('Quota restreint, priorité à la progression, aucune suppression extérieure',()=>{
  const storage=new Memory()
  storage.setItem('options','son')
  const career=new Career(storage,now)
  result(career)
  const first=storage.getItem(main)!.length
  storage.quota=first+590
  const duel=full(career,'local',{p1:1,p2:3,mode:'local',wins:1})
  assert.ok(duel.c.frame>0)
  assert.ok(career.saved)
  assert.ok(career.limited)
  const loaded=new Career(storage,now)
  assert.equal(loaded.profile.matches,2)
  assert.equal(loaded.profile.xp,career.profile.xp)
  assert.equal(loaded.profile.coins,career.profile.coins)
  assert.equal(storage.getItem('options'),'son')
  assert.equal(loaded.profile.replays.length,0)
  assert.equal(career.profile.replays.length,1,'Le film reste disponible pendant la session')
  storage.quota=Infinity
  career.rename('Nox')
  assert.equal(career.limited,false)
  assert.equal(new Career(storage,now).profile.replays.length,1,'Le film en mémoire est persisté si le quota remonte')
  storage.quota=1
  loaded.rename('Kei')
  assert.equal(loaded.saved,false)
  assert.ok(storage.getItem(main),'Le dernier profil valide est préservé')
  storage.quota=Infinity
  result(loaded)
  assert.ok(loaded.saved)
  assert.equal(new Career(storage,now).profile.name,'KEI')
})

test('Une erreur ponctuelle d’écriture conserve la sauvegarde, sa copie et ses films',()=>{
  class Fickle extends Memory{
    fail=false
    override setItem(key:string,value:string){
      if(this.fail)throw new Error('Écriture temporairement indisponible')
      super.setItem(key,value)
    }
  }
  const storage=new Fickle(),career=new Career(storage,now)
  full(career,'local',{p1:0,p2:1,mode:'local',wins:1})
  const original=new Map(storage.entries)
  storage.fail=true
  career.rename('Iris')
  assert.equal(career.saved,false)
  assert.deepEqual(storage.entries,original)
  storage.fail=false
  result(career)
  const saved=new Career(storage,now)
  assert.equal(saved.profile.name,'IRIS')
  assert.equal(saved.profile.replays.length,1)
  assert.equal(saved.profile.matches,2)
})

test('Mode mémoire, changement d’onglet et historique borné',()=>{
  const storage=new Memory()
  storage.blocked=true
  const volatile=new Career(storage,now)
  assert.equal(volatile.saved,false)
  result(volatile)
  assert.equal(volatile.profile.matches,1)
  storage.blocked=false
  volatile.rename('Miko')
  const other=new Career(storage,now)
  assert.equal(other.profile.matches,1)
  result(volatile)
  result(other)
  assert.equal(other.profile.matches,3)
  for(let i=0;i<25;i++)result(other,'duel',i%3===0,i%4)
  const profile=new Career(storage,now).profile
  assert.equal(profile.history.length,24)
  assert.equal(profile.matches,28)
  assert.equal(new Set(profile.history.map(m=>m.id)).size,24)
})
test('Quatre tenues, acquisitions indépendantes et conservation après rechargement',()=>{
  const storage=new Memory(),career=new Career(storage,now)
  const novice=new Career(storage,now)
  assert.ok(owns(novice.profile.heroes[2],0))
  assert.equal(novice.equip(2,2),false)
  for(const n of [0,-1,1.3,4,NaN])assert.equal(novice.unlock(2,n),false)
  for(let i=0;i<9;i++)result(career)
  const cash=career.profile.coins
  let spent=0
  for(const n of [2,3,1]){
    assert.equal(career.unlock(2,n),true)
    assert.equal(career.unlock(2,n),false)
    spent+=price(n)
    assert.equal(career.profile.coins,cash-spent)
    assert.ok(career.equip(2,n))
    const profile=new Career(storage,now).profile
    assert.equal(profile.heroes[2].skin,n)
    assert.ok(owns(profile.heroes[2],n))
    assert.ok(!owns(profile.heroes[1],n))
  }
  for(const n of [1,2,3,0])assert.equal(novice.equip(2,n),true)
  assert.equal(novice.profile.coins,cash-spent)
  assert.ok(novice.achievements.find(g=>g.id==='a-style')?.ready)
})

test('Un duel miroir avec les deux nouvelles livrées garde ses couleurs dans le replay',()=>{
  const storage=new Memory(),career=new Career(storage,now)
  const real=full(career,'local',{p1:2,p2:2,mode:'local',wins:1},2,[3,2])
  const replay=new Career(storage,now).profile.replays[0]
  assert.deepEqual(replay.skins,[3,2])
  verifyReplay(replay,real)
})
test('Dojo • douze sceaux par masque, sauvegarde binaire et gains uniques',()=>{
  const storage=new Memory(),c=new Career(storage)
  const base=c.profile.coins
  assert.equal(c.badges(0),0)
  assert.equal(c.prove(0,0,1),1)
  assert.equal(c.prove(0,0,1),0)
  assert.equal(c.prove(0,0,3),2)
  assert.equal(c.prove(0,0,2),0)
  assert.equal(c.prove(2,2,2),2)
  assert.equal(c.prove(3,3,3),3)
  assert.equal(c.badges(1),0)
  for(const [id,index,count] of [[4,0,3],[2,4,1],[-1,2,1],[0,2,4],[0,.5,1],[1,1,1.5],[1,1,NaN],[3,0,-1]]){
    assert.equal(c.prove(id,index,count),0)
  }
  const fresh=new Career(storage)
  assert.equal(fresh.profile.xp,8*40)
  assert.equal(fresh.profile.coins,base+8*25)
  assert.equal(fresh.profile.heroes[2].xp,80)
  assert.deepEqual([0,1,2,3].map(i=>fresh.seal(2,i)),[0,0,2,0])
  for(let id=0;id<4;id++)for(let index=0;index<4;index++)fresh.prove(id,index,3)
  const done=new Career(storage)
  for(let i=0;i<4;i++)assert.equal(done.badges(i),12)
  assert.equal(done.profile.coins,base+48*25)
  assert.equal(done.profile.matches,0)
  assert.equal(done.profile.replays.length,0)
  assert.equal(done.prove(1,1,3),0)
})
// L'écriture du relais et la récompense du match sont atomiques. Aucun
// besoin de recalculer la campagne à partir de l'historique tronqué.
test('Arcade · 24 reprises isolées et conservation des épilogues',()=>{
  const storage=new Memory()
  let career=new Career(storage,now)
  const routes=[[1,2,3],[2,0,3],[0,1,3],[2,1,0]]
  function relay(id:number,difficulty:0|1|2,wins:1|2,chapter:number,won=true,mode:CareerMode='arcade'){
    const options:CombatOptions={p1:id,p2:routes[id][chapter],mode:'cpu',difficulty,wins}
    const combat=new Combat(options)
    combat.phase='end';combat.frame=527;combat.winner=won?0:1
    combat.wins[combat.winner]=wins
    career.begin(mode,options,[2,0,1][chapter],[0,0],chapter).finish(combat,chapter===2)
    career=new Career(storage,now)
  }
  for(const id of [0,1,2,3])for(const d of [0,1,2] as const)for(const r of [1,2] as const){
    assert.equal(career.checkpoint(id,d,r),0)
    assert.equal(career.cleared(id,d,r),false)
    relay(id,d,r,0,true,'duel')
    assert.equal(career.checkpoint(id,d,r),0)
    relay(id,d,r,0)
    assert.equal(career.checkpoint(id,d,r),1)
    relay(id,d,r,1)
    relay(id,d,r,2,false)
    assert.equal(career.checkpoint(id,d,r),2)
    relay(id,d,r,0)
    assert.equal(career.checkpoint(id,d,r),2)
  }
  for(const id of [0,1,2,3])for(const d of [0,1,2] as const)for(const r of [1,2] as const){
    assert.equal(career.checkpoint(id,d,r),2)
    relay(id,d,r,2)
    assert.equal(career.cleared(id,d,r),true)
    assert.equal(career.cleared(id,d),true)
    assert.equal(career.checkpoint(id,d,r),0)
    relay(id,d,r,0)
    assert.equal(career.cleared(id,d,r),true)
  }
  assert.equal(career.profile.arcadeWins,24)
})
