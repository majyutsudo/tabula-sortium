/* Common finite-pool operations. No DOM, animation, storage or instrument types. */
(function(root){'use strict';
function index(length,random=Math.random){if(!Number.isInteger(length)||length<1)throw Error('Invalid pool length');const u=random();if(!Number.isFinite(u)||u<0||u>=1)throw Error('Invalid random value');return Math.floor(u*length)}
function shuffleInPlace(items,random=Math.random){if(!Array.isArray(items))throw Error('Invalid pool');for(let i=items.length-1;i>0;i--){const j=index(i+1,random);[items[i],items[j]]=[items[j],items[i]]}return items}
function draw(pool,count=1,random=Math.random){if(!Array.isArray(pool)||!Number.isInteger(count)||count<0||count>pool.length)throw Error('Invalid draw count');const remaining=pool.slice(),selected=[];for(let i=0;i<count;i++)selected.push(remaining.splice(index(remaining.length,random),1)[0]);return {selected,remaining}}
function partition(expected,groups){if(!Array.isArray(expected)||!Array.isArray(groups)||groups.some(g=>!Array.isArray(g)))throw Error('Invalid pool partition');const ids=new Set(expected),seen=new Set();if(ids.size!==expected.length)throw Error('Duplicate pool identity');for(const group of groups)for(const id of group){if(!ids.has(id)||seen.has(id))throw Error('Invalid pool membership');seen.add(id)}if(seen.size!==ids.size)throw Error('Missing pool member');return true}
// Ordered block collection: a source's internal order is never reversed.
function collect(stock,groups,{toEnd='top',key=v=>v}={}){
 if(!Array.isArray(stock)||!Array.isArray(groups)||groups.some(g=>!Array.isArray(g))||!['top','bottom'].includes(toEnd))throw Error('Invalid collection');
 const block=groups.flat(),expected=[...stock,...block].map(key);
 partition(expected,[stock.map(key),...groups.map(g=>g.map(key))]);
 return toEnd==='top'?[...block,...stock]:[...stock,...block];
}
// Transfer a contiguous block or one named object without reversing order.
// Both arrays are validated before mutation; callers retain their array references.
function transfer(source,target,{count=1,fromEnd='top',toEnd='top',index:at,key=v=>v}={}){
 if(!Array.isArray(source)||!Array.isArray(target)||source===target||!Number.isInteger(count)||count<1||count>source.length||!['top','bottom'].includes(fromEnd)||!['top','bottom'].includes(toEnd))throw Error('Invalid block transfer');
 const start=at===undefined?(fromEnd==='top'?0:source.length-count):at;
 if(!Number.isInteger(start)||start<0||start+count>source.length)throw Error('Invalid block index');
 const moved=source.slice(start,start+count),remaining=[...source.slice(0,start),...source.slice(start+count)];
 const next=collect(target,[moved],{toEnd,key});
 partition([...source,...target].map(key),[remaining.map(key),next.map(key)]);
 source.splice(0,source.length,...remaining);target.splice(0,target.length,...next);
 return moved;
}
// Sample ordered physical members for bounded visual previews, without cloning or deduplicating faces.
function preview(items,count){if(!Array.isArray(items)||!Number.isSafeInteger(count)||count<0)throw Error('Invalid preview');const n=Math.min(count,items.length);return Array.from({length:n},(_,i)=>items[Math.floor(i*items.length/n)])}
root.TabulaPool=Object.freeze({preview,index,shuffleInPlace,draw,partition,collect,transfer});
})(globalThis);
