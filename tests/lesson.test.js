import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lesson,turnWords} from '../src/lesson.js'
import {apply,solved,pocket,inverse,moves,faces,sizeOf,splitFaces,rotate} from '../src/cube.js'

test('practice dot follows a physical sticker on every turn for both sizes',()=>{
  for(const end of [solved,pocket(solved)]){
    const states=[end]
    for(const m of moves.slice().reverse())states.unshift(apply(states[0],inverse(m)))
    const count=sizeOf(end)**2
    moves.forEach((m,i)=>{
      const step=lesson(states,moves,i)
      assert.match(step.piece,/corner|edge/)
      assert.doesNotMatch(step.why,/undefined/)
      const face=faces.indexOf(m[0])
      let labels='012345678'.slice(0,count)
      for(let j=0;j<(m.endsWith('2')?2:m.endsWith("'")?3:1);j++)labels=rotate(labels)
      assert.equal(labels[step.to],String(step.from))
      assert.notEqual(step.from,step.to)
      assert.equal(splitFaces(states[i])[face][step.from],splitFaces(states[i+1])[face][step.to])
      assert.match(turnWords(m),m.endsWith('2')?/halfway/:m.endsWith("'")?/left/:/right/)
    })
    assert.match(lesson(states,moves,moves.length-1).why,/six faces/)
  }
})
