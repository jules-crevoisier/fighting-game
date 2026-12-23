import css from './ui/style.css'
import { viewer } from './viewer'
import { App } from './app'
const q = new URLSearchParams(location.search)
const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style)
if (q.has('view')) viewer(q)
else new App(q).boot()
