// Only drawing choices are part of the book. Their small palettes are
// intentional. No photo, raw landmarks, timing or face identifier is saved.
export const poses=['listen','think','explain','open','point','raise','agree','lean']
export const cuts=['short','crop','sweep','wave','bob','long','bun','bald']
export const hairInks=['#302933','#644334','#99552d','#868582','#d9d6c8','#312e38']
export const shirts=['#108d87','#f26731','#ffc431','#7eae43','#375e86','#fffbee','#4a464b','#c85c78','#8e72a8']
export const costume={
 cut:cuts.length-1,hair:hairInks.length-1,shirt:shirts.length-1,fringe:4,glasses:2,
 jaw:3,face:3,eyes:3,brow:2,mouth:4,turn:4,tilt:4,beard:2
}
export function portrait(f){
 if(!f||typeof f!=='object'||Array.isArray(f))return null
 const result={}
 for(const [k,limit] of Object.entries(costume)){
  if(!Number.isInteger(f[k])||f[k]<0||f[k]>limit)return null
  result[k]=f[k]
 }
 return result
}
export function figureOnly(raw){
 if(!raw||!poses.includes(raw.pose)||![-1,1].includes(raw.side)||![0,1,2,3].includes(raw.power))return null
 const figure={pose:raw.pose,side:raw.side,power:raw.power}
 const face=portrait(raw.face)
 if(face)figure.face=face
 return figure
}
export function chooseFigure(word,seen){
 const voice=word.strength??.42
 const power=voice>.76?3:voice>.51?2:voice>.31?1:0
 const idea=word.kind==='idea'
 const join=idea&&/(手伝|一緒に|いっしょに|参加し|協力し)/.test(word.words||'')
 const pose=seen?.pose||(join?'raise':word.echo?'agree':idea?
   ['explain','explain','point','open'][power]:['think','think','explain','lean'][power])
 return figureOnly({pose,side:seen?.side||((word.seq*7)%5<2?-1:1),power,face:seen?.face})
}
export function actorIndex(figure,facesLeft){
 const index={think:0,explain:1,open:2,point:3,listen:8,agree:9,lean:10,raise:11}
 return 48+(index[figure.pose]??1)+(facesLeft?4:0)
}
