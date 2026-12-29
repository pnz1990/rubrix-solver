import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {palette,sample,pocket} from '../src/cube.js'

const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1360,height:850}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(process.env.RUBRIX_URL || new URL('../Rubrix.html',import.meta.url).href)
  await page.waitForSelector('.viewport canvas')
  for(const size of [3,2]){
    const cube=size===2?pocket(sample):sample
    assert.equal(await page.locator(".size-picker").count(),0)
    assert.match(await page.innerText(".lead"),/2×2.*3×3/)
    if(size===3){
      await page.click('#demo')
      await page.waitForSelector('#count')
      const first=await page.innerText('#lesson')
      assert.match(first,/corner|edge/)
      await page.click('#next')
      await page.waitForFunction(()=>document.querySelector('#count').textContent.startsWith('Move 2 '))
      assert.notEqual(await page.innerText('#lesson'),first)
      await page.click('#restart')
      assert.equal(await page.innerText('#lesson'),first)
      assert.match(await page.textContent('#count'),/^Move 1 /)
      await page.click('#new')
    }
    // Record a six-face video inside the browser, then upload it as a File.
    await page.evaluate(async({cube,palette,size})=>{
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
          const step=252/size
          for(let i=0;i<size*size;i++){
            ctx.fillStyle=palette[cube[f*size*size+i]]
            ctx.fillRect(88+i%size*step,38+Math.floor(i/size)*step,step-8,step-8)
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
    },{cube,palette,size})
    await page.waitForSelector('#count')
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage['rubrix.history.1'])[0].state),cube)
    assert.equal(await page.locator('.viewport').getAttribute('data-size'),String(size))
    await page.click('#practice')
    const choices=page.locator('#target button')
    assert.equal(await choices.count(),size*size)
    for(let j=0;j<size*size;j++){
      await choices.nth(j).click()
      if(await page.isVisible('#target img'))break
      assert.match(await page.innerText('#feedback'),/Try again/)
    }
    assert.match(await page.innerText('#feedback'),/You got it/)
    await page.click('#return')
    assert.match(await page.textContent('#count'),/^Move 1 /)
    await page.click('.moves button:last-child')
    await page.click('#next')
    await page.getByText('Cube solved!').waitFor()
    await page.reload()
    await page.click('#history')
    await page.getByText('Solved',{exact:true}).first().waitFor()
    assert.match(await page.textContent('[data-open="0"]'),new RegExp(size+'×'+size))
    await page.click('[data-open="0"]')
    await page.click('#restart')
    assert.match(await page.textContent('#count'),/^Move 1 /)
    assert.equal(await page.locator('.viewport').getAttribute('data-size'),String(size))
    await page.click('#new')
    console.log(size+'×'+size+' upload and playback passed')
  }
  await page.setViewportSize({width:375,height:740})
  for(const button of ['#brand','#guide','#got']){
    await page.click(button)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  assert.equal(await page.locator('#camera').count(),0)
  await page.click('#history')
  await page.click('[data-open="2"]')
  assert.equal(await page.locator('.viewport').getAttribute('data-size'),'3')
  assert.deepEqual(errors,[])
  console.log('Browser checks passed')
}finally{
  await browser.close()
}
