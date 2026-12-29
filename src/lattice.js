import {classify,point,sampleFace,readFace} from './vision.js'

// Find sticker-sized regions separated by dark seams.
// The six output colors and sampling quads still refer to the original frames.
function findBlobs({width:w,height:h,data},shadow){
  const pixels=new Int8Array(w*h)
  for(let i=0;i<pixels.length;i++){
    const r=data[i*4],g=data[i*4+1],b=data[i*4+2]
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b)
    if(hi>=(shadow?24:r===hi?72:42)&&hi-lo>Math.max(15,hi*.32))pixels[i]=1+classify([r,g,b])
    else if(lo>(shadow?66:89)&&hi-lo<hi*.29)pixels[i]=1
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
    if(count>35 && count>width*height*.32 && width>5 && height>4 && width<w*.54 && height<h*.54)
      result.push({x:x/count,y:y/count,w:width,h:height,count,color:color-1,rgb:[r,g,b].map(c=>Math.round(c/count))})
  }
  return result.sort((a,b)=>b.count-a.count).slice(0,64)
}

// A sticker face projects to a lattice of small quadrilaterals. Fit the
// two pitch vectors from three corner stickers in either phone orientation.
// Validate using the footprint of each sticker, including the inner row
// and column on a 3×3. A hand, glare or logo may hide a component.
function fit(blobs,a,b,d,n){
  const last=n-1
  const ux=(b.x-a.x)/last,uy=(b.y-a.y)/last
  const vx=(d.x-a.x)/last,vy=(d.y-a.y)/last
  const area=ux*vy-uy*vx
  const w=Math.abs(ux)+Math.abs(vx),h=Math.abs(uy)+Math.abs(vy)
  if(area<62||area<.27*w*h)return
  const pitch=Math.sqrt(area)
  function fits(s){
    return s.count>=.21*area&&s.count<1.12*area&&s.w>w*.39&&s.w<w*1.35&&s.h>h*.39&&s.h<h*1.35
  }
  if(!fits(a)||!fits(b)||!fits(d))return
  let error=0,missing=0
  const cells=[]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const px=a.x+ux*x+vx*y,py=a.y+uy*x+vy*y
    let best,dist=.38**2*area
    for(const blob of blobs){
      const r=(blob.x-px)**2+(blob.y-py)**2
      if(r<dist&&fits(blob)){best=blob;dist=r}
    }
    if(!best){
      if(++missing>last)return
      cells.push({x:px,y:py})
      error+=1.65
    }else{
      if(cells.includes(best))return
      cells.push(best)
      error+=Math.sqrt(dist)/pitch*2+Math.abs(best.count/area-.63)+
        .5*(Math.abs(best.w/w-.82)+Math.abs(best.h/h-.82))
    }
  }
  const corners=[cells[0],cells[last],cells.at(-1),cells.at(-n)].map(c=>[c.x,c.y])
  const k=.5/last
  const quad=[[-k,-k],[1+k,-k],[1+k,1+k],[-k,1+k]].map(([x,y])=>point(corners,x,y))
  return {cells,quad,pitch,area,quality:1-error/(n*n)}
}

// Orient the grid so its chosen edge is at the top.
function roll(g,turns){
  const quad=g.quad.slice(turns).concat(g.quad.slice(0,turns))
  const n=Math.sqrt(g.rgb.length)
  let rgb=g.rgb
  for(let i=0;i<turns;i++)rgb=rgb.map((_,j)=>rgb[(j%n)*n+n-1-Math.floor(j/n)])
  return {...g,quad,rgb}
}

function upright(g){
  const dirs=g.quad.map(([x,y],i)=>{
    const [u,v]=g.quad[(i+1)%4]
    return (u-x)/Math.hypot(u-x,v-y)
  })
  return roll(g,dirs.indexOf(Math.max(...dirs)))
}

function candidates(blobs,n){
  const grids=new Map()
  for(const a of blobs){
    const near=blobs.filter(b=>{
      const r=((a.x-b.x)**2+(a.y-b.y)**2)/(n-1)**2
      return b.count>a.count*.33&&b.count<a.count*3&&r>a.count*.44&&r<a.count*8
    })
    for(const b of near)for(const d of near){
      if(b===d)continue
      const g=fit(blobs,a,b,d,n)
      if(!g||g.quality<.27)continue
      const id=g.cells.map(c=>blobs.indexOf(c)).sort((a,b)=>a-b).join()
      if(!grids.has(id)||grids.get(id).quality<g.quality)grids.set(id,g)
    }
  }
  return [...grids.values()].sort((a,b)=>b.quality-a.quality).slice(0,32)
}

function collect(frame,t,blobs,n){
  const found=[]
  for(const g of candidates(blobs,n)){
    if(g.quad.some(([x,y])=>x<-8||x>frame.width+8||y<-8||y>frame.height+8))continue
    const pixels=g.cells.some(c=>!c.rgb)?sampleFace(frame,g.quad,n):null
    g.rgb=g.cells.map((c,i)=>c.rgb??pixels[i])
    g.t=t
    if(pixels&&pixels.some(p=>Math.max(...p)<22))continue
    found.push(g)
  }
  return found
}

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
// Shared edges seen from two different planes should project onto the
// same segment, even if the camera is rolled or the cube is at an angle.
function pairs(grids){
  const matches=[]
  for(const a of grids)for(const b of grids){
    if(a===b||a.cells.some(c=>b.cells.includes(c)))continue
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const start=b.quad[j],end=b.quad[(j+1)%4]
      const error=(distance(start,a.quad[(i+3)%4])+distance(end,a.quad[(i+2)%4]))/(a.pitch+b.pitch)
      if(error>.56)continue
      const length=distance(start,end)
      if(length<Math.max(a.pitch,b.pitch)*1.34)continue
      const width=(end[0]-start[0])/length
      const score=a.quality+b.quality-error+.38*width+.1*Math.log(a.pitch*b.pitch)
      const top=roll(a,i),front=roll(b,j)
      matches.push({top,front,score,up:readFace(top.rgb),side:readFace(front.rgb)})
    }
  }
  return matches.sort((a,b)=>b.score-a.score)
}

function exposure(frame,t,shadow){
  const blobs=findBlobs(frame,shadow)
  const small=collect(frame,t,blobs,2)
  const large=collect(frame,t,blobs,3)
  const matches=pairs(small)
  const first=matches[0]
  // A third face can give another independent shared edge. Avoid adding
  // the same two faces in reverse, or several guesses for one sticker.
  const second=first&&matches.find(m=>m.score>first.score-.46&&
    [m.top,m.front].some(g=>g.cells===first.top.cells||g.cells===first.front.cells)&&
    [m.top,m.front].some(g=>g.cells.every(c=>!first.top.cells.includes(c)&&!first.front.cells.includes(c))))
  // Keep the colors of other plausible grids. Near an edge-on view,
  // two columns from different faces can look like a better square.
  const alternatives=small.slice(1,10).map(g=>({rgb:g.rgb,quality:g.quality}))
  return {alternatives,small:small[0]&&upright(small[0]),pairs:[first,second].filter(Boolean),
    large:large.filter(g=>g.quality>.45).slice(0,4).map(upright)}
}

// A low cutoff recovers shadowed stickers but can join neighbors across
// blurry seams. Compare both segmentations when the first fit is weak.
export function observe(frame,t){
  const normal=exposure(frame,t,false)
  if(normal.pairs[0]?.score>=2.4||normal.large[0]?.quality>=.68)return normal
  const dark=exposure(frame,t,true)
  const best=(a,b)=>(a?.quality??0)>=(b?.quality??0)?a:b
  return {
    alternatives:[...normal.alternatives,...dark.alternatives,normal.small,dark.small].filter(Boolean),
    small:best(normal.small,dark.small),
    large:normal.large.concat(dark.large),
    pairs:(normal.pairs[0]?.score??0)>=(dark.pairs[0]?.score??0)?normal.pairs:dark.pairs
  }
}
