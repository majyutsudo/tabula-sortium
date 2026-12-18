// Low-order geocentric ecliptic longitude approximation, degrees.
const day=86400000, rad=Math.PI/180, mod=x=>((x%360)+360)%360, sin=x=>Math.sin(x*rad);
function longitudes(ms){
 const d=ms/day-10956;
 const M=mod(356.0470+0.9856002585*d), S=mod(282.9404+0.0000470935*d+M);
 const sun=S+1.915*sin(M)+0.020*sin(2*M);
 const L=mod(218.316+13.176396*d-13.176396*1.5),
 A=mod(134.963+13.064993*(d-1.5)), D=mod(297.850+12.190749*(d-1.5)), F=mod(93.272+13.229350*(d-1.5));
 const moon=L+6.289*sin(A)+1.274*sin(2*D-A)+0.658*sin(2*D)+0.214*sin(2*A)-0.186*sin(M)-0.114*sin(2*F)+0.059*sin(2*D-2*A)+0.057*sin(2*D-M-A)+0.053*sin(2*D+A);
 return {moon:mod(moon),sun:mod(sun)};
}
export function sunLongitude(ms){return longitudes(ms).sun;}
export function moonLongitude(ms){return longitudes(ms).moon;}
export function elongation(ms){const {moon,sun}=longitudes(ms);return mod(moon-sun);}
// Tropical zodiac: 0 degrees at the vernal equinox, twelve equal 30-degree sectors.
export function zodiacPosition(longitude){
 const lon=mod(longitude),index=Math.floor(lon/30);
 return {index,degree:lon-index*30,longitude:lon};
}
// Equal 28-part mansion model; practical tropical adaptation of Agrippa II.33.
// Compare boundaries using exact multiples of 360/28 rather than rounded arcminutes.
export function mansionPosition(longitude){
 const lon=longitude>=0&&longitude<360?longitude:mod(longitude);
 let index=0;while(index<27&&lon>=(index+1)*360/28)index++;
 return {index,number:index+1,degree:lon-index*360/28,longitude:lon};
}
// Entries into equal sectors, first integer UTC millisecond of each crossing.
// Interval [start,end); the six-hour steps are shorter than any sign transit.
function sectorIngresses(start,end,position,count){
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return [];
 const events=[],step=day/4,first=Math.ceil(start),last=Math.ceil(end)-1;
 if(last<first)return events;
 let lo=first-1,from=position(moonLongitude(lo)).index;
 while(lo<last){
  const hi=Math.min(last,lo+step),to=position(moonLongitude(hi)).index;
  if(from!==to){
   const index=(from+1)%count;
   let left=lo,right=hi;
   while(right-left>1){const mid=Math.floor((left+right)/2);if(position(moonLongitude(mid)).index===from)left=mid;else right=mid;}
   events.push({index,time:right});
  }
  lo=hi;from=to;
 }
 return events;
}
export function lunarIngresses(start,end){return sectorIngresses(start,end,zodiacPosition,12);}
export function mansionIngresses(start,end){return sectorIngresses(start,end,mansionPosition,28);}
// Principal geocentric phase crossings, UTC milliseconds; interval [start,end).
// Sample in six-hour steps, then bisect the unwrapped longitude crossing.
export function lunarEvents(start,end){
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return [];
 const events=[],step=day/4;
 const diff=(a,b)=>mod(a-b+180)-180;
 let lo=start-1,a=elongation(lo);
 while(lo<end){
  const hi=Math.min(end,lo+step),b=elongation(hi);
  for(const angle of [0,90,180,270]){
   if(diff(a,angle)<0&&diff(b,angle)>=0&&diff(b,a)>0&&diff(b,angle)<30){
    let left=lo,right=hi;
    while(right-left>1){const mid=(left+right)/2;if(diff(elongation(mid),angle)<0)left=mid;else right=mid;}
    if(right>=start&&right<end)events.push({angle,time:right});
   }
  }
  lo=hi;a=b;
 }
 return events.sort((a,b)=>a.time-b.time);
}
export function lunarPhase(ms){
 const angle=elongation(ms);let lo=ms-32*day,hi=ms;
 // Locate the most recent wrap from 360 to zero.
 for(let t=ms-day;t>=ms-32*day;t-=day){if(elongation(t)>elongation(t+day)){lo=t;hi=t+day;break;}}
 for(let i=0;i<30;i++){const mid=(lo+hi)/2;if(elongation(mid)>180)lo=mid;else hi=mid;}
 return {angle,zodiac:zodiacPosition(moonLongitude(ms)),mansion:mansionPosition(moonLongitude(ms)),age:(ms-hi)/day,illumination:(1-Math.cos(angle*rad))/2,waxing:angle<180};
}
// Shadow is the complement of the illuminated lune. The terminator is
// a projected ellipse: its horizontal semiaxis is R * |cos(elongation)|.
export function moonShadowPath(angle){
 const a=mod(angle),c=-Math.cos(a*rad),r=Math.max(.001,Math.abs(c)*48),wax=a>=180;
 if(Math.abs(a-180)<1e-8)return '';
 if(a<1e-8||360-a<1e-8)return 'M50 2 A48 48 0 1 1 50 98 A48 48 0 1 1 50 2Z';
 return 'M50 2 A48 48 0 0 '+(wax?1:0)+' 50 98 A'+r+' 48 0 0 '+(wax?(c>0?0:1):(c>0?1:0))+' 50 2Z';
}
export function moonSVG(p){
 const shadow=moonShadowPath(p.angle);
 return '<svg class="mc-moon-disc" viewBox="0 0 100 100" aria-hidden="true"><path d="'+shadow+'" fill="#0b1110" fill-opacity=".94"/><circle cx="50" cy="50" r="48" fill="none" stroke="#a38e68" stroke-opacity=".64" stroke-width=".8"/></svg>';
}
