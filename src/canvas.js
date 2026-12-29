import {Vector3, Quaternion} from 'three/webgpu'
import {normals} from './cube.js'

// Last resort for browsers with hardware acceleration disabled. Use the same
// Three.js transforms and camera, drawing visible cubie faces back to front.
export function canvasRenderer(cubies){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  const sides=normals.map(n=>{
    const axis=new Vector3(...n)
    const rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,1),axis)
    return {axis,corners:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>
      new Vector3(x*.499,y*.499,.499).applyQuaternion(rotation))}
  })
  const faces=cubies.flatMap(block=>sides.map(({axis,corners})=>({
    block,axis,corners,sticker:block.children.find(s=>s.position.dot(axis)>.4)
  })))
  function draw(points,scale,radius,fill){
    const x=points.reduce((a,p)=>a+p.x,0)/4,y=points.reduce((a,p)=>a+p.y,0)/4
    const vertices=points.map(p=>[x+(p.x-x)*scale,y+(p.y-y)*scale])
    const at=(i,t)=>vertices[i%4].map((v,j)=>v*(1-t)+vertices[(i+1)%4][j]*t)
    ctx.beginPath()
    ctx.moveTo(...at(0,radius))
    for(let i=0;i<4;i++){
      ctx.lineTo(...at(i,1-radius))
      ctx.quadraticCurveTo(...vertices[(i+1)%4],...at(i+1,radius))
    }
    ctx.closePath()
    ctx.fillStyle=fill
    ctx.fill()
  }
  return {
    domElement:canvas,
    setSize(w,h){
      canvas.width=2*w
      canvas.height=2*h
      canvas.style.width=w+'px'
      canvas.style.height=h+'px'
    },
    render(scene,camera){
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      const w=canvas.width/2,h=canvas.height/2
      ctx.clearRect(0,0,w*2,h*2)
      const visible=[]
      for(const {block,axis,corners,sticker} of faces){
        if(!block.visible)continue
        const normal=axis.clone().transformDirection(block.matrixWorld)
        const middle=axis.clone().multiplyScalar(.5).applyMatrix4(block.matrixWorld)
        if(normal.dot(camera.position.clone().sub(middle))<=0)continue
        const points=corners.map(v=>{
          const p=v.clone().applyMatrix4(block.matrixWorld).project(camera)
          return {x:w*(1+p.x),y:h*(1-p.y)}
        })
        visible.push({points,normal,sticker,z:middle.z})
      }
      visible.sort((a,b)=>a.z-b.z)
      for(const {points,normal,sticker} of visible){
        draw(points,1.008,.073,'#14161d')
        if(!sticker)continue
        const l=.91+normal.y*.28-normal.x*.11
        const fill=ctx.createLinearGradient(points[2].x,points[2].y,points[0].x,points[0].y)
        const color=f=>sticker.material.color.clone().multiplyScalar(l*f).getStyle()
        fill.addColorStop(0,color(1.16))
        fill.addColorStop(.85,color(.94))
        fill.addColorStop(1,color(.78))
        draw(points,.88,.155,fill)
        if(sticker.children.length){
          draw(points,.38,.5,'white')
          draw(points,.26,.5,'#111521')
        }
      }
    }
  }
}
