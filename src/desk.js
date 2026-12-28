import {classify,point,readFace} from './vision.js'
import {parse,rotate,run} from './cube.js'

// Find sticker-sized regions separated by the dark plastic of a 2×2.
// The six output colors and sampling quads still refer to the original frames.
function findBlobs({width:w,height:h,data}){
  const pixels=new Int8Array(w*h)
  for(let i=0;i<pixels.length;i++){
    const r=data[i*4],g=data[i*4+1],b=data[i*4+2]
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b)
    if(hi>=54&&hi-lo>hi*.37)pixels[i]=1+classify([r,g,b])
    else if(lo>104&&hi-lo<hi*.3)pixels[i]=1
  }
  const queue=new Int32Array(w*h)
  const result=[]
  for(let i=0;i<pixels.length;i++){
    const color=pixels[i]
    if(!color)continue
    let left=w,right=0,top=h,bottom=0,x=0,y=0,r=0,g=0,b=0,count=1
    pixels[i]=0
    queue[0]=i
    for(let j=0;j<count;j++){
      const p=queue[j],u=p%w,v=Math.floor(p/w)
      left=Math.min(left,u);right=Math.max(right,u)
      top=Math.min(top,v);bottom=Math.max(bottom,v)
      x+=u;y+=v
      r+=data[p*4];g+=data[p*4+1];b+=data[p*4+2]
      for(const q of [u?p-1:-1,u<w-1?p+1:-1,p-w,p+w]){
        if(pixels[q]===color){pixels[q]=0;queue[count++]=q}
      }
    }
    const width=right-left+1,height=bottom-top+1
    if(count>75 && count>width*height*.44 && width>8 && height>6 && width<w*.45 && width<height*3)
      result.push({x:x/count,y:y/count,w:width,h:height,count,color:color-1,rgb:[r,g,b].map(c=>Math.round(c/count))})
  }
  return result
}

function stickerRows(blobs){
  const rows=[]
  for(const a of blobs)for(const b of blobs){
    const dx=b.x-a.x, dy=b.y-a.y
    if(dx<10||Math.abs(dy)>dx*.44)continue
    if(Math.min(a.w,b.w)<dx*.55||Math.max(a.w,b.w)>dx*1.2)continue
    if(Math.abs(a.h-b.h)>Math.max(a.h,b.h)*.45)continue
    rows.push({a,b,x:(a.x+b.x)/2,y:(a.y+b.y)/2,dx,slope:dy/dx,h:(a.h+b.h)/2})
  }
  return rows.sort((a,b)=>a.y-b.y)
}

function adjacent(a,b){
  const gap=b.y-a.y, pitch=(a.dx+b.dx)/2
  if(gap<pitch*.32||gap>pitch*1.25||Math.abs(a.x-b.x)>pitch*.52)return false
  if(Math.abs(a.dx-b.dx)>pitch*.24||Math.abs(a.slope-b.slope)>.18)return false
  return gap>(a.h+b.h)*.34 && gap<(a.h+b.h)*.97
}

function face(a,b,t){
  // Sticker centers sit at 1/4 and 3/4 of the way across each face.
  const centers=[a.a,a.b,b.b,b.a].map(s=>[s.x,s.y])
  const quad=[[-.5,-.5],[1.5,-.5],[1.5,1.5],[-.5,1.5]].map(([x,y])=>point(centers,x,y))
  return {quad,rgb:[a.a.rgb,a.b.rgb,b.a.rgb,b.b.rgb],t}
}

export function detectPair(frame,t){
  const blobs=findBlobs(frame)
  if(blobs.length<8||blobs.length>80)return null
  const rows=stickerRows(blobs)
  let best=null
  for(const a of rows)for(const b of rows){
    if(!adjacent(a,b))continue
    for(const c of rows){
      if(!adjacent(b,c))continue
      for(const d of rows){
        if(!adjacent(c,d))continue
        const stack=[a,b,c,d]
        if(new Set(stack.flatMap(row=>[row.a,row.b])).size!==8)continue
        // The shared edge is usually wider than the far edges.
        const pitch=(b.dx+c.dx)/2
        if(a.dx>pitch*1.16||d.dx>pitch*1.16)continue
        const area=stack.reduce((s,row)=>s+row.a.count+row.b.count,0)
        const skew=stack.reduce((s,row)=>s+Math.abs(row.slope),0)
        const score=area/(1+skew)
        if(best&&best.score>=score)continue
        const top=face(a,b,t),front=face(c,d,t)
        best={top,front,score,up:readFace(top.rgb),side:readFace(front.rgb)}
      }
    }
  }
  return best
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

// Collapse long pauses, but retain later returns to an earlier view so we
// can track changes of direction and tilts even when hands hide transitions.
function stableViews(pairs){
  const views=[]
  for(const [i,pair] of pairs.entries()){
    if(!pair)continue
    let v=views.at(-1)
    const key=pair.up+pair.side
    if(v?.key!==key||i-v.end>5){
      v={key,count:0,best:pair}
      views.push(v)
    }
    if(pair.score>v.best.score)v.best=pair
    v.count++
    v.end=i
  }
  return views.filter(v=>v.count>=2).map(v=>v.best)
}

export function tableScan(pairs){
  const views=stableViews(pairs)
  if(views.length<4)return null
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
    keep({key:labels,values,saved,score:6-i})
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
        if(!values.includes(null)&&!parse(values.join('')))continue
        const single=poses.get(path.key).next.includes(key)
        const score=path.score+(single?6:3)+(a&&b?0:2)
        keep({key,values,saved,score})
      }
    }
    paths=[...successors.values()].sort((a,b)=>b.score-a.score).slice(0,96)
  }
  return paths.find(p=>!p.values.includes(null))?.saved??null
}
