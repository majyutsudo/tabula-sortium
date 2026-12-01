/* Shared tabletop pointer interaction: the adapter supplies bounds and commits positions. */
(function(root){'use strict';
function bind(element,{area,enabled=()=>true,accept=()=>true,preview,commit,cancel,onStart,min=0,max=100,threshold=6}){
 let drag=null,suppress=false;
 const point=e=>({x:e.clientX,y:e.clientY});
 function down(e){
  if(drag||e.button!==0||!enabled()||!accept(e))return;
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
 // Touch begins with implicit capture on the touched descendant. Transferring
 // capture to the draggable itself must not cancel its own gesture.
 element.addEventListener('lostpointercapture',e=>{if(e.target===element)finish(e,true)});
 element.addEventListener('pointerleave',e=>{if(drag&&!drag.moved)finish(e,true)});
 element.addEventListener('click',e=>{if(suppress&&e.detail!==0){suppress=false;e.preventDefault();e.stopImmediatePropagation()}},true);
}
// Scope temporary listeners to one captured pointer. Cleanup is idempotent,
// and loss of capture cancels rather than committing a partial gesture.
function trackPointer(element,pointerId,{move,finish,cancel,capture=false}){
 let active=true;
 const matches=e=>active&&e.pointerId===pointerId;
 const update=e=>{if(matches(e))move?.(e)};
 const end=e=>{if(matches(e)){clear();finish?.(e)}};
 const abort=e=>{if(matches(e)){clear();cancel?.(e)}};
 const lost=e=>{if(e.target===element)abort(e)};
 const listeners=[['pointermove',update],['pointerup',end],['pointercancel',abort],['lostpointercapture',lost]];
 function clear(){
  if(!active)return;
  active=false;
  for(const [name,fn] of listeners)element.removeEventListener(name,fn,capture);
 }
 for(const [name,fn] of listeners)element.addEventListener(name,fn,capture);
 return clear;
}
// Shared rotation geometry, including the stable centre-grab fallback.
function rotationGesture(rect,e,initial){
 const cx=(rect.left+rect.right)/2,cy=(rect.top+rect.bottom)/2,startX=e.clientX;
 let previous=Math.atan2(e.clientY-cy,e.clientX-cx),total=0;
 const near=Math.hypot(e.clientX-cx,e.clientY-cy)<18;
 return ev=>{
  if(near)total=(ev.clientX-startX)*.75;
  else{const next=Math.atan2(ev.clientY-cy,ev.clientX-cx);total+=Math.atan2(Math.sin(next-previous),Math.cos(next-previous))*180/Math.PI;previous=next}
  return Math.round(((initial+total)%360+360)%360*10)/10;
 };
}
// A cancellable long-press recognizer shared by cards, piles and lots.
function createLongPress({delay=500,slop=8}={}){
 let timer=null,active=null;
 function cancel(){if(timer!==null)clearTimeout(timer);timer=null;active=null}
 function arm(e,onSelect){
  cancel();
  const hold={pointerId:e.pointerId,x:e.clientX,y:e.clientY,triggered:false};
  active=hold;
  timer=setTimeout(()=>{timer=null;hold.triggered=true;onSelect()},delay);
  return hold;
 }
 function move(hold,e){if(hold&&hold===active&&e.pointerId===hold.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>slop)cancel()}
 return {arm,move,cancel};
}
// Selection without activating or moving the object. Long press remains
// independent from the existing drag threshold and cancels on movement.
function bindSelection(element,{enabled=()=>true,accept=()=>true,onSelect,longPress=false}){
 let hold=null,suppress=false;
 const press=createLongPress();
 function clear(){press.cancel();hold=null}
 element.addEventListener('pointerdown',e=>{
  if(e.button!==0||!enabled()||!accept(e))return;
  clear();suppress=false;
  if(e.shiftKey){e.preventDefault();e.stopImmediatePropagation();suppress=true;onSelect(e);return}
  if(!longPress)return;
  hold=press.arm(e,()=>{if(!enabled()||!element.isConnected)return;suppress=true;onSelect(e)});
 },true);
 element.addEventListener('pointermove',e=>press.move(hold,e),true);
 for(const type of ['pointerup','pointercancel','pointerleave','lostpointercapture'])element.addEventListener(type,e=>{if(hold&&hold.pointerId===e.pointerId)clear()},true);
 element.addEventListener('click',e=>{if(suppress&&e.detail!==0){suppress=false;e.preventDefault();e.stopImmediatePropagation()}},true);
}
// Generic rotation gesture. The owner supplies angle rendering and persistence.
function bindRotation(element,{enabled,angle,onStart,preview,commit,cancel}){
 let drag=null,suppress=false;
 element.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag||!enabled())return;
  e.preventDefault();e.stopImmediatePropagation();onStart?.();
  const initial=angle();
  drag={id:e.pointerId,initial,last:initial,update:rotationGesture(element.getBoundingClientRect(),e,initial)};
  suppress=true;element.setPointerCapture(e.pointerId);
 },true);
 element.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;e.preventDefault();e.stopImmediatePropagation();
  drag.last=drag.update(e);preview(drag.last);
 },true);
 function finish(e,aborted){if(!drag||e.pointerId!==drag.id)return;e.stopImmediatePropagation();const old=drag;drag=null;if(aborted)cancel?.(old.initial);else commit(old.last)}
 element.addEventListener('pointerup',e=>finish(e,false),true);
 element.addEventListener('pointercancel',e=>finish(e,true),true);
 element.addEventListener('lostpointercapture',e=>{if(e.target===element)finish(e,true)},true);
 element.addEventListener('click',e=>{if(suppress&&e.detail!==0){suppress=false;e.preventDefault();e.stopImmediatePropagation()}},true);
 element.addEventListener('pointerdown',e=>{if(!enabled())suppress=false},true);
}
function overlapTarget(element,entries,{threshold=.60,basis='minimum',rank='fraction',strict=false}={}){
 const a=element.getBoundingClientRect();let best=null,score=0;
 for(const entry of entries){
  if(entry.el===element||!entry.el.isConnected)continue;
  const b=entry.el.getBoundingClientRect(),area=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
  const denominator=basis==='source'?a.width*a.height:Math.min(a.width*a.height,b.width*b.height);
  if(!denominator)continue;
  const fraction=area/Math.max(1,denominator),value=rank==='area'?area:fraction;
  if((strict?fraction>threshold:fraction>=threshold)&&value>score){best=entry;score=value}
 }
 return best;
}
const STACK_DWELL_MS=400;
function stackIntent(element,entries,{dwell=STACK_DWELL_MS,enabled=()=>true,requireGlow=false,...overlap}={}){
 let candidate=null,since=0,timer=null,armed=false;
 const find=()=>enabled()&&element.isConnected?overlapTarget(element,entries(),overlap):null;
 function clear(){if(timer!==null)clearTimeout(timer);timer=null;candidate?.el.classList.remove('stack-hover-target');candidate=null;armed=false}
 function update(){
  const next=find();
  if(next?.el===candidate?.el)return;
  clear();candidate=next;
  if(next){since=performance.now();timer=setTimeout(()=>{if(candidate===next&&find()?.el===next.el){armed=true;next.el.classList.add('stack-hover-target')}},dwell)}
 }
 function finish(){const next=candidate&&(requireGlow?armed:performance.now()-since>=dwell)&&find()?.el===candidate.el?candidate:null;clear();return next}
 return {update,finish,clear};
}
function pileTool(kind){
 const b=document.createElement(kind==='count'?'span':'button');
 if(kind==='count'){b.className='table-pile-count-badge';b.setAttribute('aria-hidden','true');return b}
 b.type='button';b.className=kind==='fan'?'table-pile-fan-grip':'table-pile-handle';
 b.textContent=kind==='fan'?'⤢':'✥';
 if(kind==='fan'){b.title='好きな方向へドラッグして束を広げる。クリックで閉じる';b.setAttribute('aria-label','束をドラッグで展開／クリックで閉じる')}
 return b;
}
function bindFan(grip,{enabled=()=>true,read,dimensions,onStart,preview,commit,cancel}){
 grip.addEventListener('pointerdown',e=>{
  if(e.button!==0||!enabled())return;e.preventDefault();e.stopPropagation();onStart?.();
  const initial=read(),sx=e.clientX,sy=e.clientY,dim=dimensions(),steps=Math.max(1,dim.count-1);
  const angle=(dim.angle||0)*Math.PI/180;let moved=false,last=initial;
  grip.setPointerCapture(e.pointerId);
  const update=ev=>{
   if(ev.pointerId!==e.pointerId)return;
   const dx=ev.clientX-sx,dy=ev.clientY-sy;if(!moved&&Math.hypot(dx,dy)<6)return;moved=true;
   const lx=dx*Math.cos(angle)+dy*Math.sin(angle),ly=-dx*Math.sin(angle)+dy*Math.cos(angle);
   last=root.TabulaObjectEngine.fanVector(initial.dx+lx/steps/dim.w,initial.dy+ly/steps/dim.h);preview(last);
  };
  trackPointer(grip,e.pointerId,{move:update,finish:()=>commit(moved?last:{dx:0,dy:0}),cancel:()=>cancel?.(initial)});
 });
}
root.TabulaObjectDrag=Object.freeze({bind,trackPointer,bindRotation,rotationGesture,createLongPress,bindSelection,overlapTarget,stackIntent,pileTool,bindFan,STACK_DWELL_MS});
})(globalThis);
