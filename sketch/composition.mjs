import {measure,clamp,mix} from './brush.mjs'

const {min,max,floor,round,ceil,sqrt,abs}=Math
// Horizontal 16:9 paper at every resolution, including thumbnails, phones,
// whole-round exports, and the final wall. Asymmetric areas leave a winding
// channel through Odawara for the actual path taken by the conversation.
const plates=[
 [[205,171,1190,550]],
 [[771,188,778,489],[69,176,665,511,-5]],
 [[500,248,591,391],[45,59,497,361,-6],[1064,440,490,385,4]],
 [[472,260,648,365],[66,56,513,283,-5],[994,42,551,280,3],[685,634,679,225,-4]],
 [[485,245,627,386],[46,69,505,299,-5],[1010,44,533,276,3],[1055,548,496,301,-4],[53,550,460,302,4]],
 [[469,279,676,348],[45,50,445,306,-5],[571,28,471,219,3],[1128,76,414,268,-4],[922,640,586,218,-4],[59,584,429,268,4]],
 [[458,271,683,333],[43,61,483,300,-5],[579,31,445,226,3],[1090,55,457,266,-4],[1119,517,430,316,5],[549,633,501,225,-3],[46,549,437,286,3]],
 [[444,259,730,368],[42,54,456,305,-6],[567,31,489,217,3],[1117,91,421,263,-4],[1226,423,324,220,5],[880,671,581,194,-4],[362,655,443,209,4],[44,414,349,229,-3]],
 [[428,245,739,391],[39,50,461,255,-5],[565,28,467,209,3],[1090,52,449,225,-5],[1219,340,337,205,5],[1126,611,427,239,-5],[532,664,515,201,2],[49,595,415,246,3],[37,355,341,196,-5]],
 [[431,233,747,388],[48,48,479,260,-5],[612,29,420,194,3],[1110,51,435,222,-5],[1224,350,332,177,6],[1145,612,392,238,-4],[790,671,311,200,2],[426,636,319,220,-4],[39,617,333,213,4],[47,353,337,196,-4]],
 [[396,238,783,399],[47,51,449,271,-5],[535,33,321,189,4],[899,44,311,178,-4],[1252,61,306,206,4],[1234,326,324,192,-5],[1107,585,446,282,4],[747,672,321,197,-4],[368,642,336,208,4],[39,607,290,212,-4],[35,366,313,188,5]]
]
function many(n){
 // The two long banks get panels of different widths. A pair of shorter
 // banks in the middle give the assembled scene room to rise out of them.
 const across=max(4,round(sqrt((n+3)*1.14)))
 const rows=max(3,round((n+3)/across))
 const middle=max(1,round(rows*.34)),top=floor((rows-middle)/2)
 const bottom=rows-top-middle
 const side=min(floor((n-2*(rows-middle))/(2*middle)),max(1,round(across*.253)))
 const outer=n-2*side*middle
 const spread=outer/(rows-middle)
 const h=838/rows,w=1550
 const pad=min(26,h*.09)
 const coastW=min(490,max(392,side*1530/across))
 const centerH=h*middle
 const list=[[29+coastW,31+top*h,w-coastW*2-8,centerH]]
 let id=0
 const line=(count,x,y,breadth)=>{
  const units=Array.from({length:count},(_,j)=>1+.075*Math.sin(j*2.4+id*3.1))
  const total=units.reduce((a,b)=>a+b,0)
  for(const u of units){
   const col=breadth*u/total
   const dh=h*.025*Math.sin(id*4.87)
   list.push([x+pad*.86,y+pad+dh,col-pad*1.72,h-2*pad,[-4,2,-2,4,-3,2][id%6]])
   x+=col;id++
  }
 }
 for(let j=0;j<top;j++)line(round((j+1)*spread)-round(j*spread),25,31+h*j,w)
 for(let j=0;j<middle;j++){
  line(side,25,31+(top+j)*h,coastW)
  line(side,1575-coastW,31+(top+j)*h,coastW)
 }
 for(let j=top;j<top+bottom;j++)line(round((j+1)*spread)-round(j*spread),25,31+h*(j+middle),w)
 return list
}
const convert=([x,y,w,h,rotation=0])=>({x,y,w,h,rotation:rotation*Math.PI/180})
function importance(s){
 const repeat=s.notes.reduce((v,p)=>v+(p.seqs.length-1),0)
 const amount=s.notes.reduce((v,p)=>v+measure(p.words),0)
 return min(s.related?.length||0,3)*.86+Number(s.notes.some(n=>n.role==='offer'))*1.38+Math.min(s.sources?.length||1,6)*2.62+s.notes.length*2.6+amount*.09+min(repeat,8)*.6
}
export function compose(stories,{all=false,table=[],rounds=[],overall=null}={}){
 const n=stories.length
 const [center,...boxes]=(plates[n]||many(n)).map(convert)
 const order=stories.map((s,i)=>({i,score:importance(s)}))
 const slots=boxes.map((b,i)=>({i,score:b.w*b.h}))
 if(all){
  order.sort((a,b)=>b.score-a.score)
  slots.sort((a,b)=>b.score-a.score)
 }
 const assigned=new Map(order.map((s,j)=>[s.i,slots[j].i]))
 const parts=stories.map((story,order)=>{
  const index=assigned.get(order)
  const outer=boxes[index]
  const box={...outer,unit:min(outer.w/441,outer.h/327),index,key:story.key}
  const angle=(outer.x+outer.w/2-center.x-center.w/2)
  const style=all?(story.sources?.length>1?[0,2,4,1][order%4]:[3,1,5,2,0][index%5]):[0,1,2,4,3,5,2,0][index%8]
  box.style=style
  box.flip=abs(angle)<180?index%2===1:angle>0
  box.deck=n
  box.singleAnonymous=!all&&n===1&&!table.length&&!story.notes[0].figures?.some(f=>f.figure.face)
  return {story,box,outer,order,rotation:outer.rotation,rank:order/max(1,n)}
 })
 return {width:1600,height:900,parts,town:center,all,table,rounds,overall}
}
export function interpolatePlan(old,plan,t){
 if(!old||t>=1)return plan
 const tween=(a,b)=>{
  if(!a)return b
  const o={...b}
  for(const key of ['x','y','w','h','rotation'])o[key]=mix(a[key],b[key],t)
  o.unit=min(o.w/441,o.h/327)
  return o
 }
 const lookup=new Map(old.parts.map(p=>[p.story.key,p]))
 const parts=plan.parts.map(p=>{
  const prev=lookup.get(p.story.key)
  if(!prev)return p
  const box=tween(prev.box,p.box)
  return {...p,outer:box,box,rotation:box.rotation}
 })
 return {...plan,town:tween(old.town,plan.town),parts}
}
