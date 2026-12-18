// Private special days: civil-date recurrence, independent of the astronomical calendar.
export const PRIVATE_KEY='tabula.magicClock.privateDays.v1';
export const PRIVATE_COLORS=['blue','gold','green','red','violet','white'];
export const REPEAT_LABEL={once:'一度限り',yearly:'毎年',monthly:'毎月'};
const FORMAT='tabula.private-days',VERSION=1;
const validDate=date=>{
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const year=Number(date.slice(0,4));if(year<1900||year>2100)return false;
 const t=Date.parse(date+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===date;
};
const field=(value,max)=>{if(typeof value!=='string'||value.length>max)throw Error('文字数またはデータ形式が不正です。');return value.trim();};
export function normalizePrivateDay(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('特別日の形式が不正です。');
 const id=field(input.id,100),name=field(input.name,100),date=input.date,repeat=input.repeat,color=input.color,kind=field(input.kind??'',60),description=field(input.description??'',2000),notes=field(input.notes??'',2000);
 if(!/^[a-zA-Z0-9_-]+$/.test(id)||!name||!validDate(date)||!Object.hasOwn(REPEAT_LABEL,repeat)||!PRIVATE_COLORS.includes(color))throw Error('名称・日付・繰り返し・色を確認してください。');
 return {id,name,date,repeat,color,kind,description,notes};
}
export function encodePrivateDays(items){return JSON.stringify({format:FORMAT,version:VERSION,items:items.map(normalizePrivateDay)},null,2);}
export function decodePrivateDays(raw){
 const data=JSON.parse(raw);
 if(data?.format!==FORMAT||data.version!==VERSION||!Array.isArray(data.items))throw Error('独自の特別日の書き出しファイルではありません。');
 const items=data.items.map(normalizePrivateDay);
 if(new Set(items.map(e=>e.id)).size!==items.length)throw Error('同じ識別子が重複しています。');
 return items;
}
export function mergePrivateDays(existing,incoming){
 const out=existing.map(normalizePrivateDay),byId=new Map(out.map(e=>[e.id,e]));
 for(const row of incoming.map(normalizePrivateDay)){
  const old=byId.get(row.id);
  if(old){if(JSON.stringify(old)!==JSON.stringify(row))throw Error('同じ特別日の異なる版が含まれます。既存データは変更していません。');continue;}
  out.push(row);byId.set(row.id,row);
 }
 return out;
}
export function privateDaysForYear(items,year){
 if(!Number.isInteger(year)||year<1900||year>2100)return [];
 const out=[];
 for(const item of items.map(normalizePrivateDay)){
  const dates=item.repeat==='once'?[item.date]:item.repeat==='yearly'?[year+item.date.slice(4)]:Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0')+item.date.slice(7));
  for(const date of dates)if(date.startsWith(String(year)+'-')&&validDate(date))out.push({...item,date,baseDate:item.date,category:'private',kind:item.kind||REPEAT_LABEL[item.repeat]});
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,'ja'));
}
