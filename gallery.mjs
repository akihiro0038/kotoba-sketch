import {all,storeBook,bundle,readBundle,importBooks} from './shelf.mjs'
import {preparePaper,print,muralPlan} from './drawing.mjs'
import {$,esc,tool,button,modal,modalAction,attr,download,dismiss,fmt,toast,warn,alertText} from './dom.mjs'
import {clean} from './sketch/phrases.mjs'
import {icon} from './sketch/ui.mjs'
const name=b=>b.title||b.theme
export function backup(items){
 if(!items.length||!items.some(b=>b.entries.length))return
 const out=new Blob([bundle(items)],{type:'application/json'})
 download(out,(items.length===1?name(items[0]):'ことばのスケッチ・'+items.length+'回分')+'.json')
}
export function library({leave,newPage,open,project}){
 let rows=[],page='active',picked=new Set(),observe,version=0
 const root=$('#gallery')
 const byId=id=>rows.find(v=>v.id===id)
 const active=()=>rows.filter(b=>b.state!=='trash')
 const marked=()=>active().filter(b=>picked.has(b.id)).reverse()
 function dispose(){
  version++;observe?.disconnect();root.replaceChildren()
  rows=[]
 }
 function commands(){
  if(!$('#libActions'))return
  const n=marked().length
  $('#libActions').innerHTML='<span>'+n+'回を選択</span>'+
    button('selectAll',n===active().length?'選択を解除':'すべて選ぶ','','link')+'<span class="push"></span>'+
    tool('exportPicks','選んだ回の記録ファイルを保存','down','',n?'':'disabled')+
    button('project',n>=2?n+'回を一枚に':'一枚にまとめる','play','primary',n>=2?'':'disabled')
 }
 async function show(mode='active',retain=false){
  dispose();const current=version
  page=mode
  if(!retain)picked.clear()
  newPage()
  let failure=false
  try{
   const result=await all()
   if(current!==version)return
   rows=result
  }catch{failure=true}
  if(current!==version)return
  const trash=page==='trash',removed=rows.filter(b=>b.state==='trash'),visible=trash?removed:active()
  root.innerHTML='<header class="topbar"><div class="row">'+tool('home','ホームに戻る','back')+
   '<h1>'+(trash?'ゴミ箱':'ギャラリー')+'</h1></div><div class="row">'+
    (trash?button('gallery','一覧に戻る','gallery'):button('import','記録を開く','upload')+
    (removed.length?tool('bin','ゴミ箱（'+removed.length+'回）','trash'):''))+'</div></header>'+
   '<p class="hint">'+(trash?'ここから戻せます。完全に削除すると復元はできません。':
   'このブラウザに保存したグラレコです。別の端末で続けるには、記録ファイルを保存して移します。')+'</p>'+
   (failure?'<p class="warn">'+alertText+'</p>':'')+
   (!visible.length?'<div class="empty"><img src="./paper/workshop.webp" width="228" alt=""><h2>'+(trash?'ゴミ箱は空です':'まだ絵がありません')+'</h2>'+
    (trash?button('gallery','ギャラリーへ','back'):button('home','テーマを決めて始める','plus','primary'))+'</div>':
    '<section class="shelf">'+visible.map(b=>{
     const id=attr('id',b.id)
     return '<article class="print">'+
       '<button class="thumb" data-act="'+(trash?'restore':'open')+'" '+id+' aria-label="'+esc(name(b))+(trash?'を戻す':'を開く')+'">'+
       '<canvas width="640" height="360" '+id+'></canvas>'+(b.state==='draft'?'<small>下書き</small>':'')+'</button>'+
       '<div class="legend"><div class="row">'+(trash?'':'<input type="checkbox" aria-label="'+esc(name(b))+'を選択" '+id+' '+(picked.has(b.id)?'checked':'')+'>')+
       '<strong>'+esc(name(b))+'</strong></div><small>'+fmt(b.created)+'　'+b.entries.length+'件の発言</small>'+
       '<div class="buttons">'+(trash?button('restore','元に戻す','undo','link',id)+'<span class="push"></span>'+tool('purge','完全に削除','trash','danger',id):
       button('open',b.state==='draft'?'続きを描く':'開く',b.state==='draft'?'pen':'book','link',id)+
       '<span class="push"></span>'+tool('backup','記録を保存','down','',id)+tool('trash','ゴミ箱へ','trash','',id))+'</div></div></article>'
    }).join('')+'</section>'+(!trash?'<footer id="libActions" class="row"></footer>':''))
  commands()
  if(!visible.length)return
  let chain=Promise.resolve()
  function pending(c){
   chain=chain.then(()=>new Promise(resolve=>requestAnimationFrame(resolve))).then(async()=>{
    if(current!==version||!c.isConnected)return
    await preparePaper()
    if(current!==version||!c.isConnected)return
    const item=byId(c.dataset.id)
    const plan=muralPlan([item],{single:true})
    print(c,plan,720)
   }).catch(()=>{c.replaceWith(document.createTextNode('開いて確認'))})
  }
  observe=new IntersectionObserver(list=>{
   for(const item of list)if(item.isIntersecting){
    observe?.unobserve(item.target)
    pending(item.target)
   }
  },{rootMargin:'80px'})
  root.querySelectorAll('.thumb canvas').forEach(c=>observe.observe(c))
 }
 root.addEventListener('change',e=>{
  if(e.target.type!=='checkbox')return
  const id=e.target.dataset.id
  if(e.target.checked)picked.add(id)
  else picked.delete(id)
  commands()
 })
 async function move(item,state){
  const record={...item,state,prior:state==='trash'?item.state:undefined}
  await storeBook(record)
  picked.delete(item.id)
  await show(page,true)
  toast(state==='trash'?'ゴミ箱に移動しました':'ギャラリーに戻しました')
 }
 function confirmProject(){
  const group=marked()
  if(group.length<2)return
  const theme=new Set(group.map(x=>x.theme)).size===1?group[0].theme:'みんなの話'
  modal('一枚にまとめる','<p>選んだ'+group.length+'回から共通する話題を見つけ、同じ紙に描きます。各回の記録はそのまま残ります。</p>'+
    '<label class="field">真ん中に描くテーマ<input id="together" maxlength="48" value="'+esc(theme)+'"></label>'+
    '<p role="alert" class="warn" hidden></p><div class="buttons">'+button('close','戻る')+button('roll','描き始める','play','primary')+'</div>')
  modalAction('[data-act="roll"]',async()=>{
   const title=clean($('#together').value)||theme
   await project(group,title)
  })
  $('#together').select()
 }
 async function action(which,key){
  const item=byId(key)
  switch(which){
   case 'bin':return show('trash')
   case 'gallery':return show()
   case 'home':dispose();return leave()
   case 'selectAll':{
    picked=picked.size===active().length?new Set():new Set(active().map(b=>b.id))
    root.querySelectorAll('input[data-id]').forEach(input=>input.checked=picked.has(input.dataset.id))
    return commands()
   }
   case 'open':return open(item)
   case 'backup':return backup([item])
   case 'exportPicks':return backup(marked())
   case 'import':return $('#loadFile').click()
   case 'project':return confirmProject()
   case 'trash':return move(item,'trash')
   case 'restore':return move(item,item.prior==='draft'?'draft':'saved')
   case 'purge':
    modal('完全に削除しますか','<p>「'+esc(name(item))+'」の発言と絵を、このブラウザから削除します。元に戻せません。</p>'+
      '<p role="alert" class="warn" hidden></p><div class="buttons">'+button('close','キャンセル')+button('removeForever','完全に削除','trash','destructive')+'</div>')
    return modalAction('[data-act="removeForever"]',async()=>{
     await storeBook(item,true);dismiss();await show('trash');toast('削除しました')
    })
  }
 }
 $('#loadFile').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  try{
   if(file.size>36e6)throw Error('ファイルが大きすぎます。記録を分けてお試しください。')
   const loaded=readBundle(await file.text())
   modal('記録を開く','<p>「'+esc(name(loaded[0]))+'」'+(loaded.length===1?'':'ほか'+(loaded.length-1)+'回')+'をこのブラウザに追加します。保存済みの回は上書きしません。</p>'+
    '<p role="alert" class="warn" hidden></p><div class="buttons">'+button('close','キャンセル')+button('load','追加する','plus','primary')+'</div>')
   modalAction('[data-act="load"]',async()=>{
    await importBooks(loaded);dismiss();await show();toast(loaded.length+'回を追加しました')
   })
  }catch(err){toast(err instanceof SyntaxError?'記録ファイルの形式を確認してください。':err.message,5500)}
 }
 return {show,dispose,action}
}
