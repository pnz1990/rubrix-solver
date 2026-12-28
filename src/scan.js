import {names,colors,palette,scanOrder as order} from './cube.js'
import {detect,point,square,readFace,sampleFace,classify,selectPocketFrames} from './vision.js'
import {icon} from './icons.js'

const directions=[
  'Return to the front, then tilt the top toward you.',
  'Turn the whole cube left once to show the right face.',
  'Start with any face. Remember this front and top.',
  'Return to the front, then tilt the bottom toward you.',
  'Keep the same top and turn left once more to show the left face.',
  'Keep the same top and turn left again to show the back.'
]
const edge=f=>colors[f===0?5:f===3?2:0].toLowerCase()
function wait(video,event,limit=5000){
  return new Promise((resolve,reject)=>{
    const end=e=>{
      clearTimeout(timer)
      video.removeEventListener(event,end)
      video.removeEventListener('error',end)
      if(e?.type===event)resolve()
      else reject(Error('Video unavailable'))
    }
    const timer=setTimeout(end,limit)
    video.addEventListener(event,end)
    video.addEventListener('error',end)
  })
}
export function openScanner({size,main,input,home,review,grid,toast,manual,previous}){
  const $=s=>main.querySelector(s)
  const live=!input, small=size===2
  main.innerHTML=`
    <div class="row between"><h2>${live?'Scan with camera':'Scan video'}</h2><button class="outline" id="back">${icon('left')}Back</button></div>
    <div class="scanner">
      <section>
        <div class="media"><video muted playsinline></video><svg id="overlay"></svg><div id="status">Starting ${live?'camera':'video'}…</div></div>
        <div class="row timeline" ${live?'hidden':''}><input type="range" min="0" value="0" step=".025" id="time" aria-label="Video frame"><output></output></div>
      </section>
      <section class="panel">
        <h3 id="faceTitle">Find all six faces</h3><p id="notes">${live?(small?directions[2]:'Show the green face first, with the white face on top.'):'Looking for clear frames of each face.'}</p>
        <div class="choices"></div>
        <div class="row between" id="sample"></div>
        <div id="tools" hidden>
          <p>Drag the four dots to the corners of the face. Use the preview to check the colors.</p>
          <button id="capture" class="outline"></button>
          <button id="review" class="primary">Review colors ${icon('arrow')}</button>
        </div>
        <button id="bypass" class="link">Enter colors manually</button>
      </section>
    </div>`
  const video=$('video'), overlay=$('#overlay'), status=$('#status'), time=$('#time')
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  const url=live?null:URL.createObjectURL(input)
  const saved=previous??Array(6).fill(null)
  let current=2,active=true,ready=false,stream,w,h,q,drag=-1,interval
  $('#back').onclick=home
  $('#bypass').onclick=manual
  function frame(){
    ctx.drawImage(video,0,0,w,h)
    return ctx.getImageData(0,0,w,h)
  }
  function draw(){
    const poly=q.map(p=>p.join(',')).join(' ')
    let lines=''
    for(const d of (small?[.5]:[1/3,2/3])){
      lines+='<path d="M'+point(q,d,0)+' L'+point(q,d,1)+' M'+point(q,0,d)+' L'+point(q,1,d)+'"/>'
    }
    overlay.innerHTML=`<g fill="none" stroke="white" stroke-width="1.5"><polygon points="${poly}"/>${lines}</g>`+
      q.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${w*.016}" fill="#235df6" stroke="white" stroke-width="2"/>`).join('')
  }
  function coords(e){
    const b=overlay.getBoundingClientRect()
    return [Math.max(0,Math.min(w,(e.clientX-b.left)*w/b.width)),Math.max(0,Math.min(h,(e.clientY-b.top)*h/b.height))]
  }
  overlay.onpointerdown=e=>{
    if(!ready)return
    const [x,y]=coords(e)
    const ds=q.map(([a,b])=>Math.hypot(x-a,y-b))
    drag=ds.indexOf(Math.min(...ds))
    overlay.setPointerCapture(e.pointerId)
  }
  overlay.onpointermove=e=>{
    if(drag<0)return
    q[drag]=coords(e)
    draw()
    preview()
  }
  overlay.onlostpointercapture=()=>drag=-1
  const centers=()=>saved.map(s=>s?.rgb[4])
  function preview(){
    if(!ready||video.readyState<2)return
    const lastFrame=frame()
    const rgb=sampleFace(lastFrame,q,size)
    if(small){
      $('#sample').innerHTML='<div>Live preview<small>Check all four stickers</small></div>'+grid(readFace(rgb))
      return
    }
    const detected=classify(rgb[4])
    $('#sample').innerHTML='<div>Live preview<small>'+ (detected===current?'Center matches': 'Check center · looks '+colors[detected].toLowerCase())+'</small></div>'+grid(readFace(rgb,current,centers()))
  }
  function update(){
    $('.choices').innerHTML=order.map(f=>`<button data-face="${f}" aria-pressed="${f===current}" ${ready?'':'disabled'}>${saved[f]?grid(readFace(saved[f].rgb,f,centers())):small?'<span>'+(order.indexOf(f)+1)+'</span>':'<i style="background:'+palette[f]+'"></i>'}${names[f]}${saved[f]?icon('check',14):''}</button>`).join('')
    main.querySelectorAll('[data-face]').forEach(btn=>btn.onclick=()=>select(+btn.dataset.face))
    $('#review').disabled=saved.includes(null)
  }
  function stamp(){
    $('output').textContent=(+time.value).toFixed(1)+'s'
  }
  function select(f){
    current=f
    const item=saved[f]
    $('#faceTitle').textContent=small?(order.indexOf(f)+1)+' of 6 · '+names[f]+' face':names[f]+' face · '+colors[f].toLowerCase()+' center'
    $('#notes').textContent=(small?directions[f]+' ':'Keep the '+edge(f)+' face at the upper edge. ')+(live?'Hold the cube still.':'Scrub to the clearest view, then save any changes.')
    $('#capture').innerHTML=icon('video',18)+(item?'Update':'Save')+' '+names[f].toLowerCase()+' face'
    q=item?structuredClone(item.quad):square(w/2,h/2,.76*Math.min(w,h))
    if(!live){
      time.value=item?.t??video.duration*(order.indexOf(f)+.5)/6
      stamp()
      video.currentTime=+time.value
    }
    draw()
    update()
    preview()
  }
  time.oninput=()=>{
    if(!ready)return
    stamp()
    video.currentTime=+time.value
  }
  $('#capture').onclick=()=>{
    if(video.seeking||video.readyState<2)return toast('Wait for the frame to load.')
    const rgb=sampleFace(frame(),q,size)
    saved[current]={rgb,quad:structuredClone(q),t:video.currentTime}
    const next=order.find(f=>!saved[f])
    if(next!==undefined)select(next)
    else{
      update()
      toast('Face saved. Review all six colors when ready.')
    }
  }
  $('#review').onclick=()=>review(saved.map((s,f)=>readFace(s.rgb,f,centers())).join(''),live?'Camera':'Video',saved)
  async function analyze(){
    if(!Number.isFinite(video.duration)){
      video.currentTime=1e9
      await wait(video,'durationchange',3000)
    }
    if(!video.duration||!Number.isFinite(video.duration))throw Error('Missing duration')
    time.max=video.duration
    if(previous)return
    const frames=[]
    const total=Math.min(60,Math.max(24,Math.ceil(video.duration*3)))
    for(let i=0;i<total&&active;i++){
      status.textContent='Scanning video · '+Math.round(100*i/total)+'%'
      const t=(i+.5)*video.duration/total
      video.currentTime=t
      await wait(video,'seeked')
      if(!active)return
      const result=detect(frame(),size)
      if(small){frames.push({...result,t});continue}
      const {face,score}=result
      if(score>500&&(!saved[face]||score>saved[face].score)){
        saved[face]={...result,t}
        update()
      }
    }
    if(small&&active)selectPocketFrames(frames).forEach((frame,i)=>saved[order[i]]=frame)
  }
  async function start(){
    time.disabled=true
    update()
    video.muted=true
    if(live){
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
      if(!active){stream.getTracks().forEach(t=>t.stop());return}
      video.srcObject=stream
      await video.play()
    }else{
      video.src=url
      await wait(video,'loadeddata',12000)
    }
    if(!active)return
    const scale=420/Math.max(video.videoWidth,video.videoHeight)
    w=canvas.width=Math.round(video.videoWidth*scale)
    h=canvas.height=Math.round(video.videoHeight*scale)
    overlay.setAttribute('viewBox',`0 0 ${w} ${h}`)
    overlay.parentElement.style.aspectRatio=w+'/'+h
    overlay.parentElement.style.maxWidth='calc(var(--frame-limit, 54vh) * '+w/h+')'
    if(!live)await analyze()
    if(!active)return
    status.hidden=true
    $('#tools').hidden=false
    ready=true
    time.disabled=false
    video.onseeked=preview
    select(order.find(f=>!saved[f])??2)
    if(live)interval=setInterval(preview,180)
    else toast(saved.includes(null)?'Select the missing faces using the timeline.':'Found six faces. Check the previews before solving.')
  }
  start().catch(()=>{
    if(!active)return
    status.textContent=live?'Camera unavailable. Allow access or choose a video.':'This video could not be read. Try a browser-compatible MP4 or WebM.'
    $('#notes').textContent='Go back to try another source, or enter the colors below.'
    $('#faceTitle').textContent='Unable to scan'
    stream?.getTracks().forEach(t=>t.stop())
  })
  return ()=>{
    active=false
    clearInterval(interval)
    stream?.getTracks().forEach(t=>t.stop())
    video.pause()
    video.srcObject=null
    video.removeAttribute('src')
    video.load()
    if(url)URL.revokeObjectURL(url)
  }
}
