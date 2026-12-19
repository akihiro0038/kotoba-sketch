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
let tile,view
function scanSeats(image,w,h){
 const heads=[]
 if(!tile){tile=new OffscreenCanvas(320,320);view=tile.getContext('2d')}
 const length=Math.min(w,h),count=w>1.25*h?3:1
 for(let i=0;i<count;i++){
  const dx=count===1?0:Math.round((w-length)*i/(count-1))
  const dy=Math.round(.34*(h-length))
  view.drawImage(image,dx,dy,length,length,0,0,320,320)
  const list=faces.detect(tile).faceLandmarks
  for(const points of list){
   const head=api.landmarks(points,320,320)
   const fit=Math.min(head.x,320-head.x)/head.edge
   if(fit<.34)continue
   const aspect=api.landmarks(points.map(p=>({x:(dx+p.x*length)/w,y:(dy+p.y*length)/h})),w,h)
   if(aspect.edge<20||aspect.height<21||aspect.height>2.1*aspect.edge)continue
   const other=heads.findIndex(p=>Math.hypot(p.x-aspect.x,p.y-aspect.y)<.5*Math.max(p.edge,aspect.edge))
   if(other<0)heads.push({...aspect,fit})
   else if(fit>heads[other].fit)heads[other]={...aspect,fit}
  }
 }
 view.clearRect(0,0,320,320)
 return heads
}
function scan(image,at){
 const {width:w,height:h}=image
 const heads=scanSeats(image,w,h)
 if(hands&&at-lastHandTime>(heads.length?211:315)){
  try{lastHands=api.palmPoints(hands.detectForVideo(image,at).landmarks,w,h);lastHandTime=at}
  catch{hands.close();hands=null;lastHands=[]}
 }
 if(colors&&heads.length&&(at-lastPaint>650||heads.length!==previous.length)){
  let mask,rgba
  try{
   if(!surface||surface.width!==w||surface.height!==h){
    surface=new OffscreenCanvas(w,h);ctx=surface.getContext('2d',{willReadFrequently:true})
   }
   colors.segmentForVideo(image,at,result=>{
    const m=result.categoryMask
    mask={width:m.width,height:m.height,data:m.getAsUint8Array().slice()}
   })
   ctx.drawImage(image,0,0)
   rgba=ctx.getImageData(0,0,w,h).data
   for(const p of heads)p.costume=api.costumeFor(p,mask,rgba,w,h)
   previous=heads.map(p=>({x:p.x,y:p.y,edge:p.edge,costume:p.costume}))
   lastPaint=at
  }catch{colors.close();colors=null;previous=[]}
  finally{ctx?.clearRect(0,0,w,h);rgba?.fill(0);mask?.data.fill(0)}
 }else if(at-lastPaint<1100){
  for(const p of heads){
   const d=q=>Math.hypot(q.x-p.x,q.y-p.y)/(q.edge+p.edge)
   const same=previous.slice().sort((a,b)=>d(a)-d(b))[0]
   if(same&&d(same)<.32)p.costume=same.costume
  }
 }
 const fresh=at-lastHandTime<435?lastHands:[]
 const result=api.observations(heads,fresh,w,h)
 const cue=api.handCue(fresh,w,h)
 self.postMessage({type:'frame',at,heads:result,hands:!!hands,colors:!!colors,cue})
}
self.onmessage=async({data})=>{
 try{
  if(data.type==='start')await init()
  else if(data.type==='scan')scan(data.image,data.at)
 }catch(e){self.postMessage({type:'error',reason:String(e.message||e).slice(0,230)})}
 finally{data.image?.close()}
}
