import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/pool-engine.js';
import '../js/physical-identity.js';
import '../js/card-engine.js';
import '../js/card-bridge.js';
import '../js/storage-format.js';
import '../js/shared-table.js';
const M=globalThis.TabulaSharedTable;
const sources=['a','b','c'].map((id,i)=>({id,presentation:{definitionId:'builtin',backTone:['sepia','navy','green'][i],appearance:'standard'},instances:[{id:'devil',instanceId:id+':devil'}]}));
const fresh=()=>({settings:{deckId:'combined:triple',spread:'three',color:2,altar:true},zoom:100,combined:{schema:1,id:'triple',sources:structuredClone(sources)},state:{deck:[],placed:sources.map((d,i)=>({id:'devil',instanceId:d.id+':devil',sourceDeck:d.id,x:20+i*20,y:50,slot:i,faceUp:true})),removed:[],tablePiles:[]}});
test('combined workspace survives JSON and coexists with other instruments',()=>{
 const input=fresh(),saved=M.combinedCardWorkspace(input);
 assert.equal(saved.state.placed.length,3);
 assert.equal(saved.settings.color,undefined);
 let t=M.add(M.create(),{id:'combined-tool',kind:'card',definitionId:saved.settings.deckId,state:saved});
 t=M.add(t,{id:'dice-tool',kind:'dice',definitionId:'normal',state:{results:[3]}});
 t=M.add(t,{id:'lot-tool',kind:'lot',definitionId:'draw',state:{}});
 t=JSON.parse(JSON.stringify(t));t=M.select(t,'combined-tool');
 const restored=M.restoreCombinedCardWorkspace(M.active(t).state,{color:5,altar:false});
 assert.equal(restored.settings.color,5);assert.equal(restored.settings.altar,false);
 assert.deepEqual(restored.combined.sources,sources);
 assert.deepEqual(restored.state.placed,input.state.placed);
 assert.equal(t.tools.length,3);
 input.combined.sources[0].presentation.backTone='black';
 assert.equal(saved.combined.sources[0].presentation.backTone,'sepia');
});
test('combined workspace rejects invalid physical membership and checkpoint',()=>{
 const missing=fresh();missing.state.placed.pop();assert.throws(()=>M.combinedCardWorkspace(missing));
 const wrong=fresh();wrong.state.placed[0].sourceDeck='c';assert.throws(()=>M.combinedCardWorkspace(wrong));
 const checkpoint=fresh();checkpoint.state.dealCheckpoint=[{...checkpoint.state.placed[0],sourceDeck:'b'}];assert.throws(()=>M.combinedCardWorkspace(checkpoint));
 const valid=fresh();valid.state.dealCheckpoint=valid.state.placed.map(c=>({...c}));assert.equal(M.combinedCardWorkspace(valid).state.dealCheckpoint.length,3);
});

test('live combined workspace does not require the diagnostic card bridge',()=>{
 const bridge=globalThis.TabulaCardBridge;
 try{delete globalThis.TabulaCardBridge;assert.equal(M.combinedCardWorkspace(fresh()).state.placed.length,3);const broken=fresh();broken.combined.sources[0].presentation=null;assert.throws(()=>M.combinedCardWorkspace(broken));}finally{globalThis.TabulaCardBridge=bridge}
});
