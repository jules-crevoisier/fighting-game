import {panels,slots} from './palette-data'

// Le même fil peut habiller deux pièces différentes. La planche technique
// suit les assemblages du modèle, indépendamment de la livrée équipée.
export const cuts=panels.map(entries=>{
  const table=new Float32Array(slots*3)
  entries.forEach(([,rgb],i)=>table.set([(rgb>>16)/255,(rgb>>8&255)/255,(rgb&255)/255],3*i))
  return table
})
export function lot(id:number,index:number){
  const entry=panels[id]?.[index]
  return entry?{name:entry[0],parts:entry[2],triangles:entry[3]}:undefined
}
