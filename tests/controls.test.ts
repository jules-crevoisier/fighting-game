import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {Controls} from '../src/controls.ts'

// Un navigateur réel pilote les gestes simultanés dans tools/dual-path.mjs.
// Cette petite surface permet aussi d'interrompre précisément UN doigt entre
// deux pas de jeu sans dépendre de l'ordre des images du navigateur.
class Surface extends EventTarget {
  readonly captures=new Set<number>()
  readonly style={translate:''}
  readonly classList=new class extends Set<string>{
    remove(name:string){this.delete(name)}
    toggle(name:string,on:boolean){if(on)this.add(name);else this.delete(name)}
  }()
  readonly offsetWidth=100
  readonly offsetHeight=100
  constructor(readonly dataset:Record<string,string>={},readonly children:Surface[]=[]){super()}
  querySelector(name:string){return name==='.knob'?this.children[0]:null}
  querySelectorAll(name:string){return this.children.filter(n=>(name==='[data-stick]'?'stick':'pad') in n.dataset)}
  getBoundingClientRect(){return {width:100,height:100,left:0,top:0}}
  closest(){return null}
  contains(n:Surface|null){return n===this||!!n&&this.children.includes(n)}
  hasPointerCapture(id:number){return this.captures.has(id)}
  setPointerCapture(id:number){this.captures.add(id)}
  releasePointerCapture(id:number){this.captures.delete(id)}
  emit(type:string,fields:Record<string,unknown>={}){
    const e=new Event(type,{cancelable:true})
    for(const [key,value] of Object.entries(fields))Object.defineProperty(e,key,{value})
    this.dispatchEvent(e)
    return e.defaultPrevented
  }
}

function screen(t:TestContext){
  const window=new Surface(),document=Object.assign(new Surface(),{hidden:false,elementFromPoint:()=>point})
  const pads=[0,1].map(index=>({index,connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}))
  let point:Surface|null=null,pauses=0
  const controls=new Controls(()=>pauses++)
  t.after(()=>controls.detach())
  for(const [key,value] of Object.entries({window,document,Element:Surface,HTMLElement:Surface,navigator:{getGamepads:()=>pads}})){
    const before=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else Reflect.deleteProperty(globalThis,key)})
  }
  const deck=(player:string)=>{
    const knob=new Surface(),stick=new Surface({player,stick:''},[knob])
    const pad=(pad:string)=>new Surface({player,pad})
    return {stick,knob,guard:pad('guard'),light:pad('light'),heavy:pad('heavy'),skill:pad('skill')}
  }
  const a=deck('0'),b=deck('1'),root=new Surface({},[...Object.values(a),...Object.values(b)])
  controls.attach(root as unknown as HTMLElement)
  const down=(pointerId:number,target:Surface,clientX=50,clientY=50)=>
    root.emit('pointerdown',{button:0,pointerId,target,clientX,clientY})
  const move=(pointerId:number,el:Surface|null,clientX=50,clientY=50)=>{
    point=el
    window.emit('pointermove',{pointerId,clientX,clientY})
  }
  const up=(pointerId:number,type='pointerup')=>(type==='lostpointercapture'?root:window).emit(type,{pointerId})
  const read=()=>[controls.read(0),controls.read(1)]
  return {a,b,root,document,window,controls,pads,pauses:()=>pauses,down,move,up,read}
}

test('quatre pouces indépendants, deux diagonales et deux gestes simultanés',t=>{
  const {a,b,down,move,up,read}=screen(t)
  down(1,a.knob,72,78);down(2,b.knob,27,19)
  down(3,a.light);down(4,b.heavy)
  assert.deepEqual(read(),[{right:true,down:true,light:true},{left:true,up:true,heavy:true}])
  down(9,a.stick,20,20)
  assert.equal(a.stick.captures.has(9),false)
  move(3,b.guard);move(4,a.light)
  assert.deepEqual(read(),[{right:true,down:true},{left:true,up:true}])
  move(3,a.guard);move(4,b.skill)
  assert.deepEqual(read(),[{right:true,down:true,guard:true},{left:true,up:true,skill:true}])
  up(1);up(3)
  assert.equal(a.knob.style.translate,'')
  assert.notEqual(b.knob.style.translate,'')
  assert.deepEqual(read(),[{}, {left:true,up:true,skill:true}])
  up(2);up(4)
  assert.deepEqual(read(),[{},{}])
})

test('relâchement bref mémorisé, interruption ou perte de capture annulée individuellement',t=>{
  const {a,b,down,move,up,read}=screen(t)
  down(1,a.light);down(2,b.light)
  move(1,a.heavy)
  up(1,'lostpointercapture');up(2)
  assert.deepEqual(read(),[{}, {light:true}])
  assert.deepEqual(read(),[{},{}])
  down(3,b.guard);down(4,b.guard);down(5,a.skill)
  up(3,'pointercancel')
  assert.deepEqual(read(),[{skill:true},{guard:true}])
  up(4,'lostpointercapture')
  assert.deepEqual(read(),[{skill:true},{}])
  up(5)
  down(6,b.heavy);up(6);down(7,b.heavy);up(7)
  assert.deepEqual(read(),[{}, {heavy:true}])
  assert.deepEqual(read(),[{},{}])
  assert.deepEqual(read(),[{}, {heavy:true}])
})

test('rotation, changement de visibilité, pause et reprise libèrent les contacts des deux côtés',t=>{
  const {a,b,down,read,controls,window,document}=screen(t)
  down(1,a.stick,10);down(2,b.guard)
  controls.rotated=true
  assert.deepEqual(read(),[{},{}])
  assert.equal(a.stick.captures.size+b.guard.captures.size,0)
  down(3,a.stick,80,80);down(4,b.stick,20,20)
  assert.deepEqual(read(),[{right:true,up:true},{left:true,down:true}])
  window.emit('blur')
  assert.deepEqual(read(),[{},{}])
  down(5,a.skill);down(6,b.heavy)
  document.hidden=true;document.emit('visibilitychange')
  assert.deepEqual(read(),[{},{}])
  document.hidden=false;document.emit('visibilitychange')
  assert.deepEqual(read(),[{},{}])
  down(7,a.light);down(8,b.skill)
  controls.reset()
  assert.deepEqual(read(),[{},{}])
  assert.equal(a.light.classList.has('held')||b.skill.classList.has('held'),false)
})

test('les manettes et le clavier se combinent avec le tactile de chaque joueur',t=>{
  const {a,b,down,up,read,window,pads,controls,pauses}=screen(t)
  down(1,a.guard);down(2,b.skill)
  window.emit('keydown',{code:'KeyU'})
  window.emit('keydown',{code:'Numpad2'})
  pads[0].buttons[3].pressed=true
  pads[1].axes[0]=-.8
  assert.deepEqual(read(),[{heavy:true,guard:true},{left:true,skill:true,heavy:true}])
  up(1);up(2);pads[0].connected=false
  assert.deepEqual(read(),[{guard:true},{left:true,heavy:true}])
  window.emit('keyup',{code:'KeyU'})
  window.emit('keyup',{code:'Numpad2'})
  assert.deepEqual(read(),[{}, {left:true}])
  pads[1].buttons[9].pressed=true
  read()
  assert.equal(pauses(),1)
  controls.reset()
  assert.deepEqual(read(),[{},{}])
  assert.equal(pauses(),1)
  pads[1].axes[0]=0;read();pads[1].axes[0]=1
  assert.deepEqual(read(),[{}, {right:true}])
})

test('Dojo au ralenti, une pression brève entre deux pas est jouée exactement une fois',t=>{
  const {controls,pads,pauses,read}=screen(t)
  pads[0].buttons[2].pressed=true
  pads[0].axes[0]=-.9
  controls.capture()
  pads[0].buttons[2].pressed=false
  pads[0].axes[0]=0
  for(let i=0;i<4;i++)controls.capture()
  assert.deepEqual(read(),[{left:true,light:true},{}])
  assert.deepEqual(read(),[{},{}])
  pads[1].buttons[11].pressed=true
  assert.equal(controls.utilities(),0)
  pads[0].buttons[8].pressed=true
  pads[0].buttons[11].pressed=true
  assert.equal(controls.utilities(),5)
  pads[0].buttons[9].pressed=true
  controls.capture();controls.capture()
  assert.equal(pauses(),1)
  assert.deepEqual(read(),[{},{}])
})

test('le passage de deux zones à une détache les anciens écouteurs et conserve le clavier J2',t=>{
  const {a,b,controls,window,down,read}=screen(t)
  down(1,a.stick,65,21);down(2,b.guard)
  const pad=new Surface({pad:'light'}),single=new Surface({},[pad])
  controls.attach(single as unknown as HTMLElement)
  assert.deepEqual(read(),[{},{}])
  down(3,b.heavy)
  assert.deepEqual(read(),[{},{}])
  single.emit('pointerdown',{pointerId:4,target:pad,button:0})
  window.emit('keydown',{code:'ArrowRight'})
  assert.deepEqual(read(),[{light:true},{right:true}])
  controls.detach()
  assert.equal(pad.captures.size,0)
  assert.deepEqual(read(),[{},{}])
})
