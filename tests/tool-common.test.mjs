import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
function load(name){const root={};runInNewContext(readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8'),root);return root}

test('capabilities preserve undo for every tool',()=>{
 const C=load('tool-capabilities').TabulaToolCapabilities;
 for(const id of ['card:builtin','dice:normal','lot:draw'])assert.equal(C.forTool(id).undo,true);
 assert.equal(C.forTool('dice:normal').placement,false);
 assert.equal(C.forTool('lot:draw').independent,false);
});
test('undo is bounded and ignores unchanged snapshots',()=>{
 const H=load('undo-history').TabulaUndoHistory.create({limit:2});
 assert.equal(H.push({x:0},{x:0}),false);
 for(let x=0;x<3;x++)H.push({x},{x:x+1});
 assert.equal(H.length,2);assert.equal(H.pop().x,2);assert.equal(H.pop().x,1);
});
test('cancelled settings cannot reopen asynchronously',async()=>{
 const S=load('tool-settings').TabulaToolSettings;
 let release,opened=0;
 S.register('dice',{async open(_,current){await new Promise(r=>release=r);if(!current())return false;opened++;return true}});
 const pending=S.open('dice');S.close();release();
 assert.equal(await pending,false);assert.equal(opened,0);
});
test('reading validation and persistence rollback',()=>{
 const R=load('tool-readings').TabulaToolReadings;
 const reading={id:'s1',name:'test',time:'2026-12-02T00:00:00Z'},records=[],validate=()=>true,status=()=>{};
 assert.equal(R.validCollection([{...reading,kind:'unknown'}],validate),false);
 assert.equal(R.validCollection(Array(1001).fill(reading),validate),false);
 assert.equal(R.save({reading,records,validate,status,persist:()=>false}),false);
 assert.equal(records.length,0);
 assert.equal(R.save({reading,records,validate,status,persist:()=>true}),true);
 assert.equal(records.length,1);
});
test('reading restoration routes by instrument',()=>{
 const R=load('tool-readings').TabulaToolReadings;
 for(const kind of ['card','dice','lot'])assert.equal(R.restore({kind},{[kind]:()=>kind}),kind);
});
test('inspection routing follows active instrument',()=>{
 const I=load('tool-inspection').TabulaToolInspection;let kind='card',seen=[];
 I.setContext(()=>kind);I.register('card',{toggle:()=>seen.push('card')});I.register('dice',{toggle:()=>seen.push('dice')});
 I.run('toggle');kind='dice';I.run('toggle');assert.equal(I.run('unknown'),false);assert.equal(seen.join(','),'card,dice');
});
test('silent revelation suppresses effects',()=>{
 const E=load('tool-effects').TabulaToolEffects;
 assert.equal(E.revelation({preset:'silent'}).effects,false);
 assert.equal(E.revelation({preset:'ritual',eligible:false}).effects,false);
 assert.equal(E.revelation({preset:'ritual'}).effects,true);
});
test('shared scripts load before workspace consumers',()=>{
 const html=readFileSync(new URL('../table.html',import.meta.url),'utf8');
 for(const name of ['tool-capabilities','tool-actions','tool-settings','tool-results','tool-size','tool-labels','tool-inspection','tool-effects','tool-readings','undo-history']){
  const index=html.indexOf('js/'+name+'.js');assert.ok(index>=0&&index<html.indexOf('js/tabula.js'),name);
 }
 for(const name of ['lot-workspace','dice-workspace'])assert.ok(html.indexOf('js/'+name+'.js')<html.indexOf('js/tool-workspace.js'));
});

test('reading capture and restart share a transaction without restarting after failed persistence',()=>{
 const R=load('tool-readings').TabulaToolReadings,records=[];let ready=true,restarts=0,captures=0;
 const adapter={ready:()=>ready,capture:(id,name)=>{captures++;return {id,name,kind:'lot',time:'2026-12-02T00:00:00Z'}},success:'ok',restart:()=>restarts++};
 const capture=persist=>()=>R.capture({adapter,id:'s1',name:'test',records,validate:()=>true,persist,status:()=>{}});
 ready=false;assert.equal(R.saveAndRestart(capture(()=>true),adapter),false);assert.equal(captures,0);
 ready=true;assert.equal(R.saveAndRestart(capture(()=>false),adapter),false);assert.equal(records.length,0);assert.equal(restarts,0);
 assert.equal(R.saveAndRestart(capture(()=>true),adapter),true);assert.equal(records.length,1);assert.equal(restarts,1);
});

test('normal and saved restarts use one adapter without conflating status',()=>{
 const R=load('tool-readings').TabulaToolReadings,seen=[];
 const adapter={restart:saved=>{seen.push(saved)},restore:v=>v.id};
 assert.equal(R.restart(adapter),true);assert.equal(R.saveAndRestart(()=>true,adapter),true);
 assert.deepEqual(seen,[false,true]);assert.equal(R.restore({kind:'dice',id:'test'},{dice:adapter}),'test');
 assert.equal(R.restart({restart:()=>false}),false);
});


test('shared drag ignores implicit capture loss on a touched descendant',()=>{
 const root={TabulaObjectSnap:{screenPoint:()=>({x:50,y:50}),dragPoint:()=>({x:60,y:60})}};
 runInNewContext(readFileSync(new URL('../js/object-drag.js',import.meta.url),'utf8'),root);
 const handlers={},rect={left:0,top:0,width:100,height:100};
 const el={addEventListener:(name,fn)=>{handlers[name]=fn},removeEventListener:(name,fn)=>{if(handlers[name]===fn)delete handlers[name]},getBoundingClientRect:()=>rect,setPointerCapture(){},classList:{add(){},remove(){}}};
 let committed=0,cancelled=0;root.TabulaObjectDrag.bind(el,{area:()=>el,preview(){},commit(){committed++},cancel(){cancelled++}});
 const event={button:0,pointerId:1,clientX:10,clientY:10,preventDefault(){}};
 handlers.pointerdown(event);handlers.pointermove({...event,clientX:30});
 handlers.lostpointercapture({...event,target:{}});handlers.pointerup(event);
 assert.equal(committed,1);assert.equal(cancelled,0);
 for(const name of ['pointermove','pointerup','pointercancel','lostpointercapture'])assert.equal(handlers[name],undefined);
 handlers.pointerdown(event);handlers.pointermove({...event,clientX:30});
 handlers.pointerup({...event,pointerId:2});assert.equal(committed,1);
 handlers.lostpointercapture({...event,target:el});assert.equal(cancelled,1);
 for(const name of ['pointermove','pointerup','pointercancel','lostpointercapture'])assert.equal(handlers[name],undefined);
});

test('malformed reading validators fail closed without interrupting collection validation',()=>{const R=load('tool-readings').TabulaToolReadings;const v={id:'s',name:'test',time:'2026-12-02T00:00:00Z'};assert.equal(R.validRecord(v,()=>{throw Error('invalid data')}),false);assert.equal(R.validCollection([v],()=>{throw Error('invalid data')}),false)});


test('revelation interruption releases modal and animation on viewport changes',()=>{const source=readFileSync(new URL('../js/object-view.js',import.meta.url),'utf8');assert.match(source,/viewport\?\.addEventListener\('resize',resize\)/);assert.match(source,/viewport\?\.removeEventListener\('resize',resize\)/);assert.match(source,/guard\(5000\)/);assert.match(source,/guard\(1200\)/);assert.match(source,/finish\(!session\.committed\)/);assert.match(source,/clearTimeout\(watchdog\)/)});
