/* TABULA SORTIUM — pure saved-data rules (schema v1).
   This is loaded before tabula.js and does not read or write browser storage. */
(function(root){'use strict';
const schemaVersion=1;
const cardListLimit=800;
const diceSides=Object.freeze([4,6,8,10,12,20]);
const diceCornerModes=Object.freeze(['auto','off','number','glyph','label','label-note']);
function validDiceCornerMode(mode){return mode===undefined||diceCornerModes.includes(mode)}
function diceCornerMode(mode){return validDiceCornerMode(mode)&&mode!==undefined?mode:'auto'}
function diceFaceResult(d,index,mode){
 if(!Number.isInteger(index)||index<1||index>d.sides)return '';
 const face=d.faces?.[index-1],glyph=face?.glyph??String(index);
 if(mode==='number')return String(face?.value??index);
 if(mode==='glyph')return glyph;
 const label=face?.resultLabel?.trim()?face.resultLabel:glyph;
 return mode==='label-note'?label+(face?.resultNote||''):label;
}
function validDiceFaces(d,result){return d.faces===undefined||(Array.isArray(d.faces)&&d.faces.length===d.sides&&d.faces.every(f=>f&&typeof f.glyph==='string'&&typeof f.name==='string'&&['resultLabel','resultNote'].every(k=>f[k]===undefined||typeof f[k]==='string'&&f[k].length<=120)&&(result!=='sum'||Number.isSafeInteger(f.value)&&Math.abs(f.value)<=1000)))}
const diceSurfaces=Object.freeze(['standard','ivory','brass','glow','obsidian','gold','silver']);
function fileNamePart(s){return String(s||'reading').normalize('NFKC').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/\s+/g,'_').slice(0,65)||'reading'}
function validCardSize(v){return typeof v==='number'&&Number.isFinite(v)&&v>=.8&&v<=2.3}
const TABLE_COORD_MIN=-200,TABLE_COORD_MAX=300;
function validTableCoordinate(n){return Number.isFinite(n)&&n>=TABLE_COORD_MIN&&n<=TABLE_COORD_MAX}
function validTableAngle(n){return Number.isFinite(n)}
const calendarSides=[12,8,10,6,12,12];
function validCalendarYear(year){return Number.isInteger(year)&&year>=1&&year<=9999}
function calendarResult(results,year){
 if(!validCalendarYear(year)||!Array.isArray(results)||results.length!==6
  ||!results.every((n,i)=>Number.isInteger(n)&&n>=1&&n<=calendarSides[i]))return null;
 const [month,tens,units,period,hour,minute]=results;
 const day=Math.floor((tens-1)/2)*10+units%10;
 const leap=year%4===0&&(year%100!==0||year%400===0);
 const monthLength=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
 const time=(period%2?'午前':'午後')+hour+'時'+String(minute%12*5).padStart(2,'0')+'分';
 return {valid:day>=1&&day<=monthLength,text:year+'年'+month+'月'+day+'日 '+time};
}
// Shared definition boundary for environments, readings and preset data.
// A definition is optional; when present it must agree with the physical settings.
function validDiceDefinition(snapshot,mode=snapshot?.mode){
 const def=snapshot?.definition;
 if(def==null)return true;
 return !!(def.id===mode&&['sum','symbols','calendar','hexagram','positions'].includes(def.result)&&Array.isArray(snapshot.settings)&&Array.isArray(def.dice)&&def.dice.length===snapshot.settings.length&&def.dice.every((x,i)=>x&&diceSides.includes(x.sides)&&x.sides===snapshot.settings[i]?.sides&&validDiceFaces(x,def.result)));
}
function validDiceSetting(d,result='sum'){
 return !!(d&&diceSides.includes(d.sides)&&typeof d.color==='string'&&/^#[0-9a-f]{6}$/i.test(d.color)&&validDiceFaces(d,result)&&(d.faceStyle!=='custom'||Array.isArray(d.faces)));
}
// Portable settings contain only a die's configuration, never its pose or result.
// Normal dice use a forgiving runtime restore; imported portable data is strict.
function normalDiceFaceStyle(d){
 if(d.faceStyle==='custom')return 'custom';
 if(d.faceStyle==='ring-numerals'||d.faceStyle==='ring-pips')return d.sides===6?d.faceStyle:'ring-numerals';
 return d.faceStyle==='numerals'||d.sides!==6?'numerals':'pips';
}
function diceGlowColor(value){return ['teal','blue','lilac','amber'].includes(value)?value:'teal'}
function portableDieSetting(d,result='sum'){
 if(!validDiceSetting(d,result))throw Error('ダイスの設定が不正です。');
 return {sides:d.sides,color:d.color,surface:diceSurfaces.includes(d.surface)?d.surface:'standard',
  ...(typeof d.label==='string'?{label:d.label}:{}),
  ...(['solid','skeleton'].includes(d.form)?{form:d.form}:{}),
  ...(typeof d.markings==='string'?{markings:d.markings.slice(0,24)}:{}),
  ...(typeof d.faceStyle==='string'?{faceStyle:d.faceStyle.slice(0,24)}:{}),
  ...(d.faces!==undefined?{faces:JSON.parse(JSON.stringify(d.faces))}:{}),
  ...(d.surface==='glow'?{glowColor:diceGlowColor(d.glowColor)}:{}),
  ...(d.enabled===false?{enabled:false}:{}),
  userLabel:typeof d.userLabel==='string'?d.userLabel.slice(0,36):''};
}
function restoreNormalDie(input){
 const d=input&&typeof input==='object'?input:{};
 const sides=diceSides.includes(d.sides)?d.sides:6;
 const faceStyle=normalDiceFaceStyle({...d,sides});
 const faces=faceStyle==='custom'?(d.sides===sides&&Array.isArray(d.faces)&&validDiceFaces(d,'sum')?JSON.parse(JSON.stringify(d.faces)):Array.from({length:sides},(_,i)=>({glyph:String(i+1),name:String(i+1),value:i+1}))):undefined;
 return {sides,color:typeof d.color==='string'&&/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#c7b48d',
  surface:diceSurfaces.includes(d.surface)?d.surface:'standard',glowColor:diceGlowColor(d.glowColor),faceStyle,markings:'number',
  ...(faces?{faces}:{}),label:'D'+sides,userLabel:typeof d.userLabel==='string'?d.userLabel.slice(0,36):'',...(d.enabled===false?{enabled:false}:{})};
}
function validDiceSnapshot(v){
 if(!v||v.kind!=='dice'||!['normal','astro','iching','calendar','platonic'].includes(v.dice?.mode))return false;
 const d=v.dice;if(!validDiceCornerMode(d.cornerMode))return false;const number=n=>typeof n==='number'&&Number.isFinite(n);
 const count=d.mode==='normal'?d.settings?.length:d.mode==='calendar'?calendarSides.length:d.mode==='platonic'?5:3;
 if(!Array.isArray(d.settings)||count<1||count>8||d.settings.length!==count)return false;
 if(!d.settings.every(x=>validDiceSetting(x,d.mode==='normal'?'sum':'symbols'))||!validDiceDefinition(d))return false;
 if(d.displayFaces!=null&&(!Array.isArray(d.displayFaces)||d.displayFaces.length!==count||d.displayFaces.some(x=>x!==null&&(!x||typeof x.glyph!=='string'||typeof x.name!=='string'))))return false;
 if(!Array.isArray(d.results)||d.results.length!==count||d.results.some((r,i)=>!Number.isInteger(r)||r<1||r>d.settings[i].sides))return false;
 if(d.mode==='platonic'&&d.settings.map(die=>die.sides).sort((a,b)=>a-b).join(',')!=='4,6,8,12,20')return false;
 if(d.mode==='calendar'&&(!d.settings.every((die,i)=>die.sides===calendarSides[i])||!calendarResult(d.results,d.calendarYear)?.valid))return false;
 if(!Array.isArray(d.poses)||d.poses.length!==count||d.poses.some(x=>
  !x||!x.p||!x.q||![x.p.x,x.p.y,x.p.z,x.q.x,x.q.y,x.q.z,x.q.w].every(number)||typeof x.visible!=='boolean'))return false;
 return typeof v.id==='string'&&v.id.length>0&&v.id.length<=160
  &&typeof v.name==='string'&&v.name.length<=100
  &&typeof v.time==='string'&&Number.isFinite(Date.parse(v.time))
  &&(!v.settings||typeof v.settings==='object'&&!Array.isArray(v.settings));
}
function validateReading(v,cards){
 if(v?.kind==='dice')return validDiceSnapshot(v);
 if(v?.kind==='lot'){try{return !!root.TabulaInstrumentStore.lotSnapshot(v.lot).state?.drawn.length&&Array.isArray(v.placed)&&v.placed.length===0}catch{return false}}
 const allowed=cards&&new Set(cards.map(c=>c.id));
 const validCard=p=>p&&typeof p.id==='string'&&p.id.trim()&&(!allowed||allowed.has(p.id));
 const validList=list=>Array.isArray(list)&&list.length<=cardListLimit&&list.every(validCard);
 const piles=v?.tablePiles??[];
 const validPiles=Array.isArray(piles)&&piles.length<=200&&piles.every(p=>
  p&&typeof p.id==='string'&&p.id.length>0&&validTableCoordinate(p.x)&&validTableCoordinate(p.y)
  &&(p.slot==null||Number.isInteger(p.slot)&&p.slot>=0&&p.slot<80)
  &&validList(p.cards));
 const slotList=[
  ...(Array.isArray(v?.placed)?v.placed:[]).filter(c=>Number.isInteger(c?.slot)).map(c=>c.slot),
  ...(Array.isArray(piles)?piles:[]).filter(p=>Number.isInteger(p?.slot)).map(p=>p.slot)
 ];
 const uniqueSlots=new Set(slotList).size===slotList.length;
 const uniquePiles=Array.isArray(piles)&&new Set(piles.map(p=>p?.id)).size===piles.length;
 return !!(v&&typeof v==='object'&&!Array.isArray(v)&&validList(v.placed)
  &&v.placed.every(p=>validTableCoordinate(p.x)&&validTableCoordinate(p.y)
   &&(p.angle==null||validTableAngle(p.angle))
   &&(p.slot==null||Number.isInteger(p.slot)&&p.slot>=0&&p.slot<80))
  &&validPiles&&uniquePiles&&uniqueSlots
  &&[v.deck,v.removed,v.dealCheckpoint].every(list=>list==null||validList(list))
  &&(v.cardNames===undefined||Array.isArray(v.cardNames)&&v.cardNames.length===v.placed.length
   &&v.cardNames.every(name=>typeof name==='string')));
}
function matchesDeck(reading,cards){
 if(!Array.isArray(reading?.deck)||!validateReading(reading,cards))return false;
 const stock=[...reading.deck,...reading.placed,...(reading.removed||[]),...(reading.tablePiles||[]).flatMap(p=>p.cards)];
 const ids=new Set(stock.map(c=>c.id));
 const checkpoint=reading.dealCheckpoint||[];
 return stock.length===cards.length&&ids.size===stock.length
  &&new Set(checkpoint.map(c=>c.id)).size===checkpoint.length;
}

function supportsSchema(version){return version==null||version===schemaVersion}
root.TabulaStorage=Object.freeze({schemaVersion,cardListLimit,diceSides,diceSurfaces,diceCornerModes,validDiceCornerMode,diceCornerMode,diceFaceResult,validDiceFaces,validDiceSetting,validDiceDefinition,normalDiceFaceStyle,diceGlowColor,portableDieSetting,restoreNormalDie,fileNamePart,validCardSize,TABLE_COORD_MIN,TABLE_COORD_MAX,validTableCoordinate,validTableAngle,validateReading,matchesDeck,supportsSchema,validCalendarYear,calendarResult});
})(globalThis);
