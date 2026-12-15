import {build} from 'esbuild'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const port=Number(process.env.PORT)||5190
const types={html:'text/html;charset=utf-8',js:'text/javascript',svg:'image/svg+xml',json:'application/json',webmanifest:'application/manifest+json',png:'image/png'}
createServer(async(req,res)=>{
  const name=decodeURIComponent(req.url.split('?')[0].slice(1))||'index.html'
  try{
    if(name==='game.js'){
      const r=await build({entryPoints:['src/main.ts'],bundle:true,format:'iife',target:'es2020',write:false,sourcemap:'inline',define:{__DEV__:'true'},loader:{'.css':'text'},logLevel:'warning'})
      res.setHeader('content-type','text/javascript;charset=utf-8')
      return res.end(r.outputFiles[0].contents)
    }
    if(name.includes('..'))throw 404
    const data=await readFile(name)
    res.setHeader('content-type',types[name.split('.').pop()]||'application/octet-stream')
    res.end(data)
  }catch(e){res.writeHead(e===404||e.code==='ENOENT'?404:500);res.end(String(e))}
}).listen(port,'0.0.0.0',()=>console.log('ECLAT http://127.0.0.1:'+port))
