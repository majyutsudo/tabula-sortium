/* TABULA SORTIUM — single-table manual piles (v1).
   Pure card transfers; array index zero is the TOP of every pile.
   The live app retains its current stock and placed-card model for now. */
(function(root){'use strict';
function fail(msg){throw Error('Table piles: '+msg)}
const clamp=n=>Math.max(4,Math.min(96,n));
const key=c=>c.instanceId||c.id;
const moveBlock=(source,target,count=1)=>root.TabulaPool.transfer(source,target,{count,key});
const moveNamed=(source,target,index)=>root.TabulaPool.transfer(source,target,{index,key})[0];
const roles=Object.freeze(['pile','tableau','foundation','waste','discard']);
function roleOf(pile){return roles.includes(pile?.role)?pile.role:'pile'}
function setRole(state,id,role){
 const pile=find(state,id);
 if(!roles.includes(role))fail('unknown pile role');
 pile.role=role;
 return pile;
}
function piles(state){if(!Array.isArray(state.tablePiles))state.tablePiles=[];return state.tablePiles}
function validate(state){
 const seen=new Set();
 for(const p of piles(state)){
  if(typeof p.id!=='string'||!p.id||seen.has(p.id)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Array.isArray(p.cards))fail('invalid pile');
  seen.add(p.id);
 }
 return true;
}
function fanOf(pile){
 const fan=pile?.fan;
 return fan&&Number.isFinite(fan.dx)&&Number.isFinite(fan.dy)
  ?{dx:fan.dx,dy:fan.dy}:{dx:0,dy:0};
}
function setFan(state,id,dx,dy){
 const pile=find(state,id);
 if(!Number.isFinite(dx)||!Number.isFinite(dy))fail('invalid fan');
 pile.fan={dx:Math.max(-0.85,Math.min(0.85,dx)),dy:Math.max(-0.85,Math.min(0.85,dy))};
 return pile.fan;
}
function create(state,x,y,role='pile'){
 if(!roles.includes(role))fail('unknown pile role');
 validate(state);if(!Number.isFinite(x)||!Number.isFinite(y))fail('invalid position');
 let i=1;while(state.tablePiles.some(p=>p.id==='pile-'+i))i++;
 const p={id:'pile-'+i,x:clamp(x),y:clamp(y),role,cards:[]};
 state.tablePiles.push(p);return p;
}
function find(state,id){const p=piles(state).find(p=>p.id===id);if(!p)fail('unknown pile');return p}
function deposit(state,index,id){
 validate(state);
 const p=find(state,id);
 if(!Number.isInteger(index)||index<0||index>=state.placed.length)fail('invalid placed card');
 const card=moveNamed(state.placed,p.cards,index);
 state.selected=null;state.completionShown=false;
 return card;
}
/* Deal the stock's top physical card directly onto a table pile. */
function drawFromDeck(state,id,faceUp=false){
 validate(state);
 const target=find(state,id);
 if(!Array.isArray(state.deck)||!state.deck.length)fail('empty deck');
 const next=moveBlock(state.deck,target.cards)[0];
 const card={...next,faceUp:faceUp===true,slot:null,manualMoved:true};
 target.cards[0]=card;
 state.selected=null;state.completionShown=false;
 return card;
}
/* Turn exactly two intentional overlapping loose/tableau cards into a pile.
   The dropped card becomes the top card; unrelated visual overlaps remain loose. */
function stackPlaced(state,movingIndex,targetIndex){
 validate(state);
 if(!Number.isInteger(movingIndex)||!Number.isInteger(targetIndex)||movingIndex===targetIndex||
    movingIndex<0||targetIndex<0||movingIndex>=state.placed.length||targetIndex>=state.placed.length)fail('invalid stack selection');
 const moving=state.placed[movingIndex],target=state.placed[targetIndex];
 if(!Number.isFinite(target.x)||!Number.isFinite(target.y))fail('invalid stack position');
 const next=create(state,target.x,target.y);
 // Registered spread positions belong to the destination location, not the
 // moving card. Preserve the position when independent cards become a pile.
 if(Number.isInteger(target.slot)&&target.slot>=0)next.slot=target.slot;
 moveNamed(state.placed,next.cards,targetIndex);
 const adjusted=movingIndex>targetIndex?movingIndex-1:movingIndex;
 moveNamed(state.placed,next.cards,adjusted);
 state.selected=null;state.completionShown=false;
 return next;
}
/* A stock card dropped onto a single loose or positioned card creates a
   real physical stack. Stock card is on top; target card is on bottom. */
function stackFromDeck(state,targetIndex,faceUp=false){
 validate(state);
 if(!Array.isArray(state.deck)||!state.deck.length)fail('empty deck');
 if(!Number.isInteger(targetIndex)||targetIndex<0||targetIndex>=state.placed.length)fail('invalid target card');
 const target=state.placed[targetIndex];
 if(!Number.isFinite(target.x)||!Number.isFinite(target.y))fail('invalid target position');
 const result=create(state,target.x,target.y);
 if(Number.isInteger(target.slot)&&target.slot>=0)result.slot=target.slot;
 moveNamed(state.placed,result.cards,targetIndex);
 const top=moveBlock(state.deck,result.cards)[0];
 result.cards[0]={...top,faceUp:faceUp===true,slot:null,manualMoved:true};
 state.selected=null;state.completionShown=false;
 return result;
}
/* Place the top N cards of a pile onto a single loose or positioned card,
   forming a new ordered pile at that card's position. No visual neighbors
   are absorbed. Source frame remains even when empty. */
function stackFromPile(state,sourceId,targetIndex,count=1){
 validate(state);
 const source=find(state,sourceId);
 if(!Number.isInteger(count)||count<1||count>source.cards.length)fail('invalid stack count');
 if(!Number.isInteger(targetIndex)||targetIndex<0||targetIndex>=state.placed.length)fail('invalid target card');
 const target=state.placed[targetIndex];
 if(!Number.isFinite(target.x)||!Number.isFinite(target.y))fail('invalid target position');
 const result=create(state,target.x,target.y);
 if(Number.isInteger(target.slot)&&target.slot>=0)result.slot=target.slot;
 moveNamed(state.placed,result.cards,targetIndex);
 moveBlock(source.cards,result.cards,count);
 state.selected=null;state.completionShown=false;
 return result;
}
/* Flip one physical card in place without changing pile membership or order.
   Index zero remains the top, including in collapsed piles. */
/* Reveal operations affect only the physical top of each explicit pile,
   whether it is collapsed or fanned. Lower face-down cards stay untouched. */
function closedTopCards(state){
 validate(state);
 return piles(state).filter(p=>p.cards.length&&p.cards[0].faceUp!==true).map(p=>p.cards[0]);
}
function flipCard(state,id,index=0){
 validate(state);
 const pile=find(state,id);
 if(!Number.isInteger(index)||index<0||index>=pile.cards.length)fail('invalid flip index');
 const card=pile.cards[index];
 card.faceUp=!card.faceUp;
 state.completionShown=false;
 return card;
}
function withdraw(state,id,position){
 validate(state);const p=find(state,id);
 if(!p.cards.length)fail('empty pile');
 if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y))fail('invalid position');
 const slot=position.slot??null;
 if(slot!==null&&(!Number.isInteger(slot)||slot<0||state.placed.some(c=>c.slot===slot)||piles(state).some(other=>other.slot===slot)))fail('occupied or invalid destination slot');
 const card=root.TabulaPool.transfer(p.cards,state.placed,{key,toEnd:'bottom'})[0];
 const x=clamp(position.x),y=clamp(position.y);
 const move={...card,slot,x,y,angle:position.angle??card.angle??0,origin:{x,y,angle:position.angle??card.angle??0},manualMoved:slot===null};
 state.placed[state.placed.length-1]=move;
 state.selected=null;return move;
}
/* Move a consecutive block from the TOP of one pile to the TOP of another.
   The internal top-to-bottom order of that block is never reversed. */
function transfer(state,fromId,toId,count=1){
 validate(state);
 if(fromId===toId)fail('source and destination are the same pile');
 const source=find(state,fromId),target=find(state,toId);
 if(!Number.isInteger(count)||count<1||count>source.cards.length)fail('invalid transfer count');
 const cards=moveBlock(source.cards,target.cards,count);
 state.selected=null;state.completionShown=false;
 return cards;
}
/* Split off the top N cards as a new, independently movable pile. */
function split(state,id,count,x,y){
 validate(state);
 const source=find(state,id);
 if(!Number.isInteger(count)||count<1||count>source.cards.length)fail('invalid split count');
 if(!Number.isFinite(x)||!Number.isFinite(y))fail('invalid position');
 const target=create(state,x,y);
 target.fan={...fanOf(source)};
 transfer(state,id,target.id,count);
 return target;
}
function relocate(state,id,x,y){
 const p=find(state,id);if(!Number.isFinite(x)||!Number.isFinite(y))fail('invalid position');
 p.x=clamp(x);p.y=clamp(y);return p;
}
// A pile can occupy an ordinary spread frame without changing its contents.
function registerFrame(state,id,position){
 validate(state);const p=find(state,id),slot=position?.slot;
 if(!Number.isInteger(slot)||slot<0||![position.x,position.y,position.angle??0].every(Number.isFinite)||state.placed.some(c=>c.slot===slot)||piles(state).some(q=>q!==p&&q.slot===slot))fail('occupied or invalid destination slot');
 Object.assign(p,{slot,x:position.x,y:position.y,angle:position.angle??0,manualMoved:false});
 for(const card of p.cards)card.slot=null;
 return p;
}
function detachFrame(state,id){const p=find(state,id);p.slot=null;p.manualMoved=true;for(const card of p.cards){card.slot=null;card.manualMoved=true}return p}
function removeEmpty(state,id){const p=find(state,id);if(p.cards.length)fail('pile is not empty');state.tablePiles.splice(state.tablePiles.indexOf(p),1)}
function collect(state){
 const returned=piles(state).flatMap(p=>p.cards);
 state.tablePiles=[];return returned;
}
root.TabulaTablePiles=Object.freeze({piles,validate,create,find,roleOf,setRole,fanOf,setFan,deposit,drawFromDeck,stackPlaced,stackFromDeck,stackFromPile,closedTopCards,flipCard,withdraw,transfer,split,relocate,registerFrame,detachFrame,removeEmpty,collect});
})(typeof globalThis!=='undefined'?globalThis:this);
