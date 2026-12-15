import * as T from 'three'

type Resource=T.BufferGeometry|T.Material|T.Texture

/** Uniquement lors de la perte du contexte, avant que Three installe ses
 * nouveaux gestionnaires. Les objets de la scène, les pixels sources et
 * les états d'animation restent utilisables au prochain rendu. */
export class GpuRelease {
  private readonly items=new Set<Resource>()
  add(...resources:(Resource|undefined|null)[]){
    for(const item of resources)if(item)this.items.add(item)
  }
  private material(m:T.Material){
    if(this.items.has(m))return
    this.add(m)
    if(m instanceof T.MeshBasicMaterial)this.add(m.map)
    if(m instanceof T.ShaderMaterial){
      for(const u of Object.values(m.uniforms))if(u.value instanceof T.Texture)this.add(u.value)
    }
  }
  collect(root:T.Object3D){
    root.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      this.add(obj.geometry)
      if(Array.isArray(obj.material))for(const m of obj.material)this.material(m)
      else this.material(obj.material)
    })
  }
  release(){
    // Une même géométrie sert aux contours et au tissu, un atlas peut
    // être référencé à la fois par le vestiaire, l'aperçu et le duel.
    for(const item of this.items)item.dispose()
    this.items.clear()
  }
}
