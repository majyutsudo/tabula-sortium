// Low-order geocentric ecliptic longitude approximation, degrees.
const day=86400000, rad=Math.PI/180, mod=x=>((x%360)+360)%360, sin=x=>Math.sin(x*rad);
export function elongation(ms){
 const d=ms/day-10956;
 const M=mod(356.0470+0.9856002585*d), S=mod(282.9404+0.0000470935*d+M);
 const sun=S+1.915*sin(M)+0.020*sin(2*M);
 const L=mod(218.316+13.176396*d-13.176396*1.5),
 A=mod(134.963+13.064993*(d-1.5)), D=mod(297.850+12.190749*(d-1.5)), F=mod(93.272+13.229350*(d-1.5));
 const moon=L+6.289*sin(A)+1.274*sin(2*D-A)+0.658*sin(2*D)+0.214*sin(2*A)-0.186*sin(M)-0.114*sin(2*F)+0.059*sin(2*D-2*A)+0.057*sin(2*D-M-A)+0.053*sin(2*D+A);
 return mod(moon-sun);
}
export function lunarPhase(ms){
 const angle=elongation(ms);let lo=ms-32*day,hi=ms;
 // Locate the most recent wrap from 360 to zero.
 for(let t=ms-day;t>=ms-32*day;t-=day){if(elongation(t)>elongation(t+day)){lo=t;hi=t+day;break;}}
 for(let i=0;i<30;i++){const mid=(lo+hi)/2;if(elongation(mid)>180)lo=mid;else hi=mid;}
 return {angle,age:(ms-hi)/day,illumination:(1-Math.cos(angle*rad))/2,waxing:angle<180};
}
export function moonSVG(p){
 const c=Math.cos(p.angle*rad),r=Math.max(.001,Math.abs(c)*48),wax=p.waxing;
 const path='M50 2 A48 48 0 0 '+(wax?1:0)+' 50 98 A'+r+' 48 0 0 '+(wax?(c>0?0:1):(c>0?1:0))+' 50 2Z';
 return '<svg class="mc-moon-disc" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#26332c" stroke="#8e805e" stroke-width="1"/><path d="'+path+'" fill="#e4d7b6"/></svg>';
}
