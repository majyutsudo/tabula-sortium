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
 await expect(page.locator('#zone .card')).toHaveCount(1);
 await expect(page.locator('#zone .card')).toBeVisible();
 expect(await page.locator('#zone').evaluate(n=>n.inert)).toBe(true);
 expect(await placed(page)).toEqual(cards);
 await selectExisting(page,'main-card');
 await expect(page.locator('#quickDeal')).toBeVisible();
 await expect(page.locator('#dice-felt')).toBeVisible();
 await expect(page.locator('#dice-felt')).toHaveCSS('pointer-events','none');
 expect(await page.locator('#zone').evaluate(n=>n.inert)).toBe(false);
 expect(await placed(page)).toEqual(cards);
 expect(await page.evaluate(()=>window.TabulaTableTools.sharedInventory().activeId)).toBe('main-card');
 await page.reload();
 await expect(page.locator('#quickDeal')).toBeVisible();
 await expect(page.locator('#dice-felt')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceTable?.snapshot()?.results),{timeout:20000}).toEqual(dice);
 await selectExisting(page,'main-dice');
 await expect.poll(()=>page.evaluate(()=>window.TabulaDiceWorkspace.isContextReady()),{timeout:20000}).toBe(true);
 expect(await page.evaluate(()=>window.TabulaDiceTable.snapshot().results)).toEqual(dice);
 expect(await page.evaluate(()=>window.TabulaTableTools.sharedInventory().activeId)).toBe('main-dice');
 expect(await placed(page)).toEqual(cards);
});
