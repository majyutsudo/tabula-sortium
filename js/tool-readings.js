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
root.TabulaToolReadings=Object.freeze({save,limit});
})(globalThis);
