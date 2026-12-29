import './zoom.js'
import {lesson,turnWords} from './lesson.js'
import SolverWorker from './worker.js?worker&inline'
import {icon,illustration} from './icons.js'
import {sample,faces,names,colors,palette,apply,inverse,orient,rotate,pocket,sizeOf,splitFaces,isSolved,scanOrder,upgradeState} from './cube.js'
import {createView} from './view.js'
import {openScanner} from './scan.js'

const $=s=>document.querySelector(s)
const main=$('main'),dialog=$('dialog'),file=$('#file')
const view=createView()
let size=3
const sizeLabel=n=>n+'×'+n
const forSize=state=>size===2?pocket(state):state
let closePage=()=>{},toastTimer,request=0,worker,pausePlayback
function toast(message){
  $('#toast').textContent=message
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').textContent='',4600)
}
function page(markup,mode=''){
  request++
  closePage()
  closePage=()=>{}
  dialog.close()
  main.className=mode
  main.innerHTML=markup
  window.scrollTo(0,0)
}
function modal(title,content){
  pausePlayback?.()
  dialog.innerHTML=`<div class="row between"><h2>${title}</h2><button class="square" aria-label="Close">${icon('close',22)}</button></div>${content}`
  dialog.querySelector('button').onclick=()=>dialog.close()
  if(!dialog.open)dialog.showModal()
}
dialog.onclick=e=>{if(e.target===dialog){
  const b=dialog.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()
}}
$('#brand').onclick=home
$('#guide').innerHTML=icon('guide',20)+'Filming guide'
$('#guide').onclick=guide
$('#history').innerHTML=icon('history',20)+'History'
$('#history').onclick=historyList
file.onchange=()=>{if(file.files[0])scan(file.files[0])}
const steps=[['Film all six faces','Show each side in one video.'],['Automatic scan','Rubrix tracks the rotations.'],['Learn each move','See what each turn does and why.']]
function home(){
  file.value=''
  page(`<div class="hero">
    <section class="intro">
      <h1>Solve your cube<span>.</span></h1>
      <p class="lead">Upload a video of your 2×2 or 3×3 cube. Rubrix spots the size and teaches you each turn.</p>
      <div class="drop">
        <div class="cloud">${icon('cloud',33)}</div>
        <h3>Choose your cube video</h3>
        <p>MP4, MOV, or WebM</p>
        <div class="row actions"><button class="primary" id="upload">${icon('upload')}Upload video</button></div>
      </div>
      <div class="privacy">${icon('lock',16)} Your video stays on this device</div>
    </section>
    <div class="display">
      <div class="stage"></div>
      <div class="hint"><span>${icon('orbit',22)}Drag to rotate</span><i></i><button class="link" id="demo">${icon('guide',19)}Try demo</button></div>
    </div>
  </div>
  <section class="steps">${steps.map(([title,description],i)=>`<div class="step">${illustration(i)}<div><h3>${title}</h3><p>${description}</p></div></div>`).join(icon('arrow',24))}</section>`,'home')
  $('.stage').append(view.element)
  view.reset()
  view.paint(forSize(sample))
  $('#demo').onclick=()=>solve(forSize(sample),'Demo')
  const drop=$('.drop')
  drop.onclick=()=>file.click()
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
  drop.ondragleave=()=>drop.classList.remove('over')
  drop.ondrop=e=>{
    e.preventDefault()
    drop.classList.remove('over')
    if(e.dataTransfer.files[0])scan(e.dataTransfer.files[0])
  }
}
function guide(){
  modal('How to film your cube',`
    <p>Both <strong>2×2 and 3×3</strong> work. We’ll spot the size in your video.</p>
    <ol><li>Put your cube in bright, even light. Try to show the top and front together.</li>
    <li>Turn the whole cube a little at a time. Keep the pieces where they are. Pause for a second with your fingers out of the way.</li>
    <li>Show all four sides. Then tip the cube so we can see the bottom too.</li></ol>
    <p><strong>Showing one side at a time?</strong> Try this order. The colors are just examples.</p>
    <div class="guideSteps">${scanOrder.map((f,i)=>`<div>${grid(splitFaces(pocket(sample))[f])}${i+1}. ${names[f]}</div>`).join('')}</div>
    <p>For a 3×3, start with white on top and green facing you. For a 2×2, start on any side.</p>
    <div class="row"><button id="got" class="primary">Got it</button></div>`)
  $('#got').onclick=()=>dialog.close()
}
// Draw the pattern as an image. Dark mode extensions recolor page backgrounds,
// which would turn white stickers black.
function grid(value,mark=-1){
  const n=Math.sqrt(value.length),cell=48/n
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 54 54"><rect width="54" height="54" rx="7" fill="#151a27"/>${[...value].map((x,i)=>
    `<rect x="${4+i%n*cell}" y="${4+Math.floor(i/n)*cell}" width="${cell-2}" height="${cell-2}" rx="2.5" fill="${palette[x]}"/>`).join('')}${mark<0?'':`<circle cx="${3+(mark%n+.5)*cell}" cy="${3+(Math.floor(mark/n)+.5)*cell}" r="${cell*.2}" fill="#111521" stroke="white" stroke-width="1.8"/>`}</svg>`
  const alt=[...value].map((x,i)=>colors[x].toLowerCase()+(i===mark?' with dot':'')).join(', ')
  return `<img class="pattern" alt="${alt}" src="data:image/svg+xml,${encodeURIComponent(svg)}">`
}
function scan(input,previous,preferPlayer=false){
  page('','scan')
  closePage=openScanner({main,input,home,previous,grid,toast,preferPlayer,onSolve:state=>{
      size=sizeOf(state)
      page('<div class="row between"><h2>Solving '+sizeLabel(size)+' cube</h2><button id="cancelScan" class="outline">Cancel</button></div>','workspace')
      $('#cancelScan').onclick=home
      solve(state,'Video')
    },
    choose:()=>{file.value='';file.click()},
    retry:()=>scan(input,previous,true),
    review:(state,source,saved)=>review(state,source,()=>scan(input,saved))})
}
function solve(state,source){
  const id=++request
  modal('Finding your moves','<p>Solving this cube on your device…</p><div class="loading"></div>')
  const cancel=()=>{if(request===id){request++;if($('#cancelScan'))home()}}
  dialog.addEventListener('close',cancel,{once:true})
  if(!worker)worker=new SolverWorker()
  worker.onmessage=({data})=>{
    if(request!==id||id!==data.id)return
    dialog.removeEventListener('close',cancel)
    if(data.error){dialog.close();toast(data.error);return}
    const record={id:Date.now(),state,source,list:data.list,step:0,layout:2,complete:data.list.length===0}
    save(record)
    playback(record)
  }
  worker.onerror=()=>{dialog.close();toast('Could not start the solver. Reload and try again.');worker=null}
  worker.postMessage({id,state})
}
home()

function review(state,source='Manual',rescan){
  size=sizeOf(state)
  const parts=splitFaces(state), count=size*size
  let selected=0
  page(`<div class="row between"><h2>Review colors</h2><button class="outline" id="restart">${icon('reset')}Start over</button></div>
    <p class="explain">Choose a color, then tap a sticker to change it. Rotate each face to match its top edge.</p>
    <div class="swatches"></div>
    <div class="editor">${scanOrder.map(f=>`
      <section class="face"><div class="row between"><h3>${names[f]}</h3><button class="square" data-spin="${f}" aria-label="Rotate ${names[f]}">${icon('rotate')}</button></div>
        <p>${size===2?names[f===0?5:f===3?2:0]:colors[f===0?5:f===3?2:0]} edge up</p><div class="grid ${size===2?'two':''}" id="face${f}"></div>
      </section>`).join('')}</div>
    <div class="row between summary"><p id="valid" role="status"></p><button class="primary" id="solve">Solve cube ${icon('arrow')}</button></div>`,'workspace')
  if(rescan)$('#restart').innerHTML=icon('left')+'Back to scan'
  $('#restart').onclick=rescan||home
  function refresh(){
    state=parts.join('')
    const counts=colors.map((_,i)=>state.split(i).length-1)
    $('.swatches').innerHTML=colors.map((name,c)=>`<button aria-label="${name}" aria-pressed="${c===selected}" data-c="${c}"><b style="background:${palette[c]}"></b><span>${name}</span><small class="${counts[c]===count?'':'bad'}">${counts[c]}/${count}</small></button>`).join('')
    document.querySelectorAll('[data-c]').forEach(btn=>btn.onclick=()=>{selected=+btn.dataset.c;refresh()})
    $('#valid').textContent=counts.every(n=>n===count)?count+' stickers of each color.':'Each color needs exactly '+count+' stickers.'
    $('#solve').disabled=counts.some(n=>n!==count)
    parts.forEach((part,f)=>{
      const holder=$('#face'+f)
      holder.innerHTML=[...part].map((v,i)=>`<button style="background:${palette[v]}" aria-label="${names[f]} ${i+1}, ${colors[v]}" ${i===4?'disabled':''}></button>`).join('')
      ;[...holder.children].forEach((btn,i)=>btn.onclick=()=>{
        parts[f]=part.slice(0,i)+selected+part.slice(i+1)
        refresh()
      })
    })
  }
  refresh()
  document.querySelectorAll('[data-spin]').forEach(btn=>btn.onclick=()=>{
    const i=btn.dataset.spin
    parts[i]=rotate(parts[i])
    refresh()
  })
  $('#solve').onclick=()=>{
    const results=orient(state)
    if(!results.length){
      $('#valid').textContent='This cube is impossible. Check the stickers, especially red and orange, and the face positions.'
    }else if(results.length>1){
      $('#valid').textContent='Multiple orientations fit these colors. Rotate the faces to match the indicated top edges.'
    }else if(results[0]!==state){
      solve(results[0],source)
    }else if(isSolved(state)){
      $('#valid').textContent='This cube is already solved!'
    }else solve(state,source)
  }
}
const historyKey='rubrix.history.1'
let records=[]
try{
  const stored=JSON.parse(localStorage.getItem(historyKey))
  if(Array.isArray(stored))records=stored.filter(r=>Array.isArray(r?.list)&&Number.isInteger(r.id)&&['Camera','Video','Manual','Demo'].includes(r.source)&&/^(?:[0-5]{54}|[0-5]{24})$/.test(r.state)&&r.list.every(m=>/^[URFDLB]['2]?$/.test(m))&&Number.isInteger(r.step)&&r.step>=0&&r.step<=r.list.length)
  for(const record of records){
    if(!record.layout){
      record.state=upgradeState(record.state)
      record.layout=2
    }
  }
}catch{}
function persist(){
  try{localStorage.setItem(historyKey,JSON.stringify(records))}
  catch{toast('Storage unavailable. History will last until this tab closes.')}
}
function save(record){
  records=[record,...records.filter(r=>r.id!==record.id)]
  persist()
}
function historyList(){
  modal('Solve history',`<p>Saved in this browser on this device.</p><div class="historyList">${records.map((r,i)=>`<div class="row historyItem">
    <button data-open="${i}">${grid(splitFaces(r.state)[2])}<span><strong>${sizeLabel(sizeOf(r.state))} · ${r.source} · ${r.list.length} moves</strong><small>${new Date(r.id).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}</small></span>
    <em>${r.complete?'Solved':r.step+' / '+r.list.length}</em></button>
    <button class="square" data-delete="${i}" aria-label="Delete solve">${icon('trash',17)}</button></div>`).join('')||'<div class="empty">'+icon('history',38)+'<h3>No solves yet</h3><p>Your first solution will appear here.</p></div>'}</div>`)
  dialog.querySelectorAll('[data-open]').forEach(btn=>btn.onclick=()=>playback(records[btn.dataset.open]))
  dialog.querySelectorAll('[data-delete]').forEach(btn=>btn.onclick=()=>{
    const i=+btn.dataset.delete
    modal('Delete this solve?',`<p>This removes the solution and its progress from this browser.</p><div class="row"><button class="outline" id="cancel">Cancel</button><button class="primary" id="remove">Delete solve</button></div>`)
    $('#cancel').onclick=historyList
    $('#remove').onclick=()=>{records.splice(i,1);persist();historyList()}
  })
}
// A prediction is optional. It uses the very same face and turn as
// playback, and never advances the solve or changes its saved progress.
function practice(step,move,before,after){
  const direction=move.endsWith("'")?'left':'right'
  const hint=move.endsWith('2')?'Look straight across the middle.':'Trace the outside of the square. The top moves '+direction+'.'
  modal('Where will the dot go?',`
    <p>${turnWords(move)} Tap where you think the dot will land.</p>
    <div class="predict">
      <div>Start${grid(before,step.from)}</div>
      ${icon('arrow',20)}
      <div>After the turn<div id="target" style="--size:${size}">
        ${[...before].map((_,j)=>`<button aria-label="Row ${Math.floor(j/size)+1}, column ${j%size+1}">?</button>`).join('')}
      </div></div>
    </div>
    <p id="feedback" role="status">${step.kind==='corner'?'A corner has three':'An edge has two'} colors. They move together.</p>
    <div class="row"><button class="outline" id="reveal">Show me</button><button class="primary" id="return">Back to cube</button></div>`)
  function reveal(correct){
    $('#target').innerHTML=grid(after,step.to)
    $('#feedback').textContent=(correct?'You got it! ':'Here it is! ')+step.tip
    $('#reveal').hidden=true
    $('#return').focus()
  }
  $('#target').querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
    if(i===step.to)return reveal(true)
    button.textContent='×'
    $('#feedback').textContent='Try again. '+hint
  })
  $('#reveal').onclick=()=>reveal(false)
  $('#return').onclick=()=>dialog.close()
}
function playback(record){
  const {state,list}=record
  size=sizeOf(state)
  const states=[state]
  list.forEach(m=>states.push(apply(states.at(-1),m)))
  let index=record.step,busy=false,running=false,timeout,alive=true,follow=false
  page(`<div class="row between"><button class="link" id="new">${icon('left')} New solve</button>
    <button class="outline" id="restart">${icon('reset',17)}Restart</button></div>
    <div class="player"><div class="display"><div class="stage"></div>
      <div class="hint"><button id="follow" aria-pressed="false">${icon('box',18)}Follow face</button><i></i><button class="link" id="center">${icon('reset',16)}Reset view</button></div>
    ${size===2?'<div class="patterns"></div>':`<p class="orientation"><b style="background:white"></b> White on top <b style="background:${palette[2]}"></b> Green facing you</p>`}</div>
    <section class="controls">
      <div class="row between"><strong id="count"></strong><select id="speed" aria-label="Playback speed"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div>
      <div class="progress"><div></div></div>
      <div id="instruction" aria-live="polite"></div>
      <div class="row transport"><button id="prev" aria-label="Previous move" class="outline">${icon('left')}</button><button id="play" class="outline"></button><button id="next" class="primary"></button></div>
      <aside id="lesson" aria-live="polite"></aside>
      <div class="moves"></div>
    </section></div>`,'workspace')
  $('.stage').append(view.element)
  view.reset()
  function setFollow(value){
    follow=value
    $('#follow').setAttribute('aria-pressed',String(value))
    if(follow)view.focus(faces.indexOf(list[index][0]))
    else view.reset()
  }
  $('#center').onclick=()=>setFollow(false)
  $('#follow').onclick=()=>setFollow(!follow)
  $('#new').onclick=home
  const pause=()=>{
    clearTimeout(timeout)
    running=false
    $('#play').innerHTML=icon('play',15)+'Play'
  }
  pausePlayback=pause
  function show(){
    busy=false
    const current=splitFaces(states[index])
    if(size===2)$('.patterns').innerHTML=`Hold it like this ${grid(current[0])} Top ${grid(current[2])} Front`
    const move=list[index], f=move?faces.indexOf(move[0]):-1
    $('#follow').disabled=!move
    if(follow)setFollow(!!move)
    const step=move&&lesson(states,list,index)
    view.paint(states[index],step?f*size*size+step.from:-1)
    $('#count').textContent=move?`Move ${index+1} of ${list.length}`:'All moves complete'
    $('.progress div').style.width=(list.length?100*index/list.length:100)+'%'
    $('#instruction').innerHTML=move?`
      <div class="row"><div class="notation">${move}</div><h2>${names[f]} face</h2>${grid(current[f],step.from)}</div>
      <p>Look straight at the ${size===2?names[f].toLowerCase()+' side':'side with the '+colors[f].toLowerCase()+' center'}. <strong>${turnWords(move)}</strong></p>`:`
      <div class="row"><div class="notation">${icon('check',32)}</div><h2>Cube solved!</h2></div>
      <p>${list.length?'You completed all '+list.length+' moves. You can replay the solution from History.':'All six faces are already solved.'}</p>`
    $('#lesson').hidden=!move
    if(step){
      $('#lesson').innerHTML=`<strong>Why this turn?</strong>
        <p>Watch the ${step.piece} with the dot. ${step.why}</p>
        <button class="link" id="practice">Where will the dot go? ${icon('arrow',17)}</button>`
      $('#practice').onclick=()=>{
        if(!busy)practice(step,move,current[f],splitFaces(states[index+1])[f])
      }
    }
    $('#prev').disabled=index===0
    $('#play').disabled=!move
    $('#next').innerHTML=(move?'Next move':'New solve')+icon('arrow')
    $('.moves').innerHTML=list.map((m,i)=>`<button data-jump="${i}" class="${i===index?'active':i<index?'done':''}" aria-label="Go to move ${i+1}">${m}</button>`).join('')
    document.querySelectorAll('[data-jump]').forEach(btn=>btn.onclick=()=>jump(+btn.dataset.jump))
    if(record.step!==index){
      record.step=index
      if(index===list.length)record.complete=true
      if(records.includes(record))save(record)
    }
    if(!move)pause()
  }
  function jump(i){
    pause()
    index=i
    show()
  }
  async function advance(delta){
    if(busy||index+delta<0||index+delta>list.length)return
    busy=true
    const move=delta>0?list[index]:inverse(list[index-1])
    if(delta<0){
      const previous=lesson(states,list,index-1)
      view.paint(states[index],faces.indexOf(move[0])*size*size+previous.to)
    }
    const ok=await view.animate(move,(move.endsWith('2')?1100:820)/+$('#speed').value)
    if(!ok||!alive)return
    index+=delta
    show()
    if(running)timeout=setTimeout(()=>advance(1),1450/+$('#speed').value)
  }
  $('#prev').onclick=()=>{pause();advance(-1)}
  $('#next').onclick=()=>{pause();if(index<list.length)advance(1);else home()}
  $('#restart').onclick=()=>{setFollow(false);jump(0)}
  $('#play').onclick=()=>{
    if(running)return pause()
    running=true
    $('#play').innerHTML=icon('pause',15)+'Pause'
    advance(1)
  }
  function key(e){
    if(dialog.open||e.target.tagName==='SELECT')return
    if(e.key==='ArrowRight'&&index<list.length)$('#next').click()
    if(e.key==='ArrowLeft')$('#prev').click()
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();$('#play').click()}
  }
  document.addEventListener('keydown',key)
  closePage=()=>{alive=false;pausePlayback=null;clearTimeout(timeout);document.removeEventListener('keydown',key);view.paint(states[index])}
  pause()
  show()
}
