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
      // No size selection, face editing, confirmation or solve click.
      await page.setInputFiles('#file',file)
      await page.waitForSelector('#count',{timeout:60000})
      assert.equal(await page.locator('.viewport').getAttribute('data-size'),String(size))
      for(const control of ['#prev','#play','#next','.moves button']){
        const {width,height}=await page.locator(control).first().boundingBox()
        assert.ok(width>=44&&height>=44,control)
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      assert.match(await page.innerText('#lesson'),/corner|edge/)
      const state=await page.evaluate(()=>JSON.parse(localStorage['rubrix.history.1'])[0].state)
      assert.equal(state,size===2?pocket(sample):sample)
      console.log('Mobile WebKit',native?'native':'automatic',codec,'passed')
    }
    await page.click('#new')
    await page.setInputFiles('#file',{name:'empty.MOV',mimeType:'video/quicktime',buffer:Buffer.alloc(0)})
    await page.waitForSelector('#retry')
    assert.match(await page.textContent('#status'),/empty/)
    assert.ok(await page.isVisible('#replace'))
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
