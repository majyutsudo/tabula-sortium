import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../js/dice-presets.js',import.meta.url),'utf8');
const {preset,registerDiceDefinition,unregisterDiceDefinition,diceDefinitionIds,resolveDiceResults,diceSumDistribution,diceSumProbability}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const id='custom_test_planets';
const definition={title:'Test planets',result:'sum',dice:[{sides:6,faces:[1,1,2,2,3,4].map((value,i)=>({value,glyph:['☉','☉','☽','☽','☿','♄'][i],name:['Sun','Sun','Moon','Moon','Mercury','Saturn'][i]}))}]};
test('built-in definitions remain available',()=>{
 for(const id of ['normal','astro','iching','calendar'])assert.ok(preset(id).dice.length);
});
test('custom definitions preserve repeated faces and isolate mutations',()=>{
 try{
  const registered=registerDiceDefinition(id,definition);
  assert.ok(diceDefinitionIds().includes(id));
  registered.dice[0].faces[0].value=99;
  const saved=JSON.parse(JSON.stringify(preset(id)));
  assert.equal(saved.dice[0].faces[0].value,1);
  assert.equal(resolveDiceResults(saved,saved.dice,[2]).sum,1);
  assert.equal(resolveDiceResults(saved,saved.dice,[2]).entries[0].glyph,'☉');
  assert.equal(diceSumProbability(saved.dice,1).probability,2/6);
  assert.equal(diceSumProbability(saved.dice,4).probability,1/6);
 }finally{unregisterDiceDefinition(id)}
 assert.ok(!diceDefinitionIds().includes(id));
});
test('mixed dice and normal dice probabilities',()=>{
 assert.deepEqual(diceSumProbability([{sides:6},{sides:12}],7),{count:6,total:72,probability:6/72});
 const dice=Array.from({length:3},()=>({sides:6}));
 assert.equal(diceSumProbability(dice,14).count,15);
 assert.equal(diceSumProbability(dice,18).count,1);
 const {counts,total}=diceSumDistribution(dice);
 assert.equal([...counts.values()].reduce((a,b)=>a+b,0),total);
 assert.equal(diceSumProbability([{sides:6},{sides:6,enabled:false}],6).probability,1/6);
});
test('invalid definitions cannot enter catalogue',()=>{
 assert.throws(()=>registerDiceDefinition('normal',definition));
 assert.throws(()=>registerDiceDefinition(id,{...definition,dice:[{sides:6,faces:[]}]}));
 assert.throws(()=>preset(id));
});
