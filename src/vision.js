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
export function sampleFace(frame,q){
  const {width:w,height:h,data}=frame
  return Array.from({length:9},(_,i)=>{
    const channels=[[],[],[]]
    for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
      const [x,y]=point(q,(i%3+.5+u*.075)/3,(Math.floor(i/3)+.5+v*.075)/3)
      const p=4*(Math.max(0,Math.min(h-1,Math.floor(y)))*w+Math.max(0,Math.min(w-1,Math.floor(x))))
      for(let k=0;k<3;k++)channels[k].push(data[p+k])
    }
    return channels.map(c=>c.sort((a,b)=>a-b)[12])
  })
}
// Score straight-on grids using color consistency inside stickers, saturated
// or bright centers and the contrast across the seams between sticker rows.
export function detect(frame){
  const {data,width:w,height:h}=frame
  const side=Math.min(w,h)
  const offset=(x,y)=>4*(Math.floor(y)*w+Math.floor(x))
  function diff(i,j){
    return Math.abs(data[i]-data[j])+Math.abs(data[i+1]-data[j+1])+Math.abs(data[i+2]-data[j+2])
  }
  let best=-Infinity,quad
  for(let pct=94;pct>=38;pct-=4){
    const size=side*pct/100,step=size/3
    for(let dx=-5;dx<=5;dx++)for(let dy=-5;dy<=5;dy++){
      const x=w/2+dx*side*.038,y=h/2+dy*side*.038
      if(x<size*.5||x+size*.5>w||y<size*.5||y+size*.5>h)continue
      let score=pct*.8-2*(Math.abs(dx)+Math.abs(dy))
      for(let i=0;i<9;i++){
        const a=x+step*(i%3-1),b=y+step*(Math.floor(i/3)-1)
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
  const rgb=sampleFace(frame,quad)
  return {score:best,quad,rgb,face:classify(rgb[4])}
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
