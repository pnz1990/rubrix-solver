import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {apply,moves,run,inverse,solved,sample,orient,parse,rotate,palette} from '../src/cube.js'
import {createEngine} from '../src/engine.js'
import {detect,readFace} from '../src/vision.js'

const solve=await createEngine(readFileSync('src/solver.wasm'))
test('all turns invert and have the expected cycle length',()=>{
  for(const m of moves){
    assert.equal(run(solved,[m,inverse(m)]),solved)
    assert.equal(run(sample,Array(4).fill(m)),sample)
    assert.equal(run(sample,[m,inverse(m)]),sample)
    assert.equal(run(apply(solved,m),solve(apply(solved,m))),solved)
  }
  assert.equal(apply(solved,'R').slice(0,9),'002002002')
  assert.deepEqual(solve(solved),[])
})
test('rejects invalid colors, parity, flips, and twists',()=>{
  function cycle(...ids){
    const out=[...solved]
    ids.forEach((i,k)=>out[i]=solved[ids[(k+1)%ids.length]])
    return out.join('')
  }
  for(const state of [cycle(1,46),cycle(8,9,20),cycle(19,10),solved.slice(1),cycle(4,13)]){
    assert.equal(parse(state),null)
    assert.throws(()=>solve(state))
  }
})
test('orientation recovery',()=>{
  assert.deepEqual(orient(sample.match(/.{9}/g).map(rotate).join('')),[sample])
})
test('100 deterministic scrambles solve',()=>{
  let seed=42
  for(let t=0;t<100;t++){
    const scramble=Array.from({length:30},()=>moves[(seed=seed*48271%2147483647)%18])
    const cube=run(solved,scramble),solution=solve(cube)
    assert.ok(solution.length<=30)
    assert.equal(run(cube,solution),solved)
  }
})
function makeFrame(face,side,dx,dy){
  const width=420,height=280,data=new Uint8ClampedArray(width*height*4)
  const rgb=palette.map(color=>color.slice(1).match(/../g).map(x=>parseInt(x,16)))
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=3*((x-dx-width/2)/side+.5),v=3*((y-dy-height/2)/side+.5)
    const i=3*Math.floor(v)+Math.floor(u)
    const c=u<0||u>=3||v<0||v>=3?[160,148,181]:
      u%1<.05||u%1>.95||v%1<.05||v%1>.95?[18,18,19]:rgb[face[i]]
    for(let j=0;j<3;j++) data[4*(y*width+x)+j]=.87*c[j]+Math.sin(x*24+y*3)*7
  }
  return {width,height,data}
}
test('detects all six faces in noisy frames and solves the reconstruction',()=>{
  const saved=[]
  for(const f of [2,1,5,4,0,3]){
    const frame=makeFrame(sample.slice(f*9,f*9+9),215-f*12,f*7-18,15-f*6)
    const result=detect(frame)
    assert.equal(result.face,f)
    assert.ok(result.score>500)
    saved[f]=result.rgb
  }
  const state=saved.map((s,f)=>readFace(s,f,saved.map(face=>face[4]))).join('')
  assert.equal(state,sample)
  assert.equal(run(state,solve(state)),solved)
})
