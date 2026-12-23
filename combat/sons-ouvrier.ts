// Calcule les sons à côté du jeu, pendant le chargement : l'image n'attend jamais. Les premières variantes de tout, puis les autres.
import {catalogue} from './sons'
const L=Object.entries(catalogue()).flatMap(([nom,l])=>l.map((f,i)=>({nom,i,f}))).sort((a,b)=>a.i-b.i)
for(const {nom,i,f} of L){const [g,d]=f();(postMessage as (m:unknown,t:Transferable[])=>void)([nom,i,g,d],[g.buffer,d.buffer])}
