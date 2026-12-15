// Planche d'une pose : npx tsx kata/pose-sheet.ts <module> <export> [sortie.png]
import { loadRig } from './src/rig.ts'
import { solve, poseToFrame, type Pose } from './src/pose.ts'
import { Studio, CAMS, sheet } from './src/studio.ts'
import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const [mod, name, out = 'kata/out/pose.png'] = process.argv.slice(2)
const rig = loadRig(process.env.KATA_RIG || 'kata/rigs/xbot.glb')
const pose: Pose = (await import(resolve(mod)))[name]
const sv = solve(rig, poseToFrame(pose))
if (sv.issues.length) console.log('PROBLÈMES :', sv.issues)
console.log('extension', sv.reach)
const st = await new Studio(rig, 560, 640).open()
mkdirSync('kata/out/tmp', { recursive: true })
const files: string[] = []
const I = (n: string) => sv.P[rig.idx.get(n)!]
const close = (n: string, off: number[]) => { const p = I(n); return { pos: [p.x + off[0], p.y + off[1], p.z + off[2]], target: [p.x, p.y, p.z], fov: 20 } }
const views: [string, any][] = [['jeu', CAMS.jeu], ['face', CAMS.face], ['3/4', CAMS.trois], ['dessus', CAMS.dessus],
  ['main G', close('LeftHandMiddle1', [-.75, .15, .35])], ['main G dos', close('LeftHandMiddle1', [.55, .25, .65])],
  ['main D', close('RightHandMiddle1', [-.75, .15, .35])], ['main D face', close('RightHandMiddle1', [.1, .1, .95])]]
if (process.env.VIEWS === 'mains') {
  views.length = 0
  for (const side of ['Left', 'Right']) {
    const hi = rig.idx.get(side + 'Hand')!, q = sv.D[hi], c = sv.P[rig.idx.get(side + 'HandMiddle1')!].clone().lerp(sv.P[rig.idx.get(side + 'HandIndex2')!], .5), sg = side === 'Left' ? 1 : -1
    for (const [tag, d] of [['dos', [0, 1, 0]], ['paume', [0, -1, 0]], ['pouce', [0, .15, 1]], ['phalanges', [sg, .1, .25]]] as const) {
      const v = new (await import('three')).Vector3(d[0], d[1], d[2]).normalize().applyQuaternion(q).multiplyScalar(.5 * rig.scale)
      views.push([`${side === 'Left' ? 'G' : 'D'} ${tag}`, { pos: [c.x + v.x, c.y + v.y, c.z + v.z], target: [c.x, c.y, c.z], fov: 20 }])
    }
  }
}
for (const [tag, cam] of views) {
  const f = resolve(`kata/out/tmp/p${files.length}.png`)
  writeFileSync(f, await st.shot(sv, cam, { tag, raw: /main|^[GD] /.test(tag) })); files.push(f)
}
sheet(files, 4, out)
await st.close()
console.log('→', out)
