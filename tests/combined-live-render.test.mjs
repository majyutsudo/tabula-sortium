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
