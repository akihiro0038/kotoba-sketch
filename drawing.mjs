import {drawings,drawScene} from './sketch/art.mjs'
import {makePage} from './sketch/page.mjs'
import {muralPlan,paintMural} from './sketch/mural.mjs'
import {wall,wallGestures} from './sketch/wall.mjs'
import {posterStories} from './sketch/collection.mjs'
import {liveView} from './sketch/projection.mjs'
import {texture} from './sketch/brush.mjs'
import {download} from './dom.mjs'

const art={}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
let loading
export function preparePaper(){
 if(loading)return loading
 loading=Promise.all([document.fonts.load('400 32px OdaPen','日本語'),...[...drawings.filter(k=>!['hometown','portraits'].includes(k)),'workshop'].map(async key=>{
  const img=new Image()
  img.src=new URL('./paper/'+key+'.webp',import.meta.url)
  await img.decode();art[key]=img
 })]).catch(()=>{loading=null;throw Error('挿絵を読み込めません。通信を確認してもう一度お試しください。')})
 return loading
}
export function spot(canvas,index){
 const c=canvas.getContext('2d')
 c.clearRect(0,0,canvas.width,canvas.height)
 drawScene(c,art,index,canvas.width/2,canvas.height/2,canvas.width*.94,canvas.height*.94)
}
export function print(canvas,plan,w){
 canvas.width=w;canvas.height=Math.round(w*9/16)
 const c=canvas.getContext('2d',{alpha:false})
 if(!c)throw Error('描画領域を確保できません。')
 c.scale(w/1600,canvas.height/900)
 texture(c,1600,900)
 paintMural(c,art,plan,{background:false})
}
export async function png(plan,title){
 const c=document.createElement('canvas')
 const blob=async w=>{
  print(c,plan,w)
  return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('画像を作成できません。')),'image/png'))
 }
 try{
  let data
  try{data=await blob(5120)}catch{data=await blob(3200)}
  download(data,title+'.png')
 }finally{c.width=c.height=1}
}
export function renderer(canvas,box,onTap,onSettled){
 let page,scene,frame,width,height,focus,overall,times=new Map(),hover,table=[],playing=false,accent=null
 function draw(now){
  frame=null
  let moving=false
  if(scene){
   moving=scene.draw(now)
   if(playing&&!scene.playing){playing=false;onSettled()}
  }else if(page&&focus){
   moving=page.draw(focus,{now,times,table,overall,hover,accent,instant:reduced()})?.writing
   if(!moving){times.clear();accent=null}
  }
  if(moving)invalidate()
 }
 function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
 function resize(){
  if(!scene&&!page)return
  const r=box.getBoundingClientRect()
  if(!r.width||!r.height)return
  width=Math.max(1,Math.floor(Math.min(r.width,r.height*16/9)))
  height=Math.round(width*9/16)
  const dpr=Math.min(2.4,Math.max(window.devicePixelRatio||1,1.35),3480/width)
  if(scene)scene.resize(width,height,dpr)
  else page.resize(width,height,dpr)
  canvas.style.width=width+'px';canvas.style.height=height+'px'
  invalidate()
 }
 const observer=new ResizeObserver(resize);observer.observe(box)
 function dispose(){
  cancelAnimationFrame(frame);frame=null
  page?.dispose();scene?.dispose()
  scene=page=focus=overall=hover=accent=null;table=[];times.clear();playing=false
 }
 function live(state,cast,seqs=[],speaker=null){
  if(scene)dispose()
  if(!page){page=makePage(canvas,art);resize()}
  if(seqs.length||table!==cast)accent=speaker
  table=cast;overall=state.context.overall
  focus=liveView(posterStories(state.stories),state.context)
  const now=performance.now()
  for(const [i,seq] of seqs.slice(-8).entries())times.set(seq,now+i*100)
  canvas.classList.toggle('poster',false);invalidate()
 }
 function poster(plan,play){
  dispose()
  canvas.classList.add('poster')
  canvas.setAttribute('aria-label',plan.overall.theme+'。'+plan.count+'件の発言。'+plan.stories.map(v=>v.title).join('、'))
  scene=wall(canvas,art,plan)
  resize()
  playing=play&&!reduced()
  scene.play(performance.now(),!playing)
  invalidate()
 }
 function locate(e){
  const r=canvas.getBoundingClientRect()
  return [(e.clientX-r.left)*width/r.width,(e.clientY-r.top)*height/r.height]
 }
 canvas.addEventListener('click',e=>{
  if(!page)return
  const xy=locate(e),hit=page.pick(...xy)
  if(hit||page.inTown(...xy))onTap(hit?.seq)
 })
 canvas.addEventListener('pointermove',e=>{
  if(!page||e.pointerType==='touch')return
  const xy=locate(e),seq=page.pick(...xy)?.seq
  canvas.style.cursor=seq||page.inTown(...xy)?'pointer':'default'
  if(seq!==hover){hover=seq;invalidate()}
 })
 canvas.addEventListener('pointerleave',()=>{if(hover){hover=null;invalidate()}})
 wallGestures(canvas,()=>scene,invalidate,reduced)
 return {live,poster,dispose,resize,get playing(){return playing},get whole(){return !!scene},
  get condensed(){return !!focus&&focus.reduce((n,s)=>n+s.notes.reduce((m,k)=>m+k.seqs.length,0),0)<overall.counts.entries},
  zoom(value){if(!value)scene?.home(reduced());else scene?.zoom(value);invalidate()}}
}
export {muralPlan}
