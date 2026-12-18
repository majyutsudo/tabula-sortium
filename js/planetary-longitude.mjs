// Approximate geocentric tropical longitudes (mean ecliptic/equinox of date).
// Orbital elements and Jupiter/Saturn perturbation terms: Paul Schlyter,
// https://stjarnhimlen.se/comp/ppcomp.html, sections 4, 8, 10 and 11.
// No light-time, aberration, or nutation correction; intended for 1900–2100.
const DAY=86400000, RAD=Math.PI/180;
const mod=x=>((x%360)+360)%360;
const sin=x=>Math.sin(x*RAD), cos=x=>Math.cos(x*RAD);
const atan=(y,x)=>Math.atan2(y,x)/RAD;
// Ascending node, inclination, argument of perihelion, axis, eccentricity, mean anomaly;
// each entry is [epoch value, daily rate].
const elements={
 mercury:[[48.3313,3.24587e-5],[7.0047,5e-8],[29.1241,1.01444e-5],[.387098,0],[.205635,5.59e-10],[168.6562,4.0923344368]],
 venus:[[76.6799,2.46590e-5],[3.3946,2.75e-8],[54.8910,1.38374e-5],[.723330,0],[.006773,-1.302e-9],[48.0052,1.6021302244]],
 mars:[[49.5574,2.11081e-5],[1.8497,-1.78e-8],[286.5016,2.92961e-5],[1.523688,0],[.093405,2.516e-9],[18.6021,.5240207766]],
 jupiter:[[100.4542,2.76854e-5],[1.3030,-1.557e-7],[273.8777,1.64505e-5],[5.20256,0],[.048498,4.469e-9],[19.8950,.0830853001]],
 saturn:[[113.6634,2.38980e-5],[2.4886,-1.081e-7],[339.3939,2.97661e-5],[9.55475,0],[.055546,-9.499e-9],[316.9670,.0334442282]],
 sun:[[0,0],[0,0],[282.9404,4.70935e-5],[1,0],[.016709,-1.151e-9],[356.0470,.9856002585]]
};
function orbit(name,d){
 const [N,i,w,a,e,M]=elements[name].map(([v,rate])=>v+rate*d);
 const m=mod(M)*RAD;
 let E=m;for(let j=0;j<8;j++)E-=(E-e*Math.sin(E)-m)/(1-e*Math.cos(E));
 const xv=a*(Math.cos(E)-e),yv=a*Math.sqrt(1-e*e)*Math.sin(E),r=Math.hypot(xv,yv),v=atan(yv,xv),u=v+w;
 const x=r*(cos(N)*cos(u)-sin(N)*sin(u)*cos(i));
 const y=r*(sin(N)*cos(u)+cos(N)*sin(u)*cos(i));
 const z=r*sin(u)*sin(i);
 return {x,y,z,r,M:mod(M)};
}
export function planetLongitudes(ms){
 const d=ms/DAY-10956;
 const sun=orbit('sun',d),j=orbit('jupiter',d),s=orbit('saturn',d),Mj=j.M,Ms=s.M;
 const jlon=-.332*sin(2*Mj-5*Ms-67.6)-.056*sin(2*Mj-2*Ms+21)+.042*sin(3*Mj-5*Ms+21)-.036*sin(Mj-2*Ms)+.022*cos(Mj-Ms)+.023*sin(2*Mj-3*Ms+52)-.016*sin(Mj-5*Ms-69);
 const slon=.812*sin(2*Mj-5*Ms-67.6)-.229*cos(2*Mj-4*Ms-2)+.119*sin(Mj-2*Ms-3)+.046*sin(2*Mj-6*Ms-69)+.014*sin(Mj-3*Ms+32);
 const slat=-.020*cos(2*Mj-4*Ms-2)+.018*sin(2*Mj-6*Ms-49);
 const coords={mercury:orbit('mercury',d),venus:orbit('venus',d),mars:orbit('mars',d),jupiter:j,saturn:s};
 const out={};
 for(const [name,p] of Object.entries(coords)){
  const lon=atan(p.y,p.x)+(name==='jupiter'?jlon:name==='saturn'?slon:0);
  const lat=atan(p.z,Math.hypot(p.x,p.y))+(name==='saturn'?slat:0);
  const x=p.r*cos(lon)*cos(lat)+sun.x,y=p.r*sin(lon)*cos(lat)+sun.y;
  out[name]=mod(atan(y,x));
 }
 return out;
}
