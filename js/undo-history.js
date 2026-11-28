/* Bounded, snapshot-based history shared by tabletop tools.
   Each adapter owns its snapshot and restoration; history is not persisted. */
(function(root){'use strict';
function create({limit=30,equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),onChange=()=>{}}={}){
 const entries=[];
 return Object.freeze({
  get length(){return entries.length},
  at:index=>entries.at(index),
  push(before,after){if(before==null||equal(before,after))return false;entries.push(before);if(entries.length>limit)entries.shift();onChange();return true},
  pop(){const value=entries.pop();onChange();return value},
  clear(){entries.length=0;onChange()}
 });
}
root.TabulaUndoHistory=Object.freeze({create});
})(globalThis);
