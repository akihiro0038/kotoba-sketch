import {disc,pen,black,sea,paper,orange,ease} from './brush.mjs'
export function doodle(c,key,x,y,w,h,t,tilt=0){
 if(t<=0)return
 const u=Math.min(w,h)/170
 c.save();c.translate(x,y);c.rotate(tilt-.042);c.scale(u,u);c.globalAlpha*=ease(0,.7,t)
 c.lineJoin=c.lineCap='round';c.lineWidth=4.2;c.strokeStyle=black
 const path=(v,fill,stroke=black,size=4.2)=>{
  c.fillStyle=fill;c.lineWidth=size;c.strokeStyle=stroke
  const p=new Path2D(v);c.fill(p);if(stroke)c.stroke(p)
 }
 const line=(points,col=black,s=4)=>pen(c,points,col,s,t)
 if(key===272||key===276){
  const apple=key===276
  path('M-59 50 Q-29 37 17 48 Q75 47 74 59 Q53 68 -53 65Q-78 60-59 50Z','#a6e5cd',null)
  path('M-1-39 C-58-58-78 9-48 44 C-26 68 21 68 48 45 C83 6 54-55 2-39 Z',apple?'#ff755c':'#ffbd27')
  path('M-53 26 Q-12 71 50 20 Q42 55 4 56 Q-31 56-53 26Z',apple?'#e94e39':'#ff8b18',null)
  line([[4,-39],[-1,-52],[0,-62]],black,5)
  path('M0-50Q21-86 53-64Q34-35 0-50Z','#87c843')
  line([[8,-52],[28,-59]],black,2)
  line([[-16,-39],[-2,-35],[14,-38]],black,3)
  for(const [a,b] of [[34,16],[23,24],[37,30],[16,36],[-35,16]])disc(c,a,b,2.3,'#b9541f')
  line([[-42,-9],[-35,-18],[-24,-23]],'white',7)
 }else if(key===275){
  path('M-12-53L-14-72L16-72L13-53Z','#ffcd38')
  path('M-59 9A59 58 0 1 0 59 9A59 58 0 1 0 -59 9','#81d8c8')
  path('M-47 9A47 47 0 1 0 47 9A47 47 0 1 0 -47 9',paper,black,2.8)
  for(let i=0;i<12;i++){let a=i*Math.PI/6;line([[35*Math.cos(a),9+35*Math.sin(a)],[40*Math.cos(a),9+40*Math.sin(a)]],black,3)}
  line([[0,-20],[0,9],[21,20]],black,5)
  disc(c,0,9,6,orange)
 }else{
  const simple=key===273
  path('M-63-48 Q-10-56 53-50 L61 50 Q31 68-57 64Z','#8adcd0',sea,2)
  path('M-58-58Q13-62 56-61L53 33L31 56Q-2 57-64 52Z',simple?'#fffefa':'#fff1a1')
  path('M53 34L30 32L31 54Z','#ffd85c',black,3)
  for(let j=0;j<3;j++)line([[-42,-23+j*18],[-18,-24+j*18],[j===1?10:24,-25+j*18]],j===0?sea:black,4)
  path('M-2 21L48-37L62-25L13 32L-9 40Z','#ffbf31')
  path('M-9 40L-2 21L13 32Z',paper,black,3)
  path('M47-36L58-50Q69-50 73-39L62-24Z','#fe8164')
  line([[-6,33],[-3,36]],black,5)
 }
 c.restore()
}
