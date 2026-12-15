import type {CombatEvent,Dummy,Combat} from './combat'
export type Lesson={
  name:string,text:string,dummy:Dummy,test:(e:CombatEvent)=>boolean
}
export const lessons:Lesson[]=[
  {name:'Entrer à portée',text:'Fais une ruée en avant avec Dash.',dummy:'idle',test:e=>e.player===0&&e.type==='dash'&&e.action==='dash'},
  {name:'Première série',text:'Avance au contact et maintiens Poing pour toucher 3 fois.',dummy:'idle',test:e=>e.player===0&&e.type==='hit'&&e.combo>=3},
  {name:'Frapper bas',text:'Face à la garde haute, maintiens Bas puis appuie sur Pied.',dummy:'guard',test:e=>e.player===0&&e.type==='hit'&&e.action==='sweep'},
  {name:'Franchir la garde',text:'Saute et touche avec Pied en redescendant.',dummy:'crouch',test:e=>e.player===0&&e.type==='hit'&&e.action==='airKick'},
  {name:'Saisir',text:'Avance tout près et appuie sur Pied en maintenant Avant.',dummy:'guard',test:e=>e.player===0&&e.type==='hit'&&e.action==='throw'},
  {name:'Décollage',text:'À portée de poing, maintiens Bas et frappe avec Poing.',dummy:'idle',test:e=>e.player===0&&e.type==='hit'&&e.action==='uppercut'},
  {name:'Signature',text:'Touche avec Spécial. Surveille la recharge du bouton.',dummy:'idle',test:e=>e.player===0&&e.type==='hit'&&e.action==='skill'},
  {name:'Garde haute',text:'Maintiens Garde pour encaisser le coup sans dégâts.',dummy:'attack',test:e=>e.type==='block'&&e.player===1||e.type==='parry'&&e.player===0},
  {name:'Contretemps',text:'Presse Garde juste avant l’impact pour réussir une parade.',dummy:'attack',test:e=>e.player===0&&e.type==='parry'},
  {name:'Dernier mot',text:'À jauge pleine, déclenche Super et touche le mannequin.',dummy:'idle',test:e=>e.type==='hit'&&e.action==='super'&&e.player===0}
]
export function lessonStart(c:Combat,i:number){
  const lesson=lessons[i]
  c.resetTraining()
  if(!lesson)return
  c.dummy=lesson.dummy
  const gap=i===0?2.45:i===4?.66:1
  c.fighters[0].x=-gap/2;c.fighters[1].x=gap/2
}
