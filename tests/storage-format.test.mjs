import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source=readFileSync(new URL('../js/storage-format.js', import.meta.url),'utf8');
const context={};runInNewContext(source,context);
const storage=context.TabulaStorage;

test('storage helper exposes current schema rules',()=>{
  assert.equal(storage.schemaVersion,1);
  assert.equal(storage.supportsSchema(1),true);
  assert.equal(storage.supportsSchema(undefined),true);
  assert.equal(storage.supportsSchema(2),false);
});
test('size validation has exact accepted bounds',()=>{
  for(const size of [.8,1,1.75,2.3])assert.equal(storage.validCardSize(size),true);
  for(const size of [.79,2.31,'1.3',null,NaN,Infinity])assert.equal(storage.validCardSize(size),false);
});
test('reading validation retains card IDs, slots, and coordinate rules',()=>{
  const cards=[{id:'major_00'},{id:'major_01'}];
  const good={placed:[{id:'major_00',x:20,y:30,slot:0,angle:0}],deck:[{id:'major_01',reversed:false}]};
  assert.equal(storage.validateReading(good,cards),true);
  assert.equal(storage.validateReading({...good,placed:[{...good.placed[0],id:'unknown'}]},cards),false);
  assert.equal(storage.validateReading({...good,placed:[{...good.placed[0],x:400}]},cards),false);
  assert.equal(storage.validateReading({...good,deck:[{id:'unknown'}]},cards),false);
  assert.equal(storage.validateReading({...good,placed:'invalid'},cards),false);
});
test('JSON filenames are sanitized without losing Unicode',()=>{
  assert.equal(storage.fileNamePart('星 / 月: 占い'),'星___月__占い');
  assert.equal(storage.fileNamePart(''), 'reading');
});

test('portable readings retain independent IDs and saved card names without a catalogue',()=>{
  const reading={placed:[{id:'c_spades_r2',x:20,y:30}],deck:[{id:'c_hearts_r1'}],
    removed:[{id:'c_clubs_r1'}],cardNames:['吊り橋']};
  assert.equal(storage.validateReading(reading),true);
  assert.equal(storage.validateReading({...reading,cardNames:[]}),false);
  assert.equal(storage.validateReading({...reading,removed:[{}]}),false);
  assert.equal(storage.validateReading({...reading,dealCheckpoint:[{}]}),false);
});

test('restore requires the same full inventory with no duplicate cards',()=>{
  const reading={placed:[{id:'c_spades_r2',x:20,y:30}],deck:[{id:'c_hearts_r1'}],
    removed:[{id:'c_clubs_r1'}],dealCheckpoint:[{id:'c_clubs_r1'},{id:'c_hearts_r1'}]};
  const substitute=['c_hearts_r1','c_spades_r2','c_clubs_r1'].map(id=>({id,name:'別の表示名'}));
  assert.equal(storage.matchesDeck(reading,substitute),true);
  assert.equal(storage.matchesDeck(reading,[...substitute,{id:'joker'}]),false);
  assert.equal(storage.matchesDeck(reading,[...substitute.slice(0,2),{id:'joker'}]),false);
  assert.equal(storage.matchesDeck({...reading,deck:[{id:'c_spades_r2'}]},substitute),false);
  assert.equal(storage.matchesDeck({...reading,dealCheckpoint:[{id:'joker'}]},substitute),false);
  assert.equal(storage.matchesDeck({...reading,dealCheckpoint:[{id:'c_hearts_r1'},{id:'c_hearts_r1'}]},substitute),false);
});

test('pile-only readings count all cards when checking deck compatibility',()=>{
 const cards=['a','b','c'].map(id=>({id}));
 const reading={deck:[{id:'c'}],placed:[],removed:[],
  tablePiles:[{id:'pile-1',x:48,y:35,role:'foundation',slot:0,cards:[{id:'a'},{id:'b'}]}]};
 assert.equal(storage.validateReading(reading,cards),true);
 assert.equal(storage.matchesDeck(reading,cards),true);
 assert.equal(storage.matchesDeck({...reading,tablePiles:[{...reading.tablePiles[0],cards:[{id:'a'}]}]},cards),false);
 assert.equal(storage.matchesDeck({...reading,tablePiles:[{...reading.tablePiles[0],cards:[{id:'a'},{id:'a'}]}]},cards),false);
 assert.equal(storage.validateReading({...reading,tablePiles:[{...reading.tablePiles[0],cards:[{id:'unknown'}]}]},cards),false);
 assert.equal(storage.validateReading({...reading,tablePiles:[reading.tablePiles[0],reading.tablePiles[0]]},cards),false);
});

test('malformed null card and pile entries are rejected without throwing',()=>{
 for(const reading of [{placed:[null],deck:[]},{placed:[],deck:[null]},{placed:[],tablePiles:[null]},{placed:[],tablePiles:[{id:'p',x:20,y:20,cards:[null]}]}])assert.equal(storage.validateReading(reading),false);
});

test('custom dice readings retain inscriptions and reject malformed face data',()=>{
 const faces=Array.from({length:4},(_,i)=>({glyph:['瞳','魔\nZEUS','','4'][i],name:'面'+(i+1),value:i+1}));
 const die={sides:4,color:'#c7b48d',surface:'ivory',faceStyle:'custom',faces};
 const reading={kind:'dice',id:'custom-test',name:'自由刻印',time:'2026-12-01T00:00:00Z',dice:{schema:1,mode:'normal',settings:[die],definition:{id:'normal',result:'sum',dice:[die]},results:[1],poses:[{p:{x:0,y:1,z:0},q:{x:0,y:0,z:0,w:1},visible:true}],displayFaces:[{glyph:'瞳',name:'面1'}]}};
 const clone=()=>JSON.parse(JSON.stringify(reading));
 assert.equal(storage.validateReading(clone()),true);
 for(const corrupt of [
  v=>delete v.dice.settings[0].faces,
  v=>v.dice.settings[0].faces.pop(),
  v=>v.dice.settings[0].faces[0].glyph={},
  v=>v.dice.definition.dice[0].faces[0].value='1',
  v=>v.dice.displayFaces[0].name=null
 ]){const v=clone();corrupt(v);assert.equal(storage.validateReading(v),false);}
});

test('portable dice settings preserve configuration without physical state',()=>{
 const faces=Array.from({length:4},(_,i)=>({glyph:i===0?'瞳':String(i+1),name:'面'+(i+1),value:i+1}));
 const die={sides:4,color:'#a0252b',surface:'glow',glowColor:'amber',faceStyle:'custom',faces,userLabel:'未来',enabled:false,pose:{x:1},result:2};
 const saved=storage.portableDieSetting(die);
 assert.equal(saved.faces[0].glyph,'瞳');
 assert.equal(saved.glowColor,'amber');
 assert.equal(saved.enabled,false);
 assert.equal(saved.userLabel,'未来');
 assert.equal(saved.pose,undefined);
 assert.equal(saved.result,undefined);
 saved.faces[0].glyph='魔';
 assert.equal(die.faces[0].glyph,'瞳');
 const restored=storage.restoreNormalDie(saved);
 assert.equal(restored.faces[0].glyph,'魔');
 assert.equal(restored.label,'D4');
 assert.equal(restored.enabled,false);
 assert.throws(()=>storage.portableDieSetting({...die,faces:[]}));
 const repaired=storage.restoreNormalDie({...die,sides:5,faces:[]});
 assert.equal(repaired.sides,6);
 assert.equal(repaired.label,'D6');
 assert.equal(repaired.faces.length,6);
});
