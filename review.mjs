import {$,esc,modal,button,tool,dismiss,warn,attr,roleNames} from './dom.mjs'
import {icon} from './sketch/ui.mjs'
import {manualScenes} from './sketch/lexicon.mjs'
import {spot} from './drawing.mjs'
import {revise} from './revise.mjs'
import {fold} from './sketch/phrases.mjs'
import {inputName} from './meeting.mjs'
const option=(value,text,current)=>'<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(text)+'</option>'
const sceneNames=new Map(manualScenes)
export function checkWords(book,ink,apply,focus,onlyUnclear=false,guesses,online=false){
 const rows=ink.rows,titles=[...new Set(ink.stories.filter(v=>!v.notes.every(n=>n.uncertain)).map(v=>v.title))]
 const count=ink.context.overall.counts.uncertain
 let filter=onlyUnclear?'unclear':'all',query='',shown=80,scroll=0
 function list(){
  modal('発言を見直す','<p class="hint">発言を選ぶと、聞き取りや話題、絵を直せます。'+(online?'会議での新しい発言は、一覧を開き直すと確認できます。':'')+'</p>'+
   '<div class="search"><input id="lookup" type="search" placeholder="発言や話題から探す" aria-label="発言や話題から探す" value="'+esc(query)+'">'+
   '<select id="topicFilter" aria-label="話題を絞り込む">'+option('all','すべての話題',filter)+
   option('unclear','要確認　'+count+'件',filter)+titles.map(t=>option('t/'+t,t,filter)).join('')+'</select></div>'+
   '<div id="wordList"></div>','wide review')
  const box=$('#wordList')
  function display(){
   const q=fold(query)
   const matches=rows.filter(x=>(filter==='all'||(filter==='unclear'?x.uncertain:'t/'+x.title===filter))&&(!q||fold(x.source+' '+x.title+' '+x.words).includes(q)))
   box.innerHTML=matches.length?matches.slice(0,shown).map(x=>'<button type="button" class="utterance" '+attr('seq',x.seq)+'>'+
    '<span class="index">'+x.seq+'</span><span class="excerpt"><span class="tags"><b>'+esc(x.title)+'</b>'+
    (inputName(x.channel)?'<small class="origin">'+inputName(x.channel)+'</small>':'')+
    (x.uncertain?'<em>要確認</em>':'<small>'+roleNames[x.role]+'</small>')+
    '</span><span class="quoted">'+esc(x.source)+'</span></span>'+icon('pen')+'</button>').join('')+
    (shown<matches.length?button('nextRows','さらに表示（残り'+(matches.length-shown)+'件）','plus','link'):''):'<p class="muted">該当する発言はありません。</p>'
  }
  $('#lookup').oninput=e=>{query=e.target.value;shown=80;display()}
  $('#topicFilter').onchange=e=>{filter=e.target.value;shown=80;display()}
  box.onclick=e=>{
   if(e.target.closest('[data-act="nextRows"]')){shown+=80;display();return}
   const b=e.target.closest('[data-seq]')
   if(b){scroll=$('#overlay').scrollTop;edit(+b.dataset.seq)}
  }
  display()
  $('#overlay').scrollTop=scroll
 }
 function edit(seq){
  const row=rows[seq-1],entry=book.entries[seq-1]
  if(!row||!entry)return
  const alternatives=guesses?.get(entry)||[]
  const near=(item,label)=>item?'<p><b>'+label+'</b>'+esc(item.source)+'</p>':''
  const around=near(rows[seq-2],'前')+near(rows[seq],'次')
  const selector=option('','自動',entry.image)+manualScenes.map(([key,label])=>option(key,label,entry.image)).join('')
  const labels=option('','自動（'+roleNames[row.role]+'）',entry.role)+Object.entries(roleNames).map(([k,t])=>option(k,t,entry.role)).join('')
  const canRename=ink.stories.some(s=>s.id===row.id&&s.count>1)
  modal('発言を直す','<div class="editnav">'+button('wordList','一覧','back','link')+
   '<span class="hint">'+inputName(row.channel)+'　'+seq+' / '+rows.length+'</span>'+tool('earlier','前の発言','previous','',seq===1?'disabled':'')+
   tool('later','次の発言','next','',seq===rows.length?'disabled':'')+'</div>'+
   '<div class="evidence"><canvas id="mini" width="170" height="148" aria-hidden="true"></canvas><div>'+
    (row.uncertain?'<em>要確認</em> ':'')+'<strong>'+esc(row.title)+'</strong><p>'+esc(row.words)+'</p>'+
    '<small>'+esc(row.reason)+'</small></div></div>'+
   (around?'<details class="context"><summary>前後の発言</summary>'+around+'</details>':'')+
   '<form id="revise">'+
   '<label class="field">発言<textarea name="source" rows="2" maxlength="500" required>'+esc(entry.text)+'</textarea></label>'+
   (alternatives.length?'<div class="candidates"><p class="hint">ほかの聞き取り候補</p>'+alternatives.map((v,i)=>'<button type="button" '+attr('choice',i)+'>'+esc(v)+'</button>').join('')+'</div>':'')+
   '<div class="twocol"><label class="field">話題<input maxlength="24" name="group" list="known" placeholder="自動　'+esc(row.title)+'" value="'+esc(entry.group)+'"></label>'+
   '<label class="field">イラスト<select name="scene">'+selector+'</select></label></div>'+
   '<datalist id="known">'+titles.map(v=>option(v,v)).join('')+'</datalist>'+
   '<p class="hint">同じ話題名でまとめます。空欄なら自動で振り分けます。</p>'+
   (canRename?'<label class="tick"><input name="entire" type="checkbox">「'+esc(row.title)+'」全体の名前を変える</label>':'')+
   '<details><summary>絵に載せる言葉を調整</summary>'+
     '<label class="field">絵に載せる言葉<input name="note" maxlength="90" placeholder="発言から自動で選ぶ" value="'+esc(entry.note)+'"></label>'+
     '<label class="field">発言の種類<select name="role">'+labels+'</select></label></details>'+
   '<p class="warn" role="alert" hidden></p><div class="buttons">'+
   tool('erase','この発言を削除','trash','danger',rows.length===1?'disabled':'')+
   '<span class="push"></span>'+button('close','キャンセル')+'<button class="primary" type="submit">'+icon('check')+'反映する</button></div></form>','edit')
  const form=$('#revise'),sel=form.elements.scene
  const chosen=()=>sel.value!==''?+sel.value:undefined
  sel.onchange=()=>{const val=chosen()??row.image;spot($('#mini'),val);$('#mini').title=sceneNames.get(val)||'自動'}
  sel.onchange()
  form.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{
   form.elements.source.value=alternatives[+b.dataset.choice]
   form.elements.source.focus()
  })
  form.onsubmit=e=>{
   e.preventDefault()
   try{
    const values=Object.fromEntries(new FormData(form).entries())
    if(values.entire&&!values.group.trim())return warn('変更後の話題名を入力してください。')
    const changed=revise(book.entries,rows,seq,{...values,image:chosen()})
    dismiss();apply(changed,seq,'修正しました')
   }catch(e){warn(e.message)}
  }
  $('[data-act="wordList"]').onclick=list
  $('[data-act="earlier"]').onclick=()=>edit(seq-1)
  $('[data-act="later"]').onclick=()=>edit(seq+1)
  $('[data-act="erase"]').onclick=()=>{
   if(rows.length<=1)return
   dismiss()
   apply(book.entries.filter((_,i)=>i!==seq-1),0,'発言を削除しました')
  }
 }
 if(focus)edit(focus)
 else list()
}
