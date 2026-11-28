/* Shared settings entry points. Preserve live controls and their listeners. */
(function(root){'use strict';
const adapters=new Map();
let active=null,revision=0;
function register(kind,adapter){
 if(typeof kind!=='string'||typeof adapter?.open!=='function')throw new TypeError('Invalid settings adapter');
 adapters.set(kind,adapter);
}
function close(){const previous=active;active=null;revision++;if(previous!==null)adapters.get(previous)?.close?.()}
function open(kind,origin){
 const adapter=adapters.get(kind);if(!adapter)return false;
 if(active!==kind)close();
 if(adapter.enabled?.()===false)return false;
 active=kind;const request=++revision;
 const current=()=>active===kind&&revision===request;
 const result=adapter.open(origin,current);
 const settle=value=>{if(current()&&value===false){active=null;revision++}return value};
 return result?.then?result.then(settle,error=>{settle(false);throw error}):settle(result);
}
function nativeDialog(dialog){
 return {open(origin){if(dialog.open)return true;dialog.showModal();return true},close(){if(dialog.open)dialog.close()}};
}
function viewerDialog({title,content,enabled,fallback}){
 const V=root.TabulaObjectView,W=V.windowHost(),owner=Symbol(title);
 return {enabled,open(origin){
  if(!W.show(owner,{origin,layout:'compact',label:title,fallback}))return false;
  const header=V.element('div','object-viewer-header');
  header.append(V.element('h2','',title),V.closeButton('×',()=>W.close(owner),{className:'object-viewer-close'}));
  const body=V.element('div','lot-utility-body');body.append(content());
  W.dialog.replaceChildren(header,body);W.focusClose(owner);return true;
 },close(){W.close(owner,{force:true,restore:false})}};
}
root.TabulaToolSettings=Object.freeze({register,open,close,nativeDialog,viewerDialog});
})(globalThis);
