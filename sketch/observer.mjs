// Values in this module exist only while the camera is active. A frame becomes
// a few pen choices and very short lived positions, never a biometric template.
import {clamp} from './brush.mjs'
import {portrait} from './figure.mjs'
const {min,max,round,hypot,abs,atan2,sin,cos}=Math
const middle=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
const hist=(a,q=.5)=>a.length?a.slice().sort((a,b)=>a-b)[Math.floor((a.length-1)*q)]:0
const midColor=colors=>[0,1,2].map(i=>hist(colors.map(rgb=>rgb[i])))
const light=([r,g,b])=>r*.27+g*.6+b*.13
// Meeting layouts put small heads near the top and bottom edges as well as
// in the centre. Keep the maximum cost per frame bounded on large monitors.
export function seatViews(w,h,meeting=false){
 const length=min(w,h),count=w>1.25*h?3:1
 if(!meeting)return Array.from({length:count},(_,i)=>({
  dx:count===1?0:round((w-length)*i/(count-1)),dy:round(.34*(h-length)),length
 }))
 const views=[{dx:round((w-length)/2),dy:round((h-length)/2),length}]
 const size=max(1,round(length*.67))
 const columns=min(4,max(2,Math.ceil(w/size)))
 const rows=min(4,max(2,Math.ceil(h/size)))
 for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
  views.push({dx:round((w-size)*x/(columns-1)),dy:round((h-size)*y/(rows-1)),length:size})
 }
 return views
}
export function landmarks(points,w,h){
 const xy=i=>[points[i].x*w,points[i].y*h]
 const l=middle(xy(33),xy(133)),r=middle(xy(362),xy(263))
 const edge=dist(xy(234),xy(454)),height=dist(xy(10),xy(152))
 const [x,y]=middle(xy(234),xy(454)),eyes=middle(l,r)
 const roll=atan2(r[1]-l[1],r[0]-l[0])
 const jaw=dist(xy(172),xy(397))/edge
 const yaw=(xy(1)[0]-x)/edge
 const open=dist(xy(13),xy(14))/height
 const lip=dist(xy(61),xy(291))/edge
 const ear=dist(xy(159),xy(145))/dist(xy(33),xy(133))
 const smile=(middle(xy(13),xy(14))[1]-middle(xy(61),xy(291))[1])/height
 const rise=dist(xy(105),xy(159))/height
 const look={
  jaw:jaw<.69?0:jaw<.746?1:jaw<.8?2:3,
  face:height/edge<1.14?0:height/edge<1.23?1:height/edge<1.31?2:3,
  eyes:ear<.14?0:ear<.26?1:ear<.35?2:3,brow:rise<.093?0:rise<.132?1:2,
  mouth:open>.093?4:open>.041?3:smile>.021?2:smile>.002?1:0,
  turn:clamp(round(yaw*9)+2,0,4),tilt:clamp(round(roll*8)+2,0,4)
 }
 return {x,y,edge,height,eyes,l,r,roll,yaw,open,lip,look}
}
function shade([r,g,b]){
 const lo=min(r,g,b),hi=max(r,g,b),d=hi-lo
 if(hi<110&&g>r+1&&g>b+1)return 0
 if(d<8||d/hi<.14)return hi>150?5:6
 if(g>r+3&&g>b+3&&g<105)return 0
 if(b>r+6&&b>g+3&&b<116)return 4
 if(r===hi){
  if(b>g+8)return b>r*.84?8:7
  return g>b+d*.53?2:1
 }
 if(g===hi)return b<g-d*.58&&r>b?3:0
 return r>g+12?8:b>g+d*.32?4:0
}
// Look for two thin, contrasting arcs below the eyes, not a dark pupil.
// Deliberately prefer no glasses when the detail is too small.
function spectacles(face,pixel){
 const {l,r,roll}=face,size=dist(l,r)
 if(size<16)return 0
 const scan=(center,x,y)=>light(pixel(center[0]+size*(cos(roll)*x-sin(roll)*y),center[1]+size*(sin(roll)*x+cos(roll)*y)))
 function score(center){
  let dark=0,level=0
  for(let i=-3;i<=3;i++){
   const x=.061*i
   let found=0,y=0
   for(let j=0;j<12;j++){
    const dy=.172+j*.02
    const val=scan(center,x,dy)
    const above=scan(center,x,dy-.083),under=scan(center,x,dy+.083)
    const d=(min(above,under)-val)/max(60,(above+under)*.5)
    if(d>found){found=d;y=dy}
   }
   if(found>.18){dark+=found;level+=y}
  }
  return {dark,level}
 }
 const a=score(l),b=score(r)
 if(min(a.dark,b.dark)<.55||a.dark+b.dark<2.75)return 0
 return a.level+b.level>1.63?1:2
}
// A meeting grid often makes a segmentation mask too coarse for clothing.
// Keep a clear face in the drawing using only a few local colour swatches.
// Do not infer accessories or facial hair when that detail is missing.
export function meetingSwatches(head,rgba,w,h){
 const {x,y,edge:e,height:f,roll,yaw,l,r}=head
 if(!rgba||!l||!r||!Number.isFinite(x+y+e+f+roll+yaw)||e<42||f<.82*e||f>1.8*e||
    abs(yaw)>.35||abs(roll)>.7||x<.45*e||x>w-.45*e||y<.4*f||y>h-.42*f)return null
 const eyeGap=dist(l,r)/e
 if(!Number.isFinite(eyeGap)||eyeGap<.22||eyeGap>.73)return null
 const patch=(u,v)=>{
  const colors=[]
  for(const a of [-.055,0,.055])for(const b of [-.04,0,.04]){
   const xx=round(x+cos(roll)*(u+a)*e-sin(roll)*(v+b)*f)
   const yy=round(y+sin(roll)*(u+a)*e+cos(roll)*(v+b)*f)
   if(xx<0||xx>=w||yy<0||yy>=h)continue
   const k=(yy*w+xx)*4
   colors.push([rgba[k],rgba[k+1],rgba[k+2]])
  }
  return colors.length>=6?midColor(colors):null
 }
 const diff=(a,b)=>hypot(...a.map((v,i)=>v-b[i]))
 const top=[patch(-.19,-.46),patch(0,-.48),patch(.19,-.46)].filter(Boolean)
 const left=patch(-.39,.88),right=patch(.39,.88)
 const jacket=left&&right&&diff(left,right)<90?midColor([left,right]):null
 const hair=top.length>=2?midColor(top):null
 const value=hair?light(hair):0
 const warm=hair?hair[0]-hair[2]:0
 const ink=value>166?4:value>95&&warm<20?3:value>77&&warm>=21?2:warm>13?1:0
 return {cut:0,fringe:0,hair:ink,shirt:jacket?shade(jacket):0,glasses:0,beard:0}
}
export function costumeFor(head,mask,rgba,w,h){
 const {height:f,edge:e,x,y,roll}=head
 if(e<30||!isFinite(f)||!mask)return null
 const pixel=(xx,yy)=>{
  const p=4*(clamp(round(yy),0,h-1)*w+clamp(round(xx),0,w-1))
  return [rgba[p],rgba[p+1],rgba[p+2]]
 }
 const label=(xx,yy)=>{
  const a=round(xx*mask.width/w),b=round(yy*mask.height/h)
  return a>=0&&b>=0&&a<mask.width&&b<mask.height?mask.data[b*mask.width+a]:0
 }
 const hair=[],jacket=[],fringe=[0,0,0],sides=[0,0],beard=[],skin=[]
 const tops=[]
 let width=0
 for(let j=-19;j<=27;j++){
  let edge=0
  for(let i=-16;i<=16;i++){
   const u=i*.05,v=j*.05
   const a=x+cos(roll)*u*e-sin(roll)*v*f,b=y+cos(roll)*v*f+sin(roll)*u*e
   const kind=label(a,b),tone=pixel(a,b)
   if(kind===1&&v<=.91){
    hair.push(tone);tops.push(v)
    edge=max(edge,abs(u))
    if(v<=-.18&&v>=-.43&&abs(i)<=5)fringe[i<-1?0:i>1?2:1]++
    if(v>=.28&&abs(u)>.31)sides[u<0?0:1]++
   }else if(kind===4&&v>.57&&abs(u)<.7)jacket.push(tone)
   if(v>.31&&v<.44&&abs(i)<=4&&kind===3)beard.push(light(tone))
   if(v>.04&&v<.2&&abs(i)>=4&&abs(i)<=7&&kind===3)skin.push(light(tone))
  }
  if(j<=4&&edge)width=max(width,edge)
 }
 if(!skin.length&&hair.length<6)return null
 const bottom=hist(tops,.94),top=hist(tops,.05)
 const sum=sides[0]+sides[1],volume=hair.length
 const shadeHair=midColor(hair),l=light(shadeHair),warm=shadeHair[0]-shadeHair[2]
 const hairTint=l>162?4:l>81&&warm<18?3:l>89&&warm>=21?2:warm>10?1:0
 const crop=volume<25?7:bottom>.54&&sum>25?5:sum>14&&bottom>.29?4:
  top<-.92&&bottom<-.02&&width<.65?6:volume<133?1:width>.65&&volume>245?3:abs(fringe[0]-fringe[2])>=5?2:0
 const front=fringe[1]>=8&&fringe[0]+fringe[2]>=17?1:fringe[0]>fringe[2]+4?2:fringe[2]>fringe[0]+4?3:fringe[1]<4?0:4
 const facial=beard.length>6&&skin.length>4?hist(beard)/max(1,hist(skin)):1
 return {cut:crop,hair:hairTint,shirt:jacket.length>=5?shade(midColor(jacket)):0,fringe:front,
  glasses:spectacles(head,pixel),beard:facial<.55?2:facial<.77?1:0}
}
export function palmPoints(landmarks,w,h){
 return landmarks.map(pts=>{
  const at=i=>[pts[i].x*w,pts[i].y*h]
  const open=[8,12,16,20].map(i=>dist(at(i),at(0))>1.19*dist(at(i-2),at(0)))
  const center=middle(at(0),at(9))
  return {x:center[0],y:center[1],wrist:at(0),finger:open[0]&&open.filter(Boolean).length<3,
   palm:open.filter(Boolean).length>2,up:at(8)[1]<at(0)[1],size:dist(at(0),at(9))}
 })
}
// Hand-only evidence is useful with a face turned away, or a camera
// pointed at a sketchbook. It can suggest a pose, but never a likeness.
export function handCue(hands,w,h){
 const visible=hands.filter(p=>p.size>Math.min(w,h)*.032&&p.size<w*.42)
 const still=visible.filter(p=>p.finger||p.palm)
 if(!still.length)return null
 const hand=still.find(p=>p.finger)||still.find(p=>p.palm&&p.up)||still[0]
 const pose=hand.finger?'point':hand.up&&hand.y<.54*h?'raise':'open'
 return {pose,side:hand.x<w/2?-1:1}
}
export function observations(heads,hands,w,h){
 // Pair hands with the nearest plausible shoulder. Equidistant hands
 // stay unassigned rather than giving a listener somebody else's gesture.
 const choice=new Map()
 for(const hand of hands){
  const order=heads.map((p,i)=>{
   const dx=(hand.wrist[0]-p.x)/p.edge,dy=(hand.wrist[1]-p.y)/p.height
   return {i,cost:hypot(max(0,abs(dx)-.44),dy-.58)+.27*abs(dx)}
  }).sort((a,b)=>a.cost-b.cost)
  if(order[0]?.cost>1.75||!order.length||order[1]&&order[0].cost>order[1].cost*.91)continue
  const p=heads[order[0].i],dy=(hand.y-p.y)/p.height,dx=(hand.x-p.x)/p.edge
  if(hand.size/p.edge<.14||hand.size/p.edge>1.14||dy>1.22)continue
  const pose=hand.finger?'point':hand.palm&&hand.up&&dy<.84?'raise':!hand.palm&&abs(dx)<.54&&dy<.9?'think':hand.palm?'open':'explain'
  const prev=choice.get(p)
  if(!prev||pose==='point'||pose==='raise')choice.set(p,{pose,side:dx<0?-1:1})
 }
 return heads.map(p=>({
  x:p.x/w,y:p.y/w,size:p.edge/w,open:p.open,lip:p.lip,roll:p.roll,
  visible:p.edge>34&&p.x>p.edge*.39&&w-p.x>p.edge*.39&&abs(p.yaw)<.41,
  gesture:choice.get(p),face:p.costume?portrait({...p.look,...p.costume}):null
 })).filter(p=>isFinite(p.open+p.lip+p.size)&&p.size>.025)
}
