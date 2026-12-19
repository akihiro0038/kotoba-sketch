import {inputStream,infoFor} from './devices.mjs'
import {voiceGate} from './voice-gate.mjs'
import {warm,hear} from './speech.mjs'
export const isSupported=()=>!!(window.isSecureContext&&navigator.mediaDevices?.getUserMedia&&window.AudioContext&&window.AudioWorkletNode)
const defaultInput=(_,video=false,choice)=>inputStream(true,video,choice)
export function makeMic({activity,phrase,issue,stopped,waiting,sceneAt,videoOpened,openStream=defaultInput}){
 let stream,source,context,node,gate,queue=[],working=false,epoch=0,timeout,abort=null,ready=false
 let listeners=[]
 const idle=()=>{if(!working&&!queue.length){for(const done of listeners)done();listeners=[]}}
 async function drain(){
  if(working||!ready||!queue.length)return
  const token=epoch
  working=true
  try{
   while(queue.length&&token===epoch){
    const {pcm,time,stats}=queue.shift()
    abort=new AbortController()
    timeout=setTimeout(()=>abort.abort(),36000)
    try{
     const result=await hear(pcm,abort.signal,queue.length>0)
     if(epoch===token)phrase(result.text,time,{...stats,weak:result.weak,alternatives:result.alternatives})
    }catch(e){if(epoch===token)issue(e.message==='Failed to fetch'?'聞き取りが止まりました。通信状況を確認してください。':e.name==='AbortError'?'ひと言を処理できませんでした。':e.message)}
    finally{clearTimeout(timeout);pcm.fill(0)}
   }
  }finally{working=false;waiting(false);idle()}
 }
 function add(pcm,stats){
  if(queue.length>=20){pcm.fill(0);issue('処理が追いつかず一部を記録できませんでした。少し間を空けてください。');return}
  // Bind a sketch to the utterance before it enters the recognition queue.
  const seen=sceneAt?.(stats)
  queue.push({pcm,time:Date.now(),stats:{...stats,seen}});waiting(true);drain()
 }
 function disconnect(){
  if(node){node.port.onmessage=null;node.onprocessorerror=null;node.disconnect();node=null}
  if(source){source.disconnect();source=null}
  if(stream){
   for(const t of stream.getTracks()){t.onended=null;t.stop()}
   stream=null
  }
  if(context){context.onstatechange=null;context.close().catch(()=>{});context=null}
  activity(0,false)
 }
 function cancel(){
  epoch++;abort?.abort();ready=false
  for(const v of queue)v.pcm.fill(0)
  queue=[];gate=null;disconnect();waiting(false);idle()
 }
 async function stop(){
  disconnect();gate?.flush();gate=null
  if(!working&&!queue.length)return
  await new Promise(done=>listeners.push(done))
 }
 // Browsers may only unlock Web Audio on the original button gesture.
 // Preparing this silent context does not request a microphone stream.
 function prime(){
  if(!context||context.state==='closed')context=new AudioContext({latencyHint:'interactive'})
  void context.resume().catch(()=>{})
 }
 async function start(withVideo=false,choice={}){
  if(openStream===defaultInput&&!isSupported())throw Error('マイクが使えるブラウザで開いてください。')
  if(stream||working||queue.length)throw Error('今の話を描いています。少しあとで試してください。')
  const version=++epoch
  ready=false
  const check=warm().then(()=>null,e=>e)
  try{
   prime()
   const running=context.resume().catch(()=>{})
   const permission=openStream(context,withVideo,choice)
   const s=await permission
   if(version!==epoch){s.getTracks().forEach(t=>t.stop());return false}
   stream=s
   if(withVideo)videoOpened?.(s.getVideoTracks())
   let timer
   try{await Promise.race([running,new Promise(resolve=>{timer=setTimeout(resolve,3000)})])}
   finally{clearTimeout(timer)}
   if(version!==epoch)return false
   const lost=message=>{
    if(version!==epoch||!stream)return
    if(!ready){cancel();stopped(message);return}
    stop().finally(()=>{if(version===epoch)stopped(message)})
   }
   const track=stream.getAudioTracks()[0]
   if(!track||track.readyState==='ended')throw Error('使えるマイクがありません。端末の入力先を確認してください。')
   track.onended=()=>lost('マイクの接続が切れました。つなぎ直して再開してください。')
   await context.audioWorklet.addModule(new URL('./listener-worklet.js',import.meta.url))
   if(version!==epoch)return false
   if(context.state!=='running')throw Error('ブラウザの音声入力が止まっています。もう一度お試しください。')
   source=context.createMediaStreamSource(stream)
   node=new AudioWorkletNode(context,'emaki-input',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]})
   gate=voiceGate(add)
   node.port.onmessage=e=>{
    if(version!==epoch||!gate)return
    const {pcm,rms}=e.data
    const active=gate.push(pcm,rms)
    activity(rms,active)
   }
   node.onprocessorerror=()=>lost('音声入力が止まりました。マイクを再開してください。')
   context.onstatechange=()=>{
    if(!context||version!==epoch||!stream)return
    if(['interrupted','suspended'].includes(context.state)){
     activity(0,false)
     setTimeout(()=>{
      if(version===epoch&&stream&&context?.state!=='running')lost('音声入力が中断されました。マイクを再開してください。')
     },1600)
    }
   }
   source.connect(node);node.connect(context.destination)
   const trouble=await check
   if(version!==epoch)return false
   if(trouble)throw trouble
   ready=true;drain()
   return true
  }catch(e){
   if(version!==epoch)return false
   cancel()
   const message=({
    NotAllowedError:withVideo?'カメラかマイクがオフです。設定を確認するかカメラのチェックを外せます。':'マイクがオフです。ブラウザのサイト設定でマイクを許可して、もう一度お試しください。',
    OverconstrainedError:'選んだ機器が見つかりません。「機材チェック」で選び直してください。',
    NotFoundError:withVideo?'カメラかマイクが見つかりません。カメラがない場合はカメラのチェックを外せます。':'マイクが見つかりません。端末の入力先を確認してください。',
    NotReadableError:withVideo?'カメラかマイクを開けません。「機材チェック」で一つずつ確認してください。':'マイクを開けませんでした。別のアプリで使用していないか確認してください。',
    SecurityError:'マイクを許可してください。',
    TimeoutError:'準備に時間がかかっています。もう一度お試しください。'
   })[e.name]
   throw Error(message||e.message||'マイクが使えません。')
  }
 }
 return {prime,start,stop,cancel,get listening(){return !!stream},
  get inputs(){return Object.fromEntries((stream?.getTracks()||[]).map(t=>[t.kind,{...infoFor(t),ended:t.readyState==='ended',muted:!!t.muted}]))}}
}
