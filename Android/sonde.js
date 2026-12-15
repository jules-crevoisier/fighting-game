// Développement uniquement. Injecté avant game.js par -Profil dans l’APK de test.
// Le binaire de jeu reste intact et aucun serveur de débogage n'est activé.
;(() => {
  const transmettre = window.FangshiftAndroid?.mesure
  if (typeof transmettre !== 'function') return
  const horloge = () => performance.now()
  const envoyer = d => {
    const valeur=JSON.stringify({...d,utc:Date.now(),t:Math.round(horloge())})
    window.FangshiftAndroid.mesure(valeur)
  }
  const contexte=document.getElementById('view')
  const ecran=document.getElementById('ui')
  let gl, dernier=0, premier=0, dernierEcran='', dernierRapport=0
  let perte=0, cpu=0, appels=0, sommets=0, volume=0, transferts=0, cibles=0
  let barrages=0, compilation=0
  let plisSmog=0, plisEcho=0
  const longueurs=[], travail=[], tracage=[]
  const creations={}, suppressions={}, vivants={}
  const passes={}
  const deux=n=>Math.round(n*100)/100
  const moy=(n,nombre)=>deux(n/Math.max(1,nombre))
  const sujet=()=>[ecran?.className||'boot',document.getElementById('overlay')?.childElementCount?'dialogue':'']
      .join(' ').trim()
  // Ne jamais consigner de texte libre, d'URL externe ou de données de profil.
  // Les temps ont tous pour origine performance.timeOrigin dans la WebView.
  const surveillerTemps=(type,traiter)=>{
    if(!window.PerformanceObserver?.supportedEntryTypes?.includes(type))return
    const observateur=new PerformanceObserver(liste=>{
      for(const entree of liste.getEntries())traiter(entree)
    })
    observateur.observe({type,buffered:true})
  }
  surveillerTemps('resource',r=>{
    const origine=location.origin+'/'
    if(!r.name.startsWith(origine))return
    const nom=r.name.slice(origine.length)
    if(!/^(?:game\.js|sonde\.js|index\.html|icon(?:-\d+)?\.(?:png|svg)|manifest\.webmanifest)$/.test(nom))return
    envoyer({type:'ressource',nom,debut:deux(r.startTime),premierOctet:deux(r.responseStart),fin:deux(r.responseEnd),
        duree:deux(r.duration),octets:r.decodedBodySize})
  })
  surveillerTemps('navigation',n=>{
    envoyer({type:'navigation',document:deux(n.responseEnd),interactif:deux(n.domInteractive),
        pret:deux(n.domContentLoadedEventEnd),charge:deux(n.loadEventEnd)})
  })
  surveillerTemps('paint',p=>envoyer({type:'peinture',nom:p.name,debut:deux(p.startTime)}))
  surveillerTemps('longtask',t=>{
    if(t.duration>=65)envoyer({type:'tache',debut:deux(t.startTime),duree:deux(t.duration)})
  })
  const commandes=new WeakMap()
  addEventListener('click',e=>{
    const cmd=e.target?.closest?.('[data-cmd]')?.dataset.cmd
    if(cmd&&/^(?:play|duel|local|dojo|gallery|photo|accept|go|restart|rematch|stage:[0-3]|pick:[0-3]|side:[01]|settings|quality:[0-2]|ph:sheet)$/.test(cmd)){
      commandes.set(e,{cmd,debut:horloge()})
    }
  },true)
  addEventListener('click',e=>{
    const c=commandes.get(e)
    if(!c)return
    const ms=deux(horloge()-c.debut)
    setTimeout(()=>envoyer({type:'commande',cmd:c.cmd,debut:deux(c.debut),ms}),0)
  })
  const taille = x => typeof x==='number'?x:x?.byteLength||0
  const envelopper = (cle, observer) => {
    const avant=gl[cle]
    if(typeof avant!=='function')return
    gl[cle]=function(...args){
      observer(...args)
      return avant.apply(this,args)
    }
  }
  function surveiller(g) {
    gl=g
    for(const nom of ['Buffer','Texture','Framebuffer','Renderbuffer','VertexArray','Program','Shader','Sampler','Query']){
      vivants[nom]=creations[nom]=suppressions[nom]=0
      envelopper('create'+nom,()=>{vivants[nom]++;creations[nom]++})
      envelopper('delete'+nom,a=>{if(a){vivants[nom]--;suppressions[nom]++}})
    }
    envelopper('linkProgram',()=>compilation++)
    // Identifier les passes par leurs fragments à la compilation. Ne lire
    // ni le contexte, ni les pixels, ni l'horloge pendant les tracés.
    const sources=new WeakMap(),programmes=new WeakMap()
    let passe,largeur=0,hauteur=0
    envelopper('shaderSource',(shader,code)=>{
      const nom=code.includes('sampler2DShadow shadeAtlas')?'costume':
        code.includes('#define OUTLINE ')&&code.includes('gl_FragColor')?'trait':
        code.includes('gl_FragColor=vec4(0.);')?'relief':
        code.includes('gl_FragColor=vec4(ink,gain*k)')?'projection':
        code.includes('sole[12],body[2],low[12]')?'contact':''
      if(nom)sources.set(shader,nom)
    })
    envelopper('attachShader',(p,shader)=>{
      const nom=sources.get(shader)
      if(nom)programmes.set(p,nom)
    })
    envelopper('useProgram',p=>{passe=programmes.get(p)})
    envelopper('viewport',(_x,_y,w,h)=>{largeur=w;hauteur=h})
    const tracer=n=>{
      appels++
      sommets+=n
      if(passe){
        const compte=passes[passe]??={appels:0,sommets:0}
        compte.appels++
        compte.sommets+=n
        if(passe==='relief'&&largeur===hauteur)compte.cote=hauteur
      }
    }
    envelopper('drawElements',(_mode,n)=>tracer(n))
    envelopper('drawArrays',(_mode,_i,n)=>tracer(n))
    envelopper('drawElementsInstanced',(_mode,n,_type,_debut,fr)=>tracer(n*fr))
    envelopper('drawArraysInstanced',(_mode,_i,n,fr)=>tracer(n*fr))
    envelopper('bufferData',(_c,n)=>volume+=taille(n))
    envelopper('bufferSubData',(_c,_d,n,_p,l)=>volume+=l?l*n.BYTES_PER_ELEMENT:taille(n))
    // Grilles de correction des manteaux. Les dimensions et le type
    // permettent de les isoler sans instrumenter le code du jeu.
    for(const cmd of ['texImage2D','texSubImage2D']){
      const indice=cmd==='texImage2D'?3:4
      envelopper(cmd,(...args)=>{
        transferts++
        const w=args[indice],h=args[indice+1]
        if(w!==48||(h!==72&&h!==37)||args[6]!==gl.RGBA||args[7]!==gl.UNSIGNED_BYTE||
           args[8]?.byteLength!==w*h*4)return
        if(h===72)plisSmog++
        else plisEcho++
      })
    }
    for(const cmd of ['texStorage2D','compressedTexImage2D','compressedTexSubImage2D']){
      envelopper(cmd,()=>transferts++)
    }
    envelopper('bindFramebuffer',()=>cibles++)
    for(const cmd of ['readPixels','finish'])envelopper(cmd,()=>barrages++)
    // Les attentes de pilote peuvent survenir à la liaison ou plus tard au
    // moment où Three.js interroge le résultat. Écarter les appels rapides.
    for(const nom of ['compileShader','linkProgram','getProgramParameter','getShaderParameter',
        'getShaderInfoLog','getProgramInfoLog','texImage2D','texSubImage2D','bufferData']){
      const original=gl[nom]
      if(typeof original!=='function')continue
      gl[nom]=function(...args){
        const debut=horloge(),resultat=original.apply(this,args),duree=horloge()-debut
        if(duree>=5)setTimeout(()=>envoyer({type:'pilote',nom,debut:deux(debut),duree:deux(duree)}),0)
        return resultat
      }
    }
    contexte.addEventListener('webglcontextlost',()=>perte++)
    envoyer({type:'contexte',version:gl.getParameter(gl.VERSION),webview:navigator.userAgent})
  }
  const obtenir=contexte.getContext
  contexte.getContext=function(...args){
    const g=obtenir.apply(this,args)
    if(!gl&&g&&args[0]==='webgl2')surveiller(g)
    return g
  }

  const distribution = valeurs => {
    if(!valeurs.length)return {n:0}
    const tri=valeurs.slice().sort((a,b)=>a-b),n=tri.length
    const quantile=q=>deux(tri[Math.min(n-1,Math.floor(q*n))])
    return {n,moy:moy(tri.reduce((a,b)=>a+b,0),n),med:quantile(.5),p95:quantile(.95),max:quantile(1)}
  }
  function finir(maintenant,raison) {
    if(!premier||!longueurs.length)return
    const n=longueurs.length
    const ms=Math.max(1,maintenant-premier)
    const dessinees=tracage.length
    const net=(tableau)=>Object.fromEntries(Object.entries(tableau).filter(x=>x[1]!==0))
    const ligne={
      type:'mesure',raison,ecran:dernierEcran,ms:deux(ms),
      largeur:contexte.width,hauteur:contexte.height,callbacks:deux(n*1000/ms),
      images:deux(dessinees*1000/ms),dt:distribution(longueurs),js:distribution(travail),
      lentes:longueurs.filter(dt=>dt>25).length,accrocs:longueurs.filter(dt=>dt>51).length,
      appels:distribution(tracage),sommets:moy(sommets,dessinees),transfertKo:moy(volume/1024,dessinees),
      textures:transferts,passes:moy(cibles,dessinees),lectures:barrages,compilation,perte,
      plisSmog,plisEcho,octetsPlis:48*4*(72*plisSmog+37*plisEcho),detail:passes,
      solde:net(vivants),allocations:net(creations),suppressions:net(suppressions)
    }
    envoyer(ligne)
    for(const nom in passes)delete passes[nom]
    pourZero(creations);pourZero(suppressions)
    premier=maintenant
    longueurs.length=travail.length=tracage.length=0
    sommets=volume=transferts=cibles=barrages=compilation=plisSmog=plisEcho=0
    dernierRapport=maintenant
  }
  function pourZero(o){for(const k in o)o[k]=0}
  const native=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=f=>native(t=>{
    const d=horloge()
    try {f(t)} finally {cpu+=horloge()-d}
  })
  const observer=t=>{
    const vue=sujet()
    if(dernier&&t>dernier) {
      longueurs.push(t-dernier)
      travail.push(cpu)
      if(appels)tracage.push(appels)
      if(vue!==dernierEcran||t-dernierRapport>=1000)finir(t,vue!==dernierEcran?'transition':'continu')
    } else if(!premier)premier=dernierRapport=t
    dernier=t;dernierEcran=vue
    appels=cpu=0
    native(observer)
  }
  addEventListener('visibilitychange',()=>{
    envoyer({type:'visibilite',cache:document.hidden})
    dernier=premier=0
  })
  addEventListener('error',()=>envoyer({type:'erreur',ecran:sujet()}))
  envoyer({type:'ouverture',pixel:devicePixelRatio,largeur:innerWidth,hauteur:innerHeight})
  native(observer)
})()
