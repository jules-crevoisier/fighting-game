import {studio} from './studio'
import {App} from './app'
import {styling} from './styling'
import {game,ui} from './viewport'

const params=new URLSearchParams(location.search)
function onFailure(e:unknown){
  document.getElementById('boot')?.remove()
  console.error(e)
  game.style.cssText='position:fixed;inset:0;width:100%;height:100%;background:#12323f;color:white;font:18px Arial,sans-serif'
  ui.style.cssText='display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:8vw;gap:14px;pointer-events:auto'
  ui.innerHTML='<strong style="font-size:30px;color:#f5b81c">FANGSHIFT</strong><div>Le moteur 3D n’a pas pu démarrer. Vérifie que WebGL 2 et l’accélération graphique sont actifs dans ton navigateur.</div><button style="background:white;color:black;padding:14px 32px">Réessayer</button>'
  ui.querySelector('button')!.onclick=()=>location.reload()
}
if(__DEV__&&['rest','fight','id','action','studio'].some(q=>params.has(q))){document.getElementById('boot')?.remove();studio()}
else{
  try {
    const fonts=styling()
    const app=new App()
    if(__DEV__)Object.assign(globalThis,{app})
    app.start(fonts).catch(onFailure)
    if(!__DEV__&&location.protocol!=='file:'&&location.hostname!=='appassets.androidplatform.net'&&location.port!=='5480'&&'serviceWorker' in navigator&&isSecureContext){
      navigator.serviceWorker.register('./sw.js').catch(()=>{})
    }
  }catch(e){onFailure(e)}
}
