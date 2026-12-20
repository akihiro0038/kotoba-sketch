import {figureOnly} from './figure.mjs'
const {max,min,abs,hypot}=Math
const mean=a=>a.reduce((s,v)=>s+v,0)/max(1,a.length)
const range=a=>max(...a)-min(...a)
const priority={raise:6,point:5,open:4,think:3,explain:2,lean:1,listen:0}
const value=g=>(priority[g?.pose]??-1)
function common(items){
 const scores=new Map()
 for(const item of items)scores.set(item,(scores.get(item)||0)+1)
 return [...scores].sort((a,b)=>b[1]-a[1])[0]?.[0]
}
function steadier(items,lead){
 if(!lead.face)return null
 const face={...lead.face}
 for(const k of ['hair','shirt','cut','fringe','glasses','beard','jaw','face','brow','eyes']){
  face[k]=common(items.filter(p=>p.face).map(p=>p.face[k]))??face[k]
 }
 return face
}
function usualGesture(gestures){
 // A single uncertain fingertip must not overrule a palm visible for
 // most of the phrase. Use expressiveness only to break a tie.
 const count=new Map()
 for(const g of gestures)count.set(g.pose,(count.get(g.pose)||0)+1)
 const best=gestures.slice().sort((a,b)=>count.get(b.pose)-count.get(a.pose)||value(b)-value(a))[0]
 if(!best)return null
 return {pose:best.pose,side:common(gestures.filter(g=>g.pose===best.pose).map(g=>g.side))}
}
function gestureOf(items){
 const all=items.filter(h=>h.gesture).map(h=>h.gesture)
 if(all.length)return usualGesture(all)
 const sizes=items.map(h=>h.size),vertical=items.map(h=>h.y)
 const delta=mean(sizes)
 if(range(sizes)>.13*delta&&sizes.at(-1)>sizes[0])return {pose:'lean'}
 if(range(vertical)>delta*.13&&abs(vertical.at(-1)-vertical[0])<delta*.09)return {pose:'listen'}
 if(range(items.map(h=>h.roll))>.18)return {pose:'explain'}
 return null
}
// Short-lived spatial correspondence within one utterance only. No name,
// persistent person id, voiceprint or matching across meetings.
function turns(frames){
 const tracks=[]
 for(const {time,heads} of frames){
  const pairs=[]
  for(const track of tracks){
   const last=track.items.at(-1)
   if(time-track.last>580)continue
   for(const p of heads){
    const scale=max(p.size,last.size)
    const cost=hypot(p.x-last.x,p.y-last.y)/scale+.4*abs(p.size-last.size)/scale
    if(cost<.56)pairs.push({p,track,cost})
   }
  }
  const used=new Set()
  for(const {p,track} of pairs.sort((a,b)=>a.cost-b.cost)){
   if(used.has(p)||track.last===time)continue
   used.add(p);track.last=time;track.items.push(p)
  }
  for(const p of heads)if(!used.has(p))tracks.push({items:[p],last:time})
 }
 return tracks.map(({items})=>{
  const mouth=items.map(p=>p.open),stretch=items.map(p=>p.lip)
  const changes=mouth.slice(1).map((n,i)=>abs(n-mouth[i]))
  const motion=mean(changes)+range(mouth)*.34+range(stretch)*.12
  const support=items.length/frames.length
  const score=motion*Math.sqrt(support)*Math.min(1,max(...mouth)/.032)
  const leader=items.filter(p=>p.face&&p.visible).sort((a,b)=>b.open-a.open)[0]
  const gesture=gestureOf(items)
  return {items,score,support,gesture,leader,motion}
 }).sort((a,b)=>b.score-a.score)
}
// Sort visible faces by row, then left to right. In a gallery view two
// people often share almost exactly the same horizontal coordinate.
export function seatOrder(heads){
 const rows=[]
 for(const p of heads.filter(p=>p.visible&&p.face).sort((a,b)=>a.y-b.y)){
  const last=rows.at(-1)
  if(!last||p.y-last[0].y>.80*max(p.size,last[0].size))rows.push([p])
  else last.push(p)
 }
 return rows.flatMap(row=>row.sort((a,b)=>a.x-b.x))
}
export function speaker(frames){
 if(!frames.length)return null
 const list=turns(frames)
 const first=list[0],other=list[1]
 // Talking over one another, an obstructed view, or a held-open mouth are
 // all poor evidence. Keep only the gesture in such a case.
 const sure=first?.items.length>=3&&first.support>=.48&&first.score>.022&&first.leader?.open>.021&&
  first.items.filter(p=>p.visible&&p.face).length>=2&&
  (!other||first.score>other.score*1.65+.003&&
   !(other.items.length>=3&&other.score>.032&&other.support>.35))
 if(!sure){
  const motion=list.map(t=>t.gesture).filter(Boolean).sort((a,b)=>value(b)-value(a))
  const cue=usualGesture(frames.map(f=>f.cue).filter(Boolean))
  const best=motion.find(g=>value(g)>=value({pose:'think'}))||cue||motion[0]
  return best?{pose:best.pose,side:best.side}:null
 }
 const face=steadier(first.items,first.leader)
 const g=first.gesture
 // Only the transient, left-to-right seat is used to accent the live
 // drawing. It is discarded before the statement is stored.
 const seats=seatOrder(frames.find(f=>f.heads.includes(first.leader)).heads)
 return {face,pose:g?.pose,side:g?.side||(first.leader.x>.5?-1:1),
  seat:seats.indexOf(first.leader),seats:seats.length}
}
// The ensemble belongs to the whole table, independent of attribution.
// Prefer a frame in which several participants and their hands are clear.
export function moments(){
 let tail=[],ensemble=[],best=-1
 function push(time,heads,cue=null){
  tail=tail.filter(f=>time-f.time<9200)
  tail.push({time,heads,cue})
  if(tail.length>124)tail.shift()
  const people=seatOrder(heads).slice(0,6)
  if(!people.length||tail.length<2)return false
  const near=turns(tail.filter(f=>time-f.time<1440))
  const poses=[]
  for(const p of people){
   const track=near.find(t=>t.items.at(-1)===p)
   if(!track||track.items.length<2)continue
   const face=steadier(track.items,p)
   const pos=p.gesture||{pose:p.open>.038?'explain':'listen'}
   const figure=figureOnly({face,side:pos.side||(p.x>.5?-1:1),pose:pos.pose,power:p.open>.05?3:1})
   if(figure?.face)poses.push(figure)
  }
  if(!poses.length)return false
  const score=poses.length*35+poses.reduce((n,g)=>n+value(g)+g.power,0)
  if(score<=best)return false
  ensemble=poses;best=score;return true
 }
 function during(now,stats){
  const end=now-1000*(stats.trailing||0)+100
  const start=now-(stats.elapsed||stats.duration||2)*1000-70
  return speaker(tail.filter(f=>f.time>=start&&f.time<=end))
 }
 function clear(){tail=[];ensemble=[];best=-1}
 return {push,during,clear,get ensemble(){return ensemble},get size(){return tail.length}}
}
