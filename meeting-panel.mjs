import {$,modal,onDismiss,button,esc,dismiss} from './dom.mjs'
import {icon} from './sketch/ui.mjs'
import {providers,onlineReady,requestDisplay,inspectDisplay,surfaceName,stopTracks,watchEnd} from './meeting.mjs'
import {inputStream,deviceError,soundLevel,confirmedInput,infoFor} from './devices.mjs'
import {prepared,progress} from './speech.mjs'

function levels(context,track,box){
 const source=context.createMediaStreamSource(new MediaStream([track]))
 const analyser=context.createAnalyser()
 analyser.fftSize=2048
 source.connect(analyser)
 const data=new Float32Array(analyser.fftSize)
 const meter=box.querySelector('span'),status=box.querySelector('small')
 let frame,heard=false
 function show(){
  analyser.getFloatTimeDomainData(data)
  const {level,rms}=soundLevel(data)
  meter.style.setProperty('--level',String(level))
  if(rms>.003)heard=true
  const message=track.muted?'入力が中断しています':heard?'音声を確認しました':'声を待っています'
  if(status.textContent!==message)status.textContent=message
  box.classList.toggle('heard',heard&&!track.muted)
  frame=requestAnimationFrame(show)
 }
 show()
 return ()=>{cancelAnimationFrame(frame);source.disconnect();analyser.disconnect();data.fill(0)}
}
const meter=id=>'<div id="'+id+'" class="checkSound"><span aria-hidden="true"></span><small role="status"></small></div>'

export function meetingPanel({initial,selection,prime,abandon,begin}){
 const supported=onlineReady()
 let kind=initial,display,local,context,choice={...selection},token=0,version=0,starting=false,closed=false,transferred=false
 let offDisplay,offLocal,endSound,endMic,unsub
 modal('オンライン会議で始める',
  '<div class="meetingBox"><div id="pickStep">'+
  '<p>参加者の同意を得てから、会議の画面と音声をこのアプリに共有してください。</p>'+
  '<div class="sourceTabs" role="group" aria-label="会議の種類">'+Object.entries(providers).map(([key,p])=>
   '<button type="button" data-kind="'+key+'">'+esc(p.label)+'</button>').join('')+'</div>'+
  '<div class="guide"><div class="guideRow"><b>1</b><p id="prepareMeeting"></p></div>'+
  '<div class="guideRow"><b>2</b><p id="chooseMeeting"></p></div></div>'+
  '<p class="hint" id="meetingNote"></p>'+
  (!supported?'<p class="warn">この環境では会議の共有を利用できません。パソコンの Chrome でこのページを開いてください。</p>':'')+
  '</div><div id="checkStep" hidden>'+
  '<div class="sharedSound"><div class="meetingRow">'+icon('online')+'<strong id="sourceTitle"></strong><small class="connected">共有中</small></div>'+
  meter('onlineSound')+'<p class="hint">相手の声でメーターが動かなければ、音声付きで共有し直してください。</p></div>'+
  '<div class="meetingOption"><label class="tick"><input id="alsoSelf" type="checkbox">自分の声も入れる</label>'+
  '<p class="hint">会議側でミュートしても、このマイクは動きます。イヤホン推奨です。</p>'+
  '<div id="micPreview" hidden><select id="onlineInput" aria-label="自分のマイク"></select>'+meter('localSound')+'</div></div>'+
  '<div class="meetingOption"><label class="tick"><input id="alsoFaces" type="checkbox">会議画面から似顔絵としぐさを描く</label>'+
  '<p class="hint">画面の顔が見えないときは、話し方からしぐさを描きます。初回は約40 MB追加です。</p>'+
  '<video id="meetingPreview" hidden playsinline autoplay muted aria-label="共有中の会議画面の確認"></video></div>'+
  '<p class="hint">会議に戻っても描き続けます。終了時や別のページに移る前に「共有を終了」を押してください。</p>'+
  '</div>'+
  '<div id="onlineLoad" hidden><progress max="100" value="0"></progress><p role="status" class="hint"></p></div>'+
  '<p class="hint handling">'+icon('shield')+'<span>録音・録画は残しません。文字と似顔絵の特徴はこのブラウザに保存します。'+(prepared()?'':'初回は日本語の認識用に約170 MBを読み込みます。')+'</span></p>'+
  '<p class="warn meetingError" role="alert" hidden></p>'+
  '<div class="buttons">'+button('close','閉じる','','','id="closeOnline"')+
  '<button type="button" id="selectAgain" hidden>選び直す</button>'+
  '<button type="button" id="chooseSource" class="primary" '+(supported?'':'hidden')+'></button>'+
  '<button type="button" id="startOnline" hidden class="primary">'+icon('pen')+'描き始める</button></div></div>','meeting')
 const choose=$('#chooseSource'),back=$('#selectAgain'),run=$('#startOnline'),self=$('#alsoSelf'),faces=$('#alsoFaces')
 const preview=$('#meetingPreview'),inputs=$('#onlineInput'),err=$('.meetingError')
 const tabs=[...document.querySelectorAll('.sourceTabs button')]
 const fail=msg=>{err.textContent=msg;err.hidden=!msg;if(msg)err.scrollIntoView({block:'nearest'})}
 function pick(next){
  kind=next;fail('')
  const window=kind==='desktop',noun=surfaceName(kind)
  tabs.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.kind===kind)))
  $('#prepareMeeting').textContent=providers[kind].guide
  $('#chooseMeeting').innerHTML=window?'「ウィンドウ」で会議を選び、<strong>ウィンドウの音声</strong>をオンにして共有します。':
    '次の画面で会議のタブを選び、<strong>「タブの音声も共有」</strong>をオンにします。'
  $('#meetingNote').textContent=window?'「システム音声」は選ばないでください。ウィンドウだけの音声を選べない場合は Zoom ブラウザ版でお試しください。':
   kind==='zoom'?'パソコンの Chrome を推奨します。主催者の設定でブラウザからの参加を選べないことがあります。':'パソコンの Chrome を推奨します。自分の声や似顔絵は次の画面で選べます。'
  choose.innerHTML=icon('online')+'会議の'+noun+'を選ぶ'
 }
 function closeLocal(){
  version++;offLocal?.();offLocal=null;endMic?.();endMic=null
  stopTracks(local);local=null
  $('#micPreview').hidden=true;run.disabled=false
 }
 function detachPreview(){
  endSound?.();endSound=null;endMic?.();endMic=null
  preview.pause();preview.srcObject=null;preview.hidden=true
 }
 function release(){
  token++;unsub?.();unsub=null;offDisplay?.();offDisplay=null;offLocal?.();offLocal=null
  detachPreview()
  if(transferred)return
  closeLocal()
  stopTracks(display);display=null
  if(context||starting)abandon(starting)
  context=null;starting=false
 }
 function reset(msg){
  release()
  $('#pickStep').hidden=false;$('#checkStep').hidden=true;$('#onlineLoad').hidden=true
  run.hidden=back.hidden=true;choose.hidden=!supported
  choose.disabled=run.disabled=self.disabled=faces.disabled=inputs.disabled=false
  self.checked=faces.checked=false
  tabs.forEach(btn=>btn.disabled=false)
  $('#closeOnline span').textContent='閉じる'
  $('#overlay').scrollTop=0
  if(msg)fail(msg)
  else{fail('');choose.focus({preventScroll:true})}
 }
 onDismiss(()=>{closed=true;release()})
 tabs.forEach(btn=>btn.onclick=()=>pick(btn.dataset.kind))
 pick(kind)
 back.onclick=()=>reset()
 choose.onclick=async()=>{
  if(closed||choose.disabled)return
  fail('');choose.disabled=true;tabs.forEach(btn=>btn.disabled=true)
  const id=++token
  try{
   context=prime()
   // Keep the picker call in this click, before waiting for anything.
   const media=await requestDisplay(kind)
   if(id!==token||closed){stopTracks(media);return}
   display=media
   const {audio}=inspectDisplay(display,kind)
   offDisplay=watchEnd(display,()=>reset('共有が終了しました。会議を選び直せます。'))
   $('#sourceTitle').textContent=providers[kind].label+'の音声'
   endSound=levels(context,audio,$('#onlineSound'))
   $('#pickStep').hidden=choose.hidden=true;$('#checkStep').hidden=back.hidden=run.hidden=false
   $('#closeOnline span').textContent='共有を終了'
   $('#overlay').scrollTop=0
   self.focus({preventScroll:true})
  }catch(e){if(id===token&&!closed)reset(e.message)}
 }
 async function localPreview(){
  closeLocal();fail('')
  if(!self.checked||!display)return
  const id=version
  run.disabled=true;inputs.disabled=true
  try{
   const own=await inputStream(true,false,choice)
   if(closed||id!==version){stopTracks(own);return}
   local=own
   const track=own.getAudioTracks()[0]
   if(!track||track.readyState!=='live')throw Error()
   offLocal=watchEnd(own,()=>{
    if(id!==version||closed)return
    self.checked=false;closeLocal()
    fail('自分のマイクが切れました。会議の音声だけでも始められます。')
   })
   endMic=levels(context,track,$('#localSound'))
   $('#micPreview').hidden=false
   const list=await navigator.mediaDevices.enumerateDevices().catch(()=>[])
   if(id!==version||closed)return
   const selected=confirmedInput(infoFor(track),list)
   choice={...choice,audio:selected}
   const devices=list.filter(d=>d.kind==='audioinput'&&d.deviceId)
   if(!devices.some(d=>d.deviceId===selected.id))devices.unshift({deviceId:selected.id,label:selected.label||'使用中のマイク'})
   inputs.replaceChildren(...devices.map((item,i)=>new Option(item.label||'マイク '+(i+1),item.deviceId,false,item.deviceId===selected.id)))
   inputs.disabled=devices.length<2
  }catch(e){
   if(id!==version||closed)return
   self.checked=false;choice={...choice,audio:null};closeLocal()
   fail(deviceError('audio',e)+' 会議の音声だけでも始められます。')
  }finally{if(id===version)run.disabled=false}
 }
 self.onchange=localPreview
 inputs.onchange=()=>{choice={...choice,audio:{id:inputs.value}};void localPreview()}
 faces.onchange=()=>{
  const video=display?.getVideoTracks()[0]
  if(!video)return
  video.enabled=faces.checked
  preview.hidden=!faces.checked
  if(!faces.checked){preview.pause();preview.srcObject=null;return}
  preview.srcObject=new MediaStream([video])
  preview.muted=true
  const id=token
  void preview.play().catch(()=>{
   if(id===token&&!closed&&!starting&&faces.checked)fail('映像を確認できません。音声だけでも始められます。')
  })
 }
 run.onclick=async()=>{
  if(starting||closed||!display||run.disabled)return
  const id=token
  fail('');starting=true;detachPreview()
  run.hidden=back.hidden=$('#checkStep').hidden=true;$('#onlineLoad').hidden=false
  $('#closeOnline span').textContent='準備をやめて共有を終了'
  unsub=progress(value=>{
   $('#onlineLoad progress').value=value
   $('#onlineLoad p').textContent=value===100?'会議の音声に接続しています…':value===95?'日本語の聞き取りを準備中…':'音声用データを準備中　'+value+'%　完了後に聞き取りが始まります。'
  })
  try{
   inspectDisplay(display,kind)
   const ok=await begin({kind,display,local,portraits:faces.checked,choice})
   if(id!==token||closed)return
   if(!ok){reset('共有が終了しました。もう一度会議を選んでください。');return}
   transferred=true;dismiss()
  }catch(e){if(id===token&&!closed)reset(e.message)}
 }
}
