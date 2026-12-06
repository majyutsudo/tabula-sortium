import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const ctx={};
for(const file of ['pool-engine.js','card-engine.js'])runInNewContext(readFileSync(new URL('../js/'+file,import.meta.url),'utf8'),ctx);
const E=ctx.TabulaCardEngine;
const fresh=(count=3)=>E.create({decks:Array.from({length:count},(_,i)=>({id:'deck-'+i,cardIds:Array.from({length:78},(_,j)=>j===15?'devil':'card-'+j)})),tables:[{id:'main',slots:Array.from({length:3},(_,i)=>({id:String(i),x:20+i*20,y:50}))}]});
test('three Devils remain independent physical cards in a combined spread',()=>{
 let w=fresh();const ids=Object.keys(w.cards),sources=Object.keys(w.decks);
 w=E.combineStocks(w,{id:'triple',deckIds:sources});
 const stock='combined:triple',devils=ids.filter(k=>w.cards[k].cardId==='devil');
 assert.equal(w.containers[stock].cards.length,234);
 w=E.reorder(w,stock,[...devils,...ids.filter(k=>!devils.includes(k))]);
 w=E.dealVacancies(w,{from:stock,tableId:'main'}).workspace;
 for(let i=0;i<3;i++){assert.equal(w.containers['slot:main:'+i].cards[0],devils[i]);w=E.flip(w,devils[i],true)}
 assert.equal(new Set(devils.map(k=>w.cards[k].deckId)).size,3);
 assert.throws(()=>E.separateStocks(w,'triple'),/collect combined deck first/);
 w=JSON.parse(JSON.stringify(w));assert.equal(E.validate(w),true);
 w=E.collect(w,{from:['slot:main:0','slot:main:1','slot:main:2'],to:stock});
 w=E.separateStocks(w,'triple');
 for(const d of sources)assert.equal(w.containers['stock:'+d].cards.length,78);
 assert.deepEqual(Object.keys(w.cards),ids);
});
test('combining is atomic and does not allow overlapping source membership',()=>{
 const w=fresh(),before=JSON.stringify(w);
 assert.throws(()=>E.combineStocks(w,{id:'bad',deckIds:['deck-0','deck-0']}));
 assert.throws(()=>E.combineStocks(w,{id:'bad',deckIds:['deck-0','missing']}));
 assert.equal(JSON.stringify(w),before);
 const next=E.combineStocks(w,{id:'pair',deckIds:['deck-0','deck-1']});
 assert.throws(()=>E.combineStocks(next,{id:'other',deckIds:['deck-1','deck-2']}));
 assert.throws(()=>E.move(next,{from:'combined:pair',to:'stock:deck-0'}));
 assert.throws(()=>E.move(next,{from:'stock:deck-2',to:'combined:pair'}));
});
test('1014 cards can combine and separate without a fixed deck count',()=>{
 const w=fresh(13),next=E.combineStocks(w,{id:'large',deckIds:Object.keys(w.decks)});
 assert.equal(next.containers['combined:large'].cards.length,1014);
 assert.equal(E.validate(E.separateStocks(next,'large')),true);
});
