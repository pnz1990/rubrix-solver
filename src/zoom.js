// Safari remembers a page zoom per site and has a desktop site option. Either
// one lays a phone out wider than its screen, which selects the desktop layout
// and shrinks every button. Scale the page back to the size of the screen.
const root=document.documentElement
const breakpoints=[]
function collect(rules){
  for(const rule of rules){
    if(rule.media&&/\d+px/.test(rule.media.mediaText))breakpoints.push([rule.media,rule.media.mediaText])
  }
}
for(const sheet of document.styleSheets){
  // Styles added by an extension may be unreadable.
  try{collect(sheet.cssRules)}catch{}
}
let last,scale=1
function fit(){
  if(innerWidth===last)return
  last=innerWidth
  const {width,height}=screen
  const phone=matchMedia('(pointer:coarse)').matches&&Math.min(width,height)<500
  // iOS always reports the portrait screen size.
  const across=innerWidth>innerHeight?Math.max(width,height):Math.min(width,height)
  root.style.zoom=''
  const ratio=root.clientWidth/across
  const next=phone&&ratio>1.05?ratio:1
  if(next!==1)root.style.zoom=next
  if(next===scale)return
  scale=next
  for(const [media,text] of breakpoints){
    media.mediaText=text.replace(/([\d.]+)px/g,(_,n)=>n*scale+'px')
  }
}
fit()
addEventListener('resize',fit)
export const pageScale=()=>scale
