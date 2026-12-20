// Classic worker: the packaged WASM loader calls importScripts.
// Only one transferred frame can be in flight, even on a slow machine.
let api,faces,hands,colors,surface,ctx,previous=[],lastHands=[],lastHandTime=-1e4,lastPaint=-1e4
async function init(){
 api=await import('./observer.mjs')
 const {FilesetResolver,FaceLandmarker,HandLandmarker,ImageSegmenter}=await import('../vision/vision_bundle.mjs')
 const runtime=await FilesetResolver.forVisionTasks(new URL('../vision/wasm',self.location.href).href)
 const make=(type,name,options)=>type.createFromOptions(runtime,{
  baseOptions:{modelAssetPath:new URL('../vision/'+name,self.location.href).href,delegate:'CPU'},runningMode:'VIDEO',...options
 })
 faces=await make(FaceLandmarker,'face_landmarker.task',{runningMode:'IMAGE',numFaces:6,minFaceDetectionConfidence:.31,
  minFacePresenceConfidence:.48,minTrackingConfidence:.45,outputFaceBlendshapes:false})
 try{hands=await make(HandLandmarker,'hand_landmarker.task',{numHands:5,minHandDetectionConfidence:.43,minHandPresenceConfidence:.48})}catch{}
 try{colors=await make(ImageSegmenter,'selfie_multiclass_256x256.tflite',{outputCategoryMask:true,outputConfidenceMasks:false})}catch{}
 self.postMessage({type:'ready',hands:!!hands,colors:!!colors})
}
// A distant group can be too small for the short-range face detector.
 // Sweep overlapping views of the same frame. Coordinates are converted
 // back to the one common table before spatial de-duplication.
let tile,view,meeting=false
let activeViews=[],lastGrid=-Infinity,gridW=0,gridH=0
function scanSeats(image,w,h,at){
 const heads=[]
 if(!tile){tile=new OffscreenCanvas(320,320);view=tile.getContext('2d')}
 // Between full scans, recheck only the tiles containing faces. This
 // avoids running the detector over an empty presentation slide at 5 Hz.
 const refresh=!meeting||w!==gridW||h!==gridH||at-lastGrid>=850
 if(refresh){lastGrid=at;gridW=w;gridH=h}
 const views=refresh?api.seatViews(w,h,meeting):activeViews
 for(const region of views){
  const {dx,dy,length}=region
  view.drawImage(image,dx,dy,length,length,0,0,320,320)
  const list=faces.detect(tile).faceLandmarks
  for(const points of list){
   const head=api.landmarks(points,320,320)
   const fit=Math.min(head.x,320-head.x,...(meeting?[head.y,320-head.y]:[]))/head.edge
   if(fit<.34)continue
   const aspect=api.landmarks(points.map(p=>({x:(dx+p.x*length)/w,y:(dy+p.y*length)/h})),w,h)
   if(aspect.edge<20||aspect.height<21||aspect.height>2.1*aspect.edge)continue
   const other=heads.findIndex(p=>Math.hypot(p.x-aspect.x,p.y-aspect.y)<.5*Math.max(p.edge,aspect.edge))
   if(other<0)heads.push({...aspect,fit,region})
   else if(fit>heads[other].fit)heads[other]={...aspect,fit,region}
  }
 }
 view.clearRect(0,0,320,320)
 if(!meeting)return heads
 const selected=heads.sort((a,b)=>b.edge-a.edge).slice(0,6)
 if(refresh)activeViews=[...new Set(selected.map(p=>p.region))]
 else if(views.length&&!selected.length)lastGrid=-Infinity
 return selected
}
function scan(image,at){
 const {width:w,height:h}=image
 const heads=scanSeats(image,w,h,at)
 if(hands&&at-lastHandTime>(heads.length?211:315)){
  try{lastHands=api.palmPoints(hands.detectForVideo(image,at).landmarks,w,h);lastHandTime=at}
  catch{hands.close();hands=null;lastHands=[]}
 }
 if((colors||meeting)&&heads.length&&(at-lastPaint>650||heads.length!==previous.length)){
  let mask,rgba
  try{
   if(!surface||surface.width!==w||surface.height!==h){
    surface=new OffscreenCanvas(w,h);ctx=surface.getContext('2d',{willReadFrequently:true})
   }
   if(colors)try{
    colors.segmentForVideo(image,at,result=>{
     const m=result.categoryMask
     mask={width:m.width,height:m.height,data:m.getAsUint8Array().slice()}
    })
   }catch{colors.close();colors=null}
   ctx.drawImage(image,0,0)
   rgba=ctx.getImageData(0,0,w,h).data
   for(const p of heads){
    p.costume=api.costumeFor(p,mask,rgba,w,h)
    if(!p.costume&&meeting)p.costume=api.meetingSwatches(p,rgba,w,h)
   }
   previous=heads.map(p=>({x:p.x,y:p.y,edge:p.edge,costume:p.costume}))
   lastPaint=at
  }catch{colors?.close();colors=null;previous=[]}
  finally{ctx?.clearRect(0,0,w,h);rgba?.fill(0);mask?.data.fill(0)}
 }else if(at-lastPaint<1100){
  for(const p of heads){
   const d=q=>Math.hypot(q.x-p.x,q.y-p.y)/(q.edge+p.edge)
   const same=previous.slice().sort((a,b)=>d(a)-d(b))[0]
   if(same&&d(same)<.32&&(!meeting||Math.abs(same.edge-p.edge)<.27*p.edge))p.costume=same.costume
  }
 }
 const fresh=at-lastHandTime<435?lastHands:[]
 const result=api.observations(heads,fresh,w,h)
 const cue=api.handCue(fresh,w,h)
 self.postMessage({type:'frame',at,heads:result,hands:!!hands,colors:!!colors,cue})
}
self.onmessage=async({data})=>{
 try{
  if(data.type==='start'){meeting=!!data.meeting;await init()}
  else if(data.type==='scan')scan(data.image,data.at)
 }catch(e){self.postMessage({type:'error',reason:String(e.message||e).slice(0,230)})}
 finally{data.image?.close()}
}
