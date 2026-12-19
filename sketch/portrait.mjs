import {actorIndex,hairInks,shirts} from './figure.mjs'
import {drawScene} from './art.mjs'
import {pen,curve,spark,disc,rand,clamp,orange,paper,black} from './brush.mjs'

const ink='#222228',skin='#ffe1bd',warm='#f5b384',chalk='#fffcf1'
const {PI,abs,min,max,cos,sin}=Math

// Small hand-inked portraits. Each person is redrawn from a few discrete
// illustration choices, never from a cropped camera frame.
function brush(c,seed){
 const r=rand(seed)
 return (instructions,fill=null,line=ink,weight=3.6)=>{
  c.beginPath()
  for(const item of instructions){
   if(item.length===0){c.closePath();continue}
   const p=item.map(v=>v+(r()-.5)*.89)
   if(item===instructions[0])c.moveTo(...p)
   else if(p.length===2)c.lineTo(...p)
   else if(p.length===4)c.quadraticCurveTo(...p)
   else c.bezierCurveTo(...p)
  }
  if(fill){c.fillStyle=fill;c.fill()}
  if(line&&weight){c.lineWidth=weight;c.strokeStyle=line;c.stroke()}
 }
}
function oval(c,x,y,rx,ry,color,line='',weight=3,tilt=0){
 c.beginPath();c.ellipse(x,y,rx,ry,tilt,0,PI*2)
 if(color){c.fillStyle=color;c.fill()}
 if(line){c.strokeStyle=line;c.lineWidth=weight;c.stroke()}
}
const cap=[
 [[-50,8],[-59,-11,-57,-35,-42,-42],[-50,-39,-53,-43],[-36,-60,-20,-57],[-22,-65,-8,-63,0,-61],[9,-72,21,-61,26,-58],[39,-60,50,-44,51,-39],[58,-36,57,-19,53,-4],[48,7]],
 [[-50,9],[-59,-21,-45,-43],[-38,-56,-8,-60],[-2,-63,2,-60],[36,-62,47,-42],[57,-26,52,6]],
 [[-51,16],[-65,-10,-52,-38],[-48,-49,-29,-53],[-23,-64,-15,-64,-3,-61],[11,-69,31,-63,40,-54],[53,-54,61,-39,57,-29],[64,-30],[61,-12,50,7]],
 [[-50,12],[-59,6,-64,-6,-57,-14],[-73,-25,-59,-39,-53,-38],[-64,-49,-44,-59,-38,-54],[-42,-68,-17,-72,-9,-64],[-5,-73,14,-72,18,-64],[28,-71,45,-60,42,-54],[54,-57,68,-44,57,-34],[69,-29,64,-13,57,-11],[60,6,51,12]],
 [[-60,37],[-67,18,-63,-25,-49,-44],[-34,-68,-3,-70,5,-64],[29,-68,45,-53,55,-37],[67,-13,61,25,65,39]],
 [[-71,79],[-60,44,-70,-8,-54,-37],[-44,-61,-24,-72,-2,-65],[21,-71,48,-54,54,-38],[63,-18,62,26,65,39],[68,60,77,67,78,76]],
 [[-51,18],[-75,-22,-40,-71,-2,-61],[24,-67,52,-49,54,-28],[59,-7,50,11]],
 [[-49,18],[-62,-35,-23,-53,-1,-53],[43,-54,57,-22,49,18]]
]
function hairBack(c,face,b,tone){
 if(face.cut===6){
  oval(c,-31,-56,25,21,tone,ink,3.8,-.53)
  b([[-44,-46],[-66,-65,-35,-87,-25,-69],[-13,-78,-7,-61,-14,-54]],null,ink,2.6)
  b([[-47,-52],[-53,-68,-32,-75,-29,-65]],null,chalk,2)
 }
 const a=cap[face.cut]
 const back=face.cut===4?[[54,37],[45,48,34,42],[-39,47],[-51,46,-60,37]]:
  face.cut===5?[[46,87],[-38,81],[-71,79]]:[[-47,18]]
 b([...a,...back,[]],tone,ink,4.2)
 if([4,5].includes(face.cut)){
  b([[-61,-12],[-69,10,-55,35,-67,43]],null,ink,2.8)
  b([[54,-15],[69,10,47,26,68,43]],null,ink,2.4)
 }
}
function locks(c,face,b,hair){
 if(face.cut===7){
  b([[-50,-4],[-49,-24,-38,-35],[-34,-19,-45,8]],hair,ink,2.6)
  b([[48,-4],[48,-24,38,-34],[36,-20,44,8]],hair,ink,2.6)
  return
 }
 const style=face.fringe
 const fringe=[
  [[44,-2],[38,-14,22,-23,16,-39],[0,-24,-20,-31,-29,-18],[-28,-26],[-43,-13,-41,0],[-47,6]],
  [[45,7],[40,-2,32,-21],[32,-14,28,-9],[13,-10],[10,-30,6,-30],[7,-12],[-5,-10],[-12,-31],[-12,-12,-15,-10],[-27,-9],[-30,-25],[-31,-10,-33,-8],[-40,-8],[-45,6]],
  [[47,5],[42,-9,34,-32,28,-36],[14,-20,-6,-15,-20,-15],[0,-24,1,-29],[-28,-11,-31,-15,-46,6]],
  [[46,6],[38,-15,27,-10,8,-20],[12,-15,25,-11],[2,-12,-16,-25,-25,-39],[-33,-20,-43,-19,-44,4]],
  [[46,3],[38,-7,29,-17,24,-34],[17,-21,9,-19,1,-18],[9,-22,11,-29],[-3,-13,-17,-14,-24,-14],[-23,-20,-20,-24],[-34,-9,-39,-18,-48,4]]
 ][style]
 const roof=cap[face.cut].slice()
 if(face.cut===4||face.cut===5){
  roof[0]=[-56,8]
  if(face.cut===5)roof.pop()
  roof[roof.length-1]=[65,-17,58,-2,56,10]
 }
 b([...roof,...fringe],hair,ink,3.6)
 const shine=face.hair===4?'#a2a4aa':face.hair===3?'#e4e1d5':'#fff0d8'
 c.save();c.globalAlpha=.7
 b([[-45,-31],[-39,-47,-22,-52,-17,-49]],null,shine,3.1)
 b([[-37,-36],[-28,-46,-25,-43]],null,shine,1.65)
 b([[18,-51],[28,-47,35,-42,39,-30]],null,shine,2.35)
 if(face.cut===3||face.cut===0){
  b([[-18,-56],[-26,-49,-13,-39,-5,-48]],null,shine,2.1)
  b([[12,-41],[15,-31,28,-37,22,-45]],null,shine,1.6)
 }
 if(face.cut>=4){
  b([[-48,-26],[-55,-9,-48,26,-55,34]],null,shine,2.5)
  b([[48,-21],[54,6,50,25,55,33]],null,shine,1.7)
 }
 if(style===1)b([[-14,-48],[-23,-35,-20,-16]],null,shine,2.3)
 c.restore()
 if(face.cut===0||face.cut===2||face.cut===3){
  b([[-14,-53],[-3,-61,-8,-70,-16,-69]],null,ink,2.85)
  b([[-7,-57],[1,-68,5,-68,10,-69]],null,ink,2.15)
 }
}
function faceArt(c,f,b,pose){
 const tone=hairInks[f.hair],dir=f.turn-2
 c.save()
 const a=.078*(f.tilt-2)+(pose==='listen'?.075:0)
 c.rotate(a)
 c.scale(1.031-.025*f.face,.955+.034*f.face)
 hairBack(c,f,b,tone)
 const dx=dir*5,chin=56-.9*f.jaw
 const slope=26+f.jaw*4.5
 b([[-43,-20],[-48,-44,-21,-52,0,-53],[22,-56,49,-33,46,-4],
   [50,20,slope+2,48,dx+7,chin],[dx+1,chin+1,dx-8,chin-1],
   [-slope-12,41,-48,27,-46,6],[-46,-1,-43,-20]],skin,ink,3.9)
 b([[-39,-15],[-28,-48,22,-46,36,-19],[43,6,33,36,dx+8,48],[-7,51,-34,33,-40,7]],'#ffecd3',null)
 if(f.cut===7)b([[-45,-10],[-50,-46,-22,-55,1,-55],[29,-58,48,-34,46,-8]],skin,ink,3.5)
 for(const side of [-1,1]){
  if(dir*side>1)continue
  c.save();c.scale(side,1)
  b([[43,4],[55,-7,62,9,51,20],[46,24,42,21]],skin,ink,3.1)
  b([[46,13],[50,5,53,11]],null,warm,3)
  c.restore()
 }
 locks(c,f,b,tone)
 for(const side of [-1,1]){
  const x=dx+side*(19.6-f.jaw*.37),y=6-side*dir*.4
  oval(c,x+side*5,19,10.5,4.7,'#ffa179','',0,-.14)
  for(let k=0;k<3;k++)pen(c,[[x+side*5-6+k*4,21],[x+side*5-2+k*4,16]],'#ee7145',1.66)
  const brow=y-10-f.brow*1.56
  b([[x-7,brow+.8*side],[x,brow-4.6,x+6.5,brow-.3*side]],null,ink,2.95)
  if(!f.eyes||pose==='agree'){
   b([[x-6,y+2],[x-2,y-6,x+5,y]],null,ink,3.8)
  }else{
   oval(c,x+dir*.83,y,2.64+f.eyes*.48,4+f.eyes*.63,ink,'',0,.09)
   if(f.eyes>1)disc(c,x+dir*.83-1.5,y-2,1.12,'#fff')
  }
  if(f.glasses===1)oval(c,x,y+1,14.6,13.85,'',ink,3.25,-.09)
  if(f.glasses===2)b([[x-14,y-7],[x-5,y-10,x+14,y-8],[x+16,y+12,x+11,y+12],[x-6,y+15,x-11,y+10],[x-15,y+6,x-14,y-7]],null,ink,3.05)
  if(f.glasses)b([[x+side*14,y-3],[side*45,y-4]],null,ink,3.1)
 }
 if(f.glasses)b([[dx-6,4],[dx,1,dx+6,4]],null,ink,3.4)
 b([[dx+dir*2.5,11],[dx+dir*3.4+2,16,dx+dir*2.7,17]],null,ink,2.45)
 const m=dx+dir*1.2
 if(f.mouth>=3){
  const w=f.mouth===4?14:9,v=f.mouth===4?42:36
  b([[m-w,27],[m,23,m+w,24],[m+w-2,v+3,m-w+4,v+3,m-w,27]],'#c54c32',ink,3.37)
  if(w===14)b([[m-8,28],[m+6,26]],null,chalk,3.2)
 }else if(f.mouth===2||pose==='agree'){
  b([[m-12,26],[m-4,41,m+10,31,m+12,23]],null,ink,3.95)
 }else if(f.mouth===1)b([[m-9,30],[m,35,m+11,28]],null,ink,3.27)
 else b([[m-8,29],[m-1,32,m+8,28]],null,ink,3.1)
 if(f.beard){
  for(let i=-3;i<=3;i++)pen(c,[[dx+i*4.2,45-abs(i)*.8],[dx+i*4.5-1,50-abs(i)]],tone,2.1)
  if(f.beard===2)b([[-36,25],[-29,63,24,65,35,25],[29,39,dx+7,43,dx,47],[-20,46,-28,31,-36,25]],tone,ink,2.55)
 }
 c.restore()
}
function gesture(c,b,pose,tone,side){
 if(pose==='listen')return
 c.save()
 c.scale(side,1)
 if(pose==='think'){
  b([[39,94],[33,66,27,54],[56,43],[80,91]],tone,ink,4.2)
  b([[34,53],[26,49,24,38,24,30],[13,22,-1,12,5,7],[10,3,24,18,27,15],
     [30,7,37,13,39,16],[46,12,51,18,49,23],[56,21,59,27,56,34],
     [56,44,46,46,46,50],[42,53,34,53]],skin,ink,3.5)
  b([[27,16],[32,28,43,29]],null,ink,2.2)
 }else if(pose==='raise'||pose==='point'){
  b([[32,50],[59,63,61,14],[87,16],[82,87,49,85]],tone,ink,4)
  b([[62,13],[70,18,85,15]],null,ink,2.6)
  b([[70,74],[77,58,79,37]],null,chalk,3.1)
  if(pose==='raise'){
   b([[65,14],[63,-4,43,-6,44,-23],[45,-28,58,-19,60,-19],
    [46,-45,47,-52,52,-51],[56,-51,62,-36,65,-28],
    [59,-60,60,-64,66,-63],[71,-62,72,-44,74,-33],
    [77,-64,80,-66,85,-62],[89,-60,84,-37,85,-29],
    [94,-51,99,-51,101,-45],[104,-40,97,-23,94,-13],
    [90,1,80,4,81,14],[75,16,65,14]],skin,ink,3.55)
   b([[59,-19],[71,-17,73,-9]],null,warm,2.6)
   b([[51,-55],[44,-63,44,-70]],null,orange,3.6)
   b([[43,-52],[33,-58]],null,orange,3.5)
  }else{
   b([[66,14],[65,2,48,-8,52,-22],[55,-30,65,-25,68,-16],
    [70,-43,75,-65,83,-63],[90,-60,82,-30,82,-22],
    [92,-28,95,-17,93,-16],[105,-17,102,-6,96,-1],
    [91,5,83,7,81,14],[77,16,66,14]],skin,ink,3.66)
   b([[69,-16],[76,-8,82,-10],[90,-15]],null,ink,2.5)
   b([[92,-65],[101,-77]],null,orange,3.2)
   b([[83,-70],[83,-80]],null,orange,3.4)
  }
 }else if(pose==='agree'){
  b([[38,90],[15,62,9,41],[34,34],[60,58,68,94]],tone,ink,4)
  b([[12,48],[1,44,-1,34,6,29],[14,10,18,13,18,25],[32,5,37,13,32,26],[49,12,49,23,40,31],[44,36,38,44,33,48],[12,48]],skin,ink,3.5)
 }else{
  b([[30,56],[48,72,55,36],[80,44],[76,87,49,94],[38,88]],tone,ink,3.85)
  const tall=pose==='open'||pose==='lean'
  c.save();c.translate(62,32);c.rotate(tall?-.27:.23)
  b([[-7,7],[-8,-6,-22,-14,-18,-22],[-15,-27,-4,-18,3,-17],
   [14,-26,25,-42,29,-37],[34,-34,17,-16,14,-14],
   [35,-30,43,-26,35,-17],[50,-16,41,-9,36,-6],
   [44,-2,33,5,24,8],[18,11,9,10,7,12],[-7,7]],skin,ink,3.2)
  b([[34,-16],[22,-9]],null,ink,2.25)
  b([[36,-6],[25,0]],null,ink,2.2)
  b([[0,-15],[9,-12,11,-7]],null,warm,2.5)
  c.restore()
 }
 c.restore()
}
export function likeness(c,figure){
 const {face,pose,side}=figure
 const b=brush(c,JSON.stringify(face)),tone=shirts[face.shirt]
 c.save()
 c.lineJoin=c.lineCap='round'
 const dx=['think','listen','agree'].includes(pose)?0:-side*15
 c.translate(dx,1)
 const lean=pose==='lean'?side*.145:pose==='listen'?.025:side*.033
 c.rotate(lean)
 b([[-68,93],[-66,55,-41,33,-16,29],[15,28],[51,33,62,56,65,95],[51,92],[36,97],[14,93],[-13,99],[-39,93],[-57,97]],tone,ink,4.4)
 b([[-27,33],[-13,62,11,65,25,33]],chalk,ink,3)
 b([[-14,17],[-13,31,-20,32],[-9,48,10,47,17,32],[10,31,13,14]],skin,ink,3.4)
 b([[-40,62],[-33,77,-36,95]],null,ink,3.55)
 b([[33,65],[29,82,34,93]],null,ink,3.1)
 c.save();c.globalAlpha=.7
 b([[-59,87],[-53,55,-38,50]],null,chalk,4.4)
 b([[-53,89],[-50,76,-44,72]],null,chalk,2.3)
 b([[3,80],[16,62]],null,chalk,3)
 c.restore()
 c.save();c.translate(0,-29);faceArt(c,face,b,pose);c.restore()
 gesture(c,b,pose,tone,side)
 if(figure.power>=2)spark(c,-side*62,-32,21,1,orange,side===-1?.21:-1.4)
 c.restore()
}
export function paintPerson(c,art,figure,x,y,w,h,t=1,left=false,angle=0){
 if(!figure||t<=0)return
 c.save();c.translate(x,y);c.rotate(angle)
 if(!figure.face)drawScene(c,art,actorIndex(figure,left),0,0,w,h,t)
 else{
  const u=min(w/211,h/224)
  c.scale(u,u)
  if(t<1){
   const edge=clamp(t)*274-139
   c.beginPath();c.moveTo(-125,-129);c.lineTo(125,-129)
   for(let i=0;i<=22;i++)c.lineTo(125-i*11.37,edge+sin(i)*5+cos(i*5)*3-i*1.12)
   c.closePath();c.clip()
  }
  likeness(c,figure)
 }
 c.restore()
}
