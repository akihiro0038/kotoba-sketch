// A denied or lost canvas should cost speed, never a missing layer.
// Allocation is the only failure we handle here. Drawing bugs stay visible.
export function surfaceContext(make,w,h,opaque){
 let canvas
 try{
  canvas=make(w,h)
  if(!canvas)return null
  if(canvas.width!==w)canvas.width=w
  if(canvas.height!==h)canvas.height=h
  const c=canvas.getContext('2d',{alpha:!opaque})
  if(c&&!c.isContextLost?.())return c
 }catch{}
 if(canvas)canvas.width=canvas.height=1
 return null
}
