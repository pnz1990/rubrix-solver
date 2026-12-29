import {parse,scanOrder} from './cube.js'
// Coordinates are in frame pixels. Interpolate between all four corners so
// the user can fit a tilted face as well as a straight-on square.
export function point(q,x,y){
  return [0,1].map(i=>(1-y)*((1-x)*q[0][i]+x*q[1][i])+y*((1-x)*q[3][i]+x*q[2][i]))
}
export function square(x,y,size){
  const r=size/2
  return [[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]]
}
function hsv([r,g,b]){
  const max=Math.max(r,g,b),d=max-Math.min(r,g,b)
  const h=!d?0:max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d
  return [(h*60+360)%360,max?d/max:0,max]
}
export function classify(rgb){
  const [h,s]=hsv(rgb)
  if(s<.27)return 0
  if(h<13||h>302)return 1
  if(h<41)return 4
  if(h<79)return 3
  if(h<177)return 2
  return 5
}
export function sampleFace(frame,q,n=3){
  const {width:w,height:h,data}=frame
  return Array.from({length:n*n},(_,i)=>{
    const channels=[[],[],[]]
    for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
      const [x,y]=point(q,(i%n+.5+u*.075)/n,(Math.floor(i/n)+.5+v*.075)/n)
      const p=4*(Math.max(0,Math.min(h-1,Math.floor(y)))*w+Math.max(0,Math.min(w-1,Math.floor(x))))
      for(let k=0;k<3;k++)channels[k].push(data[p+k])
    }
    return channels.map(c=>c.sort((a,b)=>a-b)[12])
  })
}
// Score straight-on grids using color consistency inside stickers, saturated
// or bright centers and the contrast across the seams between sticker rows.
export function detect(frame,n=3){
  const {data,width:w,height:h}=frame
  const side=Math.min(w,h)
  const offset=(x,y)=>4*(Math.floor(y)*w+Math.floor(x))
  function diff(i,j){
    return Math.abs(data[i]-data[j])+Math.abs(data[i+1]-data[j+1])+Math.abs(data[i+2]-data[j+2])
  }
  let best=-Infinity,quad
  for(let pct=94;pct>=38;pct-=4){
    const size=side*pct/100,step=size/n
    for(let dx=-5;dx<=5;dx++)for(let dy=-5;dy<=5;dy++){
      const x=w/2+dx*side*.038,y=h/2+dy*side*.038
      if(x<size*.5||x+size*.5>w||y<size*.5||y+size*.5>h)continue
      let score=pct*.8-2*(Math.abs(dx)+Math.abs(dy))
      for(let i=0;i<n*n;i++){
        const a=x+step*(i%n-(n-1)/2),b=y+step*(Math.floor(i/n)-(n-1)/2)
        const c=offset(a,b),mx=Math.max(data[c],data[c+1],data[c+2])
        const sat=mx-Math.min(data[c],data[c+1],data[c+2])
        score+=Math.min(sat*.38,48)+mx*.13-(mx<60?130:0)
        for(const d of [-.26,.26]){
          score-=.32*Math.min(240,diff(c,offset(a+step*d,b+step*d)))
          score-=.32*Math.min(240,diff(c,offset(a-step*d,b+step*d)))
        }
        for(const d of [-.5,.5]){
          score+=.085*Math.min(550,diff(c,offset(a+step*d,b)))
          score+=.085*Math.min(550,diff(c,offset(a,b+step*d)))
        }
      }
      if(score>best){best=score;quad=square(x,y,size)}
    }
  }
  const rgb=sampleFace(frame,quad,n)
  return {score:best*9/(n*n),quad,rgb,face:n===3?classify(rgb[4]):null}
}
// Center stickers give a per-video hue reference. Avoid calibrating on a
// misframed center, and preserve the user's explicit sticker corrections.
export function readFace(rgb,face,centers=[]){
  return rgb.map((pixel,i)=>{
    if(i===4)return face
    const [h,s]=hsv(pixel)
    if(s<.27)return 0
    const defaults=[0,357,135,57,27,222]
    let best=Infinity,color=classify(pixel)
    for(let f=1;f<6;f++){
      const ref=centers[f]&&classify(centers[f])===f?hsv(centers[f])[0]:defaults[f]
      let delta=Math.abs(h-ref)
      delta=Math.min(delta,360-delta)
      if(delta<best){best=delta;color=f}
    }
    return color
  }).join('')
}

// A 2x2 has no centers. Group consecutive frames by their four stickers,
// then look for six stable, physically consistent faces in filming order.
export function selectPocketFrames(frames,read=readFace){
  const groups=[]
  for(const [i,frame] of frames.entries()){
    if(frame.score<500)continue
    const key=read(frame.rgb)
    let group=groups.at(-1)
    if(!group||group.key!==key||i-group.end>2){
      group={key,end:i,best:frame,hits:0}
      groups.push(group)
    }
    group.end=i
    group.hits++
    if(frame.score>group.best.score)group.best=frame
  }
  const weight=g=>Math.min(g.hits,5)*150+g.best.score
  const candidates=groups.sort((a,b)=>weight(b)-weight(a)).slice(0,12).sort((a,b)=>a.end-b.end)
  let best=-1, chosen
  const state=Array(6)
  function search(start,selected,score){
    const slot=selected.length
    if(slot===6){
      if(score>best && parse(state.join(''))){chosen=selected;best=score}
      return
    }
    for(let i=start;i<=candidates.length-(6-slot);i++){
      const group=candidates[i]
      state[scanOrder[slot]]=group.key
      search(i+1,[...selected,group.best],score+weight(group))
    }
  }
  search(0,[],0)
  if(chosen)return chosen
  // Keep imperfect scans editable even if glare has changed a sticker.
  if(groups.length>=6)return groups.slice(0,6).sort((a,b)=>a.end-b.end).map(g=>g.best)
  return scanOrder.map((_,i)=>frames.slice(Math.floor(i*frames.length/6),Math.floor((i+1)*frames.length/6))
    .filter(f=>f.score>=500).sort((a,b)=>b.score-a.score)[0]??null)
}

// Glare or a fingertip can change one sticker. Accept a correction only
// if the counts identify the color pair and a unique legal state remains.
export function repair(state,validate){
  const count=state.length/6
  const balance=Array.from({length:6},(_,i)=>state.split(i).length-1-count)
  if(balance.filter(n=>n!==0).length!==2||!balance.includes(1))return null
  const excess=String(balance.indexOf(1)),missing=String(balance.indexOf(-1))
  let result=null
  for(let i=0;i<state.length;i++){
    if(state[i]!==excess||count===9&&i%9===4)continue
    for(const candidate of validate(state.slice(0,i)+missing+state.slice(i+1))){
      if(result&&candidate!==result)return null
      result=candidate
    }
  }
  return result
}

// Phone exposure and white balance can push yellow towards orange or
// orange towards red. Learn those three hue peaks from observed stickers.
// Multiple starts handle casts in either direction. Keep blue and green
// separate, and decline calibration on clips without three distinct peaks.
export function calibrate(pixels){
  const samples=[]
  for(const rgb of pixels){
    const [h,s]=hsv(rgb)
    if(s>=.27&&(h>=320||h<80))samples.push(h>=320?h-360:h)
  }
  if(samples.length<12)return null
  const prior=[-3,27,54]
  let best=Infinity,peaks
  for(const shift of [0,-12,12]){
    let centers=prior.map(v=>v+shift)
    let cost,counts
    for(let step=0;step<10;step++){
      const sums=[0,0,0]
      counts=[0,0,0]
      cost=0
      for(const h of samples){
        const i=h<(centers[0]+centers[1])/2?0:h<(centers[1]+centers[2])/2?1:2
        sums[i]+=h
        counts[i]++
        cost+=Math.min(400,(h-centers[i])**2)
      }
      if(counts.includes(0))break
      centers=sums.map((s,i)=>s/counts[i])
    }
    if(counts.some(n=>n<samples.length*.04)||centers[1]-centers[0]<10||centers[2]-centers[1]<10)continue
    cost+=centers.reduce((sum,h,i)=>sum+(h-prior[i])**2,0)*samples.length*.025
    if(cost<best){best=cost;peaks=centers}
  }
  if(!peaks)return null
  return rgb=>rgb.map(pixel=>{
    let [h,s]=hsv(pixel)
    if(s<.27)return 0
    if(h>=320)h-=360
    if(h>=80)return classify(pixel)
    if(h<(peaks[0]+peaks[1])/2)return 1
    if(h<(peaks[1]+peaks[2])/2)return 4
    return 3
  }).join('')
}

// White tiles take on the color of the light. Estimate its channel ratios
// from bright, low-chroma stickers across the clip. Work in ratios so
// the same adjustment applies on the lit and shaded sides of the cube.
export function whiteBalance(pixels){
  const bright=pixels.filter(rgb=>Math.min(...rgb)>.46*Math.max(...rgb))
    .sort((a,b)=>Math.min(...b)-Math.min(...a))
  const sample=bright.slice(0,Math.ceil(bright.length/2))
  if(sample.length<5)return null
  const white=[0,1,2].map(i=>{
    const ratios=sample.map(rgb=>rgb[i]/Math.max(...rgb)).sort((a,b)=>a-b)
    return ratios[Math.floor(ratios.length/2)]
  })
  return rgb=>readFace(rgb.map(pixel=>pixel.map((v,i)=>v/white[i])))
}
