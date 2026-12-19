// A shared sheet is re-composed from the individual statements. Grouping
// happens before layout; no recorded page is shrunk into a screenshot tile.
import {paintRelations} from './story-paper.mjs'
import {combine,posterStories} from './collection.mjs'
import {headings} from './page.mjs'
import {compose} from './composition.mjs'
import {journeys,floorPasses,roundHeart,finaleHeart,colorFor,rush} from './tide.mjs'
import {black,paper,pen,disc,lettering,clamp,mix,ease,spark} from './brush.mjs'
export {colorFor}
const {min,max,round,abs,ceil}=Math
export function muralPlan(rounds,{single=false,theme}={}){
 const result=combine(rounds,{theme}),blocks=posterStories(result.stories)
 const plan=compose(blocks,{all:!single,overall:result.context.overall,rounds,table:single?rounds[0]?.table||[]:[]})
 // A statement repeated across rounds is still a distinct ink arrival.
 const roundOf=new Map(),when=new Map()
 const minutes=6.3+min(13,Math.sqrt(result.count)*.86+Math.sqrt(rounds.length)*.68)
 const ramp=minutes-4.3
 let seq=0
 for(const [index,r] of rounds.entries()){
  for(const [i] of r.entries.entries()){
   roundOf.set(++seq,index+1)
   when.set(seq,.35+ramp*(.62*(seq-1)/max(1,result.count)+.38*(index+i/r.entries.length)/max(1,rounds.length)))
  }
 }
 plan.roundOf=roundOf
 plan.trails=journeys(plan)
 for(const p of plan.parts){
  p.rank=(when.get(p.story.seq)||.35)/minutes
  p.sources=new Map()
  for(const n of p.story.notes)for(const k of n.seqs){
   const r=roundOf.get(k)
   if(!p.sources.has(r))p.sources.set(r,k)
  }
 }
 return {...result,...plan,minutes,when,company:company(rounds)}
}
// Take one seat per table before adding another, so one crowded table
// cannot replace every other table in the closing illustration.
function company(rounds){
 const parties=rounds.map(r=>{
  const seated=(r.table||[]).filter(p=>p.face)
  if(seated.length)return seated
  const speaker=r.entries.find(e=>e.figure?.face)
  return speaker?[speaker.figure]:[]
 }).filter(p=>p.length)
 const n=parties.length
 const selection=n<=10?parties:Array.from({length:10},(_,i)=>parties[round(i*(n-1)/9)])
 const cast=[]
 for(let j=0;j<6&&cast.length<10;j++){
  for(const p of selection){
   if(p[j])cast.push(p[j])
   if(cast.length===10)break
  }
 }
 return cast
}
export const muralTime=plan=>plan.minutes
export function stamps(c,info,clock){
 const {box:b,story,sources}=info
 const names=story.sources.filter(k=>clock(sources.get(k))>.12)
 if(!names.length)return
 const unit=min(1.1,b.unit),x=b.x+(b.flip?.91:.09)*b.w,y=b.y-4*unit
 const len=names.length
 c.save()
 c.translate(x,y);c.scale(unit,unit);c.rotate(-.125)
 if(len>1){
  const arrived=names.at(-1),age=clock(sources.get(arrived))
  const k=ease(.08,.48,age),color=colorFor(arrived)
  if(age<1.32){
   // Two brushes run from the first and the returning round into one mark.
   const fall=ease(.18,1.32,age)
   c.save()
   c.globalAlpha*=1-fall
   for(const [side,ink] of [[-1,colorFor(names[0])],[1,color]]){
    const angle=side===-1?Math.PI:0
    c.beginPath();c.strokeStyle=ink;c.lineWidth=4.4-2.9*fall
    c.ellipse(0,0,18+59*fall,16+31*fall,0,angle-.49,angle-.49+k*3.31);c.stroke()
   }
   c.restore()
  }
  spark(c,16*min(5,len)+9,-1,18+14*Math.sin(k*Math.PI),k,color,.39)
 }
 if(len<6){
  names.forEach((n,i)=>{
   const progress=ease(.12,.42,clock(sources.get(n)))
   if(!progress)return
   const position=(i-(len-1)*.5)*28
   c.save();c.translate(position,0);c.scale(progress,progress)
   disc(c,0,0,17,paper)
   disc(c,0,0,14.5,colorFor(n))
   lettering(c,String(n),0,0,19.3,{ink:n%8===1?'#252d31':'#fff',align:'center',width:21.5,bold:.083})
   c.restore()
  })
 }else{
  rush(c,[[-65,4],[-5,0],[70,-3]],'#ffc928',26,1,len,.92)
  lettering(c,len+'回の声',0,-1,20.6,{align:'center',width:110,bold:.061})
 }
 c.restore()
}
// During the build-up the center is inhabited by the people at each table.
// Only after the last site's strand arrives does the entire crest appear.
export function gathering(c,art,plan,clock,now){
 const end=plan.minutes
 if(!plan.all){roundHeart(c,art,plan,clock);return}
 const reveal=ease(end-3.18,end-.39,now)
 if(reveal<.46){
  let before=0
  const faces=[]
  for(const r of plan.rounds){
   if(clock(before+1)>.03){
    const table=r.table||[]
    const actor=table.find(p=>p.pose==='raise'||p.pose==='open')||table[0]||r.entries.find(e=>e.figure)?.figure
    if(actor)faces.push(actor)
   }
   before+=r.entries.length
  }
  c.save()
  c.globalAlpha=(1-ease(.024,.46,reveal))*ease(0,.97,now)
  roundHeart(c,art,{...plan,table:faces.slice(-5)},clock)
  c.restore()
 }
 if(reveal>0)finaleHeart(c,art,plan,reveal)
}
export function paperClock(plan,now){
 if(now>=plan.minutes)return ()=>50
 return seq=>{
  if(typeof seq==='string')seq=+seq.split('/')[1]
  return 1.14*(now-(plan.when.get(seq)??0))
 }
}
export function inView(b,view){
 return !view||!(b.x+b.w+50<view.left||b.y+b.h+50<view.top||b.x-50>view.right||b.y-50>view.bottom)
}
// One drawing order for the printer, stills and the incremental projection.
// The iterator always paints into a private sheet if paused between passes.
export function paintMural(c,art,plan,options){
 for(const _ of muralPasses(c,art,plan,options)){}
}
export function* muralPasses(c,art,plan,{now=1e5,view=null,background=true}={}){
 const w=plan.width,h=plan.height,full=now>=plan.minutes
 if(background){c.fillStyle=paper;c.fillRect(0,0,w,h)}
 if(!plan.parts.length)return
 const time=full?plan.minutes+9:now
 const clock=paperClock(plan,now)
 c.save()
 c.lineJoin=c.lineCap='round'
 yield* floorPasses(c,plan,clock,ease(-.1,1.83,time))
 yield
 paintRelations(c,plan,clock)
 gathering(c,art,plan,clock,time)
 yield
 for(const info of plan.parts){
  const {box,story,outer:b}=info
  if(!inView(b,view))continue
  if(clock(story.seq)<=0)continue
  headings(c,art,box,story,clock)
  if(plan.all&&plan.rounds.length>1)stamps(c,info,clock)
  yield
 }
 c.restore()
}
