// Les accessoires, les silhouettes projetées et le liseré des combattants
// partagent les mêmes pentes. Un mètre au-dessus du sol projette un point
// à (side + spread * tanh(.77 * x), depth) par rapport à son aplomb.
export const rays=[
  {color:'#23132f',opacity:.37,side:.04,spread:.47,depth:.71},
  {color:'#101338',opacity:.32,side:-.19,spread:.27,depth:.54},
  {color:'#091b2b',opacity:.28,side:.34,spread:-.16,depth:.38},
  {color:'#112f63',opacity:.345,side:.415,spread:.085,depth:.54}
]
export function slope(ray:typeof rays[number],x:number){
  return ray.side+ray.spread*Math.tanh(x*.77)
}
