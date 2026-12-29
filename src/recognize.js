import {unordered} from './unordered.js'
import {orient,scanOrder,colors} from './cube.js'
import {detect,readFace,selectPocketFrames,classify,repair,calibrate,whiteBalance} from './vision.js'
import {observe} from './lattice.js'
import {reconstruct} from './desk.js'

export function measure(image,t){
  const view=observe(image,t)
  // Preserve a second detector for large straight-on, borderless faces.
  // Keep only the measurements, never an array of video frames.
  view.square2={...detect(image,2),t}
  view.square3={...detect(image,3),t}
  return view
}

// Votes for a 3×3 face are independent of filming order. Give each
// pattern at most one vote per frame, even if two detectors agree.
function vote(frames,read){
  const groups=colors.map(()=>new Map())
  for(const {large,square3} of frames){
    const seen=new Set()
    for(const face of [...large,square3]){
      if(!face||(face.score??Infinity)<500)continue
      const pattern=read?read(face.rgb):readFace(face.rgb,classify(face.rgb[4]))
      const center=Number(pattern[4])
      if(seen.has(pattern))continue
      seen.add(pattern)
      const quality=face.quality??Math.min(1,face.score/1500)
      const group=groups[center].get(pattern)??{support:0,quality:0}
      group.support+=quality
      if(quality>group.quality){group.quality=quality;group.best=face}
      groups[center].set(pattern,group)
    }
  }
  return groups.map(group=>[...group.values()].sort((a,b)=>b.support-a.support)[0]?.best??null)
}

function ordered(frames,read){
  const faces=Array(6).fill(null)
  selectPocketFrames(frames,read).forEach((item,i)=>faces[scanOrder[i]]=item)
  return faces
}

export function recognize(frames){
  const options=new Set()
  function check(set,read,canRepair=true){
    if(set.includes(null))return null
    const refs=set.map(item=>item.rgb[4])
    const state=set.map((item,f)=>read?read(item.rgb):readFace(item.rgb,f,refs)).join('')
    if(options.has(state))return null
    if(canRepair)options.add(state)
    if(colors.some((_,i)=>state.split(i).length-1!==state.length/6))return null
    const matches=orient(state)
    return matches.length===1?matches[0]:null
  }

  // Check nine-sticker faces before considering subsets of their corners.
  const large=vote(frames)
  let state=check(large)
  if(state)return {state}
  const readLarge=calibrate(frames.flatMap(f=>f.large[0]?.rgb??[]))
  if(readLarge){
    state=check(vote(frames,readLarge),readLarge)
    if(state)return {state}
  }

  state=reconstruct(frames.map(f=>f.pairs))
  if(state)return {state}

  // Straight-on 2×2 videos have no centers or visible shared edges.
  // Use the filming order, and retain the best frames for optional review.
  const grids=frames.map(f=>f.small?{...f.small,score:f.small.quality*1200}:{score:0})
  const small=ordered(grids)
  state=check(small)
  if(state)return {state}
  const readSmall=calibrate(grids.flatMap(f=>f.rgb??[]))
  if(readSmall){
    state=check(ordered(grids,readSmall),readSmall)
    if(state)return {state}
  }
  const square=ordered(frames.map(f=>f.square2))
  state=check(square,null,false)
  if(state)return {state}

  state=unordered(frames)??(readSmall&&unordered(frames,readSmall))
  if(state)return {state}

  const balanced=whiteBalance(grids.flatMap(f=>f.rgb??[]))
  if(balanced){
    state=unordered(frames,balanced,true)
    if(state)return {state}
  }

  // Don't guess when different color readings imply different repairs.
  const corrected=new Set()
  for(const candidate of options){
    const result=repair(candidate,orient)
    if(result)corrected.add(result)
  }
  if(corrected.size===1)return {state:[...corrected][0]}
  // Pick an editor layout from this clip too, never from the last solve.
  const nine=frames.filter(f=>f.large.some(g=>g.quality>.58)||f.square3.score>1100).length
  const four=frames.filter(f=>f.small?.quality>.58||f.pairs[0]?.score>2).length
  const size=four>0&&four>2*nine?2:3
  return {large,small:small.includes(null)?square:small,size}
}
