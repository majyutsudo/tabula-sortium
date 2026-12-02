/* TABULA — common symbolic information, independent of physical form.
   Optional fields are never inferred from meanings or from orientation.
   Legacy body/source records remain readable. No runtime state is stored here. */
(function(root){'use strict';
const fields=Object.freeze([
 ['number','番号'],['name','名称'],['group','分類'],['symbol','記号'],['value','数値'],['image','画像'],
 ['fortune','吉凶'],['body','本文'],['translation','現代語訳'],['interpretation','解釈例'],['keywords','キーワード'],['upright','正位置の解説'],['reversed','逆位置の解説'],['note','注記'],['source','出典']
].map(([id,label])=>Object.freeze({id,label})));
const textKeys=['fortune','body','translation','interpretation','keywords','upright','reversed','note','source'];
const profiles=Object.freeze({
 card:Object.freeze({fields:Object.freeze(['number','name','group','symbol','image','body','source']),operations:Object.freeze(['mix','draw','select','place','turn','rotate','collect','inspect'])}),
 dice:Object.freeze({fields:Object.freeze(['number','name','group','symbol','value','body','keywords','source']),operations:Object.freeze(['mix','cast','collect','inspect'])}),
 rune:Object.freeze({fields:Object.freeze(['number','name','symbol','image','body','keywords','upright','reversed','source']),operations:Object.freeze(['mix','draw','select','place','cast','turn','rotate','collect','inspect'])}),
 lot:Object.freeze({fields:Object.freeze(['number','fortune','body','source']),operations:Object.freeze(['mix','draw','collect','inspect'])})
});
function textRecord(input){
 const r=typeof input==='string'?{body:input}:input||{};
 const out={body:typeof r.body==='string'?r.body:'',source:typeof r.source==='string'?r.source:''};
 for(const k of textKeys)if(k!=='body'&&k!=='source'&&typeof r[k]==='string'&&r[k].trim())out[k]=r[k];
 return out;
}
function information(input={},extra={}){
 const out={...textRecord(extra)};
 for(const k of ['number','name','group','symbol','value','image']){
  const v=input[k];if(typeof v==='string'||typeof v==='number'&&Number.isFinite(v))out[k]=v;
 }
 return out;
}
function cardInfo(card,record){return information(card,record)}
function dieFaceInfo(die,value){const face=die.faces?.[value-1]||{};return information({number:value,value,name:face.name??String(value),symbol:face.glyph??String(value),group:die.label},face)}
function visibleFields(type,record={},enabled=[]){
 const ids=new Set([...(profiles[type]?.fields||[]),...enabled]);
 return fields.filter(f=>ids.has(f.id)||Object.hasOwn(record,f.id)&&record[f.id]!==''&&record[f.id]!=null);
}
// Individual information editor: storage adapters choose which structural fields
// they own; all symbolic text fields have the same definition and controls.
const textFields=Object.freeze(fields.filter(f=>textKeys.includes(f.id)));
function itemEditor(host,{record={},primary=[],only=null,onChange=()=>{}}={}){
 host.replaceChildren();const chosen=only?fields.filter(f=>only.includes(f.id)):fields;
 const main=new Set(primary),more=document.createElement('details'),summary=document.createElement('summary');summary.textContent='追加の情報項目';more.append(summary);const controls=new Map();
 const multiline=new Set(['body','translation','interpretation','keywords','upright','reversed','note']);
 for(const f of chosen){
  const label=document.createElement('label');label.className='field';label.textContent=f.label;
  const input=document.createElement(multiline.has(f.id)?'textarea':'input');
  if(input.tagName==='TEXTAREA')input.rows=f.id==='body'?6:3;
  input.maxLength=100000;input.value=record[f.id]??'';
  input.oninput=()=>onChange(f.id,input.value);
  label.append(input);(main.has(f.id)?host:more).append(label);controls.set(f.id,input);
 }
 if(more.childElementCount>1){host.append(more);more.open=chosen.some(f=>!main.has(f.id)&&record[f.id]!=null&&record[f.id]!=='')}
 return {read(){return Object.fromEntries([...controls].map(([id,input])=>[id,input.value]))},fill(next={}){for(const [id,input] of controls)input.value=next[id]??'';more.open=chosen.some(f=>!main.has(f.id)&&next[f.id]!=null&&next[f.id]!=='')}};
}
// Set-level metadata is independent of the presentation and extraction method.
const setFields=Object.freeze([['description','由来・解説'],['instructions','使用方法'],['source','出典'],['note','資料注記'],['vesselDescription','籤筒の解説'],['bagDescription','抽出袋の解説'],['stockDescription','山札の解説'],['castDescription','投擲の解説']].map(([id,label])=>Object.freeze({id,label})));
function extractionMethods(type,input={}){
 if(type==='card')return input.alternateExtraction===true?['stock','vessel']:['stock'];
 if(type==='lot')return input.alternateExtraction===true?['vessel','stock']:['vessel'];
 if(type==='rune')return ['stock','bag'];
 if(type==='dice')return ['cast'];
 return [];
}
function setMetadata(input={}){return {...Object.fromEntries(setFields.filter(f=>typeof input[f.id]==='string'&&input[f.id].trim()).map(f=>[f.id,input[f.id].trim().slice(0,10000)])),...(input.alternateExtraction===true?{alternateExtraction:true}:{})}}
function metadataEditor(host,read,changed=()=>{},omit=[]){
 host.replaceChildren();const fields=setFields.filter(f=>!omit.includes(f.id));const controls=new Map();
 for(const f of fields){const label=document.createElement('label');label.className='field';label.textContent=f.label;const input=document.createElement('textarea');input.rows=f.id==='source'?2:3;input.maxLength=10000;input.value=read()?.[f.id]||'';input.oninput=()=>{const target=read();if(target)target[f.id]=input.value;changed()};label.append(input);host.append(label);controls.set(f.id,input)}
 const alternate=document.createElement('input');alternate.type='checkbox';alternate.checked=read()?.alternateExtraction===true;const choice=document.createElement('label');choice.className='choice';choice.append(alternate,document.createTextNode('別の抽出方法でも使用する（山札・籤筒）'));if(!omit.includes('alternateExtraction'))host.prepend(choice);else alternate.checked=false;alternate.onchange=()=>{const target=read();if(target)target.alternateExtraction=alternate.checked;changed()};
 return {refresh(){for(const [id,input] of controls)input.value=read()?.[id]||'';alternate.checked=!omit.includes('alternateExtraction')&&read()?.alternateExtraction===true},read(){return {...Object.fromEntries([...controls].map(([id,input])=>[id,input.value])),alternateExtraction:alternate.checked}}};
}
function metadataDetails(anchor,read,changed=()=>{},omit=[]){
 const host=document.createElement('details'),summary=document.createElement('summary'),fields=document.createElement('div');
 summary.textContent='共通情報項目';host.append(summary,fields);anchor.after(host);
 return metadataEditor(fields,read,changed,omit);
}
// Read-only catalogue adapters: content identity and extraction mode are independent.
const providers=new Map();
function registerCatalogue(kind,provider){if(typeof provider!=='function'||providers.has(kind))throw Error('Invalid catalogue provider');providers.set(kind,provider)}
function catalogues(){return [...providers].flatMap(([kind,provider])=>provider().map(set=>({...set,kind,ref:kind+':'+set.id})))}
function catalogue(ref){return catalogues().find(set=>set.ref===ref)||null}
const draw=(...args)=>root.TabulaPool.draw(...args);
root.TabulaInstrumentData=Object.freeze({fields,profiles,textFields,itemEditor,setFields,setMetadata,extractionMethods,metadataEditor,metadataDetails,textRecord,information,cardInfo,dieFaceInfo,visibleFields,registerCatalogue,catalogues,catalogue,draw});
})(globalThis);
