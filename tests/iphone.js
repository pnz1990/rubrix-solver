import {strict as assert} from 'node:assert'
import {fileURLToPath} from 'node:url'
import {webkit,devices} from 'playwright'
import {sample,pocket} from '../src/cube.js'

// Both synthetic clips are landscape QuickTime tracks with a portrait
// rotation matrix. The HEVC fixture is Main 10, tagged hvc1.
const browser=await webkit.launch({executablePath:process.env.WEBKIT_PATH})
try{
  for(const native of [false,true]){
    const page=await browser.newPage({...devices['iPhone 14']})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    if(native)await page.addInitScript(()=>{
      // Exercise the native path with no WebCodecs or media event callbacks.
      Object.defineProperty(window,'VideoDecoder',{value:undefined})
      for(const name of ['loadeddata','seeked']){
        document.addEventListener(name,e=>e.stopImmediatePropagation(),true)
      }
    })
    for(const [codec,size] of [['avc',3],['hevc',2]]){
      const file=fileURLToPath(new URL('./fixtures/portrait-'+codec+'.MOV',import.meta.url))
      await page.goto(process.env.RUBRIX_URL||new URL('../Rubrix.html',import.meta.url).href)
      await page.click(`.size-picker [data-size="${size}"]`)
      await page.setInputFiles('#file',file)
      await page.waitForSelector('#tools:visible,#recovery:visible',{timeout:60000})
      assert.equal(await page.isVisible('#recovery'),false,await page.textContent('#status'))
      await page.waitForSelector('#capture:enabled')
      assert.equal(await page.locator('#still').evaluate(c=>c.height>c.width),true)
      await page.click('[data-face="1"]')
      await page.waitForSelector('#capture:enabled')
      await page.click('#capture')
      await page.click('#review')
      await page.click('#solve')
      await page.waitForSelector('#count')
      const state=await page.evaluate(()=>JSON.parse(localStorage['rubrix.history.1'])[0].state)
      assert.equal(state,size===2?pocket(sample):sample)
      console.log('Mobile WebKit',native?'native':'automatic',codec,'passed')
    }
    await page.click('#new')
    await page.setInputFiles('#file',{name:'empty.MOV',mimeType:'video/quicktime',buffer:Buffer.alloc(0)})
    await page.waitForSelector('#retry')
    assert.match(await page.textContent('#status'),/empty/)
    assert.ok(await page.isVisible('#fallbackCamera'))
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
