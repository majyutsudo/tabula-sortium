import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const ctx={};
runInNewContext(readFileSync(new URL('../js/card-snap.js',import.meta.url),'utf8'),ctx);
const {snap}=ctx.TabulaCardSnap;
const dim={w:70,h:105};
const base=[{x:200,y:200}];
function equal(a,b){assert.equal(a.x,b.x);assert.equal(a.y,b.y)}
test('edge contact on either axis uses actual card dimensions',()=>{
 equal(snap({x:268,y:202},base,dim),{x:270,y:200});
 equal(snap({x:202,y:303},base,dim),{x:200,y:305});
 equal(snap({x:132,y:198},base,dim),{x:130,y:200});
});
test('half-card stagger snaps only in a neighboring pyramid row',()=>{
 equal(snap({x:234,y:304},base,dim),{x:235,y:305});
 equal(snap({x:234,y:201},base,dim),{x:234,y:201});
});
test('occupied neighbors are not overlaid when snapping',()=>{
 const crowded=[...base,{x:270,y:200}];
 equal(snap({x:269,y:199},crowded,dim),{x:269,y:199});
});
test('a 5 by 5 contact grid remains aligned and non-overlapping',()=>{
 const placed=[];
 for(let row=0;row<5;row++)for(let col=0;col<5;col++){
  const dest={x:100+col*dim.w,y:100+row*dim.h};
  const chosen=placed.length?snap({x:dest.x+3,y:dest.y+2},placed,dim):dest;
  equal(chosen,dest);
  placed.push(chosen);
 }
 assert.equal(placed.length,25);
});
test('unrelated points and empty sets do not move',()=>{
 equal(snap({x:501,y:413},base,dim),{x:501,y:413});
 equal(snap({x:100,y:100},[],dim),{x:100,y:100});
});

test('two-axis edge contact takes priority over a closer partial alignment',()=>{
 equal(snap({x:267,y:203},base,dim),{x:270,y:200});
 equal(snap({x:236,y:303},base,dim),{x:235,y:305});
});

test('object alignment shares grid and edge geometry without card data',()=>{
 const A=ctx.TabulaObjectSnap,area={width:1000,height:500},size={w:100,h:100};
 assert.equal(A,ctx.TabulaCardSnap);
 equal(A.align({x:29.8,y:40.1},[{x:20,y:40}],size,area,{mode:'edge'}),{x:30,y:40});
 equal(A.align({x:22,y:43},[],size,area,{mode:'grid'}),{x:20,y:40});
 equal(A.align({x:22,y:43},[],size,area,{mode:'off'}),{x:22,y:43});
 equal(A.align({x:22,y:43},[],size,{width:0,height:500},{mode:'grid'}),{x:22,y:43});
});

test('screen, drag and frame geometry is independent of object identity',()=>{
 const G=ctx.TabulaObjectSnap,rect={left:100,top:50,width:800,height:400};
 equal(G.screenPoint({x:500,y:250},rect),{x:50,y:50});
 equal(G.screenPoint({x:0,y:900},rect,{min:4,max:96}),{x:4,y:96});
 equal(G.dragPoint({x:30,y:40},{x:80,y:-40},rect),{x:40,y:30});
 equal(G.clampPoint({x:-70,y:170},-50,150),{x:-50,y:150});
 const frames=[{id:'a',x:20,y:20},{id:'b',x:40,y:20}];
 assert.equal(G.nearestFrame({x:39,y:20},frames,{maxScore:4}).id,'b');
 assert.equal(G.nearestFrame({x:38,y:20},frames,{maxScore:4,inclusive:false}),null);
 assert.equal(G.nearestFrame({x:30,y:20},frames).id,'a');
});
