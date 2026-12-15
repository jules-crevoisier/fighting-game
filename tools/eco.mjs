/** Dessin Éco en combat, second tampon d'indices sans doubler les sommets.
 * node tools/eco.mjs [--essai] [--force]  — aucun WASM dans le jeu. */
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {MeshoptSimplifier as simplify} from 'meshoptimizer'
import assert from 'node:assert/strict'
const path=fileURLToPath(new URL('../assets/',import.meta.url))
const masks=['kiba','smog','echo','oni']
const version=1
const crc=buf=>buf.readUInt32LE(buf.length-8)

// Conserver le type d'articulation, le pli des phalanges, les normales de
// l'artiste et les discontinuités de l'atlas lors des fusions d'arêtes.
function reduce(mesh,form,ratio){
  const n=mesh.readUInt32LE(0),tri=mesh.readUInt32LE(4),p=8+15*12
  const pNorm=p+n*6,pUV=pNorm+n*3,pRig=pUV+n*4,pTri=pRig+n*5
  const pos=new Float32Array(3*n)
  const weights=[.32,.32,.32,4,4,2.4,2.4,2.4,6,6,6]
  const prop=new Float32Array(weights.length*n)
  const lock=new Uint8Array(n)
  const index=new Uint32Array(tri)
  const b=2.39996323
  assert.equal(mesh.length,pTri+2*tri)
  assert.equal(form.length,n*7)
  for(let i=0;i<tri;i++)index[i]=mesh.readUInt16LE(pTri+i*2)
  for(let i=0;i<n;i++){
    const a=prop.subarray(weights.length*i,weights.length*(i+1))
    for(let k=0;k<3;k++){
      pos[i*3+k]=mesh.readInt16LE(p+6*i+k*2)/9500
      a[k]=mesh.readInt8(pNorm+3*i+k)/127
    }
    const [x,y,z]=pos.subarray(i*3,i*3+3)
    const section=form[7*i+6]
    for(let j=0;j<2;j++)a[3+j]=mesh.readUInt16LE(pUV+i*4+j*2)/65535
    const l=mesh[pRig+i*4],r=mesh[pRig+i*4+1],m=mesh[pRig+i*4+2]/255
    a[5]=Math.cos(b*l)*(1-m)+Math.cos(b*r)*m
    a[6]=Math.sin(b*l)*(1-m)+Math.sin(b*r)*m
    a[7]=Math.sin(b*l*3.71)*(1-m)+Math.sin(b*r*3.71)*m
    if(section===1)for(let k=0;k<3;k++)a[8+k]=form.readInt8(7*i+k)/800
    // Les paupières, les optiques et la mâchoire expressive gardent le
    // maillage dense d'origine. Le sommet de la capuche peut s'alléger.
    if(y>=1.492&&y<1.743&&z>.108&&Math.abs(x)<.151)lock[i]=1
  }
  const [ids,error]=simplify.simplifyWithAttributes(index,pos,3,prop,weights.length,weights,lock,
    Math.round(tri*ratio/3)*3,.02,['ErrorAbsolute','Regularize'])
  const vertices=new Set(ids).size
  assert(ids.every(v=>v<n)&&ids.length%3===0&&ids.length>0&&ids.length<tri)
  return {ids,count:ids.length/3,full:tri/3,vertices,n,error}
}
function compress(ids,n,mesh,form){
  const dst=Buffer.alloc(24+ids.length*3)
  dst.writeUInt32LE(version,0)
  dst.writeUInt32LE(crc(mesh),4)
  dst.writeUInt32LE(crc(form),8)
  dst.writeUInt32LE(n,12)
  dst.writeUInt32LE(ids.length,16)
  let i=20,prior=0
  for(const id of ids){
    const d=id-prior
    prior=id
    let x=(d<<1)^(d>>31)
    while(x>=128){dst[i++]=128|(x&127);x>>>=7}
    dst[i++]=x
  }
  const header=dst.subarray(0,20)
  return Buffer.concat([header,gzipSync(dst.subarray(20,i),{level:9})])
}

export async function makeLods({force=false,folder=path,source=path,ratio=.29}={}){
  await simplify.ready
  await mkdir(folder,{recursive:true})
  const out=[]
  for(const name of masks){
    const target=join(folder,name+'.lod')
    const [mesh,form]=await Promise.all(['mesh','form'].map(ext=>readFile(join(source,name+'.'+ext))))
    if(!force){
      const onDisk=await readFile(target).catch(()=>null)
      if(onDisk&&onDisk.readUInt32LE(0)===version&&onDisk.readUInt32LE(4)===crc(mesh)&&onDisk.readUInt32LE(8)===crc(form))continue
    }
    const {ids,n,...counts}=reduce(gunzipSync(mesh),gunzipSync(form),ratio)
    const bytes=compress(ids,n,mesh,form)
    await writeFile(target,bytes)
    out.push({name,n,...counts,bytes:bytes.length})
  }
  if(out.length)console.table(out)
  return out
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const trial=process.argv.includes('--essai')
  const ratio=Number(process.argv.find(a=>a.startsWith('--ratio='))?.split('=')[1]||.29)
  await makeLods({force:trial||process.argv.includes('--force'),folder:trial?'output/lod':path,ratio})
}
