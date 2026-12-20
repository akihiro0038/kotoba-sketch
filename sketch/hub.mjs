import {drawScene} from './art.mjs'
import {paintPerson} from './portrait.mjs'
import {lettering,measure,rows,sea,black,paper,disc,clamp,ease,pen} from './brush.mjs'
export function subject(c,theme,x,y,w,t=1){
 const lines=measure(theme)<15?[theme]:rows(theme,18)
 const size=Math.min(lines.length===2?49:75,w/Math.max(...lines.map(measure)))
 for(const [i,s] of lines.entries()){
  const ctr=y+size*(i-(lines.length-1)/2)*1.09
  const span=Math.min(w,measure(s)*size)
  pen(c,[[x-span*.5,ctr],[x,ctr+2],[x+span*.5,ctr-1]],paper,size*1.28,t)
  pen(c,[[x-span*.52,ctr+size*.24],[x,ctr+size*.28],[x+span*.51,ctr+size*.2]],'#ffd04d',size*.35,t)
  lettering(c,s,x,ctr,size,{bold:.058,t,width:w,align:'center'})
 }
}
// The two orbiting drawings and the people in the centre come from these
// specific conversations. The user's theme is shared by print and projection.
export function hub(c,art,plan,clock,progress,people,final,rush,accent){
 const {x,y,w,h}=plan.town
 const overall=plan.overall||{},theme=overall.theme||'今日の話'
 c.save();c.translate(x+w*.5,y+h*.5);c.rotate(-.023)
 const u=Math.min(w/820,h/428)
 c.scale(u,u)
 const onset=ease(0,.35,progress)
 if(final) c.globalAlpha*=onset
 const picks=(overall.picks||[]).slice(0,5)
 if(final){
  rush(c,[[-394,87],[-311,-14],[-207,-105],[-41,-134],[167,-107],[313,-51],[402,36]],'#ffce32',66,progress,578,.69)
  rush(c,[[-398,115],[-275,48],[-50,82],[130,55],[293,47],[401,-22]],'#0bad9c',48,progress,13,.84)
 }
 disc(c,0,-34,133,'#fff2c3')
 for(let i=0;i<2;i++){
  const pic=picks[i]
  const k=i?1:-1
  if(pic===undefined)continue
  const seq=overall.firstImage?.[pic]||1
  const t=final?ease(.15,.7,progress):ease(.12,.9,clock(seq))
  if(!t)continue
  disc(c,k*276,-41,91*t,paper)
  drawScene(c,art,pic,k*276,-41,161,146,t,k*.12)
 }
 const guests=people.filter(p=>p.face).slice(0,final?7:6)
 if(!guests.length){
  const img=art.workshop
  if(img){
   c.save();c.globalAlpha*=onset
   const v=Math.min(345/(img.naturalWidth||img.width),278/(img.naturalHeight||img.height))
   const ww=(img.naturalWidth||img.width)*v,hh=(img.naturalHeight||img.height)*v
   c.drawImage(img,-ww/2,-62-hh/2,ww,hh);c.restore()
  }else drawScene(c,art,137,0,-42,313,255,onset)
 }else{
  const twoRows=guests.length===5||guests.length===6
  const back=twoRows?guests.length-3:0
  const size=twoRows?123:Math.min(220,490/(guests.length+.2))
  for(const [i,p] of guests.entries()){
   const top=i<back
   const columns=twoRows?(top?back:3):guests.length
   const offset=(top?i:i-back)-(columns-1)*.5
   const lift=accent?.seats===guests.length&&accent.seat===i?Math.sin(clamp(clock(accent.seq)/2)*Math.PI):0
   const x=offset*size*.86+(twoRows?(top?-6:6):0)
   const y=(twoRows?(top?-108:-4):-42)+Math.abs(offset)*(twoRows?5:10)-lift*11
   if(lift>.04){
    c.save();c.globalAlpha*=lift
    disc(c,x,y-size*.12,size*.46,'#ffe47c')
    c.restore()
   }
   paintPerson(c,art,lift>.2&&accent.figure?.face?accent.figure:p,x,y,size,size*1.22,onset,offset>0,offset*.05)
  }
 }
 const reach=final?378:357
 rush(c,[[-reach,58],[-260,73],[-42,81],[182,74],[reach,53]],sea,34,progress,404,.85)
 rush(c,[[-reach,63],[-270,75],[-32,85],[167,80],[reach,61]],'#75d7c9',17,progress,303,.93)
 subject(c,theme,0,124,710,final?ease(.35,.95,progress):1)
 c.restore()
}
