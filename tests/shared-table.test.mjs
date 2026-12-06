import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/physical-identity.js';
import '../js/storage-format.js';
import '../js/shared-table.js';
const M=globalThis.TabulaSharedTable;
const tool=(id,kind,definitionId,state={})=>({id,kind,definitionId,state});
test('multiple decks and dice coexist; switching changes only active identity',()=>{
 let t=M.create();
 t=M.add(t,tool('tarot-1','card','builtin',{placed:[{id:'A:1',x:20,y:40}]}));
 t=M.add(t,tool('lenormand-1','card','lenormand',{placed:[{id:'A:1',x:80,y:60}]}));
 t=M.add(t,tool('dice-1','dice','normal',{results:[3,5]}));
 const next=M.select(t,'tarot-1');
 assert.deepEqual(next.tools,t.tools);
 assert.equal(t.activeId,'dice-1');
 assert.equal(M.active(next).id,'tarot-1');
});
test('copies of the same definition have distinct identities and independent state',()=>{
 let t=M.add(M.create(),tool('a','card','builtin',{placed:[]}));
 t=M.add(t,tool('b','card','builtin',{placed:[]}),{activate:false});
 const next=M.update(t,'b',{placed:['card-1']});
 assert.equal(next.activeId,'a');
 assert.deepEqual(next.tools[0].state,{placed:[]});
 assert.deepEqual(t.tools[1].state,{placed:[]});
 assert.deepEqual(next.tools[1].state,{placed:['card-1']});
 assert.throws(()=>M.add(next,tool('b','dice','normal')));
});
test('removal affects only the selected instance and chooses a valid active tool',()=>{
 let t=M.add(M.create(),tool('a','card','builtin'));
 t=M.add(t,tool('b','dice','astro',{results:[1,4,6]}));
 t=M.add(t,tool('c','lot','hundred'));
 const next=M.remove(M.select(t,'b'),'b');
 assert.deepEqual(next.tools,t.tools.filter(x=>x.id!=='b'));
 assert.equal(next.activeId,'c');
 assert.equal(M.remove(M.remove(next,'a'),'c').activeId,null);
 assert.throws(()=>M.select(next,'missing'));
 assert.throws(()=>M.update(next,'missing',{}));
 assert.throws(()=>M.remove(next,'missing'));
});
test('round-trip and detached states preserve inventory',()=>{
 const input={results:[4]};
 const t=M.add(M.create(),tool('d','dice','normal',input));
 input.results[0]=1;
 M.active(t).state.results[0]=2;
 assert.deepEqual(t.tools[0].state.results,[4]);
 assert.equal(M.validate(JSON.parse(JSON.stringify(t))),true);
 assert.throws(()=>M.validate({...t,activeId:'missing'}));
});

test('inventory projection exposes stable slots and preserves active identity',()=>{
 const dice={schema:1,mode:'astro',results:[1,4,7]};
 const card=M.projectInventory({deckId:'builtin',activeToolId:'card:builtin',dice});
 const activeDice=M.projectInventory({deckId:'builtin',activeToolId:'dice:astro',dice});
 assert.deepEqual(card.tools,activeDice.tools);
 assert.equal(card.activeId,'main-card');
 assert.equal(activeDice.activeId,'main-dice');
 assert.equal(M.projectInventory({deckId:'builtin',activeToolId:'card:builtin',dice:null}).tools.length,1);
 assert.equal(M.projectInventory({deckId:'builtin',activeToolId:'dice:normal',dice:null}).activeId,'main-dice');
});

test('card workspaces keep physical readings and local settings separate from tabletop preferences',()=>{
 const tableSettings={deckId:'builtin',spread:'free',cardBackColor:'sepia',color:2,altar:true,cardSize:1.2};
 const input={settings:tableSettings,state:{deck:[{id:'major_01',reversed:false}],placed:[{id:'major_02',x:30,y:40,faceUp:true,angle:0}],removed:[],tablePiles:[]},customIds:['major_01','major_02'],zoom:1.2};
 const saved=M.cardWorkspace(input);
 assert.equal(saved.settings.color,undefined);
 assert.equal(saved.settings.altar,undefined);
 assert.equal(saved.state.placed[0].instanceId,'A:major_02');
 assert.equal(input.state.placed[0].instanceId,undefined);
 const restored=M.restoreCardWorkspace(JSON.parse(JSON.stringify(saved)),{deckId:'other',spread:'three',color:4,altar:false,cardSize:0.8});
 assert.equal(restored.settings.deckId,'builtin');
 assert.equal(restored.settings.spread,'free');
 assert.equal(restored.settings.color,4);
 assert.equal(restored.settings.altar,false);
 assert.equal(restored.zoom,1.2);
 restored.state.placed[0].x=90;
 assert.equal(saved.state.placed[0].x,30);
 assert.throws(()=>M.cardWorkspace({...input,state:{...input.state,placed:[{id:'major_01',x:30,y:40}]}}));
 assert.throws(()=>M.cardWorkspace({...input,state:{...input.state,placed:[{id:'major_03',x:Infinity,y:40}]}}));
});

test('card instance switches save outgoing state and restore target without mutating the input inventory',()=>{
 const make=(deckId,face,x)=>({settings:{deckId,spread:'free',deckAppearance:'pocket'},state:{deck:[],placed:[{id:face,x,y:40,angle:0}],removed:[],tablePiles:[]},customIds:[face],zoom:1});
 const a=make('builtin','major_01',20),b=make('lenormand','lenormand-01',80);
 const initial=M.add(M.create(),tool('a','card','builtin',M.cardWorkspace(a)));
 const first=M.switchCard(initial,'a',a,'b',{color:3},b);
 assert.equal(first.table.activeId,'b');
 assert.equal(first.workspace.settings.color,3);
 assert.equal(first.workspace.settings.deckAppearance,'pocket');
 assert.equal(first.workspace.state.placed[0].x,80);
 first.workspace.state.placed[0].x=75;
 const second=M.switchCard(first.table,'b',first.workspace,'a',{color:4});
 assert.equal(second.table.activeId,'a');
 assert.equal(second.workspace.state.placed[0].x,20);
 assert.equal(second.table.tools.find(t=>t.id==='b').state.state.placed[0].x,75);
 assert.equal(initial.tools.length,1);
 assert.equal(first.table.tools.find(t=>t.id==='b').state.state.placed[0].x,80);
 assert.throws(()=>M.switchCard(initial,'a',b,'b',{},b));
 assert.throws(()=>M.switchCard(initial,'a',a,'missing',{}));
});

test('inventory projection covers empty, parked cards, dice and lots without copying readings',()=>{
 const parkedCards=[tool('a','card','builtin',{placed:['private-reading']}),tool('b','card','lenormand',{placed:['another-reading']})];
 const base={parkedCards,liveId:'b',livePresent:true,deckId:'lenormand',dice:{mode:'normal',results:[4]},lotPresent:true};
 const expected=[{id:'a',kind:'card',definitionId:'builtin'},{id:'b',kind:'card',definitionId:'lenormand'},{id:'main-dice',kind:'dice',definitionId:'normal'},{id:'main-lot',kind:'lot',definitionId:'draw'}];
 for(const [activeToolId,activeId] of [['card:lenormand','b'],['dice:normal','main-dice'],['lot:draw','main-lot']]){
  const t=M.projectInventory({...base,activeToolId});
  assert.deepEqual(t.tools,expected);
  assert.equal(t.activeId,activeId);
 }
 const empty=M.projectInventory({livePresent:false,activeToolId:'empty:'});
 assert.deepEqual(empty,M.create());
 const onlyLot=M.projectInventory({livePresent:false,activeToolId:'lot:draw'});
 assert.deepEqual(onlyLot.tools,[expected[3]]);
 assert.equal(onlyLot.activeId,'main-lot');
 const onlyDice=M.projectInventory({livePresent:false,activeToolId:'dice:normal'});
 assert.deepEqual(onlyDice.tools,[expected[2]]);
 assert.equal(onlyDice.activeId,'main-dice');
});

test('tabletop identities distinguish copies, piles and lots with the same local ID',()=>{
 const keys=[M.objectKey('card-a','card','A:1'),M.objectKey('card-b','card','A:1'),M.objectKey('card-a','pile','A:1'),M.objectKey('main-lot','paper','A:1')];
 assert.equal(new Set(keys).size,4);
 assert.equal(M.objectKey('card-a','card','A:1'),keys[0]);
 assert.throws(()=>M.objectKey('','card','A:1'));
});
test('tabletop order survives redraw and adapter switches; new objects go on top',()=>{
 const a=M.objectKey('card-a','card','1'),b=M.objectKey('main-lot','paper','1'),c=M.objectKey('card-b','card','1');
 const initial=M.reconcileObjectOrder([],[a,b]);
 assert.deepEqual(M.reconcileObjectOrder(initial,[b,a]),[a,b]);
 const added=M.reconcileObjectOrder(initial,[c,b,a]);
 assert.deepEqual(added,[a,b,c]);
 const lifted=M.raiseObject(added,a);
 assert.deepEqual(lifted,[b,c,a]);
 assert.deepEqual(added,[a,b,c]);
 assert.deepEqual(M.reconcileObjectOrder(JSON.parse(JSON.stringify(lifted)),[a,c,b]),lifted);
 assert.deepEqual(M.reconcileObjectOrder(lifted,[a,c]),[c,a]);
 assert.deepEqual(M.reconcileObjectOrder(lifted,[]),[]);
 assert.throws(()=>M.raiseObject(added,'missing'));
 assert.throws(()=>M.reconcileObjectOrder([a,a],[a]));
 assert.throws(()=>M.reconcileObjectOrder([],[b,b]));
});

test('same-definition deck numbers follow persistent identity order, not active selection',()=>{
 const parkedCards=[tool('a','card','builtin'),tool('b','card','builtin'),tool('c','card','builtin')];
 for(const liveId of ['a','b','c','a']){
  const inventory=M.projectInventory({parkedCards,liveId,deckId:'builtin',activeToolId:'card:builtin',cardOrder:['a','b','c']});
  assert.deepEqual(inventory.tools.map(t=>t.id),['a','b','c']);assert.equal(inventory.activeId,liveId);
 }
 const reloaded=M.projectInventory({parkedCards:parkedCards.filter(t=>t.id!=='b'),liveId:'b',deckId:'builtin',activeToolId:'card:builtin',cardOrder:['a','b','c']});
 assert.deepEqual(reloaded.tools.map(t=>t.id),['a','b','c']);
});

test('canonical inventory order stays stable even without a prior projection',()=>{
 const parkedCards=[tool('a','card','builtin'),tool('b','card','builtin')];
 for(const liveId of ['a','b'])assert.deepEqual(M.projectInventory({parkedCards,liveId,deckId:'builtin',activeToolId:'card:builtin'}).tools.map(t=>t.id),['a','b']);
});

test('definition protection includes passive cards and combined sources, not stale live definitions',()=>{
 const parkedCards=[tool('a','card','builtin'),tool('b','card','custom-b'),tool('mix','card','combined:mix',{combined:{sources:[{original:{definitionId:'custom-c'}},{original:{definitionId:'custom-d'}}]}})];
 assert.deepEqual([...M.referencedCardDefinitions({liveId:'mix',livePresent:true,deckId:'combined:mix',parkedCards})].sort(),['builtin','custom-b','custom-c','custom-d']);
 assert.deepEqual([...M.referencedCardDefinitions({liveId:'a',livePresent:true,deckId:'replacement',parkedCards})].sort(),['custom-b','custom-c','custom-d','replacement']);
 assert.deepEqual([...M.referencedCardDefinitions({liveId:'mix',livePresent:false,deckId:'combined:mix',parkedCards})].sort(),['builtin','custom-b']);
});
