/* Shared revelation effect policy and presentation. */
(function(root){'use strict';
const presets=new Set(['ritual','mystic','psychic']);
function revelation({preset=null,tone='neutral',eligible=true}={}){
 return {preset,tone,effects:!!eligible&&preset!=='silent'};
}
function illuminate({body,face,preset,tone,faceEffect}){
 if(preset==='silent')return;
 if(presets.has(preset)){body.dataset.revelationEffect=preset;face.classList.add('object-revelation-finale')}
 else faceEffect(face,{tone,enabled:true});
}
root.TabulaToolEffects=Object.freeze({revelation,illuminate});
})(globalThis);
