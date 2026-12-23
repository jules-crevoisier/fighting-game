import type {CareerMode} from './career'
import type {Skin} from './dyes'
import type {Dummy} from './combat'
export type Page='home'|'photo'|'play'|'roster'|'gallery'|'stages'|'arcade'|'profile'|'missions'|'match'|'result'|'lan'
export type Modal=''|'settings'|'pause'|'moves'|'about'|'edit'|'confirm'|'training'|'lessons'|'masks'|'cancel'|'wifi'|'ending'|'disconnect'|'analysis'|'transfer'
export type Mode=CareerMode|'dojo'
export type Setup={
  mode:Mode,sessionDyes?:number[],afterMatch?:boolean,fromArchive?:boolean,dualTouch?:boolean,hero:number,rival:number,side:0|1,stage:number,rounds:1|2,
  difficulty:0|1|2,skin:Skin,dummy:Dummy,lesson:number,trial?:{index:number,tier:number},progress:number,route:number[]
}
export const names:Record<Mode,string>={arcade:'Arcade',duel:'Duel rapide',dojo:'Hangar',lan:'Duel Wi-Fi',local:'Face-à-face'}
export const levels=['Novice','Rival','Expert']
export const dummies:Record<Dummy,string>={idle:'Immobile',guard:'Garde haute',crouch:'Garde basse',jump:'Sauts',attack:'Riposte',react:'Garde après impact'}
export function ladder(id:number){
  return [[1,2,3],[2,0,3],[0,1,3],[2,1,0]][id]
}
export const rounds=['Première dette','Sur la cale','Au bout de la jetée']
export const chapterStages=[2,0,1]
// Le premier adversaire change avec le héros. Les rencontres suivent
// l’ordre de ladder() et chaque voix poursuit sa propre piste.
export const passages=[
  [
    'Le tournoi du port : qui gagne le quatorze juillet a raison jusqu’à l’été suivant. Drisse s’inscrit à la criée avec une seule ligne, trois mois de paie. Bernique lit par-dessus son épaule et pose ses gants sur la table.',
    'La Rogne est au sec, à moitié repeinte. Le patron paie les pots de peinture, pas l’équipage. Goéland attend sous l’étrave. Il a parié contre elle et il s’en excuse déjà.',
    'La mer passe par-dessus la jetée. Lest est assis sur une bitte, le casque sur les genoux. Il dit que le patron a peur de lui. Drisse répond que c’est elle que le patron devrait craindre.'
  ],[
    'Deux rangs de poches crevés, douze mille huîtres au fond. Bernique apporte la facture à la criée, avec les intérêts. Goéland rit. Elle remonte ses manches.',
    'La drague est encore accrochée à La Rogne, avec un bout de ses filets dedans. Drisse défend le bateau par habitude. Bernique la connaît depuis qu’elle est haute comme une caisse. Elle tapera quand même.',
    'Au bout de la jetée, on voit ses parcs à marée basse. Lest y a plongé hier. Il sait ce qui a crevé les poches, mais il ne le dira qu’à quelqu’un qui le met par terre.'
  ],[
    'La capitainerie a placardé l’arrêté à la criée : baignade interdite dans la passe. Goéland l’a décroché et plié en bateau. Drisse, qui a failli lui rouler dessus trois fois, voudrait en discuter.',
    'Sur la cale, Bernique tient le chronomètre et le seau. Elle dit qu’à son âge elle nageait la passe avec un sac de sel. Il la croit, et c’est bien le problème.',
    'Huit cents mètres de courant, un phare, et Lest au milieu du chemin. Il a repêché assez de nageurs. Goéland doit lui prouver qu’il ne sera pas le prochain.'
  ],[
    'Quelqu’un a vendu le casque de Lest à la criée, lot vingt-sept. Bernique l’a acheté pour y planter des géraniums. Elle veut bien le rendre, à condition qu’il le mérite.',
    'Sous La Rogne, la tôle sonne creux. Lest cogne dessus pour le montrer à tout le port. Goéland croit qu’il cherche la bagarre. Il n’a pas tout à fait tort.',
    'Le patron a envoyé Drisse au bout de la jetée pour le faire taire. Elle n’a pas été payée pour ça non plus. Lest pose son casque sur le parapet, bien à plat.'
  ]
]
export const endings=[
  'Le patron compte les billets sur le comptoir de la buvette, un par un, devant tout le port. Drisse paie sa tournée. Le lendemain, elle repeint le nom du bateau.',
  'La Rogne ramène douze mille huîtres, à la main, sous l’œil de Bernique. Elle danse la première valse du bal avec le président du tribunal de commerce. Elle conduit.',
  'La passe est ouverte aux nageurs, le matin, entre deux chalutiers. Le jour de l’ouverture, ils sont soixante sur la jetée. Goéland part devant sans regarder derrière.',
  'Lest raconte enfin ce qu’il a vu sous la coque. Il parle quatre minutes, un record. Puis il visse son casque, traverse le bal et descend l’échelle du quai.'
]
export const localWifi=()=>'FangshiftWifi' in globalThis
export const hasLan=()=>localWifi()||location.port==='5480'&&/^https?:$/.test(location.protocol)
