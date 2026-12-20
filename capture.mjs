import {makeMic,isSupported} from './microphone.mjs'
import {warm,release,progress,prepared} from './speech.mjs'
import {makeCamera} from './sketch/camera.mjs'
import {checkPanel,mountCheck,labelsForDevices} from './sketch/device-check.mjs'
import {$,modal,modalAction,onDismiss,button,toast,esc,dismiss,warn} from './dom.mjs'
import {meetingPanel} from './meeting-panel.mjs'
import {providers} from './meeting.mjs'
import {deviceError} from './devices.mjs'

export function capture({said,table,change,opening}){
 let selection={},withVideo=false,mode='idle',busy=false,epoch=0,lock=null,hold=false
 let meetingKind='',lastKind='meet',portraits=false,selfAllowed=false,askingSelf=false,interrupted=false
 let stopping,arrived
 const notify=()=>change(mode)
 const camera=makeCamera({table,changed:notify,issue:toast})
 const mic=makeMic({
  activity(rms,active,channel){
   const meter=$(channel==='self'?'#selfVolume':'#volume')
   if(meter)meter.style.setProperty('--vol',Math.min(1,Math.sqrt(rms)*3.4))
  },
  phrase(text,at,stats){if(text)said(text,at,stats)},
  issue:msg=>toast(msg,6000),
  waiting(v){busy=v;const label=$('#micState');if(label)label.textContent=state()},
  selfChanged:notify,
  interrupted(v){if(interrupted!==v){interrupted=v;notify()}},
  falling(){
   mode='flushing';releaseLock()
   stopping=new Promise(done=>{arrived=done})
   camera.stop();notify()
  },
  stopped(msg){finish();toast(msg,6000)},
  sceneAt:stats=>camera.during(stats),
  videoOpened:(tracks,online)=>{if(tracks.length)void camera.start(new MediaStream(tracks),{meeting:online})}
 })
 function state(){return interrupted?'会議音声が中断中':busy?'書き起こし中':'聞き取り中'}
 function releaseLock(){lock?.release().catch(()=>{});lock=null}
 async function preventSleep(){
  if(lock&&!lock.released||document.hidden)return
  try{const id=epoch;const next=await navigator.wakeLock?.request('screen')
   if(id===epoch&&mode==='on')lock=next;else next?.release().catch(()=>{})}catch{}
 }
 function check(back){
  if(mode!=='idle')return
  modal('機材チェック',checkPanel(),'wide')
  const exit=()=>{dismiss();if(back)setup()}
  $('#device-check [data-act="close"]').removeAttribute('data-act')
  $('#device-check .buttons button:last-child').onclick=exit
  onDismiss(mountCheck($('#panel'),selection,draft=>{selection=draft;exit()}))
 }
 function setup(){
  if(mode!=='idle')return
  const supported=isSupported()&&typeof WebAssembly==='object'
  modal('マイクで始める',
   '<p>周りの方に、会話が絵と言葉で表示されることを伝え、同意を得てから始めてください。</p>'+
   '<div class="mic-pref"><label class="tick"><input type="checkbox" id="withCam" '+(withVideo?'checked':'')+'> カメラで似顔絵も描く</label><p class="hint" id="cameraHint" '+(withVideo?'':'hidden')+'>初回はさらに約40 MBを読み込みます。姿を拾えない場合は声からしぐさを描きます。</p>'+
   '<p class="hint" id="deviceNames">'+esc(labelsForDevices(selection,!withVideo))+'</p>'+
   button('equipment','使用機器と音量を確認','camera','link')+'</div>'+
   '<p class="hint">音声と映像はこの端末で処理し、録音・録画は残しません。認識した言葉と、選択時は似顔絵の特徴をこのブラウザに自動保存します。</p>'+
   (!prepared()?'<p class="hint">日本語の聞き取り用データは初回約170 MBです。パソコンでの利用をおすすめします。</p>':'')+
   '<p class="warn" role="alert" '+(supported?'hidden':'')+'>この画面ではマイクを使えません。対応ブラウザで開くか、文字でお試しください。</p>'+
   '<div id="loading" hidden><progress max="100" value="0"></progress><p role="status" class="hint"></p></div>'+
   '<div class="buttons">'+button('cancelAudio','戻る')+button('runMic','聞き取りを始める','mic','primary',supported?'':'disabled')+'</div>')
  const cam=$('#withCam')
  cam.onchange=()=>{withVideo=cam.checked;$('#cameraHint').hidden=!withVideo;$('#deviceNames').textContent=labelsForDevices(selection,!withVideo)}
  modalAction('[data-act="runMic"]',async()=>{
   const token=++epoch
   hold=true;mode='preparing';notify()
   const loading=$('#loading')
   loading.hidden=false;cam.disabled=true;$('[data-act="equipment"]').disabled=true
   const unsubscribe=progress(value=>{
    loading.querySelector('progress').value=value
    loading.querySelector('p').textContent=value===100?'マイクの許可を確認しています。':value===95?'日本語の聞き取りを準備中…':'音声用データを準備中　'+value+'%'
   })
   onDismiss(()=>{
    unsubscribe()
    if(hold)cancel()
   })
   try{
    mic.prime()
    await warm()
    if(token!==epoch)return
    await opening()
    if(token!==epoch)return
    if(!await mic.start(withVideo,selection)||token!==epoch)return
    hold=false;mode='on';dismiss();notify();void preventSleep()
   }catch(e){
    if(token!==epoch)return
    hold=false;camera.stop();mic.cancel();mode='idle';notify();unsubscribe()
    loading.hidden=true;cam.disabled=false;$('[data-act="equipment"]').disabled=false
    warn(e.message);$('dialog .warn')?.scrollIntoView({block:'nearest'})
   }
  })
 }
 function finish(){
  meetingKind='';portraits=selfAllowed=askingSelf=interrupted=false;busy=false
  mode='idle';hold=false;camera.stop();releaseLock()
  arrived?.();arrived=null;notify()
 }
 function setupOnline(){
  if(mode!=='idle')return
  meetingPanel({
   initial:lastKind,selection,prime:mic.prime,
   abandon(starting){
    if(starting)cancel()
    else mic.cancel()
   },
   async begin({kind,display,local,portraits:wantsVideo,choice}){
    const token=++epoch
    lastKind=meetingKind=kind;portraits=wantsVideo;mode='preparing';notify()
    mic.prime()
    await warm()
    if(token!==epoch)return false
    await opening()
    if(token!==epoch)return false
    if(!await mic.start(portraits,choice,{display,local})||token!==epoch)return false
    selection=choice;selfAllowed=mic.hasSelf
    mode='on';notify();void preventSleep()
    return true
   }
  })
 }
 async function enableSelf(){
  if(!meetingKind||mode!=='on'||askingSelf)return
  const id=epoch
  askingSelf=true;notify()
  try{
   const ok=await mic.self(true,selection)
   if(id===epoch&&ok)selfAllowed=true
  }catch(e){if(id===epoch&&mode==='on')toast(deviceError('audio',e),6500)}
  finally{if(id===epoch){askingSelf=false;notify()}}
 }
 function toggleSelf(){
  if(!meetingKind||mode!=='on')return
  if(mic.hasSelf||askingSelf){askingSelf=false;void mic.self(false);notify();return}
  if(selfAllowed){void enableSelf();return}
  modal('自分の声も入れる','<p>会議側でミュートしても、こちらのマイクは動きます。オフにするときは「自分の声 オン」を押してください。</p>'+
   '<p class="hint">音の重なりを防ぐため、イヤホンの利用をおすすめします。</p>'+
   '<div class="buttons">'+button('close','キャンセル')+button('acceptSelf','マイクをオンにする','mic','primary')+'</div>')
  $('[data-act="acceptSelf"]').onclick=()=>{dismiss();void enableSelf()}
 }
 async function pause(){
  if(mode==='flushing')return stopping
  if(mode!=='on')return
  const token=epoch
  mode='flushing';notify();releaseLock()
  const stop=mic.stop()
  camera.stop()
  stopping=stop.finally(()=>{if(token===epoch)finish()})
  return stopping
 }
 function cancel(){
  epoch++;mic.cancel();release();finish()
 }
 document.addEventListener('visibilitychange',()=>{
  if(meetingKind){
   if(!document.hidden&&mode==='on')void preventSleep()
   return
  }
  if(document.hidden&&mode==='on'){
   void pause();toast('別の画面に移動したため、聞き取りを一時停止しました。',7500)
  }else if(document.hidden&&mode==='preparing'){dismiss()}
 })
 window.addEventListener('pagehide',()=>{dismiss();cancel()})
 return {setup,setupOnline,toggleSelf,check,pause,cancel,get busy(){return busy},get mode(){return mode},get active(){return mode==='on'},
  get state(){return state()},get interrupted(){return interrupted},get online(){return !!meetingKind},get provider(){return providers[meetingKind]?.short||''},
  get hasSelf(){return mic.hasSelf},get askingSelf(){return askingSelf},
  get description(){return meetingKind?providers[meetingKind].label+'の音声'+(mic.hasSelf?'と自分のマイク':''):labelsForDevices(mic.inputs,!withVideo)},
  get camera(){
   if(!(meetingKind?portraits:withVideo))return ''
   if(camera.on)return camera.count?camera.count+'人の姿を検出':meetingKind?'画面の顔を確認中':'0人の姿を検出'
   return camera.requested?(meetingKind?'映像の準備中':'カメラの準備中'):''
  }}
}
