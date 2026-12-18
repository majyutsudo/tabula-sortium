import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizePrivateDay,encodePrivateDays,decodePrivateDays,mergePrivateDays,privateDaysForYear} from '../js/private-days.mjs';
const row=(id,date,repeat,extra={})=>({id,name:'儀式 '+id,date,repeat,color:'blue',kind:'記念',description:'説明',notes:'備考',...extra});
test('private calendar recurs on existing civil dates only',()=>{
 const events=[row('a','2024-02-29','yearly'),row('b','2026-01-31','monthly'),row('c','2026-12-24','once')];
 const dates=(year,id)=>privateDaysForYear(events,year).filter(e=>e.id===id).map(e=>e.date);
 assert.deepEqual(dates(2026,'a'),[]);
 assert.deepEqual(dates(2028,'a'),['2028-02-29']);
 assert.deepEqual(dates(2026,'b'),['2026-01-31','2026-03-31','2026-05-31','2026-07-31','2026-08-31','2026-10-31','2026-12-31']);
 assert.deepEqual(dates(2026,'c'),['2026-12-24']);
 assert.deepEqual(dates(2027,'c'),[]);
});
test('private calendar JSON round trips, merges without duplicates and rejects conflicting revisions',()=>{
 const a=row('a','2026-05-01','once',{name:'<祭日> & 記念'});
 const b=row('b','2026-06-01','yearly');
 assert.deepEqual(decodePrivateDays(encodePrivateDays([a,b])),[a,b]);
 assert.deepEqual(mergePrivateDays([a],[a,b]),[a,b]);
 assert.throws(()=>mergePrivateDays([a],[{...a,name:'別の版'}]));
 assert.throws(()=>decodePrivateDays(JSON.stringify({format:'tabula.private-days',version:1,items:[a,a]})));
 assert.throws(()=>normalizePrivateDay(row('bad','2026-02-29','once')));
 assert.throws(()=>normalizePrivateDay(row('bad','2026-01-01','__proto__')));
 assert.throws(()=>normalizePrivateDay(row('bad','2026-01-01','once',{color:'x" onclick="x'})));
});
