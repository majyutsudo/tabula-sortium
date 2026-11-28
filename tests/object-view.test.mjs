import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

class Node {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.disabled=false;this.classes=new Set();this.classList={add:(...v)=>v.forEach(x=>this.classes.add(x)),toggle:(v,on)=>on?this.classes.add(v):this.classes.delete(v)};}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=[...nodes]}
 click(){if(!this.disabled)this.onclick?.()}
 querySelector(selector){const direction=selector.match(/data-object-nav="([^"]+)"/)?.[1];for(const child of this.children){if(child.dataset?.objectNav===direction)return child;const result=child.querySelector?.(selector);if(result)return result}return null}
}
const sandbox={document:{createElement:tag=>new Node(tag)}};
vm.runInNewContext(readFileSync(new URL('../js/object-view.js',import.meta.url),'utf8'),sandbox);
const V=sandbox.TabulaObjectView;
test('shared navigation wraps, supports numeric zero and rejects missing selection',()=>{
 assert.equal(V.navigate([0,1,2],0).previous,2);
 assert.equal(V.navigate([0,1,2],2).next,0);
 assert.equal(V.navigate([0],0).next,null);
 assert.equal(V.navigate([0,1],7).previous,null);
 const seen=[],controls=V.navigationControls({entries:[0,1],selected:1,onSelect:id=>seen.push(id),onCompare:()=>seen.push('compare')});
 controls.next.click();controls.row.children[1].click();assert.deepEqual(seen,[0,'compare']);
});
test('same viewer mounts arbitrary faces and comparison without changing physical state',()=>{
 const host=new Node('div'),face=new Node('article'),footer=new Node('div');
 V.mountViewer(host,{title:'Result',body:face,footer});
 assert.equal(host.children[0].textContent,'Result');
 assert.equal(host.children[1],face);
 assert.equal(face.dataset.objectView,'single');
 assert.ok(face.classes.has('object-viewer-enter'));
 const header=new Node('header'),grid=V.resultGrid([]);
 V.mountViewer(host,{header,body:grid,mode:'comparison'});
 assert.equal(host.children[0],header);assert.equal(grid.dataset.objectView,'comparison');assert.ok(!grid.classes.has('object-viewer-enter'));assert.equal(host.children.length,2);
});
test('effects are optional and independent of instrument',()=>{
 const face=new Node('article');V.faceEffect(face,{tone:'warm'});assert.equal(face.dataset.objectTone,'warm');assert.ok(face.classes.has('object-viewer-glow'));
 V.faceEffect(face,{tone:'cool',enabled:false});assert.equal(face.dataset.objectTone,'neutral');assert.ok(!face.classes.has('object-viewer-glow'));
});
test('keyboard navigation respects disabled controls and editable inputs',()=>{
 const host=new Node('div'),seen=[],controls=V.navigationControls({entries:[0,1],selected:1,onSelect:id=>seen.push(id)});host.append(controls.row);
 const event={key:'ArrowRight',target:{tagName:'BUTTON'},preventDefault(){this.defaultPrevented=true}};
 assert.equal(V.navigateKey(event,host),true);assert.deepEqual(seen,[0]);assert.ok(event.defaultPrevented);
 assert.equal(V.navigateKey({...event,defaultPrevented:false,target:{tagName:'INPUT'}},host),false);
});

test('shared window preserves origin, protects ownership and blocks busy closure',()=>{
 const events={},dialog=new Node('dialog');dialog.open=false;dialog.addEventListener=(name,fn)=>events[name]=fn;
 dialog.setAttribute=(name,value)=>dialog[name]=value;dialog.removeAttribute=name=>delete dialog[name];
 dialog.showModal=()=>{dialog.open=true};dialog.close=()=>{dialog.open=false};
 const old={isConnected:true,focused:0,focus(){this.focused++}},other={isConnected:true,focused:0,focus(){this.focused++}};
 let busy=true,closed=0;const W=V.createWindow(dialog),a=Symbol(),b=Symbol();
 assert.equal(W.show(a,{origin:old,locked:()=>busy,onClose:()=>closed++}),true);
 assert.equal(W.show(a,{origin:other,layout:'compact'}),true);
 assert.equal(W.active(a),true);assert.equal(W.active(b),false);
 assert.equal(W.close(b),false);assert.equal(W.close(a),false);assert.equal(W.show(b,{origin:other}),false);
 events.cancel({preventDefault(){}});assert.equal(dialog.open,true);
 busy=false;events.cancel({preventDefault(){}});
 assert.equal(dialog.open,false);assert.equal(closed,1);assert.equal(old.focused,1);assert.equal(other.focused,0);
 assert.equal(W.show(b,{origin:other}),true);assert.equal(W.close(b),true);assert.equal(other.focused,1);
});
test('shared window restores a connected fallback when the origin is replaced',()=>{
 const dialog=new Node('dialog');dialog.addEventListener=()=>{};dialog.setAttribute=()=>{};dialog.removeAttribute=()=>{};dialog.showModal=()=>dialog.open=true;dialog.close=()=>dialog.open=false;
 let restored=0;const fallback={isConnected:true,focus(){restored++}},W=V.createWindow(dialog),owner=Symbol();
 W.show(owner,{origin:{isConnected:false},fallback:()=>fallback});W.close(owner);assert.equal(restored,1);
});
