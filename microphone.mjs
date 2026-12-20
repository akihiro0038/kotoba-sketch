import {inputStream,infoFor} from './devices.mjs'
import {voiceGate} from './voice-gate.mjs'
import {warm,hear} from './speech.mjs'
import {watchEnd,stopTracks,echoGate} from './meeting.mjs'

export const isSupported=()=>!!(window.isSecureContext&&navigator.mediaDevices?.getUserMedia&&window.AudioContext&&window.AudioWorkletNode)
const defaultInput=(_,video=false,choice)=>inputStream(true,video,choice)
// One speech worker serves separate sound inputs. Never sum speaker output
// and microphone input into one waveform. Each has its own noise floor,
// silence detector, level indicator and origin in the transcript.
export function makeMic({activity,phrase,issue,stopped,waiting,sceneAt,videoOpened,openStream=defaultInput,
 selfChanged=()=>{},falling=()=>{},interrupted=()=>{},decode=hear,prepare=warm}){
 let stream,context,queue=[],working=false,epoch=0,abort=null,ready=false,online=false
 let duplicate=echoGate(),listeners=[],inputVersion=0,stopWatching,pendingLocal
 const channels=new Map()
 const idle=()=>{if(!working&&!queue.length){for(const done of listeners)done();listeners=[]}}
 async function drain(){
  if(working||!ready||!queue.length)return
  const token=epoch
  working=true
  try{
   while(queue.length&&token===epoch){
    const {pcm,time,stats}=queue.shift()
    const controller=new AbortController()
    abort=controller
    const timeout=setTimeout(()=>controller.abort(),36000)
    try{
     const result=await decode(pcm,controller.signal,queue.length>0)
     if(epoch===token&&!duplicate(result.text,stats.channel,time,stats)){
      phrase(result.text,time,{...stats,weak:result.weak,alternatives:result.alternatives})
     }
    }catch(e){
     if(epoch===token)issue(e.message==='Failed to fetch'?'聞き取りが止まりました。通信状況を確認してください。':e.name==='AbortError'?'ひと言を処理できませんでした。':e.message)
    }finally{clearTimeout(timeout);pcm.fill(0);if(abort===controller)abort=null}
   }
  }finally{
   working=false
   if(epoch===token)waiting(false)
   idle()
  }
 }
 function add(pcm,stats,channel){
  if(queue.length>=20){pcm.fill(0);issue('処理が追いつかず一部を記録できませんでした。少し間を空けてください。');return}
  const seen=channel==='self'?null:sceneAt?.(stats)
  queue.push({pcm,time:Date.now(),stats:{...stats,seen,channel}})
  waiting(true);void drain()
 }
 function detach(channel,flush){
  const input=channels.get(channel)
  if(!input)return
  channels.delete(channel)
  const {source,node,gate,unwatch,media}=input
  unwatch?.()
  node.port.onmessage=null;node.onprocessorerror=null
  source.disconnect();node.disconnect();node.port.close?.()
  if(flush)gate.flush()
  if(channel==='self')stopTracks(media)
  activity(0,false,channel)
 }
 function disconnect(flush=false){
  inputVersion++;stopWatching?.();stopWatching=null
  for(const channel of [...channels.keys()])detach(channel,flush)
  stopTracks(pendingLocal);pendingLocal=null
  if(stream){stopTracks(stream);stream=null}
  if(context){context.onstatechange=null;context.close().catch(()=>{});context=null}
  online=false
 }
 function cancel(){
  epoch++;abort?.abort();ready=false
  for(const v of queue)v.pcm.fill(0)
  queue=[];duplicate=echoGate();disconnect();waiting(false);idle()
 }
 async function stop(){
  if(!ready){cancel();return}
  disconnect(true)
  if(working||queue.length)await new Promise(done=>listeners.push(done))
  ready=false;duplicate=echoGate()
 }
 // Unlock Web Audio during a user gesture. This does not open a mic.
 function prime(){
  if(!context||context.state==='closed')context=new AudioContext({latencyHint:'interactive'})
  void context.resume().catch(()=>{})
  return context
 }
 function attach(media,channel,failed){
  const track=media.getAudioTracks().find(t=>t.readyState==='live')
  if(!track)throw Error(channel==='meeting'?'会議の音声が終了しました。':'使えるマイクがありません。端末の入力先を確認してください。')
  const source=context.createMediaStreamSource(new MediaStream([track]))
  const node=new AudioWorkletNode(context,'emaki-input',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],
    channelCount:1,channelCountMode:'explicit',channelInterpretation:'speakers'})
  const gate=voiceGate((pcm,stats)=>add(pcm,stats,channel))
  const input={node,source,media,gate}
  channels.set(channel,input)
  if(channel==='self')input.unwatch=watchEnd(media,failed)
  node.port.onmessage=e=>{
   const {pcm,rms}=e.data
   if(channels.get(channel)!==input){pcm.fill(0);return}
   const active=gate.push(pcm,rms)
   activity(rms,active,channel)
  }
  node.onprocessorerror=failed
  // This worklet outputs silence. Playback stays in the meeting itself.
  source.connect(node);node.connect(context.destination)
 }
 function connectSelf(media){
  try{
   attach(media,'self',()=>{
    if(channels.get('self')?.media!==media)return
    detach('self',true);selfChanged(false)
    issue('自分のマイクが切れました。会議の音声だけで続けています。')
   })
   selfChanged(true)
  }catch(e){detach('self',false);stopTracks(media);throw e}
 }
 async function self(enable,choice={}){
  const tick=++inputVersion
  if(!enable){detach('self',true);selfChanged(false);return false}
  if(!ready||!online||!stream)return false
  if(channels.has('self'))return true
  const mic=await openStream(context,false,choice)
  if(tick!==inputVersion||!ready||!online||!stream){stopTracks(mic);return false}
  connectSelf(mic)
  return true
 }
 async function start(withVideo=false,choice={},meeting=null){
  if(!meeting&&openStream===defaultInput&&!isSupported())throw Error('マイクが使えるブラウザで開いてください。')
  if(stream||working||queue.length)throw Error('今の話を描いています。少しあとで試してください。')
  const version=++epoch
  ready=false;online=!!meeting;pendingLocal=meeting?.local;duplicate=echoGate()
  const check=prepare().then(()=>null,e=>e)
  const lost=message=>{
   if(version!==epoch||!stream)return
   if(!ready){cancel();stopped(message);return}
   falling()
   void stop().finally(()=>{if(version===epoch)stopped(message)})
  }
  try{
   prime()
   const running=context.resume().catch(()=>{})
   const s=meeting?.display||await openStream(context,withVideo,choice)
   if(version!==epoch){stopTracks(s);stopTracks(meeting?.local);return false}
   stream=s
   const track=stream.getAudioTracks()[0]
   if(!track||track.readyState==='ended')throw Error(online?'会議の音声が終了しました。':'使えるマイクがありません。端末の入力先を確認してください。')
   if(online){
    if(!stream.getVideoTracks().some(t=>t.readyState==='live'))throw Error('画面共有が終了しました。')
    const off=watchEnd(stream,()=>lost('共有が終了したので、聞き取りを止めました。'))
    const muted=()=>interrupted(!!track.muted)
    track.addEventListener('mute',muted);track.addEventListener('unmute',muted)
    stopWatching=()=>{off();track.removeEventListener('mute',muted);track.removeEventListener('unmute',muted)}
    muted()
   }else{
    const ended=()=>lost('マイクの接続が切れました。つなぎ直して再開してください。')
    track.addEventListener('ended',ended)
    stopWatching=()=>track.removeEventListener('ended',ended)
   }
   let timer
   try{await Promise.race([running,new Promise(resolve=>{timer=setTimeout(resolve,3000)})])}
   finally{clearTimeout(timer)}
   if(version!==epoch)return false
   await context.audioWorklet.addModule(new URL('./listener-worklet.js',import.meta.url))
   if(version!==epoch)return false
   if(context.state!=='running')throw Error('ブラウザの音声入力が止まっています。もう一度お試しください。')
   attach(stream,online?'meeting':'room',()=>lost('音声入力が止まりました。もう一度接続してください。'))
   if(pendingLocal){
    const input=pendingLocal;pendingLocal=null
    try{connectSelf(input)}
    catch{issue('自分のマイクが使えないため、会議の音声だけで続けています。')}
   }
   context.onstatechange=()=>{
    if(!context||version!==epoch||!stream)return
    if(['interrupted','suspended'].includes(context.state)){
     activity(0,false,online?'meeting':'room')
     setTimeout(()=>{
      if(version===epoch&&stream&&context?.state!=='running')lost('音声入力が中断されました。もう一度接続してください。')
     },1600)
    }
   }
   if(withVideo){
    const videoTrack=stream.getVideoTracks().find(t=>t.readyState==='live')
    // A camera fallback must never stop the original display track: its
    // end is also the browser's stop-sharing signal.
    if(videoTrack){
     let live
     try{
      live=online?videoTrack.clone():videoTrack
      if(online){live.enabled=true;videoTrack.enabled=false}
      if(videoOpened)videoOpened([live],online)
      else live.stop()
     }catch{live?.stop();issue('映像を読み取れないので、音声で続けます。')}
    }
   }
   const trouble=await check
   if(version!==epoch)return false
   if(trouble)throw trouble
   ready=true;void drain()
   return true
  }catch(e){
   if(version!==epoch){stopTracks(meeting?.local);return false}
   if(stream!==meeting?.display)stopTracks(meeting?.display)
   cancel()
   if(meeting)throw e
   const message=({
    NotAllowedError:withVideo?'カメラかマイクがオフです。設定を確認するかカメラのチェックを外せます。':'マイクがオフです。ブラウザのサイト設定でマイクを許可して、もう一度お試しください。',
    OverconstrainedError:'選んだ機器が見つかりません。「機材チェック」で選び直してください。',
    NotFoundError:'マイクが見つかりません。端末の入力先を確認してください。',
    NotReadableError:withVideo?'カメラかマイクを開けません。「機材チェック」で一つずつ確認してください。':'マイクを開けませんでした。別のアプリで使用していないか確認してください。',
    SecurityError:'マイクを許可してください。',
    TimeoutError:'準備に時間がかかっています。もう一度お試しください。'
   })[e.name]
   throw Error(message||e.message||'マイクが使えません。')
  }
 }
 return {prime,start,stop,cancel,self,get listening(){return !!stream},get hasSelf(){return channels.has('self')},
  get inputs(){return online?{}:Object.fromEntries((stream?.getTracks()||[]).map(t=>[t.kind,{...infoFor(t),ended:t.readyState==='ended',muted:!!t.muted}]))}}
}
