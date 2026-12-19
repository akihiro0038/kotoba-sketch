import {makeMic,isSupported} from './microphone.mjs'
import {warm,release,progress,prepared} from './speech.mjs'
import {makeCamera} from './sketch/camera.mjs'
import {checkPanel,mountCheck,labelsForDevices} from './sketch/device-check.mjs'
import {$,modal,modalAction,onDismiss,button,toast,esc,dismiss,warn} from './dom.mjs'

export function capture({said,table,change,opening}){
 let selection={},withVideo=false,mode='idle',busy=false,epoch=0,lock=null,hold=false
 const notify=()=>change(mode)
 const camera=makeCamera({table,changed:notify,issue:toast})
 const mic=makeMic({
  activity(rms){
   const meter=$('#volume')
   if(meter)meter.style.setProperty('--vol',Math.min(1,Math.sqrt(rms)*3.4))
  },
  phrase(text,at,stats){
   if(text)said(text,at,stats)
  },issue:msg=>toast(msg,6000),
  waiting(v){busy=v;const label=$('#micState');if(label)label.textContent=v?'書き起こし中':'聞き取り中'},
  stopped(msg){camera.stop();mode='idle';releaseLock();notify();toast(msg,6000)},
  sceneAt:stats=>camera.during(stats),
  videoOpened:tracks=>{if(tracks.length)void camera.start(new MediaStream(tracks))}
 })
 function releaseLock(){lock?.release().catch(()=>{});lock=null}
 async function preventSleep(){
  try{const id=epoch;const next=await navigator.wakeLock?.request('screen')
   if(id===epoch&&mode==='on')lock=next;else next?.release().catch(()=>{})}catch{}
 }
 function check(back){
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
 let stopping
 async function pause(){
  if(mode==='flushing')return stopping
  if(mode!=='on')return
  const token=epoch
  mode='flushing';notify();releaseLock()
  const stop=mic.stop()
  camera.stop()
  stopping=stop.finally(()=>{if(token===epoch){mode='idle';notify()}})
  return stopping
 }
 function cancel(){
  epoch++;hold=false;mode='idle';mic.cancel();camera.stop();releaseLock();release();notify()
 }
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&mode==='on'){
   void pause();toast('別の画面に移動したため、聞き取りを一時停止しました。',7500)
  }else if(document.hidden&&mode==='preparing'){dismiss()}
 })
 window.addEventListener('pagehide',()=>{cancel();dismiss()})
 return {setup,check,pause,cancel,get busy(){return busy},get mode(){return mode},get active(){return mode==='on'},
  get description(){return labelsForDevices(mic.inputs,!withVideo)},
  get camera(){return withVideo&&camera.on?camera.count+'人の姿を検出':withVideo&&camera.requested?'カメラの準備中':''}}
}
