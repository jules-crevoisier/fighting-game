// Les combattants du jeu : leur nom, et ce qui n'appartient qu'à eux dans l'image.
import {BRAISE,GLACE} from './effets'
export type Id='bagarreuse'|'boxeur'|'ninja'
type Trois=[string,string,string]
/** Les couleurs des coups appartiennent à celui qui frappe : éclats, traînées, lueur, silhouettes de l'impact, aura. */
export type Encre={gerbe:typeof BRAISE,lame:[string,string],arc:Trois,lueur:string,corps:[string,string,string,string],impact:string,aura:[string,string]}
export const FEU:Encre={gerbe:BRAISE,lame:['#ff7a1e','#ffd23c'],arc:['#fff3dc','#ff5a48','#2a0a30'],lueur:'#ff8a3c',corps:['#3a0524','#d3173c','#ff7a35','#ffe7a0'],impact:'#ff2338',aura:['#ff8420','#ff2436']}
export const FROID:Encre={gerbe:GLACE,lame:['#2a8cff','#7df5e6'],arc:['#effffb','#38c6ff','#0c1140'],lueur:'#5ad8ff',corps:['#050f3d','#1450d8','#35c6ff','#ecffff'],impact:'#1668ff',aura:['#9df6ff','#2273ff']}
export type Perso={nom:string,/** Nom du même combattant en face, dans ses autres couleurs. */double:string,encre:Encre,/** Fond du gros plan : ombre et lumière. */voile:[string,string],/** Cadre de la victoire : hauteur vue, et décalage sous la tête. */victoire:[number,number]}
export const PERSOS:Record<Id,Perso>={
  bagarreuse:{nom:'BAGARREUSE',double:'RIVALE',encre:FEU,voile:['#170a45','#6a49f2'],victoire:[.95,-.03]},
  boxeur:{nom:'BOXEUR',double:'RIVAL',encre:FEU,voile:['#032a1a','#149a5c'],victoire:[1.0,-.08]},
  ninja:{nom:'NINJA',double:'OMBRE ROUGE',encre:FROID,voile:['#04263f','#12a3c9'],victoire:[.72,.04]},
}
