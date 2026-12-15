/**
 * Vérification des quatre scènes déjà créées, sans les enregistrer.
 * node tools/controle-blender.mjs [--film=output/blender/prises/...] [--qualite] [--blender=...]
 */
import {build} from 'esbuild'
import {spawnSync} from 'node:child_process'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {runInThisContext} from 'node:vm'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {config} from './config.mjs'

const racine=fileURLToPath(new URL('../',import.meta.url))
process.chdir(racine)
if(process.argv.includes('--aide')){
  console.log(`Vérifier quatre scènes Blender 5.2 et leurs échanges avec le jeu
--film=output/blender/prises/...     Vérifier aussi la série 1080p60 des quatre portraits
--qualite                           Mesurer les coupes et la fidélité aux PNG avec libvmaf
--blender=chemin                     Exécutable Blender si absent du PATH
--python=chemin                      Exécutable Python avec Pillow
Le rapport est écrit dans output/blender/bilan-final.json.`)
  process.exit(0)
}
const options=new Map()
for(const mot of process.argv.slice(2)){
  if(mot==='--qualite'){options.set('qualite',true);continue}
  const paire=mot.match(/^--(film|blender|python|grilles)=(.+)$/)
  if(!paire)throw Error('Option inconnue '+mot)
  options.set(paire[1],paire[2])
}
if(options.has('qualite')&&!options.has('film'))throw Error('Indiquer --film=... avec --qualite')
const sha=b=>createHash('sha256').update(b).digest('hex')

async function grilles(dossier){
  // Charger la vraie classe Drape dans Node. Le code du jeu et les octets
  // des deux champs sont assemblés en mémoire et ne touchent jamais dist.
  const programme=await build({entryPoints:['src/pleats.ts'],write:false,bundle:true,target:config.target,
    loader:config.loader,format:'iife',globalName:'Coutures',platform:'browser'})
  const {chart,Drape}=runInThisContext(programme.outputFiles[0].text+'\nCoutures')
  const sources={'pleats.ts':sha(readFileSync('src/pleats.ts'))}
  for(const [nom,id] of [['smog',1],['echo',2]]){
    const charger=(base,ext)=>{
      const fichier=nom+ext,donnees=readFileSync(join(base,fichier))
      sources[fichier]=sha(donnees)
      return donnees
    }
    const packed=charger('assets','.mesh'),deco=gunzipSync(packed)
    const form=gunzipSync(charger('assets','.form'))
    charger('assets','.drape')
    charger('assets','.sleeve')
    const field=chart(id,packed,form,new Int8Array(form.length*3/7))
    if(!field)throw Error(nom+' • champ de drapé absent ou incompatible')
    const piece=new Drape(field),poses=JSON.parse(charger('output/mesh','.poses.json'))
    const bind=Array.from({length:15},(_,j)=>new T.Vector3().fromArray([0,4,8].map(x=>
      deco.readFloatLE(8+12*j+x))).multiplyScalar(poses.scale))
    const suite=[]
    for(const clip of poses.clips)for(const frame of clip.frames){
      piece.fit(bind,frame.bones.map(b=>new T.Matrix4().fromArray(b)))
      suite.push(Buffer.from(piece.bytes))
    }
    piece.dispose()
    console.log(nom,suite.length,'poses du jeu',field.w+' × '+field.h)
    writeFileSync(join(dossier,nom+'.rgba'),Buffer.concat(suite),{flag:'wx'})
  }
  writeFileSync(join(dossier,'sources.json'),JSON.stringify(sources),{flag:'wx'})
}

if(options.has('grilles')){
  await grilles(resolve(options.get('grilles')))
}else{
  const local=join(process.env.ProgramFiles||'C:\\Program Files','Blender Foundation','Blender 5.2','blender.exe')
  const blender=options.get('blender')||process.env.BLENDER|| (existsSync(local)?local:'blender')
  const python=options.get('python')||process.env.PYTHON||(process.platform==='win32'?'python':'python3')
  const args=['art/atelier/blender_controle.py','--blender',blender,'--node',process.execPath]
  if(options.has('film'))args.push('--film',resolve(options.get('film')))
  if(options.has('qualite'))args.push('--qualite')
  const r=spawnSync(python,args,{stdio:'inherit',windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'}})
  if(r.error)throw r.error
  process.exitCode=r.status??1
}
