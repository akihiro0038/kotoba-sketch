import {movingType} from './moving-type.mjs'
import {marks,black,sea,orange,pencil,disc,pen,curve,texture,swipe,underline,arrow,spark,speech,bulb,check,lettering,clamp,mix,ease,measure} from './brush.mjs'
import {drawScene,detail,motif} from './art.mjs'
import {paintRelations} from './story-paper.mjs'
import {storyline} from './storyline.mjs'
import {fitStory} from './layout.mjs'
import {surfaceContext} from './surface.mjs'
import {compose,interpolatePlan} from './composition.mjs'
import {journeys,seaFloor,roundHeart} from './tide.mjs'
import {paintPerson} from './portrait.mjs'
import {describe,maxStories} from './journal.mjs'
const {min,max,round}=Math
const finished=()=>10,empty=[]
// Last underline at 1.67, last repeated-phrase sparkle at .54.
export const writtenAt=1.7,sparkAt=.55
function echo(c,x,y,t){
 if(t<=0)return
 spark(c,x,y,18,t,orange,.65)
}
// A recurring phrase has its own arrival cue. The projector can replay
// this mark on an existing line without re-lettering the line itself.
function headEcho(c,note,p,elapsed){
 if(note.seqs.length===1&&!note.latest.echo)return
 const w=max(...p.primary.map(measure))*p.font,h=p.font*1.235*p.primary.length
 const time=elapsed(note.latest.echo?'echo/'+note.latest.seq:note.latest.seq)
 echo(c,p.textX+w*.51+2,p.bodyMid-h*.41,ease(.09,.54,time))
}
function lineEcho(c,line,elapsed){
 const {x,y,note,size}=line
 if(note.seqs.length===1&&!note.latest.echo)return
 const s=size/30,time=elapsed(note.latest.echo?'echo/'+note.latest.seq:note.latest.seq)
 echo(c,x-22*s,y-12*s,ease(.05,.48,time))
}
function referenceArt(c,art,note,x,y,w,h,t,angle){
 const refs=note.references
 if(!refs||refs.length===1||w<88)return drawScene(c,art,note.image,x,y,w,h,t,angle)
 // Two distinct names in the same remark share an illustration. They
 // stay one statement in the count and in the transcript.
 const d=w*.265
 drawScene(c,art,refs[0].image,x-d,y-h*.092,w*.515,h*.82,t,0)
 drawScene(c,art,refs[1].image,x+d,y+h*.092,w*.515,h*.82,t,0)
}
function writeHead(c,story,box,p,elapsed,hit,hover,art,label){
 const {index:i}=box
 const style=box.style??i%6
 const {title,notes,image}=story,lead=notes[0]
 const {textX:x,textW:w,titleY:y,titlePx:size,primary,bodyMid,firstW,font:px,bubble,flip}=p
 const begin=elapsed(lead.key)
 const entry=ease(0,.89,begin)
 const header=ease(.04,.61,begin)
 const marked=ease(.51,.89,begin)
 const body=ease(.59,1.49,begin)
 const rule=ease(1.28,1.67,begin)
 const selected=lead.latest.seq===hover||lead.active
 const theta=[-.07,-.081,.034,-.047,-.063,.052][style]
 const headingW=measure(title)*size
 const left=x-headingW/2
 const bar=marks[(i+story.image)%marks.length]
 const actor=lead.figures?.find(f=>f.figure.face)?.figure??lead.figures?.[0]?.figure
 const spin=[-.061,.051,-.053,.092,-.046,.061][style]
 if(p.isActor){
  paintPerson(c,art,actor,p.imageX,p.imageY,p.imageW,p.imageH,entry,flip,spin)
  drawScene(c,art,image,x+(flip?-1:1)*min(w*.43,headingW/2+35),y,60,58,ease(.16,.73,begin),spin)
 }else{
  referenceArt(c,art,lead,p.imageX,p.imageY,p.imageW,p.imageH,entry,spin)
 }
 if(p.hasHeading){
 c.save()
 c.translate(x+(flip?1:-1)*p.inset*.38,y);c.rotate(theta)
 const a=-headingW/2
 if(style===1||style===3||style===5){
  swipe(c,a-6,size*.16,headingW+16,size*.67,bar,marked,i+1)
 }else{
  swipe(c,a-8,size*.28,headingW+18,size*.412,bar,marked,i+1)
 }
 label(c,title,0,0,size,{t:header,bold:.073,align:'center'})
 if(style===1||style===2||style===4)
  spark(c,headingW/2+15,-11,20,marked,style===2?sea:orange,.05)
 if(style===0||style===3||style===5){
  const side=style===5?1:-1
  for(let j=0;j<2;j++)pen(c,[[side*(headingW/2+13+j*8),-5],[side*(headingW/2+20+j*10),-18+j*4]],style===3?sea:orange,4,marked)
 }
 c.restore()
 }
 const midX=x,pw=max(...primary.map(measure))*px
 const height=px*1.235*primary.length
 if(lead.justTitle){
  if(lead.uncertain)label(c,'？',x+headingW*.5+size*.62,y-size*.11,size*.74,{t:body,ink:'#986120',bold:.05,align:'center'})
  hit(lead,0,0,p.width,p.blockH+size);return
 }
 if(bubble) speech(c,midX,bodyMid,min(w,pw+32),min(p.blockH+3,height+23),flip?1:-1,1,i,ease(.4,.97,begin))
 if(selected)swipe(c,midX-pw/2,bodyMid+4,pw,height,'#ffdc77',1,i)
 for(let j=0;j<primary.length;j++){
  const row=primary[j],py=bodyMid+(j-(primary.length-1)/2)*px*1.23
  const ink=lead.kind==='idea'?sea:black
  if(!p.hasHeading&&j===primary.length-1){
   const w=measure(row)*px
   swipe(c,midX-w*.51,py+px*.199,w*1.05,px*.53,bar,rule,i+26)
  }
  label(c,row,midX,py,px,{align:'center',ink,bold:p.hasHeading?.046:.06,t:clamp(body*primary.length-j),width:firstW,tilt:theta*.34})
  if(j===primary.length-1&&lead.kind==='issue'&&!bubble&&p.hasHeading){
   const width=measure(row)*px,k=style===3?.57:.8
   underline(c,midX+width*(.5-k),py+.597*px,width*k,.87,rule,orange,style===2?2:style===5?0:1)
  }
 }
 headEcho(c,lead,p,elapsed)
 if(body>.8){
  hit(lead,midX-w/2,bodyMid-height/2,w,height)
  hit(lead,p.imageX-p.imageW/2,p.imageY-p.imageH/2,p.imageW,p.imageH)
  if(size)hit(lead,left,y-size*.5,headingW,size)
 }
}
function writeIdeas(c,story,box,p,elapsed,hit,hover,art,selection){
 const u=box.index,label=selection?.label||lettering
 for(const [j,line] of p.lines.entries()){
  const {x,y,arr,note,size:px,width}=line
  if(selection?.only&&!selection.only.has(note))continue
  if(selection?.waiting?.has(note)){lineEcho(c,line,elapsed);continue}
  const time=elapsed(note.key)
  if(time<0)continue
  const icon=ease(0,.39,time)
  const words=ease(.218,1.31,time)
  const tail=ease(1.13,1.65,time)
  const scale=px/30
  const prev=j===0?story.notes[0]:p.lines[j-1].note
  const idea=note.kind==='idea',issue=note.kind==='issue'
  const answer=idea&&note.replyTo===prev.key&&prev.kind==='issue'
  const ink=idea?sea:issue?black:pencil
  const bold=idea?.058:.041
  const height=px*(1.25*arr.length-.12)
  const hand=note.role==='offer'
  const person=note.figures?.find(f=>f.figure.face)?.figure||(hand&&note.figures?.[0]?.figure)
  const face=person&&(hand&&x>=46||!p.isActor&&j===0&&x>60&&p.lines.length===1)
  if(line.scene){
   const {x:sx,y:sy,size:z}=line.scene
   const stroke=ease(.06,.89,time)
   referenceArt(c,art,note,sx,sy,z,z,stroke,j%2===0?.061:-.086)
   if(stroke>.74)hit(note,sx-z/2,sy-z/2,z,z)
  }
  if(line.scene?.left){
   // The action vignette takes the place of the bullet.
  }else if(face){
   const unit=hand?clamp(Math.min(x-4,px*1.72),37,62):clamp(x-6,50,73)
   paintPerson(c,art,person,x-unit*.61,y-3,unit,unit,icon,false,-.089)
  }else if(answer&&j===0&&u%3!==2){
   const ax=x-14*scale
   arrow(c,ax-16*scale,y-29*scale,ax-1,y+1,16*scale,scale,icon,orange)
  }else if(idea&&j>0&&u%3===0){
   check(c,x-19*scale,y,scale,icon)
  }else if(idea){
   bulb(c,x-20*scale,y+2*scale,.88*scale,icon)
  }else if(issue){
   label(c,'！',x-18*scale,y,px*1.02,{t:icon,align:'center',ink:orange,bold:.081})
  }else disc(c,x-19*scale,y,icon*3.5*scale,pencil)
  if(note.latest.seq===hover||note.active)swipe(c,x-2,y+height*.5-px*.49,width+3,height,'#ffdc77',1,j)
  for(const [k,text] of arr.entries()){
   const at=y+k*px*1.25
   label(c,text,x,at,px,{ink,t:clamp(words*arr.length-k),bold,width:p.width-x-1,tilt:[-.009,.009,-.016,.006][(j+u)%4]})
   if(k===arr.length-1){
    const len=measure(text)*px
    if(idea&&u%3===1&&j===0)swipe(c,x,at+px*.445,len*.72,px*.24,'#74dcc6',tail,u+6)
    if(issue)underline(c,x+len*.41,at+px*.531,len*.6,scale*.73,tail,orange,1)
    const extra=p.width-(x+len)
    if(!note.uncertain&&!line.scene&&motif(note.words)&&extra>=38*scale)detail(c,note.words,x+len+22*scale,at,scale,tail)
   }
  }
  lineEcho(c,line,elapsed)
  if(words>.59)hit(note,x-30*scale,y-px*.6,width+32*scale,height)
 }
}


const noHit=()=>{}
export function headings(c,art,box,story,clock=finished,areas=null,hover=null,selection=null){
 const {x,y,unit:u}=box
 const p=selection?.layout||fitStory(story,box)
 const hit=!areas?noHit:(n,a,b,w,h)=>areas.push({item:n,key:story.key,topic:story.id,seq:n.latest.seq,cx,cy,angle,x:x+u*a,y:y+u*b,w:w*u,h:h*u})
 c.save()
 const cx=x+box.w*.5,cy=y+box.h*.5,angle=box.rotation||0
 c.translate(cx,cy);c.rotate(angle);c.translate(-box.w*.5,-box.h*.5);c.scale(u,u)
 const lead=story.notes[0]
 if(!selection?.only||selection.only.has(lead)){
  if(selection?.waiting?.has(lead))headEcho(c,lead,p,clock)
  else writeHead(c,story,box,p,clock,hit,hover,art,selection?.label||lettering)
 }
 writeIdeas(c,story,box,p,clock,hit,hover,art,selection)
 c.restore()
}
// A long session may already have hundreds of finished lines when the
// operator asks to see the whole page. Cache only sketches whose box and
// ink have stopped changing. Keep edit targets in the original hit order.
function settledNotes(layer,art,plan,to,clock,hover,letters){
 for(const [i,item] of plan.parts.entries()){
  if(item!==to.parts[i]||layer.hits.has(item))continue
  const {story,box}=item
  if(story.notes.some(n=>clock(n.key)<writtenAt||
   clock(n.latest.echo?'echo/'+n.latest.seq:n.latest.seq)<sparkAt))continue
  const areas=[]
  headings(layer.ctx,art,box,story,clock,areas,hover,letters)
  layer.hits.set(item,areas)
 }
}
// Without connecting arrows the only change on hover is the marker
// under the old and new words. Include nearby ink and clip on pixel edges.
function hoverAreas(plan,from,to){
 if(plan._links?.length||storyline(plan,to).length)return null
 const areas=[]
 for(const {box:b,story} of plan.parts){
  if(!story.notes.some(n=>n.latest.seq===from||n.latest.seq===to))continue
  const pad=8+50*b.unit
  areas.push({left:b.x-pad,top:b.y-pad,right:b.x+b.w+pad,bottom:b.y+b.h+pad})
 }
 return areas.length?areas:null
}
function inAreas({x,y,w,h,unit},areas){
 const pad=10+80*unit
 return areas.some(a=>x+w+pad>a.left&&y+h+pad>a.top&&x-pad<a.right&&y-pad<a.bottom)
}
export function makePage(canvas,art,make=()=>document.createElement('canvas')){
 const screen=canvas.getContext('2d',{alpha:false}),sheet=make()
 const backing=sheet.getContext('2d',{alpha:false})
 const w=1600,h=900
 let width=0,height=0,d=1
 let hits=[],plan,before,to,version='',movedAt=-1,content=null,cast=null
 let letters=null,layer=null,patch=null,idle=null,previous=-Infinity,available=true
 function clearLayer(){
  if(layer)layer.ctx.canvas.width=layer.ctx.canvas.height=1
  if(patch)patch.canvas.width=patch.canvas.height=1
  layer=patch=null
 }
 function invalidate(){clearLayer();idle=null;available=true}
 function dispose(){invalidate();letters?.dispose();letters=null;sheet.width=sheet.height=1}
 function prepareLayer(hover){
  if(!available)return
  const ctx=surfaceContext(make,canvas.width,canvas.height,false)
  if(!ctx){available=false;return}
  layer={ctx,hover,hits:new Map()}
  ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
 }
 function resize(px,py,dpr=1){
  if(width===px&&height===py&&d===dpr&&sheet.width===canvas.width&&canvas.height===sheet.height)return
  invalidate();letters?.dispose();letters=null
  width=px;height=py;d=dpr
  canvas.width=sheet.width=round(width*d)
  canvas.height=sheet.height=round(canvas.width*9/16)
  backing.setTransform(sheet.width/w,0,0,sheet.height/h,0,0)
  texture(backing,w,h)
 }
 function draw(stories,{now=0,times=new Map(),table=empty,hover=null,instant=false,accent=null,overall=null}={}){
  if(width<=0||height<=0)return
  if(now<previous||layer?.ctx.isContextLost?.())invalidate()
  previous=now
  if(stories!==content||table!==cast||overall!==to?.overall){
   invalidate()
   if(canvas.setAttribute)canvas.setAttribute('aria-label',[describe(stories),...(overall?.dialogue?.lines||[]).map(l=>l.text)].join('　'))
   const key=stories.map(s=>s.key).join('|')
   before=plan
   to=compose(stories,{table,overall})
   to.trails=journeys(to)
   movedAt=!before||instant||version===key||!before.parts.length?-1:now
   version=key;content=stories;cast=table
  }
  const transition=instant||movedAt<0?1:ease(0,600,now-movedAt)
  const writing=transition<1||(!instant&&[...times.values()].some(t=>now-t<2000))
  const large=stories.length>maxStories
  if(!large&&letters){letters.dispose();letters=null}
  let areas=null
  if(!writing&&idle&&idle.accent===accent&&idle.instant===instant){
   if(idle.hover===hover)return idle.state
   if(large)areas=hoverAreas(plan,idle.hover,hover)
  }else if(idle||!writing||layer&&layer.hover!==hover)invalidate()
  plan=interpolatePlan(before,to,transition)
  if(transition<1)plan.trails=journeys(plan)
  const age=instant?finished:seq=>times.has(seq)?(now-times.get(seq))*.001:10
  if(areas){
   patch??=surfaceContext(make,canvas.width,canvas.height,true)
   if(!patch||patch.isContextLost?.())areas=null
  }
  const c=areas?patch:screen
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over'
  if(!areas)hits=[]
  c.drawImage(sheet,0,0)
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
  if(!stories.length){
   c.save();c.globalAlpha=.73
   seaFloor(c,plan,age)
   c.restore()
   const center={...plan,town:{x:404,y:360,w:792,h:424}}
   roundHeart(c,art,center,age)
  }else{
   seaFloor(c,plan,age)
   paintRelations(c,plan,age,hover)
   roundHeart(c,art,plan,age,1,instant?null:accent)
   const clock=seq=>age(seq)-(transition<1&&age(seq)<2&&stories.length>1?.12:0)
   if(large&&writing){
    if(available&&!letters)letters=movingType(make,canvas.width)
    letters?.warm()
    if(!layer&&plan.parts.some((item,i)=>item===to.parts[i]))prepareLayer(hover)
    if(layer){
     settledNotes(layer,art,plan,to,clock,hover,letters)
     c.save();c.setTransform(1,0,0,1,0,0)
     c.globalCompositeOperation='multiply'
     c.drawImage(layer.ctx.canvas,0,0);c.restore()
    }
   }
   for(const item of plan.parts){
    if(areas&&!inAreas(item.box,areas))continue
    const fixed=writing&&layer?.hits.get(item)
    if(fixed)hits.push(...fixed)
    else headings(c,art,item.box,item.story,clock,areas?null:hits,hover,writing?letters:null)
   }
  }
  if(areas){
   // Clip the final copy only. Clipping the brush changes its antialiasing.
   screen.setTransform(1,0,0,1,0,0)
   const dx=canvas.width/w,dy=canvas.height/h
   for(const a of areas){
    const x=max(0,Math.floor(a.left*dx)),y=max(0,Math.floor(a.top*dy))
    const sw=min(canvas.width,Math.ceil(a.right*dx))-x
    const sh=min(canvas.height,Math.ceil(a.bottom*dy))-y
    screen.drawImage(c.canvas,x,y,sw,sh,x,y,sw,sh)
   }
  }
  const state={width:w,height:h,boxes:plan.parts.map(p=>p.box),writing}
  if(!writing)idle={hover,instant,accent,state}
  return state
 }
 function pick(x,y){
  const a=x*w/width,b=y*h/height
  return hits.find(zone=>{
   const {angle,cx,cy}=zone
   const dx=a-cx,dy=b-cy
   const sx=cx+Math.cos(angle)*dx+Math.sin(angle)*dy
   const sy=cy-Math.sin(angle)*dx+Math.cos(angle)*dy
   return sx>=zone.x&&sx<=zone.x+zone.w&&sy>=zone.y&&sy<=zone.y+zone.h
  })
 }
 function inTown(x,y){
  if(!plan?.parts.length||!width||!height)return false
  const t=plan.town
  // Keep the playful original position, even on a one-topic page.
  const dx=(x*w/width-t.x)/t.w-.5,dy=(y*h/height-t.y)/t.h-.5
  return dx*dx+dy*dy<=.24
 }
 return {resize,draw,pick,inTown,dispose,invalidate,get hits(){return hits},get width(){return w},get height(){return h}}
}
