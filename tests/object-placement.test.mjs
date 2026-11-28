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

test('bundles share physical transfers and preserve draw order, opening and positions',()=>{
 const original=S.take(S.session(set),3,()=>0),[a,b,c]=original.drawn;
 const first=S.stackObjects(original,{kind:'object',id:a},{kind:'object',id:b},{x:40,y:50,angle:15});
 assert.deepEqual(Array.from(first.state.bundles[0].items),[a,b]);
 const moved=S.moveBundle(first.state,first.id,{x:70,y:60,angle:90});
 assert.equal(moved.bundles[0].angle,90);
 const second=S.stackObjects(moved,{kind:'object',id:c},{kind:'bundle',id:first.id});
 assert.deepEqual(Array.from(second.state.bundles[0].items),[c,a,b]);
 assert.deepEqual(Array.from(second.state.drawn),Array.from(original.drawn));
 const opened=S.openItems(second.state,[],[a,c]);
 const saved=S.lotSnapshot(JSON.parse(JSON.stringify({version:1,active:true,effects:true,count:1,state:second.state,opened})));
 assert.equal(saved.state.bundles[0].x,70);
 const more=S.take(saved.state,1,()=>0);
 assert.deepEqual(Array.from(more.bundles[0].items),[c,a,b]);
 assert.equal(more.drawn.length,4);
 const one=S.withdrawBundle(saved.state,first.id,{x:30,y:40});
 assert.equal(one.id,c);assert.deepEqual(Array.from(one.state.bundles[0].items),[a,b]);
 const two=S.withdrawBundle(one.state,first.id,{x:20,y:50});
 assert.equal(two.id,a);assert.equal(two.state.bundles.length,0);assert.equal(two.state.positions.length,3);
 assert.deepEqual(Array.from(S.openItems(two.state,opened,[b])),Array.from(original.drawn));
 assert.equal(S.restorePositions(saved.state).bundles.length,0);
 const returned=S.returnItems(saved.state);assert.equal(returned.remaining.length,4);assert.equal(returned.bundles.length,0);
});
test('bundle snapshot rejects duplicate membership and merging bundles preserves top-first order',()=>{
 const original=S.take(S.session(set),4,()=>0),[a,b,c,d]=original.drawn;
 const first=S.stackObjects(original,{kind:'object',id:a},{kind:'object',id:b},{x:20,y:30});
 const second=S.stackObjects(first.state,{kind:'object',id:c},{kind:'object',id:d},{x:70,y:30});
 const merged=S.stackObjects(second.state,{kind:'bundle',id:first.id},{kind:'bundle',id:second.id});
 assert.deepEqual(Array.from(merged.state.bundles[0].items),[a,b,c,d]);
 assert.equal(merged.state.bundles.length,1);
 assert.throws(()=>S.lotSnapshot({version:1,active:true,effects:true,count:1,state:{...merged.state,positions:[{id:a,x:20,y:30}]},opened:[]}));
 assert.throws(()=>S.moveObject(merged.state,a,{x:30,y:40}));
});
test('stacking onto an existing loose position uses the stored pose',()=>{
 const original=S.take(S.session(set),2,()=>0),[a,b]=original.drawn;
 const moved=S.moveObject(original,b,{x:73,y:64,angle:25});
 const result=S.stackObjects(moved,{kind:'object',id:a},{kind:'object',id:b});
 assert.equal(result.state.bundles[0].x,73);
 assert.equal(result.state.bundles[0].angle,25);
 assert.equal(result.state.positions.length,0);
 assert.throws(()=>S.stackObjects(result.state,{kind:'bundle',id:result.id},{kind:'bundle',id:result.id}));
});

test('bundle fan geometry is shared, persisted and independent of physical order',()=>{
 const initial=S.take(S.session(set),3,()=>0),[a,b,c]=initial.drawn;
 const made=S.stackObjects(initial,{kind:'object',id:a},{kind:'object',id:b},{x:40,y:50});
 const spread=S.setBundleFan(made.state,made.id,1.2,-.3);
 assert.equal(spread.bundles[0].fan.dx,.85);
 assert.equal(spread.bundles[0].fan.dy,-.3);
 assert.deepEqual(Array.from(spread.bundles[0].items),[a,b]);
 const moved=S.moveBundle(spread,made.id,{x:50,y:60,angle:25});
 const next=S.stackObjects(moved,{kind:'object',id:c},{kind:'bundle',id:made.id});
 const saved=S.lotSnapshot({version:1,active:true,effects:true,count:1,state:next.state,opened:[a]});
 assert.deepEqual(JSON.parse(JSON.stringify(saved.state.bundles[0].fan)),{dx:.85,dy:-.3});
 assert.deepEqual(Array.from(saved.state.bundles[0].items),[c,a,b]);
 assert.throws(()=>S.setBundleFan(saved.state,made.id,NaN,0));
});

test('fixed extraction location stacks without changing draw order; moving clears it',()=>{
 let a=S.deal(S.session(set),2,()=>0);
 assert.equal(a.bundles.length,1);assert.equal(a.positions.length,0);
 assert.deepEqual(Array.from(a.bundles[0].items),Array.from(a.drawn).reverse());
 const id=a.bundles[0].id;
 a=S.moveBundle(a,id,{x:80,y:70});
 a=S.deal(a,1,()=>0);
 assert.equal(a.positions[0].x,S.DEAL_ORIGIN.x);assert.equal(a.bundles[0].x,80);
 a=S.deal(a,1,()=>0);
 assert.equal(a.bundles.length,2);assert.equal(a.drawn.length,4);
 assert.deepEqual(Array.from(S.returnItems(a).remaining),Array.from(a.drawn));
});
test('legacy pending placements are migrated and top blocks can be withdrawn',()=>{
 const old=S.take(S.session(set),4,()=>0);
 const placed=S.placePending(old),bundle=placed.bundles[0],order=Array.from(bundle.items);
 const split=S.withdrawBundle(placed,bundle.id,{x:80,y:60},2);
 assert.equal(split.kind,'bundle');assert.equal(split.state.bundles.length,2);
 assert.deepEqual(Array.from(split.state.bundles.find(b=>b.id===split.id).items),order.slice(0,2));
 assert.deepEqual(Array.from(split.state.bundles.find(b=>b.id===bundle.id).items),order.slice(2));
 assert.deepEqual(Array.from(split.state.drawn),Array.from(old.drawn));
 const moved=S.withdrawBundle(split.state,split.id,{x:60,y:60},2);
 assert.equal(moved.state.bundles.find(b=>b.id===split.id).x,60);
 assert.throws(()=>S.withdrawBundle(placed,bundle.id,{x:80,y:60},5));
});

test('default lot deal origin is the tabletop center',()=>{
 const dealt=S.deal(S.session(set),1,()=>0);
 assert.equal(dealt.positions[0].x,50);assert.equal(dealt.positions[0].y,50);
});
