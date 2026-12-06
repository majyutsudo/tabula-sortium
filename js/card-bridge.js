/* TABULA SORTIUM — read-only projection from legacy tabletop states to card-engine.
   No browser, storage, or DOM dependencies. Does not replace the running state.
   Maps retain the legacy card payloads; the engine is the authoritative identity
   and location snapshot only after a future controlled cutover. */
(function(root){'use strict';
function fail(s){throw Error('Card bridge: '+s)}
function copy(v){return JSON.parse(JSON.stringify(v))}
function project({decks,tables,stocks,placed,removed,extraPiles=[],preserveIds=false,combined=null}){
 const E=root.TabulaCardEngine;if(!E)fail('card engine unavailable');
 const deckDefs=decks.map(d=>({id:d.id,cardIds:d.instances.map(c=>c.id),...(d.presentation===undefined?{}:{presentation:d.presentation}),...(preserveIds?{instanceIds:d.instances.map(c=>{if(typeof c.instanceId!=='string'||!c.instanceId)fail('missing persistent instanceId');return c.instanceId})}:{})}));
 let w=E.create({decks:deckDefs,tables:tables.map(t=>({id:t.id,slots:t.slots}))});
 if(combined)w=E.combineStocks(w,{id:combined.id,deckIds:decks.map(d=>d.id)});
 const registry={},payloads={},lookup=new Map();
 for(const d of decks){
  const keys=w.decks[d.id].instanceIds;
  d.instances.forEach((c,i)=>{
   const key=keys[i],external=c.instanceId||d.id+':'+c.id;
   if(lookup.has(external))fail('duplicate physical identity');
   lookup.set(external,key);
   registry[external]=key;
   payloads[key]=copy(c);
   w.cards[key].faceUp=c.faceUp===true;
   w.cards[key].reversed=c.reversed===true;
   w.cards[key].angle=Number.isFinite(c.angle)?c.angle:0;
  });
 }
 // Clear initial stock positions before locating every physical card exactly once.
 for(const d of decks)w.containers['stock:'+d.id].cards=[];
 if(combined)w.containers['combined:'+combined.id].cards=[];
 const occupied=new Set();let serial=0;
 const place=(c,target)=>{
  if(!c||typeof c.id!=='string')fail('invalid physical card');
  const external=c.instanceId||((c.sourceDeck||decks[0]?.id)+':'+c.id);
  const key=lookup.get(external);
  if(!key||occupied.has(key))fail('unknown or duplicate physical card');
  const info=w.cards[key];if(info.cardId!==c.id||info.deckId!==(c.sourceDeck||info.deckId))fail('physical card provenance mismatch');
  occupied.add(key);w.containers[target].cards.push(key);
  payloads[key]=copy(c);
  info.faceUp=c.faceUp===true;info.reversed=c.reversed===true;
  info.angle=Number.isFinite(c.angle)?c.angle:0;
 };
 const ensurePile=(id,tableId,x=50,y=50,kind='loose')=>{
  if(!w.tables[tableId])fail('unknown table');
  if(!Number.isFinite(x)||!Number.isFinite(y))fail('invalid pile coordinates');
  if(w.containers['pile:'+id])fail('duplicate pile id');
  w.containers['pile:'+id]={id:'pile:'+id,kind:'pile',tableId,x,y,angle:0,role:kind,cards:[]};
  return 'pile:'+id;
 };
 for(const stock of stocks){
  let target=combined?'combined:'+combined.id:'stock:'+stock.deckId;
  if(stock.name){target=ensurePile(stock.name,stock.tableId,stock.x??50,stock.y??50,'stock-group')}
  if(!w.containers[target])fail('unknown stock');
  for(const c of stock.cards)place(c,target);
 }
 for(const t of tables){
  const positions=placed[t.id]||[];
  for(const c of positions){
   if(Number.isInteger(c.slot)){
    const slotId=String(c.slot);
    const key='slot:'+t.id+':'+slotId;
    if(!w.containers[key])fail('unknown slot');
    place(c,key);
   }else{
    const id='loose:'+t.id+':'+serial++;
    const key=ensurePile(id,t.id,c.x,c.y,c.auxiliaryPile?'auxiliary':'loose');
    place(c,key);
   }
  }
  const leftovers=removed[t.id]||[];
  if(leftovers.length){
   const key=ensurePile('removed:'+t.id,t.id,5,5,'removed');
   for(const c of leftovers)place(c,key);
  }
 }
 for(const p of extraPiles){
  // An explicit pile attached to a spread position owns that position's
  // multi-card slot container. Do not create a second physical location.
  const anchored=Number.isInteger(p.slot);
  const key=anchored?'slot:'+p.tableId+':'+p.slot:ensurePile(p.id,p.tableId,p.x,p.y,p.role||'pile');
  const destination=w.containers[key];
  if(!destination)fail('unknown anchored pile slot');
  if(anchored){
   if(destination.displayPileId)fail('duplicate anchored pile');
   destination.displayPileId=p.id;
   destination.role=p.role||'pile';
   destination.x=p.x;destination.y=p.y;
  }
  if(p.fan)destination.fan=copy(p.fan);
  for(const c of p.cards)place(c,key);
 }
 E.validate(w);
 return {engine:w,identityMap:registry,cardPayloads:payloads};
}
function single(state,slots,{tableId='main',deckId='A'}={}){
 if(!state||!Array.isArray(state.deck)||!Array.isArray(state.placed)||!Array.isArray(slots))fail('invalid single-table state');
 const cards=[...state.deck,...state.placed,...(state.removed||[]),...(state.tablePiles||[]).flatMap(p=>p.cards||[])];
 const seen=new Set();
 for(const c of cards){if(!c||typeof c.id!=='string'||seen.has(c.id))fail('single-table identity unavailable');seen.add(c.id)}
 const asCard=c=>({...c,instanceId:deckId+':'+c.id,sourceDeck:deckId});
 return project({
  decks:[{id:deckId,instances:cards.map(asCard)}],
  tables:[{id:tableId,slots:slots.map((s,i)=>({id:String(i),...s}))}],
  stocks:[{deckId,cards:state.deck.map(asCard)}],
  placed:{[tableId]:state.placed.map(asCard)},
  removed:{[tableId]:(state.removed||[]).map(asCard)},
  extraPiles:(state.tablePiles||[]).map(p=>({id:p.id,tableId,x:p.x,y:p.y,role:'manual',cards:p.cards.map(asCard)}))
 });
}
/* Strict, lossless single-table projection for the future controlled cutover.
   Unlike the legacy projection, card identifiers are not regenerated from
   catalogue faces or stock indices. The mapping is read-only. */
function singleStable(state,slots,{tableId='main',deckId='A'}={}){
 if(!state||!Array.isArray(state.deck)||!Array.isArray(state.placed)||!Array.isArray(slots))fail('invalid single-table state');
 const all=[...state.deck,...state.placed,...(state.removed||[]),...(state.tablePiles||[]).flatMap(p=>p.cards||[])];
 const seen=new Set();
 for(const c of all){
  if(!c||typeof c.id!=='string'||typeof c.instanceId!=='string'||!c.instanceId||seen.has(c.instanceId))fail('invalid or duplicate physical instanceId');
  seen.add(c.instanceId);
 }
 const asCard=c=>({...c,sourceDeck:deckId});
 const projected=project({
  decks:[{id:deckId,instances:all.map(asCard)}],
  tables:[{id:tableId,slots:slots.map((slot,i)=>({id:String(i),...slot}))}],
  stocks:[{deckId,cards:state.deck.map(asCard)}],
  placed:{[tableId]:state.placed.map(asCard)},
  removed:{[tableId]:(state.removed||[]).map(asCard)},
  extraPiles:(state.tablePiles||[]).map(p=>({
   id:p.id,tableId,x:p.x,y:p.y,role:p.role||'pile',slot:p.slot,
   cards:p.cards.map(asCard),fan:p.fan
  })),
  preserveIds:true
 });
 for(const p of state.tablePiles||[]){
  const target=projected.engine.containers[Number.isInteger(p.slot)?'slot:'+tableId+':'+p.slot:'pile:'+p.id];
  if(!target)fail('unknown pile container');
  if(p.fan)target.fan=copy(p.fan);
 }
 for(const id of seen)if(projected.identityMap[id]!==id)fail('unstable physical identity');
 return projected;
}
function multi(workspace,slotDefinitions={}){
 if(!workspace||!Array.isArray(workspace.instances)||!workspace.piles||!workspace.tables)fail('invalid multi-table state');
 if(root.TabulaMultiWorkspace)root.TabulaMultiWorkspace.validate(workspace);
 const decks=['A','B'].map(id=>({id,instances:workspace.instances.filter(c=>c.sourceDeck===id)}));
 const tables=Object.entries(workspace.tables).map(([id,t])=>({
  id,slots:(slotDefinitions[id]||[]).map((s,i)=>({id:String(i),...s}))
 }));
 // Preserve mixed pile explicitly; never silently attribute mixed cards to A.
 const primary=workspace.activeTable||tables[0]?.id;
 const stocks=['A','B'].map(id=>({deckId:id,cards:workspace.piles[id]||[]}));
 if((workspace.piles.mixed||[]).length)stocks.push({deckId:'A',name:'mixed',tableId:primary,cards:workspace.piles.mixed});
 const placed=Object.fromEntries(tables.map(t=>[t.id,workspace.tables[t.id].placed||[]]));
 const removed=Object.fromEntries(tables.map(t=>[t.id,workspace.tables[t.id].removed||[]]));
 return project({decks,tables,stocks,placed,removed});
}
// A combined reading carries a source registry independent of current card
// locations. Never infer membership from the remaining stock or catalogue id.
function combinedStable(state,slots,{id='mix',tableId='main',sources}={}){
 if(!state||!Array.isArray(state.deck)||!Array.isArray(state.placed)||!Array.isArray(slots)||!Array.isArray(sources)||sources.length<2)fail('invalid combined reading');
 const all=[...state.deck,...state.placed,...(state.removed||[]),...(state.tablePiles||[]).flatMap(p=>p.cards||[])];
 const seen=new Set();
 for(const c of all){
  if(!c||typeof c.id!=='string'||typeof c.instanceId!=='string'||!c.instanceId||typeof c.sourceDeck!=='string'||!c.sourceDeck||seen.has(c.instanceId))fail('invalid combined physical identity');
  seen.add(c.instanceId);
 }
 const projected=project({
  decks:sources.map(d=>({id:d.id,presentation:d.presentation,instances:d.instances.map(c=>({...c,sourceDeck:d.id}))})),
  tables:[{id:tableId,slots:slots.map((slot,i)=>({id:String(i),...slot}))}],
  stocks:[{cards:state.deck}],placed:{[tableId]:state.placed},removed:{[tableId]:state.removed||[]},
  extraPiles:(state.tablePiles||[]).map(p=>({id:p.id,tableId,x:p.x,y:p.y,role:p.role||'pile',slot:p.slot,cards:p.cards,fan:p.fan})),
  preserveIds:true,combined:{id}
 });
 return projected;
}
root.TabulaCardBridge=Object.freeze({single,singleStable,multi,combinedStable});
})(typeof globalThis!=='undefined'?globalThis:this);
