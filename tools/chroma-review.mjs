/** Contrôle de valeurs du costume. Les références ne quittent pas le PC,
 * n'apparaissent pas dans le jeu et ne sont jamais échantillonnées comme texture.
 * Les bandes mesurées contiennent des matières différentes et des postures
 * légèrement différentes. Le rapport éclaire la retouche, sans note de qualité. */
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {config} from './config.mjs'
import {samplePlugins,trial} from './essayage.mjs'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const dir='output/teintes/'+(trial?'essai':'jeu')
await mkdir(dir,{recursive:true})
const cast=[['kiba',315,57,810,1.82,[192,358,520,605]],['smog',322,53,810,1.82,[181,345,508,662]],['echo',313,37,816,1.85,[176,326,521,622]]]
const html=await readFile('index.html')
const src=(await build({...config,write:false,plugins:samplePlugins,define:{__DEV__:'true'}})).outputFiles[0].contents
const browser=await chromium.launch({channel:'chrome'})
const log=[]
try{
  const page=await browser.newPage({deviceScaleFactor:1,serviceWorkers:'block'})
  await page.route('**/*',route=>{
    const f=new URL(route.request().url()).pathname
    return f==='/game.js'?route.fulfill({body:Buffer.from(src),contentType:'text/javascript'}):f==='/'?
      route.fulfill({body:html,contentType:'text/html'}):route.abort()
  })
  for(const [id,[name,x,y,f,h,split]] of cast.entries()){
    if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue
    await page.setViewportSize({width:4*x,height:1728})
    const scale=1.335*h/(f-y)
    await page.goto(`http://studio.local/?id=${id}&rest&pattern&clear&ortho=${864*scale}&y=${(f-432)*scale}&time=.7`)
    await page.waitForSelector('html[data-loaded="1"]',{state:'attached'})
    const ref=await readFile(`art/references/${name}-front.png`,'base64')
    const result=await page.evaluate(async({name,x,y,f,split,ref})=>{
      const img=new Image()
      img.src='data:image/png;base64,'+ref
      await img.decode()
      const canvas=document.createElement('canvas'),w=canvas.width=2*x,height=canvas.height=864
      const g=canvas.getContext('2d',{willReadFrequently:true})
      g.drawImage(img,0,0)
      const refPixels=g.getImageData(0,0,w,height).data
      g.clearRect(0,0,w,height)
      g.drawImage(document.querySelector('#view'),0,0,w,height)
      const viewPixels=g.getImageData(0,0,w,height).data
      const bg=[...refPixels.slice(0,3)]
      // Préserver le coton blanc du haori même lorsqu'il est plus proche
      // du ton du papier que le contour adjacent. Fond par propagation.
      const exterior=new Uint8Array(w*height)
      const queue=new Int32Array(w*height)
      let head=0,tail=0
      const visit=i=>{
        if(i<0||i>=w*height||exterior[i])return
        const base=4*i
        if(Math.max(Math.abs(refPixels[base]-bg[0]),Math.abs(refPixels[base+1]-bg[1]),Math.abs(refPixels[base+2]-bg[2]))>=18)return
        queue[tail++]=i;exterior[i]=1
      }
      visit(0);visit((f-24)*w+x);visit((f-51)*w+x)
      while(head<tail){
        const i=queue[head++]
        visit(i-1);visit(i+1);visit(i-w);visit(i+w)
      }
      const cuts=[y,...split,f-6]
      const sections=['tête','buste','taille','cuisse','jambe']
      const data=p=>[...Array(5)].map((_,a)=>{
        const lum=[],high=[],inks=[]
        let n=0,sat=0,dark=0
        for(let j=cuts[a];j<cuts[a+1];j++)for(let i=40;i<w-40;i++){
          const base=4*(i+j*w)
          const r=p[base],v=p[base+1],b=p[base+2]
          if(p[base+3]<160)continue
          if(p===refPixels&&exterior[i+j*w])continue
          const c=Math.max(r,v,b)-Math.min(r,v,b),l=.2126*r+.7152*v+.0722*b
          n++
          if(l<25)dark++
          if(c>=48&&l>60){sat++;continue}
          lum.push(l)
          if(l>=157)high.push(l)
          if(l>=25&&l<=118)inks.push([r,v,b])
        }
        lum.sort((a,b)=>a-b)
        const v=[.1,.5,.9].map(p=>Math.round(lum[Math.floor(p*lum.length)]))
        const body=[0,1,2].map(k=>Math.round(inks.reduce((s,c)=>s+c[k],0)/Math.max(1,inks.length)))
        return {size:n,lum:v,base:body,blacks:Math.round(1000*dark/n)/10,paper:Math.round(1000*high.length/n)/10,
          accent:Math.round(1000*sat/n)/10}
      })
      const a=data(refPixels),b=data(viewPixels)
      return sections.map((title,i)=>({name,title,reference:a[i],rendu:b[i]}))
    },{name,x,y,f,split,ref})
    log.push(...result)
    for(const {title,reference:a,rendu:b} of result)
      console.log(name,title,a.lum.join('/'),b.lum.join('/'),'RVB',b.base.map((p,i)=>p-a.base[i]).join('/'),'noir',a.blacks,b.blacks,'saturation',a.accent,b.accent)
  }
  await writeFile(dir+'/mesures.json',JSON.stringify(log,null,2))
}finally{await browser.close()}
