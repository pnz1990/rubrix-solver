import {strict as assert} from 'node:assert'
import {fileURLToPath} from 'node:url'
import {webkit,devices} from 'playwright'
import {sample,pocket} from '../src/cube.js'

// Both synthetic clips are landscape QuickTime tracks with a portrait
// rotation matrix. The HEVC fixture is Main 10, tagged hvc1.
const url=process.env.RUBRIX_URL||new URL('../Rubrix.html',import.meta.url).href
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
      await page.goto(url)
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
  // Safari at 50% page zoom reports twice the screen width. Controls must keep
  // their size on the screen, in the single column phone layout.
  await Promise.all([[804,1400],[1748,700]].map(async([width,height])=>{
    const page=await browser.newPage({viewport:{width,height},screen:{width:402,height:874},deviceScaleFactor:1.5,isMobile:true,hasTouch:true})
    await page.goto(url)
    await page.click('#demo')
    await page.waitForSelector('#count',{timeout:15000})
    const column=width<height
    const next=await page.locator('#next').boundingBox()
    assert.ok(next.height>=2*(column?54:44),'zoomed button is '+next.height)
    const stage=await page.locator('.stage').boundingBox()
    assert.equal(stage.y+stage.height<next.y,column)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.close()
  }))
  console.log('Mobile WebKit at 50% page zoom passed')
}finally{await browser.close()}
