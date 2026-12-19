import {icon} from './sketch/ui.mjs'
export const $=s=>document.querySelector(s)
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function button(act,text,img='',cls='',attrs=''){
 return '<button type="button" data-act="'+act+'" class="'+cls+'" '+attrs+'>'+(img?icon(img):'')+(text?'<span>'+esc(text)+'</span>':'')+'</button>'
}
export const tool=(act,title,img,cls='',attrs='')=>button(act,'',img,'icon '+cls,'title="'+esc(title)+'" aria-label="'+esc(title)+'" '+attrs)
export const alertText='このブラウザに保存できません。記録ファイルをダウンロードしてください。'
let timer
export function toast(text,ms=3600){
 const box=$('#status')
 clearTimeout(timer);box.textContent=text;box.hidden=false
 timer=setTimeout(()=>box.hidden=true,ms)
}
let unmount
export function dismiss(){
 const dialog=$('#overlay')
 const stop=unmount;unmount=null;stop?.()
 if(dialog.open)dialog.close()
 $('#panel').replaceChildren()
}
export function modal(title,body,cls='',onClose){
 dismiss()
 const dlg=$('#overlay')
 dlg.className=cls
 $('#panel').innerHTML='<header><h2 id="dlgTitle">'+esc(title)+'</h2>'+tool('close','閉じる','close')+'</header>'+body
 unmount=onClose
 dlg.showModal()
 dlg.scrollTop=0
}
export const onDismiss=fn=>{unmount=fn}
export function warn(msg){
 const e=$('#panel .warn')
 if(e){e.textContent=msg;e.hidden=false}
 else toast(msg)
}
export function download(blob,name){
 const dest=URL.createObjectURL(blob)
 const a=document.createElement('a')
 a.href=dest;a.download=name.replace(/[/\\?*:|<>"]/g,'-')
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(dest),45000)
}
export const fmt=stamp=>new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(stamp)
export const roleNames={issue:'困りごと',idea:'アイデア',offer:'申し出',observation:'発言'}
export const attr=(k,v)=>'data-'+k+'="'+esc(v)+'"'
export function modalAction(selector,fn){
 $(selector).addEventListener('click',async e=>{
  const item=e.currentTarget
  item.disabled=true
  try{await fn(e)}catch(e){warn(e.message)}finally{item.disabled=false}
 })
}
