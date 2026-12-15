// Page de vérification empaquetée exclusivement avec -WebRoot Android/controle-wifi.
const api = window.FangshiftWifi
const el = nom => document.getElementById(nom)
let session = 0, ouvert = false, prochain = 0, origine = 0, erreurs = 0, d = performance.now()
function trace(s) {
  const ms = (performance.now() - d).toFixed(0)
  el('resultats').textContent = [ms+'  '+s,...el('resultats').textContent.split('\n')].slice(0,10).join('\n')
}
function verifier(ok, nom) {
  if (!ok) { erreurs++; trace('ÉCHEC '+nom) }
}
function etat(s) { el('statut').textContent = s }
function quitter() {
  if (session) api.close(session)
  ouvert = false
  etat('Salon fermé')
}
function debut(hote) {
  quitter()
  session++
  d = performance.now()
  etat('Recherche…')
  const lance = hote ? api.host(session) : api.join(session, el('code').value)
  verifier(lance, 'ouverture')
  if (!lance) { etat('Saisie incorrecte'); return }
  verifier(!api.host(session+1) && !api.send(session,'tôt'), 'isolation des sessions')
}
const texte = 'éñø ⚡ \u0000\u2028\u2029 \" \u005c \t'
const envoyer = (t,i,s) => api.send(session, JSON.stringify({t,i,s}))
function essai() {
  verifier(ouvert && !api.send(session-1,'hors salon') && !api.send(session,'é'.repeat(17000)), 'limites')
  prochain = 0
  origine = performance.now()
  for (let i=0;i<120;i++) {
    verifier(envoyer('ping',i,texte), 'rafale '+i)
  }
  verifier(envoyer('ping',120,'x'.repeat(31900)), 'message de grande taille')
}
window.addEventListener('androidwifi', ({detail:m}) => {
  if(m.id !== session) return
  if (m.type==='message') {
    verifier(ouvert, 'autorisation')
    const p=JSON.parse(m.data)
    verifier(p.s===(p.i===120?'x'.repeat(31900):texte), 'intégrité du texte')
    if(p.t==='ping') verifier(envoyer('pong',p.i,p.s), 'retour')
    else if(p.t==='pong') {
      verifier(prochain++===p.i,'ordre')
      if(prochain===121) trace('121 retours en '+(performance.now()-origine).toFixed(0)+' ms · '+erreurs+' erreurs')
    }
    return
  }
  trace(JSON.stringify(m))
  if(m.type==='waiting') etat('Code '+m.code+'  •  '+m.direct+'  •  mDNS '+m.nsd)
  if(m.type==='pair') {
    etat('Vérifier '+m.proof)
    verifier(!api.send(session,'refusé') && !api.accept(session+1), 'avant accord')
  }
  if(m.type==='open') { ouvert = true; etat('Lié au salon '+m.code+'  •  '+erreurs+' erreurs') }
  if(m.type==='close') { ouvert = false; etat('Déconnecté · '+m.reason) }
})
el('creer').onclick=()=>debut(true)
el('lier').onclick=()=>debut(false)
el('accepter').onclick=()=>trace('Confirmation locale '+api.accept(session))
el('envoi').onclick=essai
el('fin').onclick=quitter
el('code').onfocus=()=>el('code').select()
if(api) {
  etat('Pont disponible')
  for(const s of ['000','00-00','１２３４','000000','00000000','0000000000000']) verifier(!api.join(1,s),'code invalide '+s)
  verifier(!api.host(-1) && !api.host(0), 'identifiant invalide')
} else etat('Pont absent · édition autonome')
