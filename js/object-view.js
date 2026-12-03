/* Shared object presentation: rendering adapters supply the face; the host owns selection and reading state. */
(function(root){'use strict';
function element(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function comparisonItem({ordinal,label,name,face,onSelect}){
 const box=element('button','inspection-comparison-item');box.type='button';
 const title=element('div','inspection-comparison-label');title.append(element('strong','',String(ordinal)),element('span','',label||''));
 const art=element('div','inspection-comparison-art');art.append(face);
 box.append(title,art,element('div','inspection-comparison-name',name||''));box.onclick=onSelect;return box
}
function paperFace(item){
 const a=element('article','instrument-lot-paper instrument-lot-vertical object-paper-face');
 if(item.translation||item.interpretation){
  a.classList.add('object-paper-long');
  const kanji=n=>{const d='〇一二三四五六七八九';return Number.isInteger(n)&&n>0&&n<=100?(n===100?'百':n<10?d[n]:(n>=20?d[Math.floor(n/10)]:'')+'十'+(n%10?d[n%10]:'')):String(n)};
  a.append(element('div','object-paper-title',String(item.source||'').includes('元三大師御鬮抄')?'元三大師百籤':'御籤'));
  const heading=element('div','object-paper-heading');
  heading.append(element('span','instrument-field-fortune',item.fortune||''),element('span','object-paper-number',item.number!=null?'第'+kanji(item.number)+'番':''));a.append(heading);
  const poem=element('div','object-paper-poem');
  for(const line of String(item.body||'').split(/\n/).filter(Boolean))poem.append(element('span','',line));a.append(poem);
  for(const [key,label] of [['translation','現代語訳'],['interpretation','解釈例']]){
   if(!item[key])continue;
   const section=element('section','object-paper-section object-paper-'+key);
   const heading=element('h4','',label),columns=element('div','object-paper-columns');
   const chars=Array.from(String(item[key]).replace(/\s+/gu,''));
   // Balance the columns rather than leaving the unused half of a fixed box.
   const isTranslation=key==='translation';
   const count=Math.max(3,Math.min(14,Math.round(Math.sqrt(chars.length*(isTranslation ? .88 : 1.8)))));
   const lines=[];let offset=0;
   for(let i=0;i<count&&offset<chars.length;i++){
    let end=offset+Math.ceil((chars.length-offset)/(count-i));
    while(end<chars.length&&'、。）」』】！？：；，．'.includes(chars[end]))end++;
    if(end<chars.length&&'（「『【'.includes(chars[end-1])&&end>offset+1)end--;
    lines.push(chars.slice(offset,end).join(''));offset=end;
   }
   const longest=Math.max(1,...lines.map(x=>Array.from(x).length));
   // Reserve space for vertical glyph advance, letter spacing and mobile font rounding.
   const size=Math.min(isTranslation ? .90 : .68,6.8/(lines.length*1.16),(isTranslation?6.8:3.65)/(longest*1.025));
   columns.style.setProperty('--oracle-text-size',size+'em');
   for(const line of lines)columns.append(element('span','',line));
   section.append(heading,columns);a.append(section);
  }
  const footer=element('footer','object-paper-source');
  footer.append(element('div','',String(item.source||'').includes('元三大師御鬮抄')?'元禄八年刊『元三大師御鬮抄』':item.source||''),element('div','','TABULA　現代語訳・解釈'));a.append(footer);
 }else{
  if(item.number!=null&&item.number!=='')a.append(element('h3','','第'+item.number+'番'));
  if(item.fortune)a.append(element('p','instrument-field-fortune',item.fortune));
  if(item.body)a.append(element('p','instrument-field-body',item.body));
 }
 return a
}
function resultGrid(entries){const grid=element('div','inspection-comparison-grid');for(const entry of entries)grid.append(comparisonItem(entry));return grid}
function navigate(entries,selected){
 const at=entries.indexOf(selected);if(at<0||entries.length<2)return {previous:null,next:null};
 return {previous:entries[(at-1+entries.length)%entries.length],next:entries[(at+1)%entries.length]};
}
function button(label,action,{id,disabled=false,direction}={}){
 const b=element('button','',label);b.type='button';if(id)b.id=id;if(direction)b.dataset.objectNav=direction;
 b.disabled=disabled;b.onclick=action;return b;
}
// Selection, reveal policy, and the physical object stay with the caller.
function navigationControls({entries,selected,onSelect,onCompare,compareLabel='比較表示',ids={},className='row'}){
 const row=element('div',className),nav=navigate(entries,selected);
 const previous=button('前の札',()=>{if(nav.previous!==null)onSelect(nav.previous)},{id:ids.previous,disabled:nav.previous===null,direction:'previous'});
 const next=button('次の札',()=>{if(nav.next!==null)onSelect(nav.next)},{id:ids.next,disabled:nav.next===null,direction:'next'});
 row.append(previous);if(onCompare)row.append(button(compareLabel,onCompare,{disabled:entries.length<2}));row.append(next);
 return {row,previous,next};
}
function navigateKey(event,host){
 if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)||event.target?.isContentEditable)return false;
 const direction=event.key==='ArrowLeft'?'previous':event.key==='ArrowRight'?'next':null;
 if(!direction)return false;
 const target=host.querySelector('[data-object-nav="'+direction+'"]');if(!target||target.disabled)return false;
 event.preventDefault();target.click();return true;
}
// Common screen renderer. The shared window manages the modal lifecycle.
function mountViewer(host,{title,header,context,body,footer,mode='single',animate=true}){
 if(!body)throw Error('Object viewer requires a body');
 body.classList.add('object-viewer-body');
 if(animate&&mode==='single')body.classList.add('object-viewer-enter');
 body.dataset.objectView=mode;
 host.replaceChildren(header||element('h2','',title||''),...(context?[context]:[]),body,...(footer?[footer]:[]));
 return body;
}
// A face can request a presentation effect without identifying its instrument.
function faceEffect(face,{tone='neutral',enabled=true}={}){
 const value=enabled&&['warm','cool'].includes(tone)?tone:'neutral';
 face.dataset.objectTone=value;
 face.classList.toggle('object-viewer-glow',value!=='neutral');
 return face;
}
// One native window; owner tokens isolate independent viewer adapters.
function createWindow(dialog,{fallbackFocus=()=>null}={}){
 let session=null;
 const usable=node=>node?.isConnected&&!node.disabled;
 const focus=node=>{if(usable(node))node.focus({preventScroll:true})};
 function close(owner,{force=false,restore=true}={}){
  if(!session||session.owner!==owner||(!force&&session.locked()))return false;
  const old=session;session=null;
  dialog.close();dialog.replaceChildren();dialog.removeAttribute('data-viewer-layout');dialog.removeAttribute('aria-label');
  try{old.onClose()}finally{if(restore){const fallback=old.fallback();focus(usable(old.origin)?old.origin:usable(fallback)?fallback:fallbackFocus())}}
  return true;
 }
 function show(owner,{origin=document.activeElement,layout='wide',label='クローズアップ',locked=()=>false,onClose=()=>{},fallback=()=>null}={}){
  if(owner==null)throw Error('Viewer owner required');
  if(session&&session.owner!==owner&&!close(session.owner,{restore:false}))return false;
  if(!session)session={owner,origin,locked,onClose,fallback};
  dialog.dataset.viewerLayout=layout;dialog.setAttribute('aria-label',label);
  if(!dialog.open)dialog.showModal();
  return true;
 }
 function active(owner){return !!session&&session.owner===owner&&dialog.open}
 function focusClose(owner){if(active(owner))focus(dialog.querySelector('[data-viewer-close]'))}
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(session)close(session.owner)});
 dialog.addEventListener('keydown',e=>{if(!session)return;if(e.key==='Escape'){e.stopPropagation();return}if(!session.locked()&&navigateKey(e,dialog))e.stopPropagation()});
 return Object.freeze({show,close,active,focusClose,any:()=>!!session&&dialog.open,dialog});
}
let sharedWindow=null;
function windowHost(){
 if(!sharedWindow){
  const dialog=element('dialog','object-viewer-window');dialog.id='objectViewerWindow';document.body.append(dialog);
  sharedWindow=createWindow(dialog,{fallbackFocus:()=>document.getElementById('inspectCards')});
 }
 return sharedWindow;
}
let revealSession=null;
function revealActive(){return !!revealSession}
function revealObject({origin,area=origin?.closest('#surface'),face,back=null,tone='neutral',effects=true,preset=null,opening='flip',onPaperSound=()=>{},onReveal=()=>{},onClose=()=>{}}){
 if(revealSession||!face)return false;
 const rect=origin?.getBoundingClientRect?.();
 if(!rect||rect.width<=0||rect.height<=0)return false;
 const dialog=element('dialog','object-revelation-stage');
 // The top layer is viewport-wide, but its visible content is positioned
 // inside the visible portion of the actual tabletop.
 function layout(){
  const r=area?.getBoundingClientRect?.()||{left:0,top:0,right:innerWidth,bottom:innerHeight};
  const viewport=window.visualViewport;
  const vx=viewport?.offsetLeft||0,vy=viewport?.offsetTop||0;
  const vw=viewport?.width||innerWidth,vh=viewport?.height||innerHeight;
  const left=Math.max(vx,r.left),top=Math.max(vy,r.top),right=Math.min(vx+vw,r.right),bottom=Math.min(vy+vh,r.bottom);
  if(right<=left||bottom<=top)return false;
  const stage=dialog.getBoundingClientRect();
  body.style.left=(left-stage.left)+'px';body.style.top=(top-stage.top)+'px';body.style.width=(right-left)+'px';body.style.height=(bottom-top)+'px';
  const artwork=face.querySelector?.('svg.lenormand-face-svg,svg.playing-card-face-svg');
  const box=artwork?.viewBox?.baseVal;
  const ratio=face.classList.contains('object-paper-long')?3:box?.width>0&&box?.height>0?box.height/box.width:230/150;
  const size=Math.min(340,(right-left)*.78,(bottom-top)*.88/ratio);
  object.style.aspectRatio='1 / '+ratio;
  body.style.setProperty('--revelation-width',size+'px');
  return true;
 }
 dialog.setAttribute('aria-label','占具の開示。クリックまたはEscapeで卓に戻る');
 const body=element('div','object-revelation-body'),object=element('div','object-revelation-object');
 const turn=element('div','object-revelation-turn'),reverse=element('div','object-revelation-back'),front=element('div','object-revelation-front');
 front.hidden=true;front.setAttribute('aria-hidden','true');
 if(back)reverse.append(back);else reverse.append(origin.cloneNode(true));
 front.append(face);turn.append(reverse,front);object.append(turn);body.append(object);dialog.append(body);
 if(!layout())return false;
 const previous=document.activeElement,reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const session={dialog,closing:false,committed:false};revealSession=session;
 let hidden=false,flight=null,flip=null,effectTimer=null,watchdog=null,cancelled=false,stopPaperSound=null;
 const viewport=window.visualViewport;
 let viewportPose=null;
 let readingReady=false,view={scale:1,x:0,y:0},gesture=null,suppressUntil=0,gestureUsed=false;
 const contacts=new Map();
 function paintView(){
  const bounds=dialog.getBoundingClientRect(),base=body.getBoundingClientRect();
  const cx=base.left+base.width/2,cy=base.top+base.height/2;
  const w=object.offsetWidth*view.scale,h=object.offsetHeight*view.scale;
  const mx=Math.max(0,(w-bounds.width)/2),my=Math.max(0,(h-bounds.height)/2);
  view.x=bounds.left+bounds.width/2-cx+Math.max(-mx,Math.min(mx,view.x-(bounds.left+bounds.width/2-cx)));
  view.y=bounds.top+bounds.height/2-cy+Math.max(-my,Math.min(my,view.y-(bounds.top+bounds.height/2-cy)));
  if(view.scale===1)view.x=view.y=0;
  object.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.scale})`;
 }
 function startGesture(){
  const [a,b]=contacts.values();if(!a){gesture=null;return}
  gesture={x:a.x,y:a.y,view:{...view},...(b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{})};
 }
 function updateGesture(){
  if(!gesture||!readingReady||session.closing)return;
  const [a,b]=contacts.values();if(!a)return;
  if(b&&gesture.d){
   const x=(a.x+b.x)/2,y=(a.y+b.y)/2,d=Math.hypot(a.x-b.x,a.y-b.y),base=body.getBoundingClientRect();
   const cx=base.left+base.width/2,cy=base.top+base.height/2;
   view.scale=Math.max(1,Math.min(5,gesture.view.scale*d/gesture.d));
   const ratio=view.scale/gesture.view.scale;
   view.x=x-cx-(gesture.x-cx-gesture.view.x)*ratio;
   view.y=y-cy-(gesture.y-cy-gesture.view.y)*ratio;
  }else if(!b&&view.scale>1){
   if(Math.hypot(a.x-gesture.x,a.y-gesture.y)<4)return;
   view.x=gesture.view.x+a.x-gesture.x;view.y=gesture.view.y+a.y-gesture.y;
  }else return;
  gestureUsed=true;suppressUntil=Date.now()+500;paintView();
 }
 function releaseContact(e){if(!contacts.delete(e.pointerId))return;if(gestureUsed||gesture?.d)suppressUntil=Date.now()+500;startGesture()}
 dialog.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||session.closing)return;
  if(!contacts.size)gestureUsed=false;
  contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(contacts.size>1){gestureUsed=true;suppressUntil=Date.now()+500}
  if(readingReady){try{dialog.setPointerCapture(e.pointerId)}catch{}startGesture()}
 });
 dialog.addEventListener('pointermove',e=>{if(!contacts.has(e.pointerId))return;contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});updateGesture()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])dialog.addEventListener(type,releaseContact);
 function enableReading(){readingReady=true;contacts.clear();gesture=null;dialog.dataset.readingReady='true'}
 const pose=()=>[viewport?.offsetLeft||0,viewport?.offsetTop||0,viewport?.width||innerWidth,viewport?.height||innerHeight,viewport?.scale||1];
 function showFront(){reverse.hidden=true;reverse.setAttribute('aria-hidden','true');front.hidden=false;front.removeAttribute('aria-hidden');object.classList.add('is-revealed')}
 function interrupt(){
  if(revealSession!==session)return;
  cancelled=true;session.closing=true;
  cleanup();
 }
 function resize(){
  const next=pose(),changed=viewportPose&&next.some((value,i)=>Math.abs(value-viewportPose[i])>(i===4?.015:2));
  if(changed||!layout()){interrupt();return}
  viewportPose=next;
 }
 function visibility(){if(document.hidden)interrupt()}
 function guard(delay){clearTimeout(watchdog);watchdog=setTimeout(interrupt,delay)}
 function commit(){if(session.committed)return;session.committed=true;onReveal()}
 function cleanup(){
  if(revealSession!==session)return;
  revealSession=null;
  clearTimeout(effectTimer);clearTimeout(watchdog);stopPaperSound?.();flight?.cancel();flip?.cancel();window.removeEventListener('resize',resize);
  viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',interrupt);
  if(hidden&&origin.isConnected)origin.classList.remove('object-revelation-origin');
  if(dialog.open)dialog.close();dialog.remove();
  try{onClose({cancelled})}finally{if(previous?.isConnected)previous.focus({preventScroll:true})}
 }
 function finish(cancel=false){if(session.closing)return;session.closing=true;cancelled=cancel;stopPaperSound?.();stopPaperSound=null;flight?.cancel();flip?.cancel();clearTimeout(effectTimer);if(cancel&&!session.committed){cleanup();return}showFront();commit();
  if(reduced||!object.animate){cleanup();return}
  const target=origin.isConnected?origin.getBoundingClientRect():rect;
  const base=body.getBoundingClientRect();
  const dx=target.left+target.width/2-(base.left+base.width/2),dy=target.top+target.height/2-(base.top+base.height/2);
  const animation=object.animate([{transform:object.style.transform||'translate(0,0) scale(1)',opacity:1},{transform:'translate('+dx+'px,'+dy+'px) scale('+Math.max(.01,Math.min(target.width/Math.max(1,object.offsetWidth),target.height/Math.max(1,object.offsetHeight)))+')',opacity:.3}],{duration:360,easing:'cubic-bezier(.4,0,.7,1)',fill:'forwards'});
  guard(1200);animation.finished.then(cleanup,cleanup);
 }
 // Safari can handle native pinch gestures independently of pointer events.
 // Block them only while this non-scrollable revelation owns the viewport.
 const preventNativeZoom=e=>{if(e.cancelable)e.preventDefault()};
 const preventMultiTouch=e=>{if(e.touches.length>1)preventNativeZoom(e)};
 for(const type of ['gesturestart','gesturechange','gestureend'])dialog.addEventListener(type,preventNativeZoom,{passive:false,capture:true});
 for(const type of ['touchstart','touchmove'])dialog.addEventListener(type,preventMultiTouch,{passive:false,capture:true});
 dialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();finish(true)});
 dialog.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(contacts.size||Date.now()<suppressUntil)return;finish(!session.committed)});
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(e.key==='Escape')finish(true);else finish(!session.committed)}});
 document.body.append(dialog);
 try{dialog.showModal()}catch(e){dialog.remove();revealSession=null;return false}
 viewportPose=pose();
 if(!layout()){interrupt();return true}
 window.addEventListener('resize',resize);
 viewport?.addEventListener('resize',resize);viewport?.addEventListener('scroll',resize);
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',interrupt);
 guard(5000);
 // Measure the stable destination before starting the animation; the
 // flight uses the original physical bounds, not the face's rotated bounds.
 const target=object.getBoundingClientRect(),dx=rect.left+rect.width/2-(target.left+target.width/2),dy=rect.top+rect.height/2-(target.top+target.height/2);
 const sx=Math.max(.01,rect.width/Math.max(1,target.width)),sy=Math.max(.01,rect.height/Math.max(1,target.height));
 origin.classList.add('object-revelation-origin');hidden=true;
 const illuminate=()=>{
  if(revealSession!==session||session.closing||!effects)return;
  root.TabulaToolEffects.illuminate({body,face,preset,tone,faceEffect});
 };
 async function run(){
  try{
   if(!reduced&&object.animate){
    // Give the browser a painted starting frame. In particular, a card
    // at the center must visibly approach even if its center never moves.
    const initial='translate('+dx+'px,'+dy+'px) scale('+Math.min(sx,.78)+','+Math.min(sy,.78)+')';
    object.style.transform=initial;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(revealSession!==session||session.closing)return;
    flight=object.animate([{transform:initial},{transform:'translate(0,0) scale(1)'}],{duration:850,easing:'cubic-bezier(.16,.75,.25,1)',fill:'both'});
    await flight.finished;
    if(revealSession!==session||session.closing)return;
    object.style.removeProperty('transform');flight.cancel();flight=null;
    if(opening==='unfold'){
     await new Promise(resolve=>setTimeout(resolve,220));
     if(revealSession!==session||session.closing)return;
     showFront();
     const panels=6;
     face.style.clipPath='inset(0 0 100% 0)';
     stopPaperSound=onPaperSound(panels*145/1000)||null;
     for(let i=1;i<=panels;i++){
      if(revealSession!==session||session.closing)return;
      flip=face.animate([{clipPath:'inset(0 0 '+(100-(i-1)*100/panels)+'% 0)'},{clipPath:'inset(0 0 '+(100-i*100/panels)+'% 0)'}],{duration:145,easing:'ease-out',fill:'forwards'});
      await flip.finished;
      face.style.clipPath='inset(0 0 '+(100-i*100/panels)+'% 0)';flip.cancel();flip=null;
     }
     stopPaperSound=null;face.style.removeProperty('clip-path');commit();
    }else{
    flip=turn.animate([{transform:'scaleX(1)'},{transform:'scaleX(.015)'}],{duration:310,easing:'ease-in',fill:'both'});
    await flip.finished;
    if(revealSession!==session||session.closing)return;
    showFront();commit();
    const second=turn.animate([{transform:'scaleX(.015)'},{transform:'scaleX(1)'}],{duration:340,easing:'ease-out',fill:'both'});
    flip.cancel();flip=second;
    await flip.finished;
    if(revealSession!==session||session.closing)return;
    flip.cancel();flip=null;
    }
   }else{showFront();commit()}
   clearTimeout(watchdog);illuminate();enableReading();
  }catch(err){
   if(revealSession!==session||session.closing)return;
   stopPaperSound?.();stopPaperSound=null;object.style.removeProperty('transform');face.style.removeProperty('clip-path');showFront();commit();clearTimeout(watchdog);illuminate();enableReading();
  }
 }
 run();
 return true;
}
function closeButton(label,action,{disabled=false,className=''}={}){
 const b=button(label,action,{disabled});b.className=className;b.dataset.viewerClose='true';return b;
}
root.TabulaObjectView=Object.freeze({element,button,comparisonItem,paperFace,resultGrid,navigate,navigationControls,navigateKey,mountViewer,faceEffect,revealObject,revealActive,createWindow,windowHost,closeButton});
})(globalThis);
