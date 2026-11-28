import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const ctx={};
for(const file of ['pool-engine.js','card-engine.js','instrument-data.js','content-identity.js','instrument-store.js'])runInNewContext(readFileSync(new URL('../js/'+file,import.meta.url),'utf8'),ctx);
const S=ctx.TabulaInstrumentStore;
const set={type:'lot',name:'Test',identity:{id:'71bdb4ad-945c-48aa-8a7d-44ec8b971001',creator:{id:'71bdb4ad-945c-48aa-8a7d-44ec8b971002',name:'Test',website:''},revision:1,revisionId:'71bdb4ad-945c-48aa-8a7d-44ec8b97100b'},items:['a','b','c','d'].map(id=>({id,body:id}))};
test('positions survive opening, further extraction and snapshot restoration',()=>{
 const original=S.take(S.session(set),2,()=>0);
 const id=original.drawn[0],other=original.drawn[1];
 const moved=S.moveObject(original,id,{x:44,y:60});
 assert.deepEqual(Array.from(moved.drawn),Array.from(original.drawn));
 assert.equal(original.positions.length,0);assert.equal(moved.positions[0].x,44);
 const again=S.moveObject(moved,id,{x:70,y:25});
 const opened=S.openItems(again,[],[id,other]);
 const next=S.take(again,1,()=>0);
 assert.equal(next.positions[0].x,70);assert.equal(next.drawn[0],id);assert.equal(next.drawn.length,3);
 const saved=S.lotSnapshot(JSON.parse(JSON.stringify({version:1,active:true,effects:true,count:1,state:next,opened})));
 assert.equal(saved.state.positions[0].y,25);
 assert.deepEqual(Array.from(saved.opened),Array.from(opened));
 const returned=S.returnItems(saved.state);
 assert.equal(returned.positions.length,0);assert.equal(returned.drawn.length,0);
 assert.deepEqual(Array.from(returned.remaining),Array.from([...saved.state.remaining,...saved.state.drawn]));
});
test('invalid or duplicate placement is rejected and legacy state has no explicit positions',()=>{
 const state=S.take(S.session(set),1,()=>0);
 assert.throws(()=>S.moveObject(state,state.remaining[0],{x:50,y:50}));
 assert.throws(()=>S.moveObject(state,state.drawn[0],{x:101,y:50}));
 const old={...state};delete old.positions;
 const saved=S.lotSnapshot({version:1,active:true,effects:true,count:1,state:old,opened:[]});
 assert.equal(saved.state.positions.length,0);
 assert.throws(()=>S.lotSnapshot({version:1,active:true,effects:true,count:1,state:{...state,positions:[{id:state.drawn[0],x:1,y:2},{id:state.drawn[0],x:3,y:4}]},opened:[]}));
});

test('rotation persists independently of translation and extraction order',()=>{
 const initial=S.take(S.session(set),2,()=>0),id=initial.drawn[0];
 const rotated=S.moveObject(initial,id,{x:40,y:50,angle:90});
 const moved=S.moveObject(rotated,id,{x:60,y:70});
 assert.equal(moved.positions[0].angle,90);
 const next=S.take(moved,1,()=>0);
 assert.equal(next.positions[0].angle,90);
 assert.equal(next.drawn[0],id);
 const snapshot=S.lotSnapshot({version:1,active:true,effects:true,count:1,state:next,opened:[id]});
 assert.equal(snapshot.state.positions[0].angle,90);
 assert.throws(()=>S.moveObject(next,id,{x:50,y:50,angle:NaN}));
});
