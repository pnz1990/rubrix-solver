import {canvasRenderer} from './canvas.js'
import * as T from 'three/webgpu'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {pageScale} from './zoom.js'
import {faces,normals,palette,stickers,cornerIndices,sizeOf} from './cube.js'

// Molded tiles with broad curved corners, a narrow bevel and a gently lit face.
function tileGeometry(){
  const pos=[],normal=[],tint=[],indices=[]
  const rings=[[.459,.025,0],[.456,.034,.38],[.45,.04,.85],[.439,.043,1.32],[.421,.044,Math.PI/2]]
  const steps=9, per=4*(steps+1)
  rings.forEach(([size,z,tilt],r)=>{
    for(let c=0;c<4;c++)for(let i=0;i<=steps;i++){
      const a=(c+i/steps)*Math.PI/2, u=Math.cos(a),v=Math.sin(a)
      const x=(c===0||c===3 ? .323:-.323)+(size-.323)*u
      const y=(c<2 ? .323:-.323)+(size-.323)*v
      pos.push(x,y,z)
      normal.push(u*Math.cos(tilt)+x*.07,v*Math.cos(tilt)+y*.07,Math.sin(tilt))
      const l=.93+.18*y-.06*x
      tint.push(l,l,l)
      const k=c*(steps+1)+i,h=r*per+k,j=r*per+(k+1)%per
      if(r)indices.push(h-per,j-per,j,h-per,j,h)
      if(r===rings.length-1)indices.push(h,j,rings.length*per)
    }
  })
  pos.push(0,0,.046)
  normal.push(0,0,1)
  tint.push(1,1,1)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setIndex(indices)
  return g
}
export function createView(){
  const element=document.createElement('div')
  element.className='viewport'
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(24,1,.1,100)
  const root=new T.Group(),layer=new T.Group()
  scene.add(root)
  root.add(layer)
  const cubies=[], tiles=[]
  const body=new RoundedBoxGeometry(.991,.991,.991,4,.073)
  const plastic=new T.MeshPhongMaterial({color:0x15171e,specular:0x555865,shininess:42})
  const tile=tileGeometry().scale(.955,.955,1)
  const mats=palette.map(color=>new T.MeshPhongMaterial({color,vertexColors:true,specular:0x363636,shininess:48}))
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
    const block=new T.Mesh(body,plastic)
    block.position.set(x,y,z)
    block.userData.origin=block.position.clone()
    root.add(block)
    cubies.push(block)
    stickers.forEach(({p,n},i)=>{
      if(p[0]!==x||p[1]!==y||p[2]!==z)return
      const sticker=new T.Mesh(tile,mats[0]),axis=new T.Vector3(...n)
      sticker.position.copy(axis).multiplyScalar(.466)
      sticker.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis)
      block.add(sticker)
      tiles[i]=sticker
    })
  }
  scene.add(new T.HemisphereLight(0xffffff,0xffffff,1.94))
  function light(x,y,z,p){
    const key=new T.DirectionalLight(0xffffff,p)
    key.position.set(x,y,z)
    scene.add(key)
  }
  light(-4,6,6,2.05)
  light(5,1,4,.97)
  light(0,5,-6,.5)
  let renderer,frame,animation,drag,focusFrame
  function render(){
    if(!renderer||!element.clientWidth)return
    renderer.render(scene,camera)
  }
  function resize(){
    const w=element.clientWidth,h=element.clientHeight
    if(!w||!h||!renderer)return
    camera.aspect=w/h
    camera.position.z=12.92/Math.min(1,camera.aspect)
    camera.updateProjectionMatrix()
    renderer.setSize(w,h)
    render()
  }
  function reset(){
    cancelAnimationFrame(focusFrame)
    root.rotation.set(.53,-.66,-.105,'ZXY')
    render()
  }
  function focus(f){
    // Map the outward normal to the camera, keeping the edge convention
    // from the face editor (blue above white, green above yellow).
    const pose=[[Math.PI/2,0],[0,-Math.PI/2],[0,0],[-Math.PI/2,0],[0,Math.PI/2],[0,Math.PI]][f]
    const target=new T.Quaternion().setFromEuler(new T.Euler(...pose,0))
    const start=root.quaternion.clone(), t0=performance.now()
    cancelAnimationFrame(focusFrame)
    function step(t){
      const u=Math.min(1,Math.max(0,(t-t0)/450))
      root.quaternion.slerpQuaternions(start,target,(1-Math.cos(Math.PI*u))/2)
      render()
      if(u<1)focusFrame=requestAnimationFrame(step)
    }
    focusFrame=requestAnimationFrame(step)
  }
  function clear(){
    if(animation){cancelAnimationFrame(frame);animation(false);animation=null}
    if(layer.children.length)root.add(...layer.children.slice())
    layer.rotation.set(0,0,0)
  }
  const pocketTiles=cornerIndices.map(i=>tiles[i])
  // Parent the dot to the sticker so it travels with the physical
  // piece during a turn and is hidden naturally behind the cube.
  const dot=new T.Mesh(new T.CircleGeometry(.19,32),new T.MeshBasicMaterial({color:0xffffff}))
  const center=new T.Mesh(new T.CircleGeometry(.13,32),new T.MeshBasicMaterial({color:0x111521}))
  dot.position.z=.049
  center.position.z=.002
  dot.add(center)
  function paint(state,marked=-1){
    clear()
    const small=sizeOf(state)===2
    for(const block of cubies){
      block.visible=!small||block.children.length===3
      block.scale.setScalar(small?1.5:1)
      block.position.copy(block.userData.origin).multiplyScalar(small ? .75 : 1)
    }
    element.dataset.size=sizeOf(state)
    const visibleTiles=small?pocketTiles:tiles
    visibleTiles.forEach((s,i)=>s.material=mats[state[i]])
    dot.removeFromParent()
    if(marked>=0)visibleTiles[marked].add(dot)
    render()
  }
  function animate(move,duration){
    clear()
    const axis=new T.Vector3(...normals[faces.indexOf(move[0])])
    const angle=(move.endsWith("'")?1:move.endsWith('2')?-2:-1)*Math.PI/2
    for(const obj of cubies)if(obj.visible && obj.position.dot(axis)>.5)layer.add(obj)
    const start=performance.now()
    return new Promise(resolve=>{
      animation=resolve
      function step(t){
        const u=Math.min(1,(t-start)/duration)
        layer.quaternion.setFromAxisAngle(axis,angle*(1-Math.cos(Math.PI*u))/2)
        render()
        if(u<1)frame=requestAnimationFrame(step)
        else{animation=null;resolve(true)}
      }
      frame=requestAnimationFrame(step)
    })
  }
  element.onpointerdown=e=>{
    cancelAnimationFrame(focusFrame)
    element.setPointerCapture(e.pointerId)
    drag=[e.clientX,e.clientY]
  }
  element.onpointermove=e=>{
    if(!drag)return
    const dx=e.clientX-drag[0],dy=e.clientY-drag[1]
    drag=[e.clientX,e.clientY]
    root.rotateOnWorldAxis(new T.Vector3(0,1,0),dx*.009)
    root.rotateOnWorldAxis(new T.Vector3(1,0,0),dy*.009)
    render()
  }
  element.onlostpointercapture=()=>drag=null
  element.ondblclick=reset
  element.setAttribute('aria-label','3D cube. Drag to rotate, double-click to reset.')
  reset()
  new ResizeObserver(resize).observe(element)
  async function setup(){
    const gpu=new T.WebGPURenderer({alpha:true,antialias:true,forceWebGL:!navigator.gpu})
    await gpu.init()
    renderer=gpu
    renderer.setPixelRatio(Math.max(1.5,Math.min(devicePixelRatio*pageScale(),2)))
    element.dataset.backend=gpu.backend.isWebGPUBackend?'WebGPU':'WebGL2'
    element.appendChild(gpu.domElement)
    resize()
  }
  setup().catch(()=>{
    renderer=canvasRenderer(cubies)
    element.dataset.backend="Canvas"
    element.replaceChildren(renderer.domElement)
    resize()
  })
  return {element,paint,reset,animate,focus}
}
