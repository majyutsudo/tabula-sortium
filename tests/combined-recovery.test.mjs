import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/pool-engine.js';
import '../js/physical-identity.js';
const I=globalThis.TabulaPhysicalIdentity;
const sources=['a','b','c'].map(id=>({id,instances:['devil','other'].map(face=>({id:face,instanceId:id+':'+face}))}));
const card=(sourceDeck,id,reversed=false)=>({sourceDeck,id,instanceId:sourceDeck+':'+id,reversed});
const fresh=()=>({deck:[card('a','other')],placed:[card('a','devil'),card('b','devil'),card('c','devil')],removed:[card('b','other')],tablePiles:[{cards:[card('c','other')]}],dealCheckpoint:[card('c','devil',true),card('a','other')]});
test('collect and restore checkpoint without confusing three identical faces',()=>{
 const state=fresh(),before=JSON.stringify(state);
 const stock=I.recoveredStock(state,{sources});
 assert.equal(stock.length,6);assert.equal(stock.filter(c=>c.id==='devil').length,3);
 const restored=I.recoveredStock(state,{sources,checkpoint:true});
 assert.deepEqual(restored.map(c=>c.instanceId),['c:devil','a:other','c:other','b:other','a:devil','b:devil']);
 assert.equal(restored[0].reversed,true);assert.equal(JSON.stringify(state),before);
});
test('fresh combined reading preserves every physical card and provenance',()=>{
 const state=fresh(),stock=I.nextCombinedReading(state,sources,{reversals:true,random:()=>.25});
 assert.equal(stock.length,6);assert.ok(stock.every(c=>c.reversed));
 assert.deepEqual(stock.map(c=>c.instanceId),sources.flatMap(s=>s.instances.map(c=>c.instanceId)));
 assert.equal(new Set(stock.filter(c=>c.id==='devil').map(c=>c.sourceDeck)).size,3);
});
test('combined inventory rejects missing and duplicated cards and corrupted checkpoint',()=>{
 const missing=fresh();missing.deck.pop();assert.throws(()=>I.recoveredStock(missing,{sources}));
 const duplicate=fresh();duplicate.deck.push(duplicate.placed[0]);assert.throws(()=>I.nextCombinedReading(duplicate,sources));
 const wrong=fresh();wrong.dealCheckpoint[0].sourceDeck='b';assert.throws(()=>I.recoveredStock(wrong,{sources,checkpoint:true}));
 assert.throws(()=>I.recoveredStock(fresh()));
});
