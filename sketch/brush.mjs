// Ink is laid in layers on the same paper. Every imperfect stroke is
// repeatable, so finished lines do not vibrate while another line is written.
export const black='#202c30', sea='#087875', orange='#dd562b', pencil='#56676a'
export const paper='#fffdf6'
export const marks=['#ffda55','#91dfd3','#ffb58a','#96e3d1','#ffda58','#b4dbe9','#f5bd7c','#9edecb']
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const mix=(a,b,t)=>a+(b-a)*t
export const ease=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const {PI,sin,cos,abs,min,max,floor}=Math
export function rand(seed){
 let x=2166136261
 for(const ch of String(seed))x=Math.imul(x^ch.codePointAt(0),16777619)
 return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}
}
export function texture(c,w,h){
 const r=rand('mulberry')
 c.fillStyle=paper;c.fillRect(0,0,w,h)
 c.save()
 for(let i=0;i<w*h*.016;i++){
  const x=r()*w,y=r()*h
  c.fillStyle=i%3?'#b88a4a':'#69969c';c.globalAlpha=.028+.14*r()**4
  c.fillRect(x,y,.36+1.12*r(),.47+r()*.66)
 }
 c.restore()
}
export function disc(c,x,y,r,col){
 if(r<=0)return
 c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()
}
// A pressure pen follows a polyline, stopping partway through the last
// segment if its timing cue has not finished.
export function pen(c,pts,col=black,weight=3,progress=1,alpha=1){
 if(progress<=0||pts.length<2||weight<=0)return
 c.save();c.lineCap=c.lineJoin='round';c.strokeStyle=col;c.lineWidth=weight
 c.globalAlpha*=alpha
 const end=clamp(progress)*(pts.length-1),last=floor(end)
 c.beginPath();c.moveTo(pts[0][0],pts[0][1])
 for(let i=1;i<=last;i++)c.lineTo(pts[i][0],pts[i][1])
 if(last<pts.length-1){
  const a=pts[last],b=pts[last+1]
  c.lineTo(mix(a[0],b[0],end-last),mix(a[1],b[1],end-last))
 }
 c.stroke();c.restore()
}
export function curve(x,y,cx,cy,x2,y2,n=24){
 return Array.from({length:n+1},(_,i)=>{
  const t=i/n,a=1-t
  return [a*a*x+2*a*t*cx+t*t*x2,a*a*y+2*a*t*cy+t*t*y2]
 })
}
export function swipe(c,x,y,w,h,col,t,seed){
 if(t<=.002)return
 const r=rand(seed)
 c.save();c.globalCompositeOperation='multiply'
 for(let j=0;j<3;j++){
  const reach=clamp(t*1.16-j*.08)
  const over=(r()-.48)*h*.37
  const rise=(r()-.63)*h*.38
  const points=Array.from({length:19},(_,i)=>{
   const u=i/18
   return [x+over+w*u,y+(j-1)*h*.24+rise*u+h*(sin(u*5.1+seed)*.08+r()*.064)]
  })
  pen(c,points,col,h*(j===1?.74:.53),reach,j===1?.62:.43)
 }
 c.restore()
}
export function underline(c,x,y,w,u,t=1,col=orange,style=0){
 if(!t||w<1)return
 const points=[]
 for(let i=0;i<=36;i++){
  const p=i/36
  points.push([x+w*p,y+u*(style===2?2.3*sin(26*p):1.9*sin(4*p)+.6*cos(14*p))])
 }
 pen(c,points,col,3.5*u,t)
 if(style===1)pen(c,curve(x+w*.43,y+7*u,x+w*.74,y+3*u,x+w*1.03,y+4*u),col,1.86*u,ease(.66,1,t))
}
export function arrow(c,x,y,x2,y2,bend,u=1,t=1,col=orange){
 const d=Math.hypot(x2-x,y2-y)||1
 const a=(x+x2)/2-(y2-y)*bend/d,b=(y+y2)/2+(x2-x)*bend/d
 const p=curve(x,y,a,b,x2,y2)
 pen(c,p,col,3.96*u,clamp(t*1.23))
 if(t<.69)return
 const dx=x2-a,dy=y2-b,angle=Math.atan2(dy,dx)
 c.save();c.translate(x2,y2);c.rotate(angle)
 pen(c,[[-12*u,-7*u],[0,0],[-12.7*u,7.5*u]],col,3.84*u,ease(.69,1,t))
 c.restore()
}
export function spark(c,x,y,r,t=1,col=orange,tilt=0){
 if(t<=0)return
 c.save();c.translate(x,y);c.rotate(tilt)
 for(let i=0;i<3;i++){
  const a=-1.34+i*.51
  const l=r*(i===1?1.18:1)
  pen(c,[[cos(a)*r*.47,sin(a)*r*.47],[cos(a)*l,sin(a)*l]],col,r*.143,clamp(t*3-i))
 }
 c.restore()
}
export function speech(c,x,y,w,h,tail,u,phase,t=1){
 // The ellipse is slightly squared, offset and visibly hand drawn.
 const pts=[],power=.67
 const signPow=n=>Math.sign(n)*abs(n)**power
 for(let i=0;i<=86;i++){
  const a=PI*2*(.135+i/86)
  const k=1+.013*sin(a*4+phase)+.007*cos(9*a)
  const rx=signPow(cos(a))*w*.5*k,ry=signPow(sin(a))*h*.5*k
  pts.push([x+(tail===1?-rx:rx),y+ry+u*1.1*cos(a*3+phase)])
 }
 const i=pts.findIndex(([a,b])=>b>y&&(a-x)*tail>w*.29)
 if(i>1&&i<pts.length-7){
  const start=pts[i],end=pts[i+4]
  pts.splice(i+1,3,[x+tail*min(w*.57,w*.5+12*u),y+h*.58],end)
 }
 pen(c,pts,black,2.9*u,t)
}
export function bulb(c,x,y,u,t=1){
 if(t<=0)return
 c.save();c.translate(x,y);c.scale(u,u)
 if(t>.38)disc(c,1,-4,10*ease(.38,.85,t),'#ffd052')
 const outline=[]
 for(let i=0;i<=22;i++){
  const a=2.05+5.28*i/22
  outline.push([sin(a+PI/2)*9,cos(a-PI/2)*9-4])
 }
 pen(c,[[-4,7],...outline,[4,6]],black,2.22,t)
 pen(c,[[-3,8],[3.8,7.5],[-2.7,11],[2.5,11]],black,2,ease(.55,.97,t))
 for(let i=0;i<5;i++){
  const a=i*.696-2.99
  pen(c,[[13*cos(a),-4+13*sin(a)],[17*cos(a),-4+17*sin(a)]],orange,2.28,ease(.65,1,t))
 }
 c.restore()
}
export function check(c,x,y,u,t=1){
 pen(c,[[x-7*u,y],[x-2*u,y+5*u],[x+8*u,y-6*u]],sea,3.84*u,t)
}
const metric=ch=>/[ !.a-z0-9]/i.test(ch)?.59:/[。、・]/.test(ch)?.71:1
export const measure=text=>Array.from(text).reduce((n,ch)=>n+metric(ch),0)
const breaks=new Map()
const segmenter=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('ja',{granularity:'word'}):null
// A short pen note is never truncated. Break at a natural phrase boundary.
export function rows(text,target=10){
 const chars=Array.from(text)
 if(measure(text)<=target+.2||chars.length<5)return [text]
 const key=text+'|'+target
 if(breaks.has(key))return breaks.get(key)
 const edges=new Set()
 if(segmenter){
  let n=0
  for(const part of segmenter.segment(text)){n+=Array.from(part.segment).length;edges.add(n)}
 }
 let best=1e6,at=Math.floor(chars.length/2)
 for(let i=2;i<chars.length-1;i++){
  const lhs=chars.slice(0,i).join(''),rhs=chars.slice(i).join('')
  const cost=abs(measure(lhs)-measure(rhs))*.94
   +max(0,max(measure(lhs),measure(rhs))-target)*4.6
   +(segmenter&&!edges.has(i)?9:0)
   +(/^[ゃゅょぁぃぅぇぉぃっッャュョァィゥェォー。、「」！？]/.test(rhs)?100:0)
   +(/^[をがでにのやとはもへ]/.test(rhs)?13:0)
   +(/(が|で|に|は|を|なら|から|まで|だと|ので|も|って|、)$/.test(lhs)?-5.2:0)
   +(/[ァ-ヶー]$/.test(lhs)&&/^[ァ-ヶー]/.test(rhs)?14:0)
  if(cost<best){best=cost;at=i}
 }
 const result=[chars.slice(0,at).join(''),chars.slice(at).join('')]
 if(breaks.size>256)breaks.clear()
 breaks.set(key,result)
 return result
}
// Balance long turns against the actual space on the poster rather than
// shrinking all spoken words to fit two lines. Every character is kept.
export function noteRows(text,target,w,h,maxLines=6){
 const length=measure(text)
 if(length<27||length<=target*1.8)return rows(text,target)
 const count=Math.min(maxLines,Math.round(Math.sqrt(length*h/Math.max(1,1.24*w))))
 if(count<=2)return rows(text,target)
 const key='multi/'+count+'/'+text
 if(breaks.has(key))return breaks.get(key)
 const chars=Array.from(text),n=chars.length
 const widths=[0],edges=new Set()
 for(const ch of chars)widths.push(widths.at(-1)+measure(ch))
 if(segmenter){
  let j=0
  for(const part of segmenter.segment(text)){j+=Array.from(part.segment).length;edges.add(j)}
 }
 const split=[0]
 for(let j=1;j<count;j++){
  const start=split.at(-1)
  const desired=(length-widths[start])/(count-j+1)
  let best=Infinity,where=start+1
  for(let i=start+2;i<n-2*(count-j)+1;i++){
   const extent=widths[i]-widths[start]
   const score=(extent-desired)**2
    +(segmenter&&!edges.has(i)?9:0)
    +(/[ゃゅょぁぃぅぇぉっッャュョァィゥェォー。、「」！？]/.test(chars[i])?110:0)
    +(/[をがでにのやとはもへ]/.test(chars[i])?17:0)
    +(/[がでにはをもらて、]/.test(chars[i-1])?-6:0)
   if(score<best){best=score;where=i}
   if(extent>desired+11)break
  }
  split.push(where)
 }
 const result=split.map((start,i)=>chars.slice(start,split[i+1]??n).join(''))
 if(breaks.size>300)breaks.clear()
 breaks.set(key,result)
 return result
}
export function lettering(c,text,x,y,px,{align='left',ink=black,t=1,tilt=0,bold=.043,width=Infinity,seed=text}={}){
 if(t<=0||!text||px<=0)return
 const list=Array.from(text),total=measure(text)
 const scale=min(1,width/(total*px))
 const r=rand(seed)
 const at=clamp(t)*list.length
 c.save();c.translate(x,y);c.rotate(tilt);c.scale(scale,1)
 c.font='400 '+px.toFixed(2)+'px "OdaPen","Hiragino Maru Gothic ProN",sans-serif'
 c.fillStyle=c.strokeStyle=ink;c.textAlign='center';c.textBaseline='middle'
 c.lineWidth=px*bold;c.lineCap=c.lineJoin='round'
 let left=(align==='center'?-.5:align==='right'?-1:0)*total*px
 for(const [i,ch] of list.entries()){
  if(i>at)break
  const step=px*metric(ch)
  const progress=clamp(at-i)
  c.save();c.translate(left+.5*step,px*((r()-.5)*.044-.031))
  c.rotate((r()-.5)*.071)
  if(progress<1){
   c.beginPath()
   c.moveTo(-.62*px,-px*.75);c.lineTo((progress*1.7-.58)*px,-px*.75)
   c.lineTo((progress*1.7-1.08)*px,px*.75);c.lineTo(-.62*px,px*.75)
   c.closePath();c.clip()
  }
  if(bold>0)c.strokeText(ch,0,0)
  c.fillText(ch,0,0)
  c.restore()
  left+=step
 }
 c.restore()
}
