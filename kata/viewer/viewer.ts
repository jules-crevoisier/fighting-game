// Kata : visionneuse (three.js) pilotée par Playwright pour les rendus automatiques.
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

type Frame = { q: number[], hips: number[] }
type Debug = { capsules?: { a: number[], b: number[], r: number, hit: boolean }[], com?: number[], support?: number[][], zmp?: number[] }
const W = window as any
let renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera
let bones: T.Bone[] = [], hips: T.Bone, model: T.Object3D, dbg: T.Group, ghostMat: T.Material
const canon = (s: string) => s.replace(/^mixamorig:?/i, '')

W.init = async (glbB64: string, names: string[], w: number, h: number) => {
  renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(w, h); renderer.setPixelRatio(1)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
  document.body.appendChild(renderer.domElement)
  scene = new T.Scene(); scene.background = new T.Color(0x1b1d24)
  scene.fog = new T.Fog(0x1b1d24, 9, 22)
  camera = new T.PerspectiveCamera(30, w / h, .05, 60)
  scene.add(new T.HemisphereLight(0xdfe6ff, 0x30281f, 1.15))
  const key = new T.DirectionalLight(0xfff1dd, 2.6); key.position.set(-3.2, 5.5, 2.4); key.castShadow = true
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.8, bottom: -1, near: .5, far: 14 }); key.shadow.bias = -.0004; key.shadow.normalBias = .02
  scene.add(key)
  const rim = new T.DirectionalLight(0x7fb2ff, 1.5); rim.position.set(3.5, 2.5, -3); scene.add(rim)
  const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: 0x2a2d37, roughness: .95 }))
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)
  const grid = new T.GridHelper(20, 40, 0x596075, 0x3a3e4c); (grid.material as T.Material).transparent = true; (grid.material as T.Material).opacity = .55; grid.position.y = .002; scene.add(grid)
  const bin = Uint8Array.from(atob(glbB64), c => c.charCodeAt(0))
  const gltf: any = await new Promise((res, rej) => new GLTFLoader().parse(bin.buffer, '', res, rej))
  model = gltf.scene; scene.add(model)
  const by = new Map<string, T.Bone>()
  model.traverse((o: any) => {
    if (o.isBone) by.set(canon(o.name), o)
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false
      const joints = /Joints/i.test(o.name + o.material.name)
      // mannequin sans texture : matière neutre ; un vrai personnage garde la sienne
      if (!o.material.map) o.material = new T.MeshStandardMaterial({ color: joints ? 0x23262e : 0xd9d2c4, roughness: joints ? .55 : .62, metalness: joints ? .3 : .02 })
    }
  })
  // un personnage texturé sombre a besoin de plus de lumière que le mannequin clair
  let textured = false; model.traverse((o: any) => { if (o.isMesh && o.material.map) textured = true })
  if (textured) renderer.toneMappingExposure = 2.1
  bones = names.map(n => by.get(n)!); hips = by.get('Hips')!
  setupCloth(by)
  dbg = new T.Group(); scene.add(dbg)
  return bones.filter(Boolean).length
}
// --- Tissu : les pans de vêtement accrochés au bassin (manteau, tablier) sont rigides dans le fichier.
// Dans le jeu, c'est le moteur qui les fait glisser autour des jambes. Ici on en donne un aperçu :
// chaque point de tissu est repoussé hors des cuisses et des tibias, et ne passe jamais sous le sol.
const cloth = { on: false, seg: [] as [T.Bone, T.Bone, number][], u: { clothA: { value: [] as T.Vector3[] }, clothB: { value: [] as T.Vector3[] }, clothR: { value: [] as number[] } } }
function setupCloth(by: Map<string, T.Bone>) {
  const L = ['Left', 'Right'].flatMap(sd => [[by.get(sd + 'UpLeg'), by.get(sd + 'Leg')], [by.get(sd + 'Leg'), by.get(sd + 'Foot')]]) as [T.Bone, T.Bone][]
  if (L.some(p => !p[0] || !p[1])) return
  model.updateMatrixWorld(true)
  const wp = (b: T.Bone) => b.getWorldPosition(new T.Vector3())
  const scale = wp(hips).y / 1.04, cut = Math.min(wp(L[0][0]).y, wp(L[2][0]).y) - .08 * scale
  const dist: number[][] = L.map(() => [])
  let count = 0
  model.traverse((o: any) => {
    if (!o.isSkinnedMesh) return
    const g: T.BufferGeometry = o.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight
    const mask = new Float32Array(P.count), v = new T.Vector3(), sk = new T.Vector4(), sw = new T.Vector4()
    for (let k = 0; k < P.count; k++) {
      sk.fromBufferAttribute(SI as any, k); sw.fromBufferAttribute(SW as any, k)
      const w = sw.toArray(), bi = sk.toArray()[w.indexOf(Math.max(...w))], bone = o.skeleton.bones[bi]
      v.fromBufferAttribute(P as any, k).applyMatrix4(o.matrixWorld)
      const li = L.findIndex(p => p[0] === bone)
      if (li >= 0) { const a = wp(L[li][0]), b = wp(L[li][1]), ab = b.clone().sub(a), t = Math.max(0, Math.min(1, v.clone().sub(a).dot(ab) / ab.lengthSq())); dist[li].push(v.distanceTo(a.addScaledVector(ab, t))) }
      if (/^(Hips|Spine\d?)$/.test(canon(bone.name)) && v.y < cut) { mask[k] = Math.min(1, (cut - v.y) / (.1 * scale)); count++ }
    }
    g.setAttribute('cloth', new T.BufferAttribute(mask, 1))
  })
  if (count < 50) return
  const pct = (a: number[], p: number) => a.length ? [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))] : .08 * scale
  cloth.seg = L.map((p, i) => [p[0], p[1], pct(dist[i], .8) + .012 * scale])
  cloth.u.clothA.value = L.map(() => new T.Vector3()); cloth.u.clothB.value = L.map(() => new T.Vector3()); cloth.u.clothR.value = cloth.seg.map(x => x[2])
  cloth.on = true
  model.traverse((o: any) => {
    if (!o.isSkinnedMesh) return
    o.material.onBeforeCompile = (sh: any) => {
      Object.assign(sh.uniforms, cloth.u)
      sh.vertexShader = 'attribute float cloth;\nuniform vec3 clothA[4];\nuniform vec3 clothB[4];\nuniform float clothR[4];\n' + sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
        if (cloth > 0.) {
          vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz;
          for (int pass = 0; pass < 2; pass++) for (int i = 0; i < 4; i++) {
            vec3 ab = clothB[i] - clothA[i];
            vec3 c = clothA[i] + ab * clamp(dot(wp - clothA[i], ab) / max(1e-5, dot(ab, ab)), 0., 1.);
            vec3 d = wp - c; float l = length(d);
            wp += cloth * max(0., clothR[i] - l) * normalize(d + vec3(0., 1e-4, 0.));
          }
          wp.y = mix(wp.y, max(wp.y, .012), cloth);
          transformed = (inverse(modelMatrix) * vec4(wp, 1.)).xyz;
        }`)
    }
    o.material.needsUpdate = true
  })
}
W.pose = (f: Frame) => {
  bones.forEach((b, i) => { if (b) b.quaternion.set(f.q[i * 4], f.q[i * 4 + 1], f.q[i * 4 + 2], f.q[i * 4 + 3]) })
  hips.position.set(f.hips[0], f.hips[1], f.hips[2])
  if (cloth.on) { model.updateMatrixWorld(true); cloth.seg.forEach((sg, i) => { sg[0].getWorldPosition(cloth.u.clothA.value[i]); sg[1].getWorldPosition(cloth.u.clothB.value[i]) }) }
}
W.camera = (pos: number[], target: number[], fov = 30) => { camera.fov = fov; camera.position.set(pos[0], pos[1], pos[2]); camera.lookAt(target[0], target[1], target[2]); camera.updateProjectionMatrix() }
W.resize = (w: number, h: number) => { renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix() }
W.debug = (d: Debug | null, xray = false) => {
  dbg.clear()
  model.traverse((o: any) => { if (o.isMesh) { o.material.transparent = xray; o.material.opacity = xray ? .28 : 1; o.material.depthWrite = !xray; o.material.needsUpdate = true } })
  if (!d) return
  for (const c of d.capsules || []) {
    const a = new T.Vector3(...c.a as [number, number, number]), b = new T.Vector3(...c.b as [number, number, number]), len = a.distanceTo(b)
    const m = new T.Mesh(new T.CapsuleGeometry(c.r, len, 6, 14), new T.MeshBasicMaterial({ color: c.hit ? 0xff3b30 : 0x39d98a, wireframe: !c.hit, transparent: true, opacity: c.hit ? .85 : .35 }))
    m.position.copy(a).add(b).multiplyScalar(.5)
    if (len > 1e-5) m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    dbg.add(m)
  }
  if (d.support && d.support.length > 2) {
    const sh = new T.Shape(d.support.map(p => new T.Vector2(p[0], -p[1])))
    const m = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshBasicMaterial({ color: 0x3aa0ff, transparent: true, opacity: .35, side: T.DoubleSide, depthWrite: false }))
    m.rotation.x = -Math.PI / 2; m.position.y = .004; dbg.add(m)
  }
  const dot = (p: number[], color: number, r = .025) => { const m = new T.Mesh(new T.SphereGeometry(r, 16, 12), new T.MeshBasicMaterial({ color, depthTest: false })); m.position.set(p[0], p[1], p[2]); m.renderOrder = 9; dbg.add(m); return m }
  if (d.com) { dot(d.com, 0xffd60a, .03); dot([d.com[0], .006, d.com[2]], 0xffd60a, .022); const g = new T.BufferGeometry().setFromPoints([new T.Vector3(...d.com as [number, number, number]), new T.Vector3(d.com[0], 0, d.com[2])]); dbg.add(new T.Line(g, new T.LineBasicMaterial({ color: 0xffd60a, depthTest: false }))) }
  if (d.zmp) dot([d.zmp[0], .008, d.zmp[1]], 0xff6b00, .02)
}
/** Rend la pose courante et renvoie l'image. */
W.shot = (type = 'image/jpeg', quality = .92) => { renderer.render(scene, camera); return renderer.domElement.toDataURL(type, quality) }
/** Silhouette pure (noir sur blanc) pour juger la lisibilité. */
W.silhouette = (on: boolean) => {
  scene.background = new T.Color(on ? 0xffffff : 0x1b1d24); scene.fog = on ? null : new T.Fog(0x1b1d24, 9, 22)
  scene.traverse((o: any) => {
    if (o.isMesh && o.parent !== dbg) {
      if (o.geometry.type === 'PlaneGeometry') o.visible = !on
      else { o.userData.mat ??= o.material; o.material = on ? (ghostMat ??= new T.MeshBasicMaterial({ color: 0x000000 })) : o.userData.mat }
    }
    if (o.isGridHelper) o.visible = !on
  })
}
/** Vérifie un clip exporté : le rejoue comme le fera un moteur (AnimationMixer) et mesure l'écart avec la pose d'origine. */
W.clipError = async (glbB64: string, frames: Frame[], fps: number) => {
  const bin = Uint8Array.from(atob(glbB64), c => c.charCodeAt(0))
  const gltf: any = await new Promise((res, rej) => new GLTFLoader().parse(bin.buffer, '', res, rej))
  const clip: T.AnimationClip = gltf.animations[0]
  const want = frames.map(f => { W.pose(f); model.updateMatrixWorld(true); return bones.map(b => b ? b.getWorldPosition(new T.Vector3()) : null) })
  const mixer = new T.AnimationMixer(model), action = mixer.clipAction(clip)
  action.setLoop(T.LoopOnce, 1); action.clampWhenFinished = true   // la dernière image ne doit pas reboucler sur la première
  action.play()
  let worst = 0
  frames.forEach((_, t) => {
    mixer.setTime(Math.min(clip.duration, t / fps)); model.updateMatrixWorld(true)
    bones.forEach((b, i) => { if (b) worst = Math.max(worst, b.getWorldPosition(new T.Vector3()).distanceTo(want[t][i]!)) })
  })
  action.stop(); mixer.uncacheRoot(model)
  return { worst, duration: clip.duration, tracks: clip.tracks.length, name: clip.name }
}
