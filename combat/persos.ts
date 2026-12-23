// Les combattants du jeu : leur nom, et ce qui n'appartient qu'à eux dans l'image.
import {Vector3} from 'three'
import {BRAISE,GLACE,FRANCHE,GRANDE,type Lame} from './effets'
import type {NomCoup,Style} from './duel'
export type Id='bagarreuse'|'boxeur'|'ninja'|'colosse'|'artificiere'|'lutteur'
type Trois=[string,string,string]
/** Les couleurs des coups appartiennent à celui qui frappe : éclats, traînées, lueur, silhouettes de l'impact, aura. */
export type Encre={gerbe:typeof BRAISE,lame:[string,string],arc:Trois,lueur:string,corps:[string,string,string,string],impact:string,aura:[string,string]}
export const FEU:Encre={gerbe:BRAISE,lame:['#ff7a1e','#ffd23c'],arc:['#fff3dc','#ff5a48','#2a0a30'],lueur:'#ff8a3c',corps:['#3a0524','#d3173c','#ff7a35','#ffe7a0'],impact:'#ff2338',aura:['#ff8420','#ff2436']}
export const FROID:Encre={gerbe:GLACE,lame:['#2a8cff','#7df5e6'],arc:['#effffb','#38c6ff','#0c1140'],lueur:'#5ad8ff',corps:['#050f3d','#1450d8','#35c6ff','#ecffff'],impact:'#1668ff',aura:['#9df6ff','#2273ff']}
/** Poudre jaune et fumée turquoise. */
export const ETINCELLE:Encre={gerbe:{coeur:'#fffce6',vif:'#ffe14a',plein:'#ff9a12',bord:'#0b3640'},lame:['#ffab00','#fff07a'],arc:['#fffbe0','#ffc21e','#0b3c46'],lueur:'#ffd23c',corps:['#052b33','#0d8f97','#ffd02e','#fffbe0'],impact:'#ffb400',aura:['#ffe14a','#19c7c0']}
/** Plumes de rapace : corail au contact, turquoise dans la traîne. */
export const RAPACE:Encre={gerbe:{coeur:'#ffffff',vif:'#ffdccb',plein:'#ff5a3c',bord:'#0b4149'},lame:['#ff4a32','#ffd9c4'],arc:['#ffffff','#19c9c4','#4a1420'],lueur:'#ff8a6a',corps:['#2c0d18','#0f9c9e','#ff6a4a','#fff4e6'],impact:'#ff5a3c',aura:['#21d6cf','#ff6a4a']}
export type Montre={os:string,pivot:string,angle:number,taille:number,lames:Lame[],attente:number,trace?:[number,Vector3,number]}
export type Perso={nom:string,/** Nom du même combattant en face, dans ses autres couleurs. */double:string,/** Une phrase pour l'écran de sélection. */mot?:string,encre:Encre,/** Fond du gros plan : ombre et lumière. */voile:[string,string],/** Cadre de la victoire : hauteur vue, et décalage sous la tête. */victoire:[number,number],/** Gros plan : recul, décalage de côté, part de la descente. */plan?:[number,number,number],/** Demi-largeur du corps, en mètres. */corps?:number,style?:Style,montre?:{[n in NomCoup]?:Partial<Montre>},/** Gestes qu'elle est seule à avoir. */gestes?:string[],/** Mains nues et outils : ce qu'elle sait faire de plus, pour l'aide. */aide?:[string,string,string,string]}
export const PERSOS:Record<Id,Perso>={
  bagarreuse:{nom:'BAGARREUSE',double:'RIVALE',mot:'Enchaîne de près, poings et pieds.',encre:FEU,voile:['#170a45','#6a49f2'],victoire:[.95,-.03]},
  boxeur:{nom:'BOXEUR',double:'RIVAL',mot:'Des poings droits et francs.',encre:FEU,voile:['#032a1a','#149a5c'],victoire:[1.0,-.08]},
  ninja:{style:{allure:1.1},nom:'NINJA',double:'OMBRE ROUGE',mot:'La plus rapide de la rue.',encre:FROID,voile:['#04263f','#12a3c9'],victoire:[.72,.04]},
  // Une géante n'a pas de petit coup : elle arrive plus tard, pèse plus lourd, et son marteau écrase au sol.
  colosse:{nom:'GÉANTE',double:'TITANE',mot:'Lente et lourde. Son marteau écrase au sol.',encre:{...FEU,aura:['#ffe25a','#ff9416']},voile:['#30040f','#c4202c'],victoire:[1.35,-.12],plan:[1.24,.04,2],corps:.43,
    style:{allure:.8,coups:{jab:{debut:6,retour:11,degats:55,gel:7,etourdi:21,recul:.36,fort:.55},cross:{debut:10,retour:17,degats:90,gel:9,etourdi:27,recul:.6,fort:.95},hook:{debut:11,retour:18,degats:105,gel:9,etourdi:29,fort:.8},kick:{debut:14,retour:21,degats:120,gel:10,fort:.95},uppercut:{debut:12,degats:130,gel:11},sweep:{degats:80},percee:{debut:17,degats:140,avance:1.2,marteau:true},super:{degats:360,marteau:true}}},
    montre:{jab:{taille:1.05,lames:FRANCHE},cross:{taille:2.1,lames:FRANCHE,trace:[150,new Vector3(-.10,1,.25),.42]},percee:{angle:-1.1},super:{angle:-1.1}}},
  // Elle tient l'autre à distance : son spécial pose une charge, le même bouton la fait sauter.
  artificiere:{nom:'ARTIFICIÈRE',double:'ÉTINCELLE',mot:'Pose une charge, puis la fait sauter.',encre:ETINCELLE,voile:['#06303a','#f0a51c'],victoire:[.9,0],style:{charges:true},gestes:['lancer','lancerAir','declencher'],montre:{uppercut:{lames:GRANDE}},aide:['Poser une charge, la faire sauter, grand spécial','L, puis L ; bas + L','RB, puis RB ; bas + RB','Spécial, puis Spécial ; bas + Spécial']},
  // Il doit s'approcher : son spécial attrape même celui qui bloque.
  lutteur:{nom:'LUTTEUR',double:'RAPACE',mot:'Attrape de près, même en garde, et écrase au sol.',encre:RAPACE,voile:['#0a3038','#ea6242'],victoire:[1.2,-.05],plan:[1.12,.06,1.4],corps:.42,gestes:['prise'],
    style:{prise:true,allure:.86,coups:{jab:{debut:5,retour:10,degats:48,gel:6,etourdi:19,recul:.2,fort:.45},cross:{debut:9,retour:16,degats:78,gel:8,etourdi:25,recul:.3,fort:.8},hook:{debut:11,retour:18,degats:98,gel:9,etourdi:28,recul:.3,fort:.8},kick:{debut:13,retour:20,degats:112,gel:9,recul:.35,fort:.9},uppercut:{debut:11,degats:122,gel:10},super:{degats:350,marteau:true}}},
    montre:{jab:{taille:1.05,lames:FRANCHE},cross:{taille:2.1,lames:FRANCHE,trace:[150,new Vector3(-.10,1,.25),.42]},super:{angle:-1.1}},aide:['Attraper, s’en dégager, grand spécial','L ; L dès qu’il te saisit ; bas + L','RB ; RB dès qu’il te saisit ; bas + RB','Spécial ; Spécial ; bas + Spécial']},
}
