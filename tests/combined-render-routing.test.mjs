import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/shared-table.js';
const M=globalThis.TabulaSharedTable;
const make=config=>({card:item=>config.deckId+':'+item.id,appearance:()=>config.deckAppearance,dimensions:(el)=>{el.size=config.deckId},mark:c=>config.deckId+':'+c,back:(el)=>{el.tone=config.cardBackColor},backTone:()=>config.cardBackColor,crossShift:()=>30,spread:config.spread});
test('source presentation router distinguishes identical faces in three decks',()=>{
 const sources=['a','b','c'].map((id,i)=>({id,original:{settings:{deckId:['tarot','tarot','lenormand'][i],cardBackColor:['sepia','navy','green'][i],deckAppearance:['standard','worn','pocket'][i]}}}));
 const p=M.cardPresentationRouter({settings:{spread:'three'},combined:{sources}},make);
 for(const source of sources){
  const item={id:'same',sourceDeck:source.id},config=source.original.settings,el={};
  assert.equal(p.card(item),config.deckId+':same');
  assert.equal(p.appearance(item),config.deckAppearance);
  assert.equal(p.mark('same',p.appearance(item),item),config.deckId+':same');
  p.dimensions(el,{},p.appearance(item),item);p.back(el,item.sourceDeck);
  assert.deepEqual(el,{size:config.deckId,tone:config.cardBackColor});
  assert.equal(p.backTone(item.sourceDeck),config.cardBackColor);
 }
 assert.equal(p.spread,'three');assert.throws(()=>p.card({id:'same',sourceDeck:'missing'}));
});
test('ordinary presentation retains the existing adapter',()=>{
 const adapter={card:()=>42};
 assert.equal(M.cardPresentationRouter({settings:{}},()=>adapter),adapter);
});
