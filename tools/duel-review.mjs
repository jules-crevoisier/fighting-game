/**
 * node --import tsx tools/duel-review.mjs [--samples=12] [--level=0|1|2] [--v2]
 * FT1 × 16 paires. Les bancs de touches comparent des gestes stéréotypés,
 * ils n'estiment pas le taux de victoire des joueurs humains.
 */
import assert from 'node:assert/strict'
import {Combat} from '../src/combat.ts'
import {CPU} from '../src/duel-ai.ts'
import {free} from '../src/duel-plan.ts'
import {Rival} from '../src/combat-ai.ts'
import {cast} from '../src/data.ts'

const value=key=>process.argv.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]
const samples=Number(value('samples')??12)
const levels=value('level')==null?[0,1,2]:[Number(value('level'))]
const classic=process.argv.includes('--v2')
const Pilot=classic?Rival:CPU
assert.ok(Number.isInteger(samples)&&samples>0&&samples<=1000)
assert.ok(levels.every(n=>[0,1,2].includes(n)))
const ids=cast.map((_,i)=>i)
const starts=['Novice','Standard','Expert']
function seed(n){
  n+=0x9e3779b9
  n=Math.imul(n^(n>>>16),0x21f0aaad)
  n=Math.imul(n^(n>>>15),0x735a2d97)
  return (n^(n>>>15))>>>0
}
function sample(name,c){
  const n=c.frame,[a,b]=c.fighters
  const forward=a.x<=b.x?'right':'left'
  switch(name){
    case 'Poing fixe':return {light:n%8===0}
    case 'Garde + Spécial':return {guard:true,skill:n%10<4}
    // Deux rythmes reproductibles sans lecture des positions ni des coups.
    case 'Approche + J':return {[forward]:true,light:n%8===0}
    case 'Ruée + série':return {dash:n%46<3,light:n%46<40}
    // Variante délibérément précise, qui attend la distance idéale.
    case 'Avancer + Poing':return {[forward]:true,light:Math.abs(b.x-a.x)<1.45&&n%23!==0}
    case 'Cadence aveugle':return {[forward]:true,light:n%9===0,skill:n%19===0,super:n%20===1,heavy:n%21===2}
    default:throw new Error(name)
  }
}

function trial(name,p1,p2,level,n){
  const both=name==='Duel CPU'
  const s=seed(1316+187*n+10000*p1+45000*p2)
  const c=new Combat({mode:both?'local':'cpu',p1,p2,difficulty:level,intro:false,wins:1,seed:s,rules:classic?2:5})
  const [a,b]=c.fighters
  // En miroir, les deux adversaires observent le même instant avant le pas.
  const left=both?new Pilot(seed(s+1971),level):undefined
  const right=both?new Pilot(s,level):undefined
  let keys={},other={},active=0,open=0,first=0,near=0,long=0,run=0
  let bursts=0,air=0,dash=0,escapes=0,guard=0,grab=0
  let pressure=0,stuck=0
  while(c.phase==='fight'&&c.frame<7000){
    const frozen=c.freeze>0
    if(both){
      if(!frozen){
        const incoming=c.projectiles.filter(p=>p.owner===1).map(p=>({...p,owner:0}))
        keys=left.think(a,b,incoming)
        other=right.think(b,a,c.projectiles)
      }
    }else keys=sample(name,c)
    const events=c.step(keys,other)
    if(!['hit','launch','down','rise','stun'].includes(a.action))pressure=0
    else stuck=Math.max(stuck,++pressure)
    if(frozen)continue
    active++
    if(free(a.action)&&free(b.action)){
      open++
      if(++run===9)long++
    }else run=0
    if(Math.abs(a.x-b.x)<=1.24)near++
    for(const e of events){
      if(!first&&e.type==='hit')first=c.frame
      if(e.player!==1)continue
      if(e.type==='dash'){
        if(e.burst)bursts++
        else if(e.air)air++
        else if(e.cancel)dash++
        else if(e.escape)escapes++
      }
      if(e.type==='hit'&&e.action==='throw')grab++
      if(e.type==='parry')guard++
    }
  }
  assert.equal(c.phase,'ko','Aucune conclusion sur '+[name,p1,p2,s].join(' / '))
  return {p1,p2,won:+(c.winner===0),seconds:c.frame/60,first,open:open/active,long,near:near/active,
    max:c.stats[1].maxCombo,bursts,air,dash,escapes,guard,grab,stuck:stuck/60}
}
const mean=(rows,key)=>rows.reduce((s,r)=>s+r[key],0)/rows.length
const pct=n=>Math.round(n*100)+' %'
const report=[],profiles=[]
for(const level of levels)for(const method of ['Duel CPU','Poing fixe','Garde + Spécial','Approche + J','Ruée + série','Avancer + Poing','Cadence aveugle']){
  const rows=[]
  for(const a of ids)for(const b of ids)for(let n=0;n<samples;n++)rows.push(trial(method,a,b,level,n))
  const avg=key=>+mean(rows,key).toFixed(2)
  const wins=ids.map(i=>pct(mean(rows.filter(o=>o.p2===i),'won')))
  report.push({niveau:starts[level],J1:method,victoires:pct(avg('won')),secondes:avg('seconds'),
    '1er coup':avg('first'),libres:pct(avg('open')),pauses:avg('long'),contact:pct(avg('near')),
    'série J2':avg('max'),'blocage J1 (s)':avg('stuck'),'par rival':wins.join(' / ')})
  if(method==='Duel CPU')for(const i of ids){
    const as=rows.filter(r=>r.p2===i)
    const n=key=>+mean(as,key).toFixed(2)
    profiles.push({niveau:starts[level],J2:cast[i].name,victoires:pct(1-n('won')),
      'série':n('max'),parades:n('guard'),saisies:n('grab'),extensions:n('dash'),rafales:n('bursts'),
      'dash aérien':n('air'),relevés:n('escapes')})
  }
}
console.log('Règles '+(classic?2:5)+' · '+samples*16+' manches par ligne · J2 dans l’ordre '+cast.map(f=>f.name).join(' / '))
console.log('Libres = les deux au sol avec contrôle. Pauses = périodes ≥ 9 pas libres. Blocage = plus longue perte de contrôle après une touche, gel compris.')
console.table(report)
console.table(profiles)
