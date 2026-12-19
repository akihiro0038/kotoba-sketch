import {muralPasses} from './mural.mjs'
import {surfaceContext} from './surface.mjs'
import {paper} from './brush.mjs'

// The projector and the background copy use identical transforms, including
// letterboxing and non-integer device pixel ratios.
export function frameView(c,plan,size,position){
 const {width:W,height:H}=plan,{w,h,dx,dy,fit}=size
 const {x,y,z}=position,k=z*fit
 c.setTransform(1,0,0,1,0,0)
 const mat=w/h<1.3&&k*H<h
 c.fillStyle=mat?'#f5f0e5':paper;c.fillRect(0,0,c.canvas.width,c.canvas.height)
 c.setTransform(k*dx,0,0,k*dy,(w*.5-x*k)*dx,(h*.5-y*k)*dy)
 if(mat){
  c.save()
  c.shadowColor='#5b45271a';c.shadowBlur=24*dx;c.shadowOffsetY=7*dy
  c.fillStyle=paper;c.fillRect(0,0,W,H);c.restore()
 }
 c.save();c.beginPath();c.rect(0,0,W,H);c.clip()
 return {left:x-.5*w/k,right:x+.5*w/k,top:y-.5*h/k,bottom:y+.5*h/k}
}

// A completed frame is never shown partially. Preparing it in short passes
// leaves time for the camera, the moving pen and pointer events.
export function stillFrame(make,art,plan,size,position){
 const c=surfaceContext(make,size.width,size.height,true)
 if(!c)return null
 const view=frameView(c,plan,size,position)
 const steps=muralPasses(c,art,plan,{background:false,view})
 let ready=false
 function advance(ms,limit){
  const until=performance.now()+ms
  for(let i=0;!ready&&i<limit;i++){
   ready=steps.next().done
   if(ready)c.restore()
   if(performance.now()>=until)break
  }
  return ready
 }
 function show(dst){
  if(!ready||c.isContextLost?.())return false
  dst.setTransform(1,0,0,1,0,0)
  dst.drawImage(c.canvas,0,0)
  return true
 }
 function matches({x,y,z}){
  return position.x===x&&position.y===y&&position.z===z
 }
 // The destination is already in paper coordinates, clipped to the poster.
 // Project the last sharp rectangle back onto it while the camera slides.
 function preview(dst,z){
  if(!ready||z<position.z*.76||z>position.z*1.15||c.isContextLost?.())return false
  dst.drawImage(c.canvas,view.left,view.top,view.right-view.left,view.bottom-view.top)
  return true
 }
 function dispose(){
  steps.return()
  c.canvas.width=c.canvas.height=1
 }
 return {advance,show,matches,preview,dispose,get ready(){return ready}}
}
