import {pocketCorners,parse,rotate,pocket,solved} from './cube.js'
import {rotations} from './desk.js'
import {readFace} from './vision.js'

function rolls(face){
  const values=[]
  do{
    values.push(face)
    face=rotate(face)
  }while(face!==values[0])
  return values
}

// A corner has three possible twists, but flipping two of its colors
// would require a mirror image of the piece.
const pieces=new Map()
const reference=pocket(solved)
for(const [i,corner] of pocketCorners.entries()){
  let s=corner.map(j=>reference[j]).join('')
  for(let n=0;n<3;n++){
    pieces.set(s,1<<i)
    s=s.slice(1)+s[0]
  }
}

function possible(faces){
  let used=0
  for(const corner of pocketCorners){
    let key='',axes=0
    for(const i of corner){
      const side=faces[i>>2]
      if(!side)continue
      const color=side[i%4],axis=1<<(Number(color)%3)
      if(axes&axis)return false
      axes|=axis
      key+=color
    }
    if(key.length===3){
      const piece=pieces.get(key)
      if(!piece||piece&used)return false
      used|=piece
    }
  }
  return true
}

// Fix the first face to remove whole-cube rotations. Add neighboring
// faces first so most arrangements fail after checking only two corners.
function arrange(set,accept){
  const order=[0,2,1,5,4,3]
  const faces=[set[0].key]
  function place(depth,used){
    if(depth===6){
      const state=faces.join('')
      if(parse(state))accept(state)
      return
    }
    const side=order[depth]
    for(let i=1;i<6;i++){
      if(used&(1<<i))continue
      for(const face of set[i].rolls){
        faces[side]=face
        if(possible(faces))place(depth+1,used|(1<<i))
      }
      faces[side]=null
    }
  }
  place(1,1)
}

// When the cube tumbles in a hand there may be no continuous chain of
// shared edges. Collect evidence for individual faces independent of roll,
// then use any visible shared edges to distinguish legal arrangements.
export function unordered(frames,read=readFace,allowWeak=false){
  const groups=new Map(),edges=new Map()
  for(const {small,pairs,alternatives} of frames){
    const votes=new Map()
    function add(pattern,quality,weak=false){
      if(!weak&&quality<.4)return
      const key=rolls(pattern).sort()[0]
      if(!votes.has(key)||votes.get(key).quality<quality)votes.set(key,{pattern,quality,weak})
    }
    if(small)add(read(small.rgb),small.quality)
    for(const {top,front,score} of pairs){
      if(score<1.6)continue
      const a=read(top.rgb),b=read(front.rgb)
      add(a,top.quality)
      add(b,front.quality)
      const edge=a+b
      edges.set(edge,(edges.get(edge)??0)+Math.max(0,score-1.65))
    }
    if(allowWeak)for(const g of alternatives??[])add(read(g.rgb),g.quality*.4,true)
    for(const [key,{pattern,quality,weak}] of votes){
      const g=groups.get(key)??{key,rolls:rolls(key),strong:0,hits:0,score:0}
      g.score+=quality
      if(!weak){
        g.first??=pattern
        g.strong++
      }
      g.hits++
      groups.set(key,g)
    }
  }
  const repeated=[...groups.values()].filter(g=>g.hits>=2)
  const candidates=repeated.filter(g=>g.strong>=2)
    .sort((a,b)=>b.score-a.score).slice(0,14)
  // Require five independently recognized faces. A sixth may use
  // secondary grids only if seen repeatedly and all 24 stickers fit.
  const weak=allowWeak?repeated.filter(g=>g.strong<2):[]
  const sets=[]
  function choose(start,set,counts){
    if(set.length===5){
      for(const g of [...candidates.slice(start),...weak]){
        const next=counts.slice()
        for(const c of g.key)next[c]++
        if(next.every(n=>n===4))sets.push([...set,g])
      }
      return
    }
    for(let i=start;i<=candidates.length-5+set.length;i++){
      const g=candidates[i],next=counts.slice()
      for(const c of g.key)next[c]++
      if(next.every(n=>n<=4))choose(i+1,[...set,g],next)
    }
  }
  choose(0,[],[0,0,0,0,0,0])
  const results=new Map()
  const total=groups=>groups.reduce((sum,g)=>sum+g.score,0)
  const strongest=total(candidates.slice(0,6))
  for(const set of sets){
    // A legal arrangement by itself is weak evidence in noisy footage.
    // Reject rescues that contradict most of the clearest repeated faces.
    if(allowWeak&&total(set)<.8*strongest)continue
    const support=set.reduce((sum,g)=>sum+Math.min(g.score,5),0)
    arrange(set,state=>{
      const views=rotations(state)
      const evidence=new Set(views.map(v=>v.slice(0,4)+v.slice(8,12)))
      let score=support
      for(const edge of evidence)score+=Math.min(4,edges.get(edge)??0)
      const opening=[...groups.values()].find(g=>set.includes(g)&&g.strong>=2).first
      const aligned=views.find(v=>v.slice(8,12)===opening)
      results.set(views.sort()[0],{state:aligned,score})
    })
  }
  const [first,second]=[...results.values()].sort((a,b)=>b.score-a.score)
  return first&&(!second||first.score-second.score>1)?first.state:null
}
