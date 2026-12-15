// Prévisualisation d'une série d'essai hors du dossier d'assets de publication.
// FANGSHIFT_TRIAL=1 est limité aux commandes de contrôle et au serveur local.
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,sep} from 'node:path'
export const trial=process.env.FANGSHIFT_TRIAL==='1'
export const sampleURL=trial&&process.env.FANGSHIFT_RUN?pathToFileURL(resolve(process.env.FANGSHIFT_RUN)+sep):new URL(trial?'../output/essayage/':'../',import.meta.url)
export const sampleRoot=fileURLToPath(sampleURL)
export const samplePlugins=trial?[{name:'essayage',setup(b){
  b.onResolve({filter:/assets\/(kiba|echo|smog|oni)(-map|-print)?\.(mesh|form|fold|sleeve|drape|webp)$/},({path})=>{
    const file=path.split('/').pop()
    return {path:sampleRoot+'assets/'+file}
  })
  b.onResolve({filter:/^\.\/palette-data$/},()=>({path:sampleRoot+'src/palette-data.ts'}))
}}]:[]
