/* HOROLOGIUM MAGICUM: approximate solar events and unequal planetary hours.
   UTC instants throughout; longitude east-positive. No network or location access. */
export const ORDER=Object.freeze(['Saturn','Jupiter','Mars','Sun','Venus','Mercury','Moon']);
const DAY=86400000, RAD=Math.PI/180, J1970=2440587.5;
const mod=(x,n)=>((x%n)+n)%n;
export function solarEvents(date,lat,lon){
 if(!Number.isFinite(date)||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw new RangeError('Invalid date or coordinates');
 const jd=date/DAY+J1970;
 const n=Math.round(jd-2451545.0009+lon/360);
 const j=2451545.0009-lon/360+n;
 const m=mod(357.5291+0.98560028*(j-2451545),360)*RAD;
 const c=1.9148*Math.sin(m)+0.0200*Math.sin(2*m)+0.0003*Math.sin(3*m);
 const l=mod(m/RAD+c+180+102.9372,360)*RAD;
 const transit=j+0.0053*Math.sin(m)-0.0069*Math.sin(2*l);
 const dec=Math.asin(Math.sin(l)*Math.sin(23.44*RAD));
 const cosH=(Math.sin(-0.833*RAD)-Math.sin(lat*RAD)*Math.sin(dec))/(Math.cos(lat*RAD)*Math.cos(dec));
 if(!Number.isFinite(cosH)||Math.abs(cosH)>=1)return null;
 const h=Math.acos(cosH)/(2*Math.PI);
 return {sunrise:(transit-h-J1970)*DAY,sunset:(transit+h-J1970)*DAY};
}
export function planetaryClock(now,lat,lon){
 const days=[];
 for(let d=-2;d<=2;d++){const e=solarEvents(now+d*DAY,lat,lon);if(e)days.push(e);}
 days.sort((a,b)=>a.sunrise-b.sunrise);
 const i=days.findIndex((e,i)=>e.sunrise<=now&&days[i+1]?.sunrise>now);
 if(i<0||days[i+1].sunrise-days[i].sunrise>DAY*1.5)return null;
 const a=days[i],b=days[i+1];
 // The weekday is that of sunrise in local mean solar time, not midnight at the viewer.
 const weekday=new Date(a.sunrise+lon/360*DAY).getUTCDay();
 const ruler=[3,6,2,5,1,4,0][weekday];
 const hours=Array.from({length:24},(_,k)=>{
 const night=k>=12,base=night?a.sunset:a.sunrise,end=night?b.sunrise:a.sunset;
 const duration=(end-base)/12,start=base+(k%12)*duration;
 return {number:k+1,planet:ORDER[(ruler+k)%7],start,end:start+duration,night};
 });
 const current=hours.find(h=>now>=h.start&&now<h.end);
 return current?{dayRuler:ORDER[ruler],sunrise:a.sunrise,sunset:a.sunset,nextSunrise:b.sunrise,hours,current,remainingMs:current.end-now}:null;
}
