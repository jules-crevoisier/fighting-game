/** Lecture des enregistrements v1 et v2. Conserver même les fenêtres
 * d'annulation historiques pour que les films aboutissent au score signé. */
import {cast} from './data'
import {Circuit,setAction,INPUT_WINDOW,GRAVITY,keys,HZ,opposite,neutral,aerial,axis,clamp,move,LIMIT,type Command,type Side,type Attack,type Input} from './circuit'

export class ClassicControls extends Circuit {
  protected read(i:Side,input:Input){
    const b=this.bodies[i],prev=b.last
    const dir=axis(input)
    const queue=(key:Command['key'])=>{
      // Le dernier appui d'un même bouton remplace son prédécesseur.
      const old=b.queue.findIndex(c=>c.key===key)
      if(old!==-1) b.queue.splice(old,1)
      b.queue.push({key,dir,low:!!input.down,remaining:INPUT_WINDOW+1})
    }
    for(const key of keys) if(input[key]&&!prev[key]) queue(key)
    if(input.guard&&!prev.guard&&b.parryDelay===0&&neutral(b.action)){
      b.parryTime=(i===1&&this.mode==='training')?0:4
      b.parryDelay=21
    }
    if(input.left&&!prev.left&&!input.right) {
      if(this.activeFrame-b.lastLeft<=11&&!input.dash){queue('dash');b.lastLeft=-99}
      else b.lastLeft=this.activeFrame
    }
    if(input.right&&!prev.right&&!input.left) {
      if(this.activeFrame-b.lastRight<=11&&!input.dash){queue('dash');b.lastRight=-99}
      else b.lastRight=this.activeFrame
    }
    b.last={...input}
  }

  protected choose(i:Side,c:Command):Attack|'jump'|'dash'|'backdash'|undefined{
    const b=this.bodies[i],other=this.bodies[opposite(i)]
    const a=b.action
    if(!b.onGround){
      if(aerial(a)){
        if(c.key==='light') return 'airPunch'
        if(c.key==='heavy') return 'airKick'
      }
      if(a==='airPunch'&&b.connected&&b.age>=5&&c.key==='heavy') return 'airKick'
      return
    }
    const free=neutral(a)||(a==='dash'&&b.age>=5)||(a==='parry'&&b.age>=2)
    const cancel=b.connected&&b.age>(move(b.id,a)?.hits[0].from??Infinity)
    const fist=a==='jab'||a==='cross'
    const chain=cancel&&(fist||a==='hook'||a==='kick'||a==='uppercut')
    if(c.key==='super'&&b.meter>=100&&(free||chain||(cancel&&a==='skill'))) return 'super'
    if(c.key==='skill'&&!b.skillCooldown&&(free||chain)) return 'skill'
    if(c.key==='up'&&(free||(cancel&&a==='uppercut'))) return 'jump'
    if(c.key==='dash'&&free) return c.dir===-b.facing?'backdash':'dash'
    if(c.key==='light'&&(free||(cancel&&fist))){
      if(c.low) return 'uppercut'
      if(a==='jab') return 'cross'
      if(a==='cross') return 'hook'
      return 'jab'
    }
    if(c.key==='heavy'&&(free||(cancel&&(fist||a==='hook')))){
      if(c.low) return 'sweep'
      const grabRange=.765*cast[b.id].scale+.32*cast[other.id].body
      // L'autre pilote a pu valider son décollage à cette même frame.
      // La saisie se décide sur le contact au sol AVANT les deux commandes.
      const grounded=other.onGround||(other.action==='jump'&&other.age===0)
      if(free&&c.dir===b.facing&&Math.abs(b.x-other.x)<=grabRange&&grounded&&!other.throwDelay) return 'throw'
      return 'kick'
    }
  }

  protected execute(i:Side,action:Attack|'jump'|'dash'|'backdash',dir:number){
    const b=this.bodies[i]
    const profile=cast[b.id]
    const site=b.onGround
    b.parryTime=0
    if(action==='jump'){
      const follow=b.action==='uppercut'
      b.vx=dir*3.94*profile.speed
      if(follow&&!dir) b.vx=b.facing*1.35
      b.vy=follow?9.72:9.12
      b.onGround=false
      setAction(b,'jump')
      this.notify('jump',i,{y:0})
    }else if(action==='dash'||action==='backdash'){
      setAction(b,action,action==='dash'?13:15)
      this.stats[i].dashes++
      this.notify('dash',i,{y:.09})
    }else{
      const data=move(b.id,action)!
      setAction(b,action,data.duration)
      if(site) b.vx=0
      if(action==='super'){
        b.meter=0
        this.stats[i].supers++
        this.freeze=Math.max(this.freeze,8)
        this.notify('super',i)
      }else if(action==='skill'){
        b.skillCooldown=b.skillMax
        this.stats[i].specials++
      }
      this.notify('swing',i)
    }
  }

  protected control(i:Side){
    const b=this.bodies[i]
    const input=b.last,dir=axis(input)
    if(!b.landing){
      for(let j=0;j<b.queue.length;j++){
        const cmd=b.queue[j]
        const action=this.choose(i,cmd)
        if(!action) continue
        b.queue.splice(j,1)
        this.execute(i,action,cmd.dir)
        return
      }
      // Maintenir le poing termine la série de trois, jamais un redémarrage automatique.
      if(b.connected&&input.light&&(b.action==='jab'||b.action==='cross')&&b.age>=(b.action==='jab'?7:9)){
        this.execute(i,b.action==='jab'?'cross':'hook',dir)
        return
      }
      if(b.connected&&input.up&&b.action==='uppercut'&&b.age>=8){
        this.execute(i,'jump',dir)
        return
      }
    }
    if(neutral(b.action)){
      b.vx=0
      if(input.guard) setAction(b,input.down?'lowGuard':'guard')
      else if(input.down) setAction(b,'crouch')
      else if(dir) {
        const front=dir===b.facing
        setAction(b,front?'walk':'back')
        b.vx=dir*(front?3.46:2.55)*cast[b.id].speed
      }else setAction(b,'idle')
    }
  }

  protected motion(i:Side){
    const b=this.bodies[i]
    const data=move(b.id,b.action)
    b.armored=!!(data?.armor&&!b.armorSpent&&b.age>=data.armor[0]&&b.age<=data.armor[1])
    if(!b.onGround){
      if(aerial(b.action)){
        const key=axis(b.last)
        if(key) b.vx+=clamp(key*3.94*cast[b.id].speed-b.vx,-.21,.21)
        else b.vx*=.989
        if(b.vy<=0&&b.action==='jump') setAction(b,'fall')
      }
      b.vy-=GRAVITY/HZ
      b.y+=b.vy/HZ
      if(b.y<=0){
        const fell=b.action==='launch'
        b.y=0
        b.onGround=true
        b.vy=0
        b.landing=data?5:2
        if(fell) setAction(b,'down',18)
        else setAction(b,'idle')
        b.vx*=fell?.65:.28
        this.notify('land',i,{y:0})
      }
    }else if(b.action==='dash'||b.action==='backdash'){
      const speed=(b.action==='dash'?8.1:-6.02)*cast[b.id].speed
      b.vx=b.facing*speed*(.44+.56*Math.sin(Math.PI*(b.age+.5)/b.duration))
    }else if(data){
      b.vx=0
      if(data.stride){
        const [start,end,distance]=data.stride
        if(b.age>=start&&b.age<=end){
          const n=end-start+1
          // Cumul exactement égal au déplacement de la fiche du coup.
          const t=(b.age-start)/n
          b.vx=distance*b.facing*HZ*.5*(Math.cos(Math.PI*t)-Math.cos(Math.PI*(t+1/n)))
        }
      }
    }else if(!neutral(b.action)) b.vx*=.885
    b.x=clamp(b.x+b.vx/HZ,-LIMIT,LIMIT)
  }
}
