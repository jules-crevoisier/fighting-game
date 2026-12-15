import type {CombatOptions} from './combat'
import {Recording,addStats,isHero,isReplay,type CareerMode,type Finish} from './career-replay'
import {Store,cleanName,freshDay,localDay,HISTORY_LIMIT,REPLAY_LIMIT,type CareerStorage,type ReplaceResult,type State} from './career-store'
import {achievements,dailyGoals,type Goal} from './career-goals'
import {profileCode,readProfile} from './career-code'
export {Recording,playback,playbackOptions,type CareerMode,type Match,type Replay,type Reward} from './career-replay'
export type {Profile,Hero,CareerStorage} from './career-store'

import {isSkin,owns,prices,price} from './dyes'
import {chapterStages,ladder} from './routes'

type Slot={index:number,chapter:number}
const indexOfRun=(level:number,rounds:number)=>level*2+rounds-1
export const SKIN_PRICE=prices[1]
export type {Goal} from './career-goals'
export interface Rank { level:number; current:number; next:number }

function progress(xp:number,base:number,step:number):Rank {
  // Seuils en progression arithmétique. Aucun plafond imposé au joueur.
  const a=2*base-step
  const completed=Math.floor((Math.sqrt(a*a+8*step*xp)-a)/(2*step))
  return {level:completed+1,current:xp-completed*(a+completed*step)/2,next:base+completed*step}
}
function summary(s:State){
  const p=s.profile
  const bits=(m=0)=>{let n=0;for(;m;m>>>=1)n+=m&1;return n}
  const colors=p.heroes.reduce((n,h)=>n+Number(h.unlocked)+bits(h.extras),0)
  const seals=p.heroes.reduce((n,h)=>n+[0,2,4,6].reduce((v,k)=>v+((h.seals??0)>>k&3),0),0)
  const hero=p.heroes.reduce((top,h,i)=>h.xp>p.heroes[top].xp?i:top,0)
  return {name:p.name,level:progress(p.xp,240,40).level,xp:p.xp,coins:p.coins,matches:p.matches,wins:p.wins,
    hero,skin:p.heroes[hero].skin,colors,seals,lessons:bits(s.lessons),tours:p.arcadeWins,
    achievements:s.claimed.length,today:s.today.claimed.length}
}
export type ProfileSummary=ReturnType<typeof summary>

/** Progression d'un seul titulaire, quel que soit son côté dans un duel Wi-Fi. */
export const SEAL_CREDITS=25,SEAL_XP=40
export class Career {
  private store:Store
  constructor(storage?:CareerStorage|null,private now:()=>number=Date.now){
    this.store=new Store(storage,now())
    this.renew()
  }
  get profile(){return this.store.state.profile}
  get lessons(){return this.store.lessons}
  learn(index:number){this.refresh();return this.store.learn(index)}
  get rescueCode(){return this.store.state.rescue}
  get summary(){return summary({...this.store.state,lessons:this.lessons})}
  exportCode(){
    this.refresh()
    return profileCode(this.store.transferable())
  }
  /** L'aperçu ne donne pas accès à l'état qui sera écrit. Un autre
   * enregistrement ou le passage à minuit invalide la confirmation. */
  previewCode(code:string){
    const previous=this.exportCode(),current=this.store.state
    const revision=current.revision
    const next=readProfile(code),day=current.today.day,expired=next.today.day!==day
    if(expired)next.today=freshDay(day)
    const same=profileCode(next)===previous
    const confirm=():ReplaceResult=>{
      this.refresh()
      if(this.store.state!==current||current.revision!==revision||current.today.day!==day)return 'conflict'
      try{if(this.exportCode()!==previous)return 'conflict'}catch{return 'conflict'}
      if(same)return 'same'
      return this.store.replace(next,previous)
    }
    return {before:summary(current),after:summary(next),expired,same,confirm}
  }
  get saved(){return this.store.saved}
  /** Les films ou les entrées les plus anciennes n'ont pas tous tenu sur le disque. */
  get limited(){return this.store.limited}
  get rank(){return this.priorRank(0)}
  priorRank(gain:number){return progress(Math.max(0,this.profile.xp-gain),240,40)}
  mastery(heroId:number){
    return progress(this.profile.heroes[heroId]?.xp??0,200,50)
  }
  /** Une progression indépendante pour chaque masque, difficulté et format. */
  checkpoint(heroId:number,level:number,rounds:number){
    return this.profile.heroes[heroId]?.tower?.next[indexOfRun(level,rounds)]??0
  }
  cleared(heroId:number,level:number,rounds?:number){
    const mask=this.profile.heroes[heroId]?.tower?.cleared??0
    return !!(mask&(rounds===undefined?3<<(level*2):1<<indexOfRun(level,rounds)))
  }
  /** Deux bits par épreuve, de zéro à trois sceaux. Les anciens profils commencent à zéro. */
  seal(heroId:number,index:number){
    if(!isHero(heroId)||!Number.isInteger(index)||index<0||index>=4)return 0
    return ((this.profile.heroes[heroId].seals??0)>>(2*index))&3
  }
  badges(heroId:number){
    return this.seal(heroId,0)+this.seal(heroId,1)+this.seal(heroId,2)+this.seal(heroId,3)
  }
  /** Un niveau supérieur inclut les sceaux manquants, sans payer à nouveau les acquis. */
  prove(heroId:number,index:number,count:number){
    if(!isHero(heroId)||!Number.isInteger(index)||index<0||index>=4||!Number.isInteger(count)||count<=0||count>3)return 0
    this.refresh()
    const delta=count-this.seal(heroId,index)
    if(delta<=0)return 0
    const p=this.profile,h=p.heroes[heroId]
    h.seals=((h.seals??0)&~(3<<(2*index)))|(count<<(2*index))
    h.xp+=delta*SEAL_XP
    p.xp+=delta*SEAL_XP
    p.coins+=delta*SEAL_CREDITS
    this.store.save()
    return delta
  }
  rename(name:string){
    this.refresh()
    const clean=cleanName(name)
    if(!clean)return false
    this.profile.name=clean
    this.store.save()
    return true
  }
  /** Le premier coloris acheté reste dans l'ancien champ de sauvegarde. */
  unlock(heroId:number,skin=1){
    this.refresh()
    const p=this.profile
    if(!isHero(heroId)||!isSkin(skin)||skin===0)return false
    const hero=p.heroes[heroId]
    if(owns(hero,skin)||p.coins<price(skin))return false
    p.coins-=price(skin)
    if(skin===1)hero.unlocked=true
    else hero.extras=(hero.extras??0)|(skin===2?1:2)
    this.store.save()
    return true
  }
  equip(heroId:number,skin:number){
    this.refresh()
    if(!isHero(heroId)||!isSkin(skin))return false
    const hero=this.profile.heroes[heroId]
    if(!owns(hero,skin))return false
    hero.skin=skin
    this.store.save()
    return true
  }

  private renew(){
    const today=localDay(this.now())
    if(this.store.state.today.day!==today)this.store.state.today=freshDay(today)
  }
  /** À appeler si le même profil est également utilisé dans un autre onglet. */
  refresh(){
    this.store.refresh()
    this.renew()
  }
  get daily():Goal[]{this.renew();return dailyGoals(this.store.state.today)}
  get achievements():Goal[]{return achievements(this.profile,this.store.state.claimed)}
  claim(id:string) {
    this.refresh()
    const entry=[...this.daily,...this.achievements].find(goal=>goal.id===id)
    if(!entry?.ready)return false
    const s=this.store.state
    const claimed=id.startsWith('d-')?s.today.claimed:s.claimed
    claimed.push(id)
    s.profile.coins+=entry.coins
    s.profile.xp+=entry.xp
    this.store.save()
    return true
  }

  begin(mode:CareerMode,options:CombatOptions,stage:number,skins:readonly number[]=[0,0],chapter?:number){
    const index=indexOfRun(options.difficulty??1,options.wins??2)
    const run=mode==='arcade'&&chapter!==undefined&&isHero(options.p1)
      &&chapterStages[chapter]===stage&&ladder(options.p1)[chapter]===options.p2&&index>=0&&index<6?{index,chapter}:undefined
    return new Recording(mode,options,stage,skins,(m,f,r)=>this.complete(run,m,f,r))
  }
  private complete(run:Slot|undefined,...args:Parameters<Finish>){
    const [summary,final,encode]=args
    this.refresh()
    const p=this.profile,d=this.store.state.today,h=p.heroes[summary.hero]
    const before=this.rank.level,mastery=this.mastery(summary.hero).level
    const {won,stats}=summary,cleared=won&&final
    const xp=80+(won?95:0)+Math.min(40,stats.maxCombo*5)+(cleared?180:0)
    const coins=95+(won?105:0)+(cleared?275:0)
    const at=this.now(),base=at.toString(36)+'-'+(p.matches+1).toString(36)
    // Après un transfert, le compteur vient du profil entrant alors que les
    // entrées locales et leurs films conservent leurs identifiants.
    let id=base,k=0
    while(p.history.some(m=>m.id===id)||p.replays.some(m=>m.id===id))id=base+'-'+(++k).toString(36)
    const match={...summary,id,at}
    for(const entry of [p,d,h]){
      entry.matches++
      if(won)entry.wins++
      addStats(entry.stats,stats)
    }
    p.streak=won?p.streak+1:0
    p.bestStreak=Math.max(p.bestStreak,p.streak)
    if(cleared)p.arcadeWins++
    if(won&&run){
      // L'enregistrement de la manche et du relais forme une seule sauvegarde.
      const t=h.tower??={cleared:0,next:[0,0,0,0,0,0]}
      if(cleared&&run.chapter===2){
        t.cleared|=1<<run.index
        t.next[run.index]=0
      }else if(!final&&run.chapter<2){
        t.next[run.index]=Math.max(t.next[run.index],run.chapter+1)
      }
    }
    p.xp+=xp
    p.coins+=coins
    h.xp+=xp
    d.used|=1<<summary.hero
    p.history.unshift(match)
    if(p.history.length>HISTORY_LIMIT)p.history.length=HISTORY_LIMIT
    let changed=false
    if(encode){
      try{
        const replay=encode(match)
        if(isReplay(replay)){
          p.replays.unshift(replay)
          if(p.replays.length>REPLAY_LIMIT)p.replays.length=REPLAY_LIMIT
          changed=true
        }
      }catch{ /* Une capture illisible ne supprime pas le résultat du duel. */ }
    }
    this.store.save(changed)
    return {xp,coins,won,levelUp:this.rank.level>before,masteryUp:this.mastery(summary.hero).level>mastery}
  }
}
