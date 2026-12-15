import * as T from 'three'

// Le premier transfert des grands WebP peut bloquer le fil du jeu pendant
// leur décodage. Ne préparer simultanément que les cartes de deux héros.
// Les images HTML restent disponibles pour reconstruire le contexte WebGL.
const decoding=new Map<number,number>()

export function loadAtlas(id:number,url:string,ready:()=>void,failed:(e:unknown)=>void){
  const canDecode=typeof createImageBitmap==='function'&&typeof ImageBitmap!=='undefined'&&
    typeof ImageBitmap.prototype.close==='function'&&(decoding.has(id)||decoding.size<2)
  const texture=canDecode?decode(id,url,ready,failed):new T.TextureLoader().load(url,ready,undefined,failed)
  texture.flipY=false
  texture.anisotropy=4
  return texture
}

function decode(id:number,url:string,ready:()=>void,failed:(e:unknown)=>void){
  decoding.set(id,(decoding.get(id)??0)+1)
  const texture=new T.Texture()
  let cancelled=false
  let release=()=>{cancelled=true}
  const dispose=()=>release()
  texture.addEventListener('dispose',dispose)
  const finish=()=>{
    texture.removeEventListener('dispose',dispose)
    const n=decoding.get(id)!
    if(n===1)decoding.delete(id)
    else decoding.set(id,n-1)
  }
  new T.ImageLoader().load(url,async image=>{
    let pixels:ImageBitmap|undefined
    if(!cancelled)try{
      // Les quatre canaux sont des données. Préserver la hauteur en alpha,
      // les couleurs non prémultipliées et le sens des UV du patron.
      pixels=await createImageBitmap(image,{
        colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:'none'
      })
    }catch{ /* Image déjà utilisable sur les moteurs sans ces options. */ }
    if(!pixels||cancelled){
      pixels?.close()
      texture.image=image
      finish()
    }else{
      const bitmap=pixels
      texture.image=bitmap
      // Un rival peut être préparé sans jamais être dessiné. Libérer
      // aussi son tampon en cas d'abandon ou de changement de sélection.
      release=()=>{
        clearTimeout(deadline)
        texture.onUpdate=null
        texture.image=image
        bitmap.close()
        finish()
      }
      const deadline=setTimeout(release,12000)
      texture.onUpdate=release
    }
    texture.needsUpdate=true
    ready()
  },undefined,e=>{finish();failed(e)})
  return texture
}
