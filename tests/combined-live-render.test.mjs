import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const js=readFileSync(new URL('../js/tabula.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../css/card-backs.css',import.meta.url),'utf8');
test('live card renderer and active piles use the source presentation adapter',()=>{
 const live=js.slice(js.indexOf('function liveCardPresentation()'),js.indexOf('function retainedCardPresentation('));
 assert.match(live,/cardPresentationRouter\(\{settings,combined\},retainedCardPresentation\)/);
 const pile=js.slice(js.indexOf('function renderTablePiles('),js.indexOf('function renderTablePiles(')+10000);
 assert.match(pile,/presentation\.card\(item\)/);
 assert.match(pile,/presentation\.mark\(card,presentation\.appearance\(item\),item\)/);
 assert.match(pile,/presentation\.back\(face\.firstElementChild,item\.sourceDeck\)/);
 assert.ok(css.includes('body:has(#surface) :is(.face.back,.deck,.removed-pile-card,.shuffle-card)[data-retained-back="image"]'));
});

test('stock and animation backs use the physical source and clear stale styling',()=>{
 for(const snippet of ['physicalBackPresentation(deck,state.deck[0],renderedDeckSource)','physicalBackPresentation(removedPile.querySelector(\'.removed-pile-card\'),state.removed?.at(-1))','physicalBackPresentation(c,sample)','physicalBackPresentation(card,sample)','physicalBackPresentation(deckPreview.firstElementChild,state.deck[0],source)','clearSourceBack(element)'])assert.ok(js.includes(snippet),snippet);
});

test('detail and revelation use physical source context rather than active deck',()=>{
 for(const snippet of ['const detail=physicalCardDetail(card);','cardRevelationFace(detail.display,detail.options)','const detail=physicalCardDetail(p);','renderDetailText($(\'tableCardText\'),detail.c,detail.deckId)','preferences:config','presentation.mark(detail.c,presentation.appearance(p),p)'])assert.ok(js.includes(snippet),snippet);
});

test('physical picker and labels distinguish repeated catalogue faces',()=>{
 for(const snippet of ['chosenPhysicalCardId=entry.instanceId||entry.id','(c.instanceId||c.id)===chosenPhysicalCardId','physicalCardName(entry,{sourceLabel:true})','physicalCardName(item,{table:true})','physicalCardName(first,{table:true})','physicalCardDetail(card)?.c'])assert.ok(js.includes(snippet),snippet);
});

test('live combined registry accompanies the standalone reading and parked workspaces',()=>{
 for(const snippet of ['{liveCombined}: {}','combined:liveCombinedRegistry()','restoreRetainedCards(data.retainedCards,{settings:data.settings','validateCardWorkspaceCatalogue(model.cardWorkspace(tool.state)','nextCombinedReading(state,combined.sources','sources:liveCombinedRegistry()?.sources??null'])assert.ok(js.includes(snippet),snippet);
});

test('combined decks cannot be selected as ordinary definitions or reset by pool controls',()=>{
 for(const snippet of ["definitions=entries.filter(o=>!o.value.startsWith('combined:'))","if(id.startsWith('combined:'))return false","poolInput.disabled=!!liveCombinedRegistry()","if(liveCombinedRegistry()&&liveCardPresent)"])assert.ok(js.includes(snippet),snippet);
});

test('composition menu delegates to atomic model transitions',()=>{
 for(const snippet of ['function applyCardComposition(next)','M.combineCardTools(inventory','TabulaSharedTable.separateCardTool(currentCardInventory()','function openCardComposition()','結合デッキを分離…','カードデッキを結合…','if(!saveLocal())throw Error'])assert.ok(js.includes(snippet),snippet);
});
