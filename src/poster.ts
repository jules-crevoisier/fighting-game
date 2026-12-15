import {back} from './viewport'
import {flourish} from './poster-ink'
import {cast} from './data'
export type Print='archive'|'lobby'|'codex'|'draft'|'page'|'result'|'versus'
const RED=['#ef372d','#b0e856','#ff527d','#7844ee']
const BLACK='#111019',PAPER='#e9e9df'
let signature=''
function random(seed:number){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}
// Serigraphic environments are drawn at display resolution and retained between frames.
let grain:HTMLCanvasElement|undefined
function film(){
  if(!grain){
    const c=grain=document.createElement('canvas')
    c.width=c.height=256
    const g=c.getContext('2d')!,bits=g.createImageData(256,256),rng=random(1842)
    for(let i=0;i<bits.data.length;i+=4){
      const k=rng()>.57?235:21
      bits.data.set([k,k,k+10,Math.floor(rng()**2*36)],i)
    }
    g.putImageData(bits,0,0)
  }
  return grain
}
import {accent as dyeAccent} from './dyes'
export function wakeInk(id:number,skin:number){
  flourish(back,'lobby',id,skin,skin?dyeAccent(id,skin):RED[id],true)
}
export function print(style:Print,id:number,skin=0,accent=''){
  const {width:w,height:h}=back
  const hash=[w,h,style,id,skin,accent].join('/')
  if(hash===signature)return
  signature=hash
  const ctx=back.getContext('2d',{alpha:false})!
  const H=1000,W=H*w/h
  const rnd=random(614)
  const c=accent||(skin?dyeAccent(id,skin):RED[id])
  const poly=(p:number[],col:string)=>{
    ctx.beginPath();ctx.moveTo(p[0],p[1])
    for(let j=2;j<p.length;j+=2)ctx.lineTo(p[j],p[j+1])
    ctx.closePath();ctx.fillStyle=col;ctx.fill()
  }
  const rect=(x:number,y:number,a:number,b:number,col:string)=>{
    ctx.fillStyle=col;ctx.fillRect(x,y,a,b)
  }
  const line=(x:number,y:number,a:number,b:number,col:string,d=1)=>{
    ctx.strokeStyle=col;ctx.lineWidth=d;ctx.beginPath()
    ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
  }
  function dots(x:number,y:number,rad:number,col:string,spacing=9,r=4){
    ctx.save();ctx.translate(x,y);ctx.rotate(-.227)
    ctx.fillStyle=col
    for(let a=-rad;a<=rad;a+=spacing){
      ctx.beginPath()
      for(let b=-rad;b<=rad;b+=spacing){
        const dist=(a*a+b*b)/(rad*rad)
        if(dist>=1)continue
        const radius=r*(1-dist)**1.39
        if(radius<.42)continue
        ctx.moveTo(a+radius,b);ctx.arc(a,b,radius,0,2*Math.PI)
      }
      ctx.fill()
    }
    ctx.restore()
  }
  function city(base:number,s:number,col:string,window:string){
    ctx.save()
    ctx.translate(-100,base);ctx.scale(s,s)
    for(let x=0;x<W/s+440;){
      const a=26+rnd()**1.35*136,b=43+rnd()**2*235
      const top=-b
      rect(x,top,a,b+820,col)
      if(rnd()>.2)rect(x+4,top-12,a*.53,12,col)
      if(rnd()>.17){
        const mast=x+a*.75,h=16+rnd()**1.36*92
        rect(mast,top-h,2,h,col)
        if(h>60){rect(mast-4,top-h+20,10,6,col);rect(mast-.5,top-h-3,3,3,c)}
      }
      const k=Math.round(rnd()*3)+2
      for(let j=1;j<b/10;j++)for(let i=0;i<k;i++){
        if(rnd()>.59)rect(x+(i+.17)*a/k,top+10*j,a/k*.62,3,window)
      }
      if(a>114){
        poly([x,top,x+14,top-68,x+18,top-68,x+23,top],col)
        line(x+15,top-57,x+55,top-156,col,3)
        line(x+15,top-61,x+15,top-177,col,2)
      }
      x+=a-1
    }
    ctx.restore()
  }
  function tower(x:number,y:number,k:number,col:string){
    ctx.save();ctx.translate(x,y);ctx.scale(k,k)
    for(const s of [-1,1]){
      line(s*67,0,s*7,-258,col,6)
      let w=67
      for(let j=0;j<7;j++){
        line(s*w,-j*36,-s*(w-8),-j*36-36,col,2)
        line(s*w,-j*36,-s*w,-j*36,col,2)
        w-=8.33
      }
      line(0,-201,s*41,-127,col,4)
      line(s*13,-262,s*3,-311,col,3)
    }
    rect(-15,-264,30,7,col);rect(-10,-298,20,6,col);rect(-2,-390,4,94,col)
    rect(-5,-373,10,44,col);rect(-3,-397,6,6,c)
    for(let i=0;i<4;i++){rect(-26,-223+i*26,52,4.7,col);rect(-29,-221+i*26,58,1.6,col)}
    ctx.restore()
  }
  function cable(x:number,y:number,to:number,ty:number,drop:number,col:string,d:number){
    ctx.strokeStyle=col;ctx.lineWidth=d;ctx.beginPath()
    ctx.moveTo(x,y);ctx.quadraticCurveTo((x+to)*.5,(y+ty)*.5+drop,to,ty);ctx.stroke()
  }
  function splatter(x:number,y:number,r:number,col:string,num=114){
    ctx.save();ctx.translate(x,y)
    ctx.fillStyle=col
    for(let i=0;i<num;i++){
      const a=rnd()*Math.PI*2,l=rnd()**2*r
      const sz=(.3+Math.pow(rnd(),5)*11)*(.33+(1-l/r)*.78)
      ctx.beginPath()
      ctx.ellipse(Math.cos(a)*l,Math.sin(a)*l*.68,sz*.78,sz*1.72,.91,0,2*Math.PI)
      ctx.fill()
    }
    ctx.restore()
  }
  function smear(x:number,y:number,length:number,width:number,ang:number,col:string){
    ctx.save();ctx.translate(x,y);ctx.rotate(ang)
    poly([0,0,length,.09*width,length*.88,width,0,width*.9],col)
    for(let i=0;i<64;i++){
      const f=rnd(),b=width*f
      const a=(rnd()-.55)*length*.16
      const stretch=length*(1.12-f*.15-rnd()*.31)
      poly([a,b,a+stretch,b+rnd()*17,a+stretch*(.87+rnd()*.12),b+3+rnd()*11,a,b+width*.063],col)
    }
    ctx.restore()
  }
  function disk(x:number,y:number,r:number){
    const paint=ctx.createLinearGradient(x,y-r,x-.11*r,y+r)
    paint.addColorStop(0,c);paint.addColorStop(1,id===0&&!skin?'#ff5a37':c)
    ctx.fillStyle=paint;ctx.beginPath()
    for(let i=0;i<=462;i++){
      const a=i/462*Math.PI*2,l=r+Math.sin(a*7)*2+rnd()*3
      ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l)
    }
    ctx.fill();ctx.save();ctx.clip()
    dots(x+r*.76,y-r*.27,r*.78,'#21101e36',8.52,4.35)
    dots(x-r*.68,y+r*.53,r*.87,'#fffff76c',7,3.8)
    for(let i=0;i<95;i++){
      const d=(rnd()-.5)*r*1.92
      const wide=Math.sqrt(r*r-d*d)
      const l=rnd()>.5?1:-1
      rect(x+l*wide,d+y,-l*(10+rnd()**3*scratchSpan),.3+rnd()*2.2,'#19172535')
    }
    ctx.restore()
  }
  const scratchSpan=Math.min(196,W*.15)
  ctx.setTransform(w/W,0,0,h/H,0,0)
  rect(0,0,W,H,'#15141c')
  const bg=ctx.createRadialGradient(W*.27,527,50,W*.33,550,1075)
  bg.addColorStop(0,'#262633');bg.addColorStop(1,'#0b0b11')
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
  ctx.save()
  ctx.globalAlpha=.52
  city(765,1.22,'#171722','#34343e')
  tower(W*.373,871,.91,'#101019')
  city(934,1.05,'#0b0c13','#444554')
  dots(0,84,493,'#06060e9f',9,4.2)
  dots(.274*W,1060,603,'#0b0a14',8,3.8)
  for(let i=0;i<26;i++){
    const x=rnd()*.68*W,y=rnd()*H
    line(x-316,y+346,x,y,'#b3c3d414',rnd()*1.7)
  }
  ctx.restore()
  if(style==='page'){
    dots(W*1.023,-83,665,'#080810',9,4.3)
    smear(W*.59,1121,W*.82,155,-.81,'#30303d')
    smear(W*.855,1152,W*.5,302,-.917,'#0c0b10')
    splatter(W*.91,913,314,'#07070b')
  }else{
    const left=style==='draft'||style==='result'
    const center=style==='archive'?.821:style==='codex'?.48:left?.27:style==='versus'?.5:.683
    const x=W*center
    const cut=style==='archive'?.642:style==='codex'?.13:left?.727:style==='versus'?0:.435
    ctx.save()
    if(left){ctx.translate(W,0);ctx.scale(-1,1)}
    const seam=W*(left?1-cut:cut)
    const edge=(y:number)=>seam+(.48*H-y)*(style==='archive'?.334:.57)
    ctx.beginPath()
    for(let y=-10;y<=H+12;y+=6){
      const a=edge(y)+rnd()*39+Math.cos(y*.029)*19
      ctx.lineTo(a,y)
    }
    ctx.lineTo(W+10,H+10);ctx.lineTo(W+10,-10);ctx.closePath();ctx.clip()
    const pg=ctx.createLinearGradient(0,0,W,H);pg.addColorStop(0,'#bdbbc1')
    pg.addColorStop(.59,PAPER);pg.addColorStop(1,'#c7c5c6')
    ctx.fillStyle=pg;ctx.fillRect(0,0,W,H)
    const mid=left?W-x:x
    dots(W+18,-41,370,'#847f8a5c',8.2,3.51)
    ctx.globalAlpha=.15
    city(691,1.2,'#515166','#e9e9df')
    tower(W-197,660,.932,'#393743')
    ctx.globalAlpha=1
    disk(mid+53,425,Math.min(W*.225,365))
    ctx.globalAlpha=.53
    city(799,1.06,'#504c5e','#aaa9ae')
    tower(W*.864,784,1.35,'#312c39')
    ctx.globalAlpha=1
    city(965,1.23,'#272633','#71707c')
    for(let j=0;j<3;j++){
      const y=43+j*18
      cable(W+48,y,W-442,498,159-26*j,'#343040',j===0?3.5:1.55)
      cable(W*.37,-259+j*91,W*.68,328,238-26*j,'#4e4b54',2)
    }
    const pole=W-83
    poly([pole-7,146,pole+3,145,pole-71,897,pole-92,897],BLACK)
    for(let j=0;j<4;j++){
      const y=196+49*j
      line(pole-57,y,pole+32,y-17,BLACK,j===1?10:4)
      rect(pole-51,y-12,7,9,BLACK)
      rect(pole-45,y-12,3,8,BLACK)
      cable(pole-51,y,W-645,y+513,173+j*17,BLACK,j===0?4:1.86)
    }
    smear(W-341,1029,812,212,-.811,BLACK)
    splatter(W-101,815,207,BLACK)
    splatter(W-100,875,140,c,25)
    ctx.restore()
    ctx.save()
    if(left){ctx.translate(W,0);ctx.scale(-1,1)}
    if(style!=='versus'){
      for(const [dy,width,ang,color] of [[85,59,-1.092,BLACK],[62,21,-1.094,BLACK],[-41,9,-1.117,c],[375,81,-.981,BLACK],[218,22,-1.013,BLACK],[90,30,-1.02,BLACK]] as const){
        const yy=938+dy
        smear(edge(yy)-17,yy,1448,width,ang,color)
      }
      splatter(edge(227)+44,212,190,BLACK)
      splatter(edge(524)+72,517,218,BLACK)
      splatter(edge(658)+102,618,138,c,31)
      splatter(edge(910)+136,908,274,BLACK)
      splatter(edge(128)-46,196,126,PAPER,25)
    }
    ctx.restore()
    if(style==='codex'){
      const shade=ctx.createLinearGradient(W*.515,0,W*.677,0)
      shade.addColorStop(0,'#14121b00');shade.addColorStop(.58,'#14121be8');shade.addColorStop(1,'#14121b')
      ctx.fillStyle=shade;ctx.fillRect(W*.515,0,W*.485,H)
      dots(W,1060,520,'#090911',8,4.6)
    }
    if(style==='draft'||style==='result'){
      const shade=ctx.createLinearGradient(W*.36,0,W*.612,0)
      shade.addColorStop(0,'#15141c00');shade.addColorStop(.68,'#15141ce8');shade.addColorStop(1,'#15141c')
      ctx.fillStyle=shade;ctx.fillRect(W*.35,0,W*.65,H)
      dots(W,-29,488,'#090911',8,4.6)
      splatter(W,964,220,BLACK)
    }
    const shade=ctx.createLinearGradient(0,0,0,H)
    shade.addColorStop(0,'#0b0a1077');shade.addColorStop(.156,'#14121b00');shade.addColorStop(.78,'#14121b00');shade.addColorStop(1,'#0b0a10ab')
    ctx.fillStyle=shade;ctx.fillRect(0,0,W,H)
  }
  ctx.setTransform(1,0,0,1,0,0)
  ctx.fillStyle=ctx.createPattern(film(),'repeat')!;ctx.fillRect(0,0,w,h)
  flourish(back,style,id,skin,c)
}
