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
 const label=source.selectedOptions[0]?.textContent||'カード';
 const name=document.getElementById('toolbarDeckName');
 if(name)name.textContent=label.replace(/（.*?枚）/g,'').trim();
 const button=document.getElementById('toolbarDeckButton');
 if(button)button.title='使用する道具：'+label;
 const caption=document.getElementById('toolbarLabelToggle');
 if(caption?.dataset.labelMode==='card')caption.textContent='カード名';
}
const adapters={
 card:{enter:ctx=>cardPresentation(ctx.id.slice(5))},
 dice:{enter:ctx=>dice.showDice(ctx.id.slice(5),ctx.dice),leave:()=>dice.leave()},
 lot:{enter:()=>{cardPresentation(null);lot.activate();const name=document.getElementById('toolbarDeckName');if(name)name.textContent='籤'},leave:()=>lot.deactivate()}
};
let currentKind=null;
function apply(detail){
 const ctx=detail||bridge.context();if(!ctx)return;
 const next=kind(ctx.id),adapter=adapters[next];if(!adapter)return;
 root.TabulaToolSettings.close();
 if(currentKind&&currentKind!==next)adapters[currentKind]?.leave?.();
 if(currentKind===null){if(next!=='lot')lot.deactivate();if(next!=='dice')dice.leave();}
 picker.value=next;
 adapter.enter(ctx);
 root.TabulaToolCapabilities.apply(ctx.id);
 currentKind=next;
}
picker.addEventListener('change',()=>{
 const selected=picker.value,previous=bridge.context().id,priorKind=kind(previous);
 picker.value=priorKind;
 if(selected==='lot'){bridge.switchTool('lot:draw');return}
 if(priorKind==='lot'){
  if(!lot.leave())return;
  const underlying=lot.previous();
  if(selected==='card'&&kind(underlying)==='card'){bridge.switchTool(underlying);return}
 }
 if(selected==='dice'){dice.chooseSet();return}
 if(selected==='card')bridge.switchTool('card:'+(source.value||'builtin'));
});
source.addEventListener('change',()=>{if(kind(bridge.context().id)==='card'){bridge.updateCard(source.value);picker.value='card'}});
root.addEventListener('tabula:tool-context',e=>apply(e.detail));
lot.restoreActive();
if(currentKind===null)apply();
document.documentElement.setAttribute('data-table-tools-ready','');
})(globalThis);
