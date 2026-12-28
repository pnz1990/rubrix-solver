import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {palette,sample} from '../src/cube.js'

const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1360,height:850}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(process.env.RUBRIX_URL || new URL('../Rubrix.html',import.meta.url).href)
  await page.waitForSelector('.viewport canvas')
  await page.click('#demo')
  await page.waitForSelector('#count')
  await page.click('#next')
  await page.waitForFunction(()=>document.querySelector('#count').textContent.startsWith('Move 2 '))
  await page.click('#restart')
  assert.match(await page.textContent('#count'),/^Move 1 /)
  await page.click('#new')
  // Record a six-face video inside the browser, then upload it as a File.
  await page.evaluate(async({sample,palette})=>{
    const canvas=document.createElement('canvas')
    canvas.width=420
    canvas.height=320
    const ctx=canvas.getContext('2d')
    const stream=canvas.captureStream(15)
    const recorder=new MediaRecorder(stream,{mimeType:'video/webm'})
    const parts=[]
    recorder.ondataavailable=e=>parts.push(e.data)
    const done=new Promise(resolve=>recorder.onstop=resolve)
    recorder.start()
    for(const f of [2,1,5,4,0,3]){
      for(let frame=0;frame<8;frame++){
        ctx.fillStyle='#ccc'
        ctx.fillRect(0,0,420,320)
        ctx.fillStyle='black'
        ctx.fillRect(84,34,252,252)
        for(let i=0;i<9;i++){
          ctx.fillStyle=palette[sample[f*9+i]]
          ctx.fillRect(88+i%3*84,38+Math.floor(i/3)*84,76,76)
        }
        await new Promise(r=>setTimeout(r,90))
      }
    }
    recorder.stop()
    await done
    stream.getTracks().forEach(t=>t.stop())
    const dt=new DataTransfer()
    dt.items.add(new File(parts,'cube.webm',{type:'video/webm'}))
    const input=document.querySelector('#file')
    input.files=dt.files
    input.dispatchEvent(new Event('change'))
  },{sample,palette})
  await page.click('#review')
  await page.click('#solve')
  await page.waitForSelector('#count')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['rubrix.history.1'])[0].state),sample)
  await page.click('.moves button:last-child')
  await page.click('#next')
  await page.getByText('Cube solved!').waitFor()
  await page.reload()
  await page.click('#history')
  await page.getByText('Solved',{exact:true}).waitFor()
  await page.click('[data-open="0"]')
  await page.click('#restart')
  assert.match(await page.textContent('#count'),/^Move 1 /)
  await page.setViewportSize({width:375,height:740})
  for(const button of ['#brand','#guide','#manual']){
    await page.click(button)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  assert.deepEqual(errors,[])
  console.log('Browser checks passed')
}finally{
  await browser.close()
}
