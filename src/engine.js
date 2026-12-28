import {moves,solved,run,apply,parse,isSolved} from './cube.js'
export async function createEngine(buffer){
  const {instance:{exports:e}}=await WebAssembly.instantiate(buffer,{env:{abort(){throw Error('Solver error')}}})
  const memory=new Uint8Array(e.memory.buffer)
  moves.forEach((m,i)=>memory.set(parse(apply(solved,m)),e.input()+40*i))
  e.init()
  return state=>{
    const pieces=parse(state)
    if(!pieces)throw Error('Invalid cube')
    new Uint8Array(e.memory.buffer).set(pieces,e.input()+720)
    const count=state.length===24?e.solvePocket():e.solve()
    if(count<0)throw Error('No solution found')
    const list=Array.from(new Uint8Array(e.memory.buffer,e.output(),count),i=>moves[i])
    const result=[]
    for(const m of list){
      if(result.at(-1)?.[0]===m[0]){
        const turns=(moves.indexOf(result.pop())%3+moves.indexOf(m)%3+2)%4
        if(turns)result.push(m[0]+['','','2',"'"][turns])
      }else result.push(m)
    }
    if(!isSolved(run(state,result)))throw Error('Solution verification failed')
    return result
  }
}
