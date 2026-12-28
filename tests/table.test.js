import {test} from 'node:test'
import assert from 'node:assert/strict'
import {detectPair,tableScan} from '../src/desk.js'
import {readFace,sampleFace} from '../src/vision.js'
import {apply,palette,pocket,rotate,run,sample,splitFaces,upgradeState} from '../src/cube.js'

// Synthesize a pair of foreshortened faces separated by dark plastic.
// Use the demo scramble so the test is independent of any user recording.
function tabletop(top,front){
  const width=236,height=420,data=new Uint8ClampedArray(width*height*4)
  const rgb=palette.map(hex=>hex.slice(1).match(/../g).map(c=>parseInt(c,16)))
  for(const [i,sticker] of [...top,...front].entries()){
    const row=Math.floor(i/2), col=i%2
    const pitch=[44,48,48,44][row]
    const cx=110+(col-.5)*pitch,cy=163+row*29+col*4
    for(let y=-11;y<=11;y++)for(let x=-17;x<=17;x++){
      const offset=4*((cy+y)*width+cx+x)
      for(let k=0;k<3;k++)data[offset+k]=rgb[sticker][k]*(row<2?.95:.7)
    }
  }
  return {width,height,data}
}
test('tabletop scan matches both tilted faces and the visible grids',()=>{
  const state=pocket(sample)
  const [u,r,f,d,l,b]=splitFaces(state)
  const images=[]
  let up=u
  for(const side of [f,r,b,l]){
    images.push(tabletop(up,side))
    up=rotate(up)
  }
  const scan=frames=>tableScan(frames.flatMap((frame,i)=>{
    const pair=detectPair(frame,i)
    return [null,pair,pair]
  }))
  assert.equal(scan(images),null)
  images.push(tabletop(f,d))
  const result=scan(images)
  assert.equal(result.map(s=>readFace(s.rgb)).join(''),state)
  assert.equal(result.map(s=>readFace(sampleFace(images[s.t],s.quad,2))).join(''),state)
  images[4]=tabletop(r,rotate(rotate(rotate(d))))
  assert.equal(scan(images).map(s=>readFace(s.rgb)).join(''),state)
})
test('track a tilt, a reversal and a second tilt with no fixed face order',()=>{
  const initial=pocket(sample)
  let state=initial
  const frames=[[],['R',"L'"],['U',"D'"],["U'",'D'],["U'",'D'],['R',"L'"]].map(turn=>{
    state=run(state,turn)
    const [top,,front]=splitFaces(state)
    return tabletop(top,front)
  })
  const pairs=frames.flatMap((image,i)=>{
    const observation=detectPair(image,i)
    return [observation,observation,null]
  })
  const result=tableScan(pairs)
  assert.equal(result.map(s=>readFace(s.rgb)).join(''),initial)
  assert.equal(result.map(s=>readFace(sampleFace(frames[s.t],s.quad,2))).join(''),initial)
})
test('top and bottom rows align with the face held toward the camera',()=>{
  for(const state of [sample,pocket(sample)]){
    for(const index of [0,3]){
      const face=splitFaces(state)[index]
      assert.equal(splitFaces(apply(state,index?'D':'U'))[index],rotate(face))
    }
    assert.equal(upgradeState(upgradeState(state)),state)
  }
})
