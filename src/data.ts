export const cast=[
  {name:'DRISSE',id:'07',title:'La matelote',role:'Polyvalent',emblem:'wolf',color:'#1f5f8b',alt:'#3f8f7a',light:'#f5b81c',coat:'#f5b81c',shade:'#cf6f16',scale:1,body:1,speed:1,power:1,life:1000,stats:[4,4,3],
    lore:'Drisse embarque sur La Rogne depuis ses seize ans. Le patron lui doit trois mois de paie. Au port, ce genre de dette se règle sur la cale, devant tout le monde.',
    skill:'Paquet de mer',ult:'Grande marée',hint:'Enchaîne les frappes et coupe la retraite avec un paquet de mer.'},
  {name:'BERNIQUE',id:'93',title:'L’ostréicultrice',role:'Pression',emblem:'gas',color:'#d9402c',alt:'#f5b81c',light:'#f08a2c',coat:'#2f7d5c',shade:'#17484c',scale:1.04,body:1.12,speed:.91,power:1.06,life:1060,stats:[5,3,4],
    lore:'Quarante ans que Bernique retourne ses poches à huîtres à la main. La drague de La Rogne en a crevé deux rangs. Elle est venue présenter la facture, et elle ne lâche jamais.',
    skill:'Coup de drague',ult:'Marée basse',hint:'Entre à pleine vitesse dans la garde et sors un crochet.'},
  {name:'GOÉLAND',id:'02',title:'Le nageur',role:'Vitesse',emblem:'sound',color:'#2c66c4',alt:'#e8472f',light:'#f5b81c',coat:'#2c66c4',shade:'#1b2f6e',scale:.95,body:.9,speed:1.19,power:.94,life:930,stats:[3,5,3],
    lore:'Goéland traverse la passe à la nage tous les matins, entre deux chalutiers. La capitainerie veut l’interdire. Il répond que la mer n’a pas de portillon.',
    skill:'Double ricochet',ult:'Coup de vent',hint:'Attaque en deux temps et poursuis les projections en l’air.'},
  {name:'LEST',id:'88',title:'Le scaphandrier',role:'Puissance',emblem:'oni',color:'#e07a34',alt:'#3f8f7a',light:'#f5b81c',coat:'#dcc9a0',shade:'#94767f',scale:1.09,body:1.26,speed:.82,power:1.13,life:1120,stats:[5,2,5],
    lore:'Lest travaille sous les coques depuis trente ans. Il a vu ce qu’on a rebouché au mastic sous La Rogne. Il en parlera quand on lui rendra son casque, et pas avant.',
    skill:'Semelles de plomb',ult:'Cent mètres de fond',hint:'Avance sous les coups et impose ta puissance au contact.'}
]
export type FighterData=typeof cast[number]
export const stages=[
  {name:'La cale sèche',region:'Port de pêche',time:'10:20',colors:['#c3d6cd','#d9563f','#4f8596']},
  {name:'La passe du phare',region:'Bout de la jetée',time:'20:47',colors:['#edc497','#d4604c','#335a74']},
  {name:'La criée',region:'Halle aux poissons',time:'05:10',colors:['#dfe6dc','#cf5f4e','#5f9aa0']},
  {name:'Le bal du port',region:'Quai des Fêtes',time:'23:30',colors:['#f3c867','#d6523f','#35598a']}
]
export const pad=(n:number)=>String(n).padStart(2,'0')
