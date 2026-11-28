/* Shared tabletop pointer interaction: the adapter supplies bounds and commits positions. */
(function(root){'use strict';
function bind(element,{area,enabled=()=>true,preview,commit,cancel,onStart,min=0,max=100,threshold=6}){
 let drag=null,suppress=false;
 const point=e=>({x:e.clientX,y:e.clientY});
 function down(e){
  if(drag||e.button!==0||!enabled())return;
  const rect=area().getBoundingClientRect(),r=element.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  suppress=false;drag={id:e.pointerId,start:point(e),rect,origin:root.TabulaObjectSnap.screenPoint({x:r.left+r.width/2,y:r.top+r.height/2},rect,{min,max}),moved:false,last:null};
  // Capture only after the drag threshold so native button clicks remain intact.
 }
 function move(e){
  if(!drag||drag.id!==e.pointerId)return;
  const d={x:e.clientX-drag.start.x,y:e.clientY-drag.start.y};
  if(!drag.moved&&Math.hypot(d.x,d.y)<threshold)return;
  if(!drag.moved){drag.moved=true;element.setPointerCapture(e.pointerId);element.classList.add('object-dragging');onStart?.()}
  e.preventDefault();drag.last=root.TabulaObjectSnap.dragPoint(drag.origin,d,drag.rect,{min,max});preview(drag.last);
 }
 function finish(e,aborted=false){
  if(!drag||drag.id!==e.pointerId)return;
  const old=drag;drag=null;element.classList.remove('object-dragging');
  if(old.moved){suppress=true;if(aborted)cancel?.();else if(old.last)commit(old.last);}
 }
 element.addEventListener('pointerdown',down);
 element.addEventListener('pointermove',move);
 element.addEventListener('pointerup',e=>finish(e));
 element.addEventListener('pointercancel',e=>finish(e,true));
 element.addEventListener('lostpointercapture',e=>finish(e,true));
 element.addEventListener('pointerleave',e=>{if(drag&&!drag.moved)finish(e,true)});
 element.addEventListener('click',e=>{if(suppress&&e.detail!==0){suppress=false;e.preventDefault();e.stopImmediatePropagation()}},true);
}
// Generic rotation gesture. The owner supplies angle rendering and persistence.
function bindRotation(element,{enabled,angle,onStart,preview,commit,cancel}){
 let drag=null,suppress=false;
 element.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag||!enabled())return;
  e.preventDefault();e.stopImmediatePropagation();onStart?.();
  const r=element.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  drag={id:e.pointerId,cx,cy,startX:e.clientX,initial:angle(),previous:Math.atan2(e.clientY-cy,e.clientX-cx),total:0,near:Math.hypot(e.clientX-cx,e.clientY-cy)<18,last:angle()};
  suppress=true;element.setPointerCapture(e.pointerId);
 },true);
 element.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;e.preventDefault();e.stopImmediatePropagation();
  if(drag.near)drag.total=(e.clientX-drag.startX)*.75;
  else{const next=Math.atan2(e.clientY-drag.cy,e.clientX-drag.cx);drag.total+=Math.atan2(Math.sin(next-drag.previous),Math.cos(next-drag.previous))*180/Math.PI;drag.previous=next}
  drag.last=Math.round(((drag.initial+drag.total)%360+360)%360*10)/10;preview(drag.last);
 },true);
 function finish(e,aborted){if(!drag||e.pointerId!==drag.id)return;e.stopImmediatePropagation();const old=drag;drag=null;if(aborted)cancel?.(old.initial);else commit(old.last)}
 element.addEventListener('pointerup',e=>finish(e,false),true);
 element.addEventListener('pointercancel',e=>finish(e,true),true);
 element.addEventListener('lostpointercapture',e=>finish(e,true),true);
 element.addEventListener('click',e=>{if(suppress&&e.detail!==0){suppress=false;e.preventDefault();e.stopImmediatePropagation()}},true);
 element.addEventListener('pointerdown',e=>{if(!enabled())suppress=false},true);
}
root.TabulaObjectDrag=Object.freeze({bind,bindRotation});
})(globalThis);
