// Parcours du face-à-face, appelé par arcade-review.mjs --dual. Aucune
// commande de développement ni accès aux objets de simulation en mémoire.
import assert from 'node:assert/strict'

export async function dualPath({page,command,press,title,photo,wait,log}){
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const held=async (...expected)=>{
    // Chrome regroupe les déplacements d'un même pointeur jusqu'au
    // rafraîchissement suivant, même si le message CDP a déjà reçu réponse.
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    const actual=await page.locator('.joy.held,.pad.held').evaluateAll(nodes=>
      nodes.map(n=>n.dataset.player+':'+(n.dataset.pad??'stick')))
    assert.deepEqual(actual.sort(),expected.sort())
  }
  async function points(){
    // Coordonnées en pixels CSS de l'écran physique. Les identifiants sont
    // ceux des quatre pouces, conservés quand une touche glisse vers l'autre.
    const {turn,map}=await page.evaluate(()=>({
      turn:document.querySelector('#game').classList.contains('rotated'),
      map:Object.fromEntries([...document.querySelectorAll('[data-pad],[data-stick]')].map(n=>
        [n.dataset.player+':'+(n.dataset.pad??'stick'),n.getBoundingClientRect().toJSON()]))
    }))
    return (side,key,dx=0,dy=0,id=side*2+(key==='stick'?1:2))=>{
      const r=map[side+':'+key]
      return {id,x:r.x+r.width*(.5+.315*(turn?-dy:dx)),y:r.y+r.height*(.5+.315*(turn?dx:dy))}
    }
  }
  async function resize(width,height){
    await page.setViewportSize({width,height})
    await page.waitForFunction(([w,h])=>{
      const game=document.getElementById('game')
      return game.offsetWidth===Math.max(w,h)&&game.offsetHeight===Math.min(w,h)&&game.classList.contains('rotated')===(w<h)
    },[width,height])
    await wait(60)
  }
  async function checkLayout(insets={}){
    const report=await page.locator('[data-stick],[data-pad]').evaluateAll((nodes,{top=0,right=0,bottom=0,left=0})=>{
      const key=n=>n.dataset.player+':'+(n.dataset.pad??'stick')
      const turn=document.querySelector('#game').classList.contains('rotated')
      const boxes=nodes.map(n=>n.getBoundingClientRect())
      const issues=[]
      for(const [i,n] of nodes.entries()){
        const a=boxes[i],team=Number(n.dataset.player)
        if(team!==(turn?Number(a.y>innerHeight/2):Number(a.x>innerWidth/2)))issues.push(key(n)+' · côté')
        if(a.left<left-.1||a.top<top-.1||a.right>innerWidth-right+.1||a.bottom>innerHeight-bottom+.1)issues.push(key(n)+' · encoche')
        if(a.width<41.9||a.height<41.9)issues.push(key(n)+' · taille')
        for(let j=0;j<i;j++){
          const b=boxes[j]
          if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)issues.push(key(n)+' sur '+key(nodes[j]))
        }
        for(const u of [.25,.5,.75])for(const v of [.25,.5,.75]){
          const hit=document.elementFromPoint(a.x+a.width*u,a.y+a.height*v)?.closest('[data-cmd],[data-pad],[data-stick]')
          if(hit!==n)issues.push(key(n)+' · '+u+', '+v)
        }
      }
      return {count:new Set(nodes.map(key)).size,issues}
    },insets)
    assert.deepEqual(report,{count:14,issues:[]})
  }
  async function setup(){
    await press('play','local','pick:0','side:1','pick:2','rounds:0')
    assert.equal(await command('pads:1').getAttribute('aria-pressed'),'true')
    await press('pads:0')
    assert.equal(await command('pads:0').getAttribute('aria-pressed'),'true')
  }
  async function launch(){
    await press('accept','stage:0','go')
    await page.locator('#banner .message.fight').waitFor()
    await wait(880)
  }
  const clock=async()=>Number(await title('#timer'))
  const score=async()=>(await title('.score-final span')).replace(/\s/g,'')
  const hp=async i=>parseInt(await title('#hp'+i))
  const settings=async (left,size)=>{
    await press('settings')
    if((await command('toggle:left').getAttribute('aria-pressed')==='true')!==left)await press('toggle:left')
    const slider=page.locator('[data-option=buttons]')
    await slider.press(size===124?'End':'Home')
    assert.equal(Number(await slider.inputValue()),size)
    await page.locator('.settings footer [data-cmd=back]').tap()
    await press('resume')
  }
  await setup()
  await press('pads:1')
  await launch()
  await checkLayout()
  await photo('duel-standard')
  let pos=await points()
  await touch('touchStart',pos(0,'stick',1),pos(0,'guard'),pos(1,'stick',-1),pos(1,'guard'))
  await held('0:stick','0:guard','1:stick','1:guard')
  const active=await points()
  for(const side of [0,1]){
    const pad='.pad.guard[data-player="'+side+'"]'
    assert.deepEqual(active(side,'guard',1,1),pos(side,'guard',1,1),'Zone réduite à la pression sur '+pad)
  }
  assert.deepEqual(await page.locator('.knob').evaluateAll(nodes=>nodes.map(n=>Math.sign(parseFloat(n.style.translate)))),[1,-1])
  await photo('duel-quatre-contacts')
  await touch('touchMove',pos(0,'stick',0,1),pos(0,'light'),pos(1,'stick',0,1),pos(1,'heavy'))
  await held('0:stick','0:light','1:stick','1:heavy')
  await touch('touchMove',pos(0,'stick',0,1),pos(1,'guard',0,0,2),pos(1,'stick',0,1),pos(0,'guard',0,0,4))
  await held('0:stick','1:stick')
  await touch('touchCancel')
  await held()
  assert.deepEqual(await page.locator('.knob').evaluateAll(nodes=>nodes.map(n=>n.style.translate)),['',''])
  await touch('touchStart',pos(0,'stick',-1),pos(0,'guard'),pos(1,'stick',1),pos(1,'guard'))
  await held('0:stick','0:guard','1:stick','1:guard')
  await page.keyboard.press('Escape')
  await command('resume').waitFor()
  await held()
  await touch('touchEnd')
  log('Quatre contacts, glissements sans transfert de joueur, annulation et pause')
  const sizes=[[640,360],[480,270],[568,320],[320,568],[720,360],[844,390],[740,480],
    [568,320,{left:44,bottom:18}],[852,393,{right:59,bottom:21}],[390,844,{top:47,bottom:34}],[1024,768]]
  for(const size of [83,124])for(const left of [false,true]){
    await settings(left,size)
    for(const [width,height,insets={}] of sizes){
      await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
      await resize(width,height)
      await checkLayout(insets)
      if(size===124&&left&&(width===640||width===320))await photo('duel-gaucher-'+width)
      if(size===83&&!left&&(width===480||insets.left))await photo('duel-compact-'+width)
    }
    await press('pause')
  }
  log(4*sizes.length+' combinaisons de format, encoche, disposition et taille de touche, 14 commandes entièrement accessibles')
  await settings(true,124)
  await resize(390,844)
  pos=await points()
  await touch('touchStart',pos(0,'stick',1),pos(0,'guard'),pos(1,'stick',-1),pos(1,'skill'))
  await page.locator('.pad.skill.loading[data-player="1"]').waitFor()
  assert.ok(Number((await title('#load2')).replace(',','.'))>0)
  assert.equal(await title('#load'),'')
  assert.deepEqual(await page.locator('.knob').evaluateAll(nodes=>nodes.map(n=>Math.sign(parseFloat(n.style.translate)))),[1,-1])
  await touch('touchEnd')
  await page.locator('.pad.skill.loading[data-player="1"]').waitFor({state:'detached'})
  await page.keyboard.down('u')
  await touch('touchStart',pos(1,'guard'))
  await held('0:guard','1:guard')
  await page.keyboard.up('u')
  await held('1:guard')
  await touch('touchEnd')
  await held()
  await touch('touchStart',pos(0,'skill'))
  await page.locator('.pad.skill.loading[data-player="0"]').waitFor()
  assert.ok(Number((await title('#load')).replace(',','.'))>0)
  assert.equal(await title('#load2'),'')
  await touch('touchEnd')
  await page.waitForFunction(()=>parseInt(document.getElementById('hp1').textContent)<100)
  log('Orientation portrait, recharges indépendantes, clavier et tactile simultanés')
  await resize(844,390)
  await press('pause')
  await settings(false,124)
  pos=await points()
  // J2 atteint le rival avec ses ondes sans avoir à le poursuivre.
  const limit=Date.now()+60000
  while(!await page.locator('#banner .ko,.score-final').count()){
    assert.ok(Date.now()<limit,'Délai de résolution du duel')
    const state=await page.evaluate(()=>[0,1].map(i=>[
      document.getElementById('meter'+i)?.classList.contains('full'),
      document.querySelector('.pad.super[data-player="'+i+'"]')?.classList.contains('ready')
    ]))
    for(const [meter,ready] of state)assert.equal(ready,meter)
    await touch('touchStart',pos(1,state[1][1]?'super':'skill'))
    await wait(108)
    await touch('touchEnd')
    await wait(350)
  }
  await command('retry').waitFor()
  assert.equal(await title('.result-pane h1'),'J2 gagne')
  assert.equal(await score(),'0/1')
  const stats=await page.locator('.result-pane .figures b').allTextContents()
  assert.ok(parseInt(stats[0])>0)
  await photo('duel-j2')
  await press('home')
  await command('profile').first().tap()
  await press('career:1')
  await page.locator('[data-cmd^="replay:"]').first().tap()
  await command('speed').waitFor()
  assert.equal(await page.locator('[data-pad],[data-stick]').count(),0)
  await press('speed')
  await page.locator('.score-final').waitFor({timeout:60000})
  assert.equal(await title('.result-pane h1'),'Fin du replay')
  assert.equal(await score(),'0/1')
  assert.deepEqual(await page.locator('.result-pane .figures b').allTextContents(),stats)
  log('Victoire tactile de J2 et replay à vitesse double avec mêmes statistiques')
  await press('home')
  await setup()
  await launch()
  assert.equal(await page.locator('[data-stick]').count(),1)
  assert.equal(await page.locator('[data-pad]').count(),6)
  assert.equal(await page.locator('.dual-zone').count(),0)
  assert.ok(await clock()>0)
  assert.equal(await hp(0),100)
  await page.keyboard.press('Numpad3')
  await page.waitForFunction(()=>parseInt(document.getElementById('hp0').textContent)<100)
  await press('pause','cancel','home')
  await command('play').waitFor()
  log('Retour à une seule zone tactile, J2 au clavier')
}
