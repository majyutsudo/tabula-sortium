/* TABULA object alignment — independent of instrument and display technology. */
(function(root){'use strict';
function snap(position,items,size,threshold=22,gap=0){
 const {x,y}=position,{w,h}=size;
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||!items.length)return {x,y};
 const xs=[x],ys=[y];
 const near=(arr,value,original)=>{if(Math.abs(value-original)<=threshold)arr.push(value)};
 for(const c of items){
  // Adjacent edges and shared centerlines.
  for(const dx of [-w-gap,0,w+gap])near(xs,c.x+dx,x);
  for(const dy of [-h-gap,0,h+gap])near(ys,c.y+dy,y);
  // A half-card offset only has meaning on another row (pyramid).
  if(Math.abs(Math.abs(y-c.y)-(h+gap))<=threshold){
   near(xs,c.x-w/2,x);near(xs,c.x+w/2,x);
  }
 }
 let best={x,y},score=Infinity,quality=0;
 for(const px of xs)for(const py of ys){
  const dx=Math.abs(px-x),dy=Math.abs(py-y);
  if(dx>threshold||dy>threshold)continue;
  const aligned=Number(px!==x)+Number(py!==y);
  if(!aligned)continue;
  // Cards are center-positioned. Never pull a card on top of an existing one.
  if(items.some(c=>Math.abs(px-c.x)<w+gap-.5&&Math.abs(py-c.y)<h+gap-.5))continue;
  const move=Math.hypot(dx,dy);
  // Two-axis alignment takes precedence over a nearer one-axis alignment.
  // The former makes exact rows, columns and staggered pyramid joints.
  if(aligned>quality||(aligned===quality&&move<score)){
   quality=aligned;score=move;best={x:px,y:py};
  }
 }
 return best;
}
// Tabletop positions are percentages; object dimensions are measured in pixels.
function align(position,items,size,area,{mode='off',threshold=22,gap=0}={}){
 const {x,y}=position,{width,height}=area,{w,h}=size;
 if(mode==='off'||![x,y,width,height,w,h].every(Number.isFinite)||width<=0||height<=0||w<=0||h<=0)return {x,y};
 const point={x:x*width/100,y:y*height/100};
 if(mode==='grid'){
  const sx=Math.max(8,w*.5),sy=Math.max(8,h*.5);
  return {x:Math.round(point.x/sx)*sx/width*100,y:Math.round(point.y/sy)*sy/height*100};
 }
 if(mode!=='edge')return {x,y};
 const next=snap(point,items.map(c=>({x:c.x*width/100,y:c.y*height/100})),size,threshold,gap);
 return {x:next.x/width*100,y:next.y/height*100};
}
// Geometry has no knowledge of cards, slots, rendering or occupancy rules.
function clampPoint(point,min=0,max=100){
 if(![point.x,point.y,min,max].every(Number.isFinite)||min>max)throw Error('Invalid tabletop position');
 const limit=v=>Math.max(min,Math.min(max,v));
 return {x:limit(point.x),y:limit(point.y)};
}
function screenPoint(point,rect,{min=0,max=100}={}){
 if(![point.x,point.y,rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)||rect.width<=0||rect.height<=0)throw Error('Invalid tabletop geometry');
 return clampPoint({x:(point.x-rect.left)/rect.width*100,y:(point.y-rect.top)/rect.height*100},min,max);
}
function percentDelta(delta,rect){
 if(![rect.width,rect.height,delta.x,delta.y].every(Number.isFinite)||rect.width<=0||rect.height<=0)throw Error('Invalid tabletop geometry');
 return {x:delta.x/rect.width*100,y:delta.y/rect.height*100};
}
function dragPoint(origin,delta,rect,{min=0,max=100}={}){
 const d=percentDelta(delta,rect);
 return clampPoint({x:origin.x+d.x,y:origin.y+d.y},min,max);
}
function nearestFrame(point,frames,{scaleX=1,scaleY=1,maxScore=Infinity,inclusive=true}={}){
 if(![point.x,point.y,scaleX,scaleY].every(Number.isFinite)||scaleX<=0||scaleY<=0||!(maxScore>=0))throw Error('Invalid frame geometry');
 let best=null,score=Infinity;
 for(const frame of frames){
  if(!Number.isFinite(frame.x)||!Number.isFinite(frame.y))throw Error('Invalid frame position');
  const distance=((point.x-frame.x)*scaleX)**2+((point.y-frame.y)*scaleY)**2;
  if(distance<score&&(inclusive?distance<=maxScore:distance<maxScore)){best=frame;score=distance}
 }
 return best;
}
const api=Object.freeze({snap,align,clampPoint,screenPoint,percentDelta,dragPoint,nearestFrame});
root.TabulaObjectSnap=api;
root.TabulaCardSnap=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
