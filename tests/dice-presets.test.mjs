import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../js/storage-format.js';
import {PRESETS,preset,TRIGRAMS,ICHING_INKS,setIChingColors} from '../js/dice-presets.js';

test('all unified dice presets have complete symbolic face definitions',()=>{
 for(const [id,setting] of Object.entries(PRESETS)){
  assert.equal(setting.dice.length,id==='calendar'?6:id==='platonic'?5:3);
  for(const die of setting.dice){
   assert.ok([4,6,8,10,12,20].includes(die.sides));
   if(die.markings==='number'||die.markings==='blank'){assert.equal(die.faces,undefined);continue;}
   assert.equal(die.faces.length,die.sides);
   if(id!=='calendar')assert.equal(new Set(die.faces.map(f=>f.glyph)).size,die.sides);
  }
 }
});
test('astronomical dodecahedra carry complementary opposite-value policy',()=>{
 assert.deepEqual(PRESETS.astro.dice.map(d=>d.sides),[12,12,12]);
 assert.ok(PRESETS.astro.dice.every(d=>d.opposites==='sum13'));
});
test('I Ching preset uses ivory with independent trigram inks and vermilion first line',()=>{
 assert.deepEqual(PRESETS.iching.dice.map(d=>d.sides),[8,8,6]);
 assert.ok(PRESETS.iching.dice.every(d=>d.surface==='ivory'));
 assert.equal(PRESETS.iching.dice[0].ink,ICHING_INKS.black);
 assert.equal(PRESETS.iching.dice[1].ink,ICHING_INKS.red);
 assert.deepEqual(PRESETS.iching.dice[0].faces.map(f=>f.glyph),TRIGRAMS);
 assert.deepEqual(PRESETS.iching.dice[2].faces.filter(f=>f.ink==='#a0252b').map(f=>f.glyph),['初']);
});
test('presets are independent instances ready for user customization',()=>{
 const a=preset('normal'),b=preset('normal');a.dice[0].sides=20;
 assert.equal(b.dice[0].sides,6);
 const c=preset('astro'),d=preset('astro');c.dice[0].faces[0].glyph='TEST';
 assert.equal(d.dice[0].faces[0].glyph,'☉');
});
test('I Ching outer and inner trigram color scheme changes without changing face identities',()=>{
 const dice=preset('iching').dice,faceSets=dice.map(d=>d.faces.map(f=>f.glyph));
 setIChingColors(dice,'redUpper');
 assert.equal(dice[0].ink,ICHING_INKS.red);
 assert.equal(dice[1].ink,ICHING_INKS.black);
 setIChingColors(dice,'blackUpper');
 assert.equal(dice[0].ink,ICHING_INKS.black);
 assert.equal(dice[1].ink,ICHING_INKS.red);
 assert.deepEqual(dice.map(d=>d.faces.map(f=>f.glyph)),faceSets);
 assert.deepEqual(dice[2].faces.filter(f=>f.ink===ICHING_INKS.red).map(f=>f.glyph),['初']);
 assert.throws(()=>setIChingColors(dice,'bogus'));
});


test('current tabletop provides native dice settings and symbolic physics',()=>{
 const html=readFileSync(new URL('../table.html',import.meta.url),'utf8');
 const engine=readFileSync(new URL('../js/dice-table-engine.js',import.meta.url),'utf8');
 for(const id of ['dice-preset','dice-normal-dice-panel','dice-astro-dice-panel','dice-iching-dice-panel','diceSetDialog'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(engine,/complementaryFaceValues\(faceNormals\)/);
 assert.match(engine,/function hexagramSummary\(/);
 assert.match(engine,/function renderAstroColors\(/);
 assert.match(engine,/function renderSettings\(/);
 assert.deepEqual(PRESETS.normal.dice.map(d=>d.sides),[6,6,6]);
 assert.deepEqual(PRESETS.astro.dice.map(d=>d.color),['#c5a269','#6b81a1','#658c78']);
});
test('calendar preset preserves repeated symbolic values and six distinct roles',()=>{
 const dice=preset('calendar').dice;
 assert.deepEqual(dice.map(d=>d.sides),[12,8,10,6,12,12]);
 assert.deepEqual(dice[1].faces.map(f=>f.glyph),['0','0','1','1','2','2','3','3']);
});

test('Platonic dice preserve elemental order and unmarked skeleton geometry',()=>{
 const dice=preset('platonic').dice;
 assert.deepEqual(dice.map(d=>d.sides),[4,6,8,20,12]);
 assert.deepEqual(dice.map(d=>d.label),['火','地','風','水','宇宙']);
 assert.ok(dice.every(d=>d.markings==='blank'&&d.form==='skeleton'&&d.faces===undefined));
});
