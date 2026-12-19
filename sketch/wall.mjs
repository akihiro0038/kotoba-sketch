import {motionPaper} from './motion.mjs'
import {frameView,stillFrame} from './frame-cache.mjs'
import {paintMural,muralTime} from './mural.mjs'
import {clamp,mix,ease} from './brush.mjs'

// The first phrase chooses the opening, and a topic revisited by another
// table sets the next viewpoint. End with a single push toward the crest
// before exposing the full width of the paper.
export function tour(plan){
 const {width:W,height:H,town,parts,minutes:end}=plan
 const origin={x:W*.5,y:H*.5,z:1}
 const center=(p,z)=>({x:clamp(p.x+p.w*.5,W/(2*z),W-W/(2*z)),
  y:clamp(p.y+p.h*.5,H/(2*z),H-H/(2*z)),z})
 const start=parts[0]?.outer||town
 const candidates=parts.slice(1).map(p=>{
  const repeats=p.story.notes.reduce((n,b)=>n+b.seqs.length,0)
  const dist=Math.hypot((p.outer.x-start.x)/W,(p.outer.y-start.y)/H)
  const later=[...p.sources.values()].find(k=>plan.roundOf.get(k)!==1)
  const hit=plan.when.get(later??p.story.seq)??.35
  const score=Math.min(4,p.sources.size)*3+Math.min(repeats,7)*.45+dist*3.4-Math.abs(hit/end-.43)*9
  return {hit,score,box:p.outer}
 }).filter(item=>item.hit<end-3.8).sort((a,b)=>b.score-a.score)
 const peak=candidates[0]
 const intro=clamp(1.41+parts.length*.047,1.42,2.14)
 const second=peak?clamp(peak.hit+.4,end*.36,end-.32*end-1.1):end*.42
 const frames=[
  [0,center(start,intro)],
  [1.26,center(start,intro*.975)],
  [second,center(peak?.box||town,peak?Math.min(1.48,intro*.82):1.19)],
  [end-3.31,center(town,1.095)],
  [end-1.67,center(town,clamp(.64*Math.min(W/town.w,H/town.h),1.22,1.5))],
  [end-.13,origin]
 ]
 return now=>{
  for(let i=1;i<frames.length;i++){
   const [from,a]=frames[i-1],[to,b]=frames[i]
   if(now>to)continue
   const f=ease(from,to,now)
   return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),z:mix(a.z,b.z,f)}
  }
  return origin
 }
}

// The wall uses logical paper coordinates at every zoom level. Repaint
// only intersecting sketches, with text at the current device resolution.
function makeSurface(w,h){
 if(typeof document!=='undefined')return document.createElement('canvas')
 if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h)
 return null
}
export function wall(canvas,art,plan,make=makeSurface){
 const ctx=canvas.getContext('2d',{alpha:false})
 let w=0,h=0,fit=1,z=1,x=plan.width/2,y=plan.height/2
 let start=0,end=muralTime(plan),playing=false,target=null,dt=0,dirty=true
 const {width:W,height:H}=plan,viewAt=tour(plan)
 let size,cache=null,whole=null,detail=null
 let motionOK=true,stillOK=true,moving=false,sharpenAt=0,warmAt=0
 const cadence=Math.min(100,800*end/(plan.parts.length+Math.ceil(plan.trails.length/8)+6))
 const maxZoom=plan.parts.reduce((s,{outer:b})=>Math.max(s,W/b.w,H/b.h),Math.max(7,W/242,H/220))
 function cancelDetail(keepReady=false){
  if(!keepReady||!detail?.ready){detail?.dispose();detail=null}
  moving=false;sharpenAt=0
 }
 function dispose(){
  cancelDetail()
  cache?.dispose();cache=null
  whole?.dispose();whole=null
  motionOK=stillOK=true;warmAt=0
 }
 const base=()=>({z:1,x:W/2,y:H/2})
 const set=p=>{x=p.x;y=p.y;z=p.z;dirty=true}
 const get=()=>({x,y,z})
 function resize(width,height,dpr){
  if(w===width&&h===height&&canvas.width===Math.round(w*dpr)&&canvas.height===Math.round(h*dpr))return
  dispose()
  w=width;h=height
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  if(canvas.style)canvas.style.height='100%'
  fit=Math.min(w/W,h/H)
  size={w,h,fit,width:canvas.width,height:canvas.height,dx:canvas.width/w,dy:canvas.height/h}
  limit();dirty=true
 }
 function bounded({x,y,z}){
  const hw=w/(2*fit*z),hh=h/(2*fit*z)
  return {x:hw>W/2?W/2:clamp(x,hw,W-hw),y:hh>H/2?H/2:clamp(y,hh,H-hh),z}
 }
 function limit(){set(bounded(get()))}
 function play(t,instant=false){
  cancelDetail()
  playing=!instant;start=t;target=null;set(base());warmAt=t+120
 }
 function skip(){cancelDetail(true);playing=false;target=null;dirty=true}
 function home(quick=false){
  skip()
  if(quick)set(base())
  else target=base()
 }
 function zoom(amount,px=w/2,py=h/2){
  skip();moving=true
  const prev=z
  z=clamp(z*amount,1,maxZoom)
  x+=(px-w/2)*(1/prev-1/z)/fit;y+=(py-h/2)*(1/prev-1/z)/fit
  limit()
 }
 function drag(dx,dy){
  skip();moving=true;x-=dx/(z*fit);y-=dy/(z*fit);limit()
 }
 function tap(px,py,instant=false){
  if(playing){home(true);return}
  const a=x+(px-w/2)/(z*fit),b=y+(py-h/2)/(z*fit)
  const item=plan.parts.find(({outer:p})=>a>=p.x&&a<=p.x+p.w&&b>=p.y&&b<=p.y+p.h)
  if(!item){home(instant);return}
  const box=item.outer
  const match={x:box.x+box.w/2,y:box.y+box.h/2,z:Math.max(1.05,.889*Math.min(w/box.w,h/box.h)/fit)}
  if(z>=match.z*.925){home(instant);return}
  skip()
  if(instant){set(match);limit()}else target=match
 }
 function prepareWhole(now){
  if(!stillOK||whole?.ready||now<warmAt)return
  whole??=stillFrame(make,art,plan,size,base())
  if(!whole){stillOK=false;return}
  // Preserve the schedule on displays with slower or irregular refresh.
  const passes=Math.min(5,1+Math.floor((now-warmAt)/cadence))
  whole.advance(2,passes)
  warmAt+=cadence*passes
 }
 function paint(at,transient){
  const pos=get(),atHome=z===1&&x===W/2&&y===H/2
  if(at>=end&&atHome){
   cancelDetail()
   if(whole?.show(ctx))return
  }
  if(at>=end&&detail?.matches(pos)&&detail.show(ctx)){cancelDetail(true);return}
  const view=frameView(ctx,plan,size,pos)
  let drawn=false
  if(transient&&motionOK&&plan.parts.length){
   cache??=motionPaper(plan,art,fit*Math.max(size.dx,size.dy),make)
   drawn=cache.paint(ctx,at,view)
   if(!drawn){cache.dispose();cache=null;motionOK=false}
   else if(at>=end&&z>1.6)detail?.preview(ctx,z)
  }
  if(!drawn)paintMural(ctx,art,plan,{now:at,background:false,view})
  ctx.restore()
 }
 // A tap has a known destination, so begin lettering that rectangle on
 // the way there. Free panning waits until the last movement has stopped.
 function prepareDetail(position,budget,passes){
  if(!stillOK)return false
  if(detail&&!detail.matches(position)){detail.dispose();detail=null}
  detail??=stillFrame(make,art,plan,size,position)
  if(!detail){stillOK=false;return false}
  return detail.advance(budget,passes)
 }
 function refine(){
  const done=prepareDetail(get(),6,6)
  if(stillOK&&!done)return true
  if(done&&detail.show(ctx))cancelDetail(true)
  else{cancelDetail();paint(1e5,false)}
  dirty=false
  return false
 }
 function draw(now,force=false){
  const step=Math.min((now-dt)/1000,.12);dt=now
  if(!w||!h)return false
  if(sharpenAt&&now>=sharpenAt)return refine()
  if(!dirty&&!force&&(!playing&&!target||step===0))return !!sharpenAt||playing||!!target
  if(target){
   if(target.z>1&&motionOK)prepareDetail(bounded(target),2.5,2)
   const k=1-Math.exp(-Math.max(.017,step)*9.8)
   set({x:mix(x,target.x,k),y:mix(y,target.y,k),z:mix(z,target.z,k)})
   if(Math.abs(z-target.z)<.0015){set(target);target=null;moving=z>1}
   limit()
  }
  let at=1e5
  if(playing){
   at=Math.max(0,(now-start)*.001)
   set(viewAt(at))
   limit()
   if(at>=end){playing=false;set(base())}
  }
  if(moving){sharpenAt=z>1?now+95:0;moving=false}
  paint(at,playing||!!target||!!sharpenAt)
  if(playing&&motionOK)prepareWhole(now)
  if(!motionOK)sharpenAt=0
  dirty=false
  return playing||!!target||!!sharpenAt
 }
 return {resize,play,skip,home,zoom,drag,tap,draw,dispose,get,get playing(){return playing}}
}
export function wallGestures(canvas,getWall,notify,reduce){
 let moved=false,down,last,pinch=0
 const touches=new Map()
 const local=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
 const span=()=>{const [a,b]=[...touches.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])}
 canvas.addEventListener('pointerdown',e=>{
  if(!getWall()||e.button!==0||touches.size>=2)return
  canvas.setPointerCapture(e.pointerId)
  const p=local(e)
  touches.set(e.pointerId,p)
  if(touches.size===1){moved=false;down=last=p}
  else{moved=true;pinch=span()}
 })
 canvas.addEventListener('pointermove',e=>{
  const scene=getWall()
  if(!scene||!touches.has(e.pointerId))return
  const p=local(e)
  touches.set(e.pointerId,p)
  if(touches.size===2){
   const d=span(),[a,b]=[...touches.values()]
   if(d>6&&pinch>6)scene.zoom(d/pinch,(a[0]+b[0])/2,(a[1]+b[1])/2)
   pinch=d;notify();return
  }
  if(!moved&&Math.hypot(p[0]-down[0],p[1]-down[1])<5)return
  moved=true;scene.drag(p[0]-last[0],p[1]-last[1]);last=p;notify()
 })
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
  if(!touches.has(e.pointerId))return
  touches.delete(e.pointerId)
  if(touches.size){last=[...touches.values()][0];return}
  if(!moved&&type==='pointerup')getWall()?.tap(...down,reduce())
  notify()
 })
 canvas.addEventListener('wheel',e=>{
  const scene=getWall()
  if(!scene)return
  e.preventDefault()
  const factor=e.deltaMode===1?16:e.deltaMode===2?400:1
  scene.zoom(Math.exp(clamp(-e.deltaY*factor*(e.ctrlKey?.009:.0018),-.69,.69)),...local(e));notify()
 },{passive:false})
}
