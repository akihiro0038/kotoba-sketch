// A selection lives only in this tab. There is intentionally no fallback
// to a different camera or microphone when a selected input disappears.
export function inputConstraints(audio,video,choice={}){
 const pin=kind=>choice[kind]?.id?{deviceId:{exact:choice[kind].id}}:{}
 return {
  audio:audio?{...pin('audio'),channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}:false,
  video:video?{...pin('video'),width:{ideal:1280},height:{ideal:720},frameRate:{ideal:18,max:30}}:false
 }
}
export const inputStream=(audio,video,choice)=>navigator.mediaDevices.getUserMedia(inputConstraints(audio,video,choice))
export function infoFor(track){
 const s=track?.getSettings?.()||{}
 return {id:s.deviceId||'',label:track?.label||''}
}
// Chrome can expose a moving "default" alias alongside a physical device.
// Lock to the confirmed hardware only when the browser exposes one unique
// matching input. A label alone isn't enough for identical USB devices.
export function confirmedInput(picked,sources){
 if(!picked||!['default','communications'].includes(picked.id))return picked
 const alias=sources.find(d=>d.deviceId===picked.id)
 if(!alias?.groupId||picked.label&&alias.label&&picked.label!==alias.label)return picked
 const hardware=sources.filter(d=>d.kind===alias.kind&&d.groupId===alias.groupId&&d.deviceId&&!['default','communications'].includes(d.deviceId))
 return hardware.length===1?{id:hardware[0].deviceId,label:hardware[0].label||picked.label}:picked
}
export function deviceError(kind,error){
 const name=kind==='video'?'カメラ':'マイク'
 switch(error?.name){
  case 'NotAllowedError':case 'SecurityError':return name+'が許可されていません。ブラウザのサイト設定を確認してください。'
  case 'NotReadableError':case 'AbortError':return name+'を開けません。ほかのアプリで使用中かもしれません。'
  case 'OverconstrainedError':case 'NotFoundError':return name+'が見つかりません。接続を確認し、機器を選び直してください。'
  default:return name+'を使えません。接続とブラウザの設定を確認してください。'
 }
}
// Keep preview devices independent: a missing camera must not block the
// microphone test. No audio goes to a speaker, the decoder, or a file.
export function previewDevice(kind,{opened,issue,open=inputStream}){
 let generation=0,active=null,cleanup=null,waiting=false
 function stop(){
  generation++
  waiting=false
  const old=active
  active=null
  if(old)for(const t of old.getTracks()){t.onended=null;t.stop()}
  cleanup?.();cleanup=null
 }
 async function start(choice){
  stop()
  const token=generation
  waiting=true
  try{
   const stream=await open(kind==='audio',kind==='video',choice)
   if(token!==generation){for(const t of stream.getTracks())t.stop();return}
   active=stream
   const track=stream.getTracks().find(t=>t.kind===kind&&t.readyState==='live')
   if(!track)throw Object.assign(Error(),{name:'NotFoundError'})
   track.onended=()=>{
    if(token!==generation)return
    stop();issue((kind==='video'?'カメラ':'マイク')+'の接続が切れました。接続し直して確認してください。')
   }
   cleanup=opened(stream,track)
   waiting=false
  }catch(error){
   if(token!==generation)return
   stop();issue(deviceError(kind,error))
  }
 }
 return {start,stop,get active(){return !!active},get waiting(){return waiting}}
}
export function soundLevel(data){
 let sum=0
 for(let i=0;i<data.length;i++)sum+=data[i]*data[i]
 const rms=Math.sqrt(sum/(data.length||1))
 const level=Math.min(1,Math.max(0,(Math.log10(Math.max(.001,rms))+3)/2.5))
 return {level,rms}
}
