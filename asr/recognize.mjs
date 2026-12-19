// This worker only reads same-origin program files. No audio ever enters a request.
import manifest from './model.mjs'
let decoder,prepared,done=0
const goal=Object.values(manifest).flat().reduce((n,f)=>n+f.size,0)
async function segment({path,hash,size}) {
 const url=new URL('../voice/'+path,import.meta.url)
 let store
 try{store=await caches.open('kotoba-k2-v2')}catch{}
 async function check(r) {
  if(!r?.ok)return null
  const bytes=await r.arrayBuffer()
  if(bytes.byteLength!==size)return null
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  const actual=Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')
  return actual===hash?bytes:null
 }
 let data
 try{data=await check(await store?.match(url))}catch{}
 if(!data){
  data=await check(await fetch(url,{mode:'same-origin',referrerPolicy:'no-referrer'}))
  if(!data)throw Error('モデルの一部を確認できません。')
  try{await store?.put(url,new Response(data))}catch{}
 }
 done+=data.byteLength
 postMessage({type:'progress',value:Math.min(95,Math.round(done/goal*95))})
 return data
}
import * as ort from './ort.wasm.min.mjs'
import {transducer} from './recognizer.mjs'
async function loadModel(name){
 const items=manifest[name]
 const bytes=new Uint8Array(items.reduce((s,{size})=>s+size,0))
 let offset=0
 for(let i=0;i<items.length;i+=3){
  const blocks=await Promise.all(items.slice(i,i+3).map(segment))
  for(const block of blocks){bytes.set(new Uint8Array(block),offset);offset+=block.byteLength}
 }
 return bytes
}
async function load(){
 ort.env.wasm.wasmPaths=new URL('./',import.meta.url).href
 decoder=await transducer(ort,loadModel)
 postMessage({type:'ready'})
}
self.onmessage=async({data})=>{
 try{
  await(prepared??=load())
  if(data.type!=='hear')return
  // Context at both edges keeps initial consonants and the last mora.
  const audio=new Int16Array(data.pcm.length+19200+6400)
  audio.set(data.pcm,19200)
  data.pcm.fill(0)
  try{postMessage({type:'result',id:data.id,...await decoder(audio)})}
  finally{audio.fill(0)}
 }catch(error){
  postMessage({type:'fault',id:data.id,detail:String(error?.message||error).slice(0,160)})
 }
}
