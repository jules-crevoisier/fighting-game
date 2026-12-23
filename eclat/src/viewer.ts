import * as T from 'three'
import { Figure } from './render/figure'
import { roster } from './char/roster'
import { loadCharacters } from './char/load'
import { sample, toPose } from './anim/clip'
import { movesOf } from './anim/moves'

// Planche d'atelier : rend un personnage sous plusieurs angles ou images.
export async function viewer(q: URLSearchParams) {
  await loadCharacters()
  const canvas = document.getElementById('view') as HTMLCanvasElement
  const r = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  r.setPixelRatio(Math.min(2, devicePixelRatio))
  r.setSize(innerWidth, innerHeight)
  r.toneMapping = T.ACESFilmicToneMapping
  r.toneMappingExposure = 1.05
  const scene = new T.Scene()
  scene.background = new T.Color(q.get('bg') ? '#' + q.get('bg') : '#2a2640')
  const spec = roster.find(c => c.id === (q.get('view') || 'volta')) ?? roster[0]
  const moves = movesOf(spec.id)
  const clip = q.get('clip')
  const frames = (q.get('frames') ?? '0').split(',').map(Number)
  const angles = (q.get('angles') ?? (clip ? '0' : '0,45,90,180')).split(',').map(Number)
  const shots: [number, number][] = []
  for (const f of clip ? frames : [0]) for (const a of angles) shots.push([f, a])
  const span = Number(q.get('span') ?? .95)
  const figs = shots.map(([f, a], i) => {
    const fig = new Figure(spec, Number(q.get('pal') ?? 0))
    scene.add(fig.root)
    fig.place((i - (shots.length - 1) / 2) * span, 0, 1)
    fig.base.multiply(new T.Matrix4().makeRotationY(-a * Math.PI / 180))
    if (clip && moves.clips[clip]) {
      // simule les chaînes souples jusqu'à l'image demandée
      for (let k = Math.max(0, f - 40); k <= f; k++) {
        toPose(sample(moves.clips[clip], k, moves.base), fig.pose, fig.skel)
        fig.update(1 / 60)
      }
    } else fig.update(0)
    return fig
  })
  const zoom = Number(q.get('zoom') ?? 1)
  const cam = new T.PerspectiveCamera(22 / zoom, innerWidth / innerHeight, .1, 100)
  cam.position.set(0, Number(q.get('cy') ?? 1.0), 9)
  cam.lookAt(0, Number(q.get('ly') ?? .95), 0)
  const floor = new T.Mesh(new T.CircleGeometry(6, 48), new T.MeshBasicMaterial({ color: '#1d1a2e' }))
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)
  r.render(scene, cam)
  ;(window as any).ready = true
  void figs
}
