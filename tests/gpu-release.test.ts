import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GpuRelease} from '../src/gpu-release.ts'
import {Painting,type Ctx} from '../src/stage-kit.ts'

test('Un décor partagé ne libère chaque ressource GPU qu’une fois et reste utilisable',()=>{
  const scene=new T.Scene(),group=new T.Group()
  const g=new T.PlaneGeometry(),map=new T.Texture(),fold=new T.Texture()
  const basic=new T.MeshBasicMaterial({map})
  const shader=new T.ShaderMaterial({uniforms:{atlas:{value:map},fold:{value:fold},weight:{value:1}}})
  const mesh=new T.Mesh(g,[basic,shader])
  group.visible=false
  group.add(mesh,new T.Mesh(g,shader))
  scene.add(group)
  const resources=[g,basic,shader,map,fold]
  const released:number[]=[]
  resources.forEach((item,i)=>item.addEventListener('dispose',()=>released.push(i)))
  const batch=new GpuRelease()
  batch.collect(group)
  batch.collect(scene)
  batch.add(map,undefined,g,null)
  batch.release()
  batch.release()
  assert.deepEqual(released.sort(),[0,1,2,3,4])
  assert.equal(mesh.parent,group)
  assert.equal(group.parent,scene)
  assert.equal(mesh.geometry,g)
  assert.equal(shader.uniforms.fold.value,fold)
})

test('Le ciel et le sol redessinent leurs pixels seulement au prochain transfert',()=>{
  let draws=0
  const map=new Painting(()=>{
    draws++
    return {canvas:{width:1600,height:640}} as Ctx
  })
  const original=map.image
  map.onUpdate?.(map)
  const batch=new GpuRelease()
  batch.add(map)
  batch.release()
  assert.equal(original.width*original.height,0)
  assert.equal(map.width,1600)
  assert.equal(map.height,640)
  assert.equal(draws,1)
  assert.notEqual(map.image,original)
  assert.equal(map.image.width*map.image.height,1600*640)
  assert.equal(draws,2)
  map.onUpdate?.(map)
  assert.equal(map.source.data.width,0)
  assert.equal(draws,2)
})
