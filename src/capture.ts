import type {WebGLRenderer} from 'three'

type SaveResult={ok:boolean,status:'saved'|'cancelled'|'error',name:string}
type Android=Window&{FangshiftAndroid?:{savePng?:(name:string,url:string)=>boolean}}
let pending=false
export function printFrame(renderer:WebGLRenderer,name:string,draw:(printing:boolean)=>void,toast:(text:string)=>void,overlay?:HTMLCanvasElement){
  if(pending)return
  const android=(window as Android).FangshiftAndroid
  const view=renderer.domElement
  const ww=view.width,hh=view.height
  const ow=overlay?.width,oh=overlay?.height
  const scale=Math.min(2.5,2880/ww,1800/hh,Math.sqrt(2764800/(ww*hh)))
  const w=Math.min(2880,Math.round(ww*scale)),h=Math.min(1800,Math.round(hh*scale))
  const filename='Fangshift-'+name+'-'+new Date().toISOString().replace(/[-T:.Z]/g,'')+'.png'
  function fail(){pending=false;toast('Enregistrement impossible')}
  pending=true
  try{
    // Tout le graphisme vient de la scène WebGL. Aucun bouton ni compteur
    // n'est copié. L'écran reprend sa taille avant le rafraîchissement.
    renderer.setSize(w,h,false)
    if(overlay){overlay.width=w;overlay.height=h}
    draw(true)
    let source=view
    // Le combat ajoute le lavis et les éclats sur un calque séparé.
    // Les jauges, les boutons et les noms restent exclus de la photo.
    if(overlay){
      source=document.createElement('canvas')
      source.width=w;source.height=h
      const g=source.getContext('2d')!
      g.drawImage(view,0,0)
      g.drawImage(overlay,0,0)
    }
    if(android?.savePng){
      const onResult=(event:Event)=>{
        const {status}=(event as CustomEvent<SaveResult>).detail
        window.removeEventListener('androidpng',onResult)
        pending=false
        if(status==='saved')toast('Image enregistrée')
        else if(status==='error')fail()
      }
      window.addEventListener('androidpng',onResult)
      try{
        if(!android.savePng(filename,source.toDataURL('image/png')))throw Error()
      }catch{window.removeEventListener('androidpng',onResult);fail()}
    }else{
      source.toBlob(blob=>{
        if(!blob){fail();return}
        try{
          const url=URL.createObjectURL(blob)
          const link=document.createElement('a')
          link.download=filename;link.href=url
          document.body.append(link);link.click();link.remove()
          window.setTimeout(()=>URL.revokeObjectURL(url),40000)
          toast('Capture PNG  ·  '+w+' × '+h)
          pending=false
        }catch{fail()}
      },'image/png')
    }
  }catch{fail()}
  finally{
    if(overlay){overlay.width=ow!;overlay.height=oh!}
    renderer.setSize(ww,hh,false)
    draw(false)
  }
}
