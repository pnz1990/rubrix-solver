import {names,colors,palette,orient,scanOrder as order} from './cube.js'
import {detect,point,square,readFace,sampleFace,classify,selectPocketFrames} from './vision.js'
import {icon} from './icons.js'
import {openPlayer,openTrack} from './video.js'
import {detectPair,tableScan} from './desk.js'

const directions=[
  'Return to the front, then tilt the top toward you.',
  'Turn the whole cube left once to show the right face.',
  'Start with any face. Remember this front and top.',
  'Return to the front, then tilt the bottom toward you.',
  'Keep the same top and turn left once more to show the left face.',
  'Keep the same top and turn left again to show the back.'
]
const edge=f=>colors[f===0?5:f===3?2:0].toLowerCase()
async function bounded(promise,ms=15000){
  let timer
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('slow')),ms)})
  try{return await Promise.race([promise,timeout])}
  finally{clearTimeout(timer)}
}
export function openScanner({size,main,input,home,review,grid,toast,manual,previous,retry,useCamera,preferPlayer,onSolve,choose}){
  const $=s=>main.querySelector(s)
  const live=!input
  const small=size===2, automatic=!live&&!previous
  main.innerHTML=`
    <div class="row between"><h2>${live?'Scan with camera':'Scan video'}</h2><button class="outline" id="back">${icon('left')}Back</button></div>
    <div class="scanner ${automatic?'reading':''}">
      <section class="analysis" ${!automatic?'hidden':''}>
        <h3>Reading your cube</h3>
        <p>Tracking rotations and matching the stickers across all six faces.</p>
        <progress max="100" value="0" aria-label="Scan progress"></progress>
      </section>
      <section>
        <div class="media"><video muted playsinline webkit-playsinline preload="auto"></video><canvas id="still" hidden></canvas><svg id="overlay"></svg><div id="status">Starting ${live?'camera':'video'}…</div></div>
        <div class="row timeline" ${live?'hidden':''}><input type="range" min="0" value="0" step=".025" id="time" aria-label="Video frame"><output></output></div>
      </section>
      <section id="incomplete" class="panel" hidden>
        <h3>Couldn’t match all six faces</h3>
        <p>Show the whole cube in even light. Pause briefly after each turn with your fingers off the stickers.</p>
        <button class="primary" id="again">Choose another video</button>
        <button class="link" id="adjust">Adjust scan manually</button>
      </section>
      <section class="panel" id="controls">
        <h3 id="faceTitle">Find all six faces</h3><p id="notes">${live?(small?directions[2]:'Show the green face first, with the white face on top.'):'Looking for clear frames of each face.'}</p>
        <div class="choices"></div>
        <div class="row between" id="sample"></div>
        <div id="tools" hidden>
          <p>Drag the four dots to the corners of the face. Use the preview to check the colors.</p>
          <button id="capture" class="outline"></button>
          <button id="review" class="primary">Review colors ${icon('arrow')}</button>
        </div>
        <div id="recovery" hidden>
          <button class="primary" id="retry">${live?'Retry camera':'Try video again'}</button>
          <button class="outline" id="fallbackCamera" ${live?'hidden':''}>${icon('video')}Use camera instead</button>
        </div>
        <button id="bypass" class="link">Enter colors manually</button>
      </section>
    </div>`
  const video=$('video'), overlay=$('#overlay'), status=$('#status'), time=$('#time')
  const canvas=$('#still'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  let controller,reader,loading=false,pending=null
  const saved=previous??Array(6).fill(null)
  let current=2,active=true,ready=false,stream,w,h,q,drag=-1,interval
  $('#back').onclick=home
  $('#again').onclick=choose
  $('#bypass').onclick=manual
  $('#retry').onclick=retry
  $('#fallbackCamera').onclick=useCamera
  function frame(source){
    if(live||source)ctx.drawImage(source??video,0,0,w,h)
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
    if(!ready||loading||(live&&video.readyState<2))return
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
  // Serialize seeks during scrubbing. Never display or save the previous
  // frame while a more recent request is pending.
  async function showTime(){
    stamp()
    pending=+time.value
    if(loading)return
    loading=true
    $('#capture').disabled=true
    try{
      while(active&&pending!==null){
        const t=pending
        pending=null
        const source=await bounded(reader.at(t))
        if(active&&pending===null)frame(source)
      }
      if(!active)return
      loading=false
      status.hidden=true
      $('#capture').disabled=false
      preview()
    }catch(error){
      loading=false
      if(active){
        // A failed scrub must not discard six successfully scanned faces.
        if(!saved.includes(null)){
          status.textContent='Frame unavailable. Select another time or review the saved colors.'
          status.hidden=false
          $('#sample').textContent=''
        }else failed(error)
      }
    }
  }
  function select(f){
    current=f
    const item=saved[f]
    $('#faceTitle').textContent=small?(order.indexOf(f)+1)+' of 6 · '+names[f]+' face':names[f]+' face · '+colors[f].toLowerCase()+' center'
    $('#notes').textContent=(small?directions[f]+' ':'Keep the '+edge(f)+' face at the upper edge. ')+(live?'Hold the cube still.':'Scrub to the clearest view, then save any changes.')
    $('#capture').innerHTML=icon('video',18)+(item?'Update':'Save')+' '+names[f].toLowerCase()+' face'
    q=item?item.quad.map(p=>[...p]):square(w/2,h/2,.76*Math.min(w,h))
    if(!live){
      time.value=item?.t??reader.duration*(order.indexOf(f)+.5)/6
      showTime()
    }
    draw()
    update()
    preview()
  }
  time.oninput=()=>{
    if(!ready)return
    showTime()
  }
  $('#capture').onclick=()=>{
    if(loading||(live&&video.readyState<2))return toast('Wait for the frame to load.')
    const rgb=sampleFace(frame(),q,size)
    saved[current]={rgb,quad:q.map(p=>[...p]),t:live?0:+time.value}
    const next=order.find(f=>!saved[f])
    if(next!==undefined)select(next)
    else{
      update()
      toast('Face saved. Review all six colors when ready.')
    }
  }
  $('#review').onclick=()=>review(saved.map((s,f)=>readFace(s.rgb,f,centers())).join(''),live?'Camera':'Video',saved)
  function setDimensions(width,height){
    const scale=420/Math.max(width,height)
    w=canvas.width=Math.max(1,Math.round(width*scale))
    h=canvas.height=Math.max(1,Math.round(height*scale))
    overlay.setAttribute('viewBox',`0 0 ${w} ${h}`)
    overlay.parentElement.style.aspectRatio=w+'/'+h
    overlay.parentElement.style.maxWidth='calc(var(--frame-limit, 54vh) * '+w/h+')'
  }
  async function analyze(){
    const {duration}=reader
    time.max=Math.max(0,duration-.025)
    if(previous)return
    const frames=[], pairs=[], large=Array(6).fill(null)
    const total=Math.min(90,Math.max(24,Math.ceil(duration*5)))
    const times=Array.from({length:total},(_,i)=>(i+.5)*duration/total)
    const samples=reader.frames(times)
    try{
      for(const [i,t] of times.entries()){
        $('progress').value=Math.round(100*i/total)
        status.textContent='Scanning video · '+$('progress').value+'%'
        const {value,done}=await bounded(samples.next())
        if(!active)return
        if(done)throw Error('frame')
        const image=frame(value)
        canvas.hidden=false
        pairs.push(detectPair(image,t))
        frames.push({...detect(image,2),t})
        const result=detect(image,3)
        const {face,score}=result
        if(score>500&&(!large[face]||score>large[face].score))large[face]={...result,t}
      }
      $('progress').value=100
      const found=tableScan(pairs)
      if(found)return found.map(f=>readFace(f.rgb)).join('')
      // Compare both sizes even when the preview is set to the other size.
      // A centered 3×3 can also look like four corner stickers at a distance.
      const pocket=Array(6).fill(null)
      selectPocketFrames(frames).forEach((item,i)=>pocket[order[i]]=item)
      for(const set of [large,pocket]){
        if(set.includes(null))continue
        const refs=set.map(item=>item.rgb[4])
        const state=set.map((item,f)=>readFace(item.rgb,f,refs)).join('')
        if(colors.some((_,i)=>state.split(i).length-1!==state.length/6))continue
        const matches=orient(state)
        if(matches.length===1)return matches[0]
      }
      saved.splice(0,6,...(small?pocket:large))
    }finally{
      samples.return().catch(()=>{})
    }
  }
  async function loadFile(){
    if(!input.size)throw Error('empty')
    const methods=[signal=>openPlayer(video,input,signal)]
    if(typeof VideoDecoder!=='undefined'&&(/\.(mov|mp4|m4v)$/i.test(input.name)||/quicktime|mp4/i.test(input.type))){
      const direct=signal=>openTrack(input,signal)
      if(preferPlayer)methods.push(direct)
      else methods.unshift(direct)
    }
    if(input.size<=12*1024*1024)methods.push(signal=>openPlayer(video,input,signal,true))
    let failure
    for(const open of methods){
      controller=new AbortController()
      try{
        reader=await bounded(open(controller.signal),25000)
        if(!active)return
        setDimensions(reader.width,reader.height)
        return await analyze()
      }catch(error){
        controller.abort()
        if(!active)return
        failure=error
        if(!previous)saved.fill(null)
        status.textContent='Trying another video reader…'
      }
    }
    throw failure
  }
  async function start(){
    time.disabled=true
    update()
    if(live){
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
      if(!active){stream.getTracks().forEach(t=>t.stop());return}
      video.srcObject=stream
      await video.play()
      if(!active)return
      setDimensions(video.videoWidth,video.videoHeight)
    }else{
      const state=await loadFile()
      if(!active)return
      if(state){
        onSolve(state)
        return
      }
      canvas.hidden=false
      if(automatic){
        $('.scanner').classList.remove('reading')
        $('.analysis').hidden=true
        $('#incomplete').hidden=false
        $('#controls').hidden=true
        $('.timeline').hidden=true
        status.hidden=true
        $('#adjust').onclick=()=>{
          $('#incomplete').hidden=true
          $('#controls').hidden=false
          $('.timeline').hidden=false
          enableEditor()
        }
        return
      }
    }
    enableEditor()
  }
  function enableEditor(){
    status.hidden=true
    $('#tools').hidden=false
    ready=true
    time.disabled=false
    select(order.find(f=>!saved[f])??2)
    if(live)interval=setInterval(preview,180)
    else toast(saved.includes(null)?'Select the missing faces using the timeline.':'Found six faces. Check the previews before solving.')
  }
  function failed(error){
    if(!active)return
    controller?.abort()
    stream?.getTracks().forEach(t=>t.stop())
    ready=false
    time.disabled=true
    status.hidden=false
    $('.scanner').classList.remove('reading')
    $('.analysis').hidden=true
    $('#tools').hidden=true
    $('#recovery').hidden=false
    const messages={
      empty:'The selected video is empty.',
      codec:'This browser could not decode the video format.',
      decode:'The video stopped decoding.',
      metadata:'The video did not finish loading.',
      duration:'The video length was unavailable.',
      seek:'The player stalled while finding a frame.',
      slow:'Reading a frame took too long.'
    }
    status.textContent=live?'Camera unavailable. Allow access and try again.':messages[error.message]??'Could not read a frame from this video.'
    $('#notes').textContent=live?'Check camera permissions or go back to upload a video.':'On iPhone, open the clip in Photos and let it finish downloading. Retry here in Safari, or scan the cube with your camera.'
    $('#faceTitle').textContent='Unable to scan'
    update()
  }
  start().catch(failed)
  return ()=>{
    active=false
    clearInterval(interval)
    controller?.abort()
    stream?.getTracks().forEach(t=>t.stop())
    video.pause()
    video.srcObject=null
    canvas.width=canvas.height=0
  }
}
