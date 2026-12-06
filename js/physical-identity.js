/* TABULA SORTIUM — stable identity compatibility layer for legacy card state.
   Keeps physical instanceId independent of position/order, without replacing
   the live UI's state model. Existing one-copy-per-face deck contract only. */
(function(root){'use strict';
function fail(msg){throw Error('Physical identity: '+msg)}
function preserveCard(c){
 if(!c||typeof c.id!=='string'||!c.id)fail('invalid card');
 const result={id:c.id,reversed:!!c.reversed,instanceId:c.instanceId||'A:'+c.id};
 if(c.sourceDeck)result.sourceDeck=c.sourceDeck;
 return result;
}
function allPhysical(state){return [...state.deck,...state.placed,...(state.removed||[]),...(state.tablePiles||[]).flatMap(p=>p.cards||[])]}
function ensureSingle(state){
 if(!state||!Array.isArray(state.deck)||!Array.isArray(state.placed)||!Array.isArray(state.removed??[])||!Array.isArray(state.tablePiles??[])||!(state.tablePiles||[]).every(p=>p&&Array.isArray(p.cards)))fail('invalid state');
 const seen=new Set(),faces=new Set();
 for(const c of allPhysical(state)){
  if(!c||typeof c.id!=='string'||!c.id||faces.has(c.id))fail('duplicate or invalid face in single deck');
  faces.add(c.id);
  const physical=c.instanceId||'A:'+c.id;
  if(seen.has(physical))fail('duplicate physical card');
  seen.add(physical);c.instanceId=physical;
 }
 if(Array.isArray(state.dealCheckpoint)){
  const byFace=new Map(allPhysical(state).map(c=>[c.id,c.instanceId]));
  for(const c of state.dealCheckpoint){
   if(!c||!byFace.has(c.id))fail('invalid checkpoint card');
   c.instanceId=byFace.get(c.id);
  }
 }
 return state;
}
// Plan recovery without mutating the live state. Checkpoints define order, not inventory.
// The registry, not the current stock or a catalogue face, defines the
// physical inventory of a combined reading. Never regenerate missing IDs.
function combinedInventory(state,sources){
 if(!state||!Array.isArray(state.deck)||!Array.isArray(state.placed)||!Array.isArray(state.removed??[])||!Array.isArray(state.tablePiles??[])||!(state.tablePiles||[]).every(p=>p&&Array.isArray(p.cards))||!Array.isArray(sources)||sources.length<2)fail('invalid combined state');
 const registry=new Map(),sourceIds=new Set();
 for(const source of sources){
  if(!source||typeof source.id!=='string'||!source.id||sourceIds.has(source.id)||!Array.isArray(source.instances))fail('invalid source registry');
  sourceIds.add(source.id);
  for(const c of source.instances){
   if(!c||typeof c.id!=='string'||!c.id||typeof c.instanceId!=='string'||!c.instanceId||registry.has(c.instanceId))fail('invalid registered card');
   registry.set(c.instanceId,{id:c.id,sourceDeck:source.id});
  }
 }
 const seen=new Set();
 const check=(c,keys)=>{
  const expected=registry.get(c?.instanceId);
  if(!expected||expected.id!==c.id||expected.sourceDeck!==c.sourceDeck||keys.has(c.instanceId))fail('invalid combined membership');
  keys.add(c.instanceId);
 };
 for(const c of allPhysical(state))check(c,seen);
 if(seen.size!==registry.size)fail('missing combined card');
 if(state.dealCheckpoint!=null){
  if(!Array.isArray(state.dealCheckpoint))fail('invalid combined checkpoint');
  const checkpoint=new Set();
  for(const c of state.dealCheckpoint)check(c,checkpoint);
 }
 return registry;
}
function recoveredStock(state,{checkpoint=false,sources=null}={}){
 if(sources!==null)combinedInventory(state,sources);
 const live=allPhysical(state).map(preserveCard),key=c=>c.instanceId;
 const ids=live.map(key),P=root.TabulaPool;
 P.partition(ids,[ids]);
 if(sources===null&&new Set(live.map(c=>c.id)).size!==live.length)fail('duplicate face');
 const stock=state.deck.map(preserveCard),placed=state.placed.map(preserveCard),removed=(state.removed||[]).map(preserveCard),piles=(state.tablePiles||[]).flatMap(p=>p.cards).map(preserveCard);
 if(!checkpoint)return P.collect(stock,[placed,piles,removed],{key});
 if(!Array.isArray(state.dealCheckpoint))return P.collect(stock,[piles,removed,placed],{key});
 const byId=new Map(live.map(c=>[key(c),c])),seen=new Set(),ordered=[];
 for(const c of state.dealCheckpoint){
  const saved=preserveCard(c),id=key(saved),actual=byId.get(id);
  if(!actual||actual.id!==saved.id||actual.sourceDeck!==saved.sourceDeck||seen.has(id))fail('invalid checkpoint membership');
  seen.add(id);ordered.push(saved);
 }
 // A partial checkpoint must not silently discard a physical card.
 for(const c of [...piles,...removed,...placed,...stock])if(!seen.has(key(c)))ordered.push(c);
 P.partition(ids,[ordered.map(key)]);
 return ordered;
}
function nextReading(previous,selected,{reversals=false,random=Math.random}={}){
 const current=new Map();
 if(previous)for(const c of allPhysical(previous)){
  if(current.has(c.id))fail('duplicate old card');current.set(c.id,c.instanceId||'A:'+c.id);
 }
 const seen=new Set();
 return selected.map(card=>{
  if(!card||!card.id||seen.has(card.id))fail('invalid selected card');
  seen.add(card.id);
  return {id:card.id,instanceId:current.get(card.id)||'A:'+card.id,reversed:reversals?random()<.5:false};
 });
}
// Start a fresh reading with every existing physical member, in registry
// order. The ordinary shuffle engine may then permute the returned stock.
function nextCombinedReading(state,sources,{reversals=false,random=Math.random,orderedIds=null}={}){
 const registry=combinedInventory(state,sources);
 const stock=Array.from(registry,([instanceId,c])=>({...c,instanceId,reversed:reversals?random()<.5:false}));
 if(!orderedIds)return stock;
 const groups=new Map(sources.map(source=>[source.id,[]]));
 for(const c of stock)groups.get(c.sourceDeck).push(c);
 return sources.flatMap(source=>{
  const rank=new Map(orderedIds(source).map((id,i)=>[id,i]));
  return groups.get(source.id).sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
 });
}
root.TabulaPhysicalIdentity=Object.freeze({preserveCard,ensureSingle,nextReading,recoveredStock,combinedInventory,nextCombinedReading});
})(typeof globalThis!=='undefined'?globalThis:this);
