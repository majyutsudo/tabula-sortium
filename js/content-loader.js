/* Shared reference-text loading and startup barrier. */
(function(root){'use strict';
const pending=[];
async function read(path,format='json'){
 const response=await fetch('content/'+path,{cache:'no-cache'});
 if(!response.ok)throw Error('HTTP '+response.status+' — '+path);
 return format==='text'?response.text():response.json();
}
function track(promise){pending.push(promise);return promise}
function ready(){return Promise.allSettled(pending.slice())}
root.TabulaContent=Object.freeze({read,track,ready});
})(globalThis);
