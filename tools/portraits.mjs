// Génère les seize vignettes dans un contexte WebGL isolé, sans réseau.
// node tools/portraits.mjs [--force]
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { config } from './config.mjs'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const fichier=fileURLToPath(import.meta.url)
const racine=resolve(dirname(fichier),'..')
const destination=join(racine,'assets','portraits')
const liste=['kiba','smog','echo','oni'].flatMap(h=>[h,h+'1',h+'2',h+'3'])
const empreinte=source=>createHash('sha256').update(source).digest('hex')
const programme=String.raw`
import * as T from 'three'
import { Performer } from './src/performer'
import { model } from './src/wardrobe'
import { wear } from './src/lookbook'
import { cast } from './src/data'

window.creerPortraits=async()=>{
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.setClearColor(0,0)
  const segment=896
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(21,1,.1,15)
  const surface=document.createElement('canvas'),sortie=document.createElement('canvas')
  surface.width=surface.height=segment
  const preparation=surface.getContext('2d')!,ctx=sortie.getContext('2d')!
  const cible=new T.WebGLRenderTarget(segment,segment,{
    depthBuffer:true,samples:Math.min(4,renderer.capabilities.maxSamples)
  })
  const image=preparation.createImageData(segment,segment)
  const pixels=new Uint8Array(4*segment**2)
  const resultats=[]
  try{
    for(let i=0;i<cast.length;i++){
      await model(i).ready
      for(let skin=0;skin<4;++skin){
      const taille=skin===0?448:256
      sortie.width=sortie.height=taille
      ctx.imageSmoothingEnabled=true
      ctx.imageSmoothingQuality='high'
      const f=new Performer(i,skin)
      scene.add(f.root)
      const y=[2.033,2.035,2.082,2.113][i]
      const angle=[.244,.263,-.253,.278][i]
      camera.position.set(0,y,[2.32,2.279,2.298,2.748][i])
      camera.lookAt(0,y,0)
      f.root.rotation.y=angle
      f.root.rotation.z=-.048
      f.root.position.x=-.13
      wear(f,.3,0)
      renderer.setRenderTarget(cible)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      renderer.readRenderTargetPixels(cible,0,0,segment,segment,pixels)
      for(let j=0;j<segment;j++) {
        image.data.set(pixels.subarray(j*4*segment,(j+1)*4*segment),(segment-1-j)*segment*4)
      }
      // La résolution MSAA mélange les contours opaques et le fond transparent.
      // ImageData attend des composantes droites, sans le poids de couverture.
      for(let j=0;j<image.data.length;j+=4){
        const a=image.data[j+3]
        if(a>0&&a<255){
          const gain=255/a
          for(let c=0;c<3;c++)image.data[j+c]*=gain
        }
      }
      preparation.putImageData(image,0,0)
      ctx.clearRect(0,0,taille,taille)
      ctx.drawImage(surface,0,0,taille,taille)
      const controle=ctx.getImageData(0,0,taille,taille).data
      let visible=0,net=0
      for(let k=3;k<controle.length;k+=4){
        if(controle[k]>127)visible++
        if(controle[k]>230&&Math.max(controle[k-1],controle[k-2],controle[k-3])>132)net++
      }
      if(visible<taille**2*.12||visible>taille**2*.988||net<160||renderer.getContext().isContextLost())
        throw Error('Vignette invalide pour '+cast[i].name)
      const url=sortie.toDataURL('image/webp',skin===0?.984:.95)
      if(!url.startsWith('data:image/webp;base64,'))throw Error('Conversion WebP indisponible')
      resultats.push({nom:cast[i].name.toLowerCase()+(skin||''),pixels:visible,url})
      f.dispose()
      }
    }
    return resultats
  }finally{
    cible.dispose()
    renderer.dispose()
  }
}
`

async function preparer() {
  const sources=await build({...config,write:false,absWorkingDir:racine,entryPoints:undefined,
    stdin:{contents:programme,resolveDir:racine,loader:'ts',sourcefile:'portraits.ts'},
    define:{__DEV__:'false'},minify:true,legalComments:'none',treeShaking:true,
    // Première génération possible même lorsque les vignettes sont absentes.
    plugins:[{name:'sans-portraits',setup(b){
      b.onResolve({filter:/assets\/portraits\/[a-z]+[123]?\.webp$/},({path})=>({path,namespace:'vignette'}))
      b.onLoad({filter:/.*/,namespace:'vignette'},()=>({contents:'',loader:'text'}))
    }}]})
  return sources.outputFiles[0].contents
}

async function remplacer(nom,contenu) {
  const cible=join(destination,nom),temp=join(destination,'.'+randomUUID()+'.tmp')
  await writeFile(temp,contenu,{flag:'wx'})
  await rename(temp,cible)
}

export async function actualiserPortraits(force=false) {
  const contenu=await preparer(), cle=empreinte(contenu)
  const precedent=await readFile(join(destination,'sources.json'),'utf8').then(JSON.parse).catch(()=>null)
  if(!force&&precedent?.cle===cle) {
    const intacts=await Promise.all(liste.map(async nom=>{
      const octets=await readFile(join(destination,nom+'.webp')).catch(()=>null)
      return octets&&empreinte(octets)===precedent.images?.[nom]?.sha256
    }))
    if(intacts.every(Boolean)) {
      console.log('Portraits WebP à jour · '+cle.slice(0,12))
      return false
    }
  }

  const options={headless:true,args:['--mute-audio']}
  const navigateur=await chromium.launch({...options,channel:'chrome'}).catch(()=>chromium.launch(options))
  try{
    const contexte=await navigateur.newContext({serviceWorkers:'block',reducedMotion:'no-preference'})
    const origine='http://127.0.0.1:5188'
    await contexte.route('**/*',route=>{
      const adresse=route.request().url()
      if(adresse===origine+'/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><script src="rendu.js"></script>'})
      if(adresse===origine+'/rendu.js')return route.fulfill({contentType:'text/javascript',body:Buffer.from(contenu)})
      return route.abort()
    })
    const page=await contexte.newPage(),erreurs=[]
    page.on('pageerror',e=>erreurs.push(e.message))
    page.on('console',e=>{if(e.type()==='error')erreurs.push(e.text())})
    await page.goto(origine)
    if(erreurs.length)throw Error(erreurs.join('\n'))
    const resultat=await page.evaluate(()=>window.creerPortraits())
    if(erreurs.length)throw Error(erreurs.join('\n'))
    if(resultat.map(x=>x.nom).join(',')!==liste.join(','))throw Error('Ordre des personnages à vérifier')
    const images={}
    await mkdir(destination,{recursive:true})
    for(const {nom,url,pixels} of resultat) {
      const octets=Buffer.from(url.split(',')[1],'base64')
      if(octets.length<1500||octets.toString('ascii',8,12)!=='WEBP')throw Error('Image vide '+nom)
      images[nom]={sha256:empreinte(octets),octets:octets.length,pixels}
      await remplacer(nom+'.webp',octets)
    }
    await remplacer('sources.json',JSON.stringify({cle,images},null,2)+'\n')
    console.log('16 portraits 448 et 256 px · '+cle.slice(0,12)+' · '+Object.values(images).reduce((s,i)=>s+i.octets,0)+' octets')
    return true
  }finally{await navigateur.close()}
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  await actualiserPortraits(process.argv.includes('--force'))
}
