import {HZ,move,type FighterState} from './combat'

export type FacePhase='display'|'intro'|'fight'|'result'
export type Expression=[emission:number,open:number,jaw:number,reticle:number]

const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))
function ramp(t:number,start:number,end:number){
  const u=clamp((t-start)/(end-start),0,1)
  return u*u*(3-2*u)
}
function pulse(t:number,start:number,peak:number,end:number){
  return ramp(t,start,peak)*(1-ramp(t,peak,end))
}

/**
 * Les quatre composantes du masque, dans l'ordre du vec4 du matériau.
 * x multiplie l'émission lumineuse, y règle l'ouverture des yeux (1 au repos),
 * z ouvre la mâchoire d'Oni, w oriente le réticule d'Echo en radians.
 * t est l'horloge de pose en secondes, age le numéro d'image du geste.
 * Aucun état du rendu n'est conservé, y compris au ralenti et en relecture.
 */
export function expression(id:number,t:number,f?:Readonly<FighterState>,
  phase:FacePhase=f?'fight':'display',age=f?.age??t*HZ,round=1,reduced=false):Expression{
  const beat=t*[3.35,2.38,4.96,2.59][id]+id
  const breath=Math.cos(beat),drift=Math.sin(beat*.47-.36)
  let emission=1+breath*[.023,.047,.021,.033][id]
  let open=.99+.017*drift
  let jaw=.041+.022*breath
  let reticle=.092*drift

  if(phase==='display'||phase==='result'){
    // Même geste d'accent que la pose du vestiaire, sans rotation continue.
    const accent=Math.max(0,Math.cos(2*Math.PI*(t/(5.17+.52*id)-.37)))**6
    emission+=accent*[.16,.128,.18,.145][id]
    open-=accent*[.194,.08,.102,.164][id]
    jaw+=.143*accent
    reticle+=.198*Math.sin(t*.89)+.686*accent
    if(phase==='result'){
      const lost=f?.action==='ko'
      emission+=lost?-.126:.074
      open+=lost?-.142:.038
      jaw+=lost?0:.082
    }
  }else if(phase==='intro'){
    // Les saluts de reprise sont plus courts et se concluent dès l'image 46.
    const first=round===1
    const cue=first?[25,23,16,21][id]:15
    const finish=first?[38,47,32,49][id]:26
    const focus=pulse(age,0,cue,finish)
    const reveal=pulse(age,cue-4,finish,first?60:46)
    emission+=.065*focus+[.243,.209,.28,.266][id]*reveal
    open-=.223*focus-.087*reveal
    jaw+=.116*focus+.338*reveal
    reticle+=-.413*focus+1.031*reveal
  }else if(f){
    const {action,duration}=f
    const attack=move(id,action)
    if(attack){
      // Une seule montée puis une seule retombée, même pour les quatre ondes
      // d'Echo. Le regard se resserre avant la première image active.
      const first=attack.hits[0],last=attack.hits[attack.hits.length-1]
      const prime=ramp(age,0,Math.max(first.from-2,2))
      const strike=ramp(age,Math.max(0,first.from-8),first.from)
      const finish=first===last?1:ramp(age,first.from,last.from)
      const release=1-ramp(age,last.to,attack.duration-1)
      const force=strike*(.74+.26*finish)*release
      const focus=prime*(1-strike)*release
      const superMove=action==='super',special=action==='skill'
      const small=action==='jab'||action==='cross'||action==='airPunch'
      const gain=superMove?.598:special?.384:small?.139:.216
      emission+=gain*(.24*focus+force)
      open-=focus*[.371,.197,.231,.318][id]+force*[.187,.107,.079,.12][id]
      jaw+=.071*focus+force*(superMove?.94:special?.731:small?.236:.427)
      const track=superMove||special?ramp(age,1,last.from)*release:force
      reticle+=(superMove||special?-.246:-.138)*focus
        +track*(superMove?1.284:special?.891:small?.246:.381)
    }else switch(action){
      case 'idle':{
        // Les quatre gestes d'attente partagent leurs repères avec motions.ts.
        const n=age%[211,283,178,256][id]
        const focus=pulse(n,[20,23,13,25][id],[33,42,28,45][id],[48,67,44,69][id])
        const accent=pulse(n,[33,42,28,45][id],[51,67,44,69][id],[70,94,61,90][id])
        emission+=.048*focus+.129*accent
        open-=.169*focus-.061*accent
        jaw+=.136*focus+.199*accent
        reticle+=-.388*focus+.583*accent
        break
      }
      case 'walk':case 'back':case 'crouch':{
        const k=ramp(age,0,7)
        const forward=action==='walk'
        emission+=(forward?.039:-.024)*k
        open-=(action==='crouch'?.174:.087)*k
        reticle+=(forward?.226:-.195)*k
        break
      }
      case 'guard':case 'lowGuard':{
        const brace=pulse(age,-2,4,14),hold=ramp(age,0,7)
        emission+=.093*brace+.028*hold
        open-=.206*brace+.152*hold
        jaw-=.018*hold
        reticle-=.32*hold
        break
      }
      case 'dash':case 'backdash':{
        const rush=action==='dash'
        const k=pulse(age,0,rush?5:6,rush?12:14)
        emission+=k*(rush?.18:.089)
        open-=k*(rush?.278:.174)
        jaw+=.087*k
        reticle+=(rush?.627:-.544)*k
        break
      }
      case 'jump':case 'fall':{
        // La vitesse verticale reste continue au changement saut/descente.
        const top=clamp(1-Math.abs(f.vy)/9.12,0,1)
        emission+=.076*top
        open+=.102*top
        reticle+=.429*top
        break
      }
      case 'parry':case 'block':case 'hit':case 'stun':{
        const deflect=action==='parry',stunned=action==='stun'
        const end=Math.max(6,duration-1),peak=stunned?7:Math.min(4,end*.45)
        const k=pulse(age,-2,peak,end)
        emission+=k*(deflect?.31:action==='block'?.107:stunned?-.282:-.15)
        open-=k*(deflect?.234:action==='block'?.324:stunned?.628:.557)
        jaw+=k*(deflect?.144:stunned?.327:.206)
        reticle+=k*(deflect?.754:stunned?-.842:-.391)
        break
      }
      case 'launch':case 'down':case 'rise':{
        const weight=action==='launch'?ramp(age,-2,5):action==='rise'?1-ramp(age,1,12):1
        emission-=.214*weight
        open-=.468*weight
        jaw+=.203*weight
        reticle-=.515*weight
        break
      }
      case 'ko':{
        const fade=ramp(age,0,27)
        emission=emission*(1-fade)+.511*fade
        open=open*(1-fade)+.184*fade
        jaw=jaw*(1-fade)+.102*fade+.217*pulse(age,0,7,23)
        reticle=reticle*(1-fade)-.564*fade
        break
      }
      case 'win':{
        const k=pulse(age,[18,22,17,27][id],[32,38,34,49][id],[69,71,64,78][id])
        emission+=.239*k+.057*ramp(age,12,35)
        open+=.116*k
        jaw+=.843*k
        reticle+=1.068*k
        break
      }
    }
  }
  emission=clamp(emission,.48,1.65)
  open=clamp(open,.18,1.16)
  jaw=id===3?clamp(jaw,0,1):0
  reticle=id===2?clamp(reticle,-1.4,1.4):0
  if(reduced)return [1+(emission-1)*.19,1+(open-1)*.34,jaw*.32,reticle*.13]
  return [emission,open,jaw,reticle]
}
