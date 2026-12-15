import {HZ,LIMIT,type Combat,type CombatEvent,type Input} from './combat'
import {cast} from './data'
import {checksum} from './career-replay'
import {decodeInput,encodeInput,INPUT_LIMIT} from './lan-types'

export const MAX_TAKE=10*HZ,COUNT_IN=42,RECOVERY=72
export type Positions=[number,number]
export type Take={x:Positions,keys:number[]}
export type DrillPhase='off'|'armed'|'record'|'review'|'play'|'done'
type Memory=Pick<Storage,'getItem'|'setItem'|'removeItem'>
const storageKey=(id:number)=>'fangshift.drill.1.'+id

/** Un film par mannequin. Aucun nom de touche, identifiant ni donnée de carrière. */
export class DrillShelf {
  private temporary=new Map<number,Take|null>()
  constructor(private store:()=>Memory=()=>localStorage){}
  load(id:number):Take|undefined{
    if(this.temporary.has(id))return this.temporary.get(id)??undefined
    try{
      const data=this.store().getItem(storageKey(id))
      if(!data||data.length>4096)return
      const {v,rival,x,keys,hash}=JSON.parse(data)
      if(v!==1||rival!==id||!Array.isArray(x)||x.length!==2||
        !x.every(n=>Number.isFinite(n)&&Math.abs(n)<=LIMIT)||Math.abs(x[0]-x[1])<.7||
        !Array.isArray(keys)||!keys[0]||keys.length>MAX_TAKE||
        !keys.every(n=>Number.isInteger(n)&&n>=0&&n<INPUT_LIMIT))return
      if(checksum(JSON.stringify([v,id,x,keys]))!==hash)return
      return {x:[x[0],x[1]],keys}
    }catch{return}
  }
  write(id:number,take:Take|null){
    try{
      if(take){
        const {x,keys}=take,hash=checksum(JSON.stringify([1,id,x,keys]))
        this.store().setItem(storageKey(id),JSON.stringify({v:1,rival:id,x,keys,hash}))
      }else this.store().removeItem(storageKey(id))
      this.temporary.delete(id)
      return true
    }catch{
      // Une webview privée ou à court d'espace reste utilisable jusqu'à sa fermeture.
      this.temporary.set(id,take)
      return false
    }
  }
  volatile(id:number){return this.temporary.has(id)}
}
const localShelf=new DrillShelf()

/** Pose neutre. Conserve les coins et le côté après un croisement. Si
 * l'un des deux est en l'air, redonne juste la largeur minimale au sol. */
function anchors(c:Combat,x?:Positions):Positions{
  const [a,b]=c.fighters
  const [p,q]=x??[a.x,b.x]
  const min=.43*(cast[a.id].body+cast[b.id].body)
  if(Math.abs(p-q)>=min-1e-8)return [p,q]
  const left=Math.max(-LIMIT,Math.min(LIMIT-min,(p+q-min)/2))
  return p<q||p===q&&a.facing===1?[left,left+min]:[left+min,left]
}

/** Pilotage du Dojo libre au pas fixe. Seules les commandes sont rejouées,
 * toutes les défenses et interruptions sont recalculées dans le vrai combat. */
export class Drill {
  readonly rival:number
  phase:DrillPhase='off'
  saved?:Take
  draft?:Take
  cursor=0
  lead=0
  after=0
  rate=1
  held=false
  loop=false
  private pending=0
  constructor(readonly combat:Combat,private resetView:(auto:boolean)=>void=()=>{},private shelf=localShelf){
    if(combat.mode!=='training')throw new Error('Une prise nécessite le Dojo libre.')
    this.rival=combat.fighters[1].id
    this.saved=shelf.load(this.rival)
  }
  get volatile(){return this.shelf.volatile(this.rival)}
  get taking(){return !!this.draft}
  get visible(){return this.phase!=='off'||this.held||this.rate!==1}
  get locked(){return this.phase==='review'||this.held&&!this.pending}
  get gap(){
    const [p,q]=anchors(this.combat,this.draft?.x??this.saved?.x)
    return Math.abs(p-q)
  }
  private restore(x:Positions,auto=false){
    const c=this.combat,[a,b]=c.fighters
    c.resetTraining()
    const [p,q]=anchors(c,x)
    a.x=p;b.x=q
    a.facing=p<q?1:-1;b.facing=p<q?-1:1
    this.after=this.lead=this.cursor=0
    if(!auto)this.pending=0
    this.resetView(auto)
  }
  record(){
    if(this.taking)return
    this.draft={x:anchors(this.combat),keys:[]}
    this.phase='armed'
    this.restore(this.draft.x)
  }
  finish(){
    if(this.phase!=='record')return
    this.phase='review'
    this.pending=0
  }
  save(){
    if(this.phase!=='review'||!this.draft)return
    this.saved=this.draft
    this.draft=undefined
    this.phase='done'
    this.held=false
    const durable=this.shelf.write(this.rival,this.saved)
    this.restore(this.saved.x)
    return durable
  }
  erase(){
    if(this.taking||!this.saved)return
    this.close()
    this.saved=undefined
    return this.shelf.write(this.rival,null)
  }
  close(){
    const x=this.draft?.x??(this.phase!=='off'?this.saved?.x:undefined)
    this.phase='off'
    this.draft=undefined
    this.rate=1
    this.held=this.loop=false
    this.pending=0
    // Fermer le ralenti en jeu libre ne doit pas téléporter le duo
    // vers une ancienne prise que le joueur n'a pas relancée.
    if(x)this.restore(x)
  }
  play(auto=false){
    if(this.taking||!this.saved)return
    this.phase='play'
    this.restore(this.saved.x,auto)
    this.lead=this.held?0:COUNT_IN
  }
  speed(){this.rate=this.rate===1?.5:this.rate===.5?.25:1}
  hold(){
    if(this.phase==='review')return
    this.held=!this.held
    this.pending=0
    if(this.held)this.lead=0
  }
  advance(){
    if(this.phase==='review')return
    this.held=true
    this.lead=0
    this.pending=Math.min(6,this.pending+1)
  }
  cancelSteps(){this.pending=0}
  tick(input:Input):CombatEvent[]|undefined{
    if(this.locked)return
    if(this.pending)this.pending--
    const c=this.combat
    if(this.draft){
      const bits=encodeInput(input)
      if(this.phase==='armed'&&!bits)return
      this.phase='record'
      this.draft.keys.push(bits)
      this.cursor++
      const events=c.step({},input,true)
      if(this.cursor===MAX_TAKE)this.finish()
      return events
    }
    if(this.phase==='done'&&this.loop&&this.cursor&&this.after>=RECOVERY)this.play(true)
    if(this.phase==='play'&&this.saved){
      if(this.lead){this.lead--;return}
      const events=c.step(input,decodeInput(this.saved.keys[this.cursor++]),true)
      if(this.cursor===this.saved.keys.length){
        this.phase='done'
      }
      return events
    }
    if(this.phase==='done'){
      if(this.cursor)this.after++
      return c.step(input,{},true)
    }
    return c.step(input)
  }
}
