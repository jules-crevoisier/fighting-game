// Dragonne d'Echo. Lire les sommets et normales écrits par le vrai vertex
// shader et les comparer au patron. L'option --avant=<dossier> recharge
// l'ancien echo.form et son echo.drape sans toucher aux fichiers du jeu.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {config} from './config.mjs'
import {sampleRoot,samplePlugins} from './essayage.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const avant=process.argv.find(s=>s.startsWith('--avant='))?.slice(8)
const detail=process.argv.includes('--detail')
const racine=join(sampleRoot,'output','mesh')
const sortie=join(sampleRoot,'output','qa')
const {groups}=JSON.parse(await readFile(join(racine,'echo.json'),'utf8'))
const {clips,scale}=JSON.parse(await readFile(join(racine,'echo.poses.json'),'utf8'))
const source=String.raw`
import * as T from 'three'
import {model} from './src/wardrobe'
import {vertex} from './src/sewing'
import {prepareDrape} from './tools/pleat-gl.mjs'
T.TextureLoader.prototype.load=function(_url,onLoad){const t=new T.Texture();onLoad?.(t);return t}
window.sonde=async ({groups,clips,scale,section,detail})=>{
 const gl=document.createElement('canvas').getContext('webgl2')
 if(!gl)throw Error('Contexte WebGL 2 requis')
 const programme=gl.createProgram()
 function compiler(type,texte){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,texte)
   gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(programme,shader)
 }
 const pre='#version 300 es\nprecision highp float;\n#define attribute in\n#define varying out\nuniform mat4 modelViewMatrix,projectionMatrix;uniform mat3 normalMatrix;in vec3 position,normal;in vec2 uv;\n'
 compiler(gl.VERTEX_SHADER,pre+vertex)
 compiler(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 couleur;void main(){couleur=vec4(0.);}')
 gl.transformFeedbackVaryings(programme,['V','N'],gl.INTERLEAVED_ATTRIBS)
 gl.linkProgram(programme)
 if(!gl.getProgramParameter(programme,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(programme))
 gl.useProgram(programme)
 const m=model(2),attrs=m.g.attributes
 const candidats=groups.filter(([titre,debut,n])=>titre==='Dragonne'&&n===203&&
    attrs.position.getX(debut)>0&&attrs.position.getX(debut+n-1)<0)
 if(candidats.length!==1||!m.field)throw Error('Dragonne ou champ de drapé absent')
 const [,debut,n]=candidats[0]
 for(let j=debut;j<debut+n;j++)if(attrs.section.getX(j)!==section)
   throw Error('Forme d’Echo incompatible. Section attendue '+section)
 for(const [nom,attr] of Object.entries(attrs)){
   const loc=gl.getAttribLocation(programme,nom)
   if(loc<0)continue
   const x=new Float32Array(n*attr.itemSize)
   for(let i=0;i<n;i++)for(let j=0;j<attr.itemSize;j++)x[i*attr.itemSize+j]=attr.getComponent(i+debut,j)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,x,gl.STATIC_DRAW)
   gl.enableVertexAttribArray(loc)
   gl.vertexAttribPointer(loc,attr.itemSize,gl.FLOAT,false,0,0)
 }
 const u=nom=>gl.getUniformLocation(programme,nom)
 gl.uniformMatrix4fv(u('modelViewMatrix'),false,new T.Matrix4().elements)
 gl.uniformMatrix4fv(u('projectionMatrix'),false,new T.Matrix4().elements)
 gl.uniformMatrix3fv(u('normalMatrix'),false,new T.Matrix3().elements)
 for(const [nom,i] of Object.entries({rightHip:6,leftHip:12,rightKnee:7,leftKnee:13,rightAnkle:8,leftAnkle:14}))
    gl.uniform3fv(u(nom),m.bind[i].toArray())
 const articulations=u('joints'),vent=u('motion'),matrices=new Float32Array(240)
 const ajuster=prepareDrape(gl,programme,m)
 gl.enable(gl.RASTERIZER_DISCARD)
 const cible=gl.TRANSFORM_FEEDBACK_BUFFER,tampon=gl.createBuffer()
 const floats=n*6,octets=floats*4
 const point=(data,j)=>new T.Vector3().fromArray(data,6*j)
 const longueurs=data=>{
   const milieux=Array.from({length:n/7},(_,i)=>{
     const p=new T.Vector3()
     for(let j=0;j<6;j++)p.add(point(data,7*i+j))
     return p.multiplyScalar(1/6)
   })
   return milieux.slice(1).map((p,i)=>p.distanceTo(milieux[i]))
 }
 const patron=new Float32Array(floats)
 for(let j=0;j<n;j++)new T.Vector3().fromBufferAttribute(attrs.position,debut+j).divideScalar(scale).toArray(patron,6*j)
 const pas=longueurs(patron)
 const total=liste=>liste.reduce((a,b)=>a+b,0)
 const stats={section,sommets:n,patron_m:total(pas),actions:clips.length,essais:[]}
 for(const souffle of [0,-1,1]){
   const bilan={vent:souffle,images:0}
   const borne=(nom,valeur,max)=>{
     if(!Number.isFinite(valeur))throw Error('Mesure non finie '+nom)
     if(!bilan[nom]||(max?valeur>bilan[nom].valeur:valeur<bilan[nom].valeur))
        bilan[nom]={valeur,action,age}
   }
   let action,age
   for(const clip of clips){
     action=clip.key
     const mesures=new Float32Array(floats*clip.frames.length)
     gl.bindBuffer(cible,tampon)
     gl.bufferData(cible,mesures.byteLength,gl.STREAM_READ)
     for(age=0;age<clip.frames.length;age++){
       const f=clip.frames[age]
       for(let i=0;i<15;i++)matrices.set(f.bones[i],16*i)
       if(section===4)ajuster(matrices)
       gl.uniformMatrix4fv(articulations,false,matrices)
       gl.uniform2f(vent,f.time,souffle)
       gl.bindBufferRange(cible,0,tampon,age*octets,octets)
       gl.beginTransformFeedback(gl.POINTS)
       gl.drawArrays(gl.POINTS,0,n)
       gl.endTransformFeedback()
     }
     gl.bindBufferBase(cible,0,null)
     gl.bindBuffer(cible,tampon)
     gl.getBufferSubData(cible,0,mesures)
     if(gl.getError()!==gl.NO_ERROR)throw Error('Échec de lecture des sommets')
     for(age=0;age<clip.frames.length;age++){
       const q=mesures.subarray(age*floats,(age+1)*floats)
       const h=clip.frames[age].height||0
       for(let j=0;j<q.length;j+=6){
         q[j]=-q[j]/scale;q[j+1]=(h-q[j+1])/scale;q[j+2]=-q[j+2]/scale
         borne('sol_min_m',q[j+1],false)
         const norme=q[j+3]**2+q[j+4]**2+q[j+5]**2
         if(!(norme>.999&&norme<1.001))throw Error('Normale invalide')
       }
       const ds=longueurs(q)
       borne('longueur_min_m',total(ds),false)
       borne('longueur_max_m',total(ds),true)
       ds.forEach((v,i)=>{
         borne('rapport_min',v/pas[i],false)
         borne('rapport_max',v/pas[i],true)
       })
       for(let j=0;j<n;j+=7)borne('couture_max_m',point(q,j).distanceTo(point(q,j+6)),true)
       bilan.images++
     }
     if(detail&&souffle===0){
       const brut=new Uint8Array(mesures.buffer)
       let texte=''
       for(let i=0;i<brut.length;i+=8192)texte+=String.fromCharCode(...brut.subarray(i,i+8192))
       await window.ecrire(btoa(texte))
     }
   }
   stats.essais.push(bilan)
 }
 return stats
}
`
await mkdir(sortie,{recursive:true})
const navigateur=await chromium.launch({channel:'chrome',headless:true})
async function mesurer(reference){
 const plugins=reference?[{name:'dragonne-avant',setup(b){
   b.onResolve({filter:/assets\/echo\.(drape|form)$/},({path})=>({path:join(resolve(avant),basename(path))}))
 }},...samplePlugins]:samplePlugins
 const {outputFiles}=await build({...config,write:false,entryPoints:[],plugins,
   stdin:{resolveDir:process.cwd(),loader:'ts',contents:source}})
 const page=await navigateur.newPage()
 const blocs=[]
 if(detail)await page.exposeFunction('ecrire',data=>{blocs.push(Buffer.from(data,'base64'))})
 await page.addScriptTag({content:outputFiles[0].text})
 const mesure=await page.evaluate(x=>window.sonde(x),{groups,scale,clips,section:reference?4:12,detail})
 await page.close()
 if(detail)await writeFile(join(sortie,reference?'dragonne-avant.bin':'dragonne.bin'),Buffer.concat(blocs))
 console.log('Section',mesure.section,'· patron',mesure.patron_m,'m')
 for(const e of mesure.essais)console.log(e.images,'poses · vent',e.vent,'· longueur',e.longueur_min_m.valeur,
    'à',e.longueur_max_m.valeur,'m · rapport',e.rapport_min.valeur,'à',e.rapport_max.valeur,'· sol',e.sol_min_m.valeur)
 return mesure
}
try{
 const apres=await mesurer(false)
 const rapport={apres}
 if(avant)rapport.avant=await mesurer(true)
 await writeFile(join(sortie,'dragonne.json'),JSON.stringify(rapport,null,2))
 for(const m of apres.essais){
   // Le patron est relu sur le maillage quantifié au 1/9500 de mètre.
   if(m.sol_min_m.valeur<.016||m.couture_max_m.valeur>.00001||m.rapport_min.valeur<.99||
      m.rapport_max.valeur>1.01||m.longueur_min_m.valeur<.818||m.longueur_max_m.valeur>.821)
      throw Error('Déformation de la dragonne hors tolérance')
 }
}finally{await navigateur.close()}
