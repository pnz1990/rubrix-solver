// Each sticker has a position and outward normal. Rows run top to bottom
// when looking directly at the face, with the green face below U and above D.
export const scanOrder=[2,1,5,4,0,3]
export const faces = 'URFDLB'
export const names = ['Top','Right','Front','Bottom','Left','Back']
export const colors = ['White','Red','Green','Yellow','Orange','Blue']
export const palette = ['#fafbfd','#f62d40','#06c578','#ffda17','#ff7215','#196bf5']
export const solved = Array.from({length:54},(_,i)=>Math.floor(i/9)).join('')
export const moves = [...faces].flatMap(f=>[f,f+'2',f+"'"])
export const normals = [[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]]
export const stickers = Array.from({length:54},(_,i)=>{
  const f = Math.floor(i/9), x=i%3-1, y=1-Math.floor(i%9/3)
  return {p:[[x,1,-y],[1,y,-x],[x,y,1],[x,-1,y],[-1,y,x],[-x,y,-1]][f], n:normals[f]}
})
function turn(v,[x,y,z]){
  const [a,b,c]=v, d=a*x+b*y+c*z
  return [x*d+z*b-y*c,y*d+x*c-z*a,z*d+y*a-x*b]
}
const perms=moves.map((_,m)=>{
  const axis=normals[Math.floor(m/3)], order=[]
  stickers.forEach(({p,n},i)=>{
    if (p.some((v,k)=>v*axis[k]===1)){
      for(let t=0;t<=m%3;t++){p=turn(p,axis);n=turn(n,axis)}
    }
    order[stickers.findIndex(s=>String(s.p)===String(p)&&String(s.n)===String(n))]=i
  })
  return order
})
// The 24 stickers on corner pieces obey the same face permutations on either cube.
export const cornerIndices = stickers.flatMap(({p},i)=>p.includes(0)?[]:[i])
export const pocket = state=>cornerIndices.map(i=>state[i]).join('')
const pocketPerms=perms.map(order=>cornerIndices.map(i=>cornerIndices.indexOf(order[i])))
export const sizeOf=state=>state.length===24?2:3
export const splitFaces=state=>state.match(state.length===24?/.{4}/g:/.{9}/g)
export const isSolved=state=>state.length===24
  ? splitFaces(state).every(face=>face===face[0].repeat(4))
  : state===solved
export function apply(state,move){
  const table=state.length===24?pocketPerms:perms
  return table[moves.indexOf(move)].map(i=>state[i]).join('')
}
export function run(state,list){return list.reduce(apply,state)}
export function inverse(move){return move.endsWith('2')?move:move.endsWith("'")?move[0]:move+"'"}
const cornerFaces = ['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB']
const edgeFaces = ['UR','UF','UL','UB','DR','DF','DL','DB','FR','FL','BL','BR']
function pieceIndices(str){
  const dirs=[...str].map(c=>faces.indexOf(c))
  const point=[0,1,2].map(k=>dirs.reduce((sum,i)=>sum+normals[i][k],0))
  return dirs.map(f=>stickers.findIndex(s=>s.n===normals[f]&&String(s.p)===String(point)))
}
const corners=cornerFaces.map(pieceIndices),edges=edgeFaces.map(pieceIndices)
function decode(indices,values,state){
  const perm=[], ori=[]
  for(const piece of indices){
    let key=piece.map(i=>faces[state[i]]).join('')
    let id=values.indexOf(key),o=0
    while(id<0 && ++o<key.length){
      key=key.slice(1)+key[0]
      id=values.indexOf(key)
    }
    if(id<0 || perm.includes(id)) return null
    perm.push(id)
    ori.push(o)
  }
  return [perm,ori]
}
function parity(p){
  let n=0
  for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)if(p[j]>p[i])n++
  return n%2
}
export const pocketCorners=corners.map(piece=>piece.map(i=>cornerIndices.indexOf(i)))
function parsePocket(state){
  // There are no centers. Name colors relative to the fixed down-back-left
  // corner so U, R and F alone can solve the remaining seven corners.
  const labels=[]
  for(const [k,index] of pocketCorners[6].entries()){
    const color=Number(state[index]), face=faces.indexOf('DBL'[k])
    if(labels[color]!==undefined)return null
    labels[color]=face
    labels[(color+3)%6]=(face+3)%6
  }
  const c=decode(pocketCorners,cornerFaces,[...state].map(v=>labels[v]))
  if(!c || c[1].reduce((a,b)=>a+b)%3)return null
  return [...c[0],...c[1]]
}
export function parse(state){
  if(/^[0-5]{24}$/.test(state))return parsePocket(state)
  if(!/^[0-5]{54}$/.test(state) || colors.some((_,i)=>Number(state[i*9+4])!==i))return null
  const e=decode(edges,edgeFaces,state)
  if(!e || e[1].reduce((a,b)=>a+b)%2)return null
  const c=decode(corners,cornerFaces,state)
  if(!c || c[1].reduce((a,b)=>a+b)%3 || parity(e[0])!==parity(c[0]))return null
  return [...c[0],...c[1],...e[0],...e[1]]
}
export function rotate(face){return (face.length===4?[2,0,3,1]:[6,3,0,7,4,1,8,5,2]).map(i=>face[i]).join('')}
export function orient(state){
  if(parse(state))return [state]
  const parts=splitFaces(state)
  const matches=[]
  function search(f,seq){
    if(matches.length>1)return
    if(f===6){if(parse(seq))matches.push(seq);return}
    let face=parts[f]
    for(let i=0;i<4;i++){
      search(f+1,seq+face)
      face=rotate(face)
      if(face===parts[f])break
    }
  }
  search(0,'')
  return matches
}
export const sample = run(solved,"B2 R U F' B F' R U2 F' U' D R2 D2".split(' '))

// Legacy solves numbered U and D with the front edge on the wrong side.
// Reflect their stored rows once so playback preserves the physical cube.
export function upgradeState(state){
  const parts=splitFaces(state),n=sizeOf(state)
  for(const f of [0,3]){
    const rows=Array.from({length:n},(_,i)=>parts[f].slice(n*i,n*(i+1)))
    parts[f]=rows.reverse().join('')
  }
  return parts.join('')
}
