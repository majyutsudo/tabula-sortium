/* Shared reading persistence transaction. The instrument owns its snapshot. */
(function(root){'use strict';
const limit=1000;
function save({reading,records,validate,persist,status,success}){
 if(records.length>=limit){status('保存上限の1000件に達しました。');return false}
 if(!validate(reading)){status('占例を保存できません。記録データを確認してください。');return false}
 records.unshift(reading);
 try{if(!persist()){records.shift();return false}}catch(error){records.shift();status('占例を保存できません。保存容量を確認してください。');return false}
 status(success);return true;
}
function kind(reading){return reading?.kind==='lot'?'lot':reading?.kind==='dice'?'dice':'card'}
function restore(reading,adapters){if(!reading)return;return adapters[kind(reading)]?.(reading)}
function singleExport(reading,format){return {format,version:1,kind:'reading',exportedAt:new Date().toISOString(),reading}}
function bundleExport(records,createBundle){return createBundle(records.map(v=>JSON.parse(JSON.stringify(v))))}
root.TabulaToolReadings=Object.freeze({save,limit,kind,restore,singleExport,bundleExport});
})(globalThis);
