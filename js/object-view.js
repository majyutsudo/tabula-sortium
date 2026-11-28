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
function navigate(entries,selected){const at=entries.indexOf(selected);return {previous:entries.length>1?entries[(at-1+entries.length)%entries.length]:null,next:entries.length>1?entries[(at+1)%entries.length]:null}}
root.TabulaObjectView=Object.freeze({element,comparisonItem,paperFace,resultGrid,navigate});
})(globalThis);
