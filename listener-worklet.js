// Box-filter resampling keeps the stream mono and small on 44.1/48/96 kHz
// hardware. The output is intentionally silent, including during the show.
class EmakiInput extends AudioWorkletProcessor{
 constructor(){
  super()
  this.frame=new Int16Array(512);this.k=0;this.phase=0;this.sum=0;this.count=0;this.energy=0
 }
 process(inputs,outputs){
  const src=inputs[0]?.[0]
  if(!src)return true
  for(let i=0;i<src.length;i++){
   this.phase+=16000;this.sum+=src[i];this.count++
   if(this.phase<sampleRate)continue
   this.phase-=sampleRate
   const v=Math.max(-1,Math.min(this.sum/this.count,1))
   this.energy+=v*v
   this.frame[this.k++]=v*32767;this.sum=0;this.count=0
   if(this.k===this.frame.length){
    const pcm=this.frame
    this.port.postMessage({pcm,rms:Math.sqrt(this.energy/this.k)},[pcm.buffer])
    this.frame=new Int16Array(512);this.k=0;this.energy=0
   }
  }
  return true
 }
}
registerProcessor('emaki-input',EmakiInput)
