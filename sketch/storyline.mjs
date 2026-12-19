import {fitStory} from './layout.mjs'
import {keyKinds} from './relations.mjs'
import {clamp} from './brush.mjs'
const {min,max,hypot,abs,cos,sin}=Math
// The drawing positions never depend on the relationships. Read the real
// coordinates after layout, including the rotations of the paper fragments.
function anchors(plan){
 const map=new Map(),avoid=[]
 const center=plan.town
 avoid.push({x:center.x+center.w*.5,y:center.y+center.h*.46,w:center.w*.94,h:center.h*.92,center:true})
 for(const {story,box:b} of plan.parts){
  const p=fitStory(story,b),cx=b.x+b.w*.5,cy=b.y+b.h*.5
  const theta=b.rotation||0,u=b.unit
  function point(x,y){
   const dx=x*u-b.w*.5,dy=y*u-b.h*.5
   return {x:cx+dx*cos(theta)-dy*sin(theta),y:cy+dx*sin(theta)+dy*cos(theta)}
  }
  function reserve(x,y,w,h){
   // Slightly shrink the exclusion area near the corners of the artwork.
   const area={...point(x,y),w:w*u,h:h*u}
   avoid.push(area)
   return area
  }
  function place(note,area,dot){
   const obj={area,dot,box:b,note}
   for(const seq of note.seqs)map.set(seq,obj)
  }
  const a=reserve(p.imageX,p.imageY,p.imageW*.94,p.imageH*.9)
  const th=p.font*p.primary.length*1.21+(p.bubble?14:1)
  reserve(p.textX,p.bodyMid,p.textW*.97,th)
  if(p.hasHeading)reserve(p.textX,p.titleY,p.textW,p.titlePx*1.16)
  const left=p.flip?p.textX-p.textW/2:p.imageX-p.imageW/2
  place(story.notes[0],a,point(left+4,p.bodyMid+th*.49))
  for(const line of p.lines){
   const {x,y,arr,note,size:px,width,scene}=line
   const t=reserve(x+width/2,y+(arr.length-1)*px*.625,width+9,px*(arr.length*1.23-.09))
   const tile=scene&&reserve(scene.x,scene.y,scene.size*.91,scene.size*.91)
   const x0=min(x-34*px/30,scene?.left?scene.x-scene.size/2-4:x)
   place(note,tile||t,point(x0-1,y))
  }
 }
 return {map,avoid}
}
const middle=pts=>({x:pts.reduce((s,p)=>s+p.x,0)/pts.length,y:pts.reduce((s,p)=>s+p.y,0)/pts.length})
function rim(area,target,extra=3){
 const x=target.x-area.x,y=target.y-area.y
 const scale=1/max(abs(x)/(area.w*.5+extra),abs(y)/(area.h*.5+extra),.01)
 return {x:area.x+x*scale,y:area.y+y*scale}
}
function bezier(a,m,b){
 const points=[]
 for(let i=0;i<=28;i++){
  const t=i/28,v=1-t
  points.push([a.x*v*v+2*m.x*v*t+b.x*t*t,a.y*v*v+2*m.y*v*t+b.y*t*t])
 }
 return points
}
function route(a,b,avoid,pad=1){
 const dx=b.x-a.x,dy=b.y-a.y,d=max(1,hypot(dx,dy)),base=middle([a,b])
 let best,score=Infinity
 // Keep crossings behind the ink. Prefer the empty gutters, never change
 // the initial composition in order to make an edge fit.
 for(const turn of [-.23,.23,-.52,.52,-.81,.81,0]){
  const k=clamp(turn*d,-520,520)
  const p=bezier(a,{x:base.x-dy*k/d,y:base.y+dx*k/d},b)
  let cost=abs(turn)*6
  for(let i=2;i<27;i+=2){
   const [x,y]=p[i]
   if(x<16||y<16||x>1584||y>885)cost+=64
   for(const r of avoid)if(abs(r.x-x)<r.w*.5+pad&&abs(r.y-y)<r.h*.5+pad)cost+=6
  }
  if(cost<score){score=cost;best=p}
 }
 return best
}
function localFork(root,leaves,reverse){
 const a=root.dot,b=middle(leaves.map(l=>l.dot))
 const left=min(a.x,...leaves.map(l=>l.dot.x))
 const scale=min(1.2,root.box.unit)
 const joint={x:max(14,left-19*scale),y:b.y*.55+a.y*.45}
 const paths=[]
 for(const n of [root,...leaves]){
  const z=n.dot
  const side=n===root?1:-1
  const bend={x:joint.x-9*scale,y:z.y-side*3*scale}
  const forward=(n===root)!==reverse
  paths.push(forward?bezier(z,bend,joint):bezier(joint,bend,z))
 }
 return {paths,joint,scale}
}
function pathsFor(edge,from,to,avoid){
 const all=[...from,...to],fork=from.length===1&&to.length>1,join=to.length===1&&from.length>1
 const root=fork?from[0]:to[0],leaves=fork?to:from
 const compact=all.every(n=>n.box===root.box)
 if((fork||join)&&compact)return {...localFork(root,leaves,join),compact}
 const scale=clamp(min(...all.map(n=>n.box.unit)),.61,1.25)
 if(compact){
  const a=from[0].dot,b=to[0].dot
  const p=bezier(a,{x:min(a.x,b.x)-46*scale,y:(a.y+b.y)*.5},b)
  const [x,y]=p[14]
  return {paths:[p],joint:{x,y},scale,compact}
 }
 if(fork||join){
  const avg=middle(leaves.map(n=>n.area)),center=root.area
  const cross=route(rim(center,avg),avg,avoid)
  const [x,y]=cross[9],joint={x,y}
  const paths=all.map(n=>{
   const anchor=rim(n.area,joint)
   return from.includes(n)?route(anchor,joint,avoid):route(joint,anchor,avoid)
  })
  return {paths,joint,scale,compact}
 }
 const left=from[0].area,right=to[0].area
 const p=route(rim(left,right),rim(right,left),avoid)
 const [x,y]=p[14]
 return {paths:[p],joint:{x,y},scale,compact}
}
function freeTag(shape,avoid){
 const {joint,scale,compact}=shape,w=max(82,scale*79),h=max(34,scale*34)
 const choices=[[0,0],[0,-18],[0,21],[-24,0],[25,0],[-47,-8],[41,13]]
 if(compact)choices.unshift([-25,-4],[-14,21])
 const path=shape.paths.at(-1)
 const around=[joint,...[11,17,7,22,4,24].map(k=>({x:path[k][0],y:path[k][1]}))]
 for(const pt of around)for(const [dx,dy] of choices){
  const x=pt.x+dx*scale,y=pt.y+dy*scale
  if(x<w/2+7||x>1593-w/2||y<h/2+6||y>892-h/2)continue
  if(avoid.some(a=>abs(x-a.x)<(w+a.w*(a.center?1.13:1))/2+1&&abs(y-a.y)<(h+a.h*(a.center?1.1:1))/2+1))continue
  const tag={x,y,w,h}
  avoid.push(tag)
  return tag
 }
 return null
}
export function storyline(plan,hover=null){
 const edges=plan.overall?.dialogue?.relations
 if(!edges?.length||!plan.parts.length||plan.parts.length>34)return []
 const {map,avoid}=anchors(plan)
 const choices=[],emphasis=hover!=null
 const maxSeq=plan.overall.counts.entries
 const seen=new Set()
 for(const edge of edges){
  if(!keyKinds.has(edge.kind)&&edge.kind!=='offer'&&!emphasis)continue
  const from=edge.from.map(k=>map.get(k)).filter(Boolean)
  const targets=edge.to.map(k=>map.get(k)).filter(Boolean)
  if(!from.length||!targets.length)continue
  const to=targets.length<=3?targets:[targets[0],targets.at(-2),targets.at(-1)]
  if(edge.kind==='diverge'&&to.length<2||edge.kind==='converge'&&from.length<2)continue
  const all=[...from,...to]
  if(new Set(all).size!==all.length)continue
  const lit=emphasis&&all.some(n=>n.note.latest.seq===hover)
  const when=edge.to.at(-1)
  const weight=({return:1,offer:1,reply:0,diverge:4,contrast:5,converge:5}[edge.kind]||0)+
   (lit?100:0)+2*when/maxSeq+(when===maxSeq?.9:0)
  choices.push({edge,from,to,lit,when,weight})
 }
 const result=[]
 for(const choice of choices.sort((a,b)=>b.weight-a.weight)){
  const {edge,from,to,lit}=choice
  const degree=[...from,...to].filter(n=>seen.has(n)).length
  if(degree>0&&!lit||result.length>=4||edge.kind==='reply'&&!lit)continue
  if(!lit&&edge.kind==='return'&&edge.why!=='named-return')continue
  const shape=pathsFor(edge,from,to,avoid)
  if(!shape.paths.length)continue
  if(edge.kind==='offer'&&shape.compact&&!lit)continue
  for(const n of [...from,...to])seen.add(n)
  const tag=plan.parts.length<14||lit?freeTag(shape,avoid):null
  result.push({...choice,...shape,tag})
 }
 return result
}
