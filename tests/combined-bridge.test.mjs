import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const ctx={};
for(const file of ['pool-engine.js','card-engine.js','card-bridge.js'])runInNewContext(readFileSync(new URL('../js/'+file,import.meta.url),'utf8'),ctx);
const E=ctx.TabulaCardEngine,B=ctx.TabulaCardBridge;
const sources=['a','b','c'].map((id,i)=>({id,presentation:{definitionId:'tarot',backTone:['sepia','navy','green'][i],appearance:'standard'},instances:['devil','other'].map(face=>({id:face,instanceId:id+':'+face}))}));
const card=(sourceDeck,id,fields={})=>({sourceDeck,id,instanceId:sourceDeck+':'+id,...fields});
const slots=[{x:20,y:30},{x:40,y:30},{x:60,y:30}];
const reading=()=>({deck:[card('a','other'),card('c','other')],placed:[card('a','devil',{slot:0,faceUp:true}),card('b','devil',{slot:1,faceUp:true}),card('c','devil',{slot:2,faceUp:true})],removed:[],tablePiles:[{id:'reserve',x:80,y:50,cards:[card('b','other')]}]});
test('combined reading projects every location and keeps three identical faces distinct',()=>{
 const state=reading(),before=JSON.stringify(state);
 const {engine,cardPayloads}=B.combinedStable(state,slots,{sources});
 assert.equal(E.validate(engine),true);
 assert.equal(engine.containers['combined:mix'].cards.length,2);
 for(let i=0;i<3;i++){
  const id=engine.containers['slot:main:'+i].cards[0];
  assert.equal(id,sources[i].id+':devil');
  assert.equal(E.cardPresentation(engine,id).presentation.backTone,sources[i].presentation.backTone);
  assert.equal(cardPayloads[id].faceUp,true);
 }
 assert.equal(engine.containers['pile:reserve'].cards[0],'b:other');
 assert.equal(JSON.stringify(state),before);
 assert.equal(E.validate(JSON.parse(JSON.stringify(engine))),true);
});
test('combined projection rejects missing, duplicate and wrongly attributed cards',()=>{
 const state=reading();state.deck.pop();assert.throws(()=>B.combinedStable(state,slots,{sources}));
 const duplicate=reading();duplicate.deck.push(duplicate.placed[0]);assert.throws(()=>B.combinedStable(duplicate,slots,{sources}));
 const wrong=reading();wrong.placed[0].sourceDeck='b';assert.throws(()=>B.combinedStable(wrong,slots,{sources}));
});
