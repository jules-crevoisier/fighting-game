import * as T from 'three'
import {Batch,seed,sides} from './stage-kit'
import {pagoda} from './stage-temple'

// De biais, on aperçoit la rue qui continue derrière chaque portique.
// Les deux extrémités partagent le lot de la façade. En vue de combat
// habituelle aucun des trois ensembles n'est envoyé au GPU.
function ends(g:Batch,id:number,ink:string,shade:string,trim:string,metal:string,signal:string,glass:string){
  for(const s of sides){
    const x=30*s
    g.quad([x,-16,-3.45],[x,-16,4.55],[x,-.013,4.55],[x,-.013,-3.45],ink,shade)
    if(id===0){
      // La bretelle du viaduc rejoint le prochain carrefour.
      g.box(21.3*s,.192,3.349,17.4,.405,.326,shade,trim,ink)
      g.box(21.3*s,.411,3.349,17.4,.078,.361,trim,metal,shade)
      for(let j=0;j<3;j++){
        const pole=s*(18.06+5.25*j)
        g.box(pole,1.882,3.284,.128,3.836,.131,trim,metal,shade)
        g.box(pole,3.773,2.489,.154,.151,1.729,trim,metal,shade)
        g.box(pole,3.671,1.866,.197,.082,.549,metal,trim,glass)
        g.cable([pole,3.515,3.288],[pole-5.25*s,3.515,3.288],.357,.037,ink,7)
        for(let i=0;i<5;i++){
          const a=pole-i*s*1.043
          g.face(a,.267,3.521,.263,.077,metal,signal)
          g.quad([a,-.003,.726],[a+s*.694,-.003,.726],[a+s*.694,-.003,.805],[a,-.003,.805],metal)
        }
      }
      g.box(12.81*s,1.761,3.284,.118,3.583,.141,trim,metal,shade)
    }else if(id===1){
      // Le muret et ses lanternes encadrent une pagode au bout de l'allée.
      g.box(22.13*s,.386,3.189,15.74,.784,.433,trim,metal,shade)
      g.box(22.13*s,.806,3.189,15.74,.116,.742,ink,metal,shade)
      for(let j=0;j<6;j++){
        const a=s*(14.652+2.861*j)
        g.box(a,1.071,3.185,.303,.457,.302,metal,trim,'#ef7f6d')
        g.box(a,1.319,3.185,.492,.086,.51,ink,trim,shade)
        g.face(a,1.089,3.353,.242,.307,'#e85765',signal)
      }
      g.box(24.72*s,.812,.431,4.089,1.682,3.748,shade,trim,ink)
      // Son entrée regarde les marches et non le vide devant la piste.
      const start=g.pos.length,a=Math.cos(1.184),b=s*Math.sin(1.184)
      g.box(0,3.92,0,1.512,4.578,1.316,ink,shade,ink)
      pagoda(g,0,1.65,0,1.31,4)
      for(let j=start;j<g.pos.length;j+=3){
        const x=g.pos[j],z=g.pos[j+2]
        g.pos[j]=24.72*s+x*a-z*b
        g.pos[j+2]=.431+x*b+z*a
      }
    }else if(id===2){
      // Les modules filtrants sont alimentés par le conduit inférieur.
      g.box(21.14*s,.326,2.832,17.714,.671,.772,shade,metal,ink)
      g.box(21.14*s,.495,3.279,17.714,.138,.239,trim,metal,shade)
      for(let j=0;j<4;j++){
        const a=s*(14.33+4.179*j),h=[1.369,2.467,1.966,2.119][j]
        g.box(a,h*.5,.221,3.519,h,4.622,trim,metal,shade)
        g.box(a,h-.113,.221,3.768,.171,4.956,shade,metal,ink)
        for(let k=0;k<4;k++)g.face(a,h-.333-k*.095,2.548,2.611,.062,shade)
        g.face(a,h-.085,2.709,1.208,.062,j%2?glass:signal)
      }
    }else{
      // Les toits en escalier ancrent le belvédère au poste de montagne.
      for(let j=0;j<4;j++){
        const a=s*(12.331+4.82*j),h=[1.648,1.968,2.361,1.737][j]
        g.box(a,h*.5-2.067,-.705,4.784,h,4.775,trim,metal,shade)
        g.box(a,h-2.044,-.705,4.833,.149,5.104,metal,'#d7e9fd',metal)
        for(let k=0;k<5;k++)g.face(a+(k-2)*.854,h-2.31,1.692,.71,.217,ink,shade)
        if(j%2){
          g.box(a,h-1.742,-1.426,1.243,.554,1.027,shade,metal,trim)
          g.box(a,h-1.468,-1.426,1.331,.113,1.136,metal,'#eff8ff',glass)
          g.face(a,h-1.753,-.899,.417,.108,signal)
        }
      }
    }
  }
}

// Les plans larges et les prises de vue au ras du sol découvrent la face
// avant de la piste. Elle occupe la fin de l'index d'architecture. Sa plage
// de triangles reste exclue du rendu dès qu'elle sort du volume de vision.
export function plinth(g:Batch,id:number){
  const core=g.idx.length
  const [ink,shade,trim,metal,signal,glass]=[
    ['#180f24','#25182f','#543048','#a55155','#ff8a4c','#f0b467'],
    ['#11102c','#1d1b40','#382657','#833062','#f79058','#5bdce8'],
    ['#0c1827','#142435','#244150','#385f69','#cc893b','#70cd9b'],
    ['#12223e','#203451','#2d4d70','#6684a3','#e86837','#a1d9e7']
  ][id]
  ends(g,id,ink,shade,trim,metal,signal,glass)
  const first=g.idx.length
  const wall=4.266,edge=4.552
  const r=seed(9280+id)
  const slab=(y:number,z:number,h:number,c:string,lit=c)=>g.face(0,y,z,60,h,c,lit)
  slab(-8.072,wall,16,ink,shade)
  slab(-1.905,wall+.007,3.126,ink,trim)
  slab(-.193,edge,.373,ink,trim)
  slab(-.049,edge+.004,.083,trim,metal)
  slab(-.324,edge+.006,.036,trim,metal)
  g.quad([-30,-.374,wall],[30,-.374,wall],[30,-.371,edge],[-30,-.371,edge],ink)
  slab(-2.526,4.417,.234,ink,shade)
  slab(-2.429,4.419,.071,shade,trim)
  slab(-3.431,4.426,.202,ink,trim)
  slab(-3.344,4.434,.046,shade,metal)

  const lane=3.714
  for(let i=-6;i<=6;i++){
    const x=i*lane,u=x-lane*.5
    // Le léger décalage entre les plans donne une vraie parallaxe aux
    // baies, aux retours des poutres et aux câbles vus de trois quarts.
    g.box(u,-8.07,4.449,.246,15.85,.351,shade,trim,ink)
    g.face(u,-1.426,4.631,.114,2.067,shade,trim)
    g.face(u,-.319,4.635,.323,.127,ink,metal)
    g.face(u,-.419,4.637,.264,.04,metal)
    if(id===0){
      const a=i%2?1:-1
      const x0=x-a*1.76,x1=x+a*1.76
      g.line([x0,-2.43,4.451],[x1,-.356,4.451],.272,ink)
      g.line([x0,-2.405,4.474],[x1,-.331,4.474],.179,trim)
      g.line([x0,-2.293,4.481],[x1,-.219,4.481],.026,metal)
      for(let j=0;j<3;j++){
        const w=x+.787+j*.262
        g.line([w,-.248,4.562],[w+.108,-.106,4.562],.112,signal)
      }
      g.cable([u,-.429,4.548],[u+lane,-.429,4.548],r(.317,.627),.063,ink,7)
      g.face(x,-.453,4.424,.789,.173,ink)
      g.face(x,-.445,4.446,.611,.041,glass)
    }else if(id===1){
      for(const s of sides){
        const x0=x+s*1.734,x1=x+s*.993
        g.line([x0,-1.242,4.481],[x1,-.367,4.481],.173,metal)
        g.line([x0,-1.301,4.511],[x1,-.426,4.511],.047,trim)
        g.face(x+s*.233,-1.033,4.33,.038,1.235,shade,metal)
      }
      g.face(u,-.813,4.653,.162,.721,ink,metal)
      g.face(u,-.592,4.659,.254,.048,signal)
      g.circle(x,-.956,4.367,.466,metal,4)
      g.circle(x,-.956,4.372,.371,shade,4)
      g.circle(x,-.956,4.38,.214,signal,4)
      g.circle(x,-.956,4.387,.156,ink,4)
      g.face(x,-.326,4.562,1.436,.029,glass)
    }else if(id===2){
      g.face(x,-1.316,4.291,3.182,1.711,ink,shade)
      for(let j=0;j<7;j++){
        const y=-.593-j*.179
        g.face(x,y,4.354,2.598,.125,shade,j<3?metal:trim)
      }
      g.face(x,-.499,4.368,1.471,.049,glass)
      for(let j=0;j<5;j++){
        const x0=u+.367+j*.167
        g.line([x0,-.262,4.564],[x0+.089,-.081,4.564],.096,signal)
      }
      for(const s of sides)g.face(x+s*1.493,-1.373,4.494,.09,1.941,trim,metal)
      g.face(u,-.722,4.639,.112,.298,glass)
    }else{
      g.face(x,-1.199,4.306,3.262,1.377,ink,trim)
      for(let j=0;j<4;j++){
        const w=x+(.748*j-1.122)
        g.face(w,-1.177,4.331,.714,.978,shade,metal)
        g.face(w,-.771,4.356,.682,.053,j%3===0?glass:trim)
      }
      g.face(x,-.212,4.562,1.826,.087,signal)
      for(let j=0;j<10;j++){
        const w=x+r(-1.721,1.721),h=r(.051,.353)
        g.tri([w-.037,-.029,4.59],[w+.067,-.029,4.59],[w+.067,-h,4.602],j%4?metal:glass)
      }
      g.face(x,-.034,4.59,lane,.047,metal,'#b4d7ed')
    }
  }
  const end=g.idx.length
  const region=new T.Box3(new T.Vector3(-30,-16.1,4.24),new T.Vector3(30,0,4.68))
  const wings=sides.map(s=>new T.Box3().setFromPoints([
    new T.Vector3(9.881*s,-16.1,-3.52),new T.Vector3(30.1*s,8.05,4.56)
  ]))
  const view=new T.Frustum(),vp=new T.Matrix4()
  return (geometry:T.BufferGeometry,camera:T.PerspectiveCamera)=>{
    view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const seen=camera.position.z>4.24&&view.intersectsBox(region)
    const distant=seen||view.intersectsBox(wings[0])||view.intersectsBox(wings[1])
    geometry.setDrawRange(0,seen?end:distant?first:core)
  }
}
