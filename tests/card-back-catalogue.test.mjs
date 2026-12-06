import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const css=readFileSync(new URL('../css/card-backs.css',import.meta.url),'utf8');
const families=['tabula-tarot','tabula-playing-cards','tabula-lenormand'];
const tones=['sepia','green','burgundy','navy','purple','black','ivory'];

test('tabletop back artwork catalogue has one existing asset per built-in family and tone',()=>{
 const entries=[...css.matchAll(/--back-art-([\w-]+)\s*:\s*url\("([^"]+)"\)/g)];
 const keys=entries.map(m=>m[1]);
 assert.equal(new Set(keys).size,keys.length,'duplicate artwork key');
 for(const family of families)for(const tone of tones){
  const key=family+'-'+tone;
  const entry=entries.find(m=>m[1]===key);
  assert.ok(entry,'missing artwork: '+key);
  const asset=new URL(entry[2],new URL('../css/card-backs.css',import.meta.url));
  assert.equal(asset.pathname.endsWith('/images/decks/'+family+'/backs/'+tone+'.webp'),true,key);
  asset.search='';asset.hash='';
  assert.ok(existsSync(asset),'missing asset file: '+key);
 }
 for(const [,key] of css.matchAll(/var\(--back-art-([\w-]+)\)/g))
  assert.ok(keys.includes(key),'undefined artwork reference: '+key);
});

test('tabletop back artwork URLs are declared only in the shared catalogue',()=>{
 for(const line of css.split('\n')){
  if(/url\([^)]*\/backs\//.test(line))
   assert.match(line,/^\s*--back-art-[\w-]+\s*:/);
 }
});
