// This is a second pass over the same in-memory audio on fast devices.
// Only select whole decoder outputs; never assemble a new sentence by
// splicing guesses, filling in a name, or asking a remote service.
function paced(source,speed){
 const n=Math.floor(source.length*speed)
 const audio=new Int16Array(n+19200+6400)
 if(speed===1)audio.set(source,19200)
 else for(let i=0;i<n;i++){
  const f=i/speed,j=Math.floor(f)
  audio[19200+i]=source[j]*(1-f+j)+(source[j+1]||0)*(f-j)
 }
 return audio
}
const surface=s=>s.normalize('NFKC').replace(/\s/g,'').replaceAll('分か','わか').replaceAll('わたし','私').replaceAll('つくろう','作ろう').replaceAll('子供','子ども')
 .replaceAll('こども','子ども').replaceAll('気付','気づ').replaceAll('つづい','続い').replaceAll('いっしょ','一緒')
 .replaceAll('たとえば','例えば').replaceAll('引継ぎ','引き継ぎ').replaceAll('窓ぎわ','窓際').replaceAll('ユーザの','ユーザーの')
function distance(one,two){
 const a=surface(one),b=surface(two)
 let row=Array.from({length:b.length+1},(_,j)=>j)
 for(let i=0;i<a.length;i++){
  const before=row;row=[i+1]
  for(let j=0;j<b.length;j++)row.push(Math.min(before[j]+(a[i]===b[j]?0:1),row[j]+1,before[j+1]+1))
 }
 return row[b.length]
}
// In casual Japanese the final predicate and a short negative can change
// the meaning. Judge only complete phrases actually returned by the model.
const negative=s=>/(?:ない|ません|なかった|やめる|やめよう|不要|反対|無理)(?:よ|ね|な|なあ|です|と思います|と思う)?$/.test(s)
function completion(text,all){
 const part=text.lastIndexOf('を')+1
 if(!part||part<4)return 0
 const before=text.slice(0,part),end=text.slice(part)
 if(!/^[一-龠ぁ-ん]+(?:こう|ろう|よう|そう|おう|ましょう)$/.test(end)||end.length>8)return 0
 const cut=all.some(x=>x.text.startsWith(before)&&(/^[一-龠]{2,4}$/.test(x.text.slice(part))||x.text===text.slice(0,-1)))
 return cut?Math.min(3.6,end.length+.1):0
}
export function decide(items){
 if(items.length===1)return items[0]
 const v=items.filter(x=>x.text.length>0)
 if(!v.length)return {text:'',weak:true}
 const best=v.map((item,i)=>{
  const total=v.reduce((n,k)=>n+distance(item.text,k.text),0)
  const cut=/(?:[にをがやとのはで]|けれども|だったら|そして|だから)$/.test(item.text)
  return {...item,i,cost:total+(item.weak?1.4:0)+(cut?.85:0)-Math.min(30,item.text.length)*.075-completion(item.text,v)}
 }).sort((a,b)=>a.cost-b.cost||a.i-b.i)[0]
 const different=v.filter(k=>surface(k.text)!==surface(best.text))
 const same=v.length-different.length
 const conflict=different.some(x=>{
  if(negative(x.text)!==negative(best.text))return true
  const d=distance(x.text,best.text),length=Math.max(1,best.text.length,x.text.length)
  return d>=2&&d/length>(same===1?.19:.30)
 })
 return {text:best.text,weak:!!(best.weak||conflict),alternatives:[...new Set(different.map(x=>x.text))].slice(0,2)}
}
export async function listen(decoder,pcm,fastOnly=false){
 const terms=[]
 const start=performance.now(),budget=pcm.length/16
 for(const speed of [1,1.2,1.14]){
  const audio=paced(pcm,speed)
  try{terms.push(await decoder(audio))}finally{audio.fill(0)}
  if(fastOnly||terms.length===2&&surface(terms[0].text)===surface(terms[1].text))break
  if(performance.now()-start>Math.min(1270,budget*.31*terms.length))break
 }
 return decide(terms)
}
