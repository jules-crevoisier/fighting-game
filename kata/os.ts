// Kata : positions monde des os d'une image d'un mouvement (pour régler une pose au centimètre).
//   npx tsx kata/os.ts <fichier> <mouvement> <images 8,10> [--rig x.glb] [Os,Os…]
import { bake } from './src/motion.ts'
import { resolve } from 'node:path'
import { centerOfMass, supports } from './src/check.ts'
const a = process.argv.slice(2)
if (a.includes('--rig')) { process.env.KATA_RIG = a[a.indexOf('--rig') + 1]; a.splice(a.indexOf('--rig'), 2) }
const { rig } = await import('./src/kit.ts')
const [file, name, frames, liste] = a
const mod = await import(resolve(file))
const move = Object.values(mod).find((m: any) => m?.keys && m.name === name) as any
const bk = bake(rig, move)
const os = (liste ?? 'Hips,Spine2,Head,RightArm,RightForeArm,RightHand,LeftArm,LeftHand,RightUpLeg,RightLeg,RightFoot,RightToeBase,LeftUpLeg,LeftLeg,LeftFoot,LeftToeBase').split(',')
const sup = supports(rig, move, bk.frames)
for (const f of frames.split(',').map(Number)) {
  const c = centerOfMass(rig, bk.frames[f])
  console.log(`image ${f} — centre de masse ${(c.x / rig.scale).toFixed(3)} ${(c.z / rig.scale).toFixed(3)} — appuis (x z) ${sup[f].hull.map(h => `${(h[0] / rig.scale).toFixed(2)} ${(h[1] / rig.scale).toFixed(2)}`).join(' | ')}`)
  for (const o of os) { const i = rig.idx.get(o); if (i === undefined) continue; const p = bk.frames[f].P[i]; console.log(`  ${o.padEnd(14)} ${(p.x / rig.scale).toFixed(3)} ${((p.y - rig.floor) / rig.scale).toFixed(3)} ${(p.z / rig.scale).toFixed(3)}`) }
}
