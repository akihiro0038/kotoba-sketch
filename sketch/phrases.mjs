import {hasPrivateName} from './local.mjs'
import {cueOf} from './cues.mjs'
import {evidence} from './lexicon.mjs'

export const clean=s=>String(s??'').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/g,' ').trim()
export const fold=s=>clean(s).normalize('NFKC').toLowerCase().replace(/[ー・、 。!?！？「」]/g,'').replace(/分か/g,'わか')
const filler=/^(?:はい|ええ|そうですね|そうだね|あー|うん|あの|えっと|えーと|なるほど|そうそう|あっ|うーん|そうなんですね|ふーん|えー|、)+$/
const privacy=/(?:\d[-ー‐()（）\s]*){7,}|[@＠]|https?:|氏名|電話番号|メールアドレス|住所は|と申します|私の名前|パスワード|暗証番号|社外秘|内緒|秘密の/u
export const sensitive=s=>privacy.test(s.normalize('NFKC'))||hasPrivateName(s)
const weakNouns=/^(?:今朝|今夜|先週|午後|午前|両方|双方|二者|場所|あれ|これ|その辺|色々|私自身|以[上下]|機会|最後|最初|以前|今回|最近|今後|自分|普通|絶対|結局|目的|二人|時間|私達|私たち|情報|部分|人々|具体|先程|現在|昨日|明日|今日|来週|本当|今度|会社|重要|必要|関係|意味|可能|確か|他|最後|問題|課題|提案|背景|方法|多分|一番|一緒|大体|一応|何|何か|会話|状態|現状|議論|状況|意見|具体的|第一歩|一歩|相手|皆|誰|最終|例えば|大事|場合|一旦|話題|内容|次回|今週|最終的|正直|今年|去年|来年|結構|感覚|体験|目的|社長|副社長|理想|先日|結果|実際|希望|絶対|今回|全部|大丈夫|一回|他社|対応|方向|活用|改善|手段|達成|一部|一方|一つ|二つ|予定|理由|感じ|仕組み|差|気持ち|意識|使い方|小田原|我々|様々|全体|案|事例|感想|大変|心配|以前|その他|一般|可能性|確認|作成|利用|対象|事態|状態|発生|中心|実施|確認事項|解決|具体的|少々|様子|活躍|時代|共通|最近|思考)$/
const segmenter=globalThis.Intl?.Segmenter?new Intl.Segmenter('ja',{granularity:'word'}):null
const noun=s=>/^(?:[\p{sc=Han}々ヶ]+|[\p{sc=Katakana}ー]+|[a-zA-Z][a-zA-Z0-9+_.-]*)$/u.test(s)
const drop=/^(?:ちょっと|おそらく|全然|今|一度|見|気|何|誰|何人|自分|事|話|あと|前|話す|感|色々|様|同じ|他|中|一|二|三|方|者|達|いい|せい|的|用|時|数|時点|年|月|日|目|案|最近|長|基本|普通|全員|是非|提案|意見|重要|正直|前回|課題|実際|面白|大切)$/
// Japanese word segmentation also gives whole mixed-script nouns such as
// 折り紙 and おもちゃ. Only consider them in noun positions. Do not treat
// discourse markers or the stem of an inflected verb as a subject.
const vagueKana=/^(?:ところ|かたち|いろいろ|いままで|これから|このあと|さきほど|こちら|あちら|そちら|あのとき|こっち|そっち|あっち|どっち|どちら|だれか|なにか|なかで|わたし|わたしたち|ぼくら|あなた|みんな|みなさん|こんな|そんな|それぞれ|こういう|ああいう|どういう|ここから|ことばかり|そういう|なかなか|とりあえず|なんか|やっぱり|ひとつ|ふたつ|たくさん|もっと|いまの|あたり|いっぱい|だいたい|とにかく|なんとなく|よかった|ている|ところで|これまで|やり方|初めて|他にも|ほかにも|たとえば|例えば|ちょっと|ひとり|さっき|自分たち|したい|できる|すること|一緒に|だけど|なるほど|すごい|いくつか|すべて|何か|今まで|考え|思い|思う|気持ち|そうそう|そうしよう|ありがとう|そうですね|ほとんど|ちなみに|なんでも|あんまり|たしか|結局|この前|こんど|けっこう|いちばん)$/
const nounSlot=/^(?:について|に関して|(?:[をがはのも]|に(?:は|も)?|で|って|なら)(?!す|きる))/
function objects(s){
 const items=segmenter?[...segmenter.segment(s)].map(v=>v.segment):s.match(/[一-龠々]+|[ァ-ヴー]+|[A-Za-z]+|./gu)||[]
 const out=[]
 for(let i=0;i<items.length;i++){
  let word=items[i]
  if(weakNouns.test(word)||drop.test(word))continue
  if(!noun(word)){
   if(!segmenter||vagueKana.test(word)||word.length<2||word.length>12||word==='づくり')continue
   if(items[i+1]==='づくり'&&word.length<=7)word+=items[++i]
   const isKana=/^[ぁ-ゖー]{3,}$/.test(word)&&!/(?:って|れる|った|ない|たら|たい|ます|よう|です|そう|ない|しい)$/.test(word)
   const mixed=/^[\p{sc=Han}々ぁ-ゖー]+$/u.test(word)&&/[一-龠]/u.test(word)&&!/(?:って|しい|れる|たい|ます|です|った|ない|から|いる|する|するな|違う|かも)$/.test(word)
   if(!isKana&&!mixed)continue
   if(!nounSlot.test(items.slice(i+1,i+4).join('')))continue
  }
  const original=word
  while(i+1<items.length&&noun(items[i+1])&&!weakNouns.test(items[i+1])&&!drop.test(items[i+1])&&word.length+items[i+1].length<13)word+=items[++i]
  if(word.length<2||word.length>16||weakNouns.test(word)||/^(?:ソレ|コレ|ケド|ナンカ|サン)$/.test(word))continue
  const tail=items.slice(i+1,i+4).join('')
  const focus=/^(?:に(?:ついて|関して)|の(?:話|件|こと)|って|なら|[がはも])/.test(tail)
  const weight=focus?5:/^[をの]/.test(tail)?3:/^(?:から|に|へ|で|と)/.test(tail)?1.7:1
  out.push({word,weight:weight+Math.min(word.length,6)*.15})
  if(word!==original&&original.length>1)out.push({word:original,weight:.9,part:true})
 }
 return out.sort((a,b)=>b.weight-a.weight)
}
const skip=/^(?:(?:えーっと|えっと|えーと|あのー?|そのー|うーん|はい|なんか|まあ|うん|そうですね|ちょっと|それでですね)[、 ]*)+/u
export function splitTurns(input,spoken=false){
 let hidden=0
 const entries=[]
 const lines=String(input).replace(/\r\n?/g,'\n').split(/[。!！?？\n]+|(?<=[a-z])\.(?=\s+[A-Z])/u)
 for(const line of lines){
  const raw=clean(line)
  if(!raw||!/[0-9\p{L}]/u.test(raw)||filler.test(raw))continue
  if(sensitive(raw)){hidden++;continue}
  if(spoken&&(/^(?:ご視聴|字幕制作|チャンネル登録|ご清聴ありがとう)/.test(raw)||/^(.)\1{3,}$/.test(raw)))continue
  // Keep complete short clauses and protect the unabridged source.
  const turns=raw.split(/(?:[、 ]+|(?<=(?:ました|でした|です|だね|よね|ませ[ん]|ます|したい|ない|かった|だよ|だな|と思う|なんだ|つらい|むずかしい|困ってる|だろう|なんですよ|しましょう|だと思う|だった|なんですけど)))(?=(?:ところで|話は変わ|そういえば|一方で|それに対して|別の話|それなら|その一方で|じゃあ|もう一つは|他にも|その二つを|でも、|さっきの))|(?<=ます|でした|ですよね|と思います|したいです|しましょう|ません|ですね|だったんです)(?:、| (?=\S)|(?=[一-龠ァ-ン]))/u)
  for(const turn of turns){
   let s=turn.replace(/^[、\s]+|[、\s]+$/g,'')
   if(!s||filler.test(s))continue
   while(s.length>140){
    const near=s.slice(0,135)
    let n=near.lastIndexOf('、')+1
    if(n<50)n=segmenter?[...segmenter.segment(near)].at(-1).index:120
    if(n<1)n=120
    if(/[\uD800-\uDBFF]/.test(s[n-1]))n--
    entries.push(s.slice(0,n));s=s.slice(n)
   }
   if(s)entries.push(s)
  }
 }
 return {entries,hidden}
}
const promise=/(?:私|僕|わたし|自分|うち|一緒).{0,15}(?:手伝|担当|やります|します|協力|参加|声をかけ|書きます|作ります)/
const propose=/(?:直そ|片付けよ|買お|しまお|入れよ|届けよ|手伝お|集めよ|試してみよ|変えてみよ|折ろ|いこ)う|をやめたい|(?:は|のは)どう(?:かな|でしょう|ですか)|集めたい|提案し|を提案|(?:して|って|にして|るのは|案は)どう(?:かな|ですか|でしょう)|つながりたい|呼んでみたい|したい(?:です|な|と思|$)|守りたい|考えよう|寄りたい|始めたい|作りたい|ほしい|欲しい|やってみ|できたら|あればいい|たらどう|ませんか$|一つにし|組み合わせよ|てみよう|にしてみ|したらどう|を試す|しませんか|しよう|にするのは|てはどう|てみたい|たいです|(?:増や|減ら|改善|変更|利用|解決|見直|挑戦|参加|修正|つながりを作り|共有|実現|相談|応援|開催|始め|見せ|伝え|使い|聞き|探し|読み|見つけ|訪れ|入り|行き|来|歩き|試し|遊び|足し|飲み|なり|やり|やめ|学び|届け|描き|話し|買い|受け|作り|置き|育て|考え)し?たい(?:と思|です|な|$)|がいい|といい|にしよう|ましょう|(?:やろ|行こ|出そ|作ろ|つくろ|置こ|設けよ|描こ|増やそ|減らそ|変えよ|決めよ|貼ろ|つけよ|使お|使ってみよ|あつめよ|集めよ|聞こ|試そ|始めよ|足そ|わけよ|分けよ|開こ|広げよ|見直そ|しよ|終わろ|書いておこ|済ませよ|送ろ|並べよ|見せよ|つけよ|付けよ|立てよ|読み直そ|飾ろ|塗ろ|始めよ|決めよ|学ぼ|おこ|取ろ|移そ|選ぼ|飲も|走ろ|載せよ|出かけよ|立ち上げよ|伸ばそ|見よ|守ろ|集まろ|読も|書こ|整えよ|付け替えよ|まとめよ|切り上げよ|伝えよ|載せよ|持ち寄ろ|やめよ|配ろ|揃えよ|つなご|合わせよ|募ろ|書こ|終えよ|貸そ)う/
const concern=/壊れ|暗い|片付かない|決まらない|調子が悪|時間が合わ|間に合わ|収まらな|足りな|少な|不便|分からな|わからな|にくい|づらい|大変|迷う|混む|心配|困[るっ]|つらい|悩|問題|不足|見つからな|忘れ(?:る|て|がち|た)|遅い|高すぎ|が高い|時間がかか|日差しが強|まぶしい|眩しい|うまくいかな|できな|使えな|難し|課題|長すぎ|時間が長い|待ちが長|長引|遅れ|乗れな|届かな|伝わら|多すぎ|見えな|かかりすぎ|溜まって|散らば|ばらばら|バラバラ|帰れな|売れな|過ぎる|怖い|危ない|不安|(?:場所|席|時間|ベンチ|バス|人|情報|機会|余裕|屋根|木陰|目印|手段)がない/
export function classify(s){
 if(/(?:決まっていない|しないことに|やらない|するつもりはない|とは限らない|わけではない|ではありません|しなくていい|とは思わない)/.test(s))return 'observation'
 if(promise.test(s)&&!/できない|難しい|ほしい|欲しい|頼み|ますか|ません/.test(s))return 'offer'
 if(/(?:何を|何が|誰が|どんな|どのような|どうして|なぜ).*(?:だろう|でしょう|かな|ですか|のか|んだろう)$/.test(s))return 'observation'
 if(/どうしよう|どうしたら|どうすれば|どうやって|何を話そう/.test(s))return 'observation'
 if(propose.test(s))return 'idea'
 if(concern.test(s)&&!/課題(?:を解決した|はない)|問題(?:は|が)?ない|困っていない|が解消/.test(s))return 'issue'
 return 'observation'
}
const fragment=/(?:…|\.\.\.)|(?:の(?:こと|話)(?:を|が)(?:してある|やってある|なってるだけ)$|何と言うか|とかなんか|みたいな感じの|についてはその|っていうことでその|(^|、)(?:それまで|ほぼ|だから|そこに|それから)$)/
const corrections=/(?:じゃなく(?:て)?|ではなく(?:て)?|じゃない(?:よ)?、|よりもむしろ)[、 ]*/u
const cache=new Map()
export function inspect(text){
 let x=cache.get(text)
 if(x)return x
 const line=text.replace(skip,'').trim()||text
 const corrected=line.split(corrections).filter(Boolean)
 const s=corrected.at(-1)||line
 const terms=objects(s),hits=evidence(s)
 const cue=cueOf(line)
 const strong=hits[0]?.weight>0?hits[0]:null
 const ambiguous=fragment.test(s)||s.length<2
 const role=ambiguous?'observation':classify(line)
 const keys=new Set([...hits.filter(t=>!t.broad).map(t=>t.title),...terms.filter(t=>t.weight>1.65).map(t=>t.word)])
 x={s,line,hits,strong,ambiguous,role,terms,cue,keys,changed:corrected.length>1}
 if(cache.size>=4000)cache.delete(cache.keys().next().value)
 cache.set(text,x)
 return x
}
export function clearWords(){cache.clear()}
export function excerpt(info,focus){
 const {line,changed}=info
 if(line.length<=31)return line
 const core=line.replace(/^(?:そうですね、|そうなんですが、|それで、|私の場合は、|たとえば、|例えば、|個人的には、|さっきの話に戻ると、)/,'')
 .replace(/(?:というふうに思っています|と思っているんですよね|ということなんですよね|んですよね|という話です|と思います|んじゃないかなと思っていて|だと思うんです|と思うんですけど)$/,'')
 if(core.length<=31)return core
 const clauses=core.split(/、|(?<=ですけれども|けれども|のですが|んですけど|のに|ていて|例えば)/).filter(p=>p.length>0)
 // Never concatenate fragments from opposite ends or invert a comparison.
 if(clauses.length>1&&!changed&&!/ない[、が]|ではなく|わけでは|ないと|けれど|けど/.test(line)){
  let best=null
  for(const [i,clause] of clauses.entries()){
   // A trailing condition or reason cannot stand in for what was said.
   if(i<clauses.length-1&&/(?:[にはをがとでのやも、て]|から|れば|たら|なら|けど|けれども|つまり|関して|として|ので|たり|場合|ため|のに|つつ|しながら)$/.test(clause))continue
   if(i>0&&/^(?:それ|その|この|これ|そこ|そう|あれ|あの|同じ|じゃあ|こっち|こういう)/.test(clause))continue
   if(/(?:仮に|もし|場合|たら|であれば|ならば|というより)/.test(line)&&i>0)continue
   const score=(clause.includes(focus)?12:0)+Number(propose.test(clause)||concern.test(clause))*7+(i===clauses.length-1?3:0)+Math.min(clause.length,18)*.3
   if(clause.length>=6&&clause.length<=32&&(!best||score>best.score))best={score,clause}
  }
  if(best&&best.score>=13)return best.clause
 }
 return core
}
