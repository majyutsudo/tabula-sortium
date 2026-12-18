import {test} from 'node:test';
import assert from 'node:assert/strict';
import {solarSpecialEvents,specialDaysForYear} from '../js/special-days.mjs';
import {sunLongitude,lunarEvents} from '../js/lunar-phase.mjs';
test('2026 solar terms agree with NAOJ dates and approximate times within 25 minutes',()=>{
 const refs=[[285,'01-05T17:23'],[300,'01-20T10:45'],[315,'02-04T05:02'],[330,'02-19T00:52'],[345,'03-05T22:59'],[0,'03-20T23:46'],[15,'04-05T03:40'],[30,'04-20T10:39'],[45,'05-05T20:49'],[60,'05-21T09:37'],[75,'06-06T00:48'],[90,'06-21T17:25'],[105,'07-07T10:57'],[120,'07-23T04:13'],[135,'08-07T20:43'],[150,'08-23T11:19'],[165,'09-07T23:41'],[180,'09-23T09:05'],[195,'10-08T15:29'],[210,'10-23T18:38'],[225,'11-07T18:52'],[240,'11-22T16:23'],[255,'12-07T11:53'],[270,'12-22T05:50']];
 const rows=specialDaysForYear(2026,'Asia/Tokyo').filter(e=>e.kind==='二十四節気');
 assert.equal(rows.length,24);
 for(const [i,[angle,date]] of refs.entries()){
  assert.equal(rows[i].angle,angle);assert.equal(rows[i].date,'2026-'+date.slice(0,5));
  assert.ok(Math.abs(rows[i].time-Date.parse('2026-'+date+':00+09:00'))<25*60000,rows[i].name);
 }
 assert.deepEqual(rows.filter(e=>e.category==='astronomy').map(e=>e.angle),[0,90,180,270]);
});
test('Japanese seasonal dates are calculated from the Japan civil calendar regardless of display timezone',()=>{
 for(const zone of ['Asia/Tokyo','America/Los_Angeles']){
  const rows=specialDaysForYear(2026,zone);
  const date=name=>rows.find(e=>e.name===name).date;
  assert.equal(date('節分'),'2026-02-03');
  assert.equal(date('八十八夜'),'2026-05-02');
  assert.equal(date('二百十日'),'2026-09-01');
  assert.equal(date('春の彼岸入り'),'2026-03-17');
  assert.equal(date('秋の彼岸入り'),'2026-09-20');
  assert.equal(date('夏越の祓'),'2026-06-30');
  assert.equal(date('年越の祓'),'2026-12-31');
 }
});
test('solar events are unique and respect half-open boundaries',()=>{
 const out=solarSpecialEvents(Date.UTC(2026,0,1),Date.UTC(2027,0,1));
 assert.equal(out.length,30);
 const event=out.find(e=>e.angle===0);assert.ok(Math.abs(((sunLongitude(event.time)-event.angle+540)%360)-180)<1e-6);
 assert.equal(solarSpecialEvents(event.time,event.time+1000).length,1);
 assert.equal(solarSpecialEvents(event.time-1000,event.time).length,0);
});

test('Western ecclesiastical dates and folk observances remain distinct on shared dates',()=>{
 const rows=specialDaysForYear(2026,'Asia/Tokyo');
 assert.equal(rows.filter(e=>e.category==='religion').length,17);
 assert.equal(rows.filter(e=>e.category==='folklore').length,19);
 const date=name=>rows.find(e=>e.name===name).date;
 assert.equal(date('復活祭（イースター）'),'2026-04-05');
 assert.equal(date('灰の水曜日'),'2026-02-18');
 assert.equal(date('昇天祭'),'2026-05-14');
 assert.equal(date('聖霊降臨祭（ペンテコステ）'),'2026-05-24');
 assert.equal(date('ワルプルギスの夜'),'2026-04-30');
 assert.equal(date('聖アンデレ祭前夜（アンジェイキ）'),'2026-11-29');
 assert.deepEqual(rows.filter(e=>e.date==='2026-11-01'&&['folklore','religion'].includes(e.category)).map(e=>e.category).sort(),['folklore','religion']);
 assert.ok(rows.filter(e=>['religion','folklore'].includes(e.category)).every(e=>e.description&&(e.name==='初夢'?!e.source:!!e.source)));
 assert.equal(specialDaysForYear(2030,'Asia/Tokyo').find(e=>e.name==='復活祭（イースター）').date,'2030-04-21');
});

test('eight modern sabbats use customary dates or solar crossings without changing other observances',()=>{
 const customary=specialDaysForYear(2026,'Asia/Tokyo');
 const solar=specialDaysForYear(2026,'Asia/Tokyo','solar');
 const wheel=rows=>rows.filter(e=>e.category==='sabbat');
 assert.equal(wheel(customary).length,8);assert.equal(wheel(solar).length,8);
 assert.equal(customary.filter(e=>e.category!=='esbat'&&e.category!=='deity'&&!['惑星の留・逆行','日食・月食'].includes(e.kind)).length,81);assert.equal(solar.filter(e=>e.category!=='esbat'&&e.category!=='deity'&&!['惑星の留・逆行','日食・月食'].includes(e.kind)).length,81);
 assert.deepEqual(wheel(customary).map(e=>e.date),['2026-02-01','2026-03-20','2026-05-01','2026-06-21','2026-08-01','2026-09-23','2026-10-31','2026-12-22']);
 assert.deepEqual(wheel(solar).map(e=>e.date),['2026-02-04','2026-03-20','2026-05-05','2026-06-21','2026-08-07','2026-09-23','2026-11-07','2026-12-22']);
 for(const e of wheel(solar)){
  assert.ok(Number.isFinite(e.time));assert.ok(Math.abs(((sunLongitude(e.time)-e.angle+540)%360)-180)<1e-6);
 }
 assert.deepEqual(customary.filter(e=>e.category!=='sabbat'),solar.filter(e=>e.category!=='sabbat'));
});

test('esbats reuse every local-year new and full moon without duplicating other phase records',()=>{
 const events=lunarEvents(Date.UTC(2025,11,30),Date.UTC(2027,0,3)).filter(e=>[0,180].includes(e.angle));
 const date=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
 const expected=events.filter(e=>date(e.time).startsWith('2026-'));
 const rows=specialDaysForYear(2026,'Asia/Tokyo').filter(e=>e.category==='esbat');
 assert.equal(rows.length,25);
 assert.deepEqual(rows.map(e=>[e.date,e.time,e.angle]),expected.map(e=>[date(e.time),e.time,e.angle]));
 assert.equal(rows.filter(e=>e.angle===180).length,13);
 assert.equal(rows.filter(e=>e.angle===0).length,12);
 assert.ok(rows.every(e=>e.kind==='月の祭儀'));
});

test('social customs include fixed dates, actual Fridays the thirteenth and leap days only when valid',()=>{
 const rows=specialDaysForYear(2026,'Asia/Tokyo');
 const date=name=>rows.find(e=>e.name===name).date;
 assert.equal(date('ヴァレンタインデー'),'2026-02-14');
 assert.equal(date('ホワイトデー'),'2026-03-14');
 assert.equal(date('七夕'),'2026-07-07');
 assert.deepEqual(rows.filter(e=>e.name==='13日の金曜日').map(e=>e.date),['2026-02-13','2026-03-13','2026-11-13']);
 assert.equal(rows.filter(e=>e.name==='うるう日・婚姻の風習').length,0);
 assert.equal(specialDaysForYear(2028,'Asia/Tokyo').find(e=>e.name==='うるう日・婚姻の風習').date,'2028-02-29');
 assert.equal(specialDaysForYear(2100,'Asia/Tokyo').filter(e=>e.name==='うるう日・婚姻の風習').length,0);
});

test('eclipses use local dates including a UTC year boundary',()=>{
 const rows=specialDaysForYear(2026,'Asia/Tokyo').filter(e=>e.kind==='日食・月食');
 assert.equal(rows.length,4);
 assert.equal(rows.find(e=>e.name==='皆既日食').date,'2026-08-13');
 assert.equal(specialDaysForYear(2029,'Asia/Tokyo').find(e=>e.time===Date.parse('2028-12-31T16:52:00Z')).date,'2029-01-01');
 assert.equal(specialDaysForYear(2032,'Asia/Tokyo').filter(e=>e.kind==='日食・月食').length,0);
});
test('deity festivals are fixed references and independent of new moons and time zone',()=>{
 const expected=['02-15','03-05','04-01','04-28','05-15','06-09','06-24','08-13','10-28','12-17'].map(d=>'2026-'+d);
 for(const zone of ['Asia/Tokyo','America/Los_Angeles']){
  const rows=specialDaysForYear(2026,zone);
  const deities=rows.filter(e=>e.category==='deity');
  assert.deepEqual(deities.map(e=>e.date),expected);
  assert.ok(deities.every(e=>e.source&&!e.time));
  assert.ok(!rows.some(e=>e.name.includes('デイプノン')));
  assert.equal(deities.find(e=>e.name.includes('ウェヌス祭')).date,'2026-04-01');
  assert.equal(deities.find(e=>e.name.includes('メルクリウス祭')).date,'2026-05-15');
  assert.equal(deities.find(e=>e.name.includes('フォルス・フォルトゥナ')).date,'2026-06-24');
  assert.equal(deities.find(e=>e.name.startsWith('イシスの船')).date,'2026-03-05');
  assert.equal(deities.find(e=>e.name.startsWith('イシア')).date,'2026-10-28');
 }
});
test('planetary stations alternate and include retrograde period references',()=>{
 const rows=specialDaysForYear(2026,'Asia/Tokyo').filter(e=>e.kind==='惑星の留・逆行');
 assert.equal(rows.filter(e=>e.planet==='mercury'&&e.retro).length,3);
 assert.equal(rows.filter(e=>e.planet==='mercury'&&!e.retro).length,3);
 for(const planet of new Set(rows.map(e=>e.planet))){
  const stations=rows.filter(e=>e.planet===planet);
  for(let i=1;i<stations.length;i++)assert.notEqual(stations[i].retro,stations[i-1].retro);
 }
 assert.ok(rows.every(e=>e.description.includes('逆行期間の目安')));
});
