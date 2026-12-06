/* TABULA — portable instrument set library, independent of tabletop rendering. */
(function(root){'use strict';
const KEY='tabula_instrument_sets_v1',FORMAT='tabula-instrument-set';
const D=root.TabulaInstrumentData,I=root.TabulaContentIdentity;
function vesselAppearance(v,base={style:'wood',name:'魔術堂',right:'',suffix:'御籤筒'}){
 const str=(k,max)=>typeof v?.[k]==='string'?Array.from(v[k].trim()).slice(0,max).join(''):base[k];
 return {style:['wood','lacquer'].includes(v?.style)?v.style:base.style,name:str('name',24),right:str('right',32),suffix:str('suffix',8)};
}
function normalize(v){
 if(!v||!Object.hasOwn(D.profiles,v.type)||typeof v.name!=='string'||!v.name.trim()||v.name.length>120||!Array.isArray(v.items)||!v.items.length||v.items.length>400)throw Error('占具セットの構造が不正です。');
 const ids=new Set();
 const items=v.items.map(item=>{
  if(!item||typeof item.id!=='string'||!item.id||item.id.length>120||ids.has(item.id))throw Error('個体IDが不正または重複しています。');ids.add(item.id);
  const info=D.information(item,item);
  if(Object.values(info).some(x=>typeof x==='string'&&x.length>100000))throw Error('情報項目が長すぎます。');
  return {id:item.id,...info};
 });
 const identity=I.identity(v.identity);
 return {identity,type:v.type,name:v.name.trim(),...(v.type==='lot'&&typeof v.catalogueRef==='string'&&v.catalogueRef.startsWith('deck:')?{catalogueRef:v.catalogueRef.slice(0,200)}:{}),...((v.type==='lot'||v.vessel)?{vessel:vesselAppearance(v.vessel)}:{}),source:'',...D.setMetadata(v),items};
}
// A deterministic identity for a deck viewed through the vessel adapter.
function projectionId(value){
 const h=[2166136261,2246822519,3266489917,668265263];
 for(const ch of String(value)){for(let i=0;i<4;i++)h[i]=Math.imul(h[i]^ch.codePointAt(0),16777619+i*2)>>>0}
 const x=h.map(n=>n.toString(16).padStart(8,'0')).join('');
 return x.slice(0,8)+'-'+x.slice(8,12)+'-4'+x.slice(13,16)+'-8'+x.slice(17,20)+'-'+x.slice(20);
}
function vesselProjection(c){
 const items=c.items.map((item,i)=>({...item,number:i+1}));
 return normalize({type:'lot',catalogueRef:c.ref,name:c.name+'（御籤）',identity:{id:projectionId(c.ref),creator:{id:'1f080fa5-5fa3-4c7d-8e3a-050c67d3f830',name:'TABULA',website:''},revision:1,revisionId:projectionId(JSON.stringify([items,D.setMetadata(c),c.vessel]))},...D.setMetadata(c),vessel:c.vessel||{style:'lacquer',name:'魔術堂',suffix:'御籤筒',right:''},instructions:c.instructions||'籤筒を振り、番号に対応するカードを開示する。',items});
}
function library(rows){if(!Array.isArray(rows)||rows.length>100)throw Error('占具ライブラリが不正です。');const out=rows.map(normalize);if(new Set(out.map(v=>I.key(v.identity))).size!==out.length)throw Error('占具IDが重複しています。');return out}
function standardSets(){return root.TabulaStandardInstrumentSets.map(normalize)}
function allSets(storage,registered=read(storage)){return [...standardSets(),...registered]}
function read(storage){return library(JSON.parse(storage.getItem(KEY)||'[]'))}
function write(storage,rows){storage.setItem(KEY,JSON.stringify(library(rows)))}
function portable(set){return {format:FORMAT,version:1,set:normalize(set)}}
function parse(v){if(v?.format!==FORMAT||v.version!==1)throw Error('占具セットJSONを選択してください。');return normalize(v.set)}
// Compact persisted projection; the physical engine owns transitions.
// Stable instance IDs are independent of display order and arbitrary item IDs.
const STOCK='stock:pool',TABLE='main',RESULT='pile:drawn';
function positionsFor(state,rows=state?.positions??[]){
 if(!Array.isArray(rows))throw Error('Invalid object positions');
 const seen=new Set(),drawn=new Set(state?.drawn||[]);
 return rows.map(row=>{
  if(!row||!drawn.has(row.id)||seen.has(row.id)||![row.x,row.y].every(Number.isFinite)||row.x<0||row.x>100||row.y<0||row.y>100)throw Error('Invalid object position');
  if(row.angle!==undefined&&!Number.isFinite(row.angle))throw Error('Invalid object angle');seen.add(row.id);return {id:row.id,x:row.x,y:row.y,angle:row.angle??0};
 });
}
function bundlesFor(state,rows=state?.bundles??[],positions=positionsFor(state)){
 if(!Array.isArray(rows))throw Error('Invalid bundles');
 const seen=new Set(positions.map(p=>p.id)),ids=new Set(),drawn=new Set(state?.drawn||[]);
 return rows.map(row=>{
  if(!row||typeof row.id!=='string'||!/^b[1-9][0-9]*$/.test(row.id)||ids.has(row.id)||!Array.isArray(row.items)||row.items.length<2||![row.x,row.y,row.angle??0].every(Number.isFinite)||row.x<0||row.x>100||row.y<0||row.y>100)throw Error('Invalid bundle');
  ids.add(row.id);
  for(const id of row.items){if(!drawn.has(id)||seen.has(id))throw Error('Duplicate bundle membership');seen.add(id)}
  return {id:row.id,items:row.items.slice(),x:row.x,y:row.y,angle:row.angle??0,fan:root.TabulaObjectEngine.fanVector(row.fan?.dx??0,row.fan?.dy??0)};
 });
}
function physical(state,opened=[]){
 const E=root.TabulaObjectEngine,items=state.set.items,ids=items.map(x=>x.id);
 root.TabulaPool.partition(ids,[state.remaining,state.drawn]);
 const byId=new Map(ids.map((id,i)=>[id,'pool:'+i]));
 let w=E.create({decks:[{id:'pool',cardIds:ids}],tables:[{id:TABLE,slots:[]}]});
 w=E.addPile(w,{id:'drawn',tableId:TABLE,x:50,y:50});
 w=E.reorder(w,STOCK,[...state.remaining,...state.drawn].map(id=>byId.get(id)));
 if(state.drawn.length)w=E.move(w,{from:STOCK,to:RESULT,count:state.drawn.length,fromEnd:'bottom',toEnd:'bottom'});
 if(opened.length){if(opened.some(id=>!state.drawn.includes(id)))throw Error('Invalid opened object');w=E.flipMany(w,opened.map(id=>byId.get(id)),true)}
 for(const row of positionsFor(state)){
  const instanceId=byId.get(row.id);
  w=E.placeObject(w,{instanceId,from:RESULT,id:'object:'+instanceId,tableId:TABLE,x:row.x,y:row.y,angle:row.angle});
 }
 for(const row of bundlesFor(state)){
  w=E.addPile(w,{id:'bundle:'+row.id,tableId:TABLE,x:row.x,y:row.y,angle:row.angle});
  w=E.setFan(w,'pile:bundle:'+row.id,row.fan);
  for(const id of row.items){
   const instanceId=byId.get(id),temp='object:'+instanceId;
   w=E.placeObject(w,{instanceId,from:RESULT,id:temp,tableId:TABLE,x:row.x,y:row.y});
   w=E.move(w,{from:'pile:'+temp,to:'pile:bundle:'+row.id,toEnd:'bottom'});
   w=E.removeEmptyPile(w,temp);
  }
 }
 return w;
}
function project(set,w,order=[]){
 const remaining=w.containers[STOCK].cards.map(id=>w.cards[id].cardId);
 const drawn=new Set(Object.values(w.containers).filter(c=>c.kind==='pile').flatMap(c=>c.cards).map(id=>w.cards[id].cardId));
 const sequence=[...order.filter(id=>drawn.has(id)),...w.containers[RESULT].cards.map(id=>w.cards[id].cardId).filter(id=>!order.includes(id))];
 const positions=sequence.flatMap(id=>{const instance=Object.values(w.cards).find(c=>c.cardId===id),location=w.containers['pile:object:'+instance.instanceId];return location?[{id,x:location.x,y:location.y,angle:location.angle??0}]:[]});
 const bundles=Object.values(w.containers).filter(c=>c.id.startsWith('pile:bundle:')&&c.cards.length>=2).map(c=>({id:c.id.slice('pile:bundle:'.length),items:c.cards.map(id=>w.cards[id].cardId),x:c.x,y:c.y,angle:c.angle??0,fan:root.TabulaObjectEngine.fanVector(c.fan?.dx??0,c.fan?.dy??0)}));
 return {set,remaining,drawn:sequence,positions,bundles};
}
function session(set){const def=normalize(set);return project(def,physical({set:def,remaining:def.items.map(x=>x.id),drawn:[]}))}
function take(state,count=1,random=Math.random){return project(state.set,root.TabulaObjectEngine.extract(physical(state),{from:STOCK,to:RESULT,count,random}),state.drawn)}
const DEAL_ORIGIN=Object.freeze({x:50,y:50,angle:0});
function atOrigin(p,origin){return Math.abs(p.x-origin.x)<.001&&Math.abs(p.y-origin.y)<.001}
function placePending(state,origin=DEAL_ORIGIN){
 const pending=state.drawn.filter(id=>!state.positions?.some(p=>p.id===id)&&!state.bundles?.some(b=>b.items.includes(id)));
 if(!pending.length)return state;
 let next=state;
 // Older grid-only readings are migrated without losing extraction order or opened IDs.
 let target=(next.bundles||[]).find(p=>atOrigin(p,origin));
 let ref=target?{kind:'bundle',id:target.id}:null;
 if(!ref){target=(next.positions||[]).find(p=>atOrigin(p,origin));if(target)ref={kind:'object',id:target.id}}
 for(const id of pending){
  if(!ref){next=moveObject(next,id,origin);ref={kind:'object',id};continue}
  const result=stackObjects(next,{kind:'object',id},ref,origin);next=result.state;ref={kind:'bundle',id:result.id};
 }
 return next;
}
function deal(state,count=1,random=Math.random,origin=DEAL_ORIGIN){return placePending(take(state,count,random),origin)}
function openItems(state,opened,ids,faceUp=true){const w=physical(state,opened),map=new Map(Object.values(w.cards).map(c=>[c.cardId,c.instanceId]));if(ids.some(id=>!state.drawn.includes(id)))throw Error('Object not drawn');const next=root.TabulaObjectEngine.flipMany(w,[...new Set(ids)].map(id=>map.get(id)),faceUp);return state.drawn.filter(id=>next.cards[map.get(id)].faceUp)}
function returnItems(state){
 const E=root.TabulaObjectEngine,w=physical(state);
 // Collection follows original extraction order, regardless of spatial movement.
 const locations=Object.values(w.containers).filter(c=>c.kind==='pile').map(c=>c.id);
 let next=E.collect(w,{from:locations,to:STOCK,toEnd:'bottom'});
 const byId=new Map(Object.values(next.cards).map(c=>[c.cardId,c.instanceId]));
 next=E.reorder(next,STOCK,[...state.remaining,...state.drawn].map(id=>byId.get(id)));
 return project(state.set,next);
}
function moveObject(state,id,point){
 if(!state.drawn.includes(id)||state.bundles?.some(b=>b.items.includes(id)))throw Error('Object not individually placed');
 const {x,y}=point,angle=point.angle??state.positions?.find(p=>p.id===id)?.angle??0;positionsFor(state,[{id,x,y,angle}]);
 const E=root.TabulaObjectEngine,w=physical(state),instance=Object.values(w.cards).find(c=>c.cardId===id),key='object:'+instance.instanceId;
 const next=w.containers['pile:'+key]?E.relocate(w,'pile:'+key,{x,y,angle}):E.placeObject(w,{instanceId:instance.instanceId,from:RESULT,id:key,tableId:TABLE,x,y,angle});
 return project(state.set,next,state.drawn);
}
// The default grid is the implicit origin. Returning objects to it removes
// explicit free containers via the same engine transfer/collection operations.
function restorePositions(state){
 const E=root.TabulaObjectEngine,w=physical(state);
 const locations=Object.keys(w.containers).filter(id=>id.startsWith('pile:object:')||id.startsWith('pile:bundle:'));
 if(!locations.length)return project(state.set,w,state.drawn);
 let next=E.collect(w,{from:locations,to:RESULT,toEnd:'bottom'});
 const byId=new Map(Object.values(next.cards).map(c=>[c.cardId,c.instanceId]));
 next=E.reorder(next,RESULT,state.drawn.map(id=>byId.get(id)));
 for(const id of locations)next=E.removeEmptyPile(next,id.slice(5));
 return project(state.set,next,state.drawn);
}
function nextBundleId(state){const ids=new Set((state.bundles||[]).map(b=>b.id));let n=1;while(ids.has('b'+n))n++;return 'b'+n}
function objectKey(w,id){const c=Object.values(w.cards).find(c=>c.cardId===id);if(!c)throw Error('Unknown object');return 'object:'+c.instanceId}
function moveBundle(state,id,point){
 const row=(state.bundles||[]).find(b=>b.id===id);if(!row)throw Error('Unknown bundle');
 const pose={...row,x:point.x,y:point.y,angle:point.angle??row.angle};
 bundlesFor(state,[pose],[]);
 return project(state.set,root.TabulaObjectEngine.relocate(physical(state),'pile:bundle:'+id,pose),state.drawn);
}
function setBundleFan(state,id,dx,dy){
 const E=root.TabulaObjectEngine;
 return project(state.set,E.setFan(physical(state),'pile:bundle:'+id,E.fanVector(dx,dy)),state.drawn);
}
function stackObjects(state,source,target,targetPose){
 const E=root.TabulaObjectEngine;
 let w=physical(state);
 function resolve(ref,pose){
  if(ref.kind==='bundle'){
   const k='pile:bundle:'+ref.id;if(!w.containers[k])throw Error('Unknown bundle');return k;
  }
  if(ref.kind!=='object'||!state.drawn.includes(ref.id)||state.bundles?.some(b=>b.items.includes(ref.id)))throw Error('Unknown loose object');
  const key=objectKey(w,ref.id),k='pile:'+key;
  if(!w.containers[k]){
   if(!pose)throw Error('Missing position');
   positionsFor(state,[{id:ref.id,x:pose.x,y:pose.y,angle:pose.angle??0}]);
   w=E.placeObject(w,{instanceId:key.slice(7),from:RESULT,id:key,tableId:TABLE,x:pose.x,y:pose.y,angle:pose.angle??0});
  }
  return k;
 }
 // The destination always supplies a concrete pose, including an existing bundle.
 const dest=resolve(target,targetPose),pose=w.containers[dest];
 const src=resolve(source,pose);
 if(dest===src)throw Error('Same location');
 const id=target.kind==='bundle'?target.id:nextBundleId(state);
 let to=dest;
 if(target.kind==='object'){
  w=E.addPile(w,{id:'bundle:'+id,tableId:TABLE,x:pose.x,y:pose.y,angle:pose.angle??0});
  to='pile:bundle:'+id;w=E.stackLocations(w,{from:dest,to});w=E.removeEmptyPile(w,dest.slice(5));
 }
 w=E.stackLocations(w,{from:src,to});
 w=E.removeEmptyPile(w,src.slice(5));
 return {state:project(state.set,w,state.drawn),id};
}
function withdrawBundle(state,id,point,count=1){
 const E=root.TabulaObjectEngine,row=(state.bundles||[]).find(b=>b.id===id);if(!row)throw Error('Unknown bundle');
 if(!Number.isInteger(count)||count<1||count>row.items.length)throw Error('Invalid withdrawal count');
 const top=row.items[0],angle=point.angle??row.angle;
 positionsFor(state,[{id:top,x:point.x,y:point.y,angle}]);
 let w=physical(state),from='pile:bundle:'+id;
 if(count===row.items.length){
  return {state:moveBundle(state,id,{x:point.x,y:point.y,angle}),id,kind:'bundle'};
 }
 const childId=count===1?top:nextBundleId(state),kind=count===1?'object':'bundle';
 const key=kind==='object'?objectKey(w,top):'bundle:'+childId;
 w=E.splitLocation(w,{from,id:key,count,x:point.x,y:point.y,angle});
 if(kind==='bundle')w=E.setFan(w,'pile:'+key,row.fan);
 const rest=w.containers[from];
 if(rest.cards.length===1){
  const last=w.cards[rest.cards[0]].cardId;
  w=E.splitLocation(w,{from,id:objectKey(w,last),count:1,x:row.x,y:row.y,angle:row.angle});
  w=E.removeEmptyPile(w,from.slice(5));
 }
 return {state:project(state.set,w,state.drawn),id:childId,kind};
}
const LOT_KEY='tabula_lot_workspace_v1';
// Supply positions are normalized tabletop coordinates, independent of viewport.
function supplyPosition(value,fallback={x:15,y:80}){
 const p=value&&Number.isFinite(value.x)&&Number.isFinite(value.y)?value:fallback;
 return {x:Math.max(0,Math.min(100,p.x)),y:Math.max(0,Math.min(100,p.y))};
}
function lotSnapshot(v){
 if(!v||v.version!==1||typeof v.active!=='boolean'||!Number.isInteger(v.count)||v.count<1||v.count>400)throw Error('籤の卓の設定が不正です。');
 const state=v.state==null?null:{set:normalize(v.state.set),remaining:v.state.remaining,drawn:v.state.drawn};
 if(state){const ids=new Set(state.set.items.map(x=>x.id));if(state.set.type!=='lot'||!Array.isArray(state.remaining)||!Array.isArray(state.drawn))throw Error('籤の抽出記録が不正です。');
 root.TabulaPool.partition([...ids],[state.remaining,state.drawn]);state.positions=positionsFor(state,v.state.positions??[]);state.bundles=bundlesFor(state,v.state.bundles??[],state.positions);}
 const opened=v.opened;if(!Array.isArray(opened)||new Set(opened).size!==opened.length||opened.some(id=>!state?.drawn.includes(id)))throw Error('籤の開封記録が不正です。');
 return {version:1,active:v.active,present:!!state&&(v.active||v.present===true),openMode:v.openMode==='normal'?'normal':'revelation',supplyPosition:v.supplyPosition==null?null:supplyPosition(v.supplyPosition),paperScale:Number.isFinite(v.paperScale)?Math.max(.8,Math.min(2.3,v.paperScale)):1,count:v.count,state,opened:opened.slice()};
}
function readLot(storage){const raw=storage.getItem(LOT_KEY);return raw?lotSnapshot(JSON.parse(raw)):null}
root.TabulaInstrumentStore=Object.freeze({KEY,supplyPosition,vesselAppearance,vesselProjection,normalize,library,standardSets,allSets,read,write,portable,parse,session,take,deal,placePending,DEAL_ORIGIN,openItems,returnItems,moveObject,restorePositions,moveBundle,setBundleFan,stackObjects,withdrawBundle,LOT_KEY,lotSnapshot,readLot});
})(globalThis);
