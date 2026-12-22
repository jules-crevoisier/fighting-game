// Effets de combat : peinture fraîche et écume. Uniquement des aplats aux bords
// nets, posés sur l'image. Un éclat a trois temps : il s'ouvre d'un coup, tient
// deux images, puis se troue et se casse en gouttes. Rien ne s'éclaire, rien ne
// s'estompe : une forme disparaît parce qu'elle rétrécit.
import * as T from 'three'
import {HZ,move,type Combat,type CombatEvent,type FighterState,type Side} from './combat'
import type {Performer} from './performer'
import {jet} from './persos'
import {fond} from './decor'

type Encre=readonly [jour:string,ombre:string]
const BLANC:Encre=['#fdf8ea','#a9c3ca'],VERMILLON:Encre=['#e8472f','#9c2440'],JAUNE:Encre=['#f5b81c','#cf6f16'],POUSSIERE:Encre=['#e4e8da','#9db3b0']
type Genre='touche'|'garde'|'parade'|'rupture'|'bouffee'|'trait'
type Eclat={genre:Genre,x:number,y:number,z:number,dir:number,angle:number,t:number,vie:number,taille:number,encre:Encre,graine:number,side:Side,neuf:boolean}
type Goutte={x:number,y:number,z:number,vx:number,vy:number,vz:number,r:number,encre:string,t:number,vie:number,sol:number}
type Trace={points:T.Vector3[],age:number[],pied:boolean,action:string}

const lisse=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
const sortie=(x:number)=>1-(1-Math.min(1,Math.max(0,x)))**3
/** Hasard reproductible : une même image du combat redonne le même dessin. */
const hasard=(graine:number)=>{let s=(graine*2654435761)>>>0||1;return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const PIEDS=/^(kick|sweep|airKick)$/

export class Effects{
  reduced=false
  readonly floorHistory=110
  private g:CanvasRenderingContext2D
  private eclats:Eclat[]=[]
  private gouttes:Goutte[]=[]
  private traces:Trace[]=[{points:[],age:[],pied:false,action:''},{points:[],age:[],pied:false,action:''}]
  private vp=new T.Matrix4()
  private w=1;private h=1;private focale=1
  private v=new T.Vector4()
  private p=new T.Vector3()
  private combat?:Combat
  private round=0
  private sale=false
  /** Fond à deux encres pendant un Super ou un K.-O. */
  private rideau={side:0 as Side,t:9,duree:0,ko:false,x:0,y:1.2}
  constructor(_scene:T.Scene,private canvas:HTMLCanvasElement){this.g=canvas.getContext('2d')!}

  private vider(c?:Combat){
    this.combat=c;this.round=c?.round??0
    this.eclats.length=this.gouttes.length=0
    this.rideau.duree=0
    for(const t of this.traces){t.points.length=t.age.length=0;t.action=''}
  }
  rewind(c:Combat){this.vider(c);this.blank()}
  blank(){
    fond.rond.value.z=0
    if(!this.sale)return
    this.g.setTransform(1,0,0,1,0,0);this.g.clearRect(0,0,this.canvas.width,this.canvas.height);this.sale=false
  }
  private poser(genre:Genre,x:number,y:number,dir:number,taille:number,vie:number,encre:Encre,graine:number,side:Side,angle=0){
    if(this.eclats.length>23)this.eclats.shift()
    const e:Eclat={genre,x,y,z:.12,dir,angle,t:0,vie,taille,encre,graine,side,neuf:true}
    this.eclats.push(e);return e
  }
  private gicler(e:Eclat,n:number,force:number,encres:string[]){
    if(this.reduced)n>>=1
    const r=hasard(e.graine+77)
    for(let i=0;i<n;i++){
      const a=(r()-.42)*2.3,v=force*(.35+r()*.9)
      if(this.gouttes.length>70)this.gouttes.shift()
      this.gouttes.push({x:e.x,y:e.y,z:e.z,vx:Math.cos(a)*v*e.dir,vy:Math.sin(a)*v+1.1,vz:.4+r()*1.7,
        r:(.018+r()*r()*.05)*(.6+.5*e.taille),encre:encres[i%encres.length],t:0,vie:.55+r()*1.1,sol:0})
    }
  }
  event(e:CombatEvent,c:Combat,team:Performer[]){
    if(this.combat!==c||this.round!==c.round||e.type==='round')this.vider(c)
    const {type,player:i,x,y}=e,f=c.fighters[i],graine=c.frame*31+i*7+type.length
    const encre=jet(f.id,team[i].skin)
    if(type==='hit'){
      const k=.46+Math.min(1,e.damage/130)*.62+(e.counter||e.punish?.16:0)
      const monte=/^(uppercut|airKick)$/.test(e.action)?.9:/^(sweep|airPunch)$/.test(e.action)?-.5:/kick/.test(e.action)?.35:0
      const b=this.poser('touche',x,y,f.facing,k,.2+.13*k,encre,graine,i,monte)
      this.gicler(b,Math.round(4+k*11),2+k*3.4,[encre[0],encre[1],BLANC[0]])
      if(e.counter||e.punish)this.poser('parade',x,y,f.facing,.75,.26,VERMILLON,graine+3,i)
    }else if(type==='block')this.poser('garde',x,y,-c.fighters[1-i].facing,.8,.24,BLANC,graine,i)
    else if(type==='parry')this.poser('parade',x,y,f.facing,1.05,.34,JAUNE,graine,i)
    else if(type==='break'){
      const b=this.poser('rupture',x,y,f.facing,1.25,.42,VERMILLON,graine,i)
      this.gicler(b,16,4.6,[VERMILLON[0],VERMILLON[1],BLANC[0]])
    }else if(type==='dash'){
      const sens=e.action==='backdash'?-f.facing:f.facing
      if(!e.air)this.poser('bouffee',f.x-sens*.25,.02,-sens,.62,.34,POUSSIERE,graine,i)
      this.poser('trait',f.x,f.y+1.05,sens,1,.17,e.burst?VERMILLON:BLANC,graine+1,i)
      if(e.burst)this.poser('parade',f.x,f.y+1.15,f.facing,1.35,.36,VERMILLON,graine+2,i)
    }else if(type==='jump')this.poser('bouffee',f.x,.02,-f.facing,.5,.3,POUSSIERE,graine,i)
    else if(type==='land')this.poser('bouffee',f.x,.02,0,f.action==='down'||f.action==='launch'?.85:.55,.36,POUSSIERE,graine,i)
    else if(type==='super')Object.assign(this.rideau,{side:i,t:0,duree:.95,ko:false,x:f.x,y:f.y+1.2})
    else if(type==='ko'){
      const o=c.fighters[1-i]
      const last=this.eclats.find(b=>b.genre==='touche'&&b.neuf)
      if(last){last.taille=1.75;last.vie=.62}
      const b=last??this.poser('touche',o.x,o.y+1.2,f.facing,1.75,.62,encre,graine,i)
      this.gicler(b,26,6.4,[encre[0],BLANC[0],encre[1],VERMILLON[0]])
      Object.assign(this.rideau,{side:i,t:0,duree:1.15,ko:true,x:b.x,y:b.y})
    }
  }
  private avancer(dt:number,c:Combat,team:Performer[]){
    if(this.combat!==c||this.round!==c.round)this.vider(c)
    dt=Math.min(.09,Math.max(0,dt))
    for(const e of this.eclats){
      if(e.neuf){if(e.genre==='touche')this.caler(e,team[e.side],team[1-e.side]);e.neuf=false}
      else e.t+=dt
    }
    this.eclats=this.eclats.filter(e=>e.t<e.vie)
    for(const d of this.gouttes){
      d.t+=dt
      if(d.sol){d.sol+=dt;continue}
      d.vy-=13*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt
      if(d.y<=.004){d.y=.004;d.sol=.001;d.vie=d.t+.7+d.r*9}
    }
    this.gouttes=this.gouttes.filter(d=>d.t<d.vie)
    if(this.rideau.duree){this.rideau.t+=dt;if(this.rideau.t>this.rideau.duree)this.rideau.duree=0}
    for(const i of [0,1] as const)this.suivre(this.traces[i],c.fighters[i],team[i])
  }
  /** Ramener l'éclat sur le membre qui frappe, à la surface de la cible. */
  private caler(e:Eclat,a:Performer,b:Performer){
    const f=this.combat!.fighters[e.side],bouts=PIEDS.test(f.action)?a.joints.feet:a.joints.hands
    let mieux=-Infinity
    for(const j of bouts){
      const q=this.p.copy(j).applyMatrix4(a.root.matrixWorld),avance=(q.x-a.root.position.x)*e.dir
      if(avance>mieux){mieux=avance;this.v.set(q.x,q.y,q.z,0)}
    }
    if(mieux<.25||Math.abs(this.v.x-e.x)>.9)return
    const bord=b.root.position.x-e.dir*.12
    e.x=e.dir>0?Math.min(this.v.x+.04,bord):Math.max(this.v.x-.04,bord)
    e.y+=(this.v.y-e.y)*.8
    e.z=Math.max(.1,this.v.z)
  }
  private suivre(t:Trace,f:FighterState,a:Performer){
    const m=move(f.id,f.action)
    for(let i=0;i<t.age.length;i++)t.age[i]++
    if(t.action!==f.action+f.duration){t.points.length=t.age.length=0;t.action=f.action+f.duration}
    const h=m?.hits
    if(h?.length&&f.action!=='throw'&&f.age>=h[0].from-4&&f.age<=h[h.length-1].to+1){
      const bouts=PIEDS.test(f.action)?a.joints.feet:a.joints.hands
      const q=bouts.map(j=>j.clone().applyMatrix4(a.root.matrixWorld)).sort((u,v)=>(v.x-u.x)*f.facing)[0]
      const d=t.points[t.points.length-1]
      if(!d||d.distanceToSquared(q)>1e-5){t.points.push(q);t.age.push(0)}
      t.pied=bouts===a.joints.feet
    }
    while(t.age.length&&(t.age[0]>7||t.age.length>9)){t.age.shift();t.points.shift()}
  }
  warmup(dt:number,c:Combat,team:Performer[],_portrait=false,_on=true){this.avancer(dt,c,team)}
  update(dt:number,c:Combat,team:Performer[],camera:T.PerspectiveCamera,head?:T.Vector3){
    this.avancer(dt,c,team)
    camera.updateMatrixWorld()
    const g=this.g
    this.w=this.canvas.width;this.h=this.canvas.height
    this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    this.focale=.5*this.h*camera.projectionMatrix.elements[5]
    g.setTransform(1,0,0,1,0,0)
    if(this.sale)g.clearRect(0,0,this.w,this.h)
    this.sale=true
    g.globalAlpha=1
    this.fondre(c,head)
    if(head)return
    for(const d of this.gouttes)this.goutte(d)
    for(const i of [0,1] as const)this.trace(this.traces[i],jet(c.fighters[i].id,team[i].skin))
    for(const s of c.projectiles)this.vague(s.x,s.y,Math.sign(s.vx)||1,s.radius*(s.super?1.25:1.1),jet(team[s.owner].index,team[s.owner].skin),c.frame/HZ,s.vy?Math.atan2(s.vy,Math.abs(s.vx)):0)
    for(const e of this.eclats)this.dessiner(e)
  }
  private fondre(c:Combat,head?:T.Vector3){
    const r=this.rideau,u=fond.rond.value
    if(!r.duree||this.reduced){u.z=0;return}
    const s=this.ecran(head?.x??r.x,head?.y??r.y,head?.z??0)
    // Le cercle s'ouvre en trois images et se referme aussi net.
    const k=head?1:sortie(r.t/.11)*(1-lisse((r.t-r.duree+.2)/.2))
    u.set(s[0],this.h-s[1],k*Math.hypot(this.w,this.h)*1.02)
    const [a,b]=r.ko?['#d9402c','#8b1f3a']:['#1d5a6b','#12323f']
    fond.a.value.setStyle(a,T.LinearSRGBColorSpace);fond.b.value.setStyle(b,T.LinearSRGBColorSpace)
  }
  /** Monde vers pixels ; la troisième valeur est l'échelle en pixels par mètre. */
  private ecran(x:number,y:number,z:number):[number,number,number]{
    const v=this.v.set(x,y,z,1).applyMatrix4(this.vp)
    return [(1+v.x/v.w)*this.w*.5,(1-v.y/v.w)*this.h*.5,this.focale/v.w]
  }
  /** Paquet de peinture : un noyau d'où partent des filets terminés par une
   * goutte. `fin` de 0 à 1 : le noyau se vide, les filets cassent, les gouttes
   * continuent seules. */
  private flaque(x:number,y:number,r:number,dir:number,angle:number,graine:number,fin:number,couleur:string,filets=9,o=0){
    const g=this.g,h=hasard(graine)
    // Chaque pièce est remplie seule : dans un tracé commun, deux contours de
    // sens opposés se troueraient l'un l'autre.
    g.fillStyle=couleur;g.beginPath()
    // Noyau écrasé contre la cible, bosselé.
    const k=r*.52*(1-fin)**.7,c=Math.cos(angle),s=Math.sin(angle),b0=h()*6
    if(k>.5)for(let i=0;i<=40;i++){
      const a=i/40*Math.PI*2,q=k*(1+.13*Math.sin(a*3+b0)+.09*Math.sin(a*5+b0*2)),u=Math.cos(a)*q*.72,v=Math.sin(a)*q*1.12
      const px=x+o+(u*c-v*s)*dir,py=y+o-(u*s+v*c)
      i?g.lineTo(px,py):g.moveTo(px,py)
    }
    g.fill()
    for(let i=0;i<filets;i++){
      // Éventail dans le sens du coup, longueurs très inégales.
      const e=(i+.5+.9*(h()-.5))/filets*2-1,a=angle+e*1.5,l=h(),long=r*(.55+l*l*1.25)*(1.2-.55*Math.abs(e)),gros=r*(.05+.1*h()*(1.2-l))
      const ca=Math.cos(a)*dir,sa=-Math.sin(a),bout=long*(1+.55*fin),t=gros*(1-fin*.75)
      const bx=x+o+ca*bout,by=y+o+sa*bout
      g.beginPath();g.arc(bx,by,t,0,Math.PI*2);g.fill()
      // Le filet s'amincit vers la goutte puis se retire vers elle.
      const d=bout*Math.min(1,fin*1.9),w0=(k*.34+gros*.35)*(1-fin),w1=t*.55
      if(d<bout*.96){
        const x0=x+o+ca*d,y0=y+o+sa*d,mx=x+o+ca*(d+(bout-d)*.45),my=y+o+sa*(d+(bout-d)*.45),w=Math.min(w0,w1)*.7
        g.beginPath();g.moveTo(x0-sa*w0,y0+ca*w0);g.quadraticCurveTo(mx-sa*w,my+ca*w,bx-sa*w1,by+ca*w1)
        g.lineTo(bx+sa*w1,by-ca*w1);g.quadraticCurveTo(mx+sa*w,my-ca*w,x0+sa*w0,y0-ca*w0);g.fill()
      }
    }
  }
  /** Bord d'écume : des demi-cercles posés sur un arc. */
  private ecume(x:number,y:number,r:number,a0:number,a1:number,ep:number,n:number,graine:number,couleur:string){
    const g=this.g,h=hasard(graine)
    g.fillStyle=couleur;g.beginPath()
    for(let i=0;i<=n;i++){
      const u=i/n,a=a0+(a1-a0)*u,b=ep*(.65+.6*h())*(Math.abs(a1-a0)>6?1:Math.sin(Math.PI*(.12+.76*u)))
      const px=x+Math.cos(a)*r,py=y-Math.sin(a)*r
      g.moveTo(px+b,py);g.arc(px,py,Math.max(0,b),0,Math.PI*2)
    }
    g.fill()
  }
  private dessiner(e:Eclat){
    const g=this.g,[x,y,m]=this.ecran(e.x,e.y,e.z),u=e.t/e.vie,ouvert=sortie(.45+u*3.2),trou=lisse((u-.3)/.7),r=e.taille*m*.42
    if(e.genre==='touche'||e.genre==='rupture'){
      const rr=r*ouvert,d=m*.022
      this.flaque(x,y,rr,e.dir,e.angle,e.graine,trou,e.encre[1],9,d)
      this.flaque(x,y,rr,e.dir,e.angle,e.graine,trou,e.encre[0])
      const v=lisse((u-.1)/.5)
      if(v<1)this.flaque(x,y,rr*.66,e.dir,e.angle,e.graine+11,v,BLANC[0],5)
    }else if(e.genre==='garde'){
      // Une lame qui casse sur la garde.
      const s=e.dir>0?0:Math.PI,k=.5+.5*ouvert,fin=1-lisse((u-.35)/.65),ox=x-e.dir*m*.28
      this.ecume(ox+m*.02,y+m*.025,m*.5*k,s-1.15,s+1.15,m*.12*fin,9,e.graine,BLANC[1])
      this.ecume(ox,y,m*.5*k,s-1.15,s+1.15,m*.105*fin,9,e.graine,BLANC[0])
      this.ecume(ox+e.dir*m*.16*u,y,m*(.6+.25*u),s-.9,s+.9,m*.035*fin,6,e.graine+5,BLANC[0])
    }else if(e.genre==='parade'){
      const fin=1-lisse((u-.3)/.7),q=r*(.6+.75*ouvert)
      this.ecume(x+m*.02,y+m*.025,q,0,Math.PI*2,r*.3*fin,15,e.graine,e.encre[1])
      this.ecume(x,y,q,0,Math.PI*2,r*.27*fin,15,e.graine,e.encre[0])
      this.ecume(x,y,q*.98,.4,Math.PI*2+.4,r*.12*fin,15,e.graine+2,BLANC[0])
    }else if(e.genre==='bouffee'){
      const h=hasard(e.graine),fin=1-lisse((u-.25)/.75)
      for(const [ton,o] of [[1,m*.018],[0,0]] as const){
        g.fillStyle=e.encre[ton];g.beginPath()
        const q=hasard(e.graine)
        for(let i=0;i<7;i++){
          const s=e.dir||(i%2?1:-1),av=(.1+q()*.75)*e.taille*m*sortie(u*1.8),ht=(.03+q()*.2)*e.taille*m*(.4+u),b=(.07+q()*.11)*e.taille*m*fin*(.5+.5*ouvert)
          const px=x+s*av+o,py=y-ht+o
          g.moveTo(px+b,py);g.arc(px,py,b,0,Math.PI*2)
        }
        g.fill()
      }
      h()
    }else{
      // Départ de course : trois coups de brosse qui se rétractent.
      const h=hasard(e.graine)
      for(let i=0;i<4;i++){
        const yy=y+(h()-.5)*m*1.3,l=m*(.5+h()*.7)*(1-u),ep=m*(.012+.022*h()),x0=x-e.dir*m*(.35+.5*u+h()*.2)
        g.fillStyle=i===1?e.encre[1]:e.encre[0]
        g.beginPath();g.moveTo(x0,yy-ep);g.lineTo(x0-e.dir*l,yy);g.lineTo(x0,yy+ep);g.arc(x0,yy,ep,Math.PI/2*e.dir*1,-Math.PI/2*e.dir,e.dir>0);g.fill()
      }
    }
  }
  private goutte(d:Goutte){
    const g=this.g,[x,y,m]=this.ecran(d.x,d.y,d.z),fin=1-lisse((d.t-d.vie+.3)/.3),r=d.r*m*fin
    if(r<.4)return
    g.fillStyle=d.encre;g.beginPath()
    if(d.sol){const k=sortie(d.sol/.07);g.ellipse(x,y,r*(1+1.3*k),r*(.3+.2*(1-k)),0,0,Math.PI*2)}
    else{
      const v=Math.hypot(d.vx,d.vy),q=Math.min(4.5,1+v*.55),a=Math.atan2(-d.vy,d.vx)
      const c=Math.cos(a),s=Math.sin(a)
      g.arc(x,y,r,a-Math.PI/2,a+Math.PI/2)
      g.quadraticCurveTo(x-c*r*1.4-s*r*.5,y-s*r*1.4+c*r*.5,x-c*r*q,y-s*r*q)
      g.quadraticCurveTo(x-c*r*1.4+s*r*.5,y-s*r*1.4-c*r*.5,x+s*r,y-c*r)
    }
    g.fill()
  }
  /** Le trajet du poing ou du pied, en une seule virgule de peinture. */
  private trace(t:Trace,encre:Encre){
    if(t.points.length<3)return
    const p=t.points.map(q=>this.ecran(q.x,q.y,q.z)),n=p.length,g=this.g
    let long=0;for(let i=1;i<n;i++)long+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])
    if(long<p[0][2]*.22)return
    const courbe:[number,number][]=[]
    for(let i=0;i<n-1;i++)for(let k=0;k<5;k++){
      const u=k/5,a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(n-1,i+2)]
      const f=(j:0|1)=>.5*(2*b[j]+(c[j]-a[j])*u+(2*a[j]-5*b[j]+4*c[j]-d[j])*u*u+(3*b[j]-a[j]-3*c[j]+d[j])*u*u*u)
      courbe.push([f(0),f(1)])
    }
    courbe.push([p[n-1][0],p[n-1][1]])
    const age=t.age[n-1],large=p[n-1][2]*(t.pied?.13:.095)*(1-lisse(age/7))
    const bande=(k:number,o:number,couleur:string)=>{
      const N=courbe.length,haut:number[][]=[],bas:number[][]=[]
      for(let i=0;i<N;i++){
        const a=courbe[Math.max(0,i-1)],b=courbe[Math.min(N-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1
        const e=large*k*Math.pow(i/(N-1),.8),nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l
        haut.push([courbe[i][0]+nx*(e+o),courbe[i][1]+ny*(e+o)]);bas.push([courbe[i][0]-nx*(e-o),courbe[i][1]-ny*(e-o)])
      }
      g.fillStyle=couleur;g.beginPath()
      haut.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]))
      for(let i=N-1;i>=0;i--)g.lineTo(bas[i][0],bas[i][1])
      g.fill()
    }
    bande(1,large*.18,encre[1]);bande(.9,0,encre[0]);bande(.4,-large*.25,BLANC[0])
  }
  /** Projectile : un paquet de mer lancé au ras du quai, crête en avant. */
  private vague(wx:number,wy:number,dir:number,rayon:number,encre:Encre,t:number,pente:number){
    const g=this.g,[x,y,m]=this.ecran(wx,wy,.1),r=rayon*m
    g.save();g.translate(x,y);g.rotate(-pente*dir);g.scale(dir,1)
    const corps=(o:number,couleur:string)=>{
      g.fillStyle=couleur;g.beginPath()
      g.arc(o,o,r,-Math.PI*.55,Math.PI*.55)
      for(let i=0;i<4;i++){
        const y0=r*(.9-.6*i),l=r*(1.25+.55*Math.sin(t*23+i*2.1)+(i%2?.5:0))
        g.quadraticCurveTo(-l*.5+o,y0+o,-l+o,y0-r*.16+o)
        g.quadraticCurveTo(-l*.45+o,y0-r*.34+o,-r*.28+o,y0-r*.55+o)
      }
      g.closePath();g.fill()
    }
    corps(m*.022,encre[1]);corps(0,encre[0])
    this.ecume(r*.12,0,r*.86,-1.35,1.5,r*.25,7,Math.floor(t*15),BLANC[0])
    g.restore()
  }
  dispose(){this.vider();this.blank()}
}
