import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const ctx={};
for(const file of ['pool-engine.js','card-engine.js','shuffle.js'])runInNewContext(readFileSync(new URL('../js/'+file,import.meta.url),'utf8'),ctx);
const E=ctx.TabulaCardEngine,S=ctx.TabulaShuffle;
const source=[{id:'a',presentation:{definitionId:'tarot',backTone:'sepia',appearance:'standard'}},{id:'b',presentation:{definitionId:'tarot',backTone:'navy',appearance:'worn'}},{id:'c',presentation:{definitionId:'lenormand',backTone:'green',appearance:'pocket'}}];
const fresh=()=>E.combineStocks(E.create({decks:source.map(d=>({...d,cardIds:['same','two','three','four']})),tables:[{id:'main',slots:[{id:'0',x:20,y:50}]}]}),{id:'mix',deckIds:source.map(d=>d.id)});
const stock='combined:mix';
test('wash, shuffle and cut keep each physical card presentation',()=>{
 let w=fresh();const before=Object.fromEntries(Object.keys(w.cards).map(k=>[k,JSON.stringify(E.cardPresentation(w,k))]));
 for(const method of ['wash','overhand','hindu','riffle','pile']){
  const ordered=S.applyShuffleMethod(w.containers[stock].cards,{method,groups:4,washDirection:'cw'},false);
  w=E.reorder(w,stock,ordered);
  for(const p of E.stockPresentation(w,stock,32))assert.equal(JSON.stringify(p),before[p.instanceId]);
 }
 w=E.reorder(w,stock,S.restack(w.containers[stock].cards,[4,4,4],[2,0,1]));
 w=JSON.parse(JSON.stringify(w));
 assert.equal(new Set(E.stockPresentation(w,stock,32).map(p=>p.presentation.backTone)).size,3);
 const dealt=E.dealVacancies(w,{from:stock,tableId:'main'}).workspace;
 const k=dealt.containers['slot:main:0'].cards[0];assert.equal(JSON.stringify(E.cardPresentation(dealt,k)),before[k]);
 w=E.separateStocks(E.collect(dealt,{from:['slot:main:0'],to:stock}),'mix');
 for(const d of source)for(const k of w.containers['stock:'+d.id].cards)assert.equal(JSON.stringify(E.cardPresentation(w,k)),before[k]);
});
test('presentation metadata is copied and invalid metadata is rejected',()=>{
 const w=fresh(),p=E.cardPresentation(w,'a:0');p.presentation.backTone='black';
 assert.equal(E.cardPresentation(w,'a:0').presentation.backTone,'sepia');
 assert.equal(E.stockPresentation(w,stock,0).length,0);
 assert.throws(()=>E.stockPresentation(w,stock,-1));
 w.decks.a.presentation.backTone=null;assert.throws(()=>E.validate(w));
});
