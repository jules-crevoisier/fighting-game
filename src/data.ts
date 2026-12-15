export const cast=[
  {name:'VOLTA', id:'07',title:'La surtension',role:'Polyvalent',emblem:'wolf',color:'#ffc81a',alt:'#45f0ff',light:'#ffd84a',coat:'#f1ede4',shade:'#23253d',scale:1,body:1,speed:1,power:1,life:1000,stats:[4,4,3],
    lore:'Boxeuse des toits, Volta a volé deux batteries de tramway pour en faire des gants. Chaque coup recharge la ville d’une étincelle. Ce soir, elle veut que tout le quartier s’allume.',
    skill:'Décharge',ult:'Black-out',hint:'Enchaîne les directs, lance avec l’uppercut et finis en l’air.'},
  {name:'SMOG',id:'93',title:'Le dernier souffle',role:'Pression',emblem:'gas',color:'#b9ff79',alt:'#45ffc9',light:'#cdff86',coat:'#343538',shade:'#25262a',scale:1.04,body:1.12,speed:.91,power:1.06,life:1060,stats:[5,3,4],
    lore:'Smog gardait les filtres à air des quartiers bas. Le jour où la Tour a coupé les turbines, il en a greffé deux sur son dos. Maintenant, c’est lui qui dicte le rythme.',
    skill:'Surpression',ult:'Point critique',hint:'Entre à pleine vitesse dans la garde et sors un crochet.'},
  {name:'SYLPHE',id:'02',title:'Le courant d’air',role:'Vitesse',emblem:'sound',color:'#1fd6c0',alt:'#ff5d7a',light:'#9dffe9',coat:'#1f2440',shade:'#14141c',scale:.95,body:.9,speed:1.19,power:.94,life:930,stats:[3,5,3],
    lore:'Sylphe livre les colis entre les tours sans jamais toucher le sol. Elle lit le vent mieux que les cartes. Le jour où la Tour a fermé le ciel, elle a décidé de le rouvrir à coups de pied.',
    skill:'Lame de vent',ult:'Cyclone',hint:'Frappe vite, saute souvent et poursuis l’adversaire dans les airs.'},
  {name:'BASALTE',id:'88',title:'La montagne qui marche',role:'Puissance',emblem:'oni',color:'#ff5a1f',alt:'#ffb23a',light:'#ffb23a',coat:'#4b4753',shade:'#1c1a22',scale:1.09,body:1.26,speed:.82,power:1.13,life:1120,stats:[5,2,5],
    lore:'Basalte dormait sous le quai depuis l’éruption de 93. Les travaux de la Tour l’ont réveillé. Il ne parle pas, il avance. Chaque pas fait trembler les vitres jusqu’au viaduc.',
    skill:'Faille',ult:'Éruption',hint:'Encaisse, avance et écrase au contact.'}
]
export type FighterData=typeof cast[number]
export const stages=[
  {name:'Viaduc Zéro',region:'Ligne Est',time:'18:47',colors:['#ffd796','#ed4f3d','#523b70']},
  {name:'Temple des ondes',region:'Haute ville',time:'02:10',colors:['#77e4fd','#574fbd','#131736']},
  {name:'Quai 93',region:'Sous-sol',time:'05:36',colors:['#e4ffaf','#25998f','#244057']},
  {name:'Mât 88',region:'Tour relais',time:'06:12',colors:['#e1f8ff','#72b5db','#224769']}
]
export const pad=(n:number)=>String(n).padStart(2,'0')
