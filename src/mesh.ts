import {Vector3} from 'three'
export type P = [number,number,number]
export const pi=Math.PI,sin=Math.sin,cos=Math.cos
export const vec=(a:P)=>new Vector3(...a)
export const mix=(a:number,b:number,k:number)=>a+(b-a)*k
export const clamp=(a:number,min=0,max=1)=>Math.min(max,Math.max(min,a))
export const sides=[-1,1]
