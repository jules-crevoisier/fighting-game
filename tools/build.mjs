import {build} from 'esbuild'
import {config} from './config.mjs'
import {makeLods} from './eco.mjs'
import {actualiserPortraits} from './portraits.mjs'
import {Resvg} from '@resvg/resvg-js'
import {createHash} from 'node:crypto'
import {copyFile,readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
await makeLods()
await actualiserPortraits()
const text=path=>readFile(path,'utf8')
for(const dir of ['dist','release'])await mkdir(dir,{recursive:true})
const deps=['three','fflate','ws','@fontsource/anton','@fontsource/barlow','@fontsource/barlow-condensed','@fontsource/permanent-marker']
const credits=(await Promise.all(deps.map(async name=>name+'\n\n'+await text('node_modules/'+name+'/LICENSE')))).join('\n\n')
await writeFile('dist/licences.txt',credits)
await writeFile('release/Licences.txt',credits)
const svg=await text('icon.svg')
for(const width of [192,512]){
  const png=new Resvg(svg,{fitTo:{mode:'width',value:width}}).render().asPng()
  await writeFile('dist/icon-'+width+'.png',png)
}
for(const file of ['index.html','icon.svg','manifest.webmanifest'])await copyFile(file,'dist/'+file)
const result=await build({...config,write:false,define:{__DEV__:'false'},minify:true,legalComments:'inline',treeShaking:true})
const js=result.outputFiles[0].text
const html=await text('index.html')
const hash=createHash('sha256').update(js).update(html).update(svg).update(await text('manifest.webmanifest')).digest('hex').slice(0,14)
await writeFile('dist/game.js',js)
await writeFile('dist/sw.js',(await text('sw.js')).replace('__FANGSHIFT_BUILD__',hash))
const single=html.replace('href="icon.svg"','href="data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')+'"')
  .replace('<link rel="manifest" href="manifest.webmanifest">','')
  .replace('<script src="game.js"></script>',()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace('</body>',()=>'<template id="licences">'+credits.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template></body>')
await writeFile('release/Fangshift.html',single)
console.log('Fangshift · '+hash+' · '+(Buffer.byteLength(single)/1048576).toFixed(2)+' Mio · Web, hors ligne et HTML autonome')
