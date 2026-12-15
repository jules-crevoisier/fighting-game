import {cast} from './data'
import {move,type Action,type Combat,type CombatEvent,type Side} from './combat'
import {lessons} from './lessons'
import {trials} from './trials-book'

export type AdviceKey='range'|'jump'|'low'|'grabs'|'interrupt'|'parry'|'guard'|'blocked'|
  'projectiles'|'meter'|'super'|'combo'|'pressure'|'opening'|'pursuit'|'practice'
export interface Advice {
  key:AdviceKey
  hero:number
  rival:number
  /** Observation mesurée, puis un geste à essayer pendant l'exercice. */
  fact:string
  tip:string
  label:string
  /** Même convention que Setup. Une épreuve remplace la leçon. */
  lesson:number
  trial?:{index:number,tier:number}
}

const counters=()=>({
  /** Au début d'une attaque au sol. Les distances sont exprimées en mètres. */
  attempts:0,distanceSum:0,longestMiss:0,misses:0,missedKicks:0,
  /** Initiatives du joueur. */
  blocked:0,parried:0,launches:0,aerialHits:0,
  superHits:0,superBlocks:0,superParries:0,
  /** Impacts reçus et, parmi eux, premiers coups des séries adverses. */
  entries:0,jumps:0,lows:0,grabs:0,waves:0,interruptions:0,guardBreaks:0,
  jumpStarts:0,lowStarts:0,waveStarts:0
})
export type CoachStats=ReturnType<typeof counters>
type Attempt={action:Action,range:number,until:number}
const numberOf=(n:number,singular:string,plural:string)=>n+' '+(n===1?singular:plural)

/** Un observateur par duel. observe() ne lit que les champs publics au même
 * instant que les événements. Un écran Wi-Fi peut donc omettre toutes les
 * trames sans événement. Aucun enregistrement des entrées n'est nécessaire. */
export class Coach {
  private at=-1
  private pending?:Attempt
  private readonly counts=counters()
  get stats():Readonly<CoachStats>{return this.counts}
  constructor(readonly side:Side=0){}

  private miss(){
    const attempt=this.pending
    if(!attempt)return
    this.pending=undefined
    const s=this.counts
    s.misses++
    if(attempt.action==='kick')s.missedKicks++
    s.longestMiss=Math.max(s.longestMiss,attempt.range)
  }
  private start(c:Combat,action:Action){
    this.miss()
    if(action!=='jab'&&action!=='kick'&&action!=='uppercut'&&action!=='sweep')return
    const a=c.fighters[this.side],b=c.fighters[1-this.side]
    if(a.action!==action||!a.onGround||!b.onGround||
      b.action==='down'||b.action==='rise'||b.action==='backdash')return
    const m=move(a.id,action)!
    const range=Math.abs(b.x-a.x)
    this.counts.attempts++
    this.counts.distanceSum+=range
    // Compter une attaque partie hors de portée uniquement si sa trajectoire
    // entière, y compris le déplacement du bassin, ne suffisait pas au départ.
    // Ne jamais compter une frappe qui touche, est parée ou se fait interrompre.
    const reach=m.hits[0].reach*cast[a.id].scale+.32*cast[b.id].body+(m.stride?.[2]??0)
    if(range>reach+.02)this.pending={action,range,until:c.frame+m.duration}
  }
  observe(c:Combat,events:readonly CombatEvent[]){
    if(!events.length||c.mode==='training'||c.frame<=this.at)return
    this.at=c.frame
    const s=this.counts
    for(const e of events){
      const own=e.player===this.side
      if(e.type==='round'||e.type==='ko'){
        // Une tentative achevée peut être le dernier geste avant le gong.
        // Ne pas compter un coup que le verdict a interrompu en plein vol.
        if(this.pending&&c.frame>=this.pending.until)this.miss()
        this.pending=undefined
        continue
      }
      if(e.type==='swing'&&own){this.start(c,e.action);continue}
      if((e.type==='jump'||e.type==='dash')&&own){this.miss();continue}
      if(e.type==='parry'){
        // La parade désigne le défenseur. Un dégagement de saisie n'est
        // pas une frappe parée, même si les deux gestes partagent un son.
        if(!own&&e.action!=='throw'){
          if(e.action===this.pending?.action)this.pending=undefined
          s.parried++
          if(e.action==='super')s.superParries++
        }
        continue
      }
      if(e.type!=='hit'&&e.type!=='block'&&e.type!=='break')continue
      if(own){
        if(e.action===this.pending?.action)this.pending=undefined
        if(e.type!=='hit')s.blocked++
        else if(e.action==='uppercut')s.launches++
        else if(e.action==='airPunch'||e.action==='airKick'||e.variant==='air'&&c.fighters[e.player].onGround===false)s.aerialHits++
        if(e.action==='super'){
          if(e.type==='hit')s.superHits++
          else s.superBlocks++
        }
        continue
      }
      if(e.type==='break')s.guardBreaks++
      if(e.type!=='hit')continue
      if(e.counter){
        this.pending=undefined
        // La frappe d'Oni peut encaisser un contre sans s'interrompre.
        if(c.fighters[this.side].action!=='skill')s.interruptions++
      }
      // Une poursuite en plein vol n'est pas une nouvelle erreur de garde.
      // Le bilan compte toutes les touches. Leur priorité dépend du nombre
      // de vraies amorces de séries, même sur les quatre ondes d'Echo.
      const start=Number(e.combo===1)
      s.entries+=start
      const source=c.fighters[e.player]
      if(e.action==='skill'&&e.variant==='low'){
        // La glissade de Kiba frappe d'abord aux pieds, puis au buste.
        // L'aspiration de Smog se bloque aux deux hauteurs.
        if(source.id===3)s.grabs++
        else if(source.id===2||source.id===0&&e.y<.85){s.lows++;s.lowStarts+=start}
      }else if(e.action==='skill'&&e.variant==='air'){
        if(source.id===2){s.waves++;s.waveStarts+=start}
        else if(source.id===3&&source.onGround){s.lows++;s.lowStarts+=start}
        else {s.jumps++;s.jumpStarts+=start}
      }else if(e.action==='airPunch'||e.action==='airKick'){s.jumps++;s.jumpStarts+=start}
      else if(e.action==='throw')s.grabs++
      else if(e.action==='sweep'||e.action==='skill'&&source.id===3){s.lows++;s.lowStarts+=start}
      else if(move(source.id,e.action)?.hits[0].shot){s.waves++;s.waveStarts+=start}
    }
  }

  /** Aucun hasard ni état persistant. Le nombre de sceaux débloqués dirige
   * vers le prochain exercice pertinent, ou le troisième pour le refaire. */
  advice(c:Combat,seals:(index:number)=>number=()=>0):Advice|undefined{
    if(c.mode==='training'||c.phase!=='end'||c.winner===-1)return
    const hero=c.fighters[this.side].id,rival=c.fighters[1-this.side].id
    const s=this.counts,p=c.stats[this.side],lost=c.winner!==this.side
    const book=trials(hero)
    let selected:Advice|undefined,priority=-1
    const lesson=(score:number,key:AdviceKey,n:number,fact:string,tip:string)=>{
      if(score<=priority)return
      priority=score
      selected={hero,rival,key,fact,tip,label:lessons[n].name,lesson:n}
    }
    const challenge=(score:number,key:AdviceKey,index:number,fact:string)=>{
      if(score<=priority)return
      const t=book[index],tier=Math.max(0,Math.min(2,seals(index)|0))
      priority=score
      selected={hero,rival,key,fact,tip:t.tiers[tier].text,
        label:t.name+' '+['I','II','III'][tier],lesson:-1,trial:{index,tier}}
    }
    // Une situation répétée pèse plus qu'un incident isolé. Après une
    // défaite, privilégier les ouvertures qui ont laissé passer le rival.
    const threat=(count:number)=>Math.min(6,count)+(lost?6:1)
    if(s.guardBreaks)lesson(threat(2*s.guardBreaks)+2,'guard',8,
      numberOf(s.guardBreaks,'garde brisée','gardes brisées'),
      'Pare juste avant le choc pour restaurer ta garde.')
    if(s.grabs>=2)lesson(threat(s.grabs)+1,'grabs',4,
      numberOf(s.grabs,'saisie subie','saisies subies'),
      rival===3?'Saute pour éviter la prise, puis riposte avec Pied.':'Contre une prise normale, fais Avant + Pied au contact.')
    if(s.jumpStarts>=2)lesson(threat(s.jumpStarts)+1,'jump',5,
      numberOf(s.jumps,'attaque aérienne subie','attaques aériennes subies'),
      'Intercepte le saut avec Bas + Poing avant la frappe.')
    if(s.lowStarts>=2)lesson(threat(s.lowStarts)+1,'low',8,
      numberOf(s.lows,'attaque basse subie','attaques basses subies'),
      'Pour parer un coup bas, tiens Bas et presse Garde à l’impact.')
    if(s.waveStarts>=2)lesson(threat(s.waveStarts),'projectiles',7,
      numberOf(s.waves,'onde encaissée','ondes encaissées'),
      'Maintiens Garde. Attends la dernière onde avant de riposter.')
    if(s.interruptions>=2){
      const fact=numberOf(s.interruptions,'attaque interrompue','attaques interrompues')
      const score=threat(s.interruptions)-1
      if(hero!==2&&p.blocks+p.parries>0)challenge(score,'interrupt',2,fact)
      else lesson(score,'interrupt',7,fact,'Laisse passer la série en garde, puis riposte avec Poing.')
    }

    // Sur une garde, une saisie fonctionne aux deux hauteurs. Le détail
    // de la posture basse n'est pas transmis dans les instantanés Wi-Fi.
    if(s.misses>=2&&(lost||s.misses*4>=s.attempts)){
      const score=5+Math.min(6,s.misses)
      const fact=s.missedKicks===s.misses?s.misses+' coups de pied hors de portée':
        s.misses+' frappes hors de portée'
      if(hero!==3&&p.specials===0&&seals(0)===0)challenge(score,'range',0,fact)
      else lesson(score,'range',0,fact,'Réduis la distance avec Dash avant de frapper.')
    }
    if(s.parried>=2)lesson(6+Math.min(5,s.parried),'parry',4,
      s.parried+' frappes parées par le rival',
      'Change le rythme. Au contact, Avant + Pied bat la garde.')
    if(s.blocked>=3){
      const fact=s.blocked+' frappes bloquées par le rival'
      const score=4+Math.min(5,s.blocked*.65)
      if(hero===1||hero===3)challenge(score,'blocked',1,fact)
      else if(!p.throws)lesson(score,'blocked',4,fact,'Approche et fais Avant + Pied pour saisir la garde.')
      else lesson(score,'blocked',2,fact,'Bas + Pied passe sous une garde haute.')
    }
    if(p.supers>0&&!s.superHits){
      if(s.superBlocks||s.superParries)challenge(7,'super',3,'Super arrêté par la garde')
      else lesson(6,'super',9,'Super sans impact','Déclenche Super à portée, après un premier coup réussi.')
    }
    if(c.fighters[this.side].meter===100&&!p.supers)
      challenge(6,'meter',3,'Super prêt en fin de duel')
    if(!p.hits&&lost&&!s.blocked&&!s.parried)lesson(7,'opening',1,'Aucun coup direct réussi',
      'Rapproche-toi, puis maintiens Poing pour lancer la série.')
    if(p.hits&&p.maxCombo===1)lesson(5,'combo',1,'Aucune série de deux coups',
      'Maintiens Poing dès la première touche pour l’enchaînement.')
    if(p.hits&&p.specials===0)challenge(4,'pressure',0,'Aucun spécial déclenché')
    if(hero===2&&s.launches&&!s.aerialHits)challenge(7,'pursuit',2,
      numberOf(s.launches,'uppercut sans suite en vol','uppercuts sans suite en vol'))
    if(!selected&&p.maxCombo>=2){
      const fact='Meilleure série de '+p.maxCombo+' coups'
      // Mettre à profit un acquis avec une séquence voisine. Choisir en
      // priorité un sceau restant sur ce masque, sans fermer les autres.
      const preferred=hero===2&&s.aerialHits?1:p.parries&&hero!==2?2:p.supers?3:hero===0?1:0
      const order=[preferred,3,0,1,2]
      challenge(1,'practice',order.find(index=>seals(index)<3)??preferred,fact)
    }
    return selected
  }
}
