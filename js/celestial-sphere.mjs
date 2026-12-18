// SPHAERA CAELESTIS — geocentric ecliptic longitude diagram, not a local sky chart.
import {sunLongitude,moonLongitude,zodiacPosition,mansionPosition} from './lunar-phase.mjs?v=7';
import {planetLongitudes} from './planetary-longitude.mjs?v=1';
import {planetaryClock} from './planetary-clock.mjs';
const C=240;
// Traditional geocentric order, from the Earth outward. Radii are schematic.
export const SPHERE_BODIES=Object.freeze([
 ['moon',6,32,'#ddd8c7'],['mercury',5,50,'#b4c8d0'],['venus',4,68,'#a7c8a4'],['sun',3,86,'#e4c995'],['mars',2,104,'#d99a82'],['jupiter',1,122,'#a5b9db'],['saturn',0,140,'#b6b3b0']
].map(Object.freeze));
// Sign-based essential dignities/debilities, traditional seven-planet scheme.
// William Lilly, Christian Astrology, Book I, table of essential dignities.
// Zodiac indices start at Aries. Detriment/fall oppose domicile/exaltation.
// This is deliberately not a complete essential-dignity score.
export const DIGNITY_REFERENCE=Object.freeze({
 moon:Object.freeze({domicile:Object.freeze([3]),exaltation:1}),
 mercury:Object.freeze({domicile:Object.freeze([2,5]),exaltation:5}),
 venus:Object.freeze({domicile:Object.freeze([1,6]),exaltation:11}),
 sun:Object.freeze({domicile:Object.freeze([4]),exaltation:0}),
 mars:Object.freeze({domicile:Object.freeze([0,7]),exaltation:9}),
 jupiter:Object.freeze({domicile:Object.freeze([8,11]),exaltation:3}),
 saturn:Object.freeze({domicile:Object.freeze([9,10]),exaltation:6})
});
// Egyptian bounds in Ptolemy, Tetrabiblos I. (Robbins trans., p. 97).
// Entries store consecutive widths, not cumulative end degrees.
const EGYPTIAN_WIDTHS=[
 [['jupiter',6],['venus',6],['mercury',8],['mars',5],['saturn',5]],
 [['venus',8],['mercury',6],['jupiter',8],['saturn',5],['mars',3]],
 [['mercury',6],['jupiter',6],['venus',5],['mars',7],['saturn',6]],
 [['mars',7],['venus',6],['mercury',6],['jupiter',7],['saturn',4]],
 [['jupiter',6],['venus',5],['saturn',7],['mercury',6],['mars',6]],
 [['mercury',7],['venus',10],['jupiter',4],['mars',7],['saturn',2]],
 [['saturn',6],['mercury',8],['jupiter',7],['venus',7],['mars',2]],
 [['mars',7],['venus',4],['mercury',8],['jupiter',5],['saturn',6]],
 [['jupiter',12],['venus',5],['mercury',4],['saturn',5],['mars',4]],
 [['mercury',7],['jupiter',7],['venus',8],['saturn',4],['mars',4]],
 [['mercury',7],['venus',6],['jupiter',7],['mars',5],['saturn',5]],
 [['venus',12],['jupiter',4],['mercury',3],['mars',9],['saturn',2]]
];
export const EGYPTIAN_TERMS=Object.freeze(EGYPTIAN_WIDTHS.map(row=>{
 let end=0;return Object.freeze(row.map(([ruler,width])=>{const start=end;end+=width;return Object.freeze({ruler,start,end});}));
}));
// Chaldean faces, beginning with Mars at the first face of Aries (Lilly, CA I).
const FACE_ORDER=['mars','sun','venus','mercury','moon','saturn','jupiter'];
export const CHALDEAN_FACES=Object.freeze(Array.from({length:12},(_,sign)=>Object.freeze(Array.from({length:3},(_,i)=>Object.freeze({ruler:FACE_ORDER[(sign*3+i)%7],start:i*10,end:(i+1)*10})))));
export function degreeRulers(sign,degree){
 if(!Number.isInteger(sign)||sign<0||sign>11||!Number.isFinite(degree)||degree<0||degree>=30)throw new RangeError('Invalid zodiac degree');
 return {term:EGYPTIAN_TERMS[sign].find(t=>degree<t.end),face:CHALDEAN_FACES[sign][Math.floor(degree/10)]};
}
// Triplicity groups by zodiac index modulo four: fire, earth, air, water.
const triplicityTable=rows=>Object.freeze(rows.map(([day,night,participating=null])=>Object.freeze({day,night,participating})));
export const TRIPLICITY_SYSTEMS=Object.freeze({
 lilly:triplicityTable([['sun','jupiter'],['venus','moon'],['saturn','mercury'],['mars','mars']]),
 dorotheus:triplicityTable([['sun','jupiter','saturn'],['venus','moon','mars'],['saturn','mercury','jupiter'],['venus','mars','moon']])
});
// Same approximate sunrise/sunset convention as the planetary clock;
// no guess when an observation site is missing or polar events are unavailable.
export function solarSect(ms,location){
 if(!location||!Number.isFinite(location.lat)||!Number.isFinite(location.lon))return null;
 try{const c=planetaryClock(ms,location.lat,location.lon);return c?(c.current.night?'night':'day'):null;}catch{return null;}
}
export function triplicityRulers(sign,sect=null,system='lilly'){
 const table=TRIPLICITY_SYSTEMS[system];
 if(!table||!Number.isInteger(sign)||sign<0||sign>11||![null,'day','night'].includes(sect))throw new RangeError('Invalid triplicity parameters');
 const row=table[sign%4];
 return {...row,primary:sect?row[sect]:null,secondary:sect&&system==='dorotheus'?row[sect==='day'?'night':'day']:null};
}
export function triplicityRank(name,sign,sect=null,system='lilly'){
 if(!sect)return null;
 const r=triplicityRulers(sign,sect,system);
 if(name===r.primary)return 'primary';
 if(name===r.secondary)return 'secondary';
 if(name===r.participating)return 'participating';
 return null;
}
export const oppositeSign=i=>(i+6)%12;
export function planetDignities(name,sign,degree,sect=null,system='lilly'){
 const ref=DIGNITY_REFERENCE[name];if(!ref||!Number.isInteger(sign)||sign<0||sign>11)throw new RangeError('Invalid dignity position');
 const out=[];
 if(ref.domicile.includes(sign))out.push('domicile');
 if(ref.exaltation===sign)out.push('exaltation');
 if(ref.domicile.some(i=>oppositeSign(i)===sign))out.push('detriment');
 if(oppositeSign(ref.exaltation)===sign)out.push('fall');
 if(degree!==undefined){const {term,face}=degreeRulers(sign,degree);if(term.ruler===name)out.push('term');if(face.ruler===name)out.push('face');}
 if(triplicityRank(name,sign,sect,system)==='primary')out.push('triplicity');
 return out;
}
// Geometric major aspects in ecliptic longitude. The uniform orb is a TABULA display setting.
export const ASPECTS=Object.freeze([
 [0,'合','#e7cc92',''],[60,'六分','#8fbdc0','3 3'],[90,'四分','#d69a8a',''],[120,'三分','#a9c8a0',''],[180,'衝','#d69a8a','6 4']
].map(Object.freeze));
// Rates in degrees per day from a centered two-hour longitude sample.
export const MOTION_THRESHOLD=.01;
export const EXACT_THRESHOLD=.01;
export const signedAngle=delta=>((delta+180)%360+360)%360-180;
export function longitudeRate(before,after,halfStepDays=1/24){
 return signedAngle(after-before)/(2*halfStepDays);
}
export function planetMotion(rate){
 return Math.abs(rate)<=MOTION_THRESHOLD?'stationary':rate<0?'retrograde':'direct';
}
export function aspectMotion(a,b,angle){
 if(!Number.isFinite(a.rate)||!Number.isFinite(b.rate))return null;
 const delta=signedAngle(b.longitude-a.longitude);
 // For an undirected aspect, follow the closest directed branch; conjunction
 // and opposition use circular residuals, avoiding the 0/360 and 180° cusps.
 const target=angle===0||angle===180?angle:(delta<0?-angle:angle);
 const residual=signedAngle(delta-target),relative=b.rate-a.rate;
 if(Math.abs(residual)<=EXACT_THRESHOLD)return 'exact';
 if(Math.abs(relative)<=MOTION_THRESHOLD)return 'indeterminate';
 return residual*relative<0?'applying':'separating';
}
export function sphereAspects(state,orb=5){
 if(!Number.isFinite(orb)||orb<0||orb>15)throw new RangeError('Invalid aspect orb');
 const out=[];
 for(let i=0;i<SPHERE_BODIES.length;i++)for(let j=i+1;j<SPHERE_BODIES.length;j++){
  const a=SPHERE_BODIES[i][0],b=SPHERE_BODIES[j][0];
  const separation=Math.abs(signedAngle(state[b].longitude-state[a].longitude));
  for(const [angle,name,color,dash] of ASPECTS){
   const deviation=Math.abs(separation-angle);
   if(deviation<=orb)out.push({a,b,angle,name,color,dash,separation,deviation,motion:aspectMotion(state[a],state[b],angle)});
  }
 }
 return out.sort((a,b)=>a.deviation-b.deviation);
}
export function spherePoint(longitude,radius){
 const a=longitude*Math.PI/180;
 return {x:C+radius*Math.cos(a),y:C-radius*Math.sin(a)};
}
function longitudes(ms){return {sun:sunLongitude(ms),moon:moonLongitude(ms),...planetLongitudes(ms)};}
export function sphereState(ms,sect=null,system='lilly'){
 const positions=longitudes(ms),before=longitudes(ms-3600000),after=longitudes(ms+3600000),state={};
 for(const [name,longitude] of Object.entries(positions)){
  const rate=longitudeRate(before[name],after[name]);
  const zodiac=zodiacPosition(longitude);
  state[name]={longitude,zodiac,rate,motion:planetMotion(rate),dignities:planetDignities(name,zodiac.index,zodiac.degree,sect,system),triplicity:triplicityRulers(zodiac.index,sect,system),triplicityRank:triplicityRank(name,zodiac.index,sect,system),...degreeRulers(zodiac.index,zodiac.degree)};
  if(name==='moon')state[name].mansion=mansionPosition(longitude);
 }
 return state;
}
const n=v=>Number(v.toFixed(3));
const xy=p=>n(p.x)+' '+n(p.y);
const circle=(r,attrs='')=>'<circle cx="240" cy="240" r="'+r+'" '+attrs+'/>';
const radial=(a,r1,r2,attrs='')=>'<path d="M'+xy(spherePoint(a,r1))+' L'+xy(spherePoint(a,r2))+'" '+attrs+'/>';
function sector(start,end,inner,outer,attrs){
 const a=spherePoint(start,outer),b=spherePoint(end,outer),c=spherePoint(end,inner),d=spherePoint(start,inner);
 return '<path d="M'+xy(a)+' A'+outer+' '+outer+' 0 0 0 '+xy(b)+' L'+xy(c)+' A'+inner+' '+inner+' 0 0 1 '+xy(d)+'Z" '+attrs+'/>';
}
function glyph(markup,p,size,attrs=''){
 return '<g transform="translate('+xy(p)+') scale('+size/32+') translate(-16 -16)" '+attrs+'>'+markup+'</g>';
}
const label=(p,txt,attrs='')=>'<text x="'+n(p.x)+'" y="'+n(p.y)+'" text-anchor="middle" dominant-baseline="central" '+attrs+'>'+txt+'</text>';
export function renderCelestialSphere(state,zodiacGlyphs,planetGlyphs,aspects=[]){
 const {sun,moon}=state;
 const stroke='#b89a62',muted='#766342',gold='#e4c995',silver='#ddd8c7';
 let s='<svg class="mc-sphere-svg" viewBox="0 0 480 480" role="img" aria-label="七惑星の黄道十二宮・月の二十八宿における位置。春分点を右、黄経を反時計回りに表示。" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="480" height="480" rx="4" fill="#0e1d17"/>';
 s+=circle(231,'fill="none" stroke="'+stroke+'" stroke-width=".8"');
 s+=sector(moon.zodiac.index*30,(moon.zodiac.index+1)*30,187,224,'fill="#7f7545" fill-opacity=".34"');
 s+=sector(moon.mansion.index*360/28,(moon.mansion.index+1)*360/28,151,187,'fill="#9e8955" fill-opacity=".42"');
 for(let i=0;i<360;i+=5)s+=radial(i,i%30===0?226:228,231,'stroke="'+stroke+'" stroke-opacity=".65" stroke-width=".7"');
 for(const r of [224,187,151])s+=circle(r,'fill="none" stroke="'+stroke+'" stroke-width="1"');
 for(let i=0;i<12;i++){
  s+=radial(i*30,187,224,'stroke="'+stroke+'" stroke-width=".9"');
  s+=glyph(zodiacGlyphs[i],spherePoint(i*30+15,206),25,'fill="none" stroke="'+gold+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');
 }
 for(let i=0;i<28;i++){
  const a=i*360/28;s+=radial(a,151,187,'stroke="'+muted+'" stroke-width=".9"');
  s+=label(spherePoint(a+180/28,169),i+1,'fill="'+(i===moon.mansion.index?'#ffedb9':'#c7b68f')+'" font-size="17" font-family="Georgia,serif"'+(i===moon.mansion.index?' font-weight="bold"':''));
 }
 for(const [,,r] of SPHERE_BODIES)s+=circle(r,'fill="none" stroke="'+muted+'" stroke-opacity=".68" stroke-width=".8"');
 // Fixed reference axes; 0 Aries to the right, longitudes counterclockwise.
 for(let i=0;i<4;i++)s+=radial(i*90,18,151,'stroke="'+muted+'" stroke-opacity=".4" stroke-dasharray="2 5"');
 s+=radial(0,151,224,'stroke="#ede0ad" stroke-width="1.5"');
 // Aspect chords use a single projected radius, not the unequal schematic planetary orbits.
 if(aspects.length){
  s+='<g class="mc-aspect-lines" fill="none" stroke-linecap="round">';
  for(const a of aspects){
   const p=spherePoint(state[a.a].longitude,144),q=spherePoint(state[a.b].longitude,144);
   s+='<g data-aspect="'+a.angle+'" stroke="'+a.color+'" stroke-opacity=".85"><title>'+a.a+' / '+a.b+' — '+a.angle+'° (orb '+a.deviation.toFixed(1)+'°)</title>';
   s+='<path d="M'+xy(p)+' L'+xy(q)+'" stroke-width="1.6"'+(a.dash?' stroke-dasharray="'+a.dash+'"':'')+'/>';
   if(a.angle===0){const x=(p.x+q.x)/2,y=(p.y+q.y)/2;s+='<circle cx="'+n(x)+'" cy="'+n(y)+'" r="4" stroke-width="1.5"/>';}
   else for(const v of [p,q])s+='<circle cx="'+n(v.x)+'" cy="'+n(v.y)+'" r="1.7" fill="'+a.color+'" stroke="none"/>';
   s+='</g>';
  }
  s+='</g>';
 }
 // Render the pointers as a separate layer so no pointer cuts through another glyph.
 for(const [name,,r,color] of SPHERE_BODIES)s+=radial(state[name].longitude,r+9,151,'stroke="'+color+'" stroke-width=".85" stroke-opacity=".52"');
 for(const [name,index,r,color] of SPHERE_BODIES){
  const p=spherePoint(state[name].longitude,r),g=planetGlyphs[index];
  s+='<g data-planet="'+name+'"><title>'+name.toUpperCase()+' '+state[name].longitude.toFixed(2)+'°</title><circle cx="'+n(p.x)+'" cy="'+n(p.y)+'" r="8.6" fill="#14231c" stroke="'+color+'" stroke-width="1.2"/>';
  const dignities=state[name].dignities||[],positive=dignities.some(d=>d==='domicile'||d==='exaltation'),negative=dignities.some(d=>d==='detriment'||d==='fall');
  if(positive||negative)s+='<circle data-dignity-for="'+name+'" cx="'+n(p.x)+'" cy="'+n(p.y)+'" r="10.6" fill="none" stroke="'+(positive?'#f7db95':'#e3a193')+'" stroke-width="1.3"'+(negative?' stroke-dasharray="2 2"':'')+'/>';
  s+=glyph(g.replaceAll('currentColor',color),p,13.5,'fill="none" color="'+color+'" stroke="'+color+'" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"')+'</g>';
 }
 // Small tangential badges sit on the same orbit, away from adjacent radial tracks.
 for(const [name,,r] of SPHERE_BODIES){
  const b=state[name];if(b.motion!=='retrograde'&&b.motion!=='stationary')continue;
  const p=spherePoint(b.longitude-12/r*180/Math.PI,r),mark=b.motion==='retrograde'?'R':'S',ink=b.motion==='retrograde'?'#f3baaa':'#e4c995';
  s+='<g data-motion="'+b.motion+'" data-motion-for="'+name+'"><title>'+name.toUpperCase()+' '+mark+'</title><circle cx="'+n(p.x)+'" cy="'+n(p.y)+'" r="5.6" fill="#14231c" stroke="'+ink+'" stroke-width=".8"/>'+label(p,mark,'fill="'+ink+'" font-size="8.5" font-family="Georgia,serif" font-weight="bold"')+'</g>';
 }
 s+=circle(18,'fill="#14231c" stroke="'+stroke+'" stroke-width="1.1"');
 s+='<circle cx="240" cy="236" r="7.5" fill="none" stroke="'+stroke+'" stroke-width="1"/><path d="M232.5 236h15M240 228.5v15" stroke="'+stroke+'" stroke-width="1"/>';
 s+=label({x:240,y:251},'TERRA','fill="'+gold+'" font-size="9" font-family="Georgia,serif"');
 return s+'</svg>';
}
