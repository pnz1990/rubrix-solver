import {strict as assert} from 'node:assert'
import {fileURLToPath} from 'node:url'
import {webkit,chromium,devices} from 'playwright'
import {isSolved,run} from '../src/cube.js'

// Clips 2–6 show one scramble in different poses and surroundings.
// Clips 1 and 7 each have their own scramble.
// Compare all stickers up to rigid rotation, never a face reflection.
function poses(state){
  const states=new Set([state])
  for(const s of states){
    states.add(run(s,['U',"D'"]))
    states.add(run(s,['R',"L'"]))
  }
  assert.equal(states.size,24)
  return states
}
const first=poses('524513150000423332251144')
const second=poses('321204430122105415433550')
const seventh=poses('523150544324100512234031')
const url=process.env.RUBRIX_URL||new URL('../Rubrix.html',import.meta.url).href
const browser=process.env.BROWSER==='chromium'
  ?await chromium.launch({args:['--enable-unsafe-swiftshader']})
  :await webkit.launch({executablePath:process.env.WEBKIT_PATH})
try{
  const page=await browser.newPage(devices['iPhone 14'])
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  const recordings=[['',first],[2,second],[3,second],[4,second],[5,second],[6,second],[7,seventh]]
  for(const [suffix,expected] of recordings){
    const name='rubrix'+suffix+'.mp4'
    assert.equal(await page.locator('.size-picker').count(),0)
    await page.setInputFiles('#file',fileURLToPath(new URL('./fixtures/'+name,import.meta.url)))
    await page.waitForSelector('#count,#incomplete:visible,#recovery:visible',{timeout:90000})
    assert.ok(await page.isVisible('#count'),name+' did not reach playback')
    const {state,list}=await page.evaluate(()=>JSON.parse(localStorage['rubrix.history.1'])[0])
    assert.equal(await page.locator('.viewport').getAttribute('data-size'),'2')
    assert.ok(expected.has(state),name+' reconstructed the wrong stickers '+state)
    assert.ok(isSolved(run(state,list)),name+' moves failed')
    console.log(name+' matched all 24 stickers and solved in '+list.length+' moves')
    await page.click('#new')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
