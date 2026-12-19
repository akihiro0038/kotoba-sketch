import {cueOf} from './cues.mjs'
// Each edge uses occurrence numbers, not merged fact numbers: the same
// suggestion can answer two different questions in a single conversation.
export const captions={diverge:'発散',converge:'収束',contrast:'対比',return:'話に戻る',reply:'応答',offer:'申し出',related:'つながり'}
export const shortLabel={diverge:'ほかにも',converge:'ひとつに',contrast:'一方で',return:'ふたたび',reply:'それなら',offer:'私も',related:'共通の話'}
export const keyKinds=new Set(['diverge','converge','contrast','return'])
const intersects=(a,b)=>a.some(term=>b.includes(term))
const common=(a,b)=>a.id===b.id||intersects(a.terms,b.terms)
const opposed=[
 [/増や|もっと呼|呼び込|にぎわ|賑わ|賑や|にぎやか|にぎわい|活気/,/減ら|少なく|静か|落ち着|抑え|混雑|混む|混み過ぎ|増やさない/],
 [/増や|多くし|始め|導入|あったら|つくろう|置こう|欲しい|設置し|ほしい/,/減ら|いらな|要らな|なくそ|廃止|作らない|置かない|反対|必要ない|やめ|残さな/],
 [/残し|残そ|守り|維持|昔のまま|保存/,/壊し|壊そ|作り直|建て替|新しく|取り壊|撤去/],
 [/便利|使いやす|行きやす|楽にな|うれし|嬉し/,/不便|使いづら|使いにく|負担|難し|大変|困る|不安/],
 [/歩い|徒歩|歩きたい|歩ける/,/車で|車が必要|車に乗|歩けない|歩くのは/]
]
const visitors=/観光客|旅行者|観光の人|旅行に来|初めて来|訪れた人/
const residents=/地元の|地元民|住民|市民|暮らす人|住んで|住む人/
const comparisonAxes=[
 [/暑い|暑く|蒸し暑|熱い|暑さ|冷房がない|空調が弱/,/涼し|冷房が効|冷た|冷える/],
 [/うるさ|にぎわ|賑わ|騒がし|騒音|活気/,/静か|静けさ|落ち着/],
 [/通勤|出社|オフィス勤務/,/在宅勤務|リモートワーク|テレワーク/],
 [/オンライン|遠隔参加/,/対面|オフライン|現地参加/]
]
const regional=s=>/箱根|湯本|芦ノ湖|大涌谷|強羅|仙石原/.test(s)?1:/熱海|サンビーチ|来宮神社|來宮神社/.test(s)?2:0
function views(a,b){
 const x=a.words,y=b.words
 const people=visitors.test(x)&&residents.test(y)||residents.test(x)&&visitors.test(y)
 const places=regional(x)*regional(y)===2
 const parallel=places&&[x,y].every(s=>/(?:は|なら|といえば|の方|のほう|対して|一方で).{2,}/.test(s))
 if(parallel)return true
 // A discourse marker can introduce an unrelated subject. Look for a
 // shared object, an explicit pair of perspectives or a comparable axis.
 const signal=b.cue==='contrast'||b.cue==='but'
 if(signal&&comparisonAxes.some(([u,v])=>u.test(x)&&v.test(y)||u.test(y)&&v.test(x)))return true
 if(!(people||common(a,b)||places))return false
 if(signal)return true
 // An answer to an issue ("too few" / "add more") is not dissent.
 if(a.role==='issue'&&b.role==='idea')return false
 return opposed.some(([u,v])=>u.test(x)&&v.test(y)||u.test(y)&&v.test(x))
}
// Distinct pictures and objects help find the references of "both". Bare
// recency, repeated names or enthusiastic backchannels are never a vote.
function joined(cur,recent,prior){
 if(/まとめない|決めない|まだ決ま|一緒にはでき|どちらも違|組み合わせない/.test(cur.words))return null
 const pool=recent.filter(p=>p.role!=='offer'&&p.key!==cur.key)
 if(cur.role==='offer'||pool.length<2)return null
 if(prior?.length>1)return {items:prior.slice(-2),why:'same-proposal'}
 const explicit=cur.cue==='combine'
 const together=/(?:二つ|ふたつ|2つ|両方|両者|どっちも|どちら|まとめ|共通|それら|ひとつ|一つ|組み合わせ|一枚|合わせて|一緒に)/.test(cur.words)
 const actionable=cur.role==='idea'||/共通|同じ|どちらも|両方とも|ひとつに|一つに/.test(cur.words)
 if(!actionable)return null
 const terms=cur.terms.filter(w=>!['駅','地元の人','人','観光客','店の人','子ども','住民','海辺','親子','商店街'].includes(w))
 let refs=pool.filter(n=>intersects(terms,n.terms))
 if(explicit&&together&&/(?:その|この|あの)?(?:二つ|ふたつ|2つ|両方|両者|どちら|どっちも|どちらも|それら)/.test(cur.words)){
  refs=pool.slice(-2)
 }else if(explicit&&refs.length<2&&together){
  const [a,b]=pool.slice(-2)
  if(common(a,b)&&[a,b].every(n=>n.role==='idea'))refs=[a,b]
 }
 if(refs.length<2)return null
 const b=refs.at(-1)
 const a=refs.slice(0,-1).reverse().find(e=>e.key!==b.key)
 if(!a)return null
 if(!explicit){
  // Unsignalled synthesis needs two independent, concrete shared objects.
  const one=terms.some(w=>a.terms.includes(w)&&!b.terms.includes(w))
  const two=terms.some(w=>b.terms.includes(w)&&!a.terms.includes(w))
  if(!one||!two||!/(?:と|両|どちら|共通|つな|結ぶ|結ぼ|まとめ|どっち|合わせ|一緒|一枚)/.test(cur.words))return null
 }
 return {items:[a,b],why:explicit?'combination':'two-objects'}
}
export function readRelations(events,topics,timeline){
 const facts=new Map(topics.flatMap(t=>t.facts.map(f=>[f.key,f])))
 const out=[],seen=new Set(),branches=new Map()
 const latest=new Map(),byTopic=new Map(),roots=new Map(),answers=new Map()
 let recent=[],round=0
 const link=(kind,src,dest,why)=>{
  const all=[...src,...dest]
  if(!all.length||new Set(all.map(n=>n.key)).size!==all.length||all.some(n=>n.round!==round))return
  const from=src.map(n=>n.seq),to=dest.map(n=>n.seq)
  const id=[round,kind,...all.map(n=>n.key)].join('/')
  if(seen.has(id))return
  seen.add(id)
  const edge={kind,from,to,round,why}
  out.push(edge)
  return edge
 }
 for(const [i,e] of events.entries()){
  const step=timeline[i],f=facts.get(step.fact)
  if(step.round!==round||e.interrupted){
   round=step.round;recent=[];branches.clear();latest.clear();byTopic.clear();roots.clear();answers.clear()
  }
  if(e.uncertain){
   recent=[];branches.clear();latest.clear();byTopic.clear();roots.clear();answers.clear()
   continue
  }
  const cur={id:e.id,words:e.words,key:f.key,role:f.role,terms:f.terms,round,seq:e.seq,cue:e.cue||cueOf(e.words)}
  const prev=recent.at(-1),own=byTopic.get(cur.id)
  const direct=latest.get(step.replyTo)
  const root=roots.get(cur.id)
  const begin=direct||(root&&cur.seq-root.seq<=10?root:null)
  const candidates=prev&&cur.cue==='contrast'?recent.slice(-4).reverse():recent.slice(-1)
  const other=candidates.find(n=>n.key!==cur.key&&views(n,cur))
  const history=answers.get(cur.key)||[]
  if(direct?.role==='issue'&&f.role==='idea'&&!history.some(h=>h.key===direct.key)){
   history.push(direct);answers.set(cur.key,history)
  }
  const merge=joined(cur,recent,history)
  if(merge){
   link('converge',merge.items,[cur],merge.why)
  }else if(other&&cur.role!=='offer'){
   link('contrast',[other],[cur],cur.cue==='contrast'?'counterpoint':'two-views')
  }else if(cur.role==='offer'){
   const target=direct||prev&&prev.id===cur.id&&prev
   if(target)link('offer',[target],[cur],'answer')
  }else if(cur.role==='idea'||cur.cue==='alternative'){
   let origin=begin
   if(!origin&&cur.cue==='alternative'&&prev&&common(prev,cur)){
    origin=roots.get(prev.id)||recent.slice(0,-1).reverse().find(n=>n.id===prev.id&&n.role!=='idea')
   }
   if(!origin&&cur.cue==='follow'&&prev&&common(prev,cur))origin=prev
   if(origin&&origin.key!==cur.key){
    link('reply',[origin],[cur],direct?'answer':'continuation')
    if(origin.role==='issue'||origin.role==='observation'){
     const branch=branches.get(origin.seq)||{tips:[]}
     if(!branch.tips.some(n=>n.key===cur.key)){
      branch.tips.push(cur)
      if(branch.tips.length===2)branch.edge=link('diverge',[origin],branch.tips,'different-ideas')
      else if(branch.tips.length>2&&branch.edge)branch.edge.to.push(cur.seq)
      branches.set(origin.seq,branch)
     }
    }
   }
  }
  if(!merge&&!other&&own&&prev&&prev.id!==cur.id&&(cur.cue==='return'||e.anchor||own.key===cur.key||direct&&direct.seq<prev.seq&&direct.seq+24>=cur.seq)){
   const base=cur.cue==='return'&&direct?direct:own
   if(base.key!==cur.key)link('return',[base],[cur],cur.cue==='return'||e.anchor?'named-return':'resumed')
  }
  if(!other&&!merge&&(cur.role==='issue'||cur.role==='observation'&&(!roots.has(cur.id)||own?.role!=='observation')))roots.set(cur.id,cur)
  latest.set(cur.seq,cur);byTopic.set(cur.id,cur)
  if(recent.length>=10)recent.shift()
  recent.push(cur)
 }
 return out
}
