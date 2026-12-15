/**
 * Salon privé pour un réseau local de confiance. Aucun service externe.
 * L'import de ce module ne crée aucun serveur. Seul le lancement explicite de
 * la commande lan ouvre un accès au Wi-Fi. Les tests utilisent 127.0.0.1.
 */
import http from 'node:http'
import {randomInt} from 'node:crypto'
import {networkInterfaces} from 'node:os'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join,extname} from 'node:path'
import {readFile,readdir,lstat} from 'node:fs/promises'
import {WebSocketServer,WebSocket} from 'ws'
import {Combat,HZ} from '../src/combat.ts'
import {LAN_PATH,LAN_VERSION,LAN_LEGACY_VERSION,guestSkin,decodeInput,packFrame} from '../src/lan-types.ts'
import {clientPacket} from '../src/lan-validation.ts'

const DIST=fileURLToPath(new URL('../dist',import.meta.url))
const LOOPBACK='127.0.0.1'
const ROOM_LIMIT=12, MAX_PLAYERS=32, MAX_BUFFER=256*1024
const STATIC_TYPES=new Map(Object.entries({
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp',
  '.jpg':'image/jpeg','.woff2':'font/woff2','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav'
}))
const now=()=>performance.now()
const addressValue=ip=>ip.split('.').reduce((value,part)=>(value<<8)|Number(part),0)
const privateIPv4=ip=>/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip)
function wifiInterfaces(){
  return Object.values(networkInterfaces()).flat().filter(n=>
    n&&n.family==='IPv4'&&!n.internal&&privateIPv4(n.address)
  )
}
function localRequest(req,port,interfaces){
  const local=req.socket.localAddress,remote=req.socket.remoteAddress,host=req.headers.host
  if(!local||!remote||!host) return false
  if(host!==local+':'+port&&!(local===LOOPBACK&&host==='localhost:'+port)) return false
  if(local===LOOPBACK) return remote===LOOPBACK
  const network=interfaces.find(n=>n.address===local)
  if(!network||!privateIPv4(remote)) return false
  const mask=addressValue(network.netmask)
  return (addressValue(remote)&mask)===(addressValue(local)&mask)
}

/** La liste des réponses est figée au lancement. Aucun chemin transmis par
 * HTTP ne sert d'argument à une fonction d'accès aux fichiers. */
async function readAssets(){
  const pages=new Map()
  try{
    const root=await lstat(DIST)
    if(!root.isDirectory()||root.isSymbolicLink()) return pages
  }catch(error){
    if(error.code==='ENOENT') return pages
    throw error
  }
  async function collect(dir,base=''){
    const entries=await readdir(dir,{withFileTypes:true})
    for(const entry of entries){
      const name=entry.name
      if(entry.isSymbolicLink()||!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name)) continue
      const path=join(dir,name)
      if(entry.isDirectory()&&!base&&name==='assets'){
        await collect(path,'assets/')
      }else if(entry.isFile()){
        const type=!base&&name==='licences.txt'?'text/plain; charset=utf-8':STATIC_TYPES.get(extname(name))
        if(!type) continue
        if(!base&&!/^(index\.html|game\.(js|css)|manifest\.webmanifest|licences\.txt|sw\.js|icon(?:-\d+)?\.(svg|png))$/.test(name)) continue
        pages.set('/'+base+name,{type,data:await readFile(path)})
      }
    }
  }
  await collect(DIST)
  if(pages.has('/index.html')) pages.set('/',pages.get('/index.html'))
  return pages
}

function headers(res,host){
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
  res.setHeader('Content-Security-Policy',[
    "default-src 'self'","base-uri 'none'","frame-ancestors 'none'","object-src 'none'",
    "script-src 'self'","style-src 'self' 'unsafe-inline'","font-src 'self' data:",
    "img-src 'self' data: blob:","media-src 'self' data: blob:","connect-src 'self' ws://"+host,"worker-src 'self' blob:"
  ].join('; '))
}
function scheduleRealTime(step){
  const period=1000/HZ
  let next=now()+period
  const timer=setInterval(()=>{
    const time=now()
    // Éviter de rejouer des secondes entières si le PC sort de veille.
    if(time-next>period*6) next=time
    while(time>=next){ step();next+=period }
  },Math.floor(1000/(HZ*2)))
  return ()=>clearInterval(timer)
}

/** La planification peut être remplacée uniquement par le processus hôte.
 * Aucune donnée envoyée par un navigateur n'influence la cadence du duel. */
export async function startLan({host=LOOPBACK,port=5480,schedule=scheduleRealTime}={}){
  if(host!==LOOPBACK&&host!=='0.0.0.0') throw Error('Adresse locale inconnue')
  const assets=await readAssets()
  const interfaces=host===LOOPBACK?[]:wifiInterfaces()
  if(host!==LOOPBACK&&(!assets.has('/')||!assets.has('/game.js'))) throw Error('Version web absente. Lance npm run build.')
  const rooms=new Map(),peers=new Set(),connections=new Set(),limits=new Map()
  const server=http.createServer({requestTimeout:10000,headersTimeout:8000,keepAliveTimeout:4000},(req,res)=>{
    if(!localRequest(req,port,interfaces)||
      (req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)){
      res.writeHead(403);res.end();return
    }
    headers(res,req.headers.host)
    if(req.method!=='GET'&&req.method!=='HEAD'){
      res.writeHead(405,{'Allow':'GET, HEAD'});res.end();return
    }
    const asset=assets.get(req.url.split('?',1)[0])
    if(!asset){
      res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'})
      res.end('Introuvable')
      return
    }
    res.writeHead(200,{'Content-Type':asset.type,'Content-Length':asset.data.byteLength})
    res.end(req.method==='HEAD'?undefined:asset.data)
  })
  server.maxConnections=80
  server.maxHeadersCount=48
  server.on('connection',socket=>{
    connections.add(socket)
    socket.once('close',()=>connections.delete(socket))
  })
  server.on('clientError',(_,socket)=>socket.destroy())
  const wss=new WebSocketServer({noServer:true,clientTracking:false,perMessageDeflate:false,maxPayload:512})

  function stop(peer,reason='offline',error=false){
    if(peer.closed) return
    const room=peer.room
    if(room) rooms.delete(room.code)
    for(const member of room?.peers??[peer]){
      if(member.closed) continue
      member.closed=true
      peers.delete(member)
      const ws=member.ws
      if(ws.readyState===WebSocket.OPEN){
        if(ws.bufferedAmount>MAX_BUFFER) { ws.terminate(); continue }
        ws.send(JSON.stringify({t:error&&member===peer?'error':'bye',reason:error&&member!==peer?'offline':reason}))
        ws.close(1000)
      }
    }
  }
  function send(peer,packet){
    if(peer.closed) return
    if(peer.ws.readyState!==WebSocket.OPEN){stop(peer);return}
    if(peer.ws.bufferedAmount>MAX_BUFFER){stop(peer,'slow');return}
    peer.ws.send(typeof packet==='string'?packet:JSON.stringify(packet))
  }
  function lobby(room){
    for(const p of room.peers) send(p,{t:'room',side:p.side,code:room.code,ready:room.ready,match:room.match})
  }
  function startRound(room){
    const {p1,p2}=room.match
    room.game++
    room.state='loading'
    room.since=now()
    room.combat=new Combat({p1:p1.id,p2:p2.id,mode:'local',wins:2,rules:room.version>=3?3:2})
    for(const p of room.peers){
      p.loaded=false
      p.queue.length=0
      p.held=0
      send(p,{t:'start',game:room.game,match:room.match})
    }
  }
  function consume(p,time){
    if(time-p.lastInput>740){
      p.queue.length=0
      p.held=0
    }else if(p.queue.length) p.held=p.queue.shift()
    return decodeInput(p.held)
  }
  function tick(){
    const time=now()
    for(const room of rooms.values()){
      if(room.state!=='playing') continue
      const [a,b]=room.peers
      const events=room.combat.step(consume(a,time),consume(b,time))
      const packet=JSON.stringify(packFrame(room.combat,room.game,events))
      send(a,packet)
      send(b,packet)
      if(room.combat.phase==='end'){
        room.state='result'
        room.since=time
        room.ready=[false,false]
      }
    }
  }
  function quota(peer){
    const time=now()
    let record=limits.get(peer.address)
    if(!record||time>=record.until){
      record={attempts:0,until:time+60000}
      limits.set(peer.address,record)
    }
    return ++record.attempts<=16
  }
  function enter(peer,packet){
    const {t,id,skin,stage,code,v}=packet
    if(!quota(peer)) return stop(peer,'busy',true)
    if(v!==LAN_VERSION&&v!==2&&v!==LAN_LEGACY_VERSION) return stop(peer,'incompatible',true)
    if(t==='host'){
      if(rooms.size>=ROOM_LIMIT) return stop(peer,'busy',true)
      let generated
      do{ generated=String(randomInt(1000,10000)) }while(rooms.has(generated))
      const room={
        code:generated,peers:[peer],version:v,p1:{id,skin},stage,match:null,combat:null,ready:[false,false],
        game:0,state:'lobby',since:now()
      }
      peer.room=room
      peer.side=0
      rooms.set(generated,room)
      lobby(room)
    }else{
      const room=rooms.get(code)
      if(!room) return stop(peer,'missing',true)
      if(room.peers.length!==1||room.state!=='lobby') return stop(peer,'full',true)
      // Un écran v1 connaît seulement les deux premières livrées. Refuser
      // l'invité incompatible avant de lui attribuer une place dans le salon.
      if((room.version===LAN_LEGACY_VERSION||v===LAN_LEGACY_VERSION)&&(room.p1.skin>=2||skin>=2)){
        return stop(peer,'incompatible',true)
      }
      peer.room=room
      peer.side=1
      room.version=Math.min(room.version,v)
      room.peers.push(peer)
      room.since=now()
      const chosen=guestSkin(room.p1,{id,skin})
      room.match={p1:room.p1,p2:{id,skin:chosen},stage:room.stage}
      lobby(room)
    }
  }
  function receive(peer,buffer,binary){
    if(peer.closed) return
    const time=now()
    peer.tokens=Math.min(180,peer.tokens+(time-peer.lastPacket)*.14)-1
    peer.lastPacket=time
    if(peer.tokens<0) return stop(peer,'slow',true)
    if(binary) return stop(peer,'invalid',true)
    let packet
    try { packet=JSON.parse(buffer.toString('utf8')) }
    catch { return stop(peer,'invalid',true) }
    if(!clientPacket(packet)) return stop(peer,'invalid',true)
    const room=peer.room
    if(packet.t==='leave') return stop(peer,packet.reason)
    if(!room){
      if(packet.t!=='host'&&packet.t!=='join') return stop(peer,'invalid',true)
      return enter(peer,packet)
    }
    switch(packet.t){
      case 'ping':
        return send(peer,{t:'pong',v:packet.v})
      case 'ready':
        if(room.state!=='lobby'&&room.state!=='result') return
        if(room.ready[peer.side]===packet.value) return
        room.ready[peer.side]=packet.value
        if(room.match&&room.ready.every(Boolean)) startRound(room)
        else lobby(room)
        return
      case 'loaded':
        if(room.state!=='loading'||packet.game!==room.game) return
        peer.loaded=true
        if(room.peers.every(p=>p.loaded)) {
          room.state='playing'
          room.since=time
        }
        return
      case 'input':
        if(room.state!=='playing'||packet.game!==room.game) return
        peer.lastInput=time
        // Une impulsion arrivée entre deux pas garde au moins un pas actif.
        if(packet.bits!==(peer.queue.at(-1)??peer.held)) {
          if(peer.queue.length>=8) peer.queue.splice(0,peer.queue.length-1)
          peer.queue.push(packet.bits)
        }
        return
      default:
        return stop(peer,'invalid',true)
    }
  }

  server.on('upgrade',(req,socket,head)=>{
    const allowed=localRequest(req,port,interfaces)&&req.headers.origin==='http://'+req.headers.host
    if(!allowed||req.method!=='GET'||req.url!==LAN_PATH||peers.size>=MAX_PLAYERS){
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    wss.handleUpgrade(req,socket,head,ws=>{
      const peer={ws,address:socket.remoteAddress,room:null,closed:false,lastPacket:now(),tokens:180,
        queue:[],held:0,lastInput:0,loaded:false,side:0}
      peers.add(peer)
      ws.on('message',(data,binary)=>receive(peer,data,binary))
      ws.on('close',()=>stop(peer))
      ws.on('error',()=>stop(peer))
    })
  })

  await new Promise((resolve,reject)=>{
    server.once('error',reject)
    server.listen(port,host,()=>{
      port=server.address().port
      server.removeListener('error',reject)
      resolve()
    })
  })
  const unschedule=schedule(tick)
  const watchdog=setInterval(()=>{
    const time=now()
    for(const p of peers) if(time-p.lastPacket>14000) stop(p,'offline')
    for(const room of rooms.values()){
      const limit=room.state==='loading'?19000:room.state==='playing'?15*60000:8*60000
      if(time-room.since>limit) stop(room.peers[0],'expired')
    }
    for(const [ip,record] of limits) if(time>record.until) limits.delete(ip)
  },1000)
  return {
    port,
    urls:[LOOPBACK,...new Set(interfaces.map(n=>n.address))].map(ip=>'http://'+ip+':'+port),
    async close(){
      unschedule()
      clearInterval(watchdog)
      for(const peer of peers) stop(peer)
      wss.close()
      for(const socket of connections) socket.destroy()
      await new Promise(resolve=>server.close(resolve))
    }
  }
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const local=process.argv.includes('--loopback')
    const instance=await startLan({host:local?LOOPBACK:'0.0.0.0'})
    console.log('FANGSHIFT · Duel privé')
    if(!local&&instance.urls.length===1) console.log('Aucune interface Wi-Fi ou Ethernet privée détectée.')
    console.log('Sur ce PC   '+instance.urls[0])
    for(const url of instance.urls.slice(1)) console.log('Sur le réseau local   '+url)
    console.log('Utilise un réseau de confiance. Ctrl + C ferme tous les salons.')
    let stopping=false
    const shutdown=async()=>{
      if(stopping) return
      stopping=true
      await instance.close()
    }
    process.once('SIGINT',shutdown)
    process.once('SIGTERM',shutdown)
  }catch(error){
    console.error(error.code==='EADDRINUSE'?'Le port 5480 est déjà occupé.':error.message)
    process.exitCode=1
  }
}
