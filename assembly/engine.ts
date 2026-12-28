// Two-phase IDA*. Precompute exact distances on pairs of projections.
// Phase 1 orients the pieces and places the four middle edges in their slice.
// Phase 2 permutes the resulting three sets using U/D and side half-turns.
const data = new Uint8Array(19 * 40)
const path = new Uint8Array(32)
const scratch = new Uint8Array(12)
const masks = new Int32Array(495)
const ranks = new Int32Array(4096)
const queue = new Int32Array(2187*495)
const actions = new Int32Array(10)
export function input():usize{return data.dataStart}
export function output():usize{return path.dataStart}

function factorial(n:i32):i32{
  let f=1
  for(let i=2;i<=n;i++) f*=i
  return f
}
function unpack(x:i32,n:i32):void{
  let remaining=255
  for(let i=0;i<n;i++){
    const f=factorial(n-1-i)
    let digit=x/f, available=remaining
    x%=f
    while(digit-->0) available &= available-1
    const value=ctz(available)
    scratch[i]=u8(value)
    remaining ^= 1<<value
  }
}
function encodePermutation(p:Uint8Array,start:i32,n:i32):i32{
  let rank=0, used=0
  for(let i=0;i<n;i++){
    const v=i32(p[start+i])
    rank=rank*(n-i)+v-popcnt(used & ((1<<v)-1))
    used|=1<<v
  }
  return rank
}
class Table {
  size:i32
  stride:i32
  map:Uint16Array
  constructor(count:i32,stride:i32=18){
    this.size=count
    this.stride=stride
    this.map=new Uint16Array(count*stride)
  }
  next(x:i32,m:i32):i32{return unchecked(this.map[x*this.stride+m])}
}
const twist=new Table(2187), flip=new Table(2048), slice=new Table(495)
const cp=new Table(40320,10), ep=new Table(40320,10), sp=new Table(24,10)
const twistDist=new Uint8Array(2187*495), flipDist=new Uint8Array(2048*495)
const cpDist=new Uint8Array(40320*24), epDist=new Uint8Array(40320*24)
function orientation(t:Table,n:i32,base:i32,offset:i32):void{
  for(let x=0;x<t.size;x++){
    let v=x,sum=0
    for(let i=n-2;i>=0;i--){scratch[i]=u8(v%base);sum+=v%base;v/=base}
    scratch[n-1]=u8((base-sum%base)%base)
    for(let m=0;m<18;m++){
      let y=0
      const p=m*40+offset
      for(let i=0;i<n-1;i++) y=y*base+(i32(scratch[data[p+i]])+data[p+n+i])%base
      t.map[x*18+m]=u16(y)
    }
  }
}
function permutation(t:Table,n:i32,offset:i32,subtract:i32):void{
  const temp=new Uint8Array(n)
  for(let x=0;x<t.size;x++){
    unpack(x,n)
    for(let m=0;m<t.stride;m++){
      const p=(t.stride==10?actions[m]:m)*40+offset
      for(let i=0;i<n;i++)temp[i]=scratch[i32(data[p+i])-subtract]
      t.map[x*t.stride+m]=u16(encodePermutation(temp,0,n))
    }
  }
}
function distances(a:Table,b:Table,dist:Uint8Array):void{
  dist.fill(255)
  dist[0]=0
  queue[0]=0
  let end=1
  for(let i=0;i<end;i++){
    const x=queue[i], u=x/b.size, v=x%b.size
    for(let m=0;m<a.stride;m++){
      const y=a.next(u,m)*b.size+b.next(v,m)
      if(dist[y]==255){
        dist[y]=dist[x]+1
        queue[end++]=y
      }
    }
  }
}
export function init():void{
  let idx=0
  for(let i=4095;i>0;i--)if(popcnt(i)==4){masks[idx]=i;ranks[i]=idx++}
  idx=0
  for(let i=0;i<18;i++)if(i%9<3 || i%3==1)actions[idx++]=i
  for(let x=0;x<495;x++)for(let m=0;m<18;m++){
    let mask=0
    for(let i=0;i<12;i++)if(masks[x] & (1<<data[40*m+16+i]))mask|=1<<i
    slice.map[x*18+m]=u16(ranks[mask])
  }
  orientation(twist,8,3,0)
  orientation(flip,12,2,16)
  permutation(cp,8,0,0)
  permutation(ep,8,16,0)
  permutation(sp,4,24,8)
  distances(twist,slice,twistDist)
  distances(flip,slice,flipDist)
  distances(cp,sp,cpDist)
  distances(ep,sp,epDist)
}
function allowed(f:i32,prev:i32):bool{return f!=prev && f+3!=prev}
function first(a:i32,b:i32,c:i32,left:i32,prev:i32,depth:i32):bool{
  if(twistDist[a*495+c]>u8(left) || flipDist[b*495+c]>u8(left))return false
  if(left==0)return true
  for(let m=0;m<18;m++){
    if(!allowed(m/3,prev))continue
    if(first(twist.next(a,m),flip.next(b,m),slice.next(c,m),left-1,m/3,depth+1)){
      path[depth]=u8(m)
      return true
    }
  }
  return false
}
function second(a:i32,b:i32,c:i32,left:i32,prev:i32,depth:i32):bool{
  if(cpDist[a*24+c]>u8(left) || epDist[b*24+c]>u8(left))return false
  if(left==0)return true
  for(let i=0;i<10;i++){
    const m=actions[i]
    if(!allowed(m/3,prev))continue
    if(second(cp.next(a,i),ep.next(b,i),sp.next(c,i),left-1,m/3,depth+1)){
      path[depth]=u8(m)
      return true
    }
  }
  return false
}
const pieces=new Uint8Array(20)
export function solve():i32{
  const start=720
  let a=0,b=0,mask=0
  for(let i=0;i<7;i++)a=a*3+data[start+8+i]
  for(let i=0;i<11;i++)b=b*2+data[start+28+i]
  for(let i=0;i<12;i++)if(data[start+16+i]>=8)mask|=1<<i
  let d=0
  while(d<=12 && !first(a,b,ranks[mask],d,-1,0))d++
  if(d>12)return -1
  for(let i=0;i<20;i++)pieces[i]=data[start+i+(i<8?0:8)]
  for(let j=0;j<d;j++){
    const p=i32(path[j])*40
    for(let i=0;i<8;i++)scratch[i]=pieces[data[p+i]]
    for(let i=0;i<8;i++)pieces[i]=scratch[i]
    for(let i=0;i<12;i++)scratch[i]=pieces[8+data[p+16+i]]
    for(let i=0;i<12;i++)pieces[8+i]=scratch[i]
  }
  for(let i=16;i<20;i++)pieces[i]-=8
  const corner=encodePermutation(pieces,0,8),edge=encodePermutation(pieces,8,8),mid=encodePermutation(pieces,16,4)
  for(let i=0;i<=18;i++)if(second(corner,edge,mid,i,-1,d))return i+d
  return -1
}

// For 2x2, the down-back-left corner is fixed by color normalization.
// The first nine moves are U, R, F and their powers. Prune on the distances
// to solved in the separate permutation and orientation graphs.
const pocketPerm=new Table(40320,9)
const permDepth=new Uint8Array(40320), twistDepth=new Uint8Array(2187)
let pocketReady=false
function pocketDistances(table:Table,depth:Uint8Array):void{
  depth.fill(255)
  depth[0]=0
  queue[0]=0
  let end=1
  for(let i=0;i<end;i++){
    const x=queue[i]
    for(let m=0;m<9;m++){
      const y=table.next(x,m)
      if(depth[y]==255){
        depth[y]=depth[x]+1
        queue[end++]=y
      }
    }
  }
}
function searchPocket(p:i32,o:i32,left:i32,prev:i32,depth:i32):bool{
  if(permDepth[p]>u8(left)||twistDepth[o]>u8(left))return false
  if(left==0)return true
  for(let m=0;m<9;m++){
    if(m/3==prev)continue
    if(searchPocket(pocketPerm.next(p,m),twist.next(o,m),left-1,m/3,depth+1)){
      path[depth]=u8(m)
      return true
    }
  }
  return false
}
export function solvePocket():i32{
  if(!pocketReady){
    permutation(pocketPerm,8,0,0)
    pocketDistances(pocketPerm,permDepth)
    pocketDistances(twist,twistDepth)
    pocketReady=true
  }
  const p=encodePermutation(data,720,8)
  let o=0
  for(let i=0;i<7;i++)o=o*3+data[728+i]
  for(let d=0;d<=11;d++)if(searchPocket(p,o,d,-1,0))return d
  return -1
}
