import {ease,paper} from './brush.mjs'
import {waves,seaFloor,haze,trailProgress,paintTrail} from './tide.mjs'
import {headings,writtenAt,sparkAt} from './page.mjs'
import {fitStory} from './layout.mjs'
import {paperClock,inView,gathering,stamps} from './mural.mjs'
import {paintRelations} from './story-paper.mjs'
import {surfaceContext} from './surface.mjs'

// Temporary surfaces belong to one moving projection, never to saved
// records, the stationary artwork or an export. One unit is a paper unit.
export function motionPaper(plan,art,density,make){
 const {width:W,height:H,all,parts,trails}=plan
 const sheets=[],fixed=new Set(),waiting=new Set(),changing=new Set(),added=new Set()
 const boxes=parts.map(info=>({
  info,layout:fitStory(info.story,info.box),
  lastStamp:Math.max(...info.sources.values()),stamped:false
 }))
 const showNumbers=all&&plan.rounds.length>1
 let ground=null,ink=null,trail=0,flat=false,packed=false,previous=-1
 function layer(scale,opaque){
  const w=Math.ceil(W*scale),h=Math.ceil(H*scale)
  const g=surfaceContext(make,w,h,opaque)
  if(!g)return null
  sheets.push(g.canvas)
  g.setTransform(w/W,0,0,h/H,0,0)
  g.lineJoin=g.lineCap='round'
  if(opaque){g.fillStyle=paper;g.fillRect(0,0,W,H)}
  return g
 }
 function dispose(){
  for(const s of sheets)s.width=s.height=1
  sheets.length=0;ground=ink=null;fixed.clear();waiting.clear();trail=0;flat=packed=false;previous=-1
  for(const p of boxes)p.stamped=false
 }
 function backdrop(c,clock,now){
  const progress=ease(-.1,1.83,now)
  if(progress<1){seaFloor(c,plan,clock,progress);return}
  if(!ground){
   ground=layer(Math.min(2.56,density*1.4),true)
   if(!ground)return false
   waves(ground,1,all)
  }
  // A later stroke may start early. Flatten only the finished *prefix*,
  // leaving the other crossings in their original compositing order.
  while(trail<trails.length&&trailProgress(trails[trail],clock)===1){
   paintTrail(ground,all,trails,trails[trail],1);trail++
  }
  if(trail===trails.length&&!flat){haze(ground,plan);flat=true}
  if(now>=plan.minutes)return
  c.drawImage(ground.canvas,0,0,W,H)
  if(!flat){
   for(let i=trail;i<trails.length;i++){
    const m=trails[i]
    if(clock(m.seq)<-.32)continue
    paintTrail(c,all,trails,m,trailProgress(m,clock))
   }
   haze(c,plan)
  }
 }
 function paint(c,now,view){
  if(now<previous)dispose()
  previous=now
  const clock=paperClock(plan,now)
  if(!ink)ink=layer(Math.min(3.2,density*2.14),false)
  if(!ink||ink.isContextLost?.()||ground?.isContextLost?.())return false
  if(packed){c.drawImage(ink.canvas,0,0,W,H);return true}
  c.save()
  c.lineCap=c.lineJoin='round'
  if(backdrop(c,clock,now)===false){c.restore();return false}
  const complete=now>=plan.minutes
  const base=complete?ground:c
  paintRelations(base,plan,clock)
  gathering(base,art,plan,clock,complete?plan.minutes+9:now)
  changing.clear()
  for(const item of boxes){
   const {info,layout,lastStamp}=item
   const {box,story}=info
   if(clock(story.seq)<=0)continue
   added.clear()
   for(const note of story.notes){
    if(fixed.has(note))continue
    const age=clock(note.key)
    if(age<0)continue
    const echoAge=clock(note.latest.seq)
    // Only the small spark moves when a different round returns to a word.
    // Do not put a partially drawn spark into the persistent layer.
    if(echoAge<0&&waiting.has(note))continue
    if(age<writtenAt||echoAge>=0&&echoAge<sparkAt)changing.add(note)
    else added.add(note)
   }
   if(added.size){
    headings(ink,art,box,story,clock,null,null,{only:added,layout,waiting})
    for(const note of added){
     if(clock(note.latest.seq)<0)waiting.add(note)
     else{waiting.delete(note);fixed.add(note)}
    }
   }
   if(showNumbers&&!item.stamped&&clock(lastStamp)>=1.32){
    stamps(ink,info,clock);item.stamped=true
   }
  }
  if(complete){
   // Multiply is symmetric. Flatten onto the larger ink sheet so panning
   // keeps the small lettering and needs just one blit. The stationary
   // detail and the exported poster always use the original brush passes.
   ink.save();ink.globalCompositeOperation='multiply'
   ink.drawImage(ground.canvas,0,0,W,H)
   ink.restore()
   ground.canvas.width=ground.canvas.height=1
   ground=null;packed=true
   c.drawImage(ink.canvas,0,0,W,H)
   c.restore()
   return true
  }
  c.save();c.globalCompositeOperation='multiply'
  c.drawImage(ink.canvas,0,0,W,H)
  c.restore()
  for(const {info,layout,stamped} of boxes){
   const {box,story,outer}=info
   if(!inView(outer,view)||clock(story.seq)<=0)continue
   if(story.notes.some(note=>changing.has(note)))headings(c,art,box,story,clock,null,null,{only:changing,layout,waiting})
   if(showNumbers&&!stamped)stamps(c,info,clock)
  }
  c.restore()
  return true
 }
 return {paint,dispose}
}
