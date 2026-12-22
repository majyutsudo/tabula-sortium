import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const context={};
for(const name of ['storage-format','spread-deal','spread-store'])runInNewContext(readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8'),context);
const S=context.TabulaSpreadStore;
const plain=(x,name)=>({x,y:50,angle:0,name});
const fixed=(x,id,reversed=false,faceUp=true)=>({...plain(x,id),fixedCard:{id,reversed,faceUp}});
const wrap=slots=>({id:'custom_altar',name:'Altar',slots});
const clone=v=>JSON.parse(JSON.stringify(v));
test('fixed and random slots round-trip intact, including face-up and reversed status',()=>{
 const input=wrap([plain(20,'random'),fixed(50,'major_01',true,false),fixed(80,'major_02')]);
 assert.equal(S.validSpread(input),true);
 const portable=S.exportPortable(input);
 assert.deepEqual(clone(S.importPortable(clone(portable)).slots),input.slots);
 assert.equal(S.sameContent(input,{...input,slots:[plain(20,'random'),fixed(50,'major_01'),fixed(80,'major_02')]}),false);
});
test('reject malformed fixed rules and fixed cards in pile frames or selection targets',()=>{
 for(const bad of [null,{}, {id:'',reversed:false,faceUp:true},{id:'x',reversed:'yes',faceUp:true},{id:'x',reversed:false}]){
  const spread=wrap([{...plain(50,'bad'),fixedCard:bad}]);
  assert.equal(S.validSpread(spread),false);assert.throws(()=>S.exportPortable(spread));
 }
 assert.equal(S.validSpread(wrap([{...fixed(50,'x'),frameRole:'pile'}])),false);
 const spread={...wrap([fixed(50,'x')]),deal:{version:1,steps:[{type:'select-card',target:1},{type:'deal-remaining',order:'slot-order',excludeOccupied:true}]}};
 assert.equal(S.validSpread(spread),false);assert.throws(()=>S.exportPortable(spread));
});
test('reservation protects later fixed cards and preserves stock without mutation',()=>{
 const stock=[{id:'major_01',instanceId:'A:1'},{id:'major_02',instanceId:'A:2'},{id:'major_03',instanceId:'A:3'}];
 const slots=[plain(20,'random'),fixed(50,'major_01'),fixed(80,'major_02')];
 const before=clone(stock),plan=S.reserveFixedCards(stock,slots);
 assert.equal(plan.bySlot.get(1),stock[0]);assert.equal(plan.bySlot.get(2),stock[1]);
 assert.equal(stock.find(c=>!plan.reserved.has(c)),stock[2]);assert.deepEqual(stock,before);
});
test('missing fixed faces fail rather than replacing them; multiple physical copies are distinct',()=>{
 const a={id:'same',instanceId:'A:1'},b={id:'same',instanceId:'B:1'};
 const slots=[fixed(30,'same'),fixed(70,'same')];
 assert.throws(()=>S.reserveFixedCards([a],slots),/2番/);
 const plan=S.reserveFixedCards([b,a],slots);
 assert.equal(plan.bySlot.get(0),b);assert.equal(plan.bySlot.get(1),a);
 assert.equal(plan.reserved.size,2);
 const resumed=S.reserveFixedCards([b],slots,new Map([[0,a]]));
 assert.equal(resumed.bySlot.get(1),b);
 assert.throws(()=>S.reserveFixedCards([b],slots,new Map([[0,{id:'wrong'}]])),/一致しません/);
});
