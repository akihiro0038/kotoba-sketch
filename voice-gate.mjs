// In-memory voice activity detection. Keep a pre-roll to preserve the
// consonants, a short trailing breath, and no open-ended recording.
export function voiceGate(onChunk){
 let floor=.0018,pre=[],lead=0,busy=false,frames=[],size=0,talk=0,gap=0,hit=0,overlap=0
 let sum=0,base=.004,rolling=.045,lowest=Infinity,highest=0
 let ambient=[],frameNo=0
 const carry=5500
 function flush(force=false){
  if(!busy){pre=[];lead=0;hit=0;overlap=0;return}
  const data=new Int16Array(size)
  let offset=0
  for(const frame of frames){data.set(frame,offset);offset+=frame.length}
  const end=Math.max(0,size-Math.max(0,gap-3900))
  // A continuous low hum can exceed a fixed level in a venue. A voice
  // varies over a syllable. Reject steady low signals, never mere silence.
  const steady=highest<.052&&highest<lowest*1.34
  if(talk>=3200&&end>5500+overlap&&!steady){
   const rms=Math.sqrt(sum/Math.max(1,talk))
   const relative=Math.max(0,Math.min(1,.55+.58*Math.log2(Math.max(.0001,rms/rolling))))
   const signal=Math.max(0,Math.min(1,(rms/Math.max(.003,base)-2)/12))
   const energy=.57*relative+.43*signal
   rolling=rolling*.78+rms*.22
   onChunk(data.slice(0,end),{duration:end/16000,voiced:talk/16000,energy,trailing:gap/16000,elapsed:size/16000})
  }
  busy=false;frames=[];talk=0;gap=0;size=0;hit=0;sum=0;lowest=Infinity;highest=0
  pre=force?[data.slice(-carry)]:[];lead=force?carry:0;overlap=lead
 }
 function push(pcm,rms){
  const n=pcm.length
  ambient.push(rms)
  if(ambient.length>94)ambient.shift()
  if(ambient.length>=28&&++frameNo%6===0){
   const levels=[...ambient].sort((a,b)=>a-b)
   const low=levels[Math.floor(levels.length*.16)],high=levels[Math.floor(levels.length*.86)]
   // Adapt during sustained background sound too. Limit the rise so that
   // a long speech never raises the noise floor to the speaker's own level.
   if(high<low*1.75&&low<.056)floor=Math.max(floor,low)
   else if(low<.024)floor+=.31*(low-floor)
  }
  // Preserve voices further across the table. The relative threshold
  // still follows room noise and the steady-signal check rejects fans.
  const threshold=Math.max(.0026,Math.min(.045,floor*(busy?1.48:2.15)))
  const voice=rms>threshold
  if(!busy){
   pre.push(pcm);lead+=n
   floor+=((voice?Math.min(rms,.04):rms)-floor)*(rms>floor?.013:.11)
   hit=voice?hit+n:Math.max(0,hit-2*n)
   // A forced split leaves its entire overlap in one block. Discard only
   // stale samples, never that whole block while confirming speech onset.
   const excess=lead-carry-hit
   if(excess>0){
    let trim=excess
    while(trim>=pre[0].length)trim-=pre.shift().length
    if(trim)pre[0]=pre[0].subarray(trim)
    overlap=Math.max(0,overlap-excess)
    lead-=excess
   }
   if(hit<960)return false
   busy=true;frames=pre;size=lead;talk=hit-n;base=floor;pre=[];lead=0
  }else{frames.push(pcm);size+=n}
  if(voice){talk+=n;gap=0;sum+=rms*rms*n;lowest=Math.min(lowest,rms);highest=Math.max(highest,rms)}else{gap+=n}
  // Natural pauses take priority. A long monologue still updates in parts.
  if(gap>=(size>58500?3800:8400))flush()
  else if(size>115200)flush(true)
  return busy
 }
 return {push,flush}
}
