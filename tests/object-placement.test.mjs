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

test('returning to implicit origins retains extraction and opening order',()=>{
 const original=S.take(S.session(set),3,()=>0),id=original.drawn[1];
 const moved=S.moveObject(original,id,{x:40,y:60,angle:45});
 const restored=S.restorePositions(moved);
 assert.equal(restored.positions.length,0);
 assert.deepEqual(Array.from(restored.drawn),Array.from(original.drawn));
 assert.deepEqual(Array.from(restored.remaining),Array.from(original.remaining));
 assert.deepEqual(Array.from(S.openItems(restored,[id],[original.drawn[0]])),[original.drawn[0],id]);
 assert.equal(moved.positions.length,1);
});
test('shared collection preserves caller-defined group order and rejects duplicate identity',()=>{
 const P=ctx.TabulaPool,E=ctx.TabulaObjectEngine;
 assert.deepEqual(Array.from(P.collect(['stock'],[['a','b'],['c']],{toEnd:'top'})),['a','b','c','stock']);
 assert.deepEqual(Array.from(P.collect(['stock'],[['a','b'],['c']],{toEnd:'bottom'})),['stock','a','b','c']);
 assert.throws(()=>P.collect([{id:'a'}],[[{id:'a'}]],{key:x=>x.id}));
 let w=E.create({decks:[{id:'d',cardIds:['a','b','c']}],tables:[{id:'t',slots:[]}]});
 w=E.addPile(w,{id:'one',tableId:'t',x:20,y:20});
 w=E.addPile(w,{id:'two',tableId:'t',x:40,y:20});
 w=E.move(w,{from:'stock:d',to:'pile:one',count:1});
 w=E.move(w,{from:'stock:d',to:'pile:two',count:1});
 const collected=E.collect(w,{from:['pile:one','pile:two'],to:'stock:d'});
 assert.deepEqual(Array.from(collected.containers['stock:d'].cards),['d:1','d:0','d:2']);
 const restored=E.restoreLocation(w,'pile:one',{x:70,y:80,angle:90});
 assert.equal(restored.containers['pile:one'].angle,90);
 assert.equal(w.containers['pile:one'].x,20);
});

test('block transfer is atomic and supports both contiguous and named objects',()=>{
 const P=ctx.TabulaPool,source=['a','b','c'],target=['d','e'];
 assert.deepEqual(Array.from(P.transfer(source,target,{count:2})),['a','b']);
 assert.deepEqual(source,['c']);assert.deepEqual(target,['a','b','d','e']);
 assert.throws(()=>P.transfer(source,target,{count:2}));
 assert.deepEqual(source,['c']);assert.deepEqual(target,['a','b','d','e']);
 assert.throws(()=>P.transfer(['a'],target));
 assert.deepEqual(Array.from(P.transfer(target,source,{index:2,toEnd:'bottom'})),['d']);
 assert.deepEqual(source,['c','d']);assert.deepEqual(target,['a','b','e']);
});
