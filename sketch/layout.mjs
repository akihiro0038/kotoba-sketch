import {measure,noteRows,clamp} from './brush.mjs'
const {min,max}=Math
// Keep the first observation beside its scene. More lines grow below
// it, with their own arrow, regardless of whether an answer has emerged.
export function fitStory(story,box){
 const {w,h,unit:u,index:i}=box
 const style=box.style??i%6
 const flip=box.flip??!!(i%2)
 const bubble=[true,false,true,false,false,true][style]
 const hasHeading=true
 const isActor=story.image<144&&!!story.notes[0].figures?.some(f=>f.figure.face)&&!box.singleAnonymous&&(style===0||style===5)&&!!story.notes[0].figures?.length
 const inset=hasHeading&&isActor?50:0
 const width=w/u,height=h/u
 const notes=story.notes,first=notes[0]
 // Keep annotation text readable. A different action may earn a second
 // scene. Consecutive drawings sit on alternate sides of the lettering.
 const used=new Set([first.image])
 const tail=notes.slice(1).map((note,j)=>{
  const picture=!used.has(note.image)&&note.image!==130&&note.image!==13&&note.image!==14&&notes.length<=5
  used.add(note.image)
  const target=picture?min(98,width*.176):0
  const side=picture&&j%2===1&&note.role!=='offer'
  const room=width-(side?24:60)-target
  const arr=noteRows(note.words,max(10,Math.floor(room/28.4)),room,height*.52/max(1,notes.length-1),4)
  return {note,arr,target,side}
 })
 const length=tail.reduce((sum,t)=>sum+t.arr.length,0)
 const bounds=tail.map(t=>(width-(t.side?21:57)-t.target)/max(1,...t.arr.map(measure)))
 const density=1.25*length+tail.length*.23
 const body=min(35.7,...bounds,(height*.554)/max(1,density))
 const bottomH=density*body
 const gap=tail.length?min(25,height*.053):0
 const hasScene=tail.some(t=>t.target)
 const head=min(height-gap-bottomH,hasScene?height*.746:height*.82,273)
 const top=max(0,(height-head-gap-bottomH)*.39)
 const imageW=min(width*(bubble?.395:.418),head*(bubble?.99:1.09))
 const imageH=min(head*1.02,imageW*1.074)
 const imageX=flip?width-imageW/2:imageW/2
 const textW=width-imageW-15
 const textX=flip?textW/2:width-textW/2
 const titlePx=hasHeading?min(55,head*.269,(textW-12-inset)/max(1,measure(story.title))):0
 const firstW=textW-(bubble?32:6)
 const primary=noteRows(first.words,max(6,Math.floor(firstW/(hasHeading?35:41))),firstW,head-titlePx*1.37-(bubble?28:11))
 const font=min(hasHeading?39.6:47.9,firstW/max(...primary.map(measure)),(head-titlePx*1.37-(bubble?28:11))/(1.24*primary.length))
 const titleY=first.justTitle?top+head*.5:top+titlePx*.58
 const blockY=top+titlePx*1.36
 const bodyMid=blockY+(top+head-blockY)*.5
 const startY=top+head+gap
 const space=clamp((height-startY-bottomH)/max(1,tail.length),0,8)
 let y=startY
 const lines=[]
 for(const [j,k] of tail.entries()){
  const y1=y+body*.62
  const wide=max(...k.arr.map(measure))*body
  const artSize=k.target?min(height-top-head-3,k.target,body*(1.23*k.arr.length+(tail.length===1?1.35:.81)),width-wide-(k.side?19:56)):0
  const origin=(k.side?artSize+11:45)+min(64,max(0,(width-58-wide-artSize)*.31))
  const x=min(origin,width-wide-3-(k.side||!artSize?0:artSize+9))
  let scene=null
  if(artSize>36){
   const cx=k.side?x-artSize*.5-8:x+wide+artSize*.5+8
   const centerY=y1+(k.arr.length-1)*body*.625
   const cy=clamp(centerY,top+head+artSize*.5+1,height-artSize*.5-1)
   scene={x:cx,y:cy,size:artSize,left:k.side}
  }
  lines.push({...k,y:y1,x,size:body,width:wide,scene})
  y+=body*(1.25*k.arr.length+.23)+space
 }
 return {width,height,flip,bubble,isActor,hasHeading,inset,imageW,imageH,imageX,imageY:top+head*.516,
  textX,textW,titleY,titlePx,primary,firstW,font,bodyMid,blockH:top+head-blockY,lines}
}
