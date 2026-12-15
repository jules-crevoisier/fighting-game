import {build} from 'esbuild'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {config} from './config.mjs'
import {samplePlugins,trial} from './essayage.mjs'
let port=Number(process.env.PORT)||(trial?5176:5174)
const assets=['icon.svg','manifest.webmanifest','index.html','sw.js','icon-192.png','icon-512.png']
createServer(async(req,res)=>{
  let name=req.url.split('?')[0].slice(1)||'index.html'
  try{
    if(name==='game.js'){
      const r=await build({...config,plugins:samplePlugins,write:false,define:{__DEV__:'true'}})
      res.setHeader('content-type','text/javascript;charset=utf-8')
      return res.end(r.outputFiles[0].contents)
    }
    if(name.startsWith('bakeoff/')&&!name.includes('..')){res.setHeader('content-type','model/gltf-binary');return res.end(await readFile('output/'+name))}
    if(!assets.includes(name)){res.writeHead(404);return res.end()}
    res.setHeader('Content-Type',{'svg':'image/svg+xml','html':'text/html;charset=utf-8','webmanifest':'application/manifest+json','png':'image/png','js':'text/javascript'}[name.split('.').pop()])
    res.end(await readFile(name))
  } catch(e){res.writeHead(500);res.end(String(e))}
}).listen(port,'127.0.0.1',()=>console.log('FANGSHIFT  http://127.0.0.1:'+port))
