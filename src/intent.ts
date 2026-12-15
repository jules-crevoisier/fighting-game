import {activeMove} from './combat-moves'
import {canEscape,trapped} from './defense'
import {aerial,neutral,axis,HZ,GRAVITY,type Body,type Input,type Command} from './circuit'

/** Fenêtre en pas actifs. Le gel d'impact n'en consomme aucun. */
export const BUFFER=9
export const dashCost=25
const floorButtons=['up','dash','super','skill','heavy','light'] as const
const airButtons=['dash','super','skill','heavy','light'] as const
export const sweepable=(b:Body)=>neutral(b.action)||aerial(b.action)
export const guardable=(b:Body)=>sweepable(b)||b.action==='dash'||
  b.action==='backdash'&&b.age>=5||b.action==='parry'
export const atImpact=(b:Body)=>b.connected&&b.age>(activeMove(b)?.hits[0].from??Infinity)
export const extendable=(b:Body)=>b.onGround&&!b.extension&&b.contact==='hit'&&atImpact(b)&&
  b.action!=='throw'&&b.action!=='super'&&b.meter>=dashCost

// Pendant l'alternance de deux touches, la dernière direction l'emporte.
// Relâcher celle-ci rétablit l'autre sans attendre un nouvel appui.
function horizontal(input:Input,b:Body){
  if(!input.left||!input.right)return axis(input)
  if(!b.last.left&&!b.last.right)return 0
  if(!b.last.right)return 1
  if(!b.last.left)return -1
  return b.movement
}

// À la descente d'un saut normal, compter les pas jusqu'au sol avec la
// même intégration discrète que la simulation. Les ruées aériennes et les
// techniques spéciales utilisent leur propre gravité et restent prioritaires.
function nearLanding(b:Body){
  return aerial(b.action)&&b.vy<0&&
    b.y*HZ+BUFFER*b.vy-GRAVITY/HZ*BUFFER*(BUFFER+1)/2<=0
}

export function readIntent(b:Body,input:Input,frame:number,canParry:boolean,rules:number){
  const prev=b.last,dir=horizontal(input,b)
  b.movement=dir
  // Une touche enfoncée après la chute et conservée jusqu'au relevé
  // exprime une riposte. Un simple tap reste soumis au délai ordinaire.
  const recovering=b.action==='down'||b.action==='rise'||b.action==='launch'
  const held=b.queue.find(c=>c.wake)
  if(held){
    if(!input[held.key]){
      held.wake=false
      if(frame-held.stamp!>BUFFER)b.queue.splice(b.queue.indexOf(held),1)
    }else{
      if(recovering)held.remaining=Math.max(held.remaining,2)
      held.dir=dir
      held.low=!!input.down
    }
  }
  const queue=(key:Command['key'],tap=false)=>{
    // On garde deux frappes successives distinctes, même si les deux
    // transitions tombent dans le même arrêt d'image.
    const wake=recovering&&key!=='dash'
    if(wake)b.queue=b.queue.filter(c=>!c.wake)
    const hold=key==='light'&&!input.down
    const front=b.queue.findIndex(c=>c.key===key)
    if(front!==-1&&(!hold||b.queue.filter(c=>c.key===key).length>=2))
      b.queue.splice(front,1)
    if(b.queue.length>=5)b.queue.shift()
    b.queue.push({key,dir,low:!!input.down,remaining:BUFFER+1,stamp:frame,tap,wake})
  }

  if(input.guard&&!prev.guard){
    b.guardIntent=4
    if(!input.dash)b.queue=b.queue.filter(c=>c.key==='dash'&&!c.tap&&frame-c.stamp!<2)
    if(!b.parryDelay&&canParry&&guardable(b)){
      b.parryTime=4
      b.parryDelay=21
    }
  }

  // Les commandes de déplacement sont lues avant l'attaque qu'elles
  // modifient. Saut + Poing peut donc bien donner un poing aérien.
  const grounded=b.onGround||b.action==='launch'
  const repeatJump=rules>=4&&!grounded&&!!input.up&&!prev.up&&nearLanding(b)
  for(const key of grounded||repeatJump?floorButtons:airButtons){
    if(!input[key]||prev[key])continue
    // Une tentative de sortie trop tardive ne doit pas produire une ruée
    // involontaire au premier pas libre, en particulier face à un super.
    if(key==='dash'&&input.guard&&trapped(b)&&!canEscape(b))continue
    // Quand la garde était déjà tenue, mémoriser aussi la combinaison
    // complète au cas où les deux touches sont relâchées pendant le gel.
    if(key==='dash'&&input.guard&&canEscape(b))b.guardIntent=4
    if(key==='super'&&b.meter<100&&!b.connected&&!activeMove(b))continue
    if(key==='up'&&input.down&&!prev.down)continue
    let follow=false
    if(key==='super'||key==='skill'||key==='heavy'){
      // En approche ou pendant une poursuite, le poing déjà demandé
      // amorce la série. Préserver cet appui lorsque le doigt passe au
      // pied ou au spécial, même si les deux tombent dans le même gel.
      if(rules>=5&&key!=='super'&&!input.down&&(
        b.action==='dash'||aerial(b.action)||b.queue.some(c=>c.key==='up'||c.key==='dash')
      )){
        const first=b.queue.find(c=>c.key==='light'&&!c.low&&!c.wake)
        if(first){
          follow=true
          b.queue=b.queue.filter(c=>c.key!=='light'||c===first)
        }
      }
      // Au sol une commande volontaire remplace toujours le poing en rafale.
      if(!follow&&(key!=='heavy'||!input.light))b.queue=b.queue.filter(c=>c.key!=='light')
    }
    queue(key)
    if(follow)b.queue[b.queue.length-1].afterLight=true
    // Haut + frappe juste avant le sol bénéficie du même délai que la
    // commande simultanée au sol. Le saut occupe le premier pas libre.
    if(repeatJump&&key!=='up'&&b.queue.some(c=>c.key==='up'&&c.stamp===frame))
      b.queue[b.queue.length-1].remaining++
  }
  const automatic=!input.dash&&!input.down&&!input.guard&&!input.up&&neutral(b.action)&&!(input.left&&input.right)
  if(input.left&&!prev.left){
    const elapsed=frame-b.lastLeft
    b.lastRight=-99
    if(automatic&&elapsed>0&&elapsed<=10){queue('dash',true);b.lastLeft=-99}
    else b.lastLeft=frame
  }
  if(input.right&&!prev.right){
    const elapsed=frame-b.lastRight
    b.lastLeft=-99
    if(automatic&&elapsed>0&&elapsed<=10){queue('dash',true);b.lastRight=-99}
    else b.lastRight=frame
  }
  if(input.dash&&!prev.dash||input.left&&input.right)b.lastLeft=b.lastRight=-99
  if((b.action==='down'||b.action==='launch')&&dir)b.wakeDirection=dir
  b.last={...input}
}

/** Évite qu'un appui trop anticipé sur J pendant une ruée déclenche
 * tout de suite la frappe à vide. Aucune téléportation vers la cible. */
export function runIn(b:Body,foe:Body,c:Command){
  if(b.action!=='dash'||b.age>=5||c.low||c.key!=='light'||b.airborneDash)return false
  return (foe.x-b.x)*b.facing>1.91
}
