// Modern Wiccan / contemporary witchcraft observances, Northern Hemisphere.
// The fixed civil dates are a TABULA convention, not a universal ritual calendar.
const SOURCE='https://www.bop.gov/foia/docs/wiccamanual.pdf';
export const SABBATS=[
 {id:'ostara',latin:'OSTARA',name:'オスタラ',angle:0,description:'春分。春の到来と生長、昼夜の均衡を主題とする現代のサバト。'},
 {id:'beltane',latin:'BELTANE',name:'ベルテイン',angle:45,fixed:'05-01',description:'生命力、豊穣、火を主題とするサバト。五月祭前夜に祝う伝統もある。'},
 {id:'litha',latin:'LITHA',name:'リーサ',angle:90,description:'夏至。太陽の力と盛夏の光を主題とするサバト。'},
 {id:'lughnasadh',latin:'LUGHNASADH',name:'ルグナサ',angle:135,fixed:'08-01',description:'収穫の始まりを祝うサバト。ラマス（Lammas）とも呼ばれる。'},
 {id:'mabon',latin:'MABON',name:'メイボン',angle:180,description:'秋分。収穫と昼夜の均衡を主題とする現代のサバト。'},
 {id:'samhain',latin:'SAMHAIN',name:'サウィン',angle:225,fixed:'10-31',description:'暗い季節への移行と死者を想うサバト。十一月一日を節目とする伝統もある。'},
 {id:'yule',latin:'YULE',name:'ユール',angle:270,description:'冬至。長い夜と太陽の光の回帰を主題とするサバト。'},
 {id:'imbolc',latin:'IMBOLC',name:'インボルク',angle:315,fixed:'02-01',description:'春の兆しと光を主題とするサバト。二月二日に祝う伝統もある。'}
];
const dateKey=(ms,zone)=>new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',...(zone?{timeZone:zone}:{})}).format(ms);
export function sabbatDays(year,solar,zone,mode='customary'){
 const rows=[];
 for(const s of SABBATS){
  const event=solar.find(e=>e.angle===s.angle);
  const timed=mode==='solar'||!s.fixed;
  if(timed&&!event)continue;
  const date=timed?dateKey(event.time,zone):year+'-'+s.fixed;
  if(!date.startsWith(String(year)+'-'))continue;
  rows.push({...s,date,...(timed?{time:event.time}:{}),category:'sabbat',kind:'現代魔女のサバト',source:SOURCE,sourceLabel:'米国連邦刑務所局 Wicca 資料'});
 }
 return rows.sort((a,b)=>a.date.localeCompare(b.date));
}
