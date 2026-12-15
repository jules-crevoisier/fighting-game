import * as T from 'three'
import {Batch,Shine,cos,sin,tau,sides,type P} from './stage-kit'
import {rise,type Relay} from './stage-relay'

type Mesh=T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
const white='#fffbea',ink='#211b42'
function layer(root:T.Object3D,name:string){
  const g=new T.Group()
  g.name=name
  g.visible=false
  root.add(g)
  return g
}
function fade(m:Mesh,power:number){
  m.visible=power>.003
  m.material.opacity=power
}
function horizontal(g:Batch,x:number,y:number,z:number,r:number,w:number,color:string){
  for(let i=0;i<36;i++){
    const a=i/36*tau,b=(i+1)/36*tau
    const p=(angle:number,k:number):P=>[x+k*cos(angle),y,z+k*sin(angle)]
    g.quad(p(a,r),p(b,r),p(b,r-w),p(a,r-w),color)
  }
}
type FloorLamp={x:number,power:number}
/** Épilogue du Mât. Les ondes sont enfants de la parabole articulée.
 * La source suit donc son foyer lors du mouvement de l'antenne. */
export function broadcast(relay:Relay,root:T.Group,dish:Mesh,focus:number,receivers:P[]){
  relay.at(cue=>{
    const source=layer(dish,'Émetteur'),tower=layer(root,'Fréquence publique')
    const beacon=new Batch(),shine=new Shine()
    const u=focus+.191
    beacon.circle(0,0,u,.138,cue.color,18)
    beacon.circle(0,0,u+.003,.078,white,18)
    shine.add(0,0,u+.021,1.81,1.79,cue.color)
    shine.add(0,0,u+.027,2.447,.127,cue.light)
    beacon.build(source,'Foyer')
    shine.bake(source)
    const rings:Mesh[]=[]
    for(let i=0;i<3;i++){
      const bands=new Batch()
      for(let j=0;j<6;j++){
        const a=tau*j/6
        bands.ring(0,0,.001,1,.083,ink,8,a,a+.881)
        bands.ring(0,0,.005,.974,.055,cue.color,8,a+.019,a+.86)
        bands.ring(0,0,.009,.889,.022,cue.light,8,a+.153,a+.761)
      }
      rings.push(bands.build(source,'Porteuse',undefined,'alpha'))
    }
    const antenna=new Batch(),backlight=new Shine()
    const bulbs:((power:number)=>void)[]=[]
    for(const s of sides){
      const x=5.099+s*.737,y=2.116
      antenna.face(x,y,-4.869,.047,1.668,cue.color)
      for(let j=0;j<7;j++){
        const h=.186+j*.478
        const r=x+s*(h>2.858?-.08:.031)
        antenna.face(r,h,-4.808,.113,.044,cue.light)
        bulbs.push(backlight.dimmer(r,h,-4.782,.691,.657,cue.color))
      }
    }
    for(let j=0;j<receivers.length;j++){
      const [x,y,z]=receivers[j]
      antenna.face(x,y,z,.139,.084,cue.color)
      antenna.face(x,y+.005,z+.008,.058,.044,white)
      bulbs.push(backlight.dimmer(x,y,z+.016,1.334,1.076,cue.color))
      if(j%2===0)for(let k=0;k<2;k++){
        const r=.249+.148*k
        antenna.ring(x,y,z+.025,r,.046,'#3e5b92',12,.591,2.551)
        antenna.ring(x,y+.008,z+.028,r-.015,.035,cue.color,12,.603,2.538)
      }
    }
    const lights=backlight.bake(tower)
    const markers=antenna.build(tower,'Balises de la ville',undefined,'alpha')
    return ()=>{
      const t=cue.age,k=cue.level
      source.visible=tower.visible=k>.001
      fade(markers,.949*k)
      fade(lights,k)
      for(let i=0;i<rings.length;i++){
        const v=(t*.48+i/3)%1,m=rings[i]
        m.position.z=u+.079+v*1.72
        m.rotation.z=t*.413+i*.597
        m.scale.setScalar(.119+v*1.081)
        fade(m,rise(v*6)*rise((1-v)*3)*k)
      }
      for(let i=0;i<bulbs.length;i++){
        bulbs[i](.51+1.267*(.5+.5*cos(t*4.178-(i%21)*.584))**3)
      }
    }
  })
}
/** Viaduc. Si la première rame sort du champ, une seconde la suit en
 * conservant l'intervalle de sécurité. Les deux partagent la géométrie. */
export function lightTrain(relay:Relay,root:T.Group,moving:Mesh,z:number,lamps:FloorLamp[],lamp:FloorLamp,trainX:(t:number)=>number){
  relay.at(cue=>{
    const g=layer(root,'Radio express')
    const next=moving.clone(false)
    next.name='Seconde rame'
    next.visible=false
    root.add(next)
    const glass=new Batch(),shine=new Shine(),pulse=new Batch()
    const windows:((k:number)=>void)[]=[]
    const f=z+.366
    for(let i=0;i<4;i++){
      const x=(i-1.5)*4.33
      glass.face(x,1.485,f,4.176,.11,cue.color)
      glass.face(x,1.539,f+.002,4.179,.027,cue.light)
      glass.face(x,.674,f,4.135,.088,cue.color)
      glass.face(x,.655,f+.003,4.129,.026,white)
      for(let j=0;j<9;j++){
        const px=x+(j-4)*.448
        windows.push(shine.dimmer(px,1.236,f+.017,.86,.898,cue.color))
        glass.face(px,1.284,f+.006,.345,.051,cue.light)
        glass.face(px,1.014,f+.004,.324,.025,cue.light)
        for(let l=0;l<3;l++){
          const h=.046+.081*(.5+.5*cos((j*3+l+i)*.598))
          glass.face(px+(l-1)*.063,.538+.5*h,f,.043,h,cue.light)
        }
      }
    }
    shine.add(-9.166,.831,f+.029,2.067,1.13,cue.color)
    shine.add(-9.169,.83,f+.032,4.185,.201,white)
    for(let i=0;i<8;i++){
      const v=.739+i*.109
      pulse.face(-5.84+i*.223,v,f,3.8+i*1.117,.027,white)
      pulse.face(6.519-i*.224,v,f,3.72+i*.769,.023,cue.color)
    }
    const strobe=glass.build(g,'Vitres de la rame',undefined,'alpha')
    const trails=pulse.build(g,'Sillage',undefined,'glow')
    const glow=shine.bake(g)
    return ()=>{
      const t=cue.age,k=cue.level
      if(!cue.active){
        next.visible=g.visible=false
        for(const l of lamps)l.power=.22
        lamp.power=.48
        return
      }
      // L'instant du K.-O. reste le même si le premier rendu intervient
      // plusieurs images plus tard, à la suite d'un saut dans le replay.
      const initial=trainX(cue.onset)
      next.visible=initial< -2.146&&initial> -26
      if(next.visible){
        moving.position.x=initial-t*5.128
        next.position.x=Math.max(24.6-17.41*t,moving.position.x+20.686)
      }else if(initial>24.6||initial<=-26){
        moving.position.x=24.6-17.41*t
      }else{
        moving.position.x=initial-t*(5.128+Math.max(0,initial-6)*.579)
      }
      const x=(next.visible?next:moving).position.x
      g.position.x=x
      g.visible=k>.001
      fade(strobe,k)
      fade(trails,.24*k)
      fade(glow,.45*k)
      for(let i=0;i<windows.length;i++)windows[i](.51+.91*(.5+.5*sin(t*7.37+i*.351))**2)
      for(let i=0;i<lamps.length;i++){
        lamps[i].x=x+(i-7.5)*1.063
        lamps[i].power=.22+.17*k
      }
      lamp.x=x-9.16
      lamp.power=.48+.267*k
    }
  })
}

/** Quai 93. La remise sous tension avance sur les deux montants, puis
 * le collecteur central entraîne les balises radiales avec le ventilateur. */
export function restartMotor(relay:Relay,root:T.Group,fan:Mesh,y:number,z:number){
  relay.at(cue=>{
    const g=layer(root,'Mise en charge du collecteur')
    const radiator=new Batch(),hub=new Batch(),light=new Shine()
    const lamps:((value:number)=>void)[]=[]
    for(const s of sides)for(let i=0;i<8;i++){
      const v=y-3.54+i*.989,u=s*4.452
      lamps.push(light.dimmer(u,v,z+1.36,1.58,.74,cue.color))
      radiator.face(u,v+.061,z+1.353,.512,.038,cue.color)
      radiator.face(u,v,z+1.357,.546,.069,cue.light)
    }
    for(let i=0;i<40;i++){
      const a=i*tau/40
      const x=3.704*cos(a),v=y+3.704*sin(a)
      if(i%5===0)radiator.circle(x,v,z+.198,.061,white,8)
      else{
        radiator.ring(0,y,z+.196,3.825,.226,cue.color,4,a-.057,a+.055)
        radiator.ring(0,y,z+.2,3.755,.074,cue.light,4,a-.045,a+.042)
      }
      lamps.push(light.dimmer(x,v,z+.216,1.42,1.32,cue.color))
      radiator.ring(0,y,z+.197,3.517,.048,cue.light,4,a-.066,a+.066)
    }
    hub.circle(0,0,.365,.333,ink,18)
    hub.circle(0,0,.367,.246,cue.color,18)
    hub.circle(0,0,.369,.156,white,18)
    for(let j=0;j<10;j++){
      const a=tau*j/10
      hub.ring(0,0,.37,.784,.097,cue.color,5,a,a+.478)
      hub.ring(0,0,.372,.761,.041,cue.light,5,a+.028,a+.361)
      hub.ring(0,0,.37,1.061,.079,cue.color,6,a+.421,a+.939)
      const p=(r:number,angle:number):P=>[r*cos(a+angle),r*sin(a+angle),.372]
      hub.tri(p(1.161,.462),p(1.514,.866),p(1.147,.582),cue.light)
    }
    light.add(0,y,z+.28,3.68,3.68,cue.color)
    const lights=light.bake(g)
    const inner=hub.build(g,'Bobine',undefined,'alpha')
    const outer=radiator.build(g,'Témoins de puissance',undefined,'alpha')
    return ()=>{
      const u=cue.age,a=cue.level
      g.visible=a>.001
      inner.position.copy(fan.position)
      inner.rotation.z=fan.rotation.z
      fade(inner,a)
      fade(outer,.89*a)
      fade(lights,a)
      for(let i=0;i<lamps.length;i++){
        const d=i<16?i%8*.057:Math.abs(cos((i-16)*tau/40))*.264+.18
        const blink=.449+.94*(.5+.5*cos(u*6.2-i*.43))**3
        lamps[i](blink*rise((u-.24-d)*4))
      }
    }
  })
}

/** Six charnières tangentes au pied du cristal. Arêtes et incrustations
 * restent liées au pan de cristal auquel elles appartiennent. */
export function openCrystal(relay:Relay,root:T.Group,crystal:Mesh){
  relay.at(cue=>{
    const g=layer(root,'Déploiement du diapason')
    const attr=crystal.geometry.getAttribute('position') as T.BufferAttribute
    const base=Float32Array.from(attr.array)
    const kernel=new Batch(),rays=new Batch(),glow=new Shine()
    const tip:P=[0,.317,0],foot:P=[0,-.331,0]
    for(let i=0;i<6;i++){
      const a=i*tau/6,b=a+tau/6
      const p:P=[.177*cos(a),0,.177*sin(a)],q:P=[.177*cos(b),0,.177*sin(b)]
      kernel.tri(tip,p,q,i%2?cue.color:cue.light)
      kernel.tri(p,foot,q,i%2?'#362677':cue.color)
      rays.ring(0,0,0,1.054,.058,'#5047a2',9,a+.059,b-.114)
      rays.ring(0,0,.003,1.036,.031,cue.color,9,a+.083,b-.166)
      rays.ring(0,0,0,1.209,.027,cue.light,9,a+.173,b-.051)
      for(let k=0;k<4;k++){
        const d=a+.114+k*.184,len=k===1?.368:.131
        const start=1.094
        rays.tri([start*cos(d),start*sin(d),0],
          [(start+len)*cos(d+.031),(start+len)*sin(d+.031),0],
          [start*cos(d+.062),start*sin(d+.062),0],k===1?'#6554a7':cue.color)
      }
    }
    const inner=kernel.build(g,'Fréquence libérée')
    const wheel=rays.build(g,'Six timbres',undefined,'alpha')
    const paths=new Batch()
    for(let j=0;j<11;j++){
      const y=.035+j*.089,z=-3.672-j*.439
      for(const s of sides){
        const x=s*(.675+.075*j)
        paths.face(x,y-.009,z+.239,.81,.025,cue.light)
        paths.face(x+.46*s,y-.009,z+.239,.083,.025,cue.color)
        paths.face(x+.572*s,y-.009,z+.239,.078,.025,cue.color)
      }
    }
    horizontal(paths,0,1.191,-8.544,.775,.043,cue.color)
    const stairs=paths.build(g,'Portée',undefined,'alpha')
    glow.add(0,0,.281,2.1,2.78,cue.color)
    glow.add(0,0,.269,3.88,.361,cue.light)
    const aura=glow.bake(g)
    const stride=attr.count/6
    crystal.frustumCulled=false
    let previous=-1
    return ()=>{
      const k=cue.level
      g.visible=k>.001
      if(previous!==k){
        previous=k
        const c=cos(1.047*k),s=sin(1.047*k)
        for(let i=0;i<6;i++){
          const a=(i+.5)*tau/6,dx=cos(a),dz=sin(a)
          for(let j=i*stride;j<(i+1)*stride;j++){
            const x=base[3*j],y=base[3*j+1]+.493,z=base[3*j+2]
            const r=x*dx+z*dz,shift=r*(c-1)+s*y+.064*k
            attr.setXYZ(j,x+dx*shift,y*c-s*r-.493,z+dz*shift)
          }
        }
        attr.needsUpdate=true
      }
      for(const mesh of [aura,inner,wheel])mesh.position.copy(crystal.position)
      inner.position.y+=k*(.314+.052*sin(5.2*cue.age))
      inner.scale.setScalar(k*1.164)
      aura.position.y=inner.position.y
      inner.rotation.y=-crystal.rotation.y*1.22
      wheel.position.z-=.537
      wheel.rotation.z=-.584*cue.age
      wheel.scale.setScalar(.481+.546*k)
      const pulse=sin(cue.age*5)
      fade(wheel,k)
      fade(aura,k*(.246+.074*pulse))
      fade(stairs,k*(.74+.113*pulse))
    }
  })
}
