// Chaque combattant a le pavillon de sa lettre dans le code international des
// signaux : D pour Drisse, B pour Bernique, G pour Goéland, L pour Lest.
export const JAUNE='#f5b81c',BLEU='#1f5f8b',ROUGE='#d9402c',NOIR='#14222b',CREME='#fdf8ea'
export const pavillonGLSL=`
vec3 pavillon(int id,vec2 p,bool ombre){
  vec3 jaune=vec3(.961,.722,.110),bleu=vec3(.122,.373,.545),rouge=vec3(.851,.251,.173),noir=vec3(.078,.133,.169);
  if(ombre){jaune=vec3(.812,.435,.086);bleu=vec3(.090,.216,.369);rouge=vec3(.612,.141,.251);noir=vec3(.05,.08,.11);}
  if(id==0)return p.y>.8||p.y<.16?jaune:bleu;
  if(id==1)return rouge;
  if(id==2)return mod(floor(p.x*6.),2.)<.5?jaune:bleu;
  return (p.x<.5)==(p.y<.5)?noir:jaune;
}`
