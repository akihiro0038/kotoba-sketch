// A projector is read from several metres away. Keep a small working
// area throughout a long round. The poster is the whole record, never
// overwritten by this view. Replaying the same timeline after a correction
// gives exactly the same seat assignments as accepting those turns live.
const slots=6
const capacity=topics=>topics<=3?5:4
const readable=notes=>notes.length<=3||notes.reduce((sum,n)=>sum+Array.from(n.words).length,0)<=68
export function liveView(poster,context){
 const lines=capacity(context.topics.length)
 if(poster.length<=slots&&poster.every(s=>s.notes.length<=lines&&readable(s.notes)&&!(s.notes.length>3&&s.notes.at(-1).role==='offer'))&&poster.length===context.topics.length)return poster
 const places=[],recent=new Map()
 for(const step of context.overall.transitions){
  let i=places.indexOf(step.topic)
  if(i===-1){
   i=places.length
   if(i===slots){
    i=0
    for(let j=1;j<slots;j++)if(recent.get(places[j])<recent.get(places[i]))i=j
   }
   places[i]=step.topic
  }
  recent.set(step.topic,step.through)
 }
 const sets=new Map(places.map(id=>[id,{byKey:new Map()}]))
 for(const block of poster){
  const set=sets.get(block.id)
  if(!set)continue
  set.story??=block
  for(const note of block.notes)set.byKey.set(note.key,note)
 }
 // An identical remark can follow a different problem later. Look up the
 // latest occurrence rather than the first time its wording was used.
 const replies=new Map()
 for(const step of context.overall.timeline){
  if(sets.has(step.topic))replies.set(step.fact,step.replyTo)
 }
 return places.map(id=>{
  const {story,byKey}=sets.get(id)
  const order=[...byKey.values()].sort((a,b)=>b.latest.seq-a.latest.seq)
  const chosen=new Set()
  let head=order[0]
  while(head&&!chosen.has(head)&&chosen.size<lines){
   chosen.add(head)
   head=byKey.get(replies.get(head.key))
  }
  // Keep the last concern next to its proposal and any offer. If the
  // concern is new, a previous thought in the same branch gives context.
  const answered=order[0].role==='offer'&&chosen.size>=3
  for(const note of order){
   if(answered||chosen.size===lines)break
   if(!chosen.has(note)&&readable([...chosen,note]))chosen.add(note)
  }
  const notes=[...chosen].sort((a,b)=>a.latest.seq-b.latest.seq).map(note=>({
   ...note,replyTo:replies.get(note.key),active:note.latest.seq===context.overall.counts.entries
  }))
  return {...story,key:'live/'+id,seq:notes[0].key,image:notes[0].image,continued:false,notes}
 })
}
