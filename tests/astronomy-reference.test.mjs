import test from 'node:test';
import assert from 'node:assert/strict';
import {elongation,lunarPhase} from '../js/lunar-phase.mjs';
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
