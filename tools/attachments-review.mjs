/**
 * Vérification sans export des coutures après déformation par le vrai shader.
 * À relancer après le maillage, la palette et les poses des deux personnages.
 *
 * PowerShell, depuis la racine du projet
 *   $env:FANGSHIFT_TRIAL = '1'
 *   node tools/attachments-review.mjs --full
 *   node tools/attachments-review.mjs --full echo --wind=0
 *   node tools/attachments-review.mjs smog
 *
 * FANGSHIFT_RUN, facultatif en essayage, désigne une copie par chemin absolu.
 * Avec FANGSHIFT_TRIAL=0, le contrôle lit les modèles du jeu.
 * --full parcourt toutes les poses, sans vent puis aux deux limites du vent.
 * Le contrôle rapide échantillonne une image sur huit et conserve les impacts.
 * Une absence de contact signifie qu'aucun triangle de l'attache n'a croisé
 * sa pièce porteuse. Inspecter alors la première pose indiquée, une fixation
 * entièrement cachée dans le vêtement pouvant aussi produire cette mesure.
 */
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {config} from './config.mjs'
import {sampleRoot,samplePlugins} from './essayage.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const source=String.raw`
import * as T from 'three'
import {model} from './src/wardrobe'
import {vertex} from './src/sewing'
import {prepareDrape} from './tools/pleat-gl.mjs'
T.TextureLoader.prototype.load=function(_url,onLoad){const t=new T.Texture();onLoad?.(t);return t}

// Intersection de Möller-Trumbore. Les indices sont des décalages dans le
// tampon xyz du shader. Tester les trois arêtes dans les deux sens.
function segment(p,q,a,b,c,r){
  const ex=r[b]-r[a],ey=r[b+1]-r[a+1],ez=r[b+2]-r[a+2]
  const fx=r[c]-r[a],fy=r[c+1]-r[a+1],fz=r[c+2]-r[a+2]
  const dx=r[q]-r[p],dy=r[q+1]-r[p+1],dz=r[q+2]-r[p+2]
  const hx=dy*fz-dz*fy,hy=dz*fx-dx*fz,hz=dx*fy-dy*fx
  const det=ex*hx+ey*hy+ez*hz
  if(Math.abs(det)<1e-14)return false
  const inv=1/det,sx=r[p]-r[a],sy=r[p+1]-r[a+1],sz=r[p+2]-r[a+2]
  const u=(sx*hx+sy*hy+sz*hz)*inv
  if(u<0||u>1)return false
  const jx=sy*ez-sz*ey,jy=sz*ex-sx*ez,jz=sx*ey-sy*ex
  const v=(dx*jx+dy*jy+dz*jz)*inv
  if(v<0||u+v>1)return false
  const t=(fx*jx+fy*jy+fz*jz)*inv
  return t>=0&&t<=1
}
function contact({small:S,big:B},r){
  let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
  for(let i=0;i<S.length;i++){
   const j=S[i]
   x=Math.min(x,r[j]);y=Math.min(y,r[j+1]);z=Math.min(z,r[j+2])
   X=Math.max(X,r[j]);Y=Math.max(Y,r[j+1]);Z=Math.max(Z,r[j+2])
  }
  for(let k=0;k<B.length;k+=3){
   const a=B[k],b=B[k+1],c=B[k+2]
   const l=Math.min(r[a+1],r[b+1],r[c+1]),L=Math.max(r[a+1],r[b+1],r[c+1])
   if(l>Y||L<y)continue
   const j=Math.min(r[a],r[b],r[c]),J=Math.max(r[a],r[b],r[c])
   if(j>X||J<x)continue
   const m=Math.min(r[a+2],r[b+2],r[c+2]),M=Math.max(r[a+2],r[b+2],r[c+2])
   if(m>Z||M<z)continue
   for(let f=0;f<S.length;f+=3){
    const d=S[f],e=S[f+1],g=S[f+2]
    if(Math.min(r[d+1],r[e+1],r[g+1])>L||Math.max(r[d+1],r[e+1],r[g+1])<l)continue
    if(Math.min(r[d],r[e],r[g])>J||Math.max(r[d],r[e],r[g])<j)continue
    if(Math.min(r[d+2],r[e+2],r[g+2])>M||Math.max(r[d+2],r[e+2],r[g+2])<m)continue
    if(segment(d,e,a,b,c,r)||segment(e,g,a,b,c,r)||segment(g,d,a,b,c,r)||segment(a,b,d,e,g,r)||segment(b,c,d,e,g,r)||segment(c,a,d,e,g,r))return true
   }
  }
  return false
 }

// Repérage par le patron et ses dimensions, jamais par un numéro de sommet.
const scale=1.335
function pieces(g,info){
 const {position,rig,section}=g.attributes
 const owner=new Uint16Array(info.v)
 const groups=info.groups.map(([name,start,count],i)=>{
   owner.fill(i,start,start+count)
   const box=new T.Box3()
   const v=new T.Vector3()
   let fixed=true
   for(let j=start;j<start+count;j++){
     box.expandByPoint(v.fromBufferAttribute(position,j).divideScalar(scale))
     if(section.getX(j)!==0||rig.getX(j)!==1||rig.getZ(j)!==0)fixed=false
   }
   const size=box.getSize(v)
   return {name,start,count,faces:[],minX:box.min.x,midX:(box.min.x+box.max.x)/2,dx:size.x,dy:size.y,dz:size.z,fixed}
 })
 const ix=g.index.array
 for(let k=0;k<ix.length;k+=3){
   const f=owner[ix[k]]
   if(owner[ix[k+1]]!==f||owner[ix[k+2]]!==f)throw Error('Triangle à cheval sur deux pièces')
   groups[f].faces.push(ix[k]*3,ix[k+1]*3,ix[k+2]*3)
 }
 return (...names)=>groups.filter(p=>names.includes(p.name))
}

// Les surjets ont un petit relief. Suivre la distance entre l'axe du tube
// et son point d'appui sur la doublure plutôt que demander une intersection.
function seam(group,target,g){
 const rest=g.attributes.position.array
 const uv=g.attributes.uv
 const {start,count}=group
 let width=1
 while(width<count&&uv.getY(start+width)===uv.getY(start))width++
 if(width<3||count%width)throw Error('Grille de couture invalide')
 const point=new T.Vector3(),v=new T.Vector3()
 function center(data,j){
   point.set(0,0,0)
   // Le dernier sommet est le doublon du premier au raccord des UV.
   for(let i=0;i<width-1;i++)point.add(v.fromArray(data,3*(j+i)))
   point.divideScalar(width-1)
 }
 const tri=new T.Triangle(),q=new T.Vector3(),pins=[]
 for(let j=start;j<start+count;j+=width){
   center(rest,j)
   const nearby=[]
   for(const p of target)for(let k=0;k<p.faces.length;k+=3){
     const a=p.faces[k],b=p.faces[k+1],c=p.faces[k+2]
     tri.a.fromArray(rest,a);tri.b.fromArray(rest,b);tri.c.fromArray(rest,c)
     tri.closestPointToPoint(point,q)
     const d=point.distanceToSquared(q)
     // Un même sommet peut glisser tangentiellement de plus de 15 mm sur
     // un grand mouvement du genou. Comparer les faces du voisinage local.
     if(d<(.06*scale)**2)nearby.push(a,b,c)
   }
   if(!nearby.length)throw Error('Couture sans support')
   pins.push({j,nearby})
 }
 const stats={name:group.name,rings:pins.length,peak:0,total:0,worst:''}
 return {stats,measure(data,where){
   for(const {j,nearby} of pins){
     center(data,j)
     let best=Infinity
     for(let k=0;k<nearby.length;k+=3){
       tri.a.fromArray(data,nearby[k]);tri.b.fromArray(data,nearby[k+1]);tri.c.fromArray(data,nearby[k+2])
       tri.closestPointToPoint(point,q)
       best=Math.min(best,point.distanceToSquared(q))
     }
     const d=Math.sqrt(best)*1000/scale
     stats.total+=d
     if(d>stats.peak){stats.peak=d;stats.worst=where}
   }
 }}
}

function makeChecks(g,info,id){
 const named=pieces(g,info),cuts=[],seams=[]
 function check(label,sources,targets,fraction=0){
   if(!sources.length)throw Error('Attache absente « '+label+' »')
   sources.forEach((s,i)=>{
     const name=label+(sources.length>1?' '+(i+1):'')
     const supports=targets.filter(t=>t!==s)
     if(!supports.length)throw Error('Support absent « '+name+' »')
     const small=[],big=supports.filter(t=>!s.fixed||!t.fixed).flatMap(t=>t.faces)
     const rigid=s.fixed?supports.filter(t=>t.fixed).flatMap(t=>t.faces):[]
     // Le patron est maillé dans l'ordre des sections transversales.
     // Isoler l'une des extrémités d'une boucle dès que c'est nécessaire.
     const f=s.faces
     for(let k=0;k<f.length;k+=3){
       const u=((f[k]+f[k+1]+f[k+2])/9-s.start)/s.count
       if(fraction>0&&u>fraction||fraction<0&&u<1+fraction)continue
       small.push(f[k],f[k+1],f[k+2])
     }
     if(!small.length||!big.length&&!rigid.length)throw Error('Patron incomplet « '+name+' »')
     cuts.push({small,big,rigid,fixed:!big.length,stats:{name,tests:0,misses:0,first:''}})
   })
 }
 const coat=['Imperméable','Imperméable • tranche','Imperméable • contre-parement','Passepoil • Imperméable']
 const waist=named(...coat,'Doublure • poncho','Sous-veste','Pochette','Sangle • ceinture')
 check('Ruban',named('Ruban'),waist)
 if(id===1){
   check('Cordon d’ourlet',named('Cordon • ourlet'),named(...coat,'Doublure • poncho','Jupe • pan gauche'))
   const harness=named('Sangle • baudrier')
   const back=named('Sangle • retour').filter(p=>p.dy>.15)
   check('Retour bas',back,harness,-.28)
   check('Baudrier bas',harness,back,-.28)
   check('Câble du baudrier',named('Sangle • câble'),harness,-.28)
   const bag=named('Sac • dos','Sac • rabat','Pochette','Sac • bourrelet','Pochette • rabat').filter(p=>p.fixed)
   const links=named('Sac • sangle','Sac • lien','Pochette • sangle')
   check('Pattes du sac',links,bag,.28)
   check('Pattes basses',links.filter(p=>p.name!=='Pochette • sangle'),bag,-.28)
   const wires=named('Sac • câble','Sac • anneau','Sac • poignée')
   check('Départ de boucle du sac',wires,[...bag,...links],.28)
   check('Retour de boucle du sac',wires,[...bag,...links],-.28)
   const lining=named('Doublure • poncho','Jupe • pan gauche')
   for(const p of named('Jupe • surjet','Jupe • galon'))if(p.dy>p.dx)seams.push(seam(p,lining,g))
 }else{
   const shell=named('Imperméable')
   check('Suspension',named('Sangle • suspension'),shell,-.28)
   check('Sangle de flanc',named('Sangle • flanc').filter(p=>p.dz>.112),shell,-.28)
   check('Ruban de flanc',named('Ruban • flanc'),waist)
   check('Dragonne de hanche',named('Dragonne').filter(p=>p.minX>.14),waist,-.28)
   const center=named('Dragonne').filter(p=>p.minX<0)
   const pants=named('Sarouel • plis')
   // Les branches peuvent se retrouver entièrement sous la jambe levée.
   // Vérifier leur sortie du pantalon sur leur jambe respective.
   check('Dragonne centrale gauche',center,pants.filter(p=>p.midX>0),.5)
   check('Dragonne centrale droite',center,pants.filter(p=>p.midX<0),-.5)
 }

 const coatMesh=named('Imperméable')
 check('Encolure',named('Col intérieur','Col • repli'),coatMesh)
 if(id===1){
   check('Sac contre dos',named('Sac • dos'),coatMesh)
   const ties=named('Sangle • retour','Sangle • baudrier').filter(p=>p.dy>.15)
   check('Sangle au sac',ties,named('Sac • dos','Sac • rabat','Pochette').filter(p=>p.fixed),.55)
   check('Pochette ventrale',named('Pochette').filter(p=>!p.fixed),coatMesh)
   check('Lanière contre boucle',named('Sangle • lanière'),named('Sangle • boucle'))
   check('Câble au départ',named('Sangle • câble'),[...ties,...named('Sangle • lanière')],.28)
 }else{
   const chest=named('Sangle • croisée','Sangle • retour','Sangle • renfort','Sangle • oblique','Sangle • suspension','Sangle • flanc').filter(p=>p.dy>.10)
   const mesh=[...chest,...named('Étui','Sangle • dos'),...coatMesh]
   check('Sangle au début',chest,mesh,.25)
   check('Sangle à la fin',chest,mesh,-.25)
   check('Fil au départ',named('Sangle • câble'),mesh,.25)
   check('Fil au retour',named('Sangle • câble'),mesh,-.25)
   check('Étui sur sangle',named('Étui'),[...chest,...named('Sangle • dos')])
   check('Dos sur veste',named('Sangle • dos'),coatMesh)
   check('Dragonne hanche haut',named('Dragonne').filter(p=>p.minX>.14),waist,.28)
   check('Poches sur ceinture',named('Pochette'),named('Sangle • ceinture'))
 }

 return {cuts,seams}
}

// Les points V sont tous exprimés dans le même repère. La translation
// verticale du combattant ne change ni les distances ni les contacts.
window.audit=function({info,clips,id,step,winds}){
 const gl=document.createElement('canvas').getContext('webgl2')
 if(!gl)throw Error('Contexte WebGL 2 requis')
 const program=gl.createProgram()
 function attach(type,code){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,code)
   gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(program,shader)
 }
 const pre='#version 300 es\nprecision highp float;\n#define attribute in\n#define varying out\nuniform mat4 modelViewMatrix,projectionMatrix;uniform mat3 normalMatrix;in vec3 position,normal;in vec2 uv;\n'
 attach(gl.VERTEX_SHADER,pre+vertex)
 attach(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}')
 gl.transformFeedbackVaryings(program,['V'],gl.INTERLEAVED_ATTRIBS)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.uniform1f(gl.getUniformLocation(program,'mantle'),id===1?1:0)
 const m=model(id),attrs=m.g.attributes
 const bend=prepareDrape(gl,program,m)
 for(const [name,a] of Object.entries(attrs)){
   const loc=gl.getAttribLocation(program,name)
   if(loc<0)continue
   const x=new Float32Array(a.count*a.itemSize)
   for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)x[i*a.itemSize+j]=a.getComponent(i,j)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,x,gl.STATIC_DRAW)
   gl.enableVertexAttribArray(loc)
   gl.vertexAttribPointer(loc,a.itemSize,gl.FLOAT,false,0,0)
 }
 const N=attrs.position.count
 if(N!==info.v||m.g.index.count!==3*info.f)throw Error('Géométrie et patron incohérents')
 const i4=new T.Matrix4(),i3=new T.Matrix3()
 const u=k=>gl.getUniformLocation(program,k)
 gl.uniformMatrix4fv(u('modelViewMatrix'),false,i4.elements)
 gl.uniformMatrix4fv(u('projectionMatrix'),false,i4.elements)
 gl.uniformMatrix3fv(u('normalMatrix'),false,i3.elements)
 const pivots={rightHip:6,leftHip:12,rightKnee:7,leftKnee:13,rightAnkle:8,leftAnkle:14}
 for(const [k,i] of Object.entries(pivots))gl.uniform3fv(u(k),m.bind[i].toArray())
 const joints=u('joints'),grip=u('grip'),motion=u('motion'),expression=u('expression')
 const data=new Float32Array(N*3)
 const buffer=gl.createBuffer()
 gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
 gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,data.byteLength,gl.STREAM_READ)
 gl.enable(gl.RASTERIZER_DISCARD)

 const {cuts,seams}=makeChecks(m.g,info,id)
 const matrices=new Float32Array(16*15)
 let frames=0
 for(const clip of clips){
   for(let k=0;k<clip.frames.length;k++){
     if(k%step!==0&&k!==clip.frames.length-1&&!clip.impacts.includes(k))continue
     const f=clip.frames[k]
     for(let i=0;i<15;i++)matrices.set(f.bones[i],16*i)
     bend(matrices)
     gl.uniformMatrix4fv(joints,false,matrices)
     gl.uniform1f(grip,f.grip)
     gl.uniform4fv(expression,f.expression??[1,1,0,0])
     for(const wind of winds){
       gl.uniform2f(motion,f.time,wind)
       gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer)
       gl.beginTransformFeedback(gl.POINTS)
       gl.drawArrays(gl.POINTS,0,N)
       gl.endTransformFeedback()
       gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
       gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
       gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,data)
       if(gl.getError()!==gl.NO_ERROR)throw Error('Échec de lecture des positions')
       const where=clip.key+'-'+k+' vent '+wind
       for(const cut of cuts){
         // Deux pièces rigidement attachées au même os se déplacent ensemble.
         if(cut.fixed&&frames)continue
         const s=cut.stats
         s.tests++
         if(!frames&&cut.rigid.length&&contact({small:cut.small,big:cut.rigid},data)){
           cut.fixed=true
           continue
         }
         if(!contact(cut,data)){
           s.misses++
           s.first||=where
         }
       }
       for(const seam of seams)seam.measure(data,where)
       frames++
     }
   }
 }
 gl.getExtension('WEBGL_lose_context')?.loseContext()
 if(!frames)throw Error('Aucune pose à évaluer')
 return {frames,cuts:cuts.map(c=>c.stats),seams:seams.map(s=>s.stats)}
}
`

const args=process.argv.slice(2)
const ids={smog:1,echo:2}
const names=args.filter(s=>Object.hasOwn(ids,s))
const step=args.includes('--full')?1:8
const value=args.find(s=>s.startsWith('--wind='))?.slice(7)
const winds=value===undefined?step===1?[0,-1.15,1.1]:[0]:[Number(value)]
if(value===''||!winds.every(Number.isFinite)||args.some(s=>!names.includes(s)&&s!=='--full'&&!s.startsWith('--wind=')))throw Error('Commande attendue : node tools/attachments-review.mjs [--full] [smog] [echo] [--wind=0]')
const {outputFiles}=await build({...config,plugins:samplePlugins,write:false,entryPoints:[],stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'}})
const json=async name=>JSON.parse(await readFile(sampleRoot+'output/mesh/'+name+'.json','utf8'))
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:outputFiles[0].text})
  for(const name of names.length?names:Object.keys(ids)){
    const info=await json(name)
    const {clips}=await json(name+'.poses')
    const result=await page.evaluate(opts=>window.audit(opts),{info,id:ids[name],clips,step,winds})
    const count=result.cuts.reduce((n,c)=>n+c.tests,0)
    const misses=result.cuts.filter(c=>c.misses)
    console.log(name,info.v,'sommets,',result.frames,'poses avec vent,',result.cuts.length,'liaisons,',count,'mesures')
    for(const c of misses)console.error(' ',c.name,'sans contact',c.misses+'/'+c.tests,'dès',c.first)
    if(misses.length)process.exitCode=1
    else console.log('  Toutes les liaisons restent en contact.')
    for(const s of result.seams)console.log(' ',s.name,s.rings,'anneaux, relief moyen',(s.total/(result.frames*s.rings)).toFixed(2),'mm, maximum',s.peak.toFixed(2),'mm en',s.worst)
  }
}finally{await browser.close()}
