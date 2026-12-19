import {lettering,measure} from './brush.mjs'
import {surfaceContext} from './surface.mjs'

// One bounded sheet per overview. Only complete handwritten rows are
// reused. All partial strokes, stationary pages and exports use the pen.
export function movingType(make,width){
 const w=Math.max(1792,Math.min(3840,Math.ceil(width/256)*256)),h=Math.min(2560,w)
 const atlas=surfaceContext(make,w,h,false)
 if(!atlas)return null
 const rows=new Map(),pending=new Map()
 let x=0,y=0,band=0,full=false
 function store({text,style,size,key}){
  const units=measure(text),pad=Math.ceil(.55*size)+2
  const sw=Math.ceil(units*size)+2*pad,sh=2*size+4
  if(sw>w||sh>h)return
  if(x+sw>w){x=0;y+=band;band=0}
  if(y+sh>h){full=true;pending.clear();return}
  lettering(atlas,text,x+pad,y+sh/2,size,{ink:style.ink,bold:style.bold})
  rows.set(key,{x,y,sw,sh,size,pad,units})
  x+=sw;band=Math.max(band,sh)
 }
 // First appearance is always drawn immediately. Prepare subsequent uses
 // between frames, never changing the texture while sampling its rows.
 function warm(){
  if(!pending.size||atlas.isContextLost?.())return
  const until=performance.now()+2
  let n=0
  for(const [key,row] of pending){
   pending.delete(key);store(row)
   if(++n>=8||performance.now()>=until)break
  }
 }
 function label(c,text,x,y,px,style){
  if(px<=0||style.t<=0)return
  if(style.t<1||!c.getTransform||atlas.isContextLost?.())return lettering(c,text,x,y,px,style)
  const key=style.ink+'/'+style.bold+'/'+text
  const pose=c.getTransform(),pixels=px*Math.hypot(pose.c,pose.d)
  const row=rows.get(key)
  if(!row||row.size<pixels){
   if(!full&&pending.size<640){
    const size=Math.max(20,Math.ceil(pixels*1.4))
    if((pending.get(key)?.size||0)<size)pending.set(key,{text,style,key,size})
   }
   return lettering(c,text,x,y,px,style)
  }
  const {size,pad,units,sw,sh}=row
  const ratio=px/size,length=units*px
  const left=style.align==='center'?-length/2:style.align==='right'?-length:0
  c.save();c.translate(x,y);c.rotate(style.tilt||0)
  c.scale(Math.min(1,(style.width??Infinity)/length),1)
  c.imageSmoothingQuality='high'
  c.drawImage(atlas.canvas,row.x,row.y,sw,sh,left-pad*ratio,-sh*ratio/2,sw*ratio,sh*ratio)
  c.restore()
 }
 function dispose(){pending.clear();rows.clear();atlas.canvas.width=atlas.canvas.height=1}
 return {label,warm,dispose}
}
