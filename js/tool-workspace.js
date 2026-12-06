/* Coordinates presentation adapters; the table model remains the authority for transitions. */
(function(root){'use strict';
const picker=document.getElementById('instrumentItem'),source=document.getElementById('deckLibrarySelect'),dice=root.TabulaDiceWorkspace,lot=root.TabulaLotWorkspace;
if(!picker||!source||!dice||!lot||!root.TabulaTableTools)return;
const bridge=root.TabulaTableTools;
const kind=id=>String(id||'card:').split(':')[0];
function cardPresentation(id){
 if(id&&source.value!==id&&[...source.options].some(o=>o.value===id)){
  source.value=id;source.dispatchEvent(new Event('change',{bubbles:true}));
 }

}
const adapters={
 empty:{enter:()=>{},select:()=>false},
 card:{enter:ctx=>cardPresentation(ctx.id.slice(5)),select:()=>bridge.switchTool('card:'+(source.value||'builtin'))},
 dice:{enter:ctx=>dice.showDice(ctx.id.slice(5),ctx.dice),leave:()=>dice.leave(),select:()=>dice.chooseSet()},
 lot:{enter:()=>lot.activate(),leave:()=>lot.deactivate(),select:()=>bridge.switchTool('lot:draw')}
};
let currentKind=null,applying=false,pending=null;
function apply(detail){
 const ctx=detail||bridge.context();if(!ctx)return;
 if(applying){pending=ctx;return}
 applying=true;
 try{applyContext(ctx)}finally{applying=false}
 if(pending){const next=pending;pending=null;apply(next)}
}
function applyContext(detail){
 const ctx=detail;
 const next=kind(ctx.id),adapter=adapters[next];if(!adapter)return;
 root.TabulaToolSettings.close();
 if(currentKind&&currentKind!==next)adapters[currentKind]?.leave?.();
 if(currentKind===null){for(const [id,other] of Object.entries(adapters))if(id!==next)other.leave?.();}
 currentKind=next;
 picker.value=next;
 adapter.enter(ctx);
 root.TabulaToolCapabilities.apply(ctx.id);
 // Card dimensions depend on the visible card layer. Repaint only after
 // the outgoing adapter has removed its display:none mode and capabilities
 // have been applied; rendering during model replacement can measure zero.
 if(next==='card'||(next==='lot'&&document.body.classList.contains('tabula-shared-surface')))bridge.refreshCardPresentation();
 if(next!=='dice'&&document.body.classList.contains('tabula-shared-dice-present'))dice.showPassiveDice(ctx.dice);
 lot.syncPassivePresentation?.(document.body.classList.contains('tabula-shared-surface'));
 bridge.refreshToolbar();
 // These shared controls retain their layout even without a reading target.
 for(const id of ['toggleResults','quickSnapshotSave','printPlacement']){
  const button=document.getElementById(id);
  if(button)button.disabled=next==='empty';
 }
}
function selectTool(selected){
 const previous=bridge.context().id,priorKind=kind(previous);
 if(selected==='lot')return adapters.lot.select();
 if(priorKind==='lot'){
  if(!lot.leave())return;
  const underlying=lot.previous();
  if(selected==='card'&&kind(underlying)==='card'){bridge.switchTool(underlying);return}
 }
 return adapters[selected]?.select?.();
}
root.TabulaToolWorkspace=Object.freeze({select:selectTool});
picker.addEventListener('change',()=>{
 const selected=picker.value;picker.value=kind(bridge.context().id);selectTool(selected);
});
source.addEventListener('change',()=>{if(kind(bridge.context().id)==='card'){bridge.updateCard(source.value);picker.value='card'}});
root.addEventListener('tabula:tool-context',e=>apply(e.detail));
lot.restoreActive();
if(currentKind===null)apply();
document.documentElement.setAttribute('data-table-tools-ready','');
})(globalThis);
