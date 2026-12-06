/* Shared tabletop inventory. Tool identity is independent of its definition.
   Pure model: no DOM, renderer, storage or global tool state dependencies. */
(function(root){'use strict';
const kinds=new Set(['card','dice','lot']);
function validate(table){
 if(!table||table.schema!==1||!Array.isArray(table.tools))throw Error('Invalid shared table');
 const ids=new Set();
 for(const t of table.tools){
  if(!t||typeof t.id!=='string'||!t.id.trim()||ids.has(t.id)||!kinds.has(t.kind)||typeof t.definitionId!=='string'||!t.definitionId.trim())throw Error('Invalid tool instance');
  ids.add(t.id);
 }
 if(table.tools.length? !ids.has(table.activeId):table.activeId!==null)throw Error('Invalid active tool');
 return true;
}
function create(){return {schema:1,activeId:null,tools:[]}}
function add(table,tool,{activate=true}={}){
 validate(table);
 const next=structuredClone(table);
 next.tools.push(structuredClone(tool));
 if(activate||next.activeId===null)next.activeId=tool.id;
 validate(next);return next;
}
function select(table,id){
 validate(table);
 if(!table.tools.some(t=>t.id===id))throw Error('Unknown tool instance');
 return {...structuredClone(table),activeId:id};
}
function update(table,id,state){
 validate(table);
 if(!table.tools.some(t=>t.id===id))throw Error('Unknown tool instance');
 return {...structuredClone(table),tools:table.tools.map(t=>t.id===id?{...structuredClone(t),state:structuredClone(state)}:structuredClone(t))};
}
function remove(table,id){
 validate(table);
 const index=table.tools.findIndex(t=>t.id===id);
 if(index<0)throw Error('Unknown tool instance');
 const next=structuredClone(table);
 next.tools.splice(index,1);
 if(next.activeId===id)next.activeId=next.tools[Math.min(index,next.tools.length-1)]?.id??null;
 validate(next);return next;
}
function active(table){validate(table);return structuredClone(table.tools.find(t=>t.id===table.activeId)??null)}
// Project the live adapters and parked cards to lightweight menu identities.
 // Never copy readings or physical poses during a presentation refresh.
function projectInventory({parkedCards=[],liveId='main-card',livePresent=true,deckId,activeToolId,dice=null,lotPresent=false,cardOrder=[]}){
 let table=create();
 const cards=parkedCards.filter(t=>t.id!==liveId).map(t=>({id:t.id,kind:t.kind,definitionId:t.definitionId}));
 if(livePresent)cards.push({id:liveId,kind:'card',definitionId:deckId});
 const byId=new Map(cards.map(t=>[t.id,t]));
 const order=[...new Set([...cardOrder,...parkedCards.map(t=>t.id),...cards.map(t=>t.id)])].filter(id=>byId.has(id));
 for(const id of order)table=add(table,byId.get(id),{activate:id===liveId});
 const diceActive=activeToolId.startsWith('dice:');
 if(dice||diceActive)table=add(table,{id:'main-dice',kind:'dice',definitionId:diceActive?activeToolId.slice(5):dice.mode},{activate:diceActive});
 const lotActive=activeToolId==='lot:draw';
 if(lotPresent||lotActive)table=add(table,{id:'main-lot',kind:'lot',definitionId:'draw'},{activate:lotActive});
 return table;
}
// Physical object identities are scoped to their instrument instance, never
// to the active adapter or a DOM index. Order runs from bottom to top.
function objectKey(instrumentId,kind,physicalId){
 const parts=[instrumentId,kind,physicalId];
 if(parts.some(p=>typeof p!=='string'||!p.trim()))throw Error('Invalid tabletop object identity');
 return JSON.stringify(parts);
}
function validateObjectOrder(order){
 if(!Array.isArray(order)||order.some(k=>typeof k!=='string'||!k.trim())||new Set(order).size!==order.length)throw Error('Invalid tabletop object order');
 return true;
}
function reconcileObjectOrder(order,present){
 validateObjectOrder(order);validateObjectOrder(present);
 const live=new Set(present),known=new Set(order);
 return [...order.filter(k=>live.has(k)),...present.filter(k=>!known.has(k))];
}
function raiseObject(order,key){
 validateObjectOrder(order);
 if(!order.includes(key))throw Error('Unknown tabletop object');
 return [...order.filter(k=>k!==key),key];
}
// Store only card-local settings; the cloth, altar, camera and global
// preferences remain owned by the tabletop. Keep this allowlist explicit.
const cardSettingKeys=Object.freeze(['deckId','pool','cardDesign','cardBackColor','cardSize','deckPosition','spread','spreadFigureOverride','reversals','initialOrder','presetSnap','dealSkipFirst','dealSkipSchedule','spreadDealOrders','deckAppearance','playingBackColor','playingOrientationMarks','cardLanguage','tableCardLanguage','pipBackground','blueprintNameSets']);
function cardWorkspace({settings,state,customIds,zoom,combined}){
 if(combined!==undefined&&combined!==null)return combinedCardWorkspace({settings,state,customIds,zoom,combined});
 if(!settings||typeof settings.deckId!=='string'||!Array.isArray(customIds)||!Number.isFinite(zoom)||zoom<=0)throw Error('Invalid card workspace');
 const reading=structuredClone(state);
 root.TabulaPhysicalIdentity.ensureSingle(reading);
 if(!root.TabulaStorage.validateReading(reading))throw Error('Invalid card reading');
 const localSettings=Object.fromEntries(cardSettingKeys.filter(key=>Object.hasOwn(settings,key)).map(key=>[key,structuredClone(settings[key])]));
 return {settings:localSettings,state:reading,customIds:structuredClone(customIds),zoom};
}
// Combined tools use the same card-local settings boundary as ordinary
// decks, but their inventory is validated against immutable source records.
// Kept opt-in until the live adapter supports duplicate catalogue faces.
function combinedCardWorkspace({settings,state,customIds=[],zoom,combined}){
 if(!settings||typeof settings.deckId!=='string'||!Array.isArray(customIds)||!Number.isFinite(zoom)||zoom<=0)throw Error('Invalid combined card workspace');
 if(!combined||combined.schema!==1||typeof combined.id!=='string'||!combined.id.trim()||settings.deckId!=='combined:'+combined.id||!Array.isArray(combined.sources))throw Error('Invalid combined source registry');
 const reading=structuredClone(state),registry=structuredClone(combined);
 // Geometry and per-list storage limits remain those of the current UI.
 if(reading?.kind&&reading.kind!=='card'||!root.TabulaStorage.validateReading(reading))throw Error('Invalid combined reading');
 // Runtime storage validates the actual reading directly. The diagnostic
 // bridge projects it into a second engine representation for tests only.
 // It is not required for saving or operating a live combined workspace.
 root.TabulaPhysicalIdentity.combinedInventory(reading,registry.sources);
 for(const source of registry.sources){
  const p=source.presentation;
  if(!p||typeof p.definitionId!=='string'||!p.definitionId.trim()||typeof p.backTone!=='string'||!p.backTone.trim()||typeof p.appearance!=='string'||!p.appearance.trim())throw Error('Invalid combined source presentation');
 }
 const localSettings=Object.fromEntries(cardSettingKeys.filter(key=>Object.hasOwn(settings,key)).map(key=>[key,structuredClone(settings[key])]));
 return {settings:localSettings,state:reading,customIds:structuredClone(customIds),zoom,combined:registry};
}
// A presentation adapter is selected by physical source, never by face ID.
// Ordinary workspaces retain the same single-adapter path.
function referencedCardDefinitions({liveId,livePresent,deckId,parkedCards=[]}){
 const ids=new Set();
 function collect(definitionId,combined){
  if(combined){for(const source of combined.sources)ids.add(source.original.definitionId);}
  else if(definitionId)ids.add(definitionId);
 }
 for(const tool of parkedCards){
  if(tool.id===liveId){if(livePresent&&tool.state?.combined&&tool.definitionId===deckId)collect(deckId,tool.state.combined);continue;}
  collect(tool.definitionId,tool.state?.combined);
 }
 if(livePresent&&deckId&&!deckId.startsWith('combined:'))ids.add(deckId);
 return ids;
}
function cardPresentationRouter(workspace,makeAdapter){
 if(!workspace?.settings||typeof makeAdapter!=='function')throw Error('Invalid presentation workspace');
 if(!workspace.combined)return makeAdapter(workspace.settings);
 const sources=new Map();
 for(const source of workspace.combined.sources){
  if(sources.has(source.id)||!source.original?.settings)throw Error('Invalid presentation source');
  sources.set(source.id,makeAdapter(source.original.settings));
 }
 const forSource=id=>{
  if(!sources.has(id))throw Error('Unknown card presentation source');
  return sources.get(id);
 };
 const forItem=item=>forSource(item?.sourceDeck);
 return {
  card:item=>forItem(item).card(item),
  appearance:item=>forItem(item).appearance(item),
  dimensions:(el,m,appearance,item)=>forItem(item).dimensions(el,m,appearance,item),
  mark:(card,appearance,item)=>forItem(item).mark(card,appearance,item),
  back:(el,source)=>forSource(source).back(el,source),
  backTone:source=>forSource(source).backTone(source),
  spread:workspace.settings.spread,
  crossShift:m=>sources.values().next().value.crossShift(m)
 };
}
// Reading records carry the original registry but never other tabletop tools.
function combinedReadingWorkspace(record){
 if(!record?.combined||!record.settings)throw Error('Missing combined reading registry');
 const state={deck:record.deck,placed:record.placed,removed:record.removed||[],tablePiles:record.tablePiles||[],dealCheckpoint:record.dealCheckpoint??null,selected:null,cutStage:null,completionShown:false};
 return combinedCardWorkspace({settings:record.settings,state,customIds:record.customIds||[],zoom:record.settings.cardSize||1,combined:record.combined});
}
function sameCombinedInventory(a,b){
 if(!a||!b||a.id!==b.id)return false;
 const keys=r=>r.sources.flatMap(s=>s.instances.map(c=>JSON.stringify([s.id,s.original?.definitionId,c.id,c.instanceId,c.originalInstanceId]))).sort();
 return JSON.stringify(keys(a))===JSON.stringify(keys(b));
}
function restoreCombinedCardWorkspace(saved,tableSettings){
 if(!saved?.combined)throw Error('Missing combined registry');
 return restoreCardWorkspace(saved,tableSettings);
}
// Inventory transitions are atomic. Require all cards in stock so no
// spread positions, pile geometry or partial reading is silently discarded.
function requireCollected(state){
 if(!Array.isArray(state.deck)||state.placed.length||(state.removed||[]).length||(state.tablePiles||[]).some(p=>p.cards.length))throw Error('Collect cards before combining or separating');
}
function combineCardTools(table,{toolIds,id,presentations}){
 validate(table);
 if(typeof id!=='string'||!id.trim()||table.tools.some(t=>t.id===id)||!Array.isArray(toolIds)||toolIds.length<2||new Set(toolIds).size!==toolIds.length)throw Error('Invalid combined tool');
 const originals=toolIds.map(key=>{
  const t=table.tools.find(t=>t.id===key);
  if(t?.kind!=='card'||!t.state||t.state.combined)throw Error('Select ordinary card tools');
  const saved=cardWorkspace(t.state);
  if(saved.settings.deckId!==t.definitionId)throw Error('Card definition mismatch');
  requireCollected(saved.state);
  const presentation=presentations?.[key];
  if(!presentation||presentation.definitionId!==t.definitionId)throw Error('Missing source presentation');
  return {tool:t,saved,presentation};
 });
 const sources=originals.map(({tool,saved,presentation})=>({
  id:tool.id,presentation:structuredClone(presentation),
  original:{definitionId:tool.definitionId,settings:saved.settings,customIds:saved.customIds,zoom:saved.zoom},
  instances:saved.state.deck.map(c=>({id:c.id,instanceId:JSON.stringify([tool.id,c.instanceId]),originalInstanceId:c.instanceId}))
 }));
 const total=originals.reduce((n,entry)=>n+entry.saved.state.deck.length,0);
 if(total>root.TabulaStorage.cardListLimit)throw Error('Combined stock exceeds '+root.TabulaStorage.cardListLimit+' cards');
 const deck=originals.flatMap(({tool,saved},i)=>saved.state.deck.map((c,j)=>({...c,instanceId:sources[i].instances[j].instanceId,sourceDeck:tool.id})));
 const base=originals[0].saved,definitionId='combined:'+id;
 const state=combinedCardWorkspace({settings:{...base.settings,deckId:definitionId},zoom:base.zoom,customIds:[],state:{deck,placed:[],removed:[],tablePiles:[]},combined:{schema:1,id,sources}});
 const next=structuredClone(table),selected=new Set(toolIds),first=next.tools.findIndex(t=>selected.has(t.id));
 next.tools=next.tools.filter(t=>!selected.has(t.id));
 next.tools.splice(first,0,{id,kind:'card',definitionId,state});
 if(selected.has(next.activeId))next.activeId=id;
 validate(next);return next;
}
function separateCardTool(table,id){
 validate(table);
 const tool=table.tools.find(t=>t.id===id);
 if(tool?.kind!=='card'||!tool.state?.combined)throw Error('Unknown combined tool');
 const saved=combinedCardWorkspace(tool.state);
 requireCollected(saved.state);
 const restored=saved.combined.sources.map(source=>{
  const original=source.original;
  if(!original||original.settings?.deckId!==original.definitionId)throw Error('Missing original tool settings');
  const ids=new Map(source.instances.map(c=>[c.instanceId,c.originalInstanceId]));
  const deck=saved.state.deck.filter(c=>c.sourceDeck===source.id).map(c=>{
   const instanceId=ids.get(c.instanceId);
   if(typeof instanceId!=='string'||!instanceId)throw Error('Missing original physical identity');
   const {sourceDeck,...rest}=c;
   return {...rest,instanceId};
  });
  const state=cardWorkspace({settings:original.settings,customIds:original.customIds,zoom:original.zoom,state:{deck,placed:[],removed:[],tablePiles:[]}});
  return {id:source.id,kind:'card',definitionId:original.definitionId,state};
 });
 const next=structuredClone(table),index=next.tools.findIndex(t=>t.id===id);
 next.tools.splice(index,1,...restored);
 if(next.activeId===id)next.activeId=restored[0].id;
 validate(next);return next;
}
function restoreCardWorkspace(saved,tableSettings){
 const copy=cardWorkspace(saved);
 const globalSettings=structuredClone(tableSettings);
 for(const key of cardSettingKeys)delete globalSettings[key];
 return {...copy,settings:{...globalSettings,...copy.settings}};
}
// Transition atomically in the model: save the outgoing card workspace,
// then either add a prepared new one or restore an existing instance.
function switchCard(table,outgoingId,outgoing,targetId,tableSettings,prepared=null){
 validate(table);
 const prior=table.tools.find(t=>t.id===outgoingId);
 if(prior?.kind!=='card')throw Error('Invalid outgoing card instance');
 const saved=cardWorkspace(outgoing);
 if(saved.settings.deckId!==prior.definitionId)throw Error('Card definition mismatch');
 let next=update(table,outgoingId,saved);
 let target=next.tools.find(t=>t.id===targetId);
 if(!target){
  if(!prepared)throw Error('Missing new card workspace');
  const state=cardWorkspace(prepared);
  next=add(next,{id:targetId,kind:'card',definitionId:state.settings.deckId,state},{activate:false});
  target=next.tools.find(t=>t.id===targetId);
 }
 if(target.kind!=='card'||target.state?.settings?.deckId!==target.definitionId)throw Error('Invalid target card workspace');
 const workspace=restoreCardWorkspace(target.state,tableSettings);
 return {table:select(next,targetId),workspace};
}
// Find a free stock rectangle, preferring the lower edge of the cloth.
// Coordinates are unscaled surface pixels; existing objects never move.
function stockPosition({width,height,cardWidth,cardHeight,occupied=[],inset=18,gap=12}){
 const maxX=Math.max(inset,width-cardWidth-inset),maxY=Math.max(inset,height-cardHeight-inset);
 const xs=new Set([inset,maxX]),ys=new Set([maxY,inset]);
 for(const r of occupied){
  xs.add(Math.max(inset,Math.min(maxX,r.x+r.w+gap)));
  ys.add(Math.max(inset,Math.min(maxY,r.y-cardHeight-gap)));
 }
 for(let x=inset;x<=maxX;x+=cardWidth+gap)xs.add(x);
 for(let y=maxY;y>=inset;y-=cardHeight+gap)ys.add(y);
 let best={x:inset,y:maxY},cost=Infinity;
 for(const y of [...ys].sort((a,b)=>b-a))for(const x of [...xs].sort((a,b)=>a-b)){
  const overlap=occupied.reduce((sum,r)=>sum+Math.max(0,Math.min(x+cardWidth+gap,r.x+r.w+gap)-Math.max(x,r.x))*Math.max(0,Math.min(y+cardHeight+gap,r.y+r.h+gap)-Math.max(y,r.y)),0);
  if(overlap===0)return {x:100*x/width,y:100*y/height};
  if(overlap<cost){best={x,y};cost=overlap}
 }
 return {x:100*best.x/width,y:100*best.y/height};
}
root.TabulaSharedTable=Object.freeze({create,validate,add,select,update,remove,active,projectInventory,objectKey,validateObjectOrder,reconcileObjectOrder,raiseObject,cardWorkspace,restoreCardWorkspace,combinedCardWorkspace,combinedReadingWorkspace,sameCombinedInventory,restoreCombinedCardWorkspace,referencedCardDefinitions,cardPresentationRouter,combineCardTools,separateCardTool,cardSettingKeys,switchCard,stockPosition});
})(globalThis);
