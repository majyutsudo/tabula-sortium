import test from 'node:test';
import assert from 'node:assert/strict';
import {elongation,lunarPhase,lunarEvents,moonShadowPath,moonSVG,moonLongitude,zodiacPosition,lunarIngresses,mansionPosition,mansionIngresses} from '../js/lunar-phase.mjs';
import {planetaryClock} from '../js/planetary-clock.mjs';
// NAOJ 2026 almanac, JST:
// https://eco.mtk.nao.ac.jp/koyomi/yoko/2026/rekiyou263.html
const phases=[
 ['2026-12-01T15:09:00+09:00',270],
 ['2026-12-09T09:52:00+09:00',0],
 ['2026-12-17T14:43:00+09:00',90],
 ['2026-12-24T10:28:00+09:00',180],
 ['2026-12-31T03:59:00+09:00',270]
];
const diff=(a,b)=>((a-b+540)%360)-180;
test('December lunar phase events within 15 minutes of NAOJ',()=>{
 for(const [date,angle] of phases){
  const t=Date.parse(date),window=15*60000;
  assert.ok(diff(elongation(t-window),angle)<0,date);
  assert.ok(diff(elongation(t+window),angle)>0,date);
 }
});
test('lunar age is elapsed time since conjunction',()=>{
 const p=lunarPhase(Date.parse('2026-12-18T12:00:00+09:00'));
 assert.ok(Math.abs(p.age-(9+128/1440))<0.02);
 assert.ok(p.waxing&&p.illumination>0.5);
});
// https://eco.mtk.nao.ac.jp/koyomi/yoko/2026/rekiyou264.html
test('Tokyo solar events within three minutes of NAOJ seasonal references',()=>{
 for(const [date,rise,set] of [['2026-01-01','06:51','16:38'],['2026-03-22','05:42','17:54'],['2026-06-20','04:25','19:00'],['2026-09-18','05:25','17:45'],['2026-12-17','06:44','16:30']]){
 const c=planetaryClock(Date.parse(date+'T12:00:00+09:00'),35.6581,139.7414);
 assert.ok(c,date);
 for(const [actual,expected] of [[c.sunrise,rise],[c.sunset,set]])assert.ok(Math.abs(actual-Date.parse(date+'T'+expected+':00+09:00'))<=180000,date);
 assert.equal(c.hours.length,24);
 for(let i=1;i<24;i++)assert.ok(Math.abs(c.hours[i].start-c.hours[i-1].end)<1);
 }
});

test('principal events enumerated in order and within NAOJ tolerance',()=>{
 const start=Date.parse('2026-12-01T00:00:00+09:00'),end=Date.parse('2027-01-01T00:00:00+09:00');
 const result=lunarEvents(start,end);
 assert.deepEqual(result.map(e=>e.angle),phases.map(p=>p[1]));
 for(let i=0;i<result.length;i++){
  assert.ok(Math.abs(result[i].time-Date.parse(phases[i][0]))<15*60000);
  assert.ok(Math.abs(diff(elongation(result[i].time),result[i].angle))<1e-5);
 }
 const split=Date.parse('2026-12-18T00:00:00+09:00');
 const next=lunarEvents(split,end);
 assert.deepEqual(next.map(e=>e.angle),[180,270]);
 assert.deepEqual(lunarEvents(start,split).map(e=>e.angle),[270,0,90]);
});
test('year range includes each crossing exactly once in sequence',()=>{
 const start=Date.UTC(2026,0,1),end=Date.UTC(2027,0,1);
 const result=lunarEvents(start,end);
 assert.ok(result.length>=48&&result.length<=51);
 for(let i=1;i<result.length;i++){
  assert.equal(result[i].angle,(result[i-1].angle+90)%360);
  assert.ok(result[i].time>result[i-1].time);
 }
});

test('lunar shadow has correct new/full and quarter geometry',()=>{
 assert.equal(moonShadowPath(180),'');
 assert.match(moonShadowPath(0),/A48 48 0 1 1 50 98/);
 assert.match(moonShadowPath(90),/A48 48 0 0 0 50 98 A0\.001 48/);
 assert.match(moonShadowPath(270),/A48 48 0 0 1 50 98 A0\.001 48/);
 assert.match(moonSVG({angle:90}),/fill-opacity="\.94"/);
 for(let angle=0;angle<360;angle++)assert.doesNotMatch(moonShadowPath(angle),/NaN|Infinity/);
});

test('tropical zodiac divides the ecliptic into twelve 30-degree signs',()=>{
 for(let i=0;i<12;i++){assert.deepEqual(zodiacPosition(i*30),{index:i,degree:0,longitude:i*30});}
 assert.equal(zodiacPosition(359.99).index,11);
 assert.equal(zodiacPosition(360).index,0);
 assert.equal(zodiacPosition(-1).index,11);
});
test('December geocentric lunar longitude matches JPL Horizons within 0.4 degrees',()=>{
 // JPL Horizons: Moon (301), geocenter (500@399), observer ecliptic longitude of date (31).
 for(const [date,expected,index] of [
 ['2026-12-17T03:00:00Z',353.8563635,11],
 ['2026-12-18T03:00:00Z',6.7041630,0],
 ['2026-12-19T03:00:00Z',19.9985863,0],
 ['2026-12-20T03:00:00Z',33.7876253,1]
 ]){const t=Date.parse(date),lon=moonLongitude(t);
 assert.ok(Math.abs(diff(lon,expected))<0.4,date+' '+lon);
 assert.equal(lunarPhase(t).zodiac.index,index);
 }
});

test('lunar ingress timestamps agree with JPL Horizons and wrap Pisces to Aries',()=>{
 // 10-minute geocentric ecliptic longitude samples (JPL Horizons quantity 31),
 // linearly interpolated across the 0 and 30 degree boundaries.
 const events=lunarIngresses(Date.parse('2026-12-17T03:00:00Z'),Date.parse('2026-12-20T03:00:00Z'));
 assert.deepEqual(events.map(e=>e.index),[0,1]);
 const refs=['2026-12-17T14:34:22Z','2026-12-19T20:29:42Z'];
 for(let i=0;i<events.length;i++){
  const e=events[i];assert.ok(Math.abs(e.time-Date.parse(refs[i]))<15*60000);
  assert.equal(zodiacPosition(moonLongitude(e.time)).index,e.index);
  assert.equal(zodiacPosition(moonLongitude(e.time-1)).index,(e.index+11)%12);
  assert.deepEqual(lunarIngresses(e.time,e.time+1),[e]);
  assert.deepEqual(lunarIngresses(e.time-1,e.time),[]);
 }
});
test('lunar ingress list over one year is chronological and cyclic',()=>{
 const start=Date.UTC(2026,0,1),end=Date.UTC(2027,0,1),events=lunarIngresses(start,end);
 assert.ok(events.length>=159&&events.length<=162);
 for(let i=1;i<events.length;i++){assert.equal(events[i].index,(events[i-1].index+1)%12);assert.ok(events[i].time>events[i-1].time);}
 const split=Date.UTC(2026,6,1);
 assert.deepEqual([...lunarIngresses(start,split),...lunarIngresses(split,end)],events);
});

import {MANSIONS,MANSION_DETAILS} from '../js/lunar-mansions.mjs';
test('28 equal mansion boundaries, names and positions',()=>{
 assert.equal(MANSIONS.length,28);assert.equal(new Set(MANSIONS.map(m=>m[0])).size,28);
 for(let i=0;i<28;i++){const boundary=i*360/28;assert.equal(mansionPosition(boundary).number,i+1);assert.equal(mansionPosition(boundary+1e-6).index,i);if(i)assert.equal(mansionPosition(boundary-1e-6).index,i-1);}
 assert.equal(mansionPosition(360).number,1);assert.equal(mansionPosition(-1).number,28);
 assert.equal(lunarPhase(Date.parse('2026-12-18T03:00:00Z')).mansion.number,1);
});
test('mansion crossing times agree with JPL geocentric longitude samples',()=>{
 const events=mansionIngresses(Date.parse('2026-12-17T03:00:00Z'),Date.parse('2026-12-20T03:00:00Z'));
 assert.deepEqual(events.map(e=>e.index),[0,1,2]);
 const refs=['2026-12-17T14:34:22Z','2026-12-18T14:12:53Z','2026-12-19T13:03:20Z'];
 for(let i=0;i<events.length;i++){const e=events[i];assert.ok(Math.abs(e.time-Date.parse(refs[i]))<15*60000);assert.equal(mansionPosition(moonLongitude(e.time)).index,e.index);assert.equal(mansionPosition(moonLongitude(e.time-1)).index,(e.index+27)%28);assert.deepEqual(mansionIngresses(e.time,e.time+1),[e]);}
});
test('mansion crossings wrap and remain complete over a year',()=>{
 const start=Date.UTC(2026,0,1),end=Date.UTC(2027,0,1),events=mansionIngresses(start,end);
 assert.ok(events.length>370&&events.length<380);
 for(let i=1;i<events.length;i++){assert.equal(events[i].index,(events[i-1].index+1)%28);assert.ok(events[i].time>events[i-1].time);}
 const split=Date.UTC(2026,6,1);assert.deepEqual([...mansionIngresses(start,split),...mansionIngresses(split,end)],events);
});

import {spherePoint,sphereState,renderCelestialSphere} from '../js/celestial-sphere.mjs';
test('celestial sphere uses counterclockwise longitude with spring equinox at right',()=>{
 const near=(p,x,y)=>{assert.ok(Math.abs(p.x-x)<1e-9);assert.ok(Math.abs(p.y-y)<1e-9);};
 near(spherePoint(0,100),340,240);near(spherePoint(90,100),240,140);near(spherePoint(180,100),140,240);near(spherePoint(270,100),240,340);
});
test('celestial diagram shares lunar zodiac, mansion and phase data',()=>{
 const t=Date.parse('2026-12-18T03:00:00Z'),s=sphereState(t),p=lunarPhase(t);
 assert.deepEqual(s.moon.zodiac,p.zodiac);assert.deepEqual(s.moon.mansion,p.mansion);
 assert.ok(Math.abs(diff(s.moon.longitude-s.sun.longitude,p.angle))<1e-9);
 assert.notEqual(sphereState(t+86400000).moon.longitude,s.moon.longitude);
 const svg=renderCelestialSphere(s,Array(12).fill('<path d="M0 0"/>'),Array(7).fill('<path d="M0 0"/>'));
 assert.match(svg,/TERRA/);assert.match(svg,/>28<\/text>/);assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
});

import {planetLongitudes} from '../js/planetary-longitude.mjs';
import {SPHERE_BODIES} from '../js/celestial-sphere.mjs';
test('five planets agree with JPL Horizons geocentric ecliptic longitudes at sampled dates',()=>{
 // JPL Horizons quantity 31, geocenter 500@399; UTC; Mercury, Venus, Mars, Jupiter, Saturn.
 const cases=[['1900-01-01T03:00:00Z',[259.1574854,306.5298084,283.9639835,241.1603256,267.7312811]],['2026-12-18T03:00:00Z',[258.0651056,220.4810232,157.3066230,146.9820982,7.9776740]],['2050-07-01T03:00:00Z',[112.2143351,141.6682937,325.4474366,127.3442976,307.4941026]],['2100-12-31T03:00:00Z',[297.0548188,264.7182009,253.3845373,226.8586611,216.8894973]]];
 for(const [date,refs] of cases){const p=planetLongitudes(Date.parse(date));Object.values(p).forEach((lon,i)=>assert.ok(Math.abs(diff(lon,refs[i]))<0.3,date+' '+i+' '+lon));}
});
test('seven planets are ordered from Moon to Saturn and drawn once each',()=>{
 assert.deepEqual(SPHERE_BODIES.map(p=>p[0]),['moon','mercury','venus','sun','mars','jupiter','saturn']);
 const state=sphereState(Date.parse('2026-12-18T03:00:00Z')),svg=renderCelestialSphere(state,Array(12).fill('<path d="M0 0"/>'),Array(7).fill('<path d="M0 0"/>'));
 for(const [name] of SPHERE_BODIES){assert.ok(Number.isFinite(state[name].longitude));assert.equal(svg.match(new RegExp('data-planet="'+name+'"','g')).length,1);}
 assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
});

import {sphereAspects,ASPECTS} from '../js/celestial-sphere.mjs';
test('major aspects use shortest longitude separation, including wraparound and orb boundaries',()=>{
 const base=Object.fromEntries(SPHERE_BODIES.map(([name])=>[name,{longitude:0}]));
 const pair=(a,b,orb)=>sphereAspects({...base,moon:{longitude:a},mercury:{longitude:b}},orb).find(x=>x.a==='moon'&&x.b==='mercury');
 for(const [angle] of ASPECTS){
  assert.equal(pair(359,(359+angle)%360,0).angle,angle);
 }
 assert.equal(pair(359,1,5).deviation,2);
 assert.equal(pair(359,4,5).deviation,5);
 assert.equal(pair(359,4.01,5),undefined);
 assert.equal(pair(0,270,0).angle,90);
 assert.equal(pair(0,178,2).angle,180);
 assert.equal(sphereAspects(base,0).length,21);
 assert.throws(()=>sphereAspects(base,-1),RangeError);
});
test('aspect chords use equal projected radii and can be hidden without changing positions',()=>{
 const t=Date.parse('2026-12-18T11:00:00Z'),s=sphereState(t);
 const options=[Array(12).fill('<path d="M0 0"/>'),Array(7).fill('<path d="M0 0"/>')];
 const aspects=sphereAspects(s,5),wide=sphereAspects(s,8),narrow=sphereAspects(s,3);
 assert.ok(aspects.length>0);
 assert.ok(wide.length>=aspects.length&&aspects.length>=narrow.length);
 assert.equal(new Set(aspects.map(a=>a.a+'-'+a.b)).size,aspects.length);
 assert.ok(aspects.every(a=>a.deviation<=5));
 const svg=renderCelestialSphere(s,...options,aspects),plain=renderCelestialSphere(s,...options);
 assert.equal((svg.match(/data-aspect="/g)||[]).length,aspects.length);
 assert.doesNotMatch(plain,/data-aspect=/);
 assert.equal((svg.match(/data-planet="/g)||[]).length,7);
 assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
 const [,x,y]=svg.match(/data-aspect="[^"]+"[^>]*><title>[^<]*<\/title><path d="M([\d.]+) ([\d.]+)/);
 assert.ok(Math.abs(Math.hypot(Number(x)-240,Number(y)-240)-144)<.002);
});

import {longitudeRate,planetMotion,aspectMotion} from '../js/celestial-sphere.mjs';
test('longitude rate handles wraparound and classifies motion including near station',()=>{
 assert.ok(Math.abs(longitudeRate(359.9,0.1)-2.4)<1e-8);
 assert.ok(Math.abs(longitudeRate(0.1,359.9)+2.4)<1e-8);
 assert.equal(planetMotion(0.02),'direct');
 assert.equal(planetMotion(-0.02),'retrograde');
 assert.equal(planetMotion(-0.005),'stationary');
 assert.equal(planetMotion(0.01),'stationary');
});
test('aspect motion follows both directed branches and conjunction/opposition wraparound',()=>{
 const motion=(a,b,angle,va=0,vb=1)=>aspectMotion({longitude:a,rate:va},{longitude:b,rate:vb},angle);
 assert.equal(motion(0,59,60),'applying');
 assert.equal(motion(0,61,60),'separating');
 assert.equal(motion(0,299,60),'applying');
 assert.equal(motion(0,301,60),'separating');
 assert.equal(motion(359,0,0,1,0),'applying');
 assert.equal(motion(359,0,0),'separating');
 assert.equal(motion(0,179,180),'applying');
 assert.equal(motion(0,181,180),'separating');
 assert.equal(motion(0,180.005,180),'exact');
 assert.equal(motion(0,119,120,.001,.002),'indeterminate');
 assert.equal(motion(10,8,0,0,-1),'separating');
});
test('computed motion agrees with nearby longitude and aspect changes; retrograde marker is drawn',()=>{
 const t=Date.parse('2026-03-01T11:00:00Z'),s=sphereState(t),later=sphereState(t+60000);
 assert.equal(s.mercury.motion,'retrograde');
 assert.equal(s.sun.motion,'direct');
 for(const [name] of SPHERE_BODIES){
  assert.ok(Number.isFinite(s[name].rate));
  assert.ok(Math.abs(diff(later[name].longitude,s[name].longitude)*1440-s[name].rate)<.015);
 }
 const next=sphereAspects(later,8);
 for(const a of sphereAspects(s,5)){
  const n=next.find(b=>a.a===b.a&&a.b===b.b&&a.angle===b.angle);
  assert.ok(n);
  if(a.motion==='applying')assert.ok(n.deviation<a.deviation);
  if(a.motion==='separating')assert.ok(n.deviation>a.deviation);
 }
 const svg=renderCelestialSphere(s,Array(12).fill('<path d="M0 0"/>'),Array(7).fill('<path d="M0 0"/>'));
 assert.match(svg,/data-motion="retrograde" data-motion-for="mercury"/);
 assert.doesNotMatch(svg,/data-motion-for="sun"/);
 assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
});

import {planetDignities,DIGNITY_REFERENCE} from '../js/celestial-sphere.mjs';
test('traditional seven-planet dignity table matches all twelve signs',()=>{
 // Independent sign-wise fixtures: domicile, exaltation, detriment, fall; null means none.
 const table=[
 ['mars','sun','venus','saturn'],['venus','moon','mars',null],
 ['mercury',null,'jupiter',null],['moon','jupiter','saturn','mars'],
 ['sun',null,'saturn',null],['mercury','mercury','jupiter','venus'],
 ['venus','saturn','mars','sun'],['mars',null,'venus','moon'],
 ['jupiter',null,'mercury',null],['saturn','mars','moon','jupiter'],
 ['saturn',null,'sun',null],['jupiter','venus','mercury','mercury']
 ];
 const keys=['domicile','exaltation','detriment','fall'];
 for(let sign=0;sign<12;sign++)for(const [planet] of SPHERE_BODIES){
  assert.deepEqual(planetDignities(planet,sign),keys.filter((_,i)=>table[sign][i]===planet));
 }
 assert.deepEqual(planetDignities('mercury',5),['domicile','exaltation']);
 assert.deepEqual(planetDignities('mercury',11),['detriment','fall']);
 assert.deepEqual(planetDignities('sun',1),[]);
 assert.equal(Object.keys(DIGNITY_REFERENCE).length,7);
 assert.throws(()=>planetDignities('sun',12),RangeError);
});
test('dignity conditions follow actual zodiac index and chart draws only relevant halos',()=>{
 const s=sphereState(Date.parse('2026-12-18T11:00:00Z'));
 for(const [name] of SPHERE_BODIES)assert.deepEqual(s[name].dignities,planetDignities(name,s[name].zodiac.index,s[name].zodiac.degree));
 const svg=renderCelestialSphere(s,Array(12).fill('<path d="M0 0"/>'),Array(7).fill('<path d="M0 0"/>'));
 for(const [name] of SPHERE_BODIES){
  const halo=svg.match(new RegExp('<circle data-dignity-for="'+name+'"[^>]*>'));
  assert.equal(Boolean(halo),s[name].dignities.some(x=>['domicile','exaltation','detriment','fall'].includes(x)));
  if(halo)assert.equal(halo[0].includes('stroke-dasharray'),s[name].dignities.some(x=>x==='detriment'||x==='fall'));
 }
 assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
});

import {EGYPTIAN_TERMS,CHALDEAN_FACES,degreeRulers} from '../js/celestial-sphere.mjs';
test('Egyptian terms cover every sign without gaps; exact boundaries start next term',()=>{
 const endDegrees=[[6,12,20,25,30],[8,14,22,27,30],[6,12,17,24,30],[7,13,19,26,30],[6,11,18,24,30],[7,17,21,28,30],[6,14,21,28,30],[7,11,19,24,30],[12,17,21,26,30],[7,14,22,26,30],[7,13,20,25,30],[12,16,19,28,30]];
 const expectedRulers=['jupiter venus mercury mars saturn','venus mercury jupiter saturn mars','mercury jupiter venus mars saturn','mars venus mercury jupiter saturn','jupiter venus saturn mercury mars','mercury venus jupiter mars saturn','saturn mercury jupiter venus mars','mars venus mercury jupiter saturn','jupiter venus mercury saturn mars','mercury jupiter venus saturn mars','mercury venus jupiter mars saturn','venus jupiter mercury mars saturn'];
 for(let i=0;i<12;i++){
  const rows=EGYPTIAN_TERMS[i];
  assert.deepEqual(rows.map(r=>r.end),endDegrees[i]);
  assert.equal(rows.map(r=>r.ruler).join(' '),expectedRulers[i]);
  rows.forEach((r,j)=>{
   assert.equal(r.start,j?rows[j-1].end:0);
   assert.equal(degreeRulers(i,r.start).term,r);
   assert.equal(degreeRulers(i,r.end-1e-7).term,r);
  });
 }
 assert.throws(()=>degreeRulers(0,30),RangeError);
});
test('traditional faces follow Mars-first Chaldean sequence and both minor dignities can coexist',()=>{
 const faces=['mars sun venus','mercury moon saturn','jupiter mars sun','venus mercury moon','saturn jupiter mars','sun venus mercury','moon saturn jupiter','mars sun venus','mercury moon saturn','jupiter mars sun','venus mercury moon','saturn jupiter mars'];
 for(let i=0;i<12;i++){
  assert.equal(CHALDEAN_FACES[i].map(x=>x.ruler).join(' '),faces[i]);
  for(let j=0;j<3;j++){assert.equal(degreeRulers(i,j*10).face,CHALDEAN_FACES[i][j]);assert.equal(degreeRulers(i,(j+1)*10-1e-7).face,CHALDEAN_FACES[i][j]);}
 }
 assert.deepEqual(planetDignities('mercury',5,5),['domicile','exaltation','term']);
 assert.deepEqual(planetDignities('venus',0,11),['detriment','term']);
 assert.deepEqual(planetDignities('jupiter',9,8),['fall','term','face']);
});

import {TRIPLICITY_SYSTEMS,triplicityRulers,triplicityRank,solarSect} from '../js/celestial-sphere.mjs';
test('Lilly and Dorothean triplicities retain distinct water rulers and rank exchange',()=>{
 const lilly=[['sun','jupiter'],['venus','moon'],['saturn','mercury'],['mars','mars']];
 const dorothean=[['sun','jupiter','saturn'],['venus','moon','mars'],['saturn','mercury','jupiter'],['venus','mars','moon']];
 for(let i=0;i<12;i++){
  const [day,night]=lilly[i%4],d=dorothean[i%4];
  assert.equal(triplicityRulers(i,'day').primary,day);
  assert.equal(triplicityRulers(i,'night').primary,night);
  assert.equal(triplicityRulers(i,'day').participating,null);
  assert.deepEqual([triplicityRulers(i,'day','dorotheus').primary,triplicityRulers(i,'day','dorotheus').secondary,triplicityRulers(i,'day','dorotheus').participating],d);
  assert.deepEqual([triplicityRulers(i,'night','dorotheus').primary,triplicityRulers(i,'night','dorotheus').secondary,triplicityRulers(i,'night','dorotheus').participating],[d[1],d[0],d[2]]);
 }
 assert.equal(triplicityRank('moon',3,'day','dorotheus'),'participating');
 assert.equal(triplicityRank('mars',3,'day','dorotheus'),'secondary');
 assert.equal(triplicityRank('venus',3,'day','dorotheus'),'primary');
 assert.equal(triplicityRank('venus',3,'day','lilly'),null);
 assert.equal(triplicityRank('mars',3,null,'lilly'),null);
 assert.ok(planetDignities('mars',3,5,'day','lilly').includes('triplicity'));
 assert.ok(!planetDignities('mars',3,5,'day','dorotheus').includes('triplicity'));
});
test('sect follows observation-site sunrise and sunset; unset or polar sites stay unresolved',()=>{
 const loc={lat:35.68,lon:139.76},t=Date.parse('2026-12-18T03:00:00Z');
 assert.equal(solarSect(t,loc),'day');
 assert.equal(solarSect(t+12*3600000,loc),'night');
 assert.equal(solarSect(t,{lat:0,lon:-100}),'night');
 assert.equal(solarSect(t,null),null);
 assert.equal(solarSect(t,{lat:89,lon:0}),null);
 assert.equal(solarSect(t,{lat:100,lon:0}),null);
 for(const sect of ['day','night',null]){
  const s=sphereState(t,sect,'dorotheus');
  for(const [name] of SPHERE_BODIES){
   const b=s[name];
   assert.equal(b.dignities.includes('triplicity'),b.triplicity.primary===name);
   assert.equal(b.triplicityRank,triplicityRank(name,b.zodiac.index,sect,'dorotheus'));
  }
 }
});

test('Agrippa 1533 mansion references retain separate chapter 33 and 46 data',()=>{
 assert.equal(MANSION_DETAILS.length,28);
 for(let i=0;i<28;i++){const d=MANSION_DETAILS[i];assert.equal(d.name,MANSIONS[i][0]);for(const key of ['virtues','purpose','image','material','incense'])assert.ok(d[key],i+1+' '+key);}
 assert.equal(MANSIONS[2][0],'Achoamazone');assert.equal(MANSIONS[22][0],'Sabadola');
 assert.match(MANSION_DETAILS[11].virtues,/収穫と植栽の繁栄/);
 assert.match(MANSION_DETAILS[13].virtues,/航海への助け、陸路の旅の妨げ/);
 assert.match(MANSION_DETAILS[10].image,/投げ矢/);assert.match(MANSION_DETAILS[10].variant,/腕輪/);
 assert.match(MANSION_DETAILS[14].image,/手紙を読む/);assert.match(MANSION_DETAILS[14].variant,/手紙を書く/);
 assert.match(MANSION_DETAILS[23].virtues,/術や技法/);assert.match(MANSION_DETAILS[23].purpose,/家畜/);
});
