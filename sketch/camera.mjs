import {moments} from './moments.mjs'

const cameraOnly=()=>navigator.mediaDevices.getUserMedia({
 video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:18,max:30}},audio:false
})
const off=stream=>stream?.getTracks().forEach(track=>{track.onended=null;track.stop()})
export function makeCamera({table,changed,issue,open=cameraOnly,worker=()=>new Worker(new URL('./eyes.js',import.meta.url))}){
 const windowOfTime=moments()
 let movie,thread,stream,loop,watchdog,host,buffer,reader,version=0,busy=false,active=false,people=0,shared=false,lastScan=-Infinity
 function stop(){
  version++;clearTimeout(loop);clearTimeout(watchdog)
  if(reader){void reader.cancel().catch(()=>{});reader=null}
  off(stream);stream=null;lastScan=-Infinity
  if(movie){movie.pause();movie.srcObject=null;movie=null}
  thread?.terminate();thread=null
  if(buffer)buffer.width=buffer.height=1
  buffer=null;host=null;windowOfTime.clear()
  active=busy=false;people=0;changed()
 }
 function fault(msg){
  stop()
  issue((shared?'会議の映像を読み取れません。':msg)+'　声や言葉からしぐさを描きます。')
 }
 function scan(id,frame,w,h){
  if(id!==version||busy||!active||!w||!h)return
  const at=Math.floor(performance.now())
  if(at-lastScan<(shared?124:91))return
  lastScan=at
  const scale=Math.min(1,(shared?1152:960)/w,(shared?800:1280)/h)
  const width=Math.round(w*scale),height=Math.round(h*scale)
  if(!height||!width)return
  busy=true
  try{
   if(!buffer||buffer.width!==width||buffer.height!==height){
    buffer=new OffscreenCanvas(width,height)
    host=buffer.getContext('2d',{alpha:false})
   }
   host.drawImage(frame,0,0,width,height)
   const image=buffer.transferToImageBitmap()
   thread.postMessage({type:'scan',at,image},[image])
   clearTimeout(watchdog)
   watchdog=setTimeout(()=>{if(id===version)fault('カメラの処理が止まりました。')},9600)
  }catch{fault('カメラの絵を読み取れません。')}
 }
 function tick(id){
  if(id!==version)return
  loop=setTimeout(()=>tick(id),shared?136:97)
  if(movie.readyState>=2)scan(id,movie,movie.videoWidth,movie.videoHeight)
 }
 // Read a bounded stream directly where available. A background tab can
 // lose its rendering callbacks when the user is looking at the meeting.
 async function frames(id,r){
  try{
   while(id===version){
    const {value,done}=await r.read()
    if(done){if(id===version)fault('映像が終了しました。');return}
    try{scan(id,value,value.displayWidth,value.displayHeight)}
    finally{value.close()}
   }
  }catch{if(id===version)fault('カメラの映像が止まりました。')}
  finally{try{r.releaseLock()}catch{}}
 }
 async function start(input,{meeting=false}={}){
  stop();shared=meeting
  const id=version
  stream=input||null
  if(typeof OffscreenCanvas==='undefined'||typeof OffscreenCanvas.prototype.transferToImageBitmap!=='function'||
    !('Worker' in globalThis)){fault('このブラウザではカメラの描画が使えません。');return false}
  try{
   thread=worker()
   const request=input?Promise.resolve(input):open()
   request.then(s=>{if(id!==version)off(s)},()=>{})
   thread.onerror=()=>{if(id===version)fault('カメラの描画を準備できませんでした。')}
   let modelReady=false
   const begin=()=>{
    if(id!==version||!modelReady||(!movie&&!reader)||!stream||active)return
    active=true;changed()
    if(reader)void frames(id,reader)
    else tick(id)
   }
   thread.onmessage=({data})=>{
    if(id!==version)return
    clearTimeout(watchdog)
    if(data.type==='error'){fault('カメラの描画が止まりました。');return}
    if(data.type==='ready'){
     modelReady=true
     if(!data.colors)issue(meeting?'顔が見えたら輪郭と色から簡単な似顔絵を描きます。':'今回は手ぶりと声で人物を描きます。')
     begin()
    }else if(data.type==='frame'){
     busy=false
     if(windowOfTime.push(data.at,data.heads,data.cue))table(windowOfTime.ensemble)
     const count=data.heads.filter(p=>p.visible&&p.face).length
     if(people!==count){people=count;changed()}
    }
   }
   thread.postMessage({type:'start',meeting})
   watchdog=setTimeout(()=>{if(id===version&&!modelReady)fault('カメラの準備に時間がかかっています。')},45000)
   const incoming=await request
   if(id!==version){off(incoming);return false}
   stream=incoming
   const track=stream.getVideoTracks()[0]
   if(!track||track.readyState==='ended')throw Error('no camera')
   track.onended=()=>{if(id===version)fault('カメラが外れました。')}
   if(meeting&&typeof MediaStreamTrackProcessor==='function'){
    try{reader=new MediaStreamTrackProcessor({track,maxBufferSize:1}).readable.getReader()}catch{}
   }
   if(!reader){
    movie=document.createElement('video')
    movie.muted=true;movie.playsInline=true;movie.srcObject=stream
    await movie.play()
    if(id!==version)return false
   }
   begin()
   return true
  }catch(e){
   if(id===version)fault(e.name==='NotAllowedError'?'カメラの許可がありません。':'カメラを開けませんでした。')
   return false
  }
 }
 return {start,stop,during:stats=>active?windowOfTime.during(performance.now(),stats):null,
  get on(){return active},get requested(){return !!thread},get count(){return people}}
}
