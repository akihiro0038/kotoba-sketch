import {$,esc,button,tool,modal,dismiss,toast,warn,modalAction,alertText} from './dom.mjs'
import {icon} from './sketch/ui.mjs'
import {combine} from './sketch/collection.mjs'
import {clean,splitTurns,inspect,clearWords} from './sketch/phrases.mjs'
import {chooseFigure,figureOnly} from './sketch/figure.mjs'
import {samples} from './examples.mjs'
import {limit,all,create,writer} from './shelf.mjs'
import {preparePaper as readPaper,renderer,muralPlan,png,spot} from './drawing.mjs'
import {capture} from './capture.mjs'
import {inputName} from './meeting.mjs'
import {library,backup} from './gallery.mjs'
import {checkWords} from './review.mjs'

document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon))
const field=$('#message'),form=$('#add'),sheet=$('#sheet'),overlay=$('#overlay'),studio=$('#studio')
let view='home',book,save,ink,combined,plan,demo,timer=null,adding=false,unsaved=false,openedFrom='home'
let undo=[],snapshot,locking=false,immersed=false,viewId=0,wasListening=false
// Recognition alternatives stay temporary and out of the gallery and exports.
const guesses=new WeakMap()
const screen=renderer(sheet,$('#paperBox'),seq=>guard(()=>review(seq)),controls)
const audio=capture({
 said:(line,time,stats)=>append(line,time,stats),
 table:people=>{
  if(!book||demo||!people.length)return
  book.table=people.map(figureOnly).filter(Boolean).slice(0,6)
  if(book.entries.length)save?.put()
  if(!screen.whole)screen.live(ink,book.table)
 },
 change(){
  if(book&&view==='studio'){
   if(audio.active&&!wasListening&&!field.value)adding=false
   wasListening=audio.active
   controls()
  }
 },
 opening(){
  if(view==='home')start(create($('#theme').value),false)
  else if(screen.whole)paint()
 }
})
const gallery=library({
 leave:home,
 newPage(){select('gallery')},
 open:async item=>{await preparePaper();start(item,item.state==='draft')},
 project:async(items,theme)=>{
  await preparePaper()
  if(!$('#together'))return
  const next=muralPlan(items,{theme})
  dismiss();select('studio')
  combined=items;ink=plan=next
  gallery.dispose()
  screen.poster(plan,true);controls()
 }
})
async function preparePaper(){
 const mark=setTimeout(()=>{
  const bar=$('#status')
  if(bar.hidden&&!overlay.open){toast('イラストを準備しています…',40000);bar.dataset.loading='1'}
 },280)
 try{await readPaper()}finally{
  clearTimeout(mark)
  const bar=$('#status')
  if(bar.dataset.loading){delete bar.dataset.loading;bar.hidden=true}
 }
}
async function guard(fn){
 if(locking)return
 locking=true
 try{await fn()}catch(e){console.error(e);if(overlay.open)warn(e.message);else toast(e.message||'操作を完了できません。もう一度お試しください。',6000)}
 finally{locking=false}
}
function select(which){
 view=which;viewId++
 for(const k of ['home','gallery','studio'])$('#'+k).hidden=k!==which
 document.body.classList.toggle('drawing',which==='studio')
 document.title=(which==='gallery'?'ギャラリー｜':'')+'ことばのスケッチ'
 $('#status').hidden=true
 window.scrollTo(0,0)
}
async function resume(){
 const id=viewId
 let draft=null
 try{draft=(await all()).find(b=>b.state==='draft')}catch{}
 if(id!==viewId)return
 snapshot=draft
 const el=$('#resume')
 el.hidden=!draft
 el.innerHTML=draft?button('resume','「'+draft.theme+'」の続きを描く','undo','link'):''
}
function home(){
 select('home')
 void resume()
}
function flushDemo(){clearTimeout(timer);timer=null}
function start(item,write=false,example=null){
 openedFrom=view
 gallery.dispose()
 select('studio')
 combined=plan=null;book=item;demo=example;adding=write;undo=[];unsaved=false
 field.value='';autosize()
 save=demo?null:writer(book,e=>{
  if(!unsaved)toast(e.name==='Error'?e.message:alertText,6500)
  unsaved=true;controls()
 })
 if(demo)playDemo(true)
 else{
  paint()
  if(write){autosize();field.focus({preventScroll:true})}
 }
}
function paint(arrivals=[],speaker=null){
 plan=null;ink=combine([book])
 sheet.setAttribute('aria-label',book.theme+'。'+ink.count+'件の発言。'+ink.stories.map(x=>x.title).join('、'))
 screen.live(ink,book.table,arrivals,speaker)
 controls()
}
function stash(){if(!demo)save?.put()}
function undoable(){
 undo.push({entries:book.entries,table:book.table,theme:book.theme,title:book.title})
 if(undo.length>25)undo.shift()
}
function apply(next,seq,message){
 undoable()
 book.entries=next
 stash()
 paint(seq?[seq]:[])
 toast(message+'。「元に戻す」で取り消せます。')
}
function append(line,at,stats){
 if(!book)return false
 const {entries,hidden}=splitTurns(line,!!stats)
 if(!entries.length){
  toast(hidden?'個人情報の可能性がある発言は記録しませんでした。':'もう少し詳しく入力してください。');return false
 }
 if(entries.length+book.entries.length>limit){
  if(stats)void audio.pause()
  toast('一回に描けるのは4,000件までです。保存して新しい回を始めてください。',6100)
  return false
 }
 const count=book.entries.length
 const more=entries.map((text,i)=>{
  const row={text,at:at+i}
  if(stats){
   if(inputName(stats.channel))row.channel=stats.channel
   if(stats.weak)row.weak=true
   if(entries.length===1&&stats.alternatives?.length){
    const options=stats.alternatives.map(v=>splitTurns(v,true)).filter(v=>!v.hidden&&v.entries.length===1&&v.entries[0]!==text)
    if(options.length)guesses.set(row,options.map(v=>v.entries[0]))
   }
   const role=inspect(text).role
   row.figure=chooseFigure({seq:count+i+1,words:text,kind:role==='offer'?'idea':role,strength:stats.energy},stats.seen)
  }
  return row
 })
 if(!demo)undoable()
 book.entries=book.entries.concat(more)
 const seen=stats?.seen,match=book.table[seen?.seat]?.face
 // This cue lives for the drawing animation only. No seat, person id or
 // camera coordinates go to the gallery or to the exported transcript.
 const speaker=stats?.channel==='meeting'&&seen?.face&&seen.seats===book.table.length&&
  match&&seen.face.shirt===match.shirt&&seen.face.hair===match.hair?
  {seat:seen.seat,seats:seen.seats,seq:count+1,figure:more[0].figure}:null
 stash();paint(more.map((_,i)=>count+i+1),speaker)
 if(hidden)toast('個人情報の可能性がある'+hidden+'件を除いて追加しました。',5500)
 return true
}
function playDemo(initial=false){
 flushDemo()
 if(!demo)return
 const take=initial?3:1
 const lines=demo.sample.lines.slice(demo.pos,demo.pos+take)
 if(!lines.length)return
 demo.pos+=lines.length
 if(demo.pos<demo.sample.lines.length)timer=setTimeout(()=>playDemo(),2050)
 append(lines.join('\n'),Date.now())
}
function getPlan(){
 if(!plan)plan=muralPlan([book],{single:true})
 return plan
}
function countLabel(){
 if(combined)return combined.length+'回・'+ink.count+'件'
 return ink.count+'件の発言'
}
const portrait=matchMedia('(max-width: 620px) and (orientation: portrait) and (min-height: 540px)')
let feedKey,feedLength
function mobileList(){
 const box=$('#feed')
 const on=portrait.matches&&!!ink?.count
 studio.classList.toggle('withFeed',on)
 if(!on){box.replaceChildren();feedKey=null;return}
 if(feedKey===ink)return
 const atTop=box.scrollTop<24
 feedKey=ink
 const uncertain=ink.context.overall.counts.uncertain
 const rows=ink.rows.slice(-40).reverse()
 const tag=combined?'div':'button'
 box.innerHTML='<header><b>最近の発言</b><span class="push"></span>'+
  (combined?'<small>'+countLabel()+'</small>':(uncertain?button('unclear','要確認 '+uncertain,'','unclear'):'')+button('words',countLabel(),'book','link'))+
  '</header>'+rows.map(r=>'<'+tag+' class="feedRow" '+(combined?'':'type="button" data-act="feedItem" data-seq="'+r.seq+'"')+'>'+
   '<canvas aria-hidden="true" width="112" height="104"></canvas><span><b>'+esc(r.title)+'</b>'+
   (r.uncertain?'<em>要確認</em>':'')+ (combined?'<small>第'+r.round+'回</small>':'')+
   '<span>'+esc(r.source)+'</span></span>'+(combined?'':icon('pen'))+'</'+tag+'>').join('')
 box.querySelectorAll('canvas').forEach((c,i)=>spot(c,rows[i].image))
 if(atTop||!feedLength)box.scrollTop=0
 feedLength=rows.length
}
portrait.addEventListener('change',()=>{if(view==='studio')mobileList()})
function controls(){
 if(view!=='studio'||!ink)return
 mobileList()
 const multi=!!combined,whole=screen.whole,mic=audio.active,waiting=audio.mode==='flushing'
 const empty=!ink.count,online=mic&&audio.online
 $('#endInFocus').hidden=!online||!immersed
 studio.classList.toggle('online',online)
 const uncertain=ink.context.overall.counts.uncertain
 const hasNext=demo&&demo.pos<demo.sample.lines.length
 const title=book?.theme||plan.overall.theme
 document.title=(online?(audio.interrupted?'！':'● ')+audio.provider+(audio.hasSelf?' 自分の声オン':'')+' '+(audio.interrupted?'会議音声が中断中':'聞き取り中')+'｜':'')+title+'｜ことばのスケッチ'
 const status=unsaved?'<span class="error-text">未保存</span>':demo?'<span class="tag">デモ</span>':multi?'':''
 const counter=multi?'<span class="hint">'+countLabel()+'</span>':
  button('words',countLabel(),'book','counter',empty?'disabled':'')+
  (uncertain?button('unclear','要確認 '+uncertain,'','unclear'):'')
 $('#toolbar').innerHTML=tool('leave',multi||openedFrom==='gallery'?'ギャラリーに戻る':'ホームに戻る','back')+
   status+(multi?'<strong class="stageTitle">'+esc(title)+'</strong>':button('rename',title,'pen','stageTitle','title="テーマを変更"'))+
   '<span class="push"></span>'+counter+tool('focus','全画面で表示','full')+
   (!multi?button('save',online?'終了して保存':'保存','save','primary save',empty||waiting?'disabled':''):'')+
   tool('menu','その他の操作','more')
 form.hidden=!adding||!!demo||whole||multi
 const cap=$('#caption'),welcome=$('#welcome')
 welcome.hidden=!empty||!book
 welcome.textContent=mic?'会話が聞こえたら、ここから描き始めます。':'ひとこと描いてみましょう。'
 cap.hidden=empty||whole
 if(!cap.hidden){
  const row=ink.rows.at(-1)
  cap.innerHTML='<button type="button" data-act="last" title="最新の発言を直す"><b>'+esc(row.title)+'</b>'+(inputName(row.channel)?'<small>'+inputName(row.channel)+'</small>':'')+'<span>'+esc(row.source)+'</span>'+icon('pen')+'</button>'
 }
 let body=''
 if(whole){
  body=(!multi?button('live','描く画面へ','back'):'')+
   '<div class="zoom">'+tool('shrink','縮小','minus')+tool('center','全体を表示','center')+tool('enlarge','拡大','plus')+'</div>'+
   button('replay',screen.playing?'最後まで見る':'もう一度再生',screen.playing?'next':'restart','pale')+
   button('image','画像を保存','down','primary')
 }else{
  if(demo){
   body=hasNext?button('pauseDemo',timer?'一時停止':'続きから再生',timer?'pause':'play','outline')+button('finishDemo','最後まで見る','next'):
    button('again','もう一度','restart','outline')+button('own','自分で描く','plus')
  }else{
   if(online){
    body='<div class="meterInfo onlineMeter'+(audio.interrupted?' disconnected':'')+'" title="'+esc(audio.description)+'"><b>'+audio.provider+'</b><span id="volume"></span><strong id="micState">'+audio.state+'</strong>'+
     (audio.camera?'<small>'+esc(audio.camera)+'</small>':'')+'</div>'+
     '<button type="button" class="selfToggle" data-act="toggleSelf" aria-pressed="'+audio.hasSelf+'" title="会議のミュートとは別に動きます">'+
     icon(audio.hasSelf?'mic':'micOff')+(audio.askingSelf?'マイクを取り消す':audio.hasSelf?'自分の声 オン':'自分の声 オフ')+
     (audio.hasSelf?'<span id="selfVolume"></span>':'')+'</button>'+button('pause','共有を終了','end','stop')
   }else body=mic?'<div class="meterInfo" title="'+esc(audio.description)+'"><span id="volume"></span><strong id="micState">'+(audio.busy?'書き起こし中':'聞き取り中')+'</strong>'+
    (audio.camera?'<small>'+esc(audio.camera)+'</small>':'')+'</div>'+button('pause','一時停止','pause','stop'):
    waiting?'<span class="hint">最後の発言を描いています…</span>':
    button('voice',empty?'マイクで話す':'マイク','mic',adding?'outline':'primary')+
    button('meeting','オンライン会議','online','outline')
   body+=button('type','文字入力','type',adding?'pale current':'','aria-pressed="'+adding+'"')
   if(undo.length)body+=tool('undo','元に戻す','undo')
  }
  body+='<span class="push"></span>'
  if(!empty){
   if(screen.condensed)body+='<span class="hint priority">最近の話題を表示中</span>'
   body+=button('all',online?'終了して全体を見る':'全体を見る','outline','pale',waiting?'disabled':'')+tool('image','画像を保存','down')
  }
 }
 $('#controls').innerHTML=body
}
async function rest(){
 flushDemo()
 await audio.pause()
 controls()
}
function autosize(){
 field.style.height='auto'
 field.style.height=Math.min(Math.max(48,field.scrollHeight+3),Math.max(80,window.innerHeight*.23))+'px'
}
function addTyped(){
 if(!field.value.trim()){field.focus();return false}
 if(!append(field.value,Date.now()))return false
 field.value='';autosize();field.focus({preventScroll:true});return true
}
form.onsubmit=e=>{e.preventDefault();addTyped()}
field.oninput=autosize
field.onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&!e.shiftKey&&matchMedia('(pointer:fine)').matches){
  e.preventDefault();addTyped()
 }
}
$('#theme').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)guard(()=>action('text'))}
async function review(seq,unclear=false){
 if(!book||!ink.count)return
 if(!audio.online||!audio.active)await rest()
 // Online audio may arrive while a correction is in progress. Only
 // replace the reviewed prefix and keep any speech that came in later.
 const n=book.entries.length
 const update=(next,which,message)=>apply(next.concat(book.entries.slice(n)),which,message)
 checkWords({...book,entries:book.entries.slice()},ink,update,seq,unclear,guesses,audio.active&&audio.online)
}
async function saveRound(){
 await rest()
 if(field.value.trim()&&!addTyped())return
 if(!ink.count)return
 const name=book.title||book.theme
 modal('この回を保存','<p>このブラウザのギャラリーに保存します。'+(demo?'デモ用の会話も含まれます。':'')+'</p>'+
   '<label class="field">ギャラリーでの名前<input id="bookName" value="'+esc(name)+'" maxlength="64"></label>'+
   '<p class="warn" role="alert" hidden></p><div class="buttons">'+button('export','記録ファイルを保存','down','link')+
   '<span class="push"></span>'+button('commit','保存する','save','primary')+'</div>')
 modalAction('[data-act="commit"]',async()=>{
  const id=book.id
  book.title=clean($('#bookName').value)||name
  book.state='saved'
  if(demo){demo=null;save=writer(book,()=>{unsaved=true})}
  await save.put()
  try{await save.flush()}catch(e){controls();return warn(e.name==='Error'?e.message:alertText)}
  if(id!==book?.id)return
  unsaved=false;dismiss();await leave('gallery');toast('ギャラリーに保存しました')
 })
 $('#bookName').select()
}
function help(){
 modal('使い方','<div class="instructions">'+
  '<h3>好きなテーマで始める</h3><p>テーマは空欄でも大丈夫。日本語をマイクで話すか、文字で入力します。会議のメモも、まとめて貼り付けられます。</p>'+
  '<h3>オンライン会議で描く</h3><p>パソコンの Chrome で Google Meet か Zoom のブラウザ版に参加します。「オンライン会議で始める」で会議のタブを選び、タブの音声を共有してください。Zoom アプリはウィンドウの音声を共有できる場合に使えます。</p>'+
  '<p>参加者の声は会議から取り込みます。自分のマイクは任意で、会議のミュートとは別に動きます。似顔絵は会議画面に見える人から描きます。本人の特定はしません。</p>'+
  '<p>描き始めたら会議に戻れます。会議を退出しても共有は続くことがあります。終了時はこのアプリで「共有を終了」を押してください。</p>'+
  '<h3>話のつながりを見直す</h3><p>共通する言葉と直前の話から、話題と挿絵を選びます。吹き出しや発言数を押すと、元の言葉を確認できます。聞き違いや話題のずれは、そこで直せます。</p>'+
  '<h3>みんなで一枚に</h3><p>「全体を見る」で一回分の絵を拡大できます。何回か話したらギャラリーで選んで、一枚にまとめましょう。</p>'+
  '<details><summary>記録とプライバシー</summary><p>録音と録画は残しません。文字起こしと似顔絵の特徴は、この端末のブラウザに自動保存します。デモは「保存する」を押すまで残りません。別の端末とは自動で同期しません。</p>'+
  '<p>「マイクで始める」では別のタブに移動すると聞き取りが止まります。短い相づちや連絡先らしき発言は一部除きます。すべての個人情報を見分けられるわけではありません。投影や共有前に内容を確認してください。</p>'+
  '<p>ブラウザのデータを消すと記録も消えます。大事な回は「記録ファイルを保存」で手元に残し、ギャラリーの「記録を開く」で戻せます。</p></details>'+
  '<details><summary>音声認識と利用素材</summary><p>マイクは日本語向けです。初回は約170 MBのデータを準備します。パソコンと安定した回線をおすすめします。</p><p><a href="./credits.html" target="_blank" rel="noopener">使用した技術とライセンス</a></p></details></div>'+
  '<div class="buttons">'+button('close','わかりました','check','primary')+'</div>')
}
async function rename(){
 if(!audio.online||!audio.active)await rest()
 modal('テーマを変更','<p>絵の真ん中に描く言葉を変えます。</p><label class="field">テーマ<input maxlength="48" id="titleEdit" value="'+esc(book.theme)+'"></label>'+
 '<div class="buttons">'+button('close','キャンセル')+button('newTitle','変更する','check','primary')+'</div>')
 modalAction('[data-act="newTitle"]',()=>{
  const theme=clean($('#titleEdit').value)||'今日の話'
  dismiss()
  if(book.theme===theme)return
  undoable();book.theme=theme
  if(book.entries.length)stash()
  paint()
 })
 $('#titleEdit').select()
}
async function menu(){
 if(!audio.online||!audio.active)await rest()
 const hasFaces=book&&(book.table.length||book.entries.some(e=>e.figure?.face))
 modal('その他の操作','<div class="menu">'+
  (book?button('words','発言を見直す','book','',ink.count?'':'disabled')+
   button('rename','テーマを変更','pen')+(!demo&&!audio.online?button('devices','機材チェック','mic'):'')+
   (undo.length?button('undo','元に戻す','undo'):''):'')+
  button('image','画像を保存','gallery','',ink.count?'':'disabled')+button('export','記録ファイルを保存','down','',ink.count?'':'disabled')+
  (hasFaces?button('forget',audio.online?'共有を終了して似顔絵の特徴を外す':'似顔絵の特徴を外す','person'):'')+button('help','使い方','help')+'</div>'+
  '<p class="hint">'+(combined?'元の記録をまとめて保存できます。':demo?'デモは自動保存されません。':unsaved?alertText:'このブラウザに自動保存します。別の端末に移すときは記録ファイルを保存してください。')+'</p>','slim')
}
async function leave(destination,force=false){
 await rest()
 if(!force&&field.value.trim()){
  modal('入力中の言葉があります','<p>まだ絵に描いていない言葉をどうしますか。</p><div class="buttons">'+
    button('dropField','破棄して戻る','','danger')+button('appendField','描いて戻る','pen','primary')+'</div>')
  $('[data-act="dropField"]').onclick=()=>{field.value='';dismiss();void leave(destination)}
  $('[data-act="appendField"]').onclick=()=>{dismiss();if(addTyped())void leave(destination)}
  return
 }
 try{await save?.flush()}catch{
  if(!force){
   modal('この端末に保存できません','<p>戻る前に記録ファイルを保存しておくと安心です。</p>'+
   '<div class="buttons">'+button('exitAnyway','保存せずに戻る','','danger')+button('export','記録を保存','down','primary')+'</div>')
   $('[data-act="exitAnyway"]').onclick=()=>{dismiss();void leave(destination,true)}
   return
  }
 }
 if(immersed)await full(false)
 audio.cancel()
 screen.dispose();sheet.width=sheet.height=1
 ink=plan=save=book=combined=demo=null;undo=[];field.value='';clearWords()
 $('#toolbar').replaceChildren();$('#caption').replaceChildren();$('#controls').replaceChildren()
 $('#feed').replaceChildren();feedKey=null;feedLength=0
 if(destination==='gallery')await gallery.show('active',true)
 else home()
}
function immersive(active){
 immersed=active
 studio.classList.toggle('focus',active)
 $('#exitFocus').hidden=!active
 $('#endInFocus').hidden=!active||!audio.online||!audio.active
 screen.resize()
}
async function full(active){
 immersive(active)
 if(active){try{await document.documentElement.requestFullscreen?.({navigationUI:'hide'})}catch{}}
 else if(document.fullscreenElement)try{await document.exitFullscreen()}catch{}
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)immersive(false)})
document.addEventListener('keydown',e=>{
 if(overlay.open||view!=='studio'||e.target.matches('input,textarea,select,[contenteditable]'))return
 if(e.key==='Escape'&&immersed)void full(false)
 if(screen.whole&&['+','=','-','0'].includes(e.key)){
  e.preventDefault();screen.zoom(e.key==='0'?0:e.key==='-'?.72:1.4)
 }
})
window.addEventListener('beforeunload',e=>{
 if(save?.dirty||audio.active||audio.mode==='flushing'||field.value.trim()){e.preventDefault();e.returnValue=true}
})
overlay.oncancel=e=>{e.preventDefault();dismiss()}
async function action(act,target){
 if(act==='close'||act==='cancelAudio'){dismiss();return}
 if(act==='equipment'){audio.check(true);return}
 if(act==='export')return backup(combined||[book])
 if(target?.closest('#gallery'))return gallery.action(act,target.dataset.id)
 if(target?.closest('.menu'))dismiss()
 switch(act){
  case 'help':return help()
  case 'gallery':return gallery.show()
  case 'resume':{
   const draft=(await all()).find(b=>b.id===snapshot.id)
   if(!draft||draft.state==='trash'){await resume();return toast('下書きは移動しました。ギャラリーをご確認ください。')}
   await preparePaper();return start(draft,true)
  }
  case 'text':await preparePaper();return start(create($('#theme').value),true)
  case 'demo':{
   const sample=samples[target.dataset.demo]
   await preparePaper()
   return start(create(sample.theme),false,{sample,pos:0})
  }
  case 'pauseDemo':
   if(timer){flushDemo();controls()}else playDemo()
   break
  case 'finishDemo':{
   flushDemo()
   const rest=demo.sample.lines.slice(demo.pos)
   demo.pos=demo.sample.lines.length
   return append(rest.join('\n'),Date.now())
  }
  case 'again':{
   flushDemo()
   const sample=demo.sample
   const prior=openedFrom
   start(create(sample.theme),false,{sample,pos:0});openedFrom=prior;return
  }
  case 'own':await leave('home');$('#theme').focus();break
  case 'leave':return leave(combined?'gallery':openedFrom)
  case 'voice':await preparePaper();return audio.setup()
  case 'meeting':await preparePaper();return audio.setupOnline()
  case 'toggleSelf':return audio.toggleSelf()
  case 'devices':return audio.check(false)
  case 'pause':return audio.pause()
  case 'type':
   adding=!adding;controls()
   if(adding){autosize();field.focus({preventScroll:true})}
   break
  case 'save':return saveRound()
  case 'menu':return menu()
  case 'words':return review()
  case 'feedItem':return review(+target.dataset.seq)
  case 'unclear':return review(undefined,true)
  case 'last':return review(ink.count)
  case 'rename':return rename()
  case 'undo':
   if(!audio.online||!audio.active)await rest()
   if(undo.length){
    const previous=undo.at(-1)
    if(!previous.entries.length&&book.entries.length&&book.state==='saved')return toast('保存した回はギャラリーから削除できます。')
    Object.assign(book,undo.pop())
    stash();paint();toast('元に戻しました')
   }
   break
  case 'forget':
   if(audio.online)await rest()
   undoable();book.table=[]
   book.entries=book.entries.map(e=>{if(!e.figure)return e;const {face,...figure}=e.figure;return {...e,figure}})
   stash();paint();return toast('似顔絵の特徴を外しました')
  case 'focus':return full(true)
  case 'exitFocus':return full(false)
  case 'all':await rest();screen.poster(getPlan(),true);controls();break
  case 'live':return paint()
  case 'replay':screen.poster(plan,!screen.playing);controls();break
  case 'center':screen.zoom(0);break
  case 'enlarge':screen.zoom(1.45);break
  case 'shrink':screen.zoom(.69);break
  case 'image':
   toast('画像を作成中…',18000)
   await new Promise(resolve=>setTimeout(resolve,40))
   await png(getPlan(),book?.title||book?.theme||plan.overall.theme)
   toast('画像を作成しました')
   break
 }
}
document.addEventListener('click',e=>{
 const target=e.target.closest('button[data-act],button[data-demo]')
 if(!target||target.disabled)return
 const name=target.dataset.act||'demo'
 // Dialog-specific handlers can switch the complete panel synchronously.
 if(!target.isConnected||target.onclick||['runMic','commit','newTitle','load','removeForever','roll','nextRows'].includes(name))return
 if(name==='close'||name==='cancelAudio'){dismiss();return}
 void guard(()=>action(name,target))
})
void resume()
