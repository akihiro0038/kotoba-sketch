import {pen,disc,clamp,ease,lettering,swipe,spark,paper,black,measure} from './brush.mjs'
import {storyline} from './storyline.mjs'
import {shortLabel} from './relations.mjs'
const colors={
 diverge:['#e07b18','#ffdb67'],converge:['#00837c','#82e4cc'],contrast:['#ac4970','#ffc3bc'],
 return:['#28739c','#a4dcea'],reply:['#087875','#96e3d1'],offer:['#b7601b','#ffe29a']
}
function head(c,pts,at,ink,u,start=false){
 const [x,y]=pts[at],next=pts[start?at+2:at-2]
 if(!next)return
 c.save();c.translate(x,y);c.rotate(Math.atan2(y-next[1],x-next[0]))
 pen(c,[[-9*u,5*u],[0,0],[-10*u,-6*u]],ink,2.9*u)
 c.restore()
}
const label={diverge:'ほかにも',converge:'あわせて',contrast:'一方で',return:'再び',reply:'それなら',offer:'私も'}
export function paintRelations(c,plan,clock,hover=null){
 if(plan._picked!==hover||!plan._links){
  plan._picked=hover;plan._links=storyline(plan,hover)
 }
 for(const {edge,paths,lit,when,scale:u,compact,tag,joint,from} of plan._links){
  const born=clock(when),t=ease(.08,.97,born)
  if(!t)continue
  const [ink,tint]=colors[edge.kind]||colors.reply
  const pulse=born>0&&born<1.75?Math.sin(Math.PI*born/1.75):0
  const focus=lit?1:pulse
  c.save()
  c.lineCap=c.lineJoin='round'
  const weight=clamp(u,.63,1.2)
  for(const [j,p] of paths.entries()){
   const branching=edge.kind==='diverge'||edge.kind==='converge'
   const front=branching?j<from.length:false
   const shown=branching?front?clamp(t*1.92):clamp(t*1.68-.68):t
   if(!shown)continue
   // Different line profiles carry the meaning even in monochrome.
   const bold=compact?.82:lit?.88:plan.parts.length>14?.22:.46
   pen(c,p,tint,(8+focus*5)*weight,shown,bold*.68)
   if(!compact&&edge.kind==='contrast')c.setLineDash([6.2*weight,6.2*weight])
   else if(!compact&&edge.kind==='return')c.setLineDash([2*weight,7*weight])
   pen(c,p,ink,(2.32+focus)*weight,shown,Math.min(.97,bold+.3*focus))
   c.setLineDash([])
   if(!j||front)disc(c,...p[0],(2.7+focus)*weight,ink)
   if(!front&&shown>.98)head(c,p,28,ink,weight)
   if(edge.kind==='contrast')head(c,p,0,ink,weight,true)
   if(shown<1)disc(c,...p[Math.floor(28*shown)],4*weight,ink)
  }
  if(paths.length>1)disc(c,joint.x,joint.y,4.6*weight*t,ink)
  if(tag&&t>.38){
   const word=label[edge.kind]||shortLabel[edge.kind]
   const size=clamp(21.5*u,19.5,26),w=Math.min(tag.w*.94,measure(word)*size)
   c.save();c.translate(tag.x,tag.y);c.rotate(-.086)
   const k=ease(.38,.87,t)
   pen(c,[[-w*.53,0],[w*.53,0]],paper,size*1.07,k,.98)
   swipe(c,-w*.56,size*.15,w*1.09,size*.76,tint,k,when)
   lettering(c,word,0,0,size,{ink:black,width:w,align:'center',bold:.063,t:k})
   if(focus>.4)spark(c,w*.5,-6,13*weight,focus,ink)
   c.restore()
  }
  c.restore()
 }
}
