import {clamp,rand,disc,pen,curve,lettering,swipe,underline,spark,black,sea,orange} from './brush.mjs'

import {doodle} from './doodles.mjs'
import {localWindows} from './local-windows.mjs'
import {extras} from './new-windows.mjs'
// Content bounds in the original illustrations. Using the actual gutters
// avoids clipping the question marks and stray hand-drawn accent lines.
const windows=[
 [14,18,292,298],[323,41,287,259],[637,19,293,301],[951,39,291,281],
 [8,339,299,291],[317,348,292,281],[630,348,301,282],[944,368,303,256],
 [8,670,306,265],[324,680,293,264],[639,680,276,260],[932,675,312,272],
 [7,986,296,249],[360,980,219,255],[632,973,268,261],[913,984,335,250],
 [26,90,285,202],[354,60,224,242],[626,47,281,259],[944,74,281,213],
 [27,362,282,249],[341,357,257,249],[661,367,220,240],[957,374,262,226],
 [29,658,269,248],[334,650,247,259],[632,654,269,250],[936,671,289,241],
 [19,968,290,232],[349,976,249,238],[640,987,252,225],[937,974,287,240],
 [4,16,309,282],[321,10,294,292],[633,35,310,262],[945,21,307,283],
 [5,320,311,294],[326,339,288,273],[633,324,300,291],[950,324,280,291],
 [29,639,265,291],[320,655,282,264],[624,638,314,286],[947,634,302,291],
 [2,950,301,294],[306,943,310,301],[627,946,307,298],[939,946,315,299],
 [28,34,248,276],[290,13,315,298],[605,38,330,272],[944,16,277,294],
 [12,340,269,292],[290,351,302,282],[603,337,338,295],[960,349,280,282],
 [13,657,234,279],[293,663,293,275],[586,655,339,293],[928,639,314,299],
 [11,974,257,269],[291,960,282,283],[586,979,354,263],[940,960,306,287],
 ...extras,...localWindows
]
const topicWindows=[
 [35,64,280,256],[336,74,282,269],[627,48,263,302],[915,58,318,286],
 [35,358,271,286],[315,370,304,270],[634,362,276,279],[911,364,321,274],
 [23,676,290,264],[329,654,276,284],[611,662,306,271],[927,661,296,276],
 [6,960,306,277],[315,975,309,269],[628,944,269,297],[902,960,322,276],
 // everyday objects, work and public facilities
 [11,18,280,290],[323,45,281,254],[621,29,303,280],[942,15,308,305],
 [3,347,294,275],[313,340,306,277],[654,329,273,286],[966,346,258,257],
 [1,651,296,286],[303,648,313,287],[621,661,316,268],[940,661,314,267],
 [5,982,298,257],[342,965,247,270],[626,974,307,273],[941,962,308,284]
]
export const drawings=['odawara','life','town','speakers','journey','harbor','streets','neighbors','ideas','landmarks','keepsakes','hometown','festivities','portraits','facades','hakone-atami','everyday','coast','tide','topics','objects']
// Reveal a new illustration in successive passes, each along a slightly
// different oblique line. The original drawing itself never stretches.
function trace(c,w,h,t){
 const edge=t*1.32-.16
 c.beginPath()
 c.moveTo(-w,-h)
 for(let i=0;i<=40;i++){
  const k=i/40
  const y=edge+.06*Math.sin(k*13+t*9)+.11*(.5-k)+.018*Math.cos(k*128)
  c.lineTo((k-.5)*w,(y-.5)*h)
 }
 c.lineTo(w,-h);c.closePath();c.clip()
}
export function drawScene(c,assets,n,x,y,w,h,t=1,tilt=0){
 if(n>=272&&n<304)return doodle(c,n,x,y,w,h,t,tilt)
 const sheet=assets[drawings[Math.floor(n/16)]]
 const region=n>=304?topicWindows[n-304]:windows[n]
 if(t<=0)return
 if(!sheet||!region)return doodle(c,273,x,y,w,h,t,tilt)
 const [sx,sy,sw,sh]=region
 const size=Math.min(w/sw,h/sh)
 const ww=size*sw,hh=size*sh
 c.save();c.translate(x,y);c.rotate(tilt);c.globalCompositeOperation='multiply'
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
 if(t<1)trace(c,ww,hh,t)
 c.drawImage(sheet,sx,sy,sw,sh,-ww/2,-hh/2,ww,hh)
 c.restore()
}
export function motif(word){
 if(/魚の足跡|魚の目印/.test(word))return 'fish'
 if(/貝殻|貝がら/.test(word))return 'shell'
 if(/ジャム/.test(word))return 'jam'
 if(/ジュース/.test(word))return 'drink'
 if(/保冷|冷やす|冷蔵/.test(word))return 'snow'
 if(/地図/.test(word))return 'map'
 if(/手すり|スロープ/.test(word))return 'stairs'
 if(/時計|時刻表/.test(word))return 'clock'
 if(/椅子|縁台/.test(word))return 'chair'
 if(/朝市/.test(word))return 'sun'
 if(/木陰|日陰|植え|緑/.test(word))return 'leaf'
 if(/収穫/.test(word))return 'orange'
 if(/手紙|便り|届け/.test(word))return 'letter'
 if(/提灯/.test(word))return 'lantern'
 return ''
}
export function detail(c,word,x,y,u,t=1){
 const kind=motif(word)
 if(!kind||t<=0)return
 c.save();c.translate(x,y);c.rotate(.055);c.scale(u*t,u*t)
 c.lineWidth=2.6;c.lineJoin=c.lineCap='round';c.strokeStyle=black
 const path=(list,col=black,w=2.4)=>pen(c,list,col,w)
 const fill=(list,col)=>{c.fillStyle=col;c.beginPath();for(const [a,b] of list)c.lineTo(a,b);c.closePath();c.fill()}
 const circle=(x,y,size,col)=>{disc(c,x,y,size,col);c.beginPath();c.arc(x,y,size,0,Math.PI*2);c.stroke()}
 if(kind==='fish'){
  c.fillStyle='#4bbcd8'
  c.beginPath();c.moveTo(-9,0);c.quadraticCurveTo(4,-15,17,0);c.quadraticCurveTo(5,13,-9,0)
  c.lineTo(-17,7);c.lineTo(-17,-7);c.closePath();c.fill();c.stroke()
  disc(c,9,-1.1,1.65,black);path([[3,-5],[2,0],[3,4]])
  disc(c,18,-8,1.7,sea);disc(c,22,-12,1.25,sea)
 }else if(kind==='shell'){
  const a=[[-5,11],[-13,-2],[-12,-8],[-7,-8],[-6,-11],[0,-13],[4,-10],[8,-10],[10,-6],[14,-5],[14,-1],[5,10],[-5,11]]
  fill(a,'#ffbc91');path(a)
  for(let i=-1;i<2;i++)path([[i*3,8],[i*8,-6]],'#994c36',1.8)
 }else if(kind==='jam'||kind==='lantern'){
  const a=[[-9,-10],[-11,3],[-10,10],[-6,12],[7,12],[11,10],[10,-9],[-9,-10]]
  fill(a,'#ff9d36');path(a)
  fill([[-7,-4],[8,-4],[8,6],[-8,6]],'#fffef6');disc(c,0,1,3,orange)
  path([[-10,-10],[-10,-14],[10,-13],[10,-10],[-9,-10]])
  if(kind==='lantern')path([[0,-14],[0,-18]])
 }else if(kind==='snow'||kind==='sun'){
  const n=kind==='sun'?8:6,col=kind==='sun'?'#f18823':'#2984a1'
  for(let i=0;i<n;i++){
   path([[0,n===8?10:0],[0,15]],col,2.4)
   if(n===6)path([[-4,8],[0,11],[4,8]],col,1.96)
   c.rotate(2*Math.PI/n)
  }
  if(n===8)disc(c,0,0,7.7,'#ffb40b')
 }else if(kind==='orange'){
  circle(0,2,11,'#ffa130');path([[0,-8],[5,-13],[10,-13],[6,-10],[0,-8]],'#348340',2.8)
  disc(c,-5,4,1,black);disc(c,0,6,1,black)
 }else if(kind==='map'||kind==='letter'){
  const a=[[-15,-9],[15,-9],[15,10],[-15,10],[-15,-9]]
  fill(a,'#ffeb9a');path(a)
  if(kind==='letter')path([[-14,-8],[0,3],[14,-8]])
  else{
   path([[-6,-8],[-5,10]],sea,1.8);path([[6,-9],[5,9]],sea,1.8)
   path([[-12,4],[-4,2],[1,3],[10,-4]],orange,2.5);disc(c,10,-4,2.7,orange)
  }
 }else if(kind==='drink'){
  path([[-9,-8],[10,-8],[7,12],[-7,12],[-9,-8]])
  path([[2,0],[5,-12],[12,-15]])
  fill([[-7,-2],[8,-2],[6,10],[-5,10]],'#ffa427')
 }else if(kind==='clock'){
  circle(0,0,12,'#ffe789');path([[0,-8],[0,0],[7,3]])
 }else if(kind==='stairs'){
  path([[-15,10],[-7,10],[-7,4],[1,4],[1,-2],[9,-2],[9,-8],[15,-8]])
  path([[-15,1],[7,-14],[15,-14]],sea,3.2)
 }else if(kind==='chair'){
  path([[-10,-12],[-9,13]]);path([[-9,2],[10,1],[10,12]])
  path([[-9,-10],[7,-10]],'#c87b28',5);path([[-8,1],[9,1]],'#c87b28',4)
 }else if(kind==='leaf'){
  path([[0,11],[0,0],[4,-5]])
  c.fillStyle='#58aa73';c.beginPath();c.moveTo(1,0);c.quadraticCurveTo(1,-14,14,-12)
  c.quadraticCurveTo(14,-2,1,0);c.fill();c.stroke()
  c.beginPath();c.moveTo(0,4);c.quadraticCurveTo(-1,-7,-13,-6);c.quadraticCurveTo(-12,5,0,4);c.fill();c.stroke()
 }
 c.restore()
}
