// Les combattants du jeu : leur nom, et ce qui n'appartient qu'à eux dans l'image.
export type Id='bagarreuse'|'boxeur'
export type Perso={nom:string,/** Nom du même combattant en face, dans ses autres couleurs. */double:string,/** Fond du gros plan : ombre et lumière. */voile:[string,string],/** Cadre de la victoire : hauteur vue, et décalage sous la tête. */victoire:[number,number]}
export const PERSOS:Record<Id,Perso>={
  bagarreuse:{nom:'BAGARREUSE',double:'RIVALE',voile:['#170a45','#6a49f2'],victoire:[.95,-.03]},
  boxeur:{nom:'BOXEUR',double:'RIVAL',voile:['#032a1a','#149a5c'],victoire:[1.0,-.08]},
}
