import {test,expect} from '@playwright/test';
const WORKSPACE='tabula_sortium_v01',SPREADS='tabula_sortium_spread_library_v1';
const saved=(page,key)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const fixture={id:'custom_fixed_altar',name:'固定札の祭壇',slots:[
 {x:24,y:48,angle:0,name:'通常札'},
 {x:50,y:48,angle:15,name:'固定札一',fixedCard:{id:'major_01',reversed:true,faceUp:true}},
 {x:76,y:48,angle:0,name:'固定札二',fixedCard:{id:'major_02',reversed:false,faceUp:false}}
]};
test.beforeEach(async({page})=>{
 await page.goto('/table.html');await page.evaluate(()=>localStorage.clear());await page.reload();
 await expect(page.locator('#quickDeal')).toBeVisible();
});
test('fixed spread reserves future faces, replays orientation and facing, and survives a new reading',async({page})=>{
 await page.evaluate(({key,item})=>localStorage.setItem(key,JSON.stringify([item])),{key:SPREADS,item:fixture});
 await page.reload();
 await page.locator('#spreadQuickSelect').selectOption(fixture.id);
 await page.evaluate(key=>{
  const data=JSON.parse(localStorage.getItem(key));
  const fixed=['major_01','major_02'];
  // Deliberately put both fixed faces at the top; the first normal slot must skip them.
  data.state.deck.sort((a,b)=>{const rank=c=>fixed.includes(c.id)?fixed.indexOf(c.id):2;return rank(a)-rank(b)});
  localStorage.setItem(key,JSON.stringify(data));
 },WORKSPACE);
 await page.reload();
 const original=(await saved(page,WORKSPACE)).state.deck;
 expect(original.slice(0,2).map(c=>c.id)).toEqual(['major_01','major_02']);
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await saved(page,WORKSPACE)).state.placed.length).toBe(3);
 await expect(page.locator('#quickDeal')).toContainText('ディール');
 let state=(await saved(page,WORKSPACE)).state;
 expect(state.placed.find(c=>c.slot===0).id).toBe(original[2].id);
 expect(state.placed.find(c=>c.slot===1)).toMatchObject({id:'major_01',reversed:true,faceUp:true,angle:15});
 expect(state.placed.find(c=>c.slot===2)).toMatchObject({id:'major_02',reversed:false,faceUp:false});
 expect(new Set([...state.deck,...state.placed].map(c=>c.instanceId)).size).toBe(original.length);
 await page.locator('#newSessionStandalone').click();
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await saved(page,WORKSPACE)).state.placed.length).toBe(3);
 await expect(page.locator('#quickDeal')).toContainText('ディール');
 state=(await saved(page,WORKSPACE)).state;
 expect(state.placed.find(c=>c.slot===1)).toMatchObject({id:'major_01',reversed:true,faceUp:true});
 expect(state.placed.find(c=>c.slot===2)).toMatchObject({id:'major_02',reversed:false,faceUp:false});
});
test('missing fixed face stops before dealing any normal card',async({page})=>{
 const item=structuredClone(fixture);item.slots[2].fixedCard.id='nonexistent_face';
 await page.evaluate(({key,item})=>localStorage.setItem(key,JSON.stringify([item])),{key:SPREADS,item});
 await page.reload();await page.locator('#spreadQuickSelect').selectOption(item.id);
 const before=(await saved(page,WORKSPACE)).state;
 await page.locator('#quickDeal').click();
 await expect(page.locator('#status')).toContainText('固定札');
 const after=(await saved(page,WORKSPACE)).state;
 expect(after.deck).toEqual(before.deck);expect(after.placed).toEqual(before.placed);
});
test('workbench captures existing faces, supports mixed positions, and preserves them on editing',async({page})=>{
 await page.setViewportSize({width:1440,height:1100});
 await page.locator('#spreadQuickSelect').selectOption('three');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await saved(page,WORKSPACE)).state.placed.length).toBe(3);
 await expect(page.locator('#quickDeal')).toContainText('ディール');
 const original=(await saved(page,WORKSPACE)).state.placed;
 await page.locator('#spreadNotebook').click();await page.locator('#archiveCapture').click();
 await expect(page.locator('#spreadWorkbench')).toBeVisible();
 await page.locator('#spreadWorkbenchFields input').first().fill('記録した祭壇');
 await page.locator('#spreadFixAllCards').click();
 // The checkbox and its label must stay together, with the fixed settings
 // grouped on one line on desktop and wrapped on narrow screens.
 const controls=page.locator('.spread-fixed-controls').first();
 const layout=()=>controls.evaluate(el=>{
  const label=el.querySelector('.spread-fixed-toggle'),check=label.querySelector('input');
  const text=document.createRange();text.selectNode(label.lastChild);
  const rect=check.getBoundingClientRect(),caption=text.getBoundingClientRect();
  const selects=[...el.querySelectorAll('select')].map(s=>s.getBoundingClientRect());
  return {gap:caption.left-rect.right,checkboxWidth:rect.width,
   rowCount:new Set(selects.map(s=>Math.round(s.top))).size,
   inside:selects.every(s=>s.left>=el.getBoundingClientRect().left-1&&s.right<=el.getBoundingClientRect().right+1)};
 });
 await expect.poll(layout).toMatchObject({rowCount:1,inside:true});
 const desktop=await layout();
 expect(desktop.checkboxWidth).toBeLessThanOrEqual(20);
 expect(desktop.gap).toBeGreaterThanOrEqual(0);expect(desktop.gap).toBeLessThanOrEqual(12);
 await page.setViewportSize({width:390,height:844});
 await expect.poll(layout).toMatchObject({rowCount:2,inside:true});
 const mobile=await layout();expect(mobile.gap).toBeLessThanOrEqual(12);
 await page.setViewportSize({width:1440,height:1100});
 await page.getByLabel('2番のカードを固定',{exact:true}).uncheck();
 await page.getByLabel('1番の固定札の正逆',{exact:true}).selectOption('rev');
 await page.getByLabel('1番の固定札の表裏',{exact:true}).selectOption('face');
 await page.locator('#spreadSave').click();
 await expect.poll(async()=>(await saved(page,SPREADS))?.length??0).toBe(1);
 const spread=(await saved(page,SPREADS))[0];
 expect(spread.slots[0].fixedCard).toMatchObject({id:original.find(c=>c.slot===0).id,reversed:true,faceUp:true});
 expect(spread.slots[1].fixedCard).toBeUndefined();
 expect(spread.slots[2].fixedCard.id).toBe(original.find(c=>c.slot===2).id);
 expect((await saved(page,WORKSPACE)).state.placed).toEqual(original);
 await page.locator('#spreadNotebook').click();
 await page.locator('#archiveItems').getByRole('button',{name:'編集',exact:true}).click();
 await expect(page.getByLabel('1番のカードを固定',{exact:true})).toBeChecked();
 await expect(page.getByLabel('2番のカードを固定',{exact:true})).not.toBeChecked();
 await page.locator('#spreadSave').click();
 expect((await saved(page,SPREADS))[0].slots).toEqual(spread.slots);
});
