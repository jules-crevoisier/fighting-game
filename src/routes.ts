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
export const names:Record<Mode,string>={arcade:'Arcade',duel:'Duel rapide',dojo:'Dojo',lan:'Duel Wi-Fi',local:'Face-à-face'}
export const levels=['Novice','Rival','Expert']
export const dummies:Record<Dummy,string>={idle:'Immobile',guard:'Garde haute',crouch:'Garde basse',jump:'Sauts',attack:'Riposte',react:'Garde après impact'}
export function ladder(id:number){
  return [[1,2,3],[2,0,3],[0,1,3],[2,1,0]][id]
}
export const rounds=['Sous la ligne','Le relais','Le toit de la Tour']
export const chapterStages=[2,0,1]
// Le premier adversaire change avec le héros. Les rencontres suivent
// l’ordre de ladder() et chaque voix poursuit sa propre piste.
export const passages=[
  [
    'Trois coups dans le casque de Kiba. C’est le signal de son frère. Smog a capté la même chose au fond du quai. Il refuse de céder son récepteur.',
    'Un train fantôme traverse le viaduc. La voix revient sur une fréquence pirate. Pour remonter jusqu’à la Tour, Kiba doit convaincre Echo de se taire trois minutes.',
    'Oni garde la dernière antenne. Une cloche sonne et le récepteur répond. Trois coups. Cette fois, la voix de son frère est tout près.'
  ],[
    'Sur le quai, les réserves d’air tiendront encore une nuit. Smog a les codes des turbines. Echo occupe le seul canal qui puisse les transmettre.',
    'La première turbine redémarre. Kiba croit que le message brouille la balise de son frère. Il a posé son sac au milieu de la voie et il attend.',
    'Le dernier code dit de faire sonner les trois cloches. Oni les a décrochées du temple le soir de sa défaite. Il les porte à la ceinture.'
  ],[
    'Echo veut neuf minutes d’antenne. Trois relais, trois combats. Kiba lui barre le quai, persuadé que sa voix en couvre une autre.',
    'Trois minutes arrachées à la Tour. Sur le viaduc, les filtres de Smog étouffent la mélodie. Echo entend pour la première fois son souffle.',
    'Il manque une mesure à la chanson. Dans le temple, Oni ferme la main sur les grelots de sa ceinture. La ville entière attend la dernière note.'
  ],[
    'La ligue a effacé les noms des anciens champions. Echo en garde une copie sur bande. Pour la lui confier, elle veut voir si Oni se bat encore à la loyale.',
    'Une voix sur la bande fait trembler Smog. Il la reconnaît. Le dernier à avoir gagné ici, avant les paris et les combats truqués, était son père.',
    'La couronne est toujours là, au pied de la grande cloche. Kiba garde la porte. Pour la première fois depuis des années, personne n’a écrit le résultat.'
  ]
]
export const endings=[
  'Kiba ouvre le canal de secours. Une voix répond au milieu des parasites. Son frère attend sous la voie, à deux stations du viaduc. Kiba part en courant.',
  'Smog lit les codes des turbines dans le micro. L’air frais descend étage par étage. Au quai, un enfant voit pour la première fois la couleur du ciel.',
  'Echo tend le micro vers la rue. Un chant monte des fenêtres. La Tour tente de couper le signal, mais chaque toit est devenu une antenne.',
  'Oni fait sonner les cloches. Le nom de chaque champion déchu résonne sur la ville. Il laisse sa couronne aux pieds du plus jeune des spectateurs.'
]
export const localWifi=()=>'FangshiftWifi' in globalThis
export const hasLan=()=>localWifi()||location.port==='5480'&&/^https?:$/.test(location.protocol)
