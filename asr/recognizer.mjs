// ReazonSpeech k2 v2, 16 kHz mono. 80 log-mel coefficients for every
// 10 ms, Povey window, 25 ms frames centred on the sample interval.
const N=512,turn=2*Math.PI
const twiddle=fn=>Float64Array.from({length:256},(_,k)=>fn(-turn*k/N))
const real=twiddle(Math.cos),imag=twiddle(Math.sin)
const reversed=Uint16Array.from({length:N},(_,k)=>parseInt(k.toString(2).padStart(9,'0').split('').reverse().join(''),2))
const windowFn=Float64Array.from({length:400},(_,i)=>(.5-.5*Math.cos(turn*i/399))**.85)
const mel=hz=>1127*Math.log(1+hz/700)
const filters=Array.from({length:80},(_,k)=>{
 const base=mel(20),step=(mel(7600)-base)/81
 const bins=[]
 for(let j=1;j<256;j++){
  const w=1-Math.abs((mel(j*16000/N)-base)/step-k-1)
  if(w>0)bins.push([j,w])
 }
 return bins
})
function spectrum(a,b){
 for(let width=2;width<=N;width*=2){
  const half=width/2,step=N/width
  for(let k=0;k<N;k+=width){
   for(let i=k;i<k+half;i++){
    const j=i+half,s=(i-k)*step
    const re=a[j]*real[s]-b[j]*imag[s],im=a[j]*imag[s]+b[j]*real[s]
    a[j]=a[i]-re;b[j]=b[i]-im
    a[i]+=re;b[i]+=im
   }
  }
 }
 for(let k=0;k<256;k++)a[k]=a[k]*a[k]+b[k]*b[k]
}
export function fbank(pcm){
 const length=pcm.length,frames=Math.floor((length+80)/160)
 const x=new Float32Array(frames*80),a=new Float64Array(N),b=new Float64Array(N),v=new Float64Array(400)
 for(let frame=0;frame<frames;frame++){
  a.fill(0);b.fill(0)
  let mean=0
  for(let i=0,j=160*frame-120;i<400;i++,j++){
   const n=j<0?-j-1:j>=length?2*length-1-j:j
   v[i]=(pcm[n]||0)/32768
   mean+=v[i]
  }
  mean/=400
  let last=v[0]-mean
  for(let i=0;i<400;i++){
   const now=v[i]-mean
   a[reversed[i]]=(now-.97*last)*windowFn[i];last=now
  }
  spectrum(a,b)
  for(let j=0;j<80;j++){
   let power=0
   for(const [bin,w] of filters[j])power+=a[bin]*w
   x[80*frame+j]=Math.log(Math.max(1.1920928955078125e-7,power))
  }
 }
 return x
}
export async function transducer(ort,load) {
 ort.env.wasm.numThreads=1
 const tokenText=new TextDecoder().decode(await load('tokens'))
 const alphabet=[]
 for(const line of tokenText.trimEnd().split('\n')){
  const [s,num]=line.split('\t');alphabet[+num]=s
 }
 const session=async name=>ort.InferenceSession.create(await load(name),{executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false})
 const encoder=await session('encoder'),decoder=await session('decoder'),joiner=await session('joiner')
 const ids=values=>BigInt64Array.from(values,BigInt)
 const state=async(a,b)=>(await decoder.run({y:new ort.Tensor('int64',ids([a,b]),[1,2])})).decoder_out
 return async(pcm)=>{
  if(pcm.length<4800)return {text:'',weak:true}
  const input=fbank(pcm)
  const count=input.length/80
  const out=await encoder.run({x:new ort.Tensor('float32',input,[1,count,80]),x_lens:new ort.Tensor('int64',ids([count]),[1])})
  const n=Number(out.encoder_out_lens.data[0]),features=out.encoder_out.data
  let a=-1,b=0,curr=await state(a,b),text='',sure=0,chars=0
  for(let i=0;i<n;i++){
   const one=new ort.Tensor('float32',features.subarray(i*512,(i+1)*512),[1,512])
   const {logit}=await joiner.run({encoder_out:one,decoder_out:curr})
   const values=logit.data
   let token=0,second=-Infinity
   for(let j=1;j<values.length;j++){
    if(values[j]>values[token]){second=values[token];token=j}
    else if(values[j]>second)second=values[j]
   }
   if(token&&token<5222){
    text+=alphabet[token]
    chars++
    if(values[token]-second>=.55)sure++
    a=b;b=token;curr=await state(a,b)
   }
  }
  input.fill(0);features.fill(0)
  return {text:text.normalize('NFKC'),weak:chars<2||sure<chars*.54}
 }
}
