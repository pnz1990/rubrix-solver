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
    return {sides,where:[0,3,2,5,4,1].filter(f=>sides.includes(f)).map(f=>names[f].toLowerCase()).join(' '),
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
    changes.push({to,from,after,score,home})
  }
  const {to,from,after,score,home}=changes.sort((a,b)=>b.score-a.score)[0]
  const piece=[...after].map(c=>colors[c].toLowerCase()).join('–')+(after.length===2?' edge':' corner')
  const path='Watch the '+piece+' go from '+from.where+' to '+to.where+'. '
  if(next<0)return path+'This lines up the last layer. Check all six faces for a single color each.'
  const layer=names[next].toLowerCase()
  if(score===6){
    const sticker=colors[after[0]].toLowerCase(),side=names[to.sides[0]].toLowerCase()
    return path+'With '+sticker+' facing '+side+', it’s solved. Every remaining turn avoids this spot.'
  }
  if(score===5)return path+'That sets up '+moves[i+1]+' to put it in its solved position at '+home.where+'.'
  if(score===4){
    if(moves[i+2]===inverse(moves[i]))return path+'We bring it into the '+layer+' layer, move it with '+moves[i+1]+', then reverse this first turn with '+moves[i+2]+'.'
    if(i===0)return path+'Only pieces in the '+layer+' layer move with '+moves[i+1]+'. This puts it within reach.'
    if(moves[i].endsWith('2'))return path+'A half turn puts it opposite its start, ready for the '+layer+' turn ('+moves[i+1]+').'
    return path+'Now the '+layer+' turn ('+moves[i+1]+') can carry it to '+layout.find(slot=>key(slot.read(states[i+2]))===key(after)).where+'.'
  }
  if(score===3)return path+'Its colors now line up, but a later turn will move it again. Watch how it comes back.'
  if(score===2)return path+'This keeps it out of the '+layer+' layer, so the next turn leaves it alone.'
  return path+'The next turn works on the opposite layer. These two turns can be done in either order.'
}
