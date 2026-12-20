import {cueOf} from './cues.mjs'
import {inspect,clean,fold,excerpt} from './phrases.mjs'
import {preciseImage} from './lexicon.mjs'
import {readRelations} from './relations.mjs'

const here=/^(?:それ|これ|あれ|そこ|その|この|例え[ば]|たとえば|だったら|じゃあ|一方|別の案|逆に|あとは|ほかにも|私も|僕も|まずは|でも|だと|そうすれば|そうしたら|他にも|もう一つ|だから|代わりに|あと一つ)/
const shift=/^(?:ところで|そういえば|別の話|話[はが]変わ|関係ない|次の話|それはさておき)/
const question=/(?:なのかな|でしょうか|どうして|なぜ|何だろう|どうしよう|どう思う|ですか|ますか|だろう|でしょう|かな)$/
const custom=value=>clean(value).slice(0,24)
const distinct=values=>Array.from(new Set(values))
function linkByMeaning(parent,s){
 switch(parent){
 case '朝会':case '定例会':case '会議':case 'オンライン会議':
  return /議題|発言|持ち時間|議事録|司会|議論|延長|議事進行|会議|短くし|分で|分以内|分に|進捗|ファシリ|話す時間|事前に|参加でき|話しやす|全員が話|タイマー|進行役/.test(s)
 case 'ラーメン':case 'カフェ':case '飲食店':case '待ち時間':return /整理券|行列|待つ|並ぶ|入店|お客さん|注文を先に/.test(s)
 case 'メニュー':return /写真|値段|注文|品目|表示/.test(s)
 case '避難所':return /行き方|地図|看板|道案内|案内板|避難/.test(s)
 case 'プロダクト管理':case '生成AI':return /作ること|つくること|手を離れ|手が離れ|役割/.test(s)
 case '返却':return /返す|返却|期限|リマイン|通知|延長|貸出/.test(s)
 case '注文':return /配送|届け|届く|いつ来|到着|発送|出荷|キャンセル/.test(s)
 case '問い合わせ':return /返信|対応|案内|窓口|メール|チャット|電話/.test(s)
 case '在庫':return /発注|仕入れ|棚|品切れ|欠品|補充/.test(s)
 case '採用':return /候補日|日程|面接|求人|応募|選考/.test(s)
 case '散歩':return /歩く|歩こう|散歩|歩け|コース/.test(s)
 case '絵本':return /読み聞かせ|表紙|書棚|本棚|展示/.test(s)
 case 'レビュー':return /承認|担当|当番|確認する|午前中|レビュー|待ち時間/.test(s)
 case 'みかん':case '農業':return /ジャム|ジュース|マーマレード|規格外|収穫|余った|直売/.test(s)
 case '段差と移動':return /地図|坂道|手すり|段差|歩け|ベビーカー|スロープ/.test(s)
 case '案内表示':return /貝殻|道案内|足跡|看板|路面|マップ|案内|矢印|目印|地図|迷わず|多言語|青い線/.test(s)
 case 'バス':return /本数|ダイヤ|始発|終発|便数|最終便|増便|一本|1本|運転|停留|時刻|乗る人|待合|バス停|送迎/.test(s)
 case 'ベンチ':case '木陰':return /椅子|ベンチ|日差し|日陰|腰を|休め|座れ|休憩|木陰/.test(s)
 case '空き家':return /貸し|空き|活用|本屋|改修|借り|リノベ/.test(s)
 case 'かまぼこ':return /持ち帰|保冷|冷蔵|冷や|配送/.test(s)
 case '遊び場':return /遊具|公園|すべり台|滑り台|砂場|遊べ/.test(s)
 case '顧客の声':return /取材|アンケート|話を聞|声を聞|質問|誰に聞|ヒアリング|記録を/.test(s)
 case '情報共有':return /一か所|一箇所|集約|まとめ|置き場|更新|連絡|共有|掲示板|残す|通知/.test(s)
 case '相談のしやすさ':return /声をかけ|チャット|質問|二人で|ペア|相談/.test(s)
 default:return false
 }
}
// A label is promoted only by an explicit noun, corroboration, or an edit.
// Uncertain observations keep their source and cannot form a cross-round link.
function directHeading(key,items){
 const all=items.map(a=>a.info.s).join(' ')
 const rules={
  'プロダクト管理':[['プロダクトマネージャー',/プロダクトマネージャ/],['PMの役割',/PMの役割|PMは何/],['プロダクトオーナー',/プロダクトオーナー/]],
  '避難所':[['避難所までの道',/避難所(?:まで|への).{0,5}(?:道|行き方|経路)/],['避難経路',/避難経路|避難ルート/]],
  '防災訓練':[['避難訓練',/避難訓練/]],
  '備蓄':[['非常食',/非常食/]],
  'ラーメン':[['ラーメン屋の行列',/ラーメン屋.{0,5}行列/]],
  '返却':[['本の返却',/(?:本|図書|貸し出し|貸出)/],['返却期限',/返却期限/],['返却日',/返却日/]],
  '採用':[['面接の日程',/(?:面接|選考).{0,7}(?:日程|候補日)/],['面接',/面接/]],
  '窓際':[['窓際の席',/(?:窓際|窓ぎわ)の席/],['カーテン',/^(?!.*窓).*カーテン/]],
  '光熱費':[['電気代',/^(?!.*(?:水道|ガス)).*電気(?:代|料金)/]],
  '注文':[['注文のキャンセル',/注文(?:の|を)キャンセル/]],
  '料理':[['料理教室',/料理教室/],['給食',/給食/],['献立',/献立/],['作り置き',/作り置き/]],
  'データ分析':[['売上',/売り?上げ?/],['解約率',/解約率/],['継続率',/継続率/],['アンケート結果',/アンケート結果/]],
  '学び':[['宿題',/宿題/],['授業',/授業/],['研修',/研修/]],
  '働き方':[['在宅勤務',/在宅勤務/],['通勤',/通勤/],['残業',/残業/]],
  '開発':[['リリース',/リリース/],['デプロイ',/デプロイ/]],
  'バス':[['帰りのバス',/帰りのバス|最終バス|終バス/],['バスの本数',/バスの本数/],['バスの時刻',/バスの時刻/],['バス停',/バス停(?:で|が|の)/]],
  '朝会':[['朝会の長さ',/朝会.{0,8}(?:長|時間|分かか)/],['朝会の進め方',/進め方|司会|発言/]],
  'レビュー':[['レビュー待ち',/レビュー待ち|レビュー.{0,6}待|確認待ち/],['コードレビュー',/コードレビュー/]],
  '案内表示':[['海までの道',/海(?:岸|辺)?(?:まで|へ|に).{0,8}(?:道|行|行き|迷|案内|分か|わか)/],['駅からの道',/駅から.{0,12}道/],['道案内',/道案内|道が|どの道|道に迷/]],
  '段差と移動':[['ベビーカーと段差',/ベビーカー.{0,6}段差|段差.{0,6}ベビーカー/],['段差',/段差/],['車いす',/車椅子|車いす/],['ベビーカー',/ベビーカー/]],
  'ベンチ':[['木陰のベンチ',/木陰.{0,4}ベンチ|ベンチ.{0,4}木陰/],['休める場所',/休める場所|座れる場所|座れない/]],
  '遊び場':[['子どもの遊び場',/こども|子供|子ども/],['遊具',/遊具/]],
  '夜道':[['地下道',/地下道/]],'議事録':[['議事録の共有',/議事録.{0,6}共有/]],
  '情報共有':[['引き継ぎ',/引き?継/]],'みかん':[['みかんの活用',/ジャム|ジュース|使い道|活用/],['規格外のみかん',/規格外/],['みかんの収穫',/みかんの収穫/]],
  '生成AI':[['人工知能',/人工知能/]],'荷物':[['荷物の預け先',/預け/]]
 }
 if(key==='生成AI'&&!/生成AI/.test(all))return /人工知能/.test(all)?'人工知能':'AI'
 return rules[key]?.find(([,re])=>re.test(all))?.[0]||key
}
// Unsupported subjects are discovered from complete words in this round.
// An exact independent mention is needed to join a compound to a shorter
// word. In particular, 名前 and 氏名 never match simply because of 名.
const vaguePart=/^(?:方法|地域|日本|活動|時間|場所|名前|期間|市場|体験|人材|担当|制作|作業|確認|企画|日程|担当者|家族|調整|仕事|業務|内容|整理|管理|目標|環境|子ども|センター|サービス|開発|課題|今後|調査)$/
function repeatedRoots(context){
 const whole=new Map(),out=new Map()
 for(const {info,i,entry} of context){
  if(info.ambiguous||entry.weak||entry.group||info.strong&&!info.strong.broad)continue
  for(const {word,part} of info.terms){
   if(part||vaguePart.test(word)||word.length<2)continue
   if(!whole.has(word))whole.set(word,[])
   whole.get(word).push(i)
  }
 }
 for(const {info,i} of context){
  if(info.strong&&!info.strong.broad)continue
  const focus=info.terms.find(t=>t.weight>1.5&&!t.part)
  if(!focus||focus.word.length<3)continue
  const options=[]
  for(let n=2;n<focus.word.length;n++){
   for(const root of [focus.word.slice(0,n),focus.word.slice(-n)]){
    const all=whole.get(root)
    if(all&&all.some(j=>j!==i&&Math.abs(j-i)<=5))options.push(root)
   }
  }
  if(options.length)out.set(i,options.sort((a,b)=>b.length-a.length)[0])
 }
 return out
}
function assign(data,roundIndex,offset){
 const books=/図書|読書|絵本|書籍|本の貸/.test(data.theme||'')||data.entries.some(e=>/図書|読書|絵本|書籍|本の貸/.test(e.text))
 const context=data.entries.map((entry,i)=>({entry,info:inspect(entry.text),i,books,round:roundIndex+1,seq:offset+i+1}))
 const roots=repeatedRoots(context)
 const rootLabels=new Set(roots.values())
 const positions=new Map()
 for(const {info,i,entry} of context)if(!info.ambiguous&&!entry.weak&&!entry.group)for(const key of info.keys){
  if(!positions.has(key))positions.set(key,[])
  positions.get(key).push(i)
 }
 // A deliberate rename applies to matching later contributions from this
 // round only. Renaming a single isolated statement must never train a rule.
 const aliases=new Map()
 for(const {entry} of context){
  if(!entry.group||!entry.groupBase)continue
  const key=fold(entry.groupBase),name=custom(entry.group)
  if(!aliases.has(key))aliases.set(key,name)
  else if(aliases.get(key)!==name)aliases.set(key,null)
 }
 const priorByKey=new Map()
 let last
 for(const x of context){
  const {entry,info,i}=x
  const {strong,s,cue}=info
  const correlate=key=>{
   const list=positions.get(key)
   return list?.length>1&&(list.length>8||list.some(n=>n!==i&&Math.abs(n-i)<=5))
  }
  const match=info.terms.find(t=>!t.part&&!vaguePart.test(t.word)&&t.weight>=1.65&&(correlate(t.word)||rootLabels.has(t.word)))
  const candidate=match||info.terms.find(t=>t.weight>=3)
  const provisional=(info.ambiguous||entry.weak)&&!entry.edited
  let name=strong?.title
  let reason=strong?'発言中の「'+strong.match+'」':''
  if(!name||strong.broad&&candidate&&match&&!strong.match.includes(candidate.word)){
   if(candidate){name=candidate.word;reason=match?'近くの発言にも「'+name+'」':'話題の中心語「'+name+'」'}
  }
  // A specific repeated object can outrank a contextual word, such as
  // 「給水所」 in 「マラソンの給水所が混む」. The picture uses the same
  // supporting object, unless the speaker used a more precise action.
  if(match&&match.weight>=3&&match.word.length>=3&&!strong?.match.includes(match.word)){
   const grounded=info.hits.find(h=>h.match.length>=2&&match.word.includes(h.match))
   if(grounded&&(!strong||strong===grounded||match.weight>=5)&&grounded.weight>0&&grounded.weight<4){
    name=match.word;reason='繰り返し出てきた「'+name+'」';x.visual=grounded
   }
  }
  if(!match&&roots.has(i)){
   name=roots.get(i);reason='周囲の発言にもある「'+name+'」'
  }
  // Respect named returns and topic changes, including conversations about
  // a different object which happen to mention the workshop's own title.
  const prev=last&&!shift.test(s)&&(!entry.at||!last.entry.at||Math.abs(entry.at-last.entry.at)<45000)?last:null
  const follow=here.test(s)||cue==='follow'||cue==='alternative'||info.role==='offer'
  const related=prev&&linkByMeaning(prev.base,s)
  let group
  if(entry.group){
   name=custom(entry.group);group='g/'+fold(name);reason='指定した話題'
  }else if(provisional){
   name=strong?.title||'聞き取りメモ'
   reason='発言が途中か、聞き取りが不確かなため'
   group='fragment/'+x.round+'/'+x.seq
  }else if(cue==='combine'&&!strong&&prev&&!prev.provisional&&i>=2&&/(?:この|その|あの)?(?:二つ|ふたつ|2つ|両方|両者|どちら|どっちも|どちらも|それら)/.test(s)){
   const earlier=context[i-2]
   if(!earlier.provisional){
    if(earlier.id===prev.id){group=prev.id;name=prev.name}
    else{group='join/'+x.round+'/'+x.seq;name='二つの案'}
    reason='直前の二つを指す表現'
   }
  }else if(cue==='return'&&name&&priorByKey.has(fold(name))){
   group=priorByKey.get(fold(name)).id
   name=priorByKey.get(fold(name)).name;reason='前の話題を明示'
  }else if(prev&&!prev.provisional&&cue!=='return'){
   const shared=Array.from(info.keys).some(k=>prev.info.keys.has(k))
   const link=related&&(info.role!=='issue'||!strong||prev.name===strong.title)&&(!strong||strong.broad||follow&&strong.title==='議事録'||['話題の整理','会議','役割分担','案内表示','木陰','ベンチ','多言語','参加者','連絡方法','日程','整理券','ものづくり'].includes(strong.title)||follow&&strong.title==='撮影')
   const joins=follow&&(!strong||strong.broad&&cue==='follow')&&(!candidate||cue==='follow'||info.role==='offer'||cue==='alternative')
   if((link||joins||shared&&(!strong||strong.broad))&&cue!=='combine'){
    name=prev.name;group=prev.id
    reason=link?'直前の「'+name+'」と関係する表現':shared?'前の発言と共通の言葉':'前の発言への応答'
   }
  }
  if(!name){
   const term=info.terms.find(t=>t.weight>=1.3)
   if(term&&!/^(?:ちょっと|それ|さっき|だから|ところで)/.test(term.word)){name=term.word;reason='発言中の「'+name+'」'}
   else{
    name='会話のメモ';reason='確かな話題名を決めず発言を残した'
    group='memo/'+x.round+'/'+x.seq
   }
  }
  const base=entry.groupBase||(group&&prev&&group===prev.id?prev.base:name)
  if(!group&&aliases.get(fold(name))){
   name=aliases.get(fold(name))
   reason='この回で変更した話題名'
  }
  const id=group||'g/'+fold(name)
  const uncertain=!!(provisional||id.startsWith('memo/'))&&!entry.edited
  Object.assign(x,{id,name,base,reason,provisional:uncertain,interrupted:!!last&&(!prev||last.provisional)})
  if(!uncertain){
   priorByKey.set(fold(name),x)
   for(const k of info.keys)priorByKey.set(fold(k),x)
  }
  last=x
 }
 return context
}
const normalizeRole=v=>['observation','issue','idea','offer'].includes(v)?v:null
const shortTitle=t=>t.length>24?Array.from(t).slice(0,24).join(''):t
const kindOf=role=>role==='observation'?'word':role==='offer'?'idea':role
function sentence(x,title){
 const {entry,info,provisional}=x
 const role=normalizeRole(entry.role)||(provisional?'observation':info.role)
 let words=clean(entry.note)||excerpt(info,info.strong?.match||title)
 const direct=x.visual||info.strong
 let image=entry.image??preciseImage(info.s,direct)
 if(entry.image==null&&direct?.title==='返却'&&x.books&&!/通知|リマイン|アラーム|メール|手紙/.test(info.s))image=307
 if(provisional&&!entry.edited){
  const term=direct?.match
  if(info.ambiguous||info.line.includes('…')){
   words=term||'聞き取りを確認'
   image=direct?.title==='みかん'?272:273
  }else if(entry.weak)image=273
 }
 if(image==null){
  image=question.test(info.line)?13:role==='offer'?139:role==='idea'?130:role==='issue'?143:273
 }
 return {words,image,role,kind:kindOf(role),justTitle:title===words,uncertain:provisional}
}
export function combine(rounds,{theme}={}){
 const groups=new Map(),events=[],timeline=[]
 let offset=0
 for(const [index,r] of rounds.entries()){
  for(const x of assign(r,index,offset)){
   if(!groups.has(x.id))groups.set(x.id,{id:x.id,base:x.name,items:[],related:[],rounds:[],facts:[]})
   const topic=groups.get(x.id)
   if(x.entry.group)topic.manual=x.name
   topic.items.push(x)
   if(topic.rounds.at(-1)!==x.round)topic.rounds.push(x.round)
   events.push(x)
  }
  offset+=r.entries.length
 }
 const topics=Array.from(groups.values())
 for(const t of topics){
  t.title=shortTitle(t.manual||directHeading(t.base,t.items))
  t.mentions=t.items.length;t.index=new Map()
 }
 const lastSpoken=new Map(),transitions=[],keywords=new Map(),facts=[],rows=[]
 for(const x of events){
  const t=groups.get(x.id)
  const {seq,entry,round,id,info}=x
  const line=sentence(x,t.title),{kind,role,words}=line
  if(x.interrupted)lastSpoken.clear()
  const previous=lastSpoken.get(id)
  const local=!line.uncertain&&previous?.round===round&&seq-previous.seq<=10&&
   (!entry.at||!previous.at||Math.abs(entry.at-previous.at)<45000||cueOf(info.line)==='return')
  const cue=info.cue||cueOf(words)
  const proposed=kind==='idea'&&cue!=='contrast'&&cue!=='combine'&&cue!=='but'
  const replyTo=local&&proposed?(role==='offer'?previous.seq:previous.root||null):null
  const root=role==='issue'||role==='observation'&&(!local||previous.role!=='issue')?seq:local?previous.root:null
  if(!line.uncertain)lastSpoken.set(id,{round,seq,role,root,at:entry.at})
  // Equality of clipped text never merges two different underlying statements.
  const same=JSON.stringify([role,fold(entry.text),words,line.image])
  let f=t.index.get(same)
  const note={...line,id,key:seq,seq,words,round,cue,terms:distinct([t.title,...info.keys]),figure:entry.figure,replyTo}
  if(!f){
   f={...note,seqs:[],sources:[],figures:[],first:note}
   t.facts.push(f);facts.push(f);t.index.set(same,f)
  }
  f.latest=note;f.seqs.push(seq)
  if(f.sources.at(-1)!==round)f.sources.push(round)
  if(entry.figure)f.figures.push({seq,figure:entry.figure,source:round})
  const why=line.uncertain?x.reason:x.entry.group?'手動で指定':x.reason
  rows.push({...note,reason:why,source:entry.text,channel:entry.channel,title:t.title,at:entry.at,base:x.base,interrupted:x.interrupted})
  for(const term of info.keys)if(term.length>1&&!line.uncertain){
   if(!keywords.has(term))keywords.set(term,new Map())
   const refs=keywords.get(term)
   if(!refs.has(id))refs.set(id,seq)
  }
  timeline.push({seq,topic:id,round,fact:f.key,replyTo,reaction:false})
  const last=transitions.at(-1)
  if(last?.topic===id&&last.round===round)last.through=seq
  else transitions.push({topic:id,round,from:seq,through:seq})
 }
 const connections=[]
 for(const [term,ids] of keywords){
  if(ids.size<2||ids.size>4)continue
  let prev
  for(const [id,seq] of ids){
   if(prev&&connections.length<32){
    const a=groups.get(prev.id),b=groups.get(id)
    if(!a.related.includes(id)){
     a.related.push(id);b.related.push(prev.id)
     connections.push({from:prev.id,to:id,via:[term],first:prev.seq,when:seq})
    }
   }
   prev={id,seq}
  }
 }
 const stories=topics.map(t=>{
  const first=t.facts[0]
  delete t.items;delete t.index
  return {key:t.id+'#'+first.key,seq:first.key,title:t.title,notes:t.facts,id:t.id,image:first.image,related:t.related,sources:t.rounds,count:t.mentions}
 })
 const names=distinct(rounds.map(r=>r.theme).filter(Boolean))
 const subject=theme||(!names.length?'今日の話':names.length===1?names[0]:'みんなの話')
 const counts={rounds:rounds.length,entries:rows.length,unique:facts.length,topics:topics.length,uncertain:rows.filter(n=>n.uncertain).length}
 const featured=stories.filter(s=>s.notes.some(n=>!n.uncertain)).sort((a,b)=>b.sources.length-a.sources.length||b.count-a.count)
 const picks=distinct(featured.flatMap(s=>s.notes.filter(n=>!n.uncertain).map(n=>n.image))).filter(i=>![12,13,14,137,273].includes(i))
 const relations=readRelations(rows,topics,timeline)
 const firstImage={}
 for(const row of rows)firstImage[row.image]??=row.seq
 const overall={firstImage,theme:subject,place:subject,counts,connections,transitions,timeline,
  dialogue:{relations},picks,odawara:/小田原/.test(subject),priority:featured.map(s=>s.id)}
 return {stories,context:{topics,overall},rows,count:rows.length,unique:facts.length}
}
export function posterStories(stories){
 const out=[]
 for(const g of stories){
  let start=0
  while(start<g.notes.length){
   let end=start,budget=0
   while(end<g.notes.length&&end-start<5){
    const use=Math.max(12,Array.from(g.notes[end].words).length)
    if(end>start&&budget+use>89)break
    budget+=use;end++
   }
   if(end-start>1&&g.notes[end]?.replyTo===g.notes[end-1].key)end--
   const notes=g.notes.slice(start,end)
   out.push({...g,seq:notes[0].key,key:g.key+'/'+start,notes,image:notes[0].image,continued:start>0,sources:distinct(notes.flatMap(n=>n.sources)).sort((a,b)=>a-b)})
   start=end
  }
 }
 return out
}
