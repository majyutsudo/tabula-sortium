import {test,expect} from '@playwright/test';
const WORKSPACE='tabula_sortium_v01';
const placed=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.placed,WORKSPACE);
async function selectExisting(page,id){
 await page.locator('#toolbarDeckButton').click();
 await page.locator('[data-tool-instance-id="'+id+'"]').click();
}
test('shared table keeps cards and dice when selecting either existing instrument',async({page})=>{
 test.setTimeout(60000);
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 await page.locator('#spreadQuickSelect').selectOption('free');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await placed(page)).length).toBe(1);
 await expect(page.locator('#quickDeal')).toBeEnabled();
 const cards=await placed(page);
 await page.evaluate(()=>window.TabulaDiceWorkspace.chooseSet());
 await page.locator('#diceSetDialog').getByRole('button',{name:/^1ダイス/}).click();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 // Seed a settled result rather than depend on random physics timing.
 const dice=await page.evaluate(()=>{
  const engine=window.TabulaDiceTable,bridge=window.TabulaTableTools;
  const snapshot=engine.snapshot();
  snapshot.held=false;delete snapshot.heldIndices;
  snapshot.results=[1];
  snapshot.poses=[{p:{x:2,y:0.5,z:0},q:{x:0,y:0,z:0,w:1},visible:true}];
  engine.restore(snapshot,'normal');
  const settled=engine.snapshot();
  bridge.saveDice(settled);
  return settled.results;
 });
 expect(dice).toEqual([1]);
 // The physical layers must not depend on the selected instrument.
 const verifyLayers=async()=>{
  const layers=await page.evaluate(()=>{
   const index=id=>Number(getComputedStyle(document.getElementById(id)).zIndex);
   return {dice:index('dice-felt'),cards:index('zone'),retained:index('retainedCardLayer'),stock:index('retainedStockLayer'),deck:index('deck'),altar:index('altar'),isolation:getComputedStyle(document.getElementById('zone')).isolation};
  });
  for(const layer of ['cards','retained','stock','deck'])expect(layers.dice).toBeGreaterThan(layers[layer]);
  expect(layers.altar).toBeGreaterThan(layers.dice);
  expect(layers.isolation).toBe('isolate');
  return layers;
 };
 const activeLayers=await verifyLayers();
 await expect(page.locator('#zone .card')).toHaveCount(1);
 await expect(page.locator('#zone .card')).toBeVisible();
 expect(await page.locator('#zone').evaluate(n=>n.inert)).toBe(true);
 expect(await placed(page)).toEqual(cards);
 await selectExisting(page,'main-card');
 await expect(page.locator('#quickDeal')).toBeVisible();
 await expect(page.locator('#dice-felt')).toBeVisible();
 await expect(page.locator('#dice-felt')).toHaveCSS('pointer-events','none');
 expect(await verifyLayers()).toEqual(activeLayers);
 expect(await page.locator('#zone').evaluate(n=>n.inert)).toBe(false);
 expect(await placed(page)).toEqual(cards);
 expect(await page.evaluate(()=>window.TabulaTableTools.sharedInventory().activeId)).toBe('main-card');
 await page.reload();
 await expect(page.locator('#quickDeal')).toBeVisible();
 await expect(page.locator('#dice-felt')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceTable?.snapshot()?.results),{timeout:20000}).toEqual(dice);
 expect(await verifyLayers()).toEqual(activeLayers);
 await selectExisting(page,'main-dice');
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 expect(await page.evaluate(()=>window.TabulaDiceTable.snapshot().results)).toEqual(dice);
 expect(await page.evaluate(()=>window.TabulaTableTools.sharedInventory().activeId)).toBe('main-dice');
 expect(await placed(page)).toEqual(cards);
});

test('shared tabletop resizing preserves card positions and settled dice in either active mode',async({page})=>{
 test.setTimeout(60000);
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 await page.locator('#spreadQuickSelect').selectOption('free');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await placed(page)).length).toBe(1);
 await expect(page.locator('#quickDeal')).toBeEnabled();
 const cards=await placed(page);
 const width=()=>page.locator('#zone .card').evaluate(n=>n.offsetWidth);
 const scale=()=>page.evaluate(()=>window.TabulaTableTools.diceTableScale());
 const snapshot=()=>page.evaluate(()=>window.TabulaDiceTable.snapshot());
 const originalScale=await scale();
 const originalWidth=await width();
 await page.evaluate(()=>window.TabulaDiceWorkspace.chooseSet());
 await page.locator('#diceSetDialog').getByRole('button',{name:/^1ダイス/}).click();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 const original=await page.evaluate(()=>{
  const engine=window.TabulaDiceTable,initial=engine.snapshot();
  initial.held=false;delete initial.heldIndices;
  initial.results=[1];
  initial.poses=[{p:{x:2,y:0.5,z:0},q:{x:0,y:0,z:0,w:1},visible:true}];
  engine.restore(initial,'normal');
  const settled=engine.snapshot();window.TabulaTableTools.saveDice(settled);return settled;
 });
 const verify=async expectedScale=>{
  await expect.poll(scale).toBeCloseTo(expectedScale,5);
  const current=await snapshot();
  expect(current.intrinsicScale).toBeCloseTo(original.intrinsicScale,5);
  expect(current.scale).toBeCloseTo(original.scale*expectedScale/originalScale,5);
  expect(current.results).toEqual(original.results);
  expect(current.poses[0].p.x).toBeCloseTo(original.poses[0].p.x,5);
  expect(current.poses[0].p.z).toBeCloseTo(original.poses[0].p.z,5);
  expect(current.poses[0].p.y).toBeCloseTo(original.poses[0].p.y*expectedScale/originalScale,5);
  expect(current.poses[0].q).toEqual(original.poses[0].q);
  expect(current.poses[0].visible).toBe(true);
  expect(await placed(page)).toEqual(cards);
 };
 await page.locator('#zoomIn').click();
 const enlarged=await scale();
 expect(enlarged).toBeGreaterThan(originalScale);
 await verify(enlarged);
 expect(await width()).toBeGreaterThan(originalWidth);
 await selectExisting(page,'main-card');
 await expect(page.locator('#quickDeal')).toBeVisible();
 await verify(enlarged);
 await page.locator('#zoomOut').click();
 await verify(originalScale);
 expect(await width()).toBe(originalWidth);
 await selectExisting(page,'main-dice');
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 await verify(originalScale);
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 await verify(originalScale);
});

test('manual die drag preserves faces, other dice, card reading and undo',async({page})=>{
 test.setTimeout(60000);
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 await page.locator('#spreadQuickSelect').selectOption('free');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await placed(page)).length).toBe(1);
 const cards=await placed(page);
 await page.evaluate(()=>window.TabulaDiceWorkspace.chooseSet());
 await page.locator('#diceSetDialog').getByRole('button',{name:/^2ダイス/}).click();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 const before=await page.evaluate(()=>{
  const engine=window.TabulaDiceTable,initial=engine.snapshot();
  initial.held=false;delete initial.heldIndices;
  initial.results=[1,1];
  initial.poses=[-2,2].map(x=>({p:{x,y:.5,z:0},q:{x:0,y:0,z:0,w:1},visible:true}));
  engine.restore(initial,'normal');
  const settled=engine.snapshot();window.TabulaTableTools.saveDice(settled);return settled;
 });
 const snapshot=()=>page.evaluate(()=>window.TabulaDiceTable.snapshot());
 // Locate a real rendered die using its existing screen-space hit test.
 // Search the left half only: the fixture places the second die on the right.
 await page.locator('#dice-felt').scrollIntoViewIfNeeded();
 let source;
 await expect.poll(async()=>{
  source=await page.evaluate(()=>{
   const r=document.querySelector('#dice-felt canvas').getBoundingClientRect();
   const engine=window.TabulaDiceTable;
   for(let y=.35;y<=.65;y+=.01)for(let x=.12;x<=.45;x+=.01){
    const p={x:r.left+r.width*x,y:r.top+r.height*y};
    if(document.elementFromPoint(p.x,p.y)?.closest('#dice-felt')&&engine.hitsTableDie(p.x,p.y))return {...p,delta:r.height*.15};
   }
   return null;
  });
  return Boolean(source);
 },{timeout:10000}).toBe(true);
 expect(source).toBeTruthy();
 await page.mouse.move(source.x,source.y);
 await page.mouse.down();
 await page.mouse.move(source.x,source.y+source.delta,{steps:12});
 await page.mouse.up();
 await expect.poll(async()=>Math.abs((await snapshot()).poses[0].p.z-before.poses[0].p.z)).toBeGreaterThan(.3);
 const moved=await snapshot();
 expect(moved.results).toEqual(before.results);
 expect(moved.held).toBe(false);
 expect(moved.poses[0].q).toEqual(before.poses[0].q);
 expect(moved.poses[0].p.y).toBe(before.poses[0].p.y);
 expect(moved.poses[1]).toEqual(before.poses[1]);
 expect(await placed(page)).toEqual(cards);
 await expect(page.locator('#tableUndo')).toBeEnabled();
 await page.locator('#tableUndo').click();
 await expect.poll(async()=>(await snapshot()).poses).toEqual(before.poses);
 expect((await snapshot()).results).toEqual(before.results);
 // Repeat the drag and ensure its final position survives a page reload.
 await page.mouse.move(source.x,source.y);await page.mouse.down();
 await page.mouse.move(source.x,source.y+source.delta,{steps:12});await page.mouse.up();
 await expect.poll(async()=>Math.abs((await snapshot()).poses[0].p.z-before.poses[0].p.z)).toBeGreaterThan(.3);
 const final=await snapshot();
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 expect((await snapshot()).poses).toEqual(final.poses);
 expect((await snapshot()).results).toEqual(before.results);
 expect(await placed(page)).toEqual(cards);
});

test('three shared instruments preserve readings, common scale and independent removal',async({page})=>{
 test.setTimeout(90000);
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 await page.locator('#spreadQuickSelect').selectOption('free');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await placed(page)).length).toBe(1);
 await expect(page.locator('#quickDeal')).toBeEnabled();
 const cards=await placed(page);
 await page.evaluate(()=>window.TabulaDiceWorkspace.chooseSet());
 await page.locator('#diceSetDialog').getByRole('button',{name:/^1ダイス/}).click();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 const dice=await page.evaluate(()=>{
  const engine=window.TabulaDiceTable,initial=engine.snapshot();
  initial.held=false;delete initial.heldIndices;
  initial.results=[1];initial.poses=[{p:{x:2,y:.5,z:0},q:{x:0,y:0,z:0,w:1},visible:true}];
  engine.restore(initial,'normal');
  const settled=engine.snapshot();window.TabulaTableTools.saveDice(settled);return settled;
 });
 const lot=()=>page.evaluate(()=>window.TabulaLotWorkspace.snapshot());
 const inventory=()=>page.evaluate(()=>window.TabulaTableTools.sharedInventory());
 await page.evaluate(()=>window.TabulaTableTools.switchTool('lot:draw'));
 await expect(page.locator('#lotTableLayer .lot-vessel')).toBeVisible();
 await page.locator('.lot-quick-actions').getByRole('button',{name:/引く/}).click();
 await expect.poll(async()=>(await lot()).state.drawn.length).toBe(1);
 await expect.poll(()=>page.evaluate(()=>window.TabulaLotWorkspace.preferencesBusy())).toBe(false);
 const drawn=await lot();
 const verify=async(active)=>{
  await expect.poll(async()=>(await inventory()).activeId).toBe(active);
  expect((await inventory()).tools.map(t=>t.kind).sort()).toEqual(['card','dice','lot']);
  await expect(page.locator('#zone .card')).toBeVisible();
  await expect(page.locator('#dice-felt')).toBeVisible();
  await expect(page.locator('#lotTableLayer .lot-vessel')).toBeVisible();
  expect(await page.locator('#zone').evaluate(n=>n.inert)).toBe(active!=='main-card');
  expect(await page.locator('#lotTableLayer').evaluate(n=>n.inert)).toBe(active!=='main-lot');
  expect(await placed(page)).toEqual(cards);
  expect((await lot()).state).toEqual(drawn.state);
  expect((await lot()).opened).toEqual(drawn.opened);
  expect(await page.evaluate(()=>window.TabulaDiceTable.snapshot().results)).toEqual(dice.results);
 };
 await verify('main-lot');
 const original=await page.evaluate(()=>({scale:window.TabulaTableTools.diceTableScale(),paper:parseFloat(document.querySelector('#lotTableLayer').style.getPropertyValue('--lot-paper-unit')),card:document.querySelector('#zone .card').offsetWidth}));
 await page.locator('#zoomIn').click();
 const enlarged=await page.evaluate(()=>({scale:window.TabulaTableTools.diceTableScale(),paper:parseFloat(document.querySelector('#lotTableLayer').style.getPropertyValue('--lot-paper-unit')),card:document.querySelector('#zone .card').offsetWidth}));
 expect(enlarged.scale).toBeGreaterThan(original.scale);
 expect(enlarged.paper/original.paper).toBeCloseTo(enlarged.scale/original.scale,5);
 expect(enlarged.card).toBeGreaterThan(original.card);
 await verify('main-lot');
 await selectExisting(page,'main-card');await verify('main-card');
 await selectExisting(page,'main-dice');await verify('main-dice');
 await selectExisting(page,'main-lot');await verify('main-lot');
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceTable?.snapshot()?.results),{timeout:20000}).toEqual(dice.results);
 await verify('main-lot');
 await selectExisting(page,'main-card');await verify('main-card');
 page.once('dialog',d=>d.accept());
 await page.locator('#toolbarDeckButton').click();
 await page.locator('[data-remove-shared-tool="main-lot"]').click();
 await expect(page.locator('#lotTableLayer')).toBeHidden();
 expect((await inventory()).tools.map(t=>t.kind).sort()).toEqual(['card','dice']);
 expect((await inventory()).activeId).toBe('main-card');
 expect(await placed(page)).toEqual(cards);
 expect((await lot()).state.drawn).toEqual([]);
 expect(await page.evaluate(()=>window.TabulaDiceTable.snapshot().results)).toEqual(dice.results);
});

test('tabletop taps activate parked dice, lots and cards without performing their actions',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 await page.locator('#spreadQuickSelect').selectOption('free');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await placed(page)).length).toBe(1);
 await expect(page.locator('#quickDeal')).toBeEnabled();
 // Keep fixtures well apart, so the test measures switching rather than overlap.
 await page.evaluate(key=>{
  const data=JSON.parse(localStorage.getItem(key));
  Object.assign(data.state.placed[0],{x:45,y:22,angle:0,manualMoved:true});
  localStorage.setItem(key,JSON.stringify(data));
 },WORKSPACE);
 await page.reload();
 await expect(page.locator('#zone .card')).toHaveCount(1);
 const cards=await placed(page);
 await page.evaluate(()=>window.TabulaDiceWorkspace.chooseSet());
 await page.locator('#diceSetDialog').getByRole('button',{name:/^1ダイス/}).click();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 const dice=await page.evaluate(()=>{
  const engine=window.TabulaDiceTable,initial=engine.snapshot();
  initial.held=false;delete initial.heldIndices;
  initial.results=[1];initial.poses=[{p:{x:2,y:.5,z:0},q:{x:0,y:0,z:0,w:1},visible:true}];
  engine.restore(initial,'normal');
  const settled=engine.snapshot();window.TabulaTableTools.saveDice(settled);return settled;
 });
 await page.evaluate(()=>window.TabulaTableTools.switchTool('lot:draw'));
 await expect(page.locator('#lotTableLayer .lot-vessel')).toBeVisible();
 await page.locator('.lot-quick-actions').getByRole('button',{name:/引く/}).click();
 const lot=()=>page.evaluate(()=>window.TabulaLotWorkspace.snapshot());
 await expect.poll(async()=>(await lot()).state.drawn.length).toBe(1);
 await expect.poll(()=>page.evaluate(()=>window.TabulaLotWorkspace.preferencesBusy())).toBe(false);
 const drawn=await lot();
 await selectExisting(page,'main-card');
 const active=()=>page.evaluate(()=>window.TabulaTableTools.sharedInventory().activeId);
 const verify=async id=>{
  await expect.poll(active).toBe(id);
  expect(await placed(page)).toEqual(cards);
  const currentLot=await lot();
  expect(currentLot.state).toEqual(drawn.state);
  expect(currentLot.opened).toEqual(drawn.opened);
  const currentDice=await page.evaluate(()=>window.TabulaDiceTable.snapshot());
  expect(currentDice.results).toEqual(dice.results);
  expect(currentDice.held).toBe(false);
  expect(currentDice.poses).toEqual(dice.poses);
 };
 // Find the rendered die through the engine's actual hit test, then tap it.
 let point;
 await expect.poll(async()=>{
  point=await page.evaluate(()=>{
   const r=document.querySelector('#dice-felt canvas').getBoundingClientRect();
   for(let y=.35;y<=.65;y+=.01)for(let x=.55;x<=.88;x+=.01){
    const p={x:r.left+r.width*x,y:r.top+r.height*y};
    if(window.TabulaDiceTable.hitsTableDie(p.x,p.y))return p;
   }
   return null;
  });
  return !!point;
 },{timeout:10000}).toBe(true);
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 await verify('main-dice');
 // Passive elements are intentionally inert; use actual screen coordinates.
 const vessel=await page.locator('#lotTableLayer .lot-vessel-art').boundingBox();
 expect(vessel).toBeTruthy();
 await page.mouse.click(vessel.x+vessel.width*.5,vessel.y+vessel.height*.5);
 await verify('main-lot');
 const card=await page.locator('#zone .card').boundingBox();
 expect(card).toBeTruthy();
 await page.mouse.click(card.x+card.width*.5,card.y+card.height*.5);
 await verify('main-card');
 // A second visit to the lot workspace must not draw another lot.
 const paper=await page.locator('#lotTableLayer .lot-stick').boundingBox();
 expect(paper).toBeTruthy();
 await page.mouse.click(paper.x+paper.width*.5,paper.y+paper.height*.5);
 await verify('main-lot');
});

test('drag a physically rolled die in an enlarged desktop table',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 await page.evaluate(()=>window.TabulaDiceWorkspace.chooseSet());
 await page.locator('#diceSetDialog').getByRole('button',{name:/^1ダイス/}).click();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 await page.evaluate(()=>window.TabulaDiceTable.collect());
 await page.evaluate(()=>window.TabulaDiceTable.roll());
 const snapshot=()=>page.evaluate(()=>window.TabulaDiceTable.snapshot());
 await expect.poll(async()=>{const s=await snapshot();return !s.held&&Number.isInteger(s.results?.[0])},{timeout:25000}).toBe(true);
 await page.locator('#desktopTableViews button[data-distance="2"]').click();
 const before=await snapshot();
 let source;
 await expect.poll(async()=>{
  source=await page.evaluate(()=>{
   const engine=window.TabulaDiceTable,r=document.querySelector('#dice-felt canvas').getBoundingClientRect();
   for(let y=.06;y<.95;y+=.015)for(let x=.06;x<.95;x+=.015){
    const p={x:r.left+r.width*x,y:r.top+r.height*y};
    if(document.elementFromPoint(p.x,p.y)?.closest('#dice-felt')&&engine.hitsTableDie(p.x,p.y)){
     return {...p,dx:r.width*(x>.5?-.13:.13),dy:r.height*(y>.5?-.08:.08)};
    }
   }
   return null;
  });
  return !!source;
 },{timeout:15000}).toBe(true);
 await page.mouse.move(source.x,source.y);
 await expect(page.locator('#dice-felt')).toHaveCSS('cursor','grab');
 await page.mouse.click(source.x,source.y);
 expect((await snapshot()).held).toBe(false);
 expect((await snapshot()).poses).toEqual(before.poses);
 await page.mouse.move(source.x,source.y);
 await page.mouse.down();
 await expect(page.locator('#dice-felt')).toHaveCSS('cursor','grabbing');
 await page.mouse.move(source.x+source.dx,source.y+source.dy,{steps:12});
 await page.mouse.up();
 await expect.poll(async()=>{const p=(await snapshot()).poses[0].p;return Math.hypot(p.x-before.poses[0].p.x,p.z-before.poses[0].p.z)}).toBeGreaterThan(.3);
 const moved=await snapshot();
 expect(moved.held).toBe(false);
 expect(moved.results).toEqual(before.results);
 expect(moved.poses[0].q).toEqual(before.poses[0].q);
});

test('combined reading can be restored after separation without replacing existing cards',async({page})=>{
 test.setTimeout(90000);
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 const inventory=()=>page.evaluate(()=>window.TabulaTableTools.sharedInventory());
 const workspace=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),WORKSPACE);
 expect(await page.evaluate(()=>window.TabulaTableTools.addSharedCard('builtin'))).toBe(true);
 await page.locator('#toolbarDeckButton').click();
 await page.getByRole('menuitem',{name:'カードデッキを結合…'}).click();
 await page.locator('#combineCardChoices input:not(:disabled)').check();
 await page.locator('#combineConfirm').click();
 await expect.poll(async()=>(await inventory()).tools.length).toBe(1);
 await page.locator('#cardGalleryOpen').evaluate(button=>button.click());
 await expect(page.locator('#cardGallery')).toBeVisible();
 expect(await page.locator('#cardGalleryDeck option').evaluateAll(os=>os.some(o=>o.value.startsWith('combined:')))).toBe(false);
 await page.locator('#cardGalleryClose').click();
 await page.locator('#spreadQuickSelect').selectOption('free');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await placed(page)).length).toBe(1);
 await expect(page.locator('#quickDeal')).toBeEnabled();
 const original=await workspace();
 await page.locator('#quickSnapshotSave').click();
 await page.locator('#snapshotName').fill('Combined regression');
 await page.locator('#snapConfirm').click();
 page.once('dialog',d=>d.accept());
 await page.locator('#quickCollect').click();
 await expect.poll(async()=>(await placed(page)).length).toBe(0);
 await page.locator('#toolbarDeckButton').click();
 page.once('dialog',d=>d.accept());
 await page.getByRole('menuitem',{name:'結合デッキを分離…'}).click();
 await expect.poll(async()=>(await inventory()).tools.length).toBe(2);
 const prior=(await inventory()).tools.map(t=>t.id);
 await page.locator('#quickSnapshotList').click();
 page.once('dialog',d=>d.accept());
 await page.locator('#restoreA').click();
 await expect.poll(async()=>(await inventory()).tools.length).toBe(3);
 const restored=await workspace();
 expect(restored.state.placed.map(c=>c.id)).toEqual(original.state.placed.map(c=>c.id));
 expect(restored.state.placed[0].instanceId).not.toBe(original.state.placed[0].instanceId);
 expect((await inventory()).tools.map(t=>t.id)).toEqual(expect.arrayContaining(prior));
 await page.reload();
 await expect.poll(async()=>(await inventory()).tools.length).toBe(3);
 expect((await workspace()).state.placed).toEqual(restored.state.placed);
});


test('named environment restores combined and separate stocks without restoring dealt cards',async({page})=>{
 test.setTimeout(90000);
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 const inventory=()=>page.evaluate(()=>window.TabulaTableTools.sharedInventory());
 const workspace=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),WORKSPACE);
 expect(await page.evaluate(()=>window.TabulaTableTools.addSharedCard('builtin'))).toBe(true);
 await page.locator('#toolbarDeckButton').click();
 await page.getByRole('menuitem',{name:'カードデッキを結合…'}).click();
 await page.locator('#combineCardChoices input:not(:disabled)').check();
 await page.locator('#combineConfirm').click();
 await expect.poll(async()=>(await inventory()).tools.length).toBe(1);
 expect(await page.evaluate(()=>window.TabulaTableTools.addSharedCard('builtin'))).toBe(true);
 const combined=(await inventory()).tools.find(t=>t.definitionId.startsWith('combined:'));
 expect(combined).toBeTruthy();
 await selectExisting(page,combined.id);
 await page.locator('#spreadQuickSelect').selectOption('free');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await placed(page)).length).toBe(1);
 await expect(page.locator('#quickDeal')).toBeEnabled();
 const ids=(await inventory()).tools.map(t=>t.id).sort();
 await page.evaluate(()=>{localStorage.setItem('tabula_label_mode','number');localStorage.setItem('tabula_label_placement','above');localStorage.setItem('tabula_label_cycle_v1',JSON.stringify(['number','off']));});
 await page.reload();
 await expect(page.locator('#quickDeal')).toBeVisible();
 await page.locator('#openEnvironmentLibrary').evaluate(button=>button.click());
 await page.locator('#environmentName').fill('Shared preset regression');
 await page.locator('#environmentSaveForm button[type=submit]').click();
 await expect(page.locator('#environmentMessage')).toContainText('保存しました');
 await page.locator('#modalClose').click();
 await page.evaluate(()=>{localStorage.setItem('tabula_label_mode','card');localStorage.setItem('tabula_label_placement','below');localStorage.removeItem('tabula_label_cycle_v1');});
 await page.reload();
 await expect(page.locator('#quickDeal')).toBeVisible();
 await page.locator('#openEnvironmentLibrary').evaluate(button=>button.click());
 page.once('dialog',d=>d.accept());
 await page.locator('#environmentOpen').click();
 await expect.poll(async()=>(await inventory()).tools.map(t=>t.id).sort()).toEqual(ids);
 await expect.poll(async()=>(await workspace()).state.deck.length).toBe(156);
 expect((await workspace()).state.placed).toEqual([]);
 expect((await workspace()).retainedCards.liveCombined.sources.length).toBe(2);
 expect((await workspace()).retainedCards.tools.length).toBe(1);
 expect(await page.evaluate(()=>({mode:localStorage.getItem('tabula_label_mode'),placement:localStorage.getItem('tabula_label_placement'),cycle:JSON.parse(localStorage.getItem('tabula_label_cycle_v1'))}))).toEqual({mode:'number',placement:'above',cycle:['number','off']});
});


test('full backup restores combined stocks and display preferences in a fresh browser context',async({page,browser})=>{
 test.setTimeout(90000);
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 expect(await page.evaluate(()=>window.TabulaTableTools.addSharedCard('builtin'))).toBe(true);
 await page.locator('#toolbarDeckButton').click();
 await page.getByRole('menuitem',{name:'カードデッキを結合…'}).click();
 await page.locator('#combineCardChoices input:not(:disabled)').check();
 await page.locator('#combineConfirm').click();
 await expect.poll(()=>page.evaluate(()=>window.TabulaTableTools.sharedInventory().tools.length)).toBe(1);
 await page.locator('#spreadQuickSelect').selectOption('free');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await placed(page)).length).toBe(1);
 await expect(page.locator('#quickDeal')).toBeEnabled();
 await page.evaluate(()=>{
  localStorage.setItem('tabula_label_mode','number');
  localStorage.setItem('tabula_label_placement','above');
  localStorage.setItem('tabula_label_cycle_v1',JSON.stringify(['number','off']));
  localStorage.setItem('tabula_face_preferences_v1',JSON.stringify({major:'arabic',pip:'roman',playing:'arabic',lenormand:'roman'}));
 });
 await page.reload();
 await expect(page.locator('#quickDeal')).toBeVisible();
 const before=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),WORKSPACE);
 const downloadPromise=page.waitForEvent('download');
 await page.locator('#exportAll').evaluate(button=>button.click());
 const download=await downloadPromise;
 const filename=await download.path();
 const target=await browser.newContext({acceptDownloads:true});
 try{
  const fresh=await target.newPage();
  await fresh.goto(page.url());
  await expect(fresh.locator('#quickDeal')).toBeVisible();
  fresh.on('dialog',d=>d.type()==='confirm'?d.accept():d.dismiss());
  await Promise.all([
   fresh.waitForEvent('framenavigated',{predicate:frame=>frame===fresh.mainFrame()}),
   fresh.locator('#externalFile').setInputFiles(filename)
  ]);
  await fresh.waitForLoadState('load');
  await expect.poll(()=>fresh.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null')?.retainedCards?.liveCombined?.id,WORKSPACE)).toBe(before.retainedCards.liveCombined.id);
  await expect(fresh.locator('#quickDeal')).toBeVisible();
  const after=await fresh.evaluate(key=>JSON.parse(localStorage.getItem(key)),WORKSPACE);
  expect(after.state.placed).toEqual(before.state.placed);
  expect(after.retainedCards.liveCombined).toEqual(before.retainedCards.liveCombined);
  expect(await fresh.evaluate(()=>({mode:localStorage.getItem('tabula_label_mode'),placement:localStorage.getItem('tabula_label_placement'),cycle:JSON.parse(localStorage.getItem('tabula_label_cycle_v1')),faces:JSON.parse(localStorage.getItem('tabula_face_preferences_v1'))}))).toEqual({mode:'number',placement:'above',cycle:['number','off'],faces:{major:'arabic',pip:'roman',playing:'arabic',lenormand:'roman'}});
 }finally{await target.close()}
});
