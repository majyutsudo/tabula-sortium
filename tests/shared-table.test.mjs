import test from 'node:test';
import assert from 'node:assert/strict';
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

test('standalone projection exposes stable slots and preserves active identity',()=>{
 const dice={schema:1,mode:'astro',results:[1,4,7]};
 const card=M.fromStandalone({deckId:'builtin',activeToolId:'card:builtin',dice});
 const activeDice=M.fromStandalone({deckId:'builtin',activeToolId:'dice:astro',dice});
 assert.deepEqual(card.tools,activeDice.tools);
 assert.equal(card.activeId,'main-card');
 assert.equal(activeDice.activeId,'main-dice');
 assert.equal(M.fromStandalone({deckId:'builtin',activeToolId:'card:builtin',dice:null}).tools.length,1);
 assert.equal(M.fromStandalone({deckId:'builtin',activeToolId:'dice:normal',dice:null}).activeId,'main-dice');
});
