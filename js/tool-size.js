/* Shared object-size toolbar presentation, independent of table camera zoom. */
(function(root){'use strict';
const get=id=>document.getElementById(id);
const buttons=()=>['zoomOut','zoomIn','zoomReset'].map(get);
let defaults=null;
function value(percent){const output=get('cardSizeQuickValue');if(output)output.textContent=percent==null?'—':percent+'%'}
function paint({percent,blocked=false,minReached=false,maxReached=false,resetReached=false}){value(percent);buttons().forEach((button,i)=>{if(button)button.disabled=!!(blocked||[minReached,maxReached,resetReached][i])})}
function caption(label,titles){const controls=document.querySelector('.toolbar-card-size');if(!controls)return;const elements=[controls,get('cardSizeQuickValue'),...buttons()];if(!defaults)defaults=elements.map(el=>el?.title||'');controls.querySelector('.toolbar-size-label').textContent=label;elements.forEach((el,i)=>{if(!el)return;el.title=(titles||defaults)[i];if(i)el.setAttribute('aria-label',el.title)})}
root.TabulaToolSize=Object.freeze({value,paint,caption});
})(globalThis);
