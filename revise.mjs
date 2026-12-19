import {clean,fold,sensitive} from './sketch/phrases.mjs'
import {manualScenes} from './sketch/lexicon.mjs'
const allowed=new Set(manualScenes.map(item=>item[0]))
// Resolve menu labels to the full topic they refer to. A heading such as
// "朝会の長さ" is not necessarily the underlying key "朝会".
export function revise(entries,rows,seq,fields){
 const index=seq-1,prior=entries[index]
 const source=clean(fields.source)
 const group=clean(fields.group)
 const note=clean(fields.note)
 if(!prior||!source)throw Error('発言を入力してください。')
 if(source.length>500||note.length>90||group.length>24)throw Error('長い文章は分けて入力してください。')
 if([source,note,group].some(sensitive))throw Error('名前や連絡先などが含まれていないか確認してください。')
 const next={...prior,text:source,edited:true}
 delete next.weak
 for(const k of ['image','role','group','groupBase','note'])delete next[k]
 if(allowed.has(fields.image))next.image=fields.image
 if(['offer','idea','issue','observation'].includes(fields.role))next.role=fields.role
 if(note)next.note=note
 if(group)next.group=group
 const targets=new Set()
 if(group){
  if(fields.entire)targets.add(rows[index].id)
  for(const r of rows){
   if(!r.uncertain&&fold(r.title)===fold(group))targets.add(r.id)
  }
 }
 return entries.map((e,i)=>{
  const participates=targets.has(rows[i].id)
  const value=i===index?next:participates?{...e,group}:e
  if(participates&&!rows[i].uncertain)value.groupBase=e.groupBase||rows[i].base
  return value
 })
}
