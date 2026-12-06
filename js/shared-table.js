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
function projectInventory({parkedCards=[],liveId='main-card',livePresent=true,deckId,activeToolId,dice=null,lotPresent=false}){
 let table=create();
 for(const t of parkedCards)if(t.id!==liveId)table=add(table,{id:t.id,kind:t.kind,definitionId:t.definitionId},{activate:false});
 if(livePresent)table=add(table,{id:liveId,kind:'card',definitionId:deckId});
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
function cardWorkspace({settings,state,customIds,zoom}){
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
 if(!combined||combined.schema!==1||typeof combined.id!=='string'||!combined.id.trim()||!Array.isArray(combined.sources))throw Error('Invalid combined source registry');
 const reading=structuredClone(state),registry=structuredClone(combined);
 // Geometry and per-list storage limits remain those of the current UI.
 if(reading?.kind&&reading.kind!=='card'||!root.TabulaStorage.validateReading(reading))throw Error('Invalid combined reading');
 const slots=Array.from({length:80},(_,i)=>({id:String(i),x:50,y:50}));
 const {engine}=root.TabulaCardBridge.combinedStable(reading,slots,{id:registry.id,sources:registry.sources});
 const checkpoint=reading.dealCheckpoint||[],seen=new Set();
 for(const c of checkpoint){
  const actual=engine.cards[c.instanceId];
  if(!Object.hasOwn(engine.cards,c.instanceId)||actual.cardId!==c.id||actual.deckId!==c.sourceDeck||seen.has(c.instanceId))throw Error('Invalid combined checkpoint');
  seen.add(c.instanceId);
 }
 const localSettings=Object.fromEntries(cardSettingKeys.filter(key=>Object.hasOwn(settings,key)).map(key=>[key,structuredClone(settings[key])]));
 return {settings:localSettings,state:reading,customIds:structuredClone(customIds),zoom,combined:registry};
}
function restoreCombinedCardWorkspace(saved,tableSettings){
 const copy=combinedCardWorkspace(saved),globalSettings=structuredClone(tableSettings);
 for(const key of cardSettingKeys)delete globalSettings[key];
 return {...copy,settings:{...globalSettings,...copy.settings}};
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
root.TabulaSharedTable=Object.freeze({create,validate,add,select,update,remove,active,projectInventory,objectKey,validateObjectOrder,reconcileObjectOrder,raiseObject,cardWorkspace,restoreCardWorkspace,combinedCardWorkspace,restoreCombinedCardWorkspace,cardSettingKeys,switchCard,stockPosition});
})(globalThis);
