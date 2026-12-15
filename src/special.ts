import {cast} from './data'
import {clamp,HZ,type Body} from './circuit'

export const launchCancel=(b:Body)=>b.action==='uppercut'||
  b.variant==='low'&&(b.id===0&&!!(b.hitMask&2)||b.id===3&&!!b.hitMask)
export const siphon=(b:Body)=>b.id===1&&b.variant==='low'&&b.contact==='hit'
export const dart=(b:Body)=>b.id===0&&b.variant==='air'&&b.contact==='hit'

export function jumpSpecial(b:Body){
  const facing=b.facing
  // Les quatre attaques gardent l'impulsion du saut au décollage.
  // Le temps de suspension empêche une attaque à ras du sol de disparaître
  // avant sa première image active.
  if(b.id===0){
    b.vx=b.vx*.33+facing*.84
    b.vy=clamp(b.vy*.19,1.03,1.72)
  }else if(b.id===1){
    b.vx=-.68*facing
    b.vy=1.28
  }else if(b.id===2){
    b.vx=b.vx*.37
    b.vy=clamp(b.vy*.33,1.38,2.54)
  }else{
    b.vx*=.51
    b.vy=1.55
  }
}

export function airImpulse(b:Body,front:number){
  const t=b.age,s=b.facing
  if(b.id===0){
    if(t===4){
      b.vx=s*9.44
      b.vy=-6.45
    }
    if(t>4&&!b.connected)b.vx*=.969
  }else if(b.id===1){
    if(t>=4&&t<=12){
      b.vy=-.42
      b.vx=s*(b.connected?1.85:11.94)
    }
    if(t>12)b.vx*=.83
  }else if(b.id===2){
    if(t===6){
      b.vx=s*-3.67
      b.vy=3.18
    }
    if(t>6)b.vx*=.967
  }else{
    if(t>0&&t<6)b.vx*=.81
    if(t===6){
      b.vy=-13.37
      b.vx=b.movement*2.22
    }
    // La phase au sol ne commence qu'à la réception effective.
    if(t>=15)b.age=14
  }
  if(b.id<=1&&b.vx*s>0&&front>0&&front<1.25){
    const gap=.53*cast[b.id].body+.38
    b.vx=s*Math.min(Math.max(0,front-gap)*HZ,Math.abs(b.vx))
  }
}
