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
 if(item.number!=null&&item.number!=='')a.append(element('h3','','第'+item.number+'番'));
 if(item.fortune)a.append(element('p','instrument-field-fortune',item.fortune));
 if(item.body)a.append(element('p','instrument-field-body',item.body));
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
function closeButton(label,action,{disabled=false,className=''}={}){
 const b=button(label,action,{disabled});b.className=className;b.dataset.viewerClose='true';return b;
}
root.TabulaObjectView=Object.freeze({element,button,comparisonItem,paperFace,resultGrid,navigate,navigationControls,navigateKey,mountViewer,faceEffect,createWindow,windowHost,closeButton});
})(globalThis);
