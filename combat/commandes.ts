// Les commandes du combat, telles que le joueur les lit. [ce que ça fait, clavier, manette, écran tactile]
export const COMMANDES:[string,string,string,string][]=[
  ['Se déplacer, sauter, s’accroupir','Flèches ou ZQSD','Stick ou croix','Le rond de gauche'],
  ['Double saut, grand saut','Haut en l’air ; bas puis haut','Pareil','Pareil'],
  ['Bloquer','Reculer','Reculer','Reculer'],
  ['Léger, puis toute la série','J, répété ou tenu','X','Léger, répété ou tenu'],
  ['Lourd, puis uppercut, puis spécial','K, K, K','Y ou B, trois fois','Lourd, trois fois'],
  ['Balayage','Bas + J','Bas + X','Bas + Léger'],
  ['Uppercut, puis poursuite en l’air','Bas + K, puis haut','Bas + Y, puis haut','Bas + Lourd, puis haut'],
  ['En l’air : relancer, écraser au sol','Bas + J, bas + K','Bas + X, bas + Y','Bas + Léger, bas + Lourd'],
  ['Spécial, grand spécial jauge pleine','L','RB ou RT','Spécial'],
  ['Bond, même en l’air, puis course si tu tiens','Espace, ou deux fois la direction','LB ou LT','Bond'],
]
/** Un enchaînement à essayer, au clavier. */
export const ESSAI='J J J, Espace, bas + K, haut, J, K'
