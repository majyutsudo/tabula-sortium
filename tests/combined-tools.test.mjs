import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/pool-engine.js';
import '../js/physical-identity.js';
import '../js/card-engine.js';
import '../js/card-bridge.js';
import '../js/storage-format.js';
import '../js/shared-table.js';
const M=globalThis.TabulaSharedTable;
const colors={a:'sepia',b:'navy',c:'green'};
const presentations=Object.fromEntries(Object.entries(colors).map(([id,backTone])=>[id,{definitionId:'builtin',backTone,appearance:'standard'}]));
const cardTool=id=>({id,kind:'card',definitionId:'builtin',state:{settings:{deckId:'builtin',cardBackColor:colors[id]},customIds:[],zoom:100,state:{deck:Array.from({length:78},(_,i)=>({id:i===15?'devil':'card-'+i,instanceId:'A:'+i,reversed:i===15})),placed:[],removed:[],tablePiles:[]}}});
function fresh(){
 let t=M.create();
 for(const id of ['a','b','c'])t=M.add(t,cardTool(id));
 return M.add(t,{id:'dice',kind:'dice',definitionId:'normal',state:{results:[6]}},{activate:false});
}
test('three identical decks combine into one tool and separate without touching dice',()=>{
 const original=fresh(),before=JSON.stringify(original);
 let t=M.combineCardTools(original,{toolIds:['a','b','c'],id:'triple',presentations});
 assert.equal(JSON.stringify(original),before);
 assert.equal(t.tools.length,2);assert.equal(t.activeId,'triple');
 const mixed=t.tools[0].state;
 assert.equal(mixed.state.deck.length,234);
 assert.equal(new Set(mixed.state.deck.map(c=>c.instanceId)).size,234);
 assert.equal(mixed.state.deck.filter(c=>c.id==='devil').length,3);
 mixed.state.deck.reverse();
 t=JSON.parse(JSON.stringify(t));
 t=M.separateCardTool(t,'triple');
 assert.equal(t.activeId,'a');assert.equal(t.tools.length,4);
 for(const tool of t.tools.slice(0,3)){
  assert.equal(tool.state.state.deck.length,78);
  assert.equal(tool.state.settings.cardBackColor,colors[tool.id]);
  assert.equal(tool.state.state.deck.find(c=>c.id==='devil').instanceId,'A:15');
  assert.equal(tool.state.state.deck.find(c=>c.id==='devil').reversed,true);
 }
 assert.deepEqual(t.tools[3],original.tools[3]);
});
test('invalid combination is atomic and cannot discard placed cards',()=>{
 const t=fresh();const before=JSON.stringify(t);
 for(const toolIds of [['a','a'],['a','dice'],['a','missing']])assert.throws(()=>M.combineCardTools(t,{toolIds,id:'mix',presentations}));
 assert.equal(JSON.stringify(t),before);
 const a=t.tools[0].state.state;a.placed.push({...a.deck.pop(),x:20,y:20});
 assert.throws(()=>M.combineCardTools(t,{toolIds:['a','b'],id:'mix',presentations}),/Collect cards/);
});
test('inactive combination leaves unrelated active instrument selected',()=>{
 const t=M.select(fresh(),'dice');
 const mixed=M.combineCardTools(t,{toolIds:['a','b'],id:'mix',presentations});
 assert.equal(mixed.activeId,'dice');
 assert.equal(M.separateCardTool(mixed,'mix').activeId,'dice');
});

test('ordinary and combined tools use the same switch and snapshot path',()=>{
 let t=M.combineCardTools(fresh(),{toolIds:['a','b'],id:'pair',presentations});
 t=M.select(t,'pair');
 const mixed=M.active(t).state;
 mixed.state.placed.push({...mixed.state.deck.shift(),x:20,y:30,slot:0,faceUp:true});
 const before=JSON.stringify(mixed);
 const switched=M.switchCard(t,'pair',mixed,'c',{color:5,altar:true});
 assert.equal(switched.table.activeId,'c');
 assert.equal(switched.workspace.combined,undefined);
 assert.equal(switched.workspace.settings.color,5);
 const back=M.switchCard(switched.table,'c',switched.workspace,'pair',{color:7,altar:false});
 assert.equal(back.table.activeId,'pair');
 assert.equal(back.workspace.settings.color,7);
 assert.equal(back.workspace.settings.altar,false);
 assert.deepEqual(back.workspace.state,mixed.state);
 assert.deepEqual(back.workspace.combined,mixed.combined);
 assert.equal(back.workspace.state.deck.length,155);
 assert.equal(JSON.stringify(mixed),before);
 assert.deepEqual(back.table.tools.find(t=>t.id==='dice'),t.tools.find(t=>t.id==='dice'));
 const wrong=structuredClone(mixed);wrong.settings.deckId='builtin';
 assert.throws(()=>M.cardWorkspace(wrong));
});

test('combined reading round trip retains three identical faces and rejects wrong membership',()=>{
 const t=M.combineCardTools(fresh(),{toolIds:['a','b','c'],id:'triple',presentations});
 const w=M.active(t).state;
 const devils=w.state.deck.filter(c=>c.id==='devil');
 w.state.deck=w.state.deck.filter(c=>c.id!=='devil');
 w.state.placed=devils.map((c,i)=>({...c,x:20+i*20,y:50,slot:i,faceUp:true}));
 const record=JSON.parse(JSON.stringify({...w.state,settings:{...w.settings,cardSize:1.3},combined:w.combined,customIds:[]}));
 const restored=M.combinedReadingWorkspace(record);
 assert.equal(restored.state.placed.length,3);
 assert.equal(new Set(restored.state.placed.map(c=>c.instanceId)).size,3);
 assert.ok(M.sameCombinedInventory(w.combined,restored.combined));
 assert.equal(restored.state.deck.length,231);
 const broken=structuredClone(record);broken.placed[1].instanceId=broken.placed[0].instanceId;
 assert.throws(()=>M.combinedReadingWorkspace(broken));
 const foreign=structuredClone(record.combined);foreign.id='other';assert.equal(M.sameCombinedInventory(w.combined,foreign),false);
 assert.deepEqual(t.tools.find(x=>x.kind==='dice').state,{results:[6]});
});

test('composition rejects a stock beyond the workspace storage limit atomically',()=>{
 let table=M.create();const presentations={},ids=[];
 for(let i=0;i<11;i++){const id='deck-'+i;ids.push(id);const card=cardTool(id);card.state.settings.cardBackColor='sepia';table=M.add(table,card);presentations[id]={definitionId:'builtin',backTone:'sepia',appearance:'standard'};}
 const before=JSON.stringify(table);
 assert.throws(()=>M.combineCardTools(table,{toolIds:ids,id:'large',presentations}),/exceeds 800 cards/);
 assert.equal(JSON.stringify(table),before);
 assert.equal(M.combineCardTools(table,{toolIds:ids.slice(0,10),id:'ten',presentations}).tools.find(t=>t.id==='ten').state.state.deck.length,780);
});
