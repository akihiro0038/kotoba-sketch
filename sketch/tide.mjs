import {clamp,rand,mix,ease,pen,curve,disc,orange,paper,spark,sea,black} from './brush.mjs'
import {drawScene} from './art.mjs'
import {hub,subject} from './hub.mjs'
import {paintPerson} from './portrait.mjs'
const {PI,min,max,round,sin,cos,abs,hypot}=Math
const tones=['#ec9b16','#08afa7','#f05e30','#158abb','#81af35','#c76797','#f4a926','#796fc2']
export const colorFor=i=>tones[(i-1)%tones.length]
export function strand(points,steps=16){
 const out=[]
 for(let j=0;j<points.length-1;j++){
  const a=points[max(j-1,0)],b=points[j],d=points[j+1],e=points[min(j+2,points.length-1)]
  for(let i=0;i<steps;i++){
   const u=i/steps,v=u*u,q=v*u
   out.push([0,1].map(k=>.5*(2*b[k]+(d[k]-a[k])*u+(2*a[k]-5*b[k]+4*d[k]-e[k])*v+(3*b[k]-3*d[k]+e[k]-a[k])*q)))
  }
 }
 out.push(points.at(-1))
 return out
}
// Tapered, dry brush pen. Every layer repeats its own bristle marks on export.
export function rush(c,points,color,width,t=1,seed=10,amount=.65){
 if(t<=0||points.length<2)return
 const path=strand(points,12),r=rand(seed),length=min(path.length,max(2,round(clamp(t)*path.length)))
 const sets=[]
 for(let i=0;i<length;i++){
  const [x,y]=path[i],a=path[max(0,i-1)],b=path[min(path.length-1,i+1)]
  const dx=b[0]-a[0],dy=b[1]-a[1],mag=hypot(dx,dy)||1,j=i/(path.length-1)
  const weight=(.05+.93*sin(j*PI)**.56)*(.89+.118*cos(18*j+seed))*(.94+r()*.12)
  sets.push(u=>[x-dy/mag*u*width*weight,y+dx/mag*u*width*weight])
 }
 c.save();c.globalAlpha*=amount
 c.fillStyle=color;c.beginPath()
 for(const at of sets)c.lineTo(...at(-.45+r()*.038))
 for(let j=length-1;j>=0;j--)c.lineTo(...sets[j](.51+r()*.05))
 c.fill()
 for(let j=0;j<5;j++){
  const k=(j%2?1:-1)*(.27+r()*.66),phase=r()*13
  const pts=sets.map((at,i)=>at(k+.1*sin(phase+i*.145)+.043*r()))
  pen(c,pts,j===4?paper:color,width*(.017+r()*.087)+.38,1,j===4?.64:.8)
 }
 c.restore()
}
function droplets(c,x,y,size,seed,t,angle){
 if(t<=0)return
 const r=rand(seed)
 c.save();c.translate(x,y);c.rotate(angle)
 for(let i=0;i<17;i++){
  const a=(r()-.5)*1.3,reach=(.3+r()*.82)*size
  const w=(.016+r()*.038)*size*ease(i*.025,.48+i*.025,t)
  c.save();c.rotate(a);c.fillStyle=['#25c2c1','#ffb928','#37c6c1','#fb7139','#58cac4'][i%5]
  c.beginPath();c.ellipse(reach*ease(0,.85,t),0,w*(1+r()*1.8),w*.73,.04,0,PI*2);c.fill();c.restore()
 }
 c.restore()
}
function seagull(c,x,y,u,t,a){
 c.save();c.translate(x,y);c.rotate(a);c.scale(u,u)
 pen(c,curve(-23,-6,-7,-9,-1,4),black,2.87,clamp(t*2))
 pen(c,curve(-1,4,4,-8,24,-9),black,2.6,clamp(t*2-1))
 c.restore()
}
export function waves(c,t,all){
 const q=ease(0,1,t)
 rush(c,[[-130,824],[39,592],[301,546],[565,546],[876,498],[1294,316],[1539,266],[1694,13]],'#6ce1d5',81,q,65,.66)
 rush(c,[[-95,807],[16,623],[219,571],[405,581],[787,562],[1127,426],[1372,318],[1540,269],[1666,96]],'#06b8ae',24,q,29,.94)
 rush(c,[[-145,777],[27,589],[187,559],[467,603],[801,561],[1181,412],[1397,334],[1516,302],[1650,181]],'#1c849e',7,q,27,.64)
 rush(c,[[-69,487],[168,452],[438,398],[809,431],[1088,391],[1450,251],[1623,24]],'#ffe063',56,q,42,.62)
 rush(c,[[-117,583],[81,493],[316,431],[587,454],[958,462],[1232,349],[1539,155],[1648,32]],'#f8a328',12,q,2,.89)
 rush(c,[[-144,323],[47,336],[255,407],[530,499],[916,519],[1198,484],[1599,349]],'#ff7642',19,q,7,.52)
 rush(c,[[-22,889],[11,824],[46,817],[30,855],[5,860],[-34,831]],'#09bdb0',14,q,3,.9)
 rush(c,[[1399,-37],[1496,19],[1564,10],[1611,-19]],'#fbc338',21,q,5,.92)
 rush(c,[[-90,138],[4,113],[42,54],[144,-19]],'#ffcc40',32,q,8,.89)
 rush(c,[[1457,913],[1545,871],[1603,812],[1669,729]],'#05a8a4',31,q,9,.87)
 if(all){
  rush(c,[[-90,849],[148,882],[385,820],[643,713],[962,604],[1327,406],[1548,189],[1645,23]],'#ffd12f',14,q,0,.65)
  rush(c,[[-60,676],[171,706],[407,695],[557,655],[1176,382],[1559,-50]],'#2abec3',11,q,21,.53)
 }
 droplets(c,5,630,135,33,q,-.91)
 droplets(c,1581,238,125,94,q,2.39)
 droplets(c,-9,98,103,71,q,-.69)
 droplets(c,1581,825,105,70,q,2.56)
}
const linkPoint=(a,b,i)=>{
 const d=hypot(b[0]-a[0],b[1]-a[1])||1,s=min(152,.21*d)*(i%2?-1:1)
 return [clamp((a[0]+b[0])/2+(b[1]-a[1])*s/d,-9,1609),clamp((a[1]+b[1])/2-(b[0]-a[0])*s/d,-9,909)]
}
// Follow the order of the remarks. Later rounds visit the same point
// if a new speaker returns to an earlier subject.
export function journeys(plan){
 const {town}=plan,center=[town.x+town.w*.5,town.y+town.h*.45]
 const bySource=new Map(),anchor=new Map()
 for(const {box:b,story} of plan.parts){
  const at=[b.x+(b.flip?.81:.19)*b.w,b.y+b.h*.46]
  for(const n of story.notes)for(const seq of n.seqs){
   anchor.set(seq,at)
   const source=plan.roundOf?.get(seq)||1
   if(!bySource.has(source))bySource.set(source,[])
   bySource.get(source).push({at,seq,unit:b.unit})
  }
 }
 const trails=[]
 for(const [source,values] of bySource){
  values.sort((a,b)=>a.seq-b.seq)
  const path=values.filter(({at},i)=>i===0||values[i-1].at!==at)
  // The same two subjects may alternate hundreds of times in an OST.
  // Bound superimposed brushwork while retaining every actual arrival.
  const route=path.length>32?path.filter((_,i)=>i>=path.length-12||i%Math.ceil((path.length-12)/20)===0):path
  let last=source%2===1?[-27,588-source%5*36]:[1627,247+source%5*26]
  for(const [j,{at,seq,unit}] of route.entries()){
   trails.push({source,seq,points:[last,linkPoint(last,at,source+j),at],unit})
   last=at
  }
  if(route.length)trails.push({source,seq:route.at(-1).seq,end:true,points:[last,linkPoint(last,center,source),center],unit:1})
 }
 // A second brush joins places and people mentioned from two angles.
 // Only a few crossings are needed, even on the full wall.
 for(const link of plan.overall?.connections.slice(0,5)||[]){
  const p=anchor.get(link.first),q=anchor.get(link.when)
  if(!p||!q||p===q)continue
  trails.push({seq:link.when,unit:.91,via:link.via,points:[p,linkPoint(p,q,link.when+1),q]})
 }
 return trails
}
function cloud(c,x,y,w,h){
 c.save();c.translate(x,y);c.scale(w,h)
 const fade=c.createRadialGradient(0,0,.16,0,0,.66)
 fade.addColorStop(0,paper);fade.addColorStop(.35,paper)
 fade.addColorStop(.63,'#fffdf6f5');fade.addColorStop(.81,'#fffdf6cc');fade.addColorStop(1,'#fffdf600')
 c.fillStyle=fade;c.fillRect(-.7,-.7,1.4,1.4);c.restore()
}
// Each trail has a finite lifetime. Keep the same brush for live
// drawing, flattened prefixes, detailed zooms and the printed poster.
export function trailProgress(m,clock){
 return ease(m.end?.34:-.32,m.end?1.51:.71,clock(m.seq))
}
export function paintTrail(c,all,marks,m,t){
  if(!t)return
  const col=m.via?'#ea802a':all?colorFor(m.source):['#fba528','#079c9d','#fb6539'][m.seq%3]
  const u=clamp(m.unit,.33,1.14)
  const strength=clamp(13/marks.length,.1,1)
  rush(c,m.points,col,(m.via?17:12)*u,t,m.seq,m.via?.68:all?.68*strength:.36*strength)
  if(t<1){
   const pts=strand(m.points),dot=pts[Math.floor(t*(pts.length-1))]
   disc(c,...dot,7.8*u,col)
   droplets(c,...dot,35*u,m.seq,t*1.18,-.65)
  }
}
export function haze(c,{town,parts}){
 cloud(c,town.x+town.w*.5,town.y+town.h*.5,town.w,town.h*.89)
 for(const {box:b} of parts)cloud(c,b.x+b.w*.5,b.y+b.h*.48,b.w*1.12,b.h*1.37)
}
// The projection can spread the same commands across several frames.
export function* floorPasses(c,plan,clock,progress=1){
 waves(c,progress,plan.all)
 yield
 const marks=plan.trails||journeys(plan)
 for(let i=0;i<marks.length;i++){
  const m=marks[i]
  paintTrail(c,plan.all,marks,m,trailProgress(m,clock))
  if(i%8===7)yield
 }
 haze(c,plan)
}
export function seaFloor(c,plan,clock,progress=1){
 for(const _ of floorPasses(c,plan,clock,progress)){}
}
// Gesture strokes for the three characters of the town name. In the last
// beat their ink settles over the same gold wash as the voices on the page.
const odawara=[
 [[[46,0],[51,10],[51,69],[47,87],[31,70]],[[23,26],[19,42],[5,64]],[[68,24],[82,36],[93,56]]],
 [[[6,10],[9,35],[11,84]],[[5,10],[43,8],[86,8],[85,31],[82,66],[79,84]],
  [[44,10],[46,41],[45,77]],[[10,43],[32,41],[78,40]],[[10,78],[38,76],[84,74]]],
 [[[12,7],[43,6],[89,3]],[[16,6],[18,39],[13,71],[4,90]],[[54,8],[48,22]],
  [[32,22],[33,39],[34,57]],[[33,24],[53,21],[80,22],[80,56]],[[34,39],[53,37],[76,36]],[[32,55],[56,53],[80,52]],
  [[58,55],[59,80],[55,92],[44,84]],[[39,64],[32,74],[19,81]],[[72,63],[83,69],[95,79]]]
]
export function signature(c,x,y,wide,t=1,a=-.105){
 c.save();c.translate(x,y);c.rotate(a);c.scale(wide/300,wide/300)
 const u=ease(0,.73,t)
 rush(c,[[-201,29],[-88,19],[71,14],[198,-11]],'#ffcc22',72,u,4,.93)
 rush(c,[[-165,56],[-71,18],[78,20],[171,18]],'#ffe363',42,u,14,.8)
 const strokes=odawara.flatMap((glyph,i)=>glyph.map((points,j)=>{
  const k=i===2?1.13:1
  return {path:points.map(([a,b])=>[(i-1)*96+(a-47)*k-(b-45)*.077,(b-45)*k-(i===0?7:1)]),
   weight:i===2?11.8:i===0?16:13.7}
 }))
 for(let layer=0;layer<=1;layer++)for(const [i,{path,weight}] of strokes.entries()){
  const part=clamp(ease(.12,.96,t)*(strokes.length+3)*.43-i*.43)
  if(!part)continue
  const line=strand(path,8)
  if(!layer)pen(c,line,paper,weight+8.2,part)
  else{
   pen(c,line,'#122b32',weight*.69,part)
   rush(c,path,'#152b31',weight*1.13,part,i+50,.97)
  }
 }
 const end=ease(.6,1,t)
 rush(c,[[-170,61],[-55,56],[64,58],[163,48]],sea,7,end,6,.95)
 rush(c,[[-148,66],[-71,63],[103,65]],'#18bcb0',4,end,3,.9)
 spark(c,167,-28,27,end,orange,.04)
 c.restore()
}
function cap(c,x,y,w,h,tk,tone){
 const u=min(w/840,h/410)
 c.save();c.translate(x,y);c.scale(u,u)
 const r=rand(76)
 for(let j=0;j<31;j++){
  const a=j/31*PI*2
  if(abs(sin(a))>.82||abs(sin(a))<.07)continue
  const done=ease(j*.016,.42+j*.016,tk)
  const d=1+r()*.13
  const start=.5+r()*.28
  const to=[cos(a)*404*d,sin(a)*204*d]
  pen(c,[[to[0]*start,to[1]*start],to],tone[j%tone.length],3.8+r()*7.9,done,.86)
 }
 c.restore()
}
function skyline(c,art,x,y,width,t){
 if(!art.coast||t<=0)return
 const w=width*t
 c.save()
 c.translate(x,y)
 c.globalCompositeOperation='multiply'
 c.drawImage(art.coast,0,255,2172*t,242,-width/2,0,w,width*.111)
 c.restore()
}
function localGroup(plan){
 if(plan.table?.length)return plan.table
 const people=plan.parts.flatMap(p=>p.story.notes).flatMap(n=>n.figures)
 const options=people.filter(i=>i.figure.face)
 if(options.length)return options.slice(-4).map(p=>p.figure)
 const set=[],present=new Set()
 for(const {figure} of people){
  if(present.has(figure.pose))continue
  present.add(figure.pose);set.push(figure)
  if(set.length>=4)return set
 }
 return set
}
export function roundHeart(c,art,plan,clock,arrive=1,accent=null){
 if(!plan.overall?.odawara)return hub(c,art,plan,clock,arrive,localGroup(plan),false,rush,accent)
 const {x,y,w,h}=plan.town
 const hubX=x+w*.5,hubY=y+h*.5
 const guests=localGroup(plan)
 const count=guests.length
 const small=!plan.parts.length
 c.save()
 c.translate(hubX,hubY);c.rotate(-.025)
 const u=min(w/824,h/406);c.scale(u,u)
 const last=plan.parts.map(p=>p.story.notes.at(-1)).reduce((v,n)=>min(v,clock(n.latest.seq)),100)
 const burst=last<1.9?sin(PI*clamp(last/1.9)):0
 const radius=152+burst*12
 disc(c,-12,-23,radius,'#ffe583')
 disc(c,4,-9,147,'#ffcf37')
 cap(c,0,0,730,358,arrive,['#ffbc21','#ff753d','#37bfb4'])
 rush(c,[[-415,85],[-300,36],[-112,14],[81,37],[243,46],[420,-67]],'#14c3bc',79,1,12,.89)
 rush(c,[[-403,119],[-257,58],[-127,38],[105,89],[275,49],[408,-22]],'#037e88',15,1,34,.94)
 rush(c,[[-357,110],[-168,44],[56,71],[296,54],[378,-17]],'#f8fcf4',10,1,4,.88)
 drawScene(c,art,8,-254,-11,209,180,1,-.062)
 // The shoreline changes with the recurring subjects in the room.
 const place=plan.overall?.landscape
 const appeared=place&&clock(place.seq)>.18
 const seal=appeared?place.image:9
 drawScene(c,art,seal,270,9,174,143,appeared?ease(.18,.95,clock(place.seq)):1,.104)
 seagull(c,292,-100,1.27,1,-.27)
 seagull(c,343,-82,.76,1,.12)
 seagull(c,-342,-115,.77,1,-.41)
 if(!count)drawScene(c,art,12,0,-42,292,245,1,.02)
 else{
  const size=min(240,584/(count+.23))
  const since=accent&&accent.seats===count&&plan.table?.length?clock(accent.seq):10
  for(let i=0;i<count;i++){
   const f=guests[i],a=i-(count-1)/2
   const z=a*size*.822
   const talking=accent?.seat===i&&since>0&&since<1.92
   const strength=talking?ease(0,.32,since)*(1-ease(1.05,1.91,since)):0
   const cy=-56+abs(a)*11-strength*10
   if(strength>0){
    const r=size*.45
    c.save();c.globalAlpha*=strength
    disc(c,z,cy-12,r,'#ffed8e')
    for(let line=-1;line<=1;line++){
     const t=line*.32-.12
     pen(c,[[z+r*sin(t),cy-r*cos(t)],[z+r*1.23*sin(t),cy-r*1.23*cos(t)]],line===0?orange:sea,4.8,strength)
    }
    c.restore()
   }
   const drawing=talking&&since<1.59?accent.figure:f
   if(!drawing.face)cloud(c,z,cy-9,size*.79,size*1.04)
   paintPerson(c,art,drawing,z,cy,size*1.02,size*1.19,arrive,a>0,a*.052)
  }
 }
 rush(c,[[-342,91],[-188,57],[39,76],[203,61],[350,55]],paper,86,1,61,1)
 rush(c,[[-341,90],[-112,73],[135,84],[300,77]],'#79dfd7',26,1,43,.86)
 if(small){
  subject(c,plan.overall.theme,0,94,694)
 }else{
  skyline(c,art,1,125,609,1)
  subject(c,plan.overall.theme,0,84,684)
 }
 droplets(c,-314,15,103,3,1,-2.52)
 droplets(c,341,11,73,77,1,-.83)
 c.restore()
}
function welcome(c,art,company,phase){
 if(!company?.length||phase<=.45)return
 for(const side of [-1,1]){
  const party=company.filter((_,i)=>i%2===(side===1?1:0))
  if(!party.length)continue
  const count=party.length,space=min(81,202/count)
  const from=count===1?219:count===2?191:count===3?188:175
  const offset=side===1?14:0
  const wave=[from-43,from+space*count*.46,from+space*(count-1)+42]
   .map((v,i)=>[side*(v+offset),[143,158,133][i]])
  const shown=ease(.46,.86,phase)
  rush(c,wave,paper,66,shown,47,.99)
  for(let j=count-1;j>=0;j--){
   const x=side*(from+j*space+offset)
   const t=ease(.47+j*.052,.82+j*.038,phase)
   const size=min(99,space*1.26)
   const y=166-size*.32-2.6*j-2*(j%2)+sin(j)*3
   const pose=party[j]
   paintPerson(c,art,pose,x,y,size,size*1.08,t,side===1,side*(j%2?-.069:.045))
  }
  const t=ease(.64,.99,phase)
  const lip=wave.map(([x,y],j)=>[x,j===0?167:j===1?169:157])
  rush(c,lip,side===-1?'#0bb9af':'#ffc72a',16,t,84,.94)
  rush(c,lip.map(([x,y])=>[x,y+3]),'#106971',3.8,t,55,.92)
 }
}
export function finaleHeart(c,art,plan,phase){
 if(!plan.overall?.odawara)return hub(c,art,plan,()=>50,phase,plan.company,true,rush,null)
 const {town:{x,y,w,h}}=plan
 const a=ease(.05,.75,phase),b=ease(.4,.97,phase)
 const centerX=x+w*.5,centerY=y+h*.5
 c.save();c.translate(centerX,centerY);c.rotate(-.043)
 const u=min(w/765,h/372);c.scale(u,u)
 cap(c,0,-11,803,395,ease(.32,.8,phase),['#ffcf21','#ff652a','#3acfc0'])
 const impact=sin(PI*ease(.34,.77,phase))
 if(impact>.01){
  for(let i=0;i<3;i++){
   const part=ease(.34+i*.07,.71+i*.07,phase)
   c.save();c.globalAlpha=sin(part*PI)*.73
   c.strokeStyle=['#fcca1b','#ff8c38','#16cfc1'][i];c.lineWidth=16*(1-part)+1
   c.beginPath();c.ellipse(0,-66,316*part+24,127*part+10,-.16,0,2*PI);c.stroke();c.restore()
  }
 }
 if(art.tide&&a>0){
  const width=755,height=width*819/1921
  // The crest is exposed from the two shores inwards. No scaling or
  // warping of the people in the drawing.
  c.save()
  c.globalCompositeOperation='multiply'
  c.translate(0,-20)
  if(a<1){
   c.beginPath()
   for(const side of [-1,1]){
    c.moveTo(side*423,-184)
    for(let i=0;i<=28;i++){
     const y=i/28
     const x=399-a*482-63*y+16*sin(y*15+side)+5*cos(y*37)
     c.lineTo(side*x,(y-.5)*363)
    }
    c.lineTo(side*423,184);c.closePath()
   }
   c.clip()
  }
  c.drawImage(art.tide,-width/2,-height/2,width,height)
  c.restore()
 }
 droplets(c,-314,51,137,91,b,-2.78)
 droplets(c,329,-55,116,94,b,-.56)
 welcome(c,art,plan.company,phase)
 subject(c,plan.overall.theme,0,132,650,ease(.49,1,phase))
 c.restore()
}
