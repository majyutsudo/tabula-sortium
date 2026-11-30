// TABULA DICE v0.715: data, independent of physics and rendering
const astroFaces=[
 [{glyph:'☉',name:'太陽'},{glyph:'☽',name:'月'},{glyph:'☿',name:'水星'},{glyph:'♀',name:'金星'},{glyph:'♂',name:'火星'},{glyph:'♃',name:'木星'},{glyph:'♄',name:'土星'},{glyph:'♅',name:'天王星'},{glyph:'♆',name:'海王星'},{glyph:'♇',name:'冥王星'},{glyph:'☊',name:'ドラゴンヘッド'},{glyph:'☋',name:'ドラゴンテイル'}],
 [{glyph:'♈',name:'牡羊座'},{glyph:'♉',name:'牡牛座'},{glyph:'♊',name:'双子座'},{glyph:'♋',name:'蟹座'},{glyph:'♌',name:'獅子座'},{glyph:'♍',name:'乙女座'},{glyph:'♎',name:'天秤座'},{glyph:'♏',name:'蠍座'},{glyph:'♐',name:'射手座'},{glyph:'♑',name:'山羊座'},{glyph:'♒',name:'水瓶座'},{glyph:'♓',name:'魚座'}],
 Array.from({length:12},(_,i)=>({glyph:String(i+1),name:'第'+(i+1)+'ハウス'}))
];

export const ICHING_INKS=Object.freeze({black:'#29242a',red:'#a0252b'});
export const ICHING_COLOR_SCHEMES=Object.freeze({blackUpper:{upper:'black',lower:'red'},redUpper:{upper:'red',lower:'black'}});
export function setIChingColors(dice,scheme='blackUpper'){
 const choice=ICHING_COLOR_SCHEMES[scheme];if(!choice)throw Error('Unknown I Ching color scheme');
 if(!Array.isArray(dice)||dice.length!==3)throw Error('I Ching dice require two trigrams and one moving line');
 dice[0].ink=ICHING_INKS[choice.upper];dice[1].ink=ICHING_INKS[choice.lower];
 return dice;
}
export const TRIGRAMS=["乾","兌","離","震","巽","坎","艮","坤"];
const facesFor=(count,label)=>Array.from({length:count},(_,i)=>{
 const face=label(i+1);
 if(typeof face==='object')return face;
 const glyph=String(face);
 return {glyph,name:glyph};
});
export const PRESETS={
 platonic:{title:'PLATONIC SOLIDS',subtitle:'THE FIVE REGULAR SOLIDS',result:'positions',description:'五つの正多面体を投じ、その象意と位置関係を読む。数字や記号は用いない。',method:'占問を定め、必要に応じて投擲図形と領域の意味を決めてから五つの立体を投じる。中心に近い立体を事柄の核心、互いに近い立体を関連する作用、孤立する立体を独立した作用として読む。図形の内外や境界、全体の分布と偏りを併せて考察する。同心円は内円・外円との間・円外の三領域を読むのに適している。方位の象意は投擲前に定める。TABULAによる占法の一例。',dice:[[4,'火'],[6,'地'],[8,'風'],[12,'宇宙'],[20,'水']].map(([sides,label])=>({sides,label,color:'#e4e7eb',surface:'silver',markings:'blank',form:'skeleton'}))},
 normal:{title:'DICE LAB',subtitle:'PHYSICS OF FORTUNE',result:'sum',description:'通常ダイス。種類・使用数・色を自由に設定できます。',dice:Array.from({length:3},()=>({sides:6,color:'#c7b48d',surface:'ring',markings:'number',label:'D6'}))},
 astro:{title:'ASTRO DICE',subtitle:'PLANETS · ZODIAC · HOUSES',result:'symbols',description:'3個の12面体。対向面の値は合計13。',dice:['天体','十二宮','ハウス'].map((label,i)=>({sides:12,color:['#c5a269','#6b81a1','#658c78'][i],surface:'ivory',markings:'astro',label,faces:astroFaces[i],opposites:'sum13'}))},
 calendar:{title:'CALENDAR DICE',subtitle:'THE CALENDAR · THE CLOCK',result:'calendar',
  description:'月日と時刻を占うTABULAオリジナルのダイスです。',dice:[
   [12,'月','#e2d7af','ivory',n=>n,'1〜12をそのまま月に。'],
   [8,'日・十の位','#d9ba95','ivory',n=>Math.floor((n-1)/2),'通常のD8の1・2＝0、3・4＝1、5・6＝2、7・8＝3。'],
   [10,'日・一の位','#ba9475','ivory',n=>n%10,'0〜9をそのまま一の位に。10表記なら10＝0。'],
   [6,'午前／午後','#666f98','standard',n=>({glyph:String(n),name:n%2?'奇数 → 午前':'偶数 → 午後'}),'奇数（1・3・5）は午前、偶数（2・4・6）は午後。'],
   [12,'時','#ebbe67','gold',n=>n,'1〜12をそのまま時に。'],
   [12,'分','#9dbea9','standard',n=>String(n%12*5).padStart(2,'0'),'通常のD12の目を5倍。12だけは00分。']
  ].map(([sides,label,color,surface,face,rule])=>({
   sides,label,color,surface,rule,markings:'calendar',
   faces:facesFor(sides,face)
  }))},
 iching:{title:'I CHING DICE',subtitle:'THE EIGHT TRIGRAMS · SIXTY-FOUR HEXAGRAMS',result:'hexagram',description:'八卦2個と動爻1個。上卦・下卦の色は切替可能。象牙風の漢字刻印。',dice:[
  {sides:8,color:'#e2d7af',surface:'ivory',markings:'engraved',label:'上卦（外卦）',ink:ICHING_INKS.black,faces:TRIGRAMS.map(glyph=>({glyph,name:glyph}))},
  {sides:8,color:'#e2d7af',surface:'ivory',markings:'engraved',label:'下卦（内卦）',ink:ICHING_INKS.red,faces:TRIGRAMS.map(glyph=>({glyph,name:glyph}))},
  {sides:6,color:'#e2d7af',surface:'ivory',markings:'engraved',label:'動爻',ink:'#29242a',faces:['初','二','三','四','五','上'].map((glyph,i)=>({glyph,name:i===0?'初爻':i===5?'上爻':'第'+(i+1)+'爻',ink:i===0?'#a0252b':'#29242a'}))}
 ]}
};
// Definition boundary: physical face index is independent of symbolic value.
export function normalizeDiceDefinition(id,definition){
 if(typeof id!=='string'||!id||!definition||!Array.isArray(definition.dice)||definition.dice.length<1||definition.dice.length>8)throw Error('Invalid dice definition');
 if(!['sum','symbols','calendar','hexagram','positions'].includes(definition.result))throw Error('Invalid dice result strategy');
 const dice=definition.dice.map(d=>{
  if(!d||![4,6,8,10,12,20].includes(d.sides))throw Error('Unsupported dice geometry');
  if(d.faces!==undefined&&(!Array.isArray(d.faces)||d.faces.length!==d.sides))throw Error('Invalid dice face count');
  const faces=d.faces?.map(f=>{
   if(!f||typeof f.glyph!=='string'||typeof f.name!=='string')throw Error('Invalid dice face');
   if(definition.result==='sum'&&(!Number.isSafeInteger(f.value)||Math.abs(f.value)>1000))throw Error('Numeric face values required');
   return {...f};
  });
  return {...d,...(faces?{faces}:{})};
 });
 return {...definition,id,dice};
}
// Runtime catalogue. Built-ins and future user definitions share the same lookup.
const customDefinitions=new Map();
export function registerDiceDefinition(id,definition){
 if(typeof id!=='string'||!/^custom_[a-zA-Z0-9_-]{1,100}$/.test(id))throw Error('Invalid custom dice ID');
 const normalized=normalizeDiceDefinition(id,structuredClone(definition));
 customDefinitions.set(id,normalized);
 return preset(id);
}
export function unregisterDiceDefinition(id){return customDefinitions.delete(id)}
export function diceDefinitionIds(){return [...Object.keys(PRESETS),...customDefinitions.keys()]}
export function preset(id){
 const definition=Object.hasOwn(PRESETS,id)?PRESETS[id]:customDefinitions.get(id);
 if(!definition)throw Error('Unknown dice preset');
 return normalizeDiceDefinition(id,structuredClone(definition));
}

// Exact theoretical distribution for independent, fair physical faces.
// Repeated numeric values retain their multiplicity; disabled dice are omitted.
export function diceSumDistribution(dice){
 if(!Array.isArray(dice)||dice.length>8)throw Error('Invalid dice count');
 let counts=new Map([[0,1]]),total=1;
 for(const die of dice){
  if(die.enabled===false)continue;
  if(![4,6,8,10,12,20].includes(die.sides))throw Error('Unsupported dice geometry');
  if(die.faces&&die.faces.length!==die.sides)throw Error('Invalid dice face count');
  const values=Array.from({length:die.sides},(_,i)=>die.faces?die.faces[i].value:i+1);
  if(values.some(v=>!Number.isSafeInteger(v)||Math.abs(v)>1000))throw Error('Numeric face values required');
  const next=new Map();
  for(const [sum,count] of counts)for(const value of values)next.set(sum+value,(next.get(sum+value)||0)+count);
  counts=next;total*=die.sides;
 }
 return {total,counts};
}
export function diceSumProbability(dice,sum){
 const {total,counts}=diceSumDistribution(dice);
 return {count:counts.get(sum)||0,total,probability:(counts.get(sum)||0)/total};
}

// Resolve physical face indices into the definition's numeric or symbolic values.
export function resolveDiceResults(definition,dice,results){
 const entries=[];
 if(definition.result==='positions')return {strategy:'positions',entries};
 for(let i=0;i<dice.length;i++){
  const die=dice[i],index=results?.[i];
  if(!Number.isInteger(index)||index<1||index>die.sides)continue;
  const face=die.faces?.[index-1];
  const value=face?.value??index;
  entries.push({dieIndex:i,index,value,glyph:face?.glyph??String(index),name:face?.name??String(index)});
 }
 if(definition.result==='sum'){
  if(entries.some(e=>!Number.isSafeInteger(e.value)))throw Error('Numeric face values required');
  return {strategy:'sum',entries,sum:entries.reduce((n,e)=>n+e.value,0)};
 }
 return {strategy:definition.result,entries};
}
