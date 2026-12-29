import {stickers,cornerIndices,colors,names,faces,inverse} from './cube.js'

// The same physical piece always has the same set of colors. The order
// of its stickers within a slot tells us whether it is oriented correctly.
function slots(small){
  const groups=new Map()
  stickers.forEach(({p},i)=>{
    if(p.filter(Boolean).length<2)return
    const index=small?cornerIndices.indexOf(i):i
    if(index<0)return
    if(!groups.has(String(p)))groups.set(String(p),[])
    groups.get(String(p)).push(index)
  })
  return [...groups.values()].map(indices=>{
    const sides=indices.map(i=>Math.floor(i/(small?4:9)))
    return {sides,index:face=>indices[sides.indexOf(face)]%(small?4:9),
      read:state=>indices.map(i=>state[i]).join('')}
  })
}
const layouts=[slots(false),slots(true)]
const key=s=>[...s].sort().join('')
export function lesson(states,moves,i){
  const layout=layouts[Number(states[0].length===24)]
  const next=faces.indexOf(moves[i+1]?.[0])
  const goal=states.at(-1)
  const changes=[]
  for(const to of layout){
    const after=to.read(states[i+1])
    if(after===to.read(states[i]))continue
    const from=layout.find(slot=>key(slot.read(states[i]))===key(after))
    const solved=after===to.read(goal)
    const stays=solved&&states.slice(i+2).every(s=>to.read(s)===after)
    const enters=to.sides.includes(next)&&!from.sides.includes(next)
    const exits=!to.sides.includes(next)&&from.sides.includes(next)
    const home=layout.find(slot=>key(slot.read(goal))===key(after))
    const finishes=enters&&home.read(states[i+2])===home.read(goal)
    const score=stays?6:finishes?5:enters?4:solved?3:exits?2:1
    changes.push({to,from,after,score})
  }
  const {to,from,after,score}=changes.sort((a,b)=>b.score-a.score)[0]
  const face=faces.indexOf(moves[i][0])
  const kind=after.length===2?'edge':'corner'
  const namesOfColors=[...after].map(c=>colors[c].toLowerCase())
  const piece=namesOfColors.slice(0,-1).join(', ')+' and '+namesOfColors.at(-1)+' '+kind
  const side=names[next]?.toLowerCase()
  let why
  if(next<0)why='This last turn lines up the colors. Check all six faces. Is each side just one color?'
  else if(score===6){
    const color=colors[after[0]].toLowerCase()
    const place=names[to.sides[0]].toLowerCase()
    why='This puts the '+kind+' in its home. The '+color+' square will be on the '+place+'. We can leave it there now.'
  }else if(score===5)why='This puts the '+kind+' on the '+side+'. One more turn there will bring it home.'
  else if(score===4&&moves[i+2]===inverse(moves[i]))
    why='First we move the '+kind+' onto the '+side+'. Next we’ll turn that side. Then we’ll undo just the first turn.'
  else if(score===4)why='We need the '+kind+' on the '+side+'. Once it’s there, turning the '+side+' will move it too.'
  else if(score===3)why='The colors on this '+kind+' will match for now. Later we’ll move it away and bring it back.'
  else if(score===2)why='This moves the '+kind+' away from the '+side+'. Now we can turn the '+side+' without moving it.'
  else why='The next turn is on the other side of the cube. It won’t move this '+kind+'.'
  const tip=states[0].length===54
    ?'Find the center squares that match its colors. This '+kind+' belongs where those sides meet.'
    :'Try making a pair. Put two matching squares side by side. Check the other side too. Do those two colors match?'
  return {piece,why,tip,kind,from:from.index(face),to:to.index(face)}
}

export function turnWords(move){
  if(move.endsWith('2'))return 'Turn it halfway around. The top row goes to the bottom.'
  if(move.endsWith("'"))return 'Turn it a quarter turn ↶ so the top row goes to the left.'
  return 'Turn it a quarter turn ↷ so the top row goes to the right.'
}
