/* Shared tabletop feature descriptions. Physical presentation is owned by each adapter. */
(function(root){'use strict';
const labels=Object.freeze(['card','position','positionPlain','number','off']);
const profiles=Object.freeze({
 empty:Object.freeze({kind:'empty',selection:null,labels:Object.freeze(['off']),labelNames:Object.freeze({}),labelPlacement:false,placement:false,cardOperations:false,cardPreparation:false,independent:false,undo:false,inspection:null,method:null}),
 card:Object.freeze({kind:'card',selection:null,labels,labelNames:Object.freeze({card:'カード名'}),labelPlacement:true,placement:true,cardOperations:true,cardPreparation:true,independent:true,undo:true,inspection:'multiple',method:'spread'}),
 dice:Object.freeze({kind:'dice',selection:Object.freeze({mode:'chooser',label:'ダイスを選択…',activeLabel:'ダイスセットを変更…'}),labels,labelNames:Object.freeze({card:'ダイス名'}),labelPlacement:true,placement:false,cardOperations:false,cardPreparation:false,independent:true,undo:true,undoSupported:true,inspection:'single',method:'casting'}),
 lot:Object.freeze({kind:'lot',selection:Object.freeze({mode:'direct',id:'lot:draw',label:'籤'}),labelNames:Object.freeze({}),labels:Object.freeze(['number','off']),labelPlacement:false,placement:false,cardOperations:false,cardPreparation:false,independent:false,undo:true,inspection:'multiple',method:'set'})
});
function forTool(id){return profiles[String(id||'').split(':')[0]]||profiles.card}
function menuTools({additionalTable=false}={}){return Object.values(profiles).filter(p=>p.selection&&(!additionalTable||p.independent))}
function apply(id,doc=document){
 const profile=forTool(id);doc.body.dataset.toolKind=profile.kind;
 for(const el of doc.querySelectorAll('[data-tool-requires]')){
  const keys=el.dataset.toolRequires.split(/\s+/).filter(Boolean);
  el.classList.toggle('tool-capability-unavailable',!keys.every(k=>!!profile[k]));
 }
 return profile;
}
root.TabulaToolCapabilities=Object.freeze({forTool,menuTools,apply});
})(globalThis);
