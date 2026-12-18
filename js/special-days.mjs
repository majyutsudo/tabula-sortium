// Special days: solar terms and Japanese seasonal civil dates (Gregorian calendar).
import {sunLongitude,lunarEvents} from './lunar-phase.mjs?v=7';
import {culturalSpecialDays} from './cultural-special-days.mjs?v=3';
import {sabbatDays} from './sabbat-days.mjs?v=2';
import {retrogradeDaysForYear} from './retrograde-calendar.mjs?v=1';
import {eclipseDaysForYear} from './eclipse-days.mjs?v=1';
import {deityDaysForYear} from './deity-days.mjs?v=1';
const DAY=86400000, mod=x=>((x%360)+360)%360;
const TERMS=['春分','清明','穀雨','立夏','小満','芒種','夏至','小暑','大暑','立秋','処暑','白露','秋分','寒露','霜降','立冬','小雪','大雪','冬至','小寒','大寒','立春','雨水','啓蟄'];
const SOLAR=TERMS.map((name,i)=>({name,angle:i*15,category:i%6===0?'astronomy':'calendar',kind:'二十四節気'}));
const EXTRA=[[27,'土用入り（春）'],[80,'入梅'],[100,'半夏生'],[117,'土用入り（夏）'],[207,'土用入り（秋）'],[297,'土用入り（冬）']].map(([angle,name])=>({name,angle,category:'calendar',kind:'雑節'}));
const diff=(a,b)=>mod(a-b+180)-180;
const dateKey=(ms,zone)=>new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',...(zone?{timeZone:zone}:{})}).format(ms);
const moveDate=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*DAY).toISOString().slice(0,10);
// Crossings of the same approximate tropical solar longitude used by the celestial display.
export function solarSpecialEvents(start,end){
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return [];
 const out=[];let lo=start-1,a=sunLongitude(lo);
 while(lo<end){
  const hi=Math.min(end,lo+DAY),b=sunLongitude(hi);
  for(const item of [...SOLAR,...EXTRA]){
   if(diff(a,item.angle)<0&&diff(b,item.angle)>=0&&diff(b,a)>0&&diff(b,item.angle)<2){
    let l=lo,r=hi;
    while(r-l>1){const m=Math.floor((l+r)/2);if(diff(sunLongitude(m),item.angle)<0)l=m;else r=m;}
    if(r>=start&&r<end)out.push({...item,time:r});
   }
  }
  lo=hi;a=b;
 }
 return out.sort((a,b)=>a.time-b.time);
}
// Ritual candidate dates, not a universal schedule; use the same phase instants as the lunar calendar.
export function esbatDaysForYear(year,zone){
 if(!Number.isInteger(year)||year<1900||year>2100)return [];
 const start=Date.UTC(year,0,1)-2*DAY,end=Date.UTC(year+1,0,1)+2*DAY;
 return lunarEvents(start,end).filter(e=>e.angle===0||e.angle===180).map(e=>({
  category:'esbat',kind:'月の祭儀',angle:e.angle,time:e.time,date:dateKey(e.time,zone),
  name:e.angle===180?'満月のエスバト':'新月のエスバト',
  description:e.angle===180?'満月に合わせて行う月の祭儀の候補日。月の女神を讃える儀礼や魔術に結びつける伝統がある。':'新月に合わせて行う月の祭儀の候補日。静思や新たな周期の始まりを主題とする伝統がある。'
 })).filter(e=>e.date.startsWith(String(year)+'-'));
}
// Solar events follow the device zone; traditional Japanese civil dates follow Japan's calendar.
export function specialDaysForYear(year,zone,sabbatMode='customary'){
 if(!Number.isInteger(year)||year<1900||year>2100)return [];
 const start=Date.UTC(year,0,1)-2*DAY,end=Date.UTC(year+1,0,1)+2*DAY;
 const solar=solarSpecialEvents(start,end);
 const result=solar.map(e=>({...e,date:dateKey(e.time,zone)}));
 const add=(name,date,kind,description)=>result.push({name,date,category:'calendar',kind,description,japan:true});
 const jp=angle=>{const e=solar.find(e=>e.angle===angle);return e?dateKey(e.time,'Asia/Tokyo'):null;};
 const spring=jp(315);
 if(spring){
  add('節分',moveDate(spring,-1),'雑節','立春の前日');
  add('八十八夜',moveDate(spring,87),'雑節','立春を第1日とする88日目');
  add('二百十日',moveDate(spring,209),'雑節','立春を第1日とする210日目');
 }
 for(const [angle,name] of [[0,'春の彼岸入り'],[180,'秋の彼岸入り']]){
  const d=jp(angle);if(d)add(name,moveDate(d,-3),'雑節','春分・秋分の3日前から7日間');
 }
 add('夏越の祓',year+'-06-30','年中行事','六月の大祓（一般的な日付）');
 add('年越の祓',year+'-12-31','年中行事','十二月の大祓（一般的な日付）');
 const esbats=esbatDaysForYear(year,zone);
 return [...result,...culturalSpecialDays(year),...sabbatDays(year,solar,zone,sabbatMode),...esbats,...deityDaysForYear(year,esbats),...retrogradeDaysForYear(year,zone),...eclipseDaysForYear(year,zone)].filter(e=>e.date.startsWith(String(year)+'-')).sort((a,b)=>a.date.localeCompare(b.date)||(a.time??0)-(b.time??0)||a.name.localeCompare(b.name,'ja'));
}
