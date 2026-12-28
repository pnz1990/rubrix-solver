import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lesson} from '../src/lesson.js'
import {apply,solved,pocket,inverse,moves} from '../src/cube.js'

test('lessons identify a moving piece and its destination on either cube',()=>{
  for(const end of [solved,pocket(solved)]){
    const states=[end]
    for(const m of moves.slice().reverse())states.unshift(apply(states[0],inverse(m)))
    moves.forEach((m,i)=>{
      const text=lesson(states,moves,i)
      assert.match(text,/Watch the .* (corner|edge) go from .* to /)
      assert.doesNotMatch(text,/undefined/)
    })
    assert.match(lesson(states,moves,moves.length-1),/six faces/)
  }
})
