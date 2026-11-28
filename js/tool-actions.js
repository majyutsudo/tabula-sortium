/* A shared binding for tabletop actions, with model-owned availability. */
(function(root){'use strict';
function bind(button,action){
 if(!button||!action)return null;
 const enabled=()=>action.enabled?.()!==false;
 const sync=()=>{button.disabled=!enabled();if(action.pressed)button.setAttribute('aria-pressed',String(!!action.pressed()))};
 const invoke=()=>{if(!button.disabled&&enabled())action.run?.()};
 if(action.run)button.addEventListener('click',invoke);
 return Object.freeze({sync,invoke});
}
function createButton(container,{symbol,label,...action}){
 const b=container.ownerDocument.createElement('button');b.type='button';
 const icon=container.ownerDocument.createElement('span');icon.className='quick-symbol';icon.textContent=symbol;
 const text=container.ownerDocument.createElement('span');text.textContent=label;
 b.append(icon,text);container.append(b);bind(b,action);return b;
}
root.TabulaToolActions=Object.freeze({bind,createButton});
})(globalThis);
