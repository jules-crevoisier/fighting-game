// Clips Mixamo générés par Meshy, un fichier par combattant (squelette + clips,
// sans maillage). Chaque clip garde le numéro d'action Meshy dans
// clip.userData.meshyAction. À jouer avec un AnimationMixer sur Performer.rig.root,
// après avoir passé Performer.rig.driven à false.
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import kiba from '../assets/anim/kiba.glb'
import smog from '../assets/anim/smog.glb'
import echo from '../assets/anim/echo.glb'
import oni from '../assets/anim/oni.glb'
const sources=[kiba,smog,echo,oni]
const cache=new Map<number,Promise<T.AnimationClip[]>>()
export function loadClips(id:number){
  let p=cache.get(id)
  if(!p){
    const b=sources[id]
    p=new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'').then(g=>g.animations)
    cache.set(id,p)
  }
  return p
}

// Clips de l'outil Kata : déjà calés image par image sur le combat, nommés
// comme l'action (garde, jab, cross…). userData : contact, startup, active,
// recovery, limb, loop.
import garde from '../assets/kata/garde.glb'
import jab from '../assets/kata/jab.glb'
import cross from '../assets/kata/cross.glb'
let kata:Promise<T.AnimationClip[]>|undefined
export function loadKata(){
  kata??=Promise.all([garde,jab,cross].map(b=>new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer,'').then(g=>{
    const c=g.animations[0]
    c.userData={...c.userData,kata:true}
    return c
  })))
  return kata
}
