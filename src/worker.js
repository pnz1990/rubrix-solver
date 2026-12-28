import url from './solver.wasm?url&inline'
import {createEngine} from './engine.js'
let engine
onmessage=async({data:{state,id}})=>{
  try{
    engine??=fetch(url).then(r=>r.arrayBuffer()).then(createEngine)
    const solve=await engine
    postMessage({id,list:solve(state)})
  }catch(e){postMessage({id,error:e.message})}
}
