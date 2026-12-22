// Fond des menus, peint une fois par écran : le pavillon du combattant tendu
// derrière lui, et une lame bleue qui porte le texte. Aplats seuls.
import {back} from './viewport'
import {JAUNE,BLEU,ROUGE,NOIR,CREME} from './pavillons'
export type Print='archive'|'lobby'|'codex'|'draft'|'page'|'result'|'versus'
const MER='#12323f',MER2='#173f4e',CLAIR='#a9c3ca'
type Encre=[jour:string,ombre:string]
const jaune:Encre=[JAUNE,'#cf6f16'],bleu:Encre=[BLEU,'#17375e'],rouge:Encre=[ROUGE,'#9c2440'],noir:Encre=[NOIR,'#0d1820']
/** Bandes d'encre d'une colonne du pavillon, du haut (0) vers le bas (1). */
function colonne(id:number,u:number):[number,Encre][]{
  if(id===0)return [[.2,jaune],[.84,bleu],[1,jaune]]
  if(id===1)return [[1,rouge]]
  if(id===2)return [[1,Math.floor(u*6)%2?bleu:jaune]]
  return u<.5?[[.5,jaune],[1,noir]]:[[.5,noir],[1,jaune]]
}
/** Lame bleue et crête d'écume : le bord du texte, qui passe devant l'image.
 * sens 1 : la lame couvre la gauche de x, -1 : la droite. Hauteur 1000. */
export function ecume(g:CanvasRenderingContext2D,x:number,sens:number,W:number){
  for(const [c,d,r] of [[CLAIR,34,66],[CREME,12,60],[MER,-46,58]] as [string,number,number][]){
    const bord=Array.from({length:15},(_,i)=>[x+sens*(d+30*Math.sin(i*.62+1)),-20+i*76] as const)
    g.fillStyle=c;g.beginPath();g.moveTo(sens>0?0:W,-20)
    for(const [X,y] of bord)g.lineTo(X,y)
    g.lineTo(sens>0?0:W,1060);g.fill()
    g.beginPath()
    bord.forEach(([X,y],i)=>{const k=r*(.8+.3*Math.abs(Math.sin(i*2.3+1+x)));g.moveTo(X+k,y);g.arc(X,y,k,0,Math.PI*2)})
    g.fill()
  }
}
let signature=''
export function print(style:Print,id:number,skin=0){
  const {width:w,height:h}=back,hash=[w,h,style,id,skin].join('/')
  if(hash===signature)return
  signature=hash
  const g=back.getContext('2d',{alpha:false})!,H=1000,W=H*w/h
  g.setTransform(w/W,0,0,h/H,0,0)
  g.fillStyle=MER;g.fillRect(0,0,W,H)
  if(style==='page'){
    // Flanc de coque : œuvres vives, flottaison, échelle de tirant d'eau.
    g.fillStyle=MER2;g.beginPath();g.moveTo(0,H)
    for(let x=0;x<=W+20;x+=20)g.lineTo(x,770+26*Math.sin(x*.0052)+10*Math.sin(x*.013))
    g.lineTo(W,H);g.fill()
    g.font='800 470px Coque';g.textAlign='right';g.textBaseline='alphabetic';g.fillStyle='#153946';g.fillText('PG 734',W-40,690)
    g.fillStyle='#1d4c5c'
    for(let i=0;i<20;i++)g.fillRect(W-(i%5?34:62),i*50+20,i%5?34:62,7)
    g.setTransform(1,0,0,1,0,0);return
  }
  const gauche=style==='draft'||style==='result'            // le combattant est à gauche
  const [x0,x1]=style==='archive'?[W*.66,W]:style==='codex'?[W*.12,W*.592]:gauche?[0,W*.46]:[W*.41,W]
  const n=Math.ceil((x1-x0)/5)
  for(let i=0;i<n;i++){
    const u=i/n,x=x0+i*(x1-x0)/n,y=34*Math.sin(u*7.4+.6)+12*Math.sin(u*15),ombre=Math.sin(u*7.4+2)>.79
    let t=-60
    for(const [v,e] of colonne(id,u)){const b=v===1?H+60:v*H+y;g.fillStyle=e[ombre?1:0];g.fillRect(x,t,(x1-x0)/n+1.5,b-t+1);t=b}
  }
  const lame=(x:number,sens:number)=>ecume(g,x,sens,W)
  if(gauche)lame(x1,-1)
  else if(style==='codex'){
    lame(x1,-1)
    g.fillStyle=MER;g.fillRect(0,0,x0,H);g.fillStyle=CREME;g.fillRect(x0,0,12,H)
  }else lame(x0,1)
  g.setTransform(1,0,0,1,0,0)
}
