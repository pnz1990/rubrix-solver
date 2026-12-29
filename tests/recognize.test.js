import assert from 'node:assert/strict'
import {test} from 'node:test'
import {apply,orient,palette,pocket,rotate,run,sample,splitFaces,scanOrder} from '../src/cube.js'
import {measure,recognize} from '../src/recognize.js'
import {observe} from '../src/lattice.js'
import {reconstruct} from '../src/desk.js'
import {repair} from '../src/vision.js'

const rgb=palette.map(hex=>hex.slice(1).match(/../g).map(c=>parseInt(c,16)))

// Rasterize three faces sharing a corner under an oblique projection.
// Vary foreshortening, translation, lighting and roll independently.
function project([top,right,front],yaw,tilt,roll,x,y,hide=-1){
  const width=236,height=310,data=new Uint8ClampedArray(4*width*height)
  const n=Math.sqrt(front.length)
  const axis=(a,b)=>[a*Math.cos(roll)-b*Math.sin(roll),a*Math.sin(roll)+b*Math.cos(roll)]
  const u=axis(Math.cos(yaw),Math.sin(yaw)*Math.sin(tilt))
  const v=axis(0,Math.cos(tilt))
  const w=axis(Math.sin(yaw),-Math.cos(yaw)*Math.sin(tilt))
  function draw(face,dx,dy,a,b,light){
    const det=a[0]*b[1]-a[1]*b[0]
    if(det<.05)return
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const px=(i-x)/84,py=(j-y)/84
      const col=n*(dx+(b[1]*px-b[0]*py)/det)
      const row=n*(dy+(a[0]*py-a[1]*px)/det)
      if(col<0||col>=n||row<0||row>=n||col%1<.07||col%1>.93||row%1<.07||row%1>.93)continue
      const k=Math.floor(row)*n+Math.floor(col)
      const color=face===front&&k===hide?[0,0,0]:rgb[face[k]]
      for(let c=0;c<3;c++)data[4*(j*width+i)+c]=color[c]*light
    }
  }
  draw(front,1,0,u,v,.58)
  draw(right,0,0,w,v,.78)
  draw(top,1,1,u,w.map(c=>-c),.95)
  return {width,height,data}
}

test('recover oblique three-face views with short pauses and a covered sticker',()=>{
  const y=['U',"D'"],x=['R',"L'"]
  for(const initial of [pocket(sample),pocket(apply(sample,'F')),pocket(run(sample,['U',"R'",'D']))]){
    let state=initial
    const frames=[]
    for(const [i,turn] of [[],y,y,y,y,x].entries()){
      state=run(state,turn)
      const view=splitFaces(state)
      for(let k=0;k<2;k++){
        const image=project(view,.47+i*.035,.55,.11*Math.cos(i),130+k*4,135+i*3,k===0?0:-1)
        frames.push(observe(image,frames.length).pairs)
      }
      frames.push([])
    }
    assert.equal(reconstruct(frames),initial)
  }
})

test('off-center 3×3 faces in arbitrary order with different rolls',()=>{
  const frames=[]
  for(const f of [1,0,4,5,3,2]){
    const face=rotate(splitFaces(sample)[f])
    for(let i=0;i<2;i++){
      frames.push(measure(project([face,face,face],0,0,.24,121+i,69+f*6),frames.length))
    }
  }
  assert.equal(recognize(frames).state,sample)
})

test('small tilted 2×2 faces and an incomplete recording',()=>{
  const frames=[]
  for(const f of scanOrder){
    const face=splitFaces(pocket(sample))[f]
    for(let i=0;i<3;i++)frames.push(measure(project([face,face,face],0,0,-.21,150+i,48+f*5),frames.length))
  }
  assert.equal(recognize(frames.slice(0,12)).state,undefined)
  assert.equal(recognize(frames).state,pocket(sample))
})

test('3×3 filmed at an angle, with repeated views and changing camera roll',()=>{
  const [u,r,f,d,l,b]=splitFaces(sample)
  const views=[[u,r,f],[rotate(u),b,r],[rotate(rotate(u)),l,b],[rotate(rotate(rotate(u))),f,l],[f,rotate(r),d]]
  const frames=[]
  for(const [i,view] of views.entries()){
    for(let k=0;k<3;k++){
      frames.push(measure(project(view,.48,.59,i*.06-.1,139+2*k,145+i),frames.length))
    }
  }
  assert.equal(recognize(frames).state,sample)
})

test('learn a shifted palette and reject a missing face',()=>{
  const frames=[]
  for(const f of scanOrder){
    const face=splitFaces(sample)[f]
    const image=project([face,face,face],0,0,.06,160,65)
    // A cool cast brings yellow near the ordinary orange cutoff.
    for(let i=0;i<image.data.length;i+=4){
      if(image.data[i]>110&&image.data[i+1]>105&&image.data[i+2]<35)image.data[i+1]=94
    }
    const view=measure(image,frames.length)
    frames.push(view,view)
  }
  assert.equal(recognize(frames.slice(0,-2)).state,undefined)
  assert.equal(recognize(frames).state,sample)
})

test('one bad color is recoverable only when the cube rules settle it',()=>{
  for(const cube of [pocket(sample),sample]){
    const incorrect=String((Number(cube[0])+1)%6)+cube.slice(1)
    assert.equal(repair(incorrect,orient),cube)
    assert.equal(repair(incorrect,()=>['a','b']),null)
    assert.equal(repair(cube,orient),null)
  }
})

test('isolated views of other scrambles can be shuffled and rolled',()=>{
  for(const initial of [pocket(sample),pocket(run(sample,['R','U','F2'])),pocket(run(sample,['F','D2','R']))]){
    const frames=[]
    for(const [i,f] of [4,2,0,5,3,1].entries()){
      let face=splitFaces(initial)[f]
      for(let j=0;j<i%4;j++)face=rotate(face)
      const image=project([face,face,face],0,0,.21,144,68+5*i)
      const view=measure(image,frames.length)
      assert.equal(view.pairs.length,0)
      frames.push(view,view,view)
    }
    const expected=new Set([initial])
    for(const s of expected)for(const turns of [['U',"D'"],['R',"L'"]])expected.add(run(s,turns))
    assert.ok(expected.has(recognize(frames).state),initial)
  }
})

test('warm light and a face seen only in secondary grids',()=>{
  const state=pocket(run(sample,['R','U','F2']))
  const views=splitFaces(state).map(face=>{
    const image=project([face,face,face],0,0,.15,140,74)
    for(let i=0;i<image.data.length;i+=4){
      image.data[i+1]*=.77
      image.data[i+2]*=.56
    }
    return measure(image,0)
  })
  // Repeated detections in the same frame should count only once.
  const hidden=views.pop().small
  const frames=views.flatMap(view=>[view,view,view])
  const mixed={...frames[0],alternatives:[hidden,hidden]}
  assert.equal(recognize([...frames,mixed]).state,undefined)
  const result=recognize([...frames,mixed,mixed])
  const expected=new Set([state])
  for(const s of expected)for(const turns of [['U',"D'"],['R',"L'"]])expected.add(run(s,turns))
  assert.ok(expected.has(result.state))
})
