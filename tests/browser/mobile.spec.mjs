import { test, expect } from '@playwright/test';

test('mobile cockpit actions do not overlap across responsive rows', async ({ page }) => {
  await page.goto('/table.html');
  await expect(page.locator('#quickDeal')).toBeVisible();
  const ids = ['spreadQuickSelect', 'inspectCards', 'spreadNotebook', 'newSessionStandalone'];
  for (const id of ids) await expect(page.locator('#' + id)).toBeVisible();
  const boxes = await Promise.all(ids.map(id => page.locator('#' + id).boundingBox()));
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
    const a=boxes[i],b=boxes[j];
    expect(a&&b).toBeTruthy();
    const overlapX=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);
    const overlapY=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
    expect(overlapX>1&&overlapY>1).toBe(false);
  }
  const spreadGroup=await page.locator('.mobile-cockpit-actions>.toolbar-spread-shortcut').boundingBox();
  const infoButton=await page.locator('#spreadInfoButton').boundingBox();
  expect(spreadGroup && infoButton).toBeTruthy();
  expect(spreadGroup.width).toBeGreaterThan(boxes[0].width);
  expect(infoButton.width).toBeGreaterThan(0);
});

test('mobile card size adjustment persists through reload', async ({ page }) => {
  await page.goto('/table.html');
  const key = 'tabula_sortium_v01';
  const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).settings.cardSize, key);
  await page.locator('#zoomIn').click();
  const after = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).settings.cardSize, key);
  expect(after).toBeGreaterThan(before);
  await page.reload();
  const restored = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).settings.cardSize, key);
  expect(restored).toBe(after);
});

test('new menu is collapsed with readable hints, can be opened and remembers its state', async ({ page }) => {
  await page.goto('/table.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const sections=page.locator('aside .section');
  await expect(sections).toHaveCount(5);
  const expected=[
    ['Ⅰ. 卓の管理','卓の追加・切り替え・管理'],
    ['Ⅱ. 使用する道具','カード・ダイス・展開法'],
    ['Ⅲ. カード操作','シャッフル・カット・配札の設定'],
    ['Ⅳ. アルター設定','テーブルの色彩・演出・装飾の設定'],
    ['Ⅴ. 保存・管理','データの保存・読み込み・初期化']
  ];
  for(let i=0;i<expected.length;i++){
    await expect(sections.nth(i)).toHaveClass(/is-collapsed/);
    await expect(sections.nth(i).locator('.section-title')).toHaveText(expected[i][0]);
    await expect(sections.nth(i).locator('.section-hint')).toHaveText(expected[i][1]);
    await expect(sections.nth(i).locator('.section-hint')).toBeVisible();
    await expect(sections.nth(i).locator('.section-toggle')).toHaveAttribute('aria-expanded','false');
  }
  await expect(page.locator('#openAbout')).toHaveText('About');
  await sections.nth(1).locator('.section-toggle').click();
  await expect(sections.nth(1)).not.toHaveClass(/is-collapsed/);
  await expect(page.locator('#pool')).toBeVisible();
  await page.reload();
  await expect(sections.nth(1)).not.toHaveClass(/is-collapsed/);
  await expect(sections.first()).toHaveClass(/is-collapsed/);
});

test('deck move handle repositions the pile without drawing and survives reload', async ({ page }) => {
  await page.goto('/table.html');
  const handle=page.locator('#deck .deck-move-handle');
  await expect(handle).toBeVisible();
  const before=await page.evaluate(() => JSON.parse(localStorage.getItem('tabula_sortium_v01')).state.placed.length);
  const box=await handle.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width/2+45,box.y+box.height/2-45,{steps:6});
  await page.mouse.up();
  const result=await page.evaluate(() => {
    const v=JSON.parse(localStorage.getItem('tabula_sortium_v01'));
    return {position:v.settings.deckPosition,placed:v.state.placed.length};
  });
  expect(result.position.x).toBeGreaterThan(0);
  expect(result.position.y).toBeGreaterThanOrEqual(0);
  expect(result.placed).toBe(before);
  const moved=await page.locator('#deck').boundingBox();
  await page.reload();
  const restored=await page.locator('#deck').boundingBox();
  expect(Math.abs(moved.x-restored.x)).toBeLessThan(3);
  expect(Math.abs(moved.y-restored.y)).toBeLessThan(3);
  await page.locator('#deck').click({position:{x:12,y:35}});
  const placed=await page.evaluate(() => JSON.parse(localStorage.getItem('tabula_sortium_v01')).state.placed.length);
  expect(placed).toBe(before+1);
});

test('toolbar label cycle respects selected modes and deck handle is print-hidden', async ({page}) => {
  await page.goto('/table.html');
  const toggle=page.locator('#toolbarLabelToggle');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveText('カード名');
  await toggle.click();
  await expect(toggle).toHaveText('番号＋位置名');
  await toggle.click();
  await expect(toggle).toHaveText('非表示');
  await expect(page.locator('#zone .unified-label')).toHaveCount(0);
  await page.reload();
  await expect(toggle).toHaveText('非表示');
  await toggle.click();
  await expect(toggle).toHaveText('カード名');
  await page.locator('#tableManagement .section-toggle').click();
  await page.locator('.label-cycle-settings summary').click();
  const options=page.locator('.label-cycle-options input');
  await expect(options).toHaveCount(5);
  await options.nth(0).uncheck(); // Exclude card name.
  await expect(toggle).toHaveText('番号＋位置名');
  await page.locator('.label-cycle-options input[value="number"]').check();
  await toggle.click();
  await expect(toggle).toHaveText('番号のみ');
  await toggle.click();
  await expect(toggle).toHaveText('非表示');
  await page.reload();
  await expect(toggle).toHaveText('非表示');
  await toggle.click();
  await expect(toggle).toHaveText('番号＋位置名');
  await page.emulateMedia({media:'print'});
  await expect(page.locator('#deck .deck-move-handle')).toBeHidden();
});

test('label settings disclosure belongs to table management', async ({page}) => {
  await page.goto('/table.html');
  await page.locator('#tableManagement .section-toggle').click();
  const summary=page.locator('#tableDisplaySettings .label-cycle-settings > summary');
  await expect(summary).toBeVisible();
  await expect(page.locator('.table-utility-actions .label-cycle-settings')).toHaveCount(0);
  await summary.click();
  await expect(page.locator('.label-cycle-settings')).toHaveAttribute('open','');
  await expect(page.locator('.label-cycle-options input')).toHaveCount(5);
  await expect(page.locator('#labelPlacement')).toBeVisible();
});

test('TABULA TAROT back color is theme-independent, persistent, and limited to its own deck',async ({page})=>{
 await page.goto('/table.html');
 await expect(page.locator('body')).toHaveAttribute('data-tabula-back-tone','sepia');
 expect(await page.locator('#cardBackColor option').allTextContents()).toEqual(['セピア','緑','深紅','紺','紫','黒','象牙色']);
 await page.locator('aside .section > h2 .section-toggle').nth(1).click();
 await page.locator('#instrumentChoiceSection .instrument-display > summary').click();
 await expect(page.locator('#cardBackColorField')).toBeVisible();
 await page.locator('#cardBackColor').selectOption('burgundy');
 await expect(page.locator('body')).toHaveAttribute('data-tabula-back-tone','burgundy');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('tabula_sortium_v01')));
 expect(saved.settings.cardBackColor).toBe('burgundy');
 await page.locator('aside .section > h2 .section-toggle').nth(3).click();
 await page.locator('#visualTheme').selectOption('gothic');
 await expect(page.locator('body')).toHaveAttribute('data-tabula-back-tone','burgundy');
 await page.reload();
 await expect(page.locator('html')).toHaveAttribute('data-table-tools-ready','');
 const instrumentSection=page.locator('#instrumentChoiceSection .section-toggle');
 if(await instrumentSection.getAttribute('aria-expanded')==='false')await instrumentSection.click();
 const displaySummary=page.locator('#instrumentChoiceSection .instrument-display > summary');
 await expect(displaySummary).toBeVisible();
 if(!await page.locator('#cardBackColor').isVisible())await displaySummary.click();
 await expect(page.locator('#cardBackColor')).toHaveValue('burgundy');
 await expect(page.locator('#deckLibrarySelect option[value="simple"]')).toHaveCount(0);
 await expect(page.locator('#deckLibrarySelect')).toHaveValue('builtin');
 await expect(page.locator('#cardDesign')).toHaveValue('standard');
 await expect(page.locator('#cardBackColor')).toHaveValue('burgundy');
 await expect(page.locator('body')).toHaveAttribute('data-tabula-back','on');
 const deckBackground=await page.evaluate(()=>getComputedStyle(document.querySelector('#deck')).backgroundImage);
 expect(deckBackground).toContain('/backs/burgundy.webp');
 for(const tone of ['sepia','green','burgundy','navy','purple','black','ivory']){
  await page.locator('#cardBackColor').selectOption(tone);
  await expect(page.locator('body')).toHaveAttribute('data-tabula-back-tone',tone);
  const background=await page.evaluate(()=>getComputedStyle(document.querySelector('#deck')).backgroundImage);
  expect(background).toContain('/backs/'+tone+'.webp');
  const image=await page.evaluate(async color=>{
   const img=new Image();
   img.src='images/decks/tabula-tarot/backs/'+color+'.webp';
   try{await img.decode();return {width:img.naturalWidth,height:img.naturalHeight}}catch{return null}
  },tone);
  expect(image).not.toBeNull();
  expect(image.width).toBeGreaterThanOrEqual(512);
 }
 const deckAfter=await page.evaluate(()=>getComputedStyle(document.querySelector('#deck')).backgroundImage);
 expect(deckAfter).toContain('/backs/ivory.webp');
});

test('mobile deck selector excludes retired Simple and preserves standard selection',async({page})=>{
 await page.goto('/table.html');
 const section=page.locator('aside .section > h2 .section-toggle').nth(1);
 if(!await page.locator('#deckLibrarySelect').isVisible())await section.click();
 await expect(page.locator('#deckLibrarySelect option[value="simple"]')).toHaveCount(0);
 await expect(page.locator('#deckLibrarySelect')).toHaveValue('builtin');
 await page.reload();
 await expect(page.locator('#deckLibrarySelect')).toHaveValue('builtin');
});

test('mobile toolbar finishes initialization with visible, non-overlapping controls and a full deck',async({page})=>{
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/table.html');
 await expect(page.locator('.mobile-cockpit-actions')).toBeVisible();
 await expect(page.locator('#spreadQuickSelect')).toBeVisible();
 await expect(page.locator('#inspectCards')).toBeVisible();
 await expect(page.locator('#toolbarLabelToggle')).toBeVisible();
 await expect(page.locator('#deck')).toBeVisible();
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('tabula_sortium_v01')));
 expect(state.state.deck).toHaveLength(78);
 expect(errors).toEqual([]);
 const ids=['spreadQuickSelect','inspectCards','spreadNotebook','newSessionStandalone'];
 const boxes=await Promise.all(ids.map(id=>page.locator('#'+id).boundingBox()));
for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
    const a=boxes[i],b=boxes[j];
    expect(a&&b).toBeTruthy();
    const overlapX=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);
    const overlapY=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
    expect(overlapX>1&&overlapY>1).toBe(false);
  }
});

test('pinch hands off to single-finger pan and full-view recovery clears the camera',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Multi-touch injection requires Chromium CDP; verify on physical Safari separately.');
 await page.goto('/table.html');
 await expect(page.locator('#stage')).toHaveClass(/mobile-camera-enabled/);
 const stage=page.locator('#stage');
 await stage.scrollIntoViewIfNeeded();
 const box=await stage.boundingBox();
 expect(box).toBeTruthy();
 const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
 const cdp=await page.context().newCDPSession(page);
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const point=(id,x,y)=>({id,x,y});
 const transform=()=>page.locator('#surface').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).toJSON());
 await send('touchStart',[point(1,x-25,y),point(2,x+25,y)]);
 await send('touchMove',[point(1,x-55,y),point(2,x+55,y)]);
 await expect.poll(async()=> (await transform()).a).toBeGreaterThan(1.5);
 // Chromium's default CDP path releases the listed contact, not the remaining contact.
 await send('touchEnd',[point(2,x+55,y)]);
 const before=await transform();
 await send('touchMove',[point(1,x-85,y+20)]);
 await expect.poll(async()=>{const m=await transform();return Math.hypot(m.e-before.e,m.f-before.f)}).toBeGreaterThan(5);
 await send('touchEnd',[]);
 await expect(stage).not.toHaveClass(/camera-moving/);
 await page.getByRole('button',{name:'卓の拡大と移動を解除して全景に戻る'}).click();
 await expect.poll(async()=> (await transform()).a).toBe(1);
 await expect(stage).not.toHaveClass(/camera-moving/);
 await cdp.detach();
});

for(const opening of ['flip','unfold'])test('floating '+opening+' has an independent reading camera',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Multi-touch injection requires Chromium CDP; verify on physical Safari separately.');
 await page.goto('/table.html');
 await expect(page.locator('html')).toHaveAttribute('data-table-tools-ready','');
 const before=await page.locator('#surface').evaluate(el=>el.style.transform);
 const pageScale=await page.evaluate(()=>visualViewport.scale);
 // Exercise the shared presentation engine with representative card/paper
 // fixtures, independently of deck selection and randomized dealing.
 await page.evaluate(opening=>{
  const origin=document.querySelector('#deck'),face=document.createElement('div');
  face.className=opening==='unfold'?'object-paper-long':'card-revelation-face';
  face.textContent='開示結果';
  window.TabulaObjectView.revealObject({origin,area:document.querySelector('#stage'),face,opening,effects:false});
 },opening);
 const dialog=page.locator('.object-revelation-stage');
 await expect(dialog).toHaveAttribute('data-reading-ready','true');
 const object=dialog.locator('.object-revelation-object');
 const box=await object.boundingBox();
 expect(box).toBeTruthy();
 const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
 const cdp=await page.context().newCDPSession(page);
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const p=(id,x,y)=>({id,x,y});
 const matrix=()=>object.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).toJSON());
 await send('touchStart',[p(1,x-20,y),p(2,x+20,y)]);
 await send('touchMove',[p(1,x-70,y),p(2,x+70,y)]);
 await expect.poll(async()=> (await matrix()).a).toBeGreaterThan(2);
 await send('touchEnd',[]);
 await expect(dialog).toBeVisible();
 const initial=await matrix();
 await send('touchStart',[p(1,x,y)]);
 await send('touchMove',[p(1,x,y+45)]);
 await send('touchEnd',[]);
 await expect.poll(async()=>Math.abs((await matrix()).f-initial.f)).toBeGreaterThan(5);
 await expect(dialog).toBeVisible();
 expect(await page.evaluate(()=>visualViewport.scale)).toBe(pageScale);
 expect(await page.locator('#surface').evaluate(el=>el.style.transform)).toBe(before);
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 expect(await page.locator('#surface').evaluate(el=>el.style.transform)).toBe(before);
 await cdp.detach();
});
