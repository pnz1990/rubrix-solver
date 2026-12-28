import {BlobSource,CanvasSink,Input,MP4,QTFF} from 'mediabunny'

// Use the video track only. A QuickTime file can contain audio, timed metadata
// and a display rotation that differs from the encoded frame dimensions.
export async function openTrack(file,signal){
  const input=new Input({source:new BlobSource(file),formats:[QTFF,MP4]})
  signal.addEventListener('abort',()=>input.dispose(),{once:true})
  const track=await input.getPrimaryVideoTrack()
  if(!track||!await track.canDecode())throw Error('codec')
  const [width,height,start,end]=await Promise.all([
    track.getDisplayWidth(),track.getDisplayHeight(),track.getFirstTimestamp(),track.computeDuration()
  ])
  if(!(end>start&&Number.isFinite(end)&&width&&height))throw Error('metadata')
  const sink=new CanvasSink(track,{[width>height?'width':'height']:420,poolSize:2})
  return {
    width,height,duration:end-start,
    async at(t){
      const result=await sink.getCanvas(start+t)
      if(!result)throw Error('frame')
      return result.canvas
    },
    async *frames(times){
      // Decode intervening packets once, keeping only the requested frames.
      for await(const frame of sink.canvasesAtTimestamps(times.map(t=>t+start))){
        if(!frame)throw Error('frame')
        yield frame.canvas
      }
    }
  }
}

// On mobile, loadeddata can be suppressed and seeked can be coalesced.
// Observe the actual media state, including immediately after assigning src.
function until(video,signal,ready,reason,limit){
  return new Promise((resolve,reject)=>{
    function finish(error){
      clearInterval(timer)
      signal.removeEventListener('abort',check)
      if(error)reject(Error(error))
      else resolve()
    }
    function check(){
      if(signal.aborted)return finish('cancelled')
      if(video.error)return finish(video.error.code===4?'codec':'decode')
      if(ready())return finish()
      if(performance.now()>=deadline)finish(reason)
    }
    const deadline=performance.now()+limit
    const timer=setInterval(check,25)
    signal.addEventListener('abort',check)
    check()
  })
}

// Some older players fail on random reads from a blob URL. For small clips
// only, a data URL avoids byte-range requests at the cost of an extra copy.
function inlineUrl(blob,signal){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    signal.addEventListener('abort',()=>reader.abort(),{once:true})
    reader.onload=()=>resolve(reader.result)
    reader.onerror=reader.onabort=()=>reject(Error('decode'))
    reader.readAsDataURL(blob)
  })
}

export async function openPlayer(video,file,signal,inline=false){
  const mov=/\.mov$/i.test(file.name)
  const mime=mov?'video/quicktime':/\.(mp4|m4v)$/i.test(file.name)?'video/mp4':file.type
  const blob=mime&&file.type!==mime?file.slice(0,file.size,mime):file
  const url=inline?await inlineUrl(blob,signal):URL.createObjectURL(blob)
  if(signal.aborted)throw Error('cancelled')
  signal.addEventListener('abort',()=>{
    video.pause()
    video.removeAttribute('src')
    video.load()
    if(!inline)URL.revokeObjectURL(url)
  },{once:true})
  video.preload='auto'
  video.playsInline=true
  video.muted=true
  video.src=url
  video.load()
  // Request inline playback during the file selection or retry gesture.
  // A denied play() needn't stop a player that still supports paused seeking.
  video.play().then(()=>video.pause(),()=>{})
  await until(video,signal,()=>video.videoWidth&&video.videoHeight&&video.readyState>=1,'metadata',15000)
  video.pause()
  if(!Number.isFinite(video.duration))video.currentTime=1e9 // unindexed MediaRecorder WebM
  await until(video,signal,()=>Number.isFinite(video.duration)&&video.duration>0,'duration',7000)
  const duration=video.duration
  async function at(t){
    video.currentTime=t
    await until(video,signal,()=>!video.seeking&&video.readyState>=2,'seek',6000)
    return video
  }
  return {width:video.videoWidth,height:video.videoHeight,duration,at,
    async *frames(times){for(const t of times)yield await at(t)}
  }
}
