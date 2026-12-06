/* TABULA SORTIUM — physical card containers, pure model (experimental).
   Independent of DOM, rendering, persistence, and specific card systems.
   Each physical card occurs in exactly one container. Cards are ordered top-first. */
(function(root){'use strict';
const clone=v=>JSON.parse(JSON.stringify(v));
const pileRoles=Object.freeze(['pile','tableau','foundation','waste','discard']);
function roleOf(container){return pileRoles.includes(container?.role)?container.role:'pile'}
function fail(s){throw Error('Card engine: '+s)}
function requireId(v,label){if(typeof v!=='string'||!v.trim())fail('invalid '+label);return v}
function distinct(items,label){if(new Set(items).size!==items.length)fail('duplicate '+label)}
function validate(w){
 if(!w||w.schemaVersion!==1||!w.cards||!w.containers||!w.tables||!w.decks)fail('invalid workspace');
 const ids=Object.keys(w.cards),seen=new Set(),combinedMembers=new Set();
 for(const [id,c] of Object.entries(w.cards)){
  if(c.instanceId!==id||typeof c.cardId!=='string'||!w.decks[c.deckId])fail('invalid physical card');
  if(typeof c.faceUp!=='boolean'||typeof c.reversed!=='boolean'||!Number.isFinite(c.angle))fail('invalid card state');
 }
 for(const [id,d] of Object.entries(w.decks)){
  if(d.id!==id||!Array.isArray(d.instanceIds))fail('invalid deck');
  if(d.presentation!==undefined){
   const p=d.presentation;
   if(!p||typeof p!=='object'||Array.isArray(p)||typeof p.definitionId!=='string'||!p.definitionId.trim()||typeof p.backTone!=='string'||!p.backTone.trim()||typeof p.appearance!=='string'||!p.appearance.trim())fail('invalid deck presentation');
  }
  distinct(d.instanceIds,'deck card');for(const key of d.instanceIds)if(w.cards[key]?.deckId!==id)fail('deck membership mismatch');
  const stock=w.containers['stock:'+id];if(!stock||stock.kind!=='stock'||stock.deckId!==id)fail('stock missing');
 }
 for(const [id,t] of Object.entries(w.tables)){
  if(t.id!==id||!Array.isArray(t.slots))fail('invalid table');
  distinct(t.slots.map(s=>s.id),'slot');
  for(const s of t.slots){requireId(s.id,'slot id');if(!Number.isFinite(s.x)||!Number.isFinite(s.y)||!Number.isFinite(s.angle))fail('invalid slot position');
   const c=w.containers['slot:'+id+':'+s.id];if(!c||c.kind!=='slot'||c.tableId!==id||c.slotId!==s.id)fail('slot container missing')}
 }
 for(const [id,c] of Object.entries(w.containers)){
  if(c.id!==id||!Array.isArray(c.cards))fail('invalid container');
  if(!['stock','slot','pile','combined'].includes(c.kind))fail('invalid container kind');
  if(c.kind==='combined'){
   if(!id.startsWith('combined:')||!Array.isArray(c.deckIds)||c.deckIds.length<2)fail('invalid combined stock');
   for(const d of c.deckIds){
    if(!Object.hasOwn(w.decks,d)||combinedMembers.has(d)||w.containers['stock:'+d].cards.length)fail('invalid combined membership');
    combinedMembers.add(d);
   }
   if(c.cards.some(k=>!c.deckIds.includes(w.cards[k]?.deckId)))fail('foreign card in combined stock');
  }
  if(c.kind==='pile'&&(!w.tables[c.tableId]||!Number.isFinite(c.x)||!Number.isFinite(c.y)))fail('invalid pile');
  if(c.kind==='slot'&&!(w.tables[c.tableId]?.slots.some(s=>s.id===c.slotId)))fail('orphan slot');
  for(const key of c.cards){if(!w.cards[key]||seen.has(key))fail('unknown or duplicate physical card');seen.add(key)}
 }
 root.TabulaPool.partition(ids,Object.values(w.containers).map(c=>c.cards));
 const registered=Object.values(w.decks).flatMap(d=>d.instanceIds);
 if(registered.length!==ids.length||new Set(registered).size!==ids.length)fail('registry mismatch');
 return true;
}
function create({decks=[],tables=[]}={}){
 const w={schemaVersion:1,cards:{},decks:{},tables:{},containers:{}};
 for(const d of decks){
  const id=requireId(d.id,'deck id');if(w.decks[id]||!Array.isArray(d.cardIds)||d.instanceIds!==undefined&&(!Array.isArray(d.instanceIds)||d.instanceIds.length!==d.cardIds.length))fail('invalid deck definition');
  const keys=d.cardIds.map((cardId,i)=>{requireId(cardId,'card id');const key=d.instanceIds===undefined?id+':'+i:requireId(d.instanceIds[i],'instance id');if(w.cards[key])fail('duplicate instance id');w.cards[key]={instanceId:key,cardId,deckId:id,faceUp:false,reversed:false,angle:0};return key});
  w.decks[id]={id,instanceIds:keys,...(d.presentation===undefined?{}:{presentation:clone(d.presentation)})};w.containers['stock:'+id]={id:'stock:'+id,kind:'stock',deckId:id,cards:keys.slice()};
 }
 for(const t of tables){
  const id=requireId(t.id,'table id');if(w.tables[id]||!Array.isArray(t.slots))fail('invalid table definition');
  const slots=t.slots.map((s,i)=>({id:requireId(s.id??String(i),'slot id'),x:Number(s.x),y:Number(s.y),angle:Number(s.angle??0),name:String(s.name??'')}));
  w.tables[id]={id,slots};for(const s of slots){const key='slot:'+id+':'+s.id;if(w.containers[key])fail('duplicate slot');w.containers[key]={id:key,kind:'slot',tableId:id,slotId:s.id,cards:[]}}
 }
 validate(w);return w;
}
function change(w,fn){validate(w);const next=clone(w);fn(next);validate(next);return next}
function addPile(w,{id,tableId,x,y,angle=0,faceUp=null,role='pile'}){
 if(!pileRoles.includes(role))fail('invalid pile role');
 return change(w,n=>{requireId(id,'pile id');if(!n.tables[tableId]||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(angle))fail('invalid pile position');
  const key='pile:'+id;if(n.containers[key])fail('pile exists');
  n.containers[key]={id:key,kind:'pile',tableId,x,y,angle,faceUp,role,cards:[]};
 });
}
function setPileRole(w,id,role){
 if(!pileRoles.includes(role))fail('invalid pile role');
 return change(w,n=>{
  const c=n.containers['pile:'+id];
  if(!c||c.kind!=='pile')fail('unknown pile');
  c.role=role;
 });
}
function move(w,{from,to,count=1,fromEnd='top',toEnd='top'}){
 return change(w,n=>{
  const src=n.containers[from],dst=n.containers[to];if(!src||!dst||src===dst)fail('invalid move endpoints');
  if(!Number.isInteger(count)||count<1||count>src.cards.length)fail('invalid move count');
  if(!['top','bottom'].includes(fromEnd)||!['top','bottom'].includes(toEnd))fail('invalid move end');
  root.TabulaPool.transfer(src.cards,dst.cards,{count,fromEnd,toEnd});
 });
}
/* Collect an explicitly ordered sequence of whole piles. A pile retains its
   internal top-to-bottom order; depositing successive piles on top changes
   group order just as with real cards. Callers choose the collection order. */
function collect(w,{from,to,toEnd='top'}){
 if(!Array.isArray(from)||!from.length||new Set(from).size!==from.length)fail('invalid collect sources');
 if(!['top','bottom'].includes(toEnd)||from.includes(to))fail('invalid collect destination');
 return change(w,n=>{
  const dest=n.containers[to];if(!dest)fail('unknown collect destination');
  const groups=from.map(sourceId=>{const src=n.containers[sourceId];if(!src||src===dest)fail('unknown collect source');return src.cards});
  // Successive top deposits reverse source-group order, not the contents.
  dest.cards=root.TabulaPool.collect(dest.cards,toEnd==='top'?groups.slice().reverse():groups,{toEnd});
  for(const sourceId of from)n.containers[sourceId].cards=[];
 });
}
function dealVacancies(w,{from,tableId,order,count=Infinity}){
 validate(w);const t=w.tables[tableId];if(!t||!w.containers[from])fail('invalid deal target');
 const ids=order===undefined?t.slots.map(s=>s.id):order; if(!Array.isArray(ids))fail('invalid deal order');
 distinct(ids,'deal slot');for(const id of ids)if(!t.slots.some(s=>s.id===id))fail('unknown deal slot');
 if(count!==Infinity&&(!Number.isInteger(count)||count<0))fail('invalid deal count');
 let next=w,dealt=0;
 for(const id of ids){if(dealt>=count)break;
  const key='slot:'+tableId+':'+id;
  if(next.containers[key].cards.length||!next.containers[from].cards.length)continue;
  next=move(next,{from,to:key});dealt++;
 }
 return {workspace:next,dealt};
}
function flip(w,instanceId,faceUp){return change(w,n=>{const c=n.cards[instanceId];if(!c)fail('unknown physical card');c.faceUp=typeof faceUp==='boolean'?faceUp:!c.faceUp})}
function rotate(w,instanceId,angle){return change(w,n=>{const c=n.cards[instanceId];if(!c||!Number.isFinite(angle))fail('invalid rotation');c.angle=angle})}
function reorder(w,containerId,orderedIds){return change(w,n=>{const c=n.containers[containerId];if(!c||!Array.isArray(orderedIds)||orderedIds.length!==c.cards.length||new Set(orderedIds).size!==orderedIds.length||orderedIds.some(id=>!c.cards.includes(id)))fail('invalid reorder');c.cards=orderedIds.slice()})}
function removeEmptyPile(w,id){return change(w,n=>{const key='pile:'+id,c=n.containers[key];if(!c||c.kind!=='pile'||c.cards.length)fail('pile not empty');delete n.containers[key]})}
/* Random extraction and bulk face changes work on any physical object. */
function extract(w,{from,to,count=1,random=Math.random}){
 return change(w,n=>{
  const src=n.containers[from],dst=n.containers[to];
  if(!src||!dst||src===dst)fail('invalid extraction endpoints');
  const q=root.TabulaPool.draw(src.cards,count,random);
  src.cards=q.remaining;dst.cards.push(...q.selected);
 });
}
function flipMany(w,ids,faceUp=true){
 return change(w,n=>{if(!Array.isArray(ids)||typeof faceUp!=='boolean')fail('invalid face state');distinct(ids,'physical object');for(const id of ids){if(!Object.hasOwn(n.cards,id))fail('unknown physical object');n.cards[id].faceUp=faceUp}});
}
// A free container is a physical location, independent of its occupants.
function relocate(w,containerId,{x,y,angle}){
 return change(w,n=>{
  const c=n.containers[containerId];
  if(!c||c.kind!=='pile'||![x,y].every(Number.isFinite)||angle!==undefined&&!Number.isFinite(angle))fail('invalid free location');
  c.x=x;c.y=y;if(angle!==undefined)c.angle=angle;
 });
}
// Atomically move a named object into its own free location. No pile or
// spread rule is inferred from overlap; the adapter supplies the destination.
function placeObject(w,{instanceId,from,id,tableId,x,y,angle=0}){
 return change(w,n=>{
  const src=n.containers[from],key='pile:'+requireId(id,'location id');
  if(!src||!n.tables[tableId]||n.containers[key]||![x,y,angle].every(Number.isFinite))fail('invalid placement');
  const index=src.cards.indexOf(instanceId);
  if(index<0||!Object.hasOwn(n.cards,instanceId))fail('object not in source');
  const cards=[];root.TabulaPool.transfer(src.cards,cards,{index});
  n.containers[key]={id:key,kind:'pile',tableId,x,y,angle,faceUp:null,role:'pile',cards};
 });
}
function fanVector(dx=0,dy=0){
 if(![dx,dy].every(Number.isFinite))fail('invalid fan');
 return {dx:Math.max(-.85,Math.min(.85,dx)),dy:Math.max(-.85,Math.min(.85,dy))};
}
// Fan geometry is top-first and independent of object artwork or DOM anchors.
function fanExpanded(fan,count){return count>1&&Math.hypot(fan.dx,fan.dy)>.012}
function fanOffset(fan,count,index,{w,h}){
 const depth=count-1-index;
 return {x:depth*fan.dx*w,y:depth*fan.dy*h};
}
function setFan(w,containerId,fan){
 const value=fanVector(fan.dx,fan.dy);
 return change(w,n=>{const c=n.containers[containerId];if(!c||c.kind!=='pile')fail('invalid fan location');c.fan=value});
}
function originPose(origin){
 if(!origin||![origin.x,origin.y].every(Number.isFinite))return null;
 return {x:origin.x,y:origin.y,angle:Number.isFinite(origin.angle)?origin.angle:0};
}
function restoreLocation(w,containerId,origin){
 const pose=originPose(origin);if(!pose)fail('invalid origin');
 return relocate(w,containerId,pose);
}
function stackLocations(w,{from,to,count}){
 const source=w.containers[from],target=w.containers[to];
 if(source?.kind!=='pile'||target?.kind!=='pile'||source.tableId!==target.tableId)fail('invalid stack locations');
 return move(w,{from,to,count:count??source.cards.length});
}
function splitLocation(w,{from,id,count,x,y,angle=0}){
 const source=w.containers[from];
 if(source?.kind!=='pile')fail('invalid split location');
 const next=addPile(w,{id,tableId:source.tableId,x,y,angle});
 return move(next,{from,to:'pile:'+id,count});
}
// A combined stock is a physical container, not a new card catalogue.
// Original deck membership remains immutable, even while cards are dealt.
function combineStocks(w,{id,deckIds}){
 return change(w,n=>{
  const key='combined:'+requireId(id,'combined stock id');
  if(n.containers[key]||!Array.isArray(deckIds)||deckIds.length<2)fail('invalid combined stock');
  distinct(deckIds,'source deck');
  const members=new Set(deckIds);
  for(const c of Object.values(n.containers))if(c.kind==='combined'&&c.deckIds.some(d=>members.has(d)))fail('source already combined');
  const stocks=deckIds.map(d=>{
   if(!Object.hasOwn(n.decks,d))fail('unknown source deck');
   const stock=n.containers['stock:'+d];
   if(stock.cards.length!==n.decks[d].instanceIds.length||stock.cards.some(k=>n.cards[k].deckId!==d))fail('collect source deck first');
   return stock;
  });
  n.containers[key]={id:key,kind:'combined',deckIds:deckIds.slice(),cards:stocks.flatMap(c=>c.cards)};
  for(const stock of stocks)stock.cards=[];
 });
}
function separateStocks(w,id){
 return change(w,n=>{
  const key='combined:'+id,c=n.containers[key];
  if(c?.kind!=='combined')fail('unknown combined stock');
  const expected=c.deckIds.reduce((sum,d)=>sum+n.decks[d].instanceIds.length,0);
  if(c.cards.length!==expected)fail('collect combined deck first');
  for(const k of c.cards)n.containers['stock:'+n.cards[k].deckId].cards.push(k);
  delete n.containers[key];
 });
}
// Resolve appearance by physical identity, never by face or active deck.
// The UI adapter supplies resolved definition and appearance settings.
function cardPresentation(w,instanceId){
 const card=w.cards[instanceId];
 if(!Object.hasOwn(w.cards,instanceId)||!card)fail('unknown physical card');
 const deck=w.decks[card.deckId];
 return {instanceId:card.instanceId,cardId:card.cardId,deckId:card.deckId,presentation:deck.presentation===undefined?null:clone(deck.presentation)};
}
// Existing animation sample spacing is retained, but the visual payload
// is resolved separately for every sampled physical card.
function stockPresentation(w,containerId,count){
 validate(w);
 const stock=w.containers[containerId];
 if(!stock||!['stock','combined'].includes(stock.kind)||!Number.isSafeInteger(count)||count<0)fail('invalid stock preview');
 const n=Math.min(count,stock.cards.length);
 return Array.from({length:n},(_,i)=>cardPresentation(w,stock.cards[Math.floor(i*stock.cards.length/n)]));
}
const api=Object.freeze({cardPresentation,stockPresentation,combineStocks,separateStocks,create,validate,addPile,roleOf,setPileRole,move,collect,dealVacancies,flip,flipMany,rotate,reorder,extract,removeEmptyPile,relocate,placeObject,originPose,restoreLocation,stackLocations,splitLocation,fanVector,fanExpanded,fanOffset,setFan});
root.TabulaObjectEngine=api;
root.TabulaCardEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
