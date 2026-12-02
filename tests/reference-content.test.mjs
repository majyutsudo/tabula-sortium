import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=async path=>JSON.parse(await readFile(new URL('../content/'+path,import.meta.url),'utf8'));
test('standard card reference texts retain distinct IDs and fields',async()=>{
 const ids=new Set();
 for(const [name,count] of [['tarot',78],['playing-cards',54],['lenormand',36]]){
  const data=await read('cards/'+name+'.json');assert.equal(Object.keys(data).length,count);
  for(const [id,v] of Object.entries(data)){assert.ok(!ids.has(id));ids.add(id);assert.equal(typeof v.body,'string');assert.equal(typeof v.source,'string')}
 }
});
test('standard lots retain 100 ordered IDs and reference fields',async()=>{
 const data=await read('lots/ganzan-100.json');assert.equal(data.items.length,100);
 for(const [i,v] of data.items.entries()){assert.equal(v.id,'ganzan-'+(i+1));for(const k of ['fortune','body','translation','interpretation','source','note'])assert.equal(typeof v[k],'string')}
});
test('dice reference arrays retain face and hexagram indexing',async()=>{
 const a=await read('dice/dice-meanings.json'),b=await read('dice/dice-reading-notes.json'),c=await read('dice/zhouyi-text.json'),d=await read('dice/zhouyi-line-guides.json'),e=await read('dice/zhouyi-statement-guides.json');
 assert.deepEqual(a.astro.map(x=>x.length),[12,12,12]);assert.deepEqual(b.astroKeywords.map(x=>x.length),[12,12,12]);assert.equal(a.trigrams.length,8);assert.equal(b.numberNotes.length,20);assert.equal(a.hexagramGuides.length,64);assert.equal(c.hexagrams.length,64);assert.equal(d.lineGuides.length,64);assert.equal(e.statementGuides.length,64);for(const v of c.hexagrams)assert.equal(v.lines.length,6);for(const v of d.lineGuides)assert.equal(v.length,6);
});
test('standard deck, spread and casting guides retain expected counts',async()=>{
 assert.equal(Object.keys(await read('decks/introductions.json')).length,4);assert.equal(Object.keys(await read('spreads/guides.json')).length,16);assert.equal(Object.keys(await read('dice/casting-guides.json')).length,18);
});
