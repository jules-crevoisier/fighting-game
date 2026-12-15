import * as T from 'three'
import {shade as shadeProps} from './stage-shade'
import {Batch,canvas,Painting,glow,polygon,seed,tau,sides,text,type Ctx} from './stage-kit'

const w=2560,h=1024,mid=w/2,ringY=442
const stepX=[286,151,232,224],stepY=[228,164,174,191]
function sheen(c:Ctx,index:number){
  const rand=seed(39127+index)
  const base=['#fe894b','#5ce8ff','#7ff7bf','#abcde4'][index], bright=['#fff588','#ccffff','#edffae','#fffaff'][index]
  const band=(x:number,width:number,main:string,shine:string,alpha:number)=>{
    c.globalAlpha=alpha
    glow(c,x,265,width,692,main+'bd')
    for(let i=0;i<200;i++){
      const y=rand(49,h*.88),k=y/h
      const len=rand(5,91)*(.4+k*.98),start=x+rand(-1,1)*width*(.32+k*.16)-len/2
      const r=rand(4,17)*(1-k+.65)
      c.globalAlpha=alpha*rand(.12,.74)*(1-k*.84)
      polygon(c,rand()<.77?main:shine,[start,y],[start+len*.31,y-r*.6],[start+len,y-r*.39],[start+len*.66,y+r*.49],[start+len*.14,y+r*.31])
    }
  }
  c.save()
  c.globalCompositeOperation='screen'
  band(mid,335,base,bright,index===3?.62:.88)
  if(index===3){
    band(mid-88,152,'#ffc980','#fff4c7',.56)
    for(const s of sides)band(mid+s*412,114,'#ff762a','#ffde97',.78)
  }
  for(const s of sides){
    band(mid+s*362,114,index===1?'#ff3e6e':base,bright,.76)
    band(mid+s*715,210,base,bright,.54)
  }
  // La tache centrale se prolonge jusqu'aux semelles. Le reflet des
  // lanternes et celui de la neige se lisent encore côté caméra.
  c.globalAlpha=1
  glow(c,mid,ringY-58,474,192,['#ff973434','#40bcff31','#64e3c82c','#9dcaff49'][index])
  for(const s of sides){
    glow(c,mid+s*299,ringY+33,226,257,['#ef61912c','#ff609c35','#528fbc28','#4386ec39'][index])
  }
  c.restore()
}
function pad(c:Ctx){
  const random=seed(3789)
  c.save()
  c.translate(mid,ringY)
  // Quadrants de dégivrage et voie de guidage du fret.
  for(let i=0;i<4;i++){
    c.rotate(tau/4)
    c.lineWidth=7;c.strokeStyle='#e2f5ffbd'
    c.beginPath();c.arc(0,0,277,.029,tau/4-.029);c.stroke()
    c.lineWidth=3;c.strokeStyle='#ffc894cb'
    c.beginPath();c.arc(0,0,286,.196,tau/4-.196);c.stroke()
    for(let j=0;j<19;j++){
      c.save();c.rotate(j*tau/76)
      c.fillStyle=j%3?'#d0ecff86':'#fff1c7d5';c.fillRect(251,-2,j%3?7:15,4)
      c.restore()
    }
    c.fillStyle='#ff7334da';c.fillRect(275,-8,69,16)
    c.fillStyle='#ffd38dd4';c.fillRect(306,-8,4,16)
  }
  c.lineWidth=4;c.strokeStyle='#2739525a'
  c.beginPath();c.arc(0,0,228,0,tau);c.stroke()
  for(const s of sides){
    c.save();c.scale(s,1)
    // Marque de l'antenne. La parabole dédoublée reprend le signe du relais.
    for(let i=0;i<3;i++){
      const r=62+31*i
      c.strokeStyle='#deedff95';c.lineWidth=16
      c.beginPath();c.arc(0,0,r,-.693,.693);c.stroke()
    }
    c.fillStyle='#ff7234d0';c.fillRect(376,-295,24,589)
    c.fillStyle='#d5efffbb';c.fillRect(408,-295,5,589)
    for(let y=-276;y<293;y+=58){
      c.fillStyle='#ffd4b5cb';c.fillRect(381,y,14,24)
      polygon(c,'#fdfaff95',[428,y],[501,y-26],[501,y],[428,y+26])
    }
    c.restore()
    for(let i=-3;i<=3;i++){
      const x=626*i+s*264
      for(let j=0;j<5;j++){
        c.fillStyle='#e8f3ffc9'
        c.fillRect(x-9*j,-284,6,36)
      }
    }
    c.fillStyle='#82a6c4';c.fillRect(-1280,s*313,2560,4)
    c.fillStyle='#ffe9ce';c.fillRect(-1280,s*321,2560,6)
    for(let j=-9;j<=9;j++){
      const x=164*j+33
      c.fillStyle='#ffa678b5';c.fillRect(x,s*295,77,6)
      for(let k=0;k<6;k++){
        c.fillStyle='#182a42a0';c.fillRect(x+14*k,s*296,3,7)
      }
    }
  }
  for(let i=0;i<2;i++)text(c,'8',i*33-31,-49,29,101,'#e7f2ff7a')
  // Sous le givre, la peinture est arrachée par plaques plutôt que par points.
  for(let i=0;i<1127;i++){
    const x=random(-1251,1251),y=random(-339,339)
    const r=random(.8,17)
    polygon(c,'#41487259',[x-r,y],[x,y-r*.36],[x+r,y+r*.13],[x+r*.69,y+r*.43],[x-r*.61,y+3])
  }
  c.restore()
}
function frost(c:Ctx){
  const random=seed(924)
  for(let j=0;j<242;j++){
    const x=random(0,2560),y=random(74,892)
    const k=Math.min(1,Math.abs(y-ringY)/328)**2
    c.globalAlpha=k*.47+.127
    const r=random(12,82)
    const col=random()<.54?'#accded':'#c3dff1'
    polygon(c,col,[x-r,y-7],[x-r*.34,y-13],[x+r*.94,y-6],[x+r,y-3],
      [x+r*.14,y+3],[x+r*.32,y+9],[x-r*.52,y+13])
    for(let i=0;i<7;i++){
      const dx=x+random(-r,r),dy=y+random(-13,15)
      c.fillStyle='#efffffca';c.fillRect(dx,dy,random(2,34),random(1,2.1))
    }
  }
  c.globalAlpha=1
  for(const s of sides)for(let j=0;j<590;j++){
    const x=random(0,2560),y=ringY+s*random(339,442)
    const r=random(6,89)
    polygon(c,'#bcd6f3a5',[x-r,y],[x+r*.46,y-17],[x+r,y],[x+r*.62,y+12])
    polygon(c,'#ecffffbd',[x-r,y],[x+r*.15,y-11],[x+r,y-2],[x+r*.34,y+4])
  }
}
function marks(c:Ctx,index:number) {
  const rand=seed(1196)
  const color=['#fbc585','#69e6fa','#d9e958'][index]
  c.save()
  if(index===3)pad(c)
  else if(index===1) {
    c.translate(mid,ringY)
    c.strokeStyle='#7ed6fa77'
    for(const r of [153,163,295,312,319]){
      c.lineWidth=r===312?6:2
      c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
    }
    for(let i=0;i<24;i++){
      c.rotate(tau/24);c.fillStyle=i%3?'#a1a1ff57':'#7efcff8f'
      c.fillRect(173,-2,i%3?16:111,4)
      c.fillRect(321,-6,9,12)
      if(i%3===0)polygon(c,'#73f2ffc2',[258,0],[263,-14],[270,0],[263,14])
    }
    for(let i=0;i<3;i++){
      c.rotate(tau/3)
      polygon(c,'#5eaff480',[-9,-17],[70,-127],[73,-53],[36,-11],[64,-1])
    }
  } else {
    c.fillStyle=color+'ad'
    for(let x=28;x<w;x+=255)c.fillRect(x,ringY+13,113,8)
    for(const s of sides){
      c.save();c.translate(mid,ringY);c.scale(s,1)
      for(let j=0;j<3;j++){
        const a=341+j*52
        polygon(c,color+'9d',[a,-94],[a+22,-94],[a+91,7],[a+22,108],[a,108],[a+68,7])
      }
      c.restore()
    }
    c.fillStyle='#ffdfb07e';c.fillRect(0,ringY-178,w,8)
    c.fillRect(0,ringY+170,w,8)
    c.fillStyle='#241f4099';c.fillRect(0,ringY-226,w,38)
    for(let x=0;x<w;x+=56){
      polygon(c,color+'a0',[x,ringY-226],[x+31,ringY-226],[x+6,ringY-188],[x-25,ringY-188])
    }
    for(let j=0;j<14;j++){
      const x=j*212+36
      if(index===2)text(c,'93',x,ringY+204,167,133,'#a8c0a475')
      else text(c,'E0',x,ringY+217,164,108,'#9090b66f')
    }
  }
  c.restore()
  // Shallow scuffing and elongated wet patches, aligned with the plane.
  for(let i=0;i<4900;i++){
    const x=rand(0,w),y=rand(0,h),a=rand(1,16),b=rand(1,4)
    c.fillStyle=rand()<.48?'#120f2c33':'#ffcecf26'
    c.fillRect(x,y,a,b)
  }
}
function panels(c:Ctx,index:number) {
  const rand=seed(19315)
  const line=['#211932','#0e193f','#112435','#1b3657'][index],edge=['#b084a0','#776ce6','#73bbb0','#a4def7'][index]
  const dx=stepX[index],dy=stepY[index]
  for(let i=0;i<8;i++){
    for(let j=-1;j<18;j++){
      const x=j*dx+(i%2)*dx/2,y=i*dy+18
      c.fillStyle=rand()<.62?'#00000012':'#fff0bb0c';c.fillRect(x,y,dx,dy)
      c.fillStyle=line+'bf'
      c.fillRect(x,y,dx,4);c.fillRect(x,y,3,dy)
      c.fillStyle=edge+'82'
      c.fillRect(x,y+5,dx,2);c.fillRect(x+4,y,1,dy)
      if(index===1) {
        polygon(c,line+'ac',[x,y],[x+15,y],[x+37,y+7],[x+18,y+6],[x+11,y+21],[x,y+13])
      } else {
        for(const ox of [14,dx-14])for(const oy of [15,dy-14]){
          c.fillStyle=line;c.fillRect(x+ox-3,y+oy-3,7,7)
          c.fillStyle=edge;c.fillRect(x+ox-3,y+oy+3,7,2)
        }
        if(index===3){
          for(let k=0;k<6;k++){
            c.fillStyle='#18375d99'
            c.fillRect(x+dx/2+12*k-36,y+12,7,9)
            c.fillStyle='#d6feff89'
            c.fillRect(x+dx/2+12*k-36,y+21,7,2)
          }
          c.fillStyle='#1f2c487a'
          c.fillRect(x+17,y+dy/2-13,5,31)
          c.fillRect(x+dx-17,y+dy/2-13,5,31)
        }
        if(index===2){
          c.strokeStyle='#111f32b6';c.lineWidth=3
          c.strokeRect(x+26,y+16,dx-52,dy-30)
          for(let k=0;k<8;k++){
            c.fillStyle='#132937a3';c.fillRect(x+37+k*11,y+36,7,48)
            c.fillStyle='#6eb3a192';c.fillRect(x+37+k*11,y+84,7,2)
          }
        }
      }
    }
  }
}
function paintDeck(index:number,density:number) {
  const c=canvas(w,h,density)
  const pal=[
    ['#5a3655','#906079','#72516a','#36294a','#191b33'],
    ['#2d2758','#4b4d95','#3f4074','#252253','#15162e'],
    ['#235662','#4b7773','#365569','#213d4a','#162134'],
    ['#8295b6','#87b4d7','#54789e','#255283','#163256']
  ][index]
  const g=c.createLinearGradient(0,0,0,h)
  for(let i=0;i<pal.length;i++)g.addColorStop([0,.15,.39,.61,1][i],pal[i])
  c.fillStyle=g;c.fillRect(0,0,w,h)
  marks(c,index);sheen(c,index);panels(c,index)
  if(index===3)frost(c)
  shadeProps(c,index)
  const shade=c.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,'#191329cc');shade.addColorStop(.24,'#1d103900');shade.addColorStop(.72,'#0909214a');shade.addColorStop(1,'#0a0719c8')
  c.fillStyle=shade;c.fillRect(0,0,w,h)
  return c
}
export function deck(root:T.Group,index:number,density=1) {
  const t=new Painting(()=>paintDeck(index,density))
  t.anisotropy=4
  const b=new Batch(),y=-.009
  const dx=stepX[index],dy=stepY[index]
  // The deck is a set of raised slabs with recessed joints, not one plane.
  // Keep the common world-space projection across all tiles for the markings.
  const cut=(v:number,limit:number)=>Math.max(0,Math.min(limit,v))
  const bevel=['#cda2b6','#a8a4ff','#aae9e6','#d8fcff'][index]
  const grout=['#584362','#443972','#426772','#3d5073'][index]
  for(let i=-1;i<=Math.ceil(h/dy);i++){
    const py=i*dy+18,pt=cut(py,h),pb=cut(py+dy,h)
    if(pb<=pt)continue
    for(let j=-1;j<Math.ceil(w/dx);j++){
      const px=j*dx+(i%2)*dx/2,pl=cut(px,w),pr=cut(px+dx,w)
      if(pr<=pl)continue
      const xl=pl/128-10+.006,xr=pr/128-10-.006,zt=pt/128-3.45+.006,zb=pb/128-3.45-.006
      b.quad([xl,y,zb],[xr,y,zb],[xr,y,zt],[xl,y,zt],'#ffffff','#ffffff',pl/w,1-pb/h,pr/w,1-pt/h)
      b.quad([xl,y-.014,zb+.006],[xr,y-.014,zb+.006],[xr,y,zb],[xl,y,zb],grout,bevel,pl/w,1-pb/h,pr/w,1-pb/h)
      b.quad([xl,y-.014,zt-.006],[xr,y-.014,zt-.006],[xr,y,zt],[xl,y,zt],grout,'#ffffff',pl/w,1-pt/h,pr/w,1-pt/h)
      for(const s of sides) {
        const x=s===-1?xl:xr,u=s===-1?pl/w:pr/w
        b.quad([x+s*.006,y-.014,zb],[x+s*.006,y-.014,zt],[x,y,zt],[x,y,zb],grout,bevel,u,1-pb/h,u,1-pt/h)
      }
    }
  }
  const end=index===3?10:30
  b.quad([-end,-.025,4.55],[end,-.025,4.55],[end,-.025,-3.45],[-end,-.025,-3.45],'#1e2133','#4a4660')
  if(index!==3)for(const x of [-20,20]){
    b.quad([x-10,y,4.55],[x+10,y,4.55],[x+10,y,-3.45],[x-10,y,-3.45],'#ffffff')
  }
  b.build(root,'Piste',t)
}
