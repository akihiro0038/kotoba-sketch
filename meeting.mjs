// No meeting SDK or account. The browser presents its own picker on each
// connection. Never guess the source from a tab title or keep its URL.
export const providers={
 meet:{label:'Google Meet',short:'Meet',surface:'browser',guide:'同じブラウザで会議を開き、参加者の声が聞こえる状態にします。'},
 zoom:{label:'Zoom ブラウザ版',short:'Zoom',surface:'browser',guide:'招待リンクの「ブラウザから参加」で入り、コンピュータの音声に接続します。'},
 desktop:{label:'Zoom アプリ',short:'Zoom',surface:'window',guide:'Zoom アプリで会議に入り、参加者の声が聞こえる状態にします。'}
}
export const onlineReady=()=>!!(globalThis.isSecureContext&&globalThis.navigator?.mediaDevices?.getDisplayMedia&&globalThis.AudioContext&&globalThis.AudioWorkletNode&&globalThis.WebAssembly)
export const surfaceName=kind=>providers[kind]?.surface==='window'?'ウィンドウ':'タブ'
export function constraints(kind,controller){
 const mode=providers[kind]
 if(!mode)throw Error('会議の種類を選んでください。')
 const window=mode.surface==='window'
 return {
  video:{displaySurface:mode.surface,width:{ideal:1440},height:{ideal:900},frameRate:{ideal:10,max:15}},
  audio:{suppressLocalAudioPlayback:false,echoCancellation:false,noiseSuppression:false,autoGainControl:false},
  selfBrowserSurface:'exclude',surfaceSwitching:'exclude',monitorTypeSurfaces:'exclude',
  systemAudio:'exclude',windowAudio:window?'window':'exclude',
  ...(controller?{controller}:{})
 }
}
export function stopTracks(stream){
 for(const t of stream?.getTracks()||[])try{t.stop()}catch{}
}
export function inspectDisplay(stream,kind){
 const video=stream?.getVideoTracks().find(t=>t.readyState==='live')
 const audio=stream?.getAudioTracks().find(t=>t.readyState==='live')
 const type=video?.getSettings?.()?.displaySurface
 const target=surfaceName(kind)
 if(!video)throw Error('共有が終了しています。もう一度会議の'+target+'を選んでください。')
 if(type!==providers[kind]?.surface){
  if(type==='monitor')throw Error('画面全体は使いません。会議の'+target+'だけを選んでください。')
  if(!type)throw Error('共有元の種類を確認できません。パソコンの Chrome で会議のタブを選んでください。')
  throw Error(kind==='desktop'?'Zoom アプリのウィンドウを選んでください。ブラウザで参加中なら「Zoom ブラウザ版」に切り替えます。':'「タブ」から会議を選んでください。ウィンドウや画面全体は選ばずに進めます。')
 }
 if(!audio)throw Error(kind==='desktop'?
  'Zoom の音声が届いていません。ウィンドウの音声を共有できない場合は、ブラウザ版で参加し直してください。':
  '会議の音声が含まれていません。会議のタブを選び、「タブの音声も共有」をオンにしてください。')
 return {video,audio}
}
export function screenError(e){
 switch(e?.name){
  case 'NotAllowedError':case 'AbortError':return '共有を開始していません。選択を取り消した場合は、もう一度選べます。許可されない場合はブラウザとパソコンの画面共有設定を確認してください。'
  case 'NotReadableError':return '会議の画面を開けません。画面共有の許可と、会議が開いているかを確認してください。'
  case 'NotFoundError':return '共有できる画面が見つかりません。会議を先に開いてください。'
  case 'InvalidStateError':return 'このページを手前に表示してから、もう一度会議を選んでください。'
  case 'OverconstrainedError':case 'TypeError':case 'SecurityError':return 'この環境では会議の音声を共有できません。最新版のパソコン用 Chrome でお試しください。'
  default:return e?.message||'会議を開けませんでした。もう一度選び直してください。'
 }
}
// This must be called synchronously in the click handler, before any await.
// Both the surface type and presence of audio are checked *after* permission.
export async function requestDisplay(kind,media=navigator.mediaDevices){
 let controller,stream
 try{
  if(typeof CaptureController==='function'){
   try{
    controller=new CaptureController()
    controller.setFocusBehavior('focus-capturing-application')
   }catch{controller=undefined}
  }
  stream=await media.getDisplayMedia(constraints(kind,controller))
  const {video}=inspectDisplay(stream,kind)
  // The picker always returns video. Unless the participant explicitly
  // requests portraits, keep it black and never attach it to a consumer.
  video.enabled=false
  return stream
 }catch(e){
  stopTracks(stream)
  throw Error(screenError(e))
 }
}
export function watchEnd(stream,callback){
 let watching=true
 const events=[]
 function finish(){
  if(!watching)return
  clear()
  callback()
 }
 function clear(){
  watching=false
  for(const [item,event] of events)item.removeEventListener(event,finish)
 }
 const on=(item,event)=>{
  if(!item?.addEventListener)return
  item.addEventListener(event,finish);events.push([item,event])
 }
 for(const track of stream.getTracks())on(track,'ended')
 on(stream,'inactive')
 return clear
}

// Gate potential acoustic echoes only across different sources while their
// actual speech intervals overlap. Two later speakers repeating a sentence
// should still be counted. Only short-lived normalized text is compared.
function identity(line){
 return line.normalize('NFKC').replace(/[。、,！!？?\s]/gu,'').replaceAll('分か','わか').replaceAll('子供','子ども').toLowerCase()
}
export function echoGate(){
 let recent=[]
 return (text,channel,at,stats)=>{
  if(!['meeting','self'].includes(channel)||!text)return false
  const normalized=identity(text)
  if(normalized.length<4)return false
  const end=at-1000*(stats?.trailing||0)
  const start=end-Math.max(140,1000*(stats?.voiced||stats?.duration||1))
  recent=recent.filter(turn=>end-turn.end<10000).slice(-10)
  const repeat=recent.some(turn=>turn.channel!==channel&&turn.normalized===normalized&&
    Math.abs(turn.end-end)<1250&&Math.min(turn.end,end)-Math.max(turn.start,start)>-100)
  if(!repeat)recent.push({normalized,channel,start,end})
  return repeat
 }
}
export const inputName=channel=>channel==='meeting'?'会議音声':channel==='self'?'自分のマイク':''
