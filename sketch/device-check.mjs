import {previewDevice,infoFor,soundLevel,confirmedInput} from '../devices.mjs'
import {icon} from './ui.mjs'

const kinds=['video','audio']
const labels={video:'カメラ',audio:'マイク'}
const on=kind=>kind==='video'?'映像を確認':'音量を確認'
const fallback='ブラウザの既定'
const selector=kind=>'<div class="device-row"><label for="pick-'+kind+'">'+icon(kind==='video'?'camera':'mic')+labels[kind]+'</label>'+
 '<div class="source-row"><select id="pick-'+kind+'"><option value="">'+fallback+'</option></select>'+
 '<button type="button" class="outline" id="test-'+kind+'">'+on(kind)+'</button></div>'+
 '<p id="state-'+kind+'" class="device-state" role="status">未確認</p><p class="active-source" id="source-'+kind+'" hidden></p></div>'
export const checkPanel=()=>'<section id="device-check">'+
 '<p class="foot">確認ボタンを押した機器だけを使います。周りの方に確認してからお試しください。文字起こしや保存はしません。</p>'+
 '<div class="check-grid"><div>'+selector('video')+
 '<div class="test-screen"><video playsinline muted autoplay aria-label="カメラの確認映像" hidden></video><span>'+icon('camera')+'映る範囲を確認できます</span></div></div>'+
 '<div>'+selector('audio')+
 '<div class="test-level" role="meter" aria-label="マイクの入力音量" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>'+
 '<p class="foot">本番の席から話して、緑の目盛りが動くか確認します。スピーカーから音は出ません。</p></div></div>'+
 '<div class="buttons"><button type="button" id="accept-devices" class="primary">この機器を使う</button>'+
 '<button type="button" data-act="close">閉じる</button></div></section>'

export function labelsForDevices(inputs,micOnly=false){
 return kinds.filter(k=>!(k==='video'&&micOnly)).map(k=>{
  const input=inputs[k]
  const suffix=input?.ended?'（停止中）':input?.muted?'（ミュート中）':''
  return labels[k]+'　'+(input?.label||fallback)+suffix
 }).join('\n')
}

export function mountCheck(panel,selection,apply){
 const media=navigator.mediaDevices
 const root=panel.querySelector('#device-check'),find=s=>root.querySelector(s)
 const draft={...selection},controls={},probes={}
 const video=find('video'),meter=find('.test-level'),accept=find('#accept-devices')
 let closed=false,revision=0,ctx=null,levelAt=-Infinity,heardAt=-Infinity
 const drawLevel=level=>{
  const percent=Math.round(level*100)
  meter.firstElementChild.style.transform='scaleX('+level+')'
  meter.setAttribute('aria-valuenow',percent)
 }
 function status(kind,text,error=false){
  const el=controls[kind].state
  if(el.textContent!==text)el.textContent=text
  el.classList.toggle('fault',error)
 }
 function refresh(){
  for(const k of kinds){
   const p=probes[k],button=controls[k].button
   button.textContent=p.waiting?'中止':p.active?'停止':on(k)
   button.setAttribute('aria-pressed',String(p.active))
   controls[k].select.disabled=p.waiting
   const name=controls[k].source
   name.textContent=p.active?draft[k]?.label||'':''
   // Repeat the full name only if the chooser truncates it, or if
   // the browser provides a track label but no device ID.
   name.hidden=!name.textContent||!!draft[k]?.id&&name.textContent.length<=15
  }
  accept.disabled=kinds.some(k=>probes[k].waiting)
 }
 async function list(){
  const token=++revision
  const sources=media?.enumerateDevices?await media.enumerateDevices().catch(()=>[]):[]
  if(token!==revision||closed)return
  for(const kind of kinds){
   const {select}=controls[kind]
   const devices=sources.filter(d=>d.kind===kind+'input'&&d.deviceId)
   if(probes[kind].active)draft[kind]=confirmedInput(draft[kind],devices)
   const picked=draft[kind]
   select.replaceChildren(new Option(fallback,''))
   for(const [i,d] of devices.entries()){
    const name=d.label||(d.deviceId===picked?.id&&picked.label)||labels[kind]+' '+(i+1)
    select.add(new Option(name,d.deviceId))
    if(d.deviceId===picked?.id&&d.label&&!probes[kind].active)draft[kind]={id:d.deviceId,label:name}
   }
   if(picked?.id&&!devices.some(d=>d.deviceId===picked.id)){
    select.add(new Option((picked.label||labels[kind])+(probes[kind].active?'':devices.length?'（未接続）':'（要確認）'),picked.id))
   }
   select.value=picked?.id||''
   select.title=select.selectedOptions[0]?.textContent||fallback
  }
  refresh()
 }
 function closeAudio(){
  const old=ctx;ctx=null
  if(old)old.close().catch(()=>{})
  drawLevel(0)
 }
 function monitor(stream,track){
  const source=ctx.createMediaStreamSource(stream),analyser=ctx.createAnalyser()
  analyser.fftSize=2048
  source.connect(analyser)
  const data=new Float32Array(analyser.fftSize)
  const started=performance.now()
  let timer=0,peak=0
  levelAt=heardAt=-Infinity
  function read(now){
   analyser.getFloatTimeDomainData(data)
   const {level,rms}=soundLevel(data)
   peak=Math.max(peak*.79,level)
   drawLevel(peak)
   if(rms>.0026)levelAt=now
   if(rms>.009)heardAt=now
   status('audio',track.muted?'マイクがミュートされています':ctx.state!=='running'?'音声入力が止まっています。もう一度確認してください。':
    now-heardAt<1400?'音が届いています':now-levelAt<1400?'小さな音が届いています':
    now-started>4500?'音を検出できません。入力先やミュートを確認してください。':'マイクに向かって話してください',
    track.muted||now-started>4500&&now-levelAt>=1400)
   timer=requestAnimationFrame(read)
  }
  timer=requestAnimationFrame(read)
  return ()=>{cancelAnimationFrame(timer);source.disconnect();analyser.disconnect();closeAudio()}
 }
 function preview(stream,track){
  video.muted=true;video.srcObject=stream;video.hidden=false
  const start=performance.now()
  let last=video.currentTime,seen=0
  const update=()=>{
   if(video.currentTime!==last&&video.readyState>=2){last=video.currentTime;seen=performance.now()}
   const present=seen&&performance.now()-seen<1900&&!track.muted
   const stale=performance.now()-start>3800&&!present
   status('video',present?'映像が届いています　'+video.videoWidth+' × '+video.videoHeight:
    stale?'映像が届いていません。カメラの接続を確認してください。':'映像を待っています',stale)
  }
  video.play().catch(()=>{})
  update()
  const timer=setInterval(update,350)
  return ()=>{clearInterval(timer);video.pause();video.srcObject=null;video.hidden=true}
 }
 function stop(kind){
  probes[kind].stop()
  if(kind==='audio')closeAudio()
 }
 async function start(kind){
  stop(kind)
  if(!media?.getUserMedia){status(kind,'このパソコンの Safari か Chrome で開いてください。',true);return}
  if(kind==='audio'){
   try{
    ctx=new AudioContext({latencyHint:'interactive'})
    ctx.resume().catch(()=>{})
   }catch{closeAudio();status(kind,'マイクの音量計を使えません。',true);return}
  }
  status(kind,'ブラウザの許可を待っています')
  const begun=probes[kind].start(draft)
  refresh()
  await begun
  if(!closed)refresh()
 }
 for(const kind of kinds){
  const button=find('#test-'+kind),select=find('#pick-'+kind)
  controls[kind]={button,select,state:find('#state-'+kind),source:find('#source-'+kind)}
  probes[kind]=previewDevice(kind,{
   opened(stream,track){
    const release=kind==='video'?preview(stream,track):monitor(stream,track)
    const actual=infoFor(track)
    draft[kind]={id:actual.id||draft[kind]?.id||'',label:actual.label||draft[kind]?.label||''}
    list()
    return release
   },
   issue(msg){
    if(kind==='audio')closeAudio()
    status(kind,msg,true)
    refresh();list()
   }
  })
  button.onclick=()=>{
   if(probes[kind].active||probes[kind].waiting){stop(kind);status(kind,'確認を停止しました');refresh()}
   else void start(kind)
  }
  select.onchange=()=>{
   select.title=select.selectedOptions[0].textContent
   draft[kind]=select.value?{id:select.value,label:select.selectedOptions[0].textContent}:null
   if(probes[kind].active)void start(kind)
   else status(kind,'未確認')
  }
 }
 media?.addEventListener?.('devicechange',list)
 accept.onclick=()=>apply({...draft})
 list();refresh()
 return ()=>{
  closed=true
  media?.removeEventListener?.('devicechange',list)
  for(const k of kinds)stop(k)
 }
}
