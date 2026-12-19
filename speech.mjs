let agent,loader,resolveReady,rejectReady,pending,serial=0,deadline,last=0
const observers=new Set()
export const progress=handler=>{observers.add(handler);handler(last);return ()=>observers.delete(handler)}
const report=value=>{last=value;for(const fn of observers)fn(value)}
export const prepared=()=>!!agent&&last===100
export function release(error=new Error('聞き取りを停止しました。')){
 agent?.terminate();agent=null;loader=null;clearTimeout(deadline)
 rejectReady?.(error);rejectReady=resolveReady=null
 pending?.reject(error);pending=null;report(0)
}
export function warm(){
 if(loader)return loader
 agent=new Worker(new URL('./asr/recognize.mjs',import.meta.url),{type:'module'})
 loader=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject})
 const fail=()=>release(Error('音声認識を準備できません。接続を確認して再試行するか、文字で続けてください。'))
 const guard=()=>{clearTimeout(deadline);deadline=setTimeout(fail,115000)}
 agent.onerror=fail
 agent.onmessage=({data:d})=>{
  if(d.type==='progress'){guard();report(d.value)}
  if(d.type==='ready'){clearTimeout(deadline);report(100);resolveReady?.(true);rejectReady=resolveReady=null}
  if(d.type==='fault'){if(!d.id)fail();else pending?.reject(Error('聞き取れませんでした。もう一度お話しください。'))}
  if(d.type==='result'&&d.id===pending?.id)pending.resolve({text:d.text,weak:d.weak,alternatives:d.alternatives||[]})
 }
 guard()
 agent.postMessage({type:'warm'})
 return loader
}
export async function hear(pcm,signal,fastOnly=false){
 await warm()
 if(signal.aborted||!agent)throw Error('聞き取りを停止しました。')
 const id=++serial
 const abort=()=>{if(pending?.id===id)release(Error('聞き取りに時間がかかりました。'))}
 try{
  return await new Promise((resolve,reject)=>{
   pending={id,resolve,reject}
   signal.addEventListener('abort',abort,{once:true})
   const copy=pcm.slice()
   agent.postMessage({type:'hear',id,pcm:copy,fastOnly},[copy.buffer])
  })
 }finally{
  signal.removeEventListener('abort',abort)
  if(pending?.id===id)pending=null
 }
}
