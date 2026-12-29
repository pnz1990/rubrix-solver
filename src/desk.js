import {calibrate,repair} from './vision.js'
import {parse,rotate,run} from './cube.js'
import {observe} from './lattice.js'

export function detectPair(frame,t){
  return observe(frame,t).pairs[0]??null
}

function spin(value,n){
  for(let i=0;i<n;i++)value=rotate(value)
  return value
}
function turnFrame(frame,n){
  let {rgb,quad}=frame
  for(let i=0;i<n;i++){
    rgb=[rgb[2],rgb[0],rgb[3],rgb[1]]
    quad=[quad[3],quad[0],quad[1],quad[2]]
  }
  return {...frame,rgb,quad}
}

// Enumerate whole-cube rotations using the same sticker geometry as playback.
// Each pose says which original faces we now see and how to undo their roll.
const labels='ABCDEFGHIJKLMNOPQRSTUVWX'
const turns=[['U',"D'"],["U'",'D'],['R',"L'"],["R'",'L'],['F',"B'"],["F'",'B']]
function mapFace(pattern){
  const f=Math.floor(labels.indexOf(pattern[0])/4)
  for(let n=0;n<4;n++){
    if(spin(pattern,n)===labels.slice(f*4,f*4+4))return {f,n}
  }
}
const poses=new Map()
const pending=[labels]
for(const key of pending){
  if(poses.has(key))continue
  const next=turns.map(moves=>run(key,moves))
  poses.set(key,{top:mapFace(key.slice(0,4)),front:mapFace(key.slice(8,12)),next})
  pending.push(...next)
}

// Vote across nearby frames. A single bad frame or a change of which
// face is most visible shouldn't break a run of good measurements.
function stableViews(frames,includeBrief){
  const groups=[],latest=new Map()
  for(const [i,pairs] of frames.entries()){
    for(const [rank,pair] of pairs.entries()){
      const key=pair.up+pair.side
      let g=latest.get(key)
      if(!g||i-g.end>4){
        g={key,best:pair,start:i,primary:0,count:0}
        groups.push(g)
        latest.set(key,g)
      }
      if(pair.score>g.best.score)g.best=pair
      if(!rank)g.primary++
      g.count++
      g.end=i
    }
  }
  return groups.filter(g=>g.count>=2&&g.best.score>=1.75||
    includeBrief&&g.primary&&g.best.score>2.2)
    .sort((a,b)=>a.start-b.start||b.primary-a.primary)
    .map(g=>({...g.best,weight:Math.min(g.count,4)+(g.primary?2:0)}))
}

export function tableScan(pairs){
  const frames=pairs.map(p=>p?[p]:[])
  return match(stableViews(frames,false))?.saved??null
}

export function reconstruct(frames){
  const pixels=frames.flat().filter(m=>m.score>2).flatMap(m=>[...m.top.rgb,...m.front.rgb])
  const read=calibrate(pixels)
  const tracks=[frames]
  if(read)tracks.push(frames.map(pairs=>pairs.map(m=>({...m,up:read(m.top.rgb),side:read(m.front.rgb)}))))
  // Require repeat sightings first. Try single clear frames and a
  // constrained repair only when that stronger evidence falls short.
  for(const brief of [false,true])for(const track of tracks){
    const views=stableViews(track,brief)
    const result=match(views,brief)
    if(result){
      const state=result.values.join('')
      return alignOpening(state,track)
    }
  }
  return null
}

function match(views,allowRepair=false){
  if(views.length<5)return null
  let paths=[]
  for(const [i,view] of views.entries()){
    const successors=new Map()
    function keep(path){
      const id=path.key+path.values.map(x=>x??'----').join('')
      if(!successors.has(id)||successors.get(id).score<path.score)successors.set(id,path)
    }
    // Start in the first clear view. A later start is possible if a hand
    // or background object was mistaken for stickers at the beginning.
    const values=Array(6).fill(null),saved=Array(6).fill(null)
    values[0]=view.up
    values[2]=view.side
    saved[0]=view.top
    saved[2]=view.front
    keep({key:labels,values,saved,score:view.weight-2*i})
    for(const path of paths){
      keep({...path,score:path.score-3})
      for(const [key,pose] of poses){
        const {top,front}=pose
        const a=path.values[top.f],b=path.values[front.f]
        // Require a shared face to support every inferred rotation.
        if(!a&&!b)continue
        const up=spin(view.up,top.n),side=spin(view.side,front.n)
        if((a&&a!==up)||(b&&b!==side))continue
        const values=path.values.slice(),saved=path.saved.slice()
        values[top.f]=up
        values[front.f]=side
        if(!a)saved[top.f]=turnFrame(view.top,top.n)
        if(!b)saved[front.f]=turnFrame(view.front,front.n)
        let penalty=0
        if(!values.includes(null)&&!parse(values.join(''))){
          if(!allowRepair||a&&b)continue
          const corrected=repair(values.join(''),s=>parse(s)?[s]:[])
          if(!corrected)continue
          values.splice(0,6,...corrected.match(/.{4}/g))
          penalty=8
        }
        const single=poses.get(path.key).next.includes(key)
        const score=path.score+view.weight+(single?3:0)+(a&&b?0:2)-penalty
        keep({key,values,saved,score})
      }
    }
    paths=[...successors.values()].sort((a,b)=>b.score-a.score).slice(0,96)
  }
  const winner=paths.find(p=>!p.values.includes(null))
  if(!winner)return null
  // Different paths can just be rotations of the same cube. Refuse
  // equally supported but physically different reconstructions.
  const state=winner.values.join('')
  for(const p of paths){
    if(p.score<winner.score)break
    if(p.values.includes(null))continue
    const other=p.values.join('')
    if(other!==state&&!rotations(state).includes(other))return null
  }
  return winner
}

export function rotations(state){
  return [...poses.keys()].map(key=>[...key].map(label=>state[labels.indexOf(label)]).join(''))
}

// If a hand hid the front initially, a narrow side can become the
// first track. Anchor playback to the clearest opening view instead.
function alignOpening(state,track){
  const start=track.findIndex(pairs=>pairs[0]?.score>=2.2)
  if(start<0)return state
  const opening=track.slice(start,start+3).flat().sort((a,b)=>
    b.score-a.score+.3*Math.log(b.front.area/a.front.area))
  const views=rotations(state)
  for(const m of opening){
    const found=views.find(v=>v.slice(0,4)===m.up&&v.slice(8,12)===m.side)
    if(found)return found
  }
  return state
}
