/* Shared reading persistence transaction. The instrument owns its snapshot. */
(function(root){'use strict';
const limit=1000;
function validRecord(v,validate){try{return !!(v&&typeof v.id==='string'&&v.id.length>0&&v.id.length<=160&&typeof v.name==='string'&&v.name.length<=100&&typeof v.time==='string'&&Number.isFinite(Date.parse(v.time))&&[undefined,'card','dice','lot'].includes(v.kind)&&validate(v))}catch{return false}}
function validCollection(list,validate){return Array.isArray(list)&&list.length<=limit&&list.every(v=>validRecord(v,validate))}
function save({reading,records,validate,persist,status,success,onFailure=()=>{}}){
 if(records.length>=limit){status('保存上限の1000件に達しました。');onFailure('limit');return false}
 if(!validRecord(reading,validate)){status('占例を保存できません。記録データを確認してください。');return false}
 records.unshift(reading);
 let persisted=false;
 try{persisted=!!persist()}catch(error){status('占例を保存できません。保存容量を確認してください。')}
 if(!persisted){records.shift();onFailure('storage');return false}
 status(success);return true;
}
function capture({adapter,id,name,...options}){
 if(!adapter.ready('capture'))return false;
 const reading=adapter.capture(id,name);if(!reading)return false;
 return save({...options,reading,success:adapter.success});
}
function restart(adapter,saved=false){if(typeof adapter?.restart!=='function')return false;return adapter.restart(saved)!==false}
function saveAndRestart(capture,adapter){if(!capture())return false;return restart(adapter,true)}
function kind(reading){return reading?.kind==='lot'?'lot':reading?.kind==='dice'?'dice':'card'}
function restore(reading,adapters){if(!reading)return;const adapter=adapters[kind(reading)];return typeof adapter==='function'?adapter(reading):adapter?.restore?.(reading)}
function singleExport(reading,format){return {format,version:1,kind:'reading',exportedAt:new Date().toISOString(),reading}}
function bundleExport(records,createBundle){return createBundle(records.map(v=>JSON.parse(JSON.stringify(v))))}
root.TabulaToolReadings=Object.freeze({save,capture,restart,saveAndRestart,limit,kind,restore,singleExport,bundleExport,validRecord,validCollection});
})(globalThis);
