import type {Action,Combat,CombatEvent,Input} from './combat'
import {move} from './combat-moves'
import {selectTrial,type Gesture,type Route,type Tier,type Trial} from './trials-book'

export {trials,type Tier,type Trial} from './trials-book'
export type TrialStatus='play'|'demo'|'failed'|'shown'|'won'

const hands:Action[]=['jab','cross','hook']
const titles:Record<Gesture,string>={
  jab:'Poing',pair:'Maintiens Poing',triple:'Maintiens Poing',kick:'Pied',sweep:'Bas + Pied',
  upper:'Bas + Poing',throw:'Avant + Pied',airPunch:'Poing en vol',airKick:'Pied en vol',
  skill:'Spécial',double:'Spécial',absorb:'Spécial',super:'Super',
  dash:'Dash',evade:'Arrière + Dash',parry:'Garde',jump:'Haut',across:'Haut + Avant'
}
function count(g:Gesture,id:number){
  if(g==='triple')return 3
  if(g==='pair'||g==='double')return 2
  if(g==='super')return move(id,g)!.hits.length
  return 1
}
function action(g:Gesture,part:number):Action{
  switch(g){
    case 'pair':case 'triple':return hands[part]
    case 'upper':return 'uppercut'
    case 'double':case 'absorb':return 'skill'
    case 'across':return 'jump'
    case 'evade':return 'backdash'
    default:return g
  }
}
function command(k:Input){
  const arrow=k.left?'Gauche':k.right?'Droite':''
  const dir=k.down?'Bas':k.up?'Haut':''
  const button=k.super?'Super':k.skill?'Spécial':k.light?'Poing':k.heavy?'Pied':k.dash?'Dash':k.guard?'Garde':''
  return [dir,arrow,button].filter(Boolean).join(' + ')
}

/** Un sceau se joue entièrement dans le dojo. Le lecteur de démonstration
 * ne connaît que les gestes et l'état visible. Les événements de Combat
 * sont la seule source de validation, en démonstration comme en jeu. */
export class TrialRun {
  index=0
  tier=0
  trial!:Trial
  status:TrialStatus='play'
  progress=0
  tip=''
  keys:Input={}
  command=''
  /** Signal d'un seul pas. Zéro pendant tout le visionnage. */
  earned=0
  restarted=false

  private route!:Route
  private age=0
  private since=0
  private part=0
  private chain=0
  private striking=false
  private delay=0
  private cue=0
  private release=false
  private readonly id:number

  get goal():Tier{return this.route}
  private get gesture(){return this.route.gestures[this.progress]}
  private get prior(){return this.route.gestures[this.progress-1]}
  private get gap(){
    const [a,b]=this.combat.fighters
    return Math.abs(a.x-b.x)
  }

  constructor(private readonly combat:Combat,index:number,tier=0,demo=false){
    if(combat.mode!=='training')throw new Error('Les épreuves se jouent au hangar.')
    this.id=combat.fighters[0].id
    this.reset(index,tier,demo)
  }

  reset(index=this.index,tier=this.tier,demo=false){
    const {trial,route}=selectTrial(this.id,index,tier)
    this.index=index
    this.tier=tier
    this.trial=trial
    this.route=route
    this.status=demo?'demo':'play'
    this.earned=this.progress=this.part=this.age=this.since=this.chain=this.delay=this.cue=0
    this.striking=this.release=this.restarted=false
    this.keys={}
    this.command=''
    const c=this.combat
    c.resetTraining()
    c.dummy=route.dummy
    c.fighters[0].x=-route.gap/2
    c.fighters[1].x=route.gap/2
    this.tip=this.hint()
  }

  private hint(){
    const g=this.gesture
    if(this.release)return 'Relâche toutes les touches'
    if(this.part){
      const hits=this.part+' / '+count(g,this.id)
      return g==='pair'||g==='triple'?hits+' · Maintiens Poing':hits+' · Laisse finir le geste'
    }
    if(this.prior==='absorb')return 'Laisse la secousse partir'
    if(this.prior==='across'&&this.combat.fighters[0].facing===1)return 'Passe de l’autre côté'
    if(this.prior==='dash'&&g==='throw')return 'Saisis en fin de ruée'
    if(this.prior==='parry')return 'Riposte avant la reprise'
    if(this.id===1&&this.prior==='skill')return 'Super dès le premier choc'
    if(this.prior==='jab'&&g==='upper')return 'Relâche puis Bas + Poing'
    if(g==='airPunch'&&this.prior==='jump')return 'Poing dès le décollage'
    if(g==='airKick'&&this.prior!=='airPunch')return 'Pied dans la descente'
    if(g==='jump'&&this.prior==='upper')return 'Haut au contact de l’uppercut'
    if(g==='evade')return 'Arrière + Dash à l’approche'
    if(g==='parry')return 'Garde juste avant l’impact'
    if(g==='absorb')return 'Spécial avant son Poing'
    if(g==='dash'&&this.route.dummy==='attack')return 'Dash dès son approche'
    if(g==='double')return 'Un seul appui sur Spécial'
    if(g==='super'&&this.progress)return 'Super au dernier impact'
    if(g==='kick'&&this.prior==='dash')return 'Relâche Avant puis Pied'
    return titles[g]
  }

  /** Pilote par entrées humaines ordinaires. Le rythme s'adapte à la
   * vitesse de marche de la cible et aux arrêts sur image du moteur. */
  private demonstrate():Input{
    const [a,b]=this.combat.fighters
    const front=a.facing===1?'right':'left'
    const back=a.facing===1?'left':'right'
    const g=this.gesture
    if(this.age<24&&(this.route.dummy!=='attack'||!this.progress&&g==='dash'))return {}
    if(this.prior==='dash'&&a.action==='dash'&&this.gap>(g==='throw'?1.09:g==='absorb'?1.97:1.26))return {}
    if(this.prior==='evade'&&a.action==='backdash'&&a.age<12)return {}
    if(this.prior==='across'&&a.facing===1)return {right:true}
    switch(g){
      case 'parry':return b.action==='jab'&&b.age>=1?{guard:true}:{}
      case 'evade':return b.action==='jab'?{dash:true,[back]:true}:{}
      case 'dash':return {dash:true}
      case 'jump':return {up:true}
      case 'across':return {up:true,[front]:true}
      case 'jab':case 'triple':case 'pair':case 'airPunch':return {light:true}
      case 'upper':return this.prior==='jab'&&!this.keys.down?{down:true}:{down:true,light:true}
      case 'throw':return {heavy:a.onGround&&this.gap<1.09,[front]:true}
      case 'kick':return {heavy:true}
      case 'sweep':return {down:true,heavy:true}
      case 'airKick':return this.prior==='airPunch'||a.vy<0&&a.y<=1.55?{heavy:true}:{}
      // L'adversaire avance encore pendant l'armement. Son Poing doit
      // atteindre l'armure avant la secousse et avant le direct suivant.
      case 'absorb':return this.gap<=1.97?{skill:true}:{}
      case 'skill':case 'double':return this.prior==='absorb'?{}:{skill:true}
      case 'super':return {super:true}
    }
  }

  private fail(reason:string){
    this.status='failed'
    this.delay=75
    this.tip=reason
    this.combat.dummy='idle'
  }
  private advance(){
    this.striking=false
    this.since=0
    if(++this.part<count(this.gesture,this.id))return
    this.part=0
    this.progress++
    if(this.progress<this.route.gestures.length)return
    if(this.status==='demo'){
      this.status='shown'
      this.tip='À toi de jouer'
      this.delay=60
      this.combat.dummy='idle'
    }else{
      this.status='won'
      this.tip='Sceau obtenu'
      this.earned=this.tier+1
    }
  }

  private observe(e:CombatEvent){
    const g=this.gesture,expected=action(g,this.part)
    const [a]=this.combat.fighters
    if(e.player===1){
      if(e.type==='hit'){
        // Le blindage a absorbé le coup si la préparation continue.
        if(g==='absorb'&&a.action==='skill'&&e.counter)return this.advance()
        return this.fail(g==='absorb'?'Spécial trop tard':'Coup encaissé')
      }
      if(e.type==='block'||e.type==='break')return this.fail(g==='parry'?'Garde trop tôt':'Attaque adverse bloquée')
      return
    }
    if(e.type==='parry'){
      if(g==='parry')return this.advance()
      return this.fail('Parade imprévue')
    }
    if(e.type==='dash'||e.type==='jump'){
      if(e.action!==expected)return this.fail('Geste attendu · '+titles[g])
      if(g==='evade'&&this.gap>1.72)return this.fail('Attends son approche')
      if(g==='across'&&a.vx<=0)return this.fail('Saute vers l’avant')
      if(g==='jump'&&!this.progress&&a.vx)return this.fail('Saute droit vers le haut')
      return this.advance()
    }
    if(e.type==='land'){
      if(g==='airKick'||g==='airPunch')return this.fail('Frappe avant de te poser')
      if(this.prior==='across'&&a.facing!==-1)return this.fail('Saute de l’autre côté')
      return
    }
    if(e.type==='swing'){
      if(this.route.range&&this.gap<this.route.range)return this.fail('Reste à distance')
      if(e.action==='throw'&&expected==='kick')return this.fail('Relâche Avant avant Pied')
      if(e.action==='kick'&&expected==='throw')return this.fail('Plus près · Avant + Pied')
      if(this.striking||e.action!==expected)return this.fail('Geste attendu · '+titles[g])
      if(this.prior==='across'&&a.facing!==-1)return this.fail('Passe derrière avant de frapper')
      this.striking=true
      return
    }
    if(e.type!=='hit'&&e.type!=='block'&&e.type!=='break')return
    if(e.action!==expected){
      if(this.id===1&&g==='super'&&e.action==='skill')return this.fail('Super avant le crochet')
      return this.fail('Série interrompue')
    }
    if(g==='absorb')return this.fail('Laisse-le frapper en premier')
    const guard=this.route.dummy==='guard'&&e.action!=='throw'&&!(this.id===3&&e.action==='skill')
    if(guard){
      if(e.type==='hit')return this.fail('Fais bloquer le coup')
      if(this.route.breakGuard&&g==='double'&&this.part===1&&e.type!=='break'){
        return this.fail('Garde intacte · plus vite')
      }
    }else{
      if(e.type!=='hit')return this.fail('Garde reprise · plus vite')
      if(e.combo!==++this.chain)return this.fail('Série interrompue')
    }
    this.advance()
  }

  private check(){
    const [a,b]=this.combat.fighters
    if(this.striking&&a.action!==action(this.gesture,this.part)&&
      !this.combat.projectiles.some(p=>p.owner===0))return this.fail('Hors de portée')
    if(this.prior==='parry'&&!this.part&&b.action!=='stun')return this.fail('Riposte trop tard')
    if(this.chain&&b.action!=='hit'&&b.action!=='launch')return this.fail('Série interrompue')
    if(this.progress&&this.since>72)return this.fail('Enchaîne sans attendre')
    if(this.part&&this.since>30)return this.fail('Série interrompue')
    this.tip=this.hint()
  }

  /** Remplace un pas du dojo. Le code appelant garde la main sur le son,
   * les effets, l'affichage, les récompenses et la pause. */
  step(input:Input={}):CombatEvent[]{
    this.earned=0
    this.restarted=false
    if(this.delay>0&&--this.delay===0){
      this.reset()
      this.release=Object.values(input).some(Boolean)
      this.restarted=true
    }
    if(this.release&&!Object.values(input).some(Boolean))this.release=false
    if(this.status==='demo')this.keys=this.demonstrate()
    else if(this.status==='failed'||this.status==='shown'||this.release)this.keys={}
    else this.keys={...input}
    // Un saut ou un dash peut tenir sur un seul pas. Garder la légende
    // quelques images même si l'écran affiche seulement 20 images/s.
    const k=this.keys
    if(this.status==='demo'&&this.cue>0&&!k.up&&!k.dash&&!k.guard&&!k.light&&!k.heavy&&!k.skill&&!k.super)this.cue--
    else{
      this.command=command(k)
      this.cue=10
    }
    this.age++
    if(!this.combat.freeze)this.since++
    const events=this.combat.step(this.keys)
    if(this.status==='play'||this.status==='demo'){
      for(const e of events){
        this.observe(e)
        if(this.status!=='play'&&this.status!=='demo')break
      }
      if(this.status==='play'||this.status==='demo')this.check()
    }
    return events
  }
}
