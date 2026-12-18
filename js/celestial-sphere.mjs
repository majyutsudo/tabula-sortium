// SPHAERA CAELESTIS — geocentric ecliptic longitude diagram, not a local sky chart.
import {sunLongitude,moonLongitude,zodiacPosition,mansionPosition} from './lunar-phase.mjs?v=7';
const C=240;
export function spherePoint(longitude,radius){
 const a=longitude*Math.PI/180;
 return {x:C+radius*Math.cos(a),y:C-radius*Math.sin(a)};
}
export function sphereState(ms){
 const sun=sunLongitude(ms),moon=moonLongitude(ms);
 return {sun:{longitude:sun,zodiac:zodiacPosition(sun)},moon:{longitude:moon,zodiac:zodiacPosition(moon),mansion:mansionPosition(moon)}};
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
export function renderCelestialSphere(state,zodiacGlyphs,planetGlyphs){
 const {sun,moon}=state;
 const stroke='#b89a62',muted='#766342',gold='#e4c995',silver='#ddd8c7';
 let s='<svg class="mc-sphere-svg" viewBox="0 0 480 480" role="img" aria-label="太陽と月の黄道十二宮・月の二十八宿における位置。春分点を右、黄経を反時計回りに表示。" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="480" height="480" rx="4" fill="#0e1d17"/>';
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
  s+=label(spherePoint(a+180/28,169),i+1,'fill="'+(i===moon.mansion.index?'#ffedb9':'#c7b68f')+'" font-size="12" font-family="Georgia,serif"'+(i===moon.mansion.index?' font-weight="bold"':''));
 }
 for(const r of [125,93,61])s+=circle(r,'fill="none" stroke="'+muted+'" stroke-opacity=".68" stroke-dasharray="2 5"');
 // Fixed reference axes; 0 Aries to the right, longitudes counterclockwise.
 for(let i=0;i<4;i++)s+=radial(i*90,26,151,'stroke="'+muted+'" stroke-opacity=".4" stroke-dasharray="2 5"');
 s+=radial(0,151,224,'stroke="#ede0ad" stroke-width="1.5"');
 for(const [body,r,color,g] of [[sun,93,gold,planetGlyphs[3]],[moon,125,silver,planetGlyphs[6]]]){
  s+=radial(body.longitude,27,151,'stroke="'+color+'" stroke-width="1" stroke-opacity=".8"');
  const p=spherePoint(body.longitude,r);
  s+='<circle cx="'+n(p.x)+'" cy="'+n(p.y)+'" r="15" fill="#14231c" stroke="'+color+'" stroke-width="1.2"/>';
  s+=glyph(g.replaceAll('currentColor',color),p,23,'fill="none" color="'+color+'" stroke="'+color+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');
 }
 s+=circle(26,'fill="#14231c" stroke="'+stroke+'" stroke-width="1.1"');
 s+='<circle cx="240" cy="234" r="11" fill="none" stroke="'+stroke+'" stroke-width="1"/><path d="M229 234h22M240 223v22" stroke="'+stroke+'" stroke-width="1"/>';
 s+=label({x:240,y:256},'TERRA','fill="'+gold+'" font-size="9" font-family="Georgia,serif"');
 return s+'</svg>';
}
