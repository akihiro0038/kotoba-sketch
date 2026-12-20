import {clean,sensitive} from './sketch/phrases.mjs'
import {figureOnly} from './sketch/figure.mjs'
import {manualScenes} from './sketch/lexicon.mjs'
export const limit=4000
export const id=()=>crypto.randomUUID()
export function create(theme=''){
 const now=Date.now()
 return {id:id(),title:'',theme:clean(theme)||'今日の話',created:now,updated:now,rev:0,state:'draft',entries:[],table:[]}
}
const safeImage=new Set(manualScenes.map(v=>v[0]))
function unpack(row,legacy){
 const r=create(row.theme|| (legacy?'小田原':'今日の話'))
 if(!Array.isArray(row.entries)||!row.entries.length||row.entries.length>limit)throw Error('一回あたりの発言数は1件から4,000件までです。')
 r.theme=clean(r.theme).slice(0,48);r.title=clean(row.title).slice(0,64)
 if(Number.isSafeInteger(row.created)&&row.created>0&&row.created<1e13)r.created=row.created
 if(Array.isArray(row.table))r.table=row.table.slice(0,6).map(figureOnly).filter(Boolean)
 r.state='saved'
 r.entries=row.entries.map(e=>{
  if(!e||typeof (e.text??e.words)!=='string')throw Error('読めない発言が含まれています。')
  const text=clean(e.text??e.words)
  if(!text||text.length>500)throw Error('発言の長さを確認してください。')
  if(sensitive(text)&&!legacy)throw Error('個人情報の可能性がある行があるため読み込めません。')
  const row={text,at:Number.isFinite(e.at)?e.at:0}
  if(e.channel==='meeting'||e.channel==='self')row.channel=e.channel
  if(e.edited===true)row.edited=true
  if(e.weak===true||text.includes('…'))row.weak=true
  for(const k of ['note','group'])if(typeof e[k]==='string'&&clean(e[k]))row[k]=clean(e[k]).slice(0,k==='group'?24:90)
  if(row.group&&typeof e.groupBase==='string'&&clean(e.groupBase))row.groupBase=clean(e.groupBase).slice(0,24)
  if(['issue','idea','offer','observation'].includes(e.role))row.role=e.role
  if(safeImage.has(e.image))row.image=e.image
  const fig=figureOnly(e.figure)
  if(fig)row.figure=fig
  return row
 })
 return r
}
export function readBundle(raw){
 const source=JSON.parse(raw)
 const legacy=[1,2].includes(source?.format)&&Array.isArray(source?.entries)
 const data=legacy?[source]:source?.format==='kotoba-sketch-v1'?source.rounds:null
 if(!Array.isArray(data)||!data.length||data.length>120)throw Error('ことばのスケッチの記録ファイルを選んでください。')
 const result=data.map(r=>unpack(r,legacy))
 if(result.reduce((a,b)=>a+b.entries.length,0)>30000)throw Error('記録をいくつかに分けて読み込んでください。')
 return result
}
export const bundle=rounds=>JSON.stringify({format:'kotoba-sketch-v1',rounds:rounds.map(({theme,title,created,table,entries})=>({theme,title,created,table,entries}))},null,2)

let database
function open(){
 if(!database)database=new Promise((resolve,reject)=>{
  const request=indexedDB.open('kotoba-sketch',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('books',{keyPath:'id'})
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>resolve(request.result)
 })
 return database
}
async function run(mode,fn){
 const db=await open()
 return new Promise((resolve,reject)=>{
  const t=db.transaction('books',mode)
  let value,error
  t.oncomplete=()=>resolve(value)
  t.onabort=()=>reject(error||t.error||Error('保存を中止しました。'))
  const done=v=>{value=v}
  fn(t.objectStore('books'),done,why=>{error=Error(why);t.abort()})
 })
}
export async function all(){
 const list=await run('readonly',(store,done)=>{store.getAll().onsuccess=e=>done(e.target.result)})
 return list.sort((a,b)=>b.updated-a.updated)
}
export function storeBook(book,purge=false){
 const obj={...book,updated:Date.now(),rev:book.rev+1}
 return run('readwrite',(store,done,fail)=>{
  store.get(book.id).onsuccess=e=>{
   if((e.target.result?.rev??0)!==book.rev)return fail('別の画面でこの回を変更しました。ファイルに保存してから開き直してください。')
   if(purge)store.delete(book.id)
   else store.put(obj)
   done(obj)
  }
 })
}
export function importBooks(books){
 return run('readwrite',store=>{for(const row of books)store.add({...row,rev:1})})
}
// Writes for each drawing are serial. A late draft cannot replace a saved
// revision, even when the microphone produces new statements during a save.
export function writer(book,onFailure){
 let tail=Promise.resolve(),pending=0,problem=null
 return {
  put(){
   pending++
   const copy=structuredClone(book)
   tail=tail.catch(()=>{}).then(async()=>{
    const empty=copy.state==='draft'&&!copy.entries.length
    const saved=await storeBook({...copy,rev:book.rev},empty)
    book.rev=empty?0:saved.rev;book.updated=saved.updated
    problem=null
   }).catch(e=>{problem=e;onFailure(e)}).finally(()=>{pending--})
   return tail
  },
  async flush(){await tail;if(problem)throw problem},
  get dirty(){return pending>0||!!problem}
 }
}
