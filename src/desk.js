import {classify,point,readFace} from './vision.js'
import {parse,rotate,scanOrder} from './cube.js'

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

// A table-height recording shows the top and front together. During each
// quarter turn the top pattern rotates and a new side comes into view.
// Only accept a reconstruction when the observed corners form a legal cube.
export function tableScan(pairs){
  const groups=new Map()
  for(const pair of pairs){
    if(!pair)continue
    const key=pair.up+pair.side
    const group=groups.get(key)??{best:pair,count:0}
    if(pair.score>group.best.score)group.best=pair
    group.count++
    groups.set(key,group)
  }
  const views=[...groups.values()].filter(g=>g.count>=2).map(g=>g.best)
  if(views.length<5||views.length>18)return null
  for(const [index,initial] of views.entries()){
    for(const direction of [1,-1]){
      const sides=[initial]
      for(const view of views.slice(index+1)){
        if(view.up===spin(initial.up,(4+direction*sides.length)%4))sides.push(view)
        if(sides.length===4)break
      }
      if(sides.length!==4)continue
      const saved=Array(6)
      saved[0]=initial.top
      sides.forEach((v,i)=>saved[scanOrder[(4+direction*i)%4]]=v.front)
      const sideKeys=scanOrder.slice(0,4).map(f=>readFace(saved[f].rgb))
      for(const view of views){
        if(sides.includes(view))continue
        for(let i=0;i<4;i++){
          // Pitch the original front up once (bottom faces camera), or
          // twice (bottom faces up and the opposite side is inverted).
          const bottom=view.up===sideKeys[i]?view.front:
            view.side===spin(sideKeys[(i+2)%4],2)?view.top:null
          if(!bottom)continue
          saved[3]=turnFrame(bottom,i)
          if(parse(saved.map(f=>readFace(f.rgb)).join('')))return saved
        }
      }
    }
  }
  return null
}
