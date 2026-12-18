// Approximate geocentric stations from the same longitude model as the celestial sphere.
import {planetLongitudes} from './planetary-longitude.mjs?v=1';
import {longitudeRate} from './celestial-sphere.mjs?v=8';
const DAY=86400000,HOUR=3600000;
const NAMES={mercury:'水星',venus:'金星',mars:'火星',jupiter:'木星',saturn:'土星'};
const rates=t=>{const a=planetLongitudes(t-HOUR),b=planetLongitudes(t+HOUR);return Object.fromEntries(Object.keys(NAMES).map(p=>[p,longitudeRate(a[p],b[p])]));};
export function retrogradeTransitions(start,end){
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return [];
 const rows=[];let lo=start-1,a=rates(lo);
 while(lo<end){
  const hi=Math.min(lo+DAY,end),b=rates(hi);
  for(const planet of Object.keys(NAMES)){
   const retro=b[planet]<0;if((a[planet]<0)===retro)continue;
   let l=lo,r=hi;
   while(r-l>1){const mid=Math.floor((l+r)/2);if((rates(mid)[planet]<0)===retro)r=mid;else l=mid;}
   if(r>=start&&r<end)rows.push({planet,retro,time:r});
  }
  lo=hi;a=b;
 }
 return rows.sort((a,b)=>a.time-b.time);
}
export function retrogradeDaysForYear(year,zone){
 const fmt=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',...(zone?{timeZone:zone}:{})});
 const date=t=>fmt.format(t);
 const rows=retrogradeTransitions(Date.UTC(year,0,1)-200*DAY,Date.UTC(year+1,0,1)+200*DAY);
 return rows.filter(e=>date(e.time).startsWith(year+'-')).map(e=>{
  const same=rows.filter(x=>x.planet===e.planet);
  const i=same.indexOf(e),pair=same[i+(e.retro?1:-1)];
  const period=pair?'逆行期間の目安：'+date(e.retro?e.time:pair.time)+' ～ '+date(e.retro?pair.time:e.time)+'。':'';
  return {...e,date:date(e.time),name:NAMES[e.planet]+(e.retro?'の逆行開始':'の順行復帰'),category:'astronomy',kind:'惑星の留・逆行',description:period+'地心黄経の変化率が符号を変える留の近似時刻。天球図と同じ近似計算を用いるため、精密暦とは日時が異なる場合があります。'};
 });
}
