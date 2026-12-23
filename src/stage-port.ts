// Ce que toutes les arènes du port partagent : le nuancier du décor, les gens
// qui regardent le combat, les goélands et le ton de l'ombre au sol.
import * as T from 'three'
import {Decor,fond,ombreSol,type Encre2,type V} from './decor'
import type {Update} from './stage-kit'
import type {Impulse} from './stage-light'

export type Scene={root:T.Group,updates:Update[],motion:Impulse}
export const E={
  ciel:'#c3d6cd',nuage:'#dbe5d8',nuageB:'#b2cac4',
  beton:['#b3bfb2','#8a9f9d'] as Encre2,dalle:['#a9b7ac','#8a9f9d'] as Encre2,joint:'#93a59f',
  mur:['#9fb0a9','#6e8a8c'] as Encre2,flaque:'#c9dcd5',ombre:'#7f9799',
  carene:['#c9705c','#86475a'] as Encre2,neuf:['#d9563f','#93304a'] as Encre2,
  coque:['#4f8596','#2f5a72'] as Encre2,liston:['#e6dcb8','#a3aca0'] as Encre2,
  blanc:['#e9ebdf','#a4bac0'] as Encre2,bois:['#c79a63','#8a5f52'] as Encre2,
  fer:['#6f8c92','#456570'] as Encre2,toit:['#7f979d','#5c7885'] as Encre2,orange:['#e08a4a','#a34f4b'] as Encre2,
  peau:['#d79a7c','#9d5a5a'] as Encre2,bleu:['#5a86a6','#38587c'] as Encre2,jaune:['#dcb04c','#a8733f'] as Encre2,
  vert:['#6f9c86','#456f6c'] as Encre2,encre:['#3b5560','#2a404d'] as Encre2
}
export const lisse=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
/** Suite pseudo-aléatoire stable : un décor se redessine à l'identique. */
export const hasard=(s:number)=>()=>{s=(s*16807+11)%2147483647;return s/2147483647}

/** Ton des ombres portées et seuil du passage en deux encres de l'arène affichée. */
export const lumiere=(ombre:string,seuil=.56):Update=>()=>{ombreSol.value.setStyle(ombre,T.LinearSRGBColorSpace);fond.seuil.value=seuil}

export function public_(root:T.Group,motion:Impulse,brume=.16,ciel?:string){
  const gens:{m:T.Mesh,x:number,z:number,y:number,s:number}[]=[]
  const ouvrier=(X:number,Y:number,Z:number,haut:Encre2,bas:Encre2,tete:Encre2,geste:number,s:number,face=0)=>{
    const o=new Decor(brume,ciel)
    for(const d of [-.1,.1]){o.barre([d,.06,0],[d*.9,.82,0],.085,bas,8,.1);o.boule(d,.05,.05,.09,.06,.15,E.encre,10)}
    o.boule(0,1.08,0,.22,.34,.15,haut,14)
    for(const d of [-1,1]){
      const leve=geste===2||geste===1&&d>0
      const c:V=leve?[d*.38,1.42,.05]:[d*.31,1.02,.1],h:V=leve?[d*.3,1.76,.08]:[d*.08,1.08,.24]
      o.barre([d*.2,1.3,0],c,.065,haut,7);o.barre(c,h,.05,E.peau,7);o.boule(h[0],h[1],h[2],.065,.065,.065,E.peau,8)
    }
    o.boule(0,1.6,0,.125,.15,.13,E.peau,12);o.tour(0,1.64,0,[[.14,0,tete],[.14,.06,tete],[.12,.11,tete],[.07,.16,tete],[0,.18,tete]],12)
    const m=o.fin(root,'Ouvrier');m.position.set(X,Y,Z);m.rotation.y=face;gens.push({m,x:X,z:Z,y:Y,s})
  }
  const bouger:Update=t=>{
    for(const o of gens){
      const k=motion.at(o.x,o.z),idle=Math.abs(Math.sin(t*2.1+o.s))*.012
      o.m.position.y=o.y+idle+Math.abs(Math.sin(t*9+o.s))*k*.34
      o.m.rotation.z=Math.sin(t*1.3+o.s)*.03;o.m.scale.y=1+idle*.8
    }
  }
  return {ouvrier,bouger}
}

/** Goélands qui planent en rond, puis battent des ailes par à-coups. */
export function mouettes(root:T.Group,n:number,brume=0,ciel?:string):Update{
  const vol=Array.from({length:n},(_,i)=>i).map(i=>{
    const o=new Decor(brume,ciel),B:Encre2=['#f1f2e9','#a9bfc4'],G:Encre2=['#8fa8ae','#6d8791']
    o.boule(0,0,0,.34,.11,.12,B,10);o.boule(.33,.05,0,.1,.09,.08,B,8);o.barre([.4,.04,0],[.54,.02,0],.03,E.jaune,5,.005)
    const corps=o.fin(root,'Goéland')
    const ailes=[-1,1].map(d=>{const w=new Decor(brume,ciel);w.poly([[.16,0,0],[-.18,0,0],[-.2,.02,d*.55],[.1,.02,d*.6]],B,[0,1,0]);w.poly([[.1,.02,d*.6],[-.2,.02,d*.55],[-.32,0,d*1.15]],G,[0,1,0]);const m=w.fin(corps,'Aile');return m})
    return {corps,ailes,i}
  })
  return t=>{
    for(const {corps,ailes,i} of vol){
      const a=t*(.16+.03*i)+i*2.1
      corps.position.set(Math.cos(a)*(8+i*3)-2,7.4+i*1.1+.35*Math.sin(a*2),-17+Math.sin(a)*4)
      corps.rotation.y=-a-Math.PI/2
      const b=Math.sin(t*4.2+i*2)*lisse(.5+.9*Math.sin(t*.7+i))*.62
      ailes[0].rotation.x=b;ailes[1].rotation.x=-b
    }
  }
}
