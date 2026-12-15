import * as T from 'three'
import {preferences as pref} from './preferences'
export const $=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
export const game=$('game'),ui=$('ui'),overlay=$('overlay')
export const fx=$<HTMLCanvasElement>('fx'),back=$<HTMLCanvasElement>('back')
export const viewport={
  w:0,h:0,rotated:false,scale:1,unit:1,ratio:1,touch:false,pixels:1,
  offset:[0,0,0,0]
}
export function local(x:number,y:number){
  return viewport.rotated?{x:y,y:viewport.h-x}:{x,y}
}
export function resize(renderer:T.WebGLRenderer,cap=1){
  const v=viewport
  const w=Math.round(window.innerWidth),h=Math.round(window.innerHeight)
  v.rotated=h>w
  v.w=Math.max(w,h,1)
  v.h=Math.max(Math.min(w,h),1)
  v.ratio=v.w/v.h
  v.touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
  game.classList.toggle('touch',v.touch)
  game.classList.toggle('rotated',v.rotated)
  game.classList.toggle('small',v.ratio<1.53)
  game.classList.toggle('wide',v.ratio>1.99)
  game.classList.toggle('reduce',pref.reduced)
  v.unit=Math.min(v.w/1320,v.h/740)
  document.documentElement.style.fontSize=`${v.unit}px`
  game.style.width=v.w+'px'
  game.style.height=v.h+'px'
  const maxArea=[980000,2030000,3970000][pref.quality]
  const target=Math.min(Math.sqrt(maxArea/(v.w*v.h)),Math.max(1,window.devicePixelRatio||1),[1.2,2,3][pref.quality])
  v.pixels=target
  v.scale=target*cap
  const ww=Math.max(1,Math.round(v.w*v.scale)),hh=Math.max(1,Math.round(v.h*v.scale))
  if(ww!==renderer.domElement.width||hh!==renderer.domElement.height)renderer.setSize(ww,hh,false)
  if(fx.width!==ww||fx.height!==hh){fx.width=ww;fx.height=hh}
  const bw=Math.round(v.w*target),bh=Math.round(v.h*target)
  if(back.width!==bw||back.height!==bh){back.width=bw;back.height=bh}
  updateControls()
}
// Le jeu monte le clavier tactile une seule fois. La même géométrie sert
// ensuite lors des rotations, des changements de taille et de l'essayage.
let placePads:(()=>void)|undefined
export function onPadLayout(place:()=>void){
  placePads=place
  if(viewport.w)place()
}
export function updateControls(){
  game.style.setProperty('--pad',String(pref.buttons/100))
  game.style.setProperty('--opacity',String(pref.opacity/100))
  game.classList.toggle('southpaw',pref.left)
  game.classList.toggle('reduce',pref.reduced)
  placePads?.()
}
export function makeRenderer(){
  const view=$<HTMLCanvasElement>('view')
  const renderer=new T.WebGLRenderer({canvas:view,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.setClearColor(0,0)
  return renderer
}
export function toggleFullscreen(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  else document.documentElement.requestFullscreen?.({navigationUI:'hide'}).catch(()=>{})
}
export function mobileFullscreen(){
  if(!viewport.touch||document.fullscreenElement||'FangshiftAndroid' in window)return
  if(document.fullscreenEnabled&&document.documentElement.requestFullscreen)
    document.documentElement.requestFullscreen({navigationUI:'hide'}).then(()=>{
      const o=screen.orientation as ScreenOrientation&{lock?:(v:string)=>Promise<void>}
      o?.lock?.('landscape').catch(()=>{})
    }).catch(()=>{})
}
