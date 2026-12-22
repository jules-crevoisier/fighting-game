export const cast=[
  {name:'DRISSE', id:'07',title:'La matelote',role:'Polyvalent',emblem:'wolf',color:'#1f5f8b',alt:'#3f8f7a',light:'#f5b81c',coat:'#f1f0eb',shade:'#b5b5c3',scale:1,body:1,speed:1,power:1,life:1000,stats:[4,4,3],
    lore:'Drisse embarque sur La Rogne depuis ses seize ans. Le patron lui doit trois mois de paie. Au port, ce genre de dette se règle sur la cale, devant tout le monde.',
    skill:'Paquet de mer',ult:'Grande marée',hint:'Enchaîne les frappes et coupe la retraite avec un paquet de mer.'},
  {name:'SMOG',id:'93',title:'Le dernier souffle',role:'Pression',emblem:'gas',color:'#b9ff79',alt:'#45ffc9',light:'#cdff86',coat:'#343538',shade:'#25262a',scale:1.04,body:1.12,speed:.91,power:1.06,life:1060,stats:[5,3,4],
    lore:'Smog gardait les filtres à air des quartiers bas. Le jour où la Tour a coupé les turbines, il en a greffé deux sur son dos. Maintenant, c’est lui qui dicte le rythme.',
    skill:'Surpression',ult:'Point critique',hint:'Entre à pleine vitesse dans la garde et sors un crochet.'},
  {name:'ECHO',id:'02',title:'La voix pirate',role:'Vitesse',emblem:'sound',color:'#ff6c91',alt:'#52e7ef',light:'#ff85a4',coat:'#434146',shade:'#28272e',scale:.95,body:.9,speed:1.19,power:.94,life:930,stats:[3,5,3],
    lore:'Echo détourne les ondes de la Tour pour donner la parole aux rues. Chacune de ses victoires lui offre trois minutes d’antenne. Elle en a besoin de neuf.',
    skill:'Onde double',ult:'Basse fréquence',hint:'Attaque en deux temps et poursuis les projections en l’air.'},
  {name:'ONI',id:'88',title:'Le poids du ciel',role:'Puissance',emblem:'oni',color:'#ff2862',alt:'#ffad25',light:'#68f6ff',coat:'#8551e5',shade:'#482797',scale:1.09,body:1.26,speed:.82,power:1.13,life:1120,stats:[5,2,5],
    lore:'Ancien champion de la Tour, Oni a déserté après une finale truquée. Il porte à la ceinture les cloches du vieux temple. Elles sonneront le jour où la ligue tombera.',
    skill:'Frappe sismique',ult:'Ciel brisé',hint:'Avance sous les coups et impose ta puissance au contact.'}
]
export type FighterData=typeof cast[number]
export const stages=[
  {name:'La cale sèche',region:'Port de pêche',time:'10:20',colors:['#c3d6cd','#d9563f','#4f8596']},
  {name:'La passe du phare',region:'Bout de la jetée',time:'20:47',colors:['#edc497','#d4604c','#335a74']},
  {name:'La criée',region:'Halle aux poissons',time:'05:10',colors:['#dfe6dc','#cf5f4e','#5f9aa0']},
  {name:'Le bal du port',region:'Quai des Fêtes',time:'23:30',colors:['#f3c867','#d6523f','#35598a']}
]
export const pad=(n:number)=>String(n).padStart(2,'0')
