export const cast=[
  {name:'KIBA', id:'07',title:'Le loup blanc',role:'Polyvalent',emblem:'wolf',color:'#ff392d',alt:'#ffac31',light:'#ff5533',coat:'#f1f0eb',shade:'#b5b5c3',scale:1,body:1,speed:1,power:1,life:1000,stats:[4,4,3],
    lore:'Coursier du viaduc, Kiba connaît toutes les sorties de la ville. Ce soir, il a choisi de rester. Sous son masque, un récepteur diffuse encore la voix de son frère disparu.',
    skill:'Croc solaire',ult:'Lune écarlate',hint:'Enchaîne les frappes et coupe la retraite avec une onde.'},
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
  {name:'Viaduc Zéro',region:'Ligne Est',time:'18:47',colors:['#ffd796','#ed4f3d','#523b70']},
  {name:'Temple des ondes',region:'Haute ville',time:'02:10',colors:['#77e4fd','#574fbd','#131736']},
  {name:'Quai 93',region:'Sous-sol',time:'05:36',colors:['#e4ffaf','#25998f','#244057']},
  {name:'Mât 88',region:'Tour relais',time:'06:12',colors:['#e1f8ff','#72b5db','#224769']}
]
export const pad=(n:number)=>String(n).padStart(2,'0')
