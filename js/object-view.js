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
 const a=element('article','instrument-lot-paper instrument-lot-vertical');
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
// Common screen renderer. The host provides modal lifecycle, sizing and focus.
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
root.TabulaObjectView=Object.freeze({element,button,comparisonItem,paperFace,resultGrid,navigate,navigationControls,navigateKey,mountViewer,faceEffect});
})(globalThis);
