import { test, expect } from '@playwright/test';

const WORKSPACE = 'tabula_sortium_v01';
const HISTORY = 'tabula_sortium_history_v034';
const SPREADS = 'tabula_sortium_spread_library_v1';

async function saved(page, key) {
  for(let attempt=0;attempt<5;attempt++){
    try{return await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key)}
    catch(error){
      if(attempt===4||!/Execution context was destroyed|navigation/i.test(error.message))throw error;
      await page.waitForLoadState('domcontentloaded');
    }
  }
}

async function openCardDisplaySettings(page){
 const section=page.locator('#instrumentChoiceSection');
 const toggle=section.locator('.section-toggle');
 if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
 const details=section.locator('.instrument-display');
 if(await details.getAttribute('open')===null)await details.locator('summary').click();
 await expect(page.locator('#cardLanguage')).toBeVisible();
}
async function openCurrentDeckEditor(page,deckId='builtin'){
 const toggle=page.locator('#instrumentChoiceSection .section-toggle');
 if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
 const name=await page.locator('#deckLibrarySelect option').evaluateAll((options,id)=>options.find(o=>o.value===id)?.textContent,deckId);
 await page.locator('.instrument-manager-open').click();
 await expect(page.locator('#instCatalogue')).toBeVisible();
 const row=page.locator('#instCatalogue .instrument-catalogue-row').filter({has:page.getByText(name.replace(/（\d+枚）$/,'').trim(),{exact:true})});
 await expect(row).toHaveCount(1);
 if(deckId==='builtin')await expect(row.getByRole('button',{name:'編集',exact:true})).toBeDisabled();
 await row.getByRole('button',{name:deckId==='builtin'?'複製':'編集',exact:true}).click();
 await expect(page.locator('#deckEditorName')).toBeVisible();
}
async function saveAndSelectDeck(page){
 const before=(await saved(page,WORKSPACE)).settings.deckId;
 await page.locator('#deckEditorSave').click();
 await expect(page.locator('#instCatalogue')).toBeVisible();
 const deck=(await saved(page,'tabula_sortium_deck_library_v1'))[0];
 expect((await saved(page,WORKSPACE)).settings.deckId).toBe(before);
 await page.locator('#modalClose').click();
 await page.locator('#deckLibrarySelect').selectOption(deck.id);
 await expect.poll(async()=>(await saved(page,WORKSPACE)).settings.deckId).toBe(deck.id);
 return deck;
}

test.beforeEach(async ({ page }) => {
  // Every test uses an isolated browser context and a clean localStorage.
  await page.goto('/table.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('#quickDeal')).toBeVisible();
  // Open the settings required by legacy acceptance cases; fresh-start folding has its own test.
  for (const button of await page.locator('aside .section > h2 .section-toggle').all()) await button.click();
});

test('fresh default configuration uses Celtic cross, overhand and card labels', async ({ page }) => {
  const workspace = await saved(page, WORKSPACE);
  expect(workspace.settings.spread).toBe('celtic');
  expect(workspace.settings.shuffleMethod).toBe('overhand');
  expect(workspace.settings.cardSize).toBe(1.0); // Celtic-cross desktop preset
  await expect(page.locator('#spread')).toHaveValue('celtic');
  await expect(page.locator('#shuffleMethod')).toHaveValue('overhand');
  await expect(page.locator('#toolbarLabelToggle')).toHaveAttribute('data-label-mode', 'card');
  await expect(page.locator('#toolbarLabelToggle')).toHaveText('カード名');
  await expect(page.locator('#numberCardStyle')).toHaveCount(0);
  const pools = await page.locator('#pool option').evaluateAll(options => options.map(x => x.value));
  expect(pools).toEqual(['all', 'major', 'minor', 'court', 'custom']);
  await page.locator('#quickDeal').click();
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(10);
  await page.reload();
  await expect(page.locator('#toolbarLabelToggle')).toHaveAttribute('data-label-mode', 'card');
  await expect(page.locator('#toolbarLabelToggle')).toHaveText('カード名');
});

test('new session is saved in schema v1 and restores its deck across reload', async ({ page }) => {
  const before = await saved(page, WORKSPACE);
  expect(before.schemaVersion).toBe(1);
  expect(before.state.deck).toHaveLength(78);
  expect(before.settings.spread).toBeTruthy();
  await page.reload();
  const after = await saved(page, WORKSPACE);
  expect(after.schemaVersion).toBe(1);
  expect(after.state.deck).toEqual(before.state.deck);
  expect(after.state.placed).toEqual(before.state.placed);
});

test('dealing cards persists identities and slots after reload', async ({ page }) => {
  await page.locator('#spreadQuickSelect').selectOption('three');
  await page.locator('#quickDeal').click();
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(3);
  const before = await saved(page, WORKSPACE);
  expect(new Set(before.state.placed.map(p => p.id)).size).toBe(3);
  await page.reload();
  const after = await saved(page, WORKSPACE);
  expect(after.state.placed).toEqual(before.state.placed);
  expect(after.state.deck).toEqual(before.state.deck);
});

test('physical IDs survive dealing, collection, next reading and reload', async ({ page }) => {
  const initial = await saved(page, WORKSPACE);
  const identities = new Map(initial.state.deck.map(c => [c.id, c.instanceId]));
  expect(identities.size).toBe(78);
  expect(new Set(identities.values()).size).toBe(78);
  await page.locator('#spreadQuickSelect').selectOption('three');
  await page.locator('#quickDeal').click();
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(3);
  const dealt = await saved(page, WORKSPACE);
  for (const c of dealt.state.placed) expect(c.instanceId).toBe(identities.get(c.id));
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#quickCollect').click();
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(0);
  const collected = await saved(page, WORKSPACE);
  expect(collected.state.deck.slice(0, 3).map(c => c.instanceId))
    .toEqual(dealt.state.placed.map(c => c.instanceId));
  const afterCollection = new Map(collected.state.deck.map(c => [c.id, c.instanceId]));
  expect(afterCollection).toEqual(identities);
  await page.locator('#newSessionStandalone').click();
  const next = await saved(page, WORKSPACE);
  expect(new Map(next.state.deck.map(c => [c.id, c.instanceId]))).toEqual(identities);
  await page.reload();
  const restored = await saved(page, WORKSPACE);
  expect(restored.state.deck).toEqual(next.state.deck);
});

test('custom spreads retain positions, labels, and saved card size', async ({ page }) => {
  const custom = {
    id: 'custom_test_fixture',
    name: '自動テストの展開法',
    slots: [{ x: 33, y: 40, angle: 0, name: '第一の位置' },
      { x: 66, y: 60, angle: 15, name: '第二の位置' }],
    cardSize: 1.45
  };
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify([value])), { key: SPREADS, value: custom });
  await page.reload();
  const choices = await page.locator('#spreadQuickSelect option').evaluateAll(nodes => nodes.map(n => n.value));
  expect(choices).toContain(custom.id);
  await page.locator('#spreadQuickSelect').selectOption(custom.id);
  const selected = await saved(page, WORKSPACE);
  expect(selected.settings.spread).toBe(custom.id);
  expect(selected.settings.cardSize).toBeCloseTo(custom.cardSize, 4);
  expect((await saved(page, SPREADS))[0]).toMatchObject(custom);
});

test('full JSON backup keeps schema, readings and custom spreads', async ({ page }) => {
  await page.locator('#altarShortcut').evaluate(e=>{e.value='standard:twin-pillars';e.dispatchEvent(new Event('change',{bubbles:true}));});
  await expect(page.locator('#altar .altar-object')).toHaveCount(6);
  await page.locator('#spreadQuickSelect').selectOption('three');
  await page.locator('#quickDeal').click();
  // The last card is persisted before the asynchronous deal releases its lock.
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(3);
  await expect(page.locator('#quickDeal')).toHaveAttribute('title','スプレッドへディール');
  const before = await saved(page, WORKSPACE);
  const pendingDownload=page.waitForEvent('download',{timeout:10000});
  const [download] = await Promise.all([
    pendingDownload,
    (async()=>{await page.locator('#exportAll').click();await expect(page.locator('#status')).toHaveText('全データのバックアップを書き出しました。');})()
  ]);
  const file = await download.createReadStream();
  let raw = '';
  for await (const chunk of file) raw += chunk.toString();
  const exported = JSON.parse(raw);
  expect(exported).toMatchObject({ format: 'tabula-sortium', version: 3, kind: 'backup' });
  expect(exported.workspace.schemaVersion).toBe(1);
  expect(exported.workspace.state.placed).toEqual(before.state.placed);
  expect(exported.workspace.settings.candles).toEqual(before.settings.candles);
  expect(exported.snapshots).toEqual([]);
  expect(Array.isArray(exported.spreadLibrary)).toBe(true);

  // Restore into the same isolated browser after changing its workspace.
  await page.locator('#newSessionStandalone').click();
  const confirm = page.waitForEvent('dialog').then(d => d.accept());
  await page.locator('#externalFile').setInputFiles({
    name: 'tabula-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(raw, 'utf8')
  });
  await confirm;
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(before.state.placed.length);
  const restored = await saved(page, WORKSPACE);
  expect(restored.state.deck).toEqual(before.state.deck);
  expect(restored.state.placed).toEqual(before.state.placed);
  expect(restored.settings.candles).toEqual(before.settings.candles);
});

test('invalid JSON does not replace the current workspace', async ({ page }) => {
  const before = await saved(page, WORKSPACE);
  const alert = page.waitForEvent('dialog').then(async d => {
    expect(d.type()).toBe('alert');
    await d.accept();
  });
  await page.locator('#externalFile').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{broken', 'utf8')
  });
  await alert;
  expect(await saved(page, WORKSPACE)).toEqual(before);
  expect(await saved(page, HISTORY)).toBeNull();
});

test('settings reset preserves the current reading', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('tabula-deal-actions-v1', JSON.stringify([{name:'初期化テスト用ディール',steps:[{type:'skip-deal',skip:1,times:2}],autoDeal:true}])));
  await page.reload();
  await expect(page.locator('#quickDealChoice option')).toHaveText(['番号順','初期化テスト用ディール','手順を編集・登録…']);
  await page.locator('.label-cycle-settings summary').click();
  await page.locator('.label-cycle-options input[value="number"]').check();
  await page.locator('#toolbarLabelToggle').click();
  await page.locator('#toolbarLabelToggle').click();
  await expect(page.locator('#toolbarLabelToggle')).toHaveText('番号のみ');
  await page.locator('#quickDeal').click();
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(10);
  await expect(page.locator('#quickDeal')).toHaveAttribute('title','スプレッドへディール');
  const before = await saved(page, WORKSPACE);
  const confirm = page.waitForEvent('dialog').then(d => d.accept());
  await page.locator('#resetSettings').click();
  await confirm;
  const after = await saved(page, WORKSPACE);
  expect(after.state.placed).toEqual(before.state.placed);
  expect(after.settings.spread).toBe('celtic');
  expect(after.settings.shuffleMethod).toBe('overhand');
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('tabula-deal-actions-v1')))).toHaveLength(1);
  await expect(page.locator('#quickDealChoice option')).toHaveCount(3);
  await expect(page.locator('#toolbarLabelToggle')).toHaveAttribute('data-label-mode', 'card');
  await expect(page.locator('#toolbarLabelToggle')).toHaveText('カード名');
});

test('all-data reset discards readings and returns card size to its default', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('tabula-deal-actions-v1', JSON.stringify([{name:'初期化テスト用ディール',steps:[{type:'skip-deal',skip:1,times:2}],autoDeal:true}])));
  await page.reload();
  await expect(page.locator('#quickDealChoice option')).toHaveText(['番号順','初期化テスト用ディール','手順を編集・登録…']);
  await page.locator('.label-cycle-settings summary').click();
  await page.locator('.label-cycle-options input[value="number"]').check();
  await page.locator('#toolbarLabelToggle').click();
  await page.locator('#toolbarLabelToggle').click();
  await expect(page.locator('#toolbarLabelToggle')).toHaveText('番号のみ');
  await page.locator('#quickDeal').click();
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(10);
  await expect(page.locator('#quickDeal')).toHaveAttribute('title','スプレッドへディール');
  const originalSize = await page.evaluate(() => JSON.parse(localStorage.getItem('tabula_sortium_v01')).settings.cardSize);
  await page.locator('#zoomIn').click();
  const changedSize = await page.evaluate(() => JSON.parse(localStorage.getItem('tabula_sortium_v01')).settings.cardSize);
  expect(changedSize).toBeGreaterThan(originalSize);
  page.on('dialog', dialog => dialog.accept());
  await page.locator('#resetEverything').click();
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(0);
  const fresh = await saved(page, WORKSPACE);
  expect(fresh.schemaVersion).toBe(1);
  expect(fresh.settings.cardSize).toBe(originalSize);
  expect(fresh.settings.cardSize).toBe(1.0);
  // The Celtic cross uses a tighter preset; slots 7–10 must not overlap after reset.
  const rightColumn = await page.locator('#zone .slot:is([data-slot-index="6"],[data-slot-index="7"],[data-slot-index="8"],[data-slot-index="9"])').evaluateAll(nodes => nodes.map(node => {
    const r = node.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
  }).sort((a, b) => a.top - b.top));
  expect(rightColumn).toHaveLength(4);
  for (let i = 1; i < rightColumn.length; i++)
    expect(rightColumn[i - 1].bottom).toBeLessThanOrEqual(rightColumn[i].top + 1);

  expect(await page.evaluate(() => localStorage.getItem('tabula-deal-actions-v1'))).toBeNull();
  await expect(page.locator('#quickDealChoice option')).toHaveCount(2);
  await expect(page.locator('#quickDealChoice')).toHaveValue('');
  expect(await saved(page, HISTORY)).toBeNull();
  expect((await saved(page, SPREADS))||[]).toEqual([]);
  expect(Number(await page.evaluate(() => localStorage.getItem('tabula_card_size_v2')))).toBe(originalSize);
  await expect(page.locator('#toolbarLabelToggle')).toHaveAttribute('data-label-mode', 'card');
  await expect(page.locator('#toolbarLabelToggle')).toHaveText('カード名');
  expect(fresh.settings.spread).toBe('celtic');
  expect(fresh.settings.shuffleMethod).toBe('overhand');
});

test('saved readings can be reopened and restored after page reload', async ({ page }) => {
  await page.locator('#altarShortcut').evaluate(e=>{e.value='standard:twin-pillars';e.dispatchEvent(new Event('change',{bubbles:true}));});
  await expect(page.locator('#altar .altar-object')).toHaveCount(6);
  await page.locator('#spreadQuickSelect').selectOption('three');
  await page.locator('#quickDeal').click();
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(3);
  await expect(page.locator('#quickDeal')).toHaveAttribute('title','スプレッドへディール');
  const before = await saved(page, WORKSPACE);

  await page.locator('#quickSnapshotSave').click();
  await page.locator('#snapshotName').fill('自動テストの占例');
  await page.locator('#snapConfirm').click();
  await expect.poll(async () => (await saved(page, HISTORY))?.length ?? 0).toBe(1);
  const stored = (await saved(page, HISTORY))[0];
  expect(stored.name).toBe('自動テストの占例');
  expect(stored.placed).toEqual(before.state.placed);
  expect(stored.deck).toEqual(before.state.deck);
  expect(stored.settings.candles).toEqual(before.settings.candles);

  await page.reload();
  await page.locator('#newSessionStandalone').click();
  expect((await saved(page, WORKSPACE)).state.placed).toHaveLength(0);
  await page.locator('#altarShortcut').evaluate(e=>{e.value='standard:planets';e.dispatchEvent(new Event('change',{bubbles:true}));});
  await expect(page.locator('#altar .altar-object')).toHaveCount(7);
  const currentAltar=(await saved(page,WORKSPACE)).settings.candles;
  expect(currentAltar).not.toEqual(before.settings.candles);
  await page.locator('#quickSnapshotList').click();
  await expect(page.locator('#compareA')).toHaveValue(stored.id);
  page.on('dialog', dialog => dialog.accept());
  await page.locator('#restoreA').click();
  await expect.poll(async () => (await saved(page, WORKSPACE)).state.placed.length).toBe(3);
  const after = await saved(page, WORKSPACE);
  expect(after.state.placed).toEqual(before.state.placed);
  expect(after.state.deck).toEqual(before.state.deck);
  expect(after.settings.candles).toEqual(currentAltar);
  await page.reload();
  expect((await saved(page, WORKSPACE)).state.placed).toEqual(before.state.placed);
});

test('custom Marseille-style deck saves French names, swaps VIII/XI, and restores full-area plain pips', async ({ page }) => {
 await openCurrentDeckEditor(page);
 await expect(page.locator('#deckEditorName')).toBeVisible();
 await page.locator('#deckEditorName').fill('Tarot de Marseille — étude');
 await page.locator('#deckEditorLanguage').selectOption('fr');
 await page.locator('#deckEditorSwap').click();
 await page.locator('#deckEditorPip').selectOption('none');
 await page.locator('#deckEditorBack').selectOption('navy');
 await expect(page.locator('.deck-major-number[data-major="major_08"]')).toHaveValue('11');
 await expect(page.locator('.deck-major-number[data-major="major_11"]')).toHaveValue('8');
 await expect(page.locator('.deck-editor-card-name[data-name="major_11"]')).toHaveValue('La Justice');
 await saveAndSelectDeck(page);
 const decks=await saved(page,'tabula_sortium_deck_library_v1');
 expect(decks).toHaveLength(1);
 expect(decks[0].name).toBe('Tarot de Marseille — étude');
 expect(decks[0].majorNumbers.major_08).toBe(11);
 expect(decks[0].majorNumbers.major_11).toBe(8);
 expect(decks[0].language).toBe('fr');
 expect(decks[0].names.major_08).toBeUndefined();
 expect(decks[0].names.major_11).toBeUndefined();
 expect(decks[0].pipBackground).toBe('none');
 expect(decks[0].backColor).toBe('navy');
 expect((await saved(page,WORKSPACE)).settings.deckId).toBe(decks[0].id);
 await expect(page.locator('#deckLibrarySelect')).toHaveValue(decks[0].id);
 await page.locator('#cardGalleryOpen').click();
 await page.locator('#cardGalleryFilter').selectOption('major');
 await expect(page.locator('#cardGalleryGrid .gallery-tile').nth(8)).toContainText('La Justice');
 await expect(page.locator('#cardGalleryGrid .gallery-tile').nth(11)).toContainText('La Force');
 await page.locator('#cardGalleryFilter').selectOption('pip');
 await expect(page.locator('#cardGalleryGrid .gallery-tile').first().locator('.ace-background')).toHaveCount(0);
 await expect(page.locator('#cardGalleryGrid .gallery-tile').nth(1).locator('.pip-landscape')).toHaveCount(0);
 await page.locator('#cardGalleryClose').click();
 await page.reload();
 expect((await saved(page,'tabula_sortium_deck_library_v1'))[0].pipBackground).toBe('none');
 await expect(page.locator('#deckLibrarySelect')).toHaveValue(decks[0].id);
 await expect(page.locator('#cardBackColor')).toHaveValue('navy');
 const toggle=page.locator('#instrumentChoiceSection .section-toggle');
 if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
 await page.locator('#deckLibrarySelect').selectOption('builtin');
 await page.locator('#cardGalleryOpen').click();
 await page.locator('#cardGalleryFilter').selectOption('pip');
 await expect(page.locator('#cardGalleryGrid .gallery-tile').nth(1).locator('.pip-landscape')).toHaveCount(1);
});

test('deck definitions validate unique major numbers and one or more included cards', async ({ page }) => {
 const result=await page.evaluate(()=>{
  const store=TabulaDeckStore,all=TabulaCatalog.cards;
  const deck=store.fresh(all,'deck_test','Test');
  const before=store.validate(deck,all);
  store.swapNumber(deck,all,'major_08',11);
  const switched=store.validate(deck,all)&&deck.majorNumbers.major_08===11&&deck.majorNumbers.major_11===8;
  deck.majorNumbers.major_11=11;
  const duplicate=store.validate(deck,all);
  deck.majorNumbers.major_11=8;deck.included=[];
  const empty=store.validate(deck,all);
  return {before,switched,duplicate,empty}
 });
 expect(result).toEqual({before:true,switched:true,duplicate:false,empty:false});
});

test('numberless Fool, major numbering and independent language preset persist',async ({page})=>{
 await openCurrentDeckEditor(page);
 await page.locator('#deckEditorName').fill('Le Mat sans numéro');
 await page.locator('#deckEditorLanguage').selectOption('fr');
 await page.locator('.deck-major-number[data-major="major_00"]').selectOption('none');
 await page.locator('#deckEditorPip').selectOption('none');
 const deck=await saveAndSelectDeck(page);
 expect(deck.majorNumbers.major_00).toBeNull();
 expect(deck.language).toBe('fr');
 await page.locator('#cardGalleryOpen').click();
 await page.locator('#cardGalleryFilter').selectOption('major');
 await page.locator('#cardGalleryGrid .gallery-tile').filter({hasText:'Le Mat'}).click();
 await expect(page.locator('#cardGalleryLabel')).toContainText('Le Mat');
 const code=await page.locator('#cardGalleryLarge').evaluate(el=>el.outerHTML);
 expect(code).not.toMatch(/>0<\/text>/);
 await page.locator('#cardGalleryBack').click();
 await page.locator('#cardGalleryClose').click();
 await page.reload();
 expect((await saved(page,'tabula_sortium_deck_library_v1'))[0].majorNumbers.major_00).toBeNull();
 await expect(page.locator('#cardLanguage')).toHaveValue('fr');
 await expect(page.locator('#pipBackground')).toHaveValue('none');
});

test('built-in deck language and traditional pip option can change without cloning', async ({page})=>{
 await openCardDisplaySettings(page);
 await page.locator('#cardLanguage').selectOption('de');
 await page.locator('#pipBackground').selectOption('none');
 await expect(page.locator('#cardLanguage')).toHaveValue('de');
 await page.locator('#cardGalleryOpen').click();
 await page.locator('#cardGalleryFilter').selectOption('major');
 await expect(page.locator('#cardGalleryGrid .gallery-tile').first()).toContainText('Der Narr');
 await page.locator('#cardGalleryFilter').selectOption('pip');
 await expect(page.locator('#cardGalleryGrid .gallery-tile').nth(1).locator('.pip-landscape')).toHaveCount(0);
 await page.locator('#cardGalleryClose').click();
 await page.reload();
 await expect(page.locator('#cardLanguage')).toHaveValue('de');
 await expect(page.locator('#pipBackground')).toHaveValue('none');
 await openCardDisplaySettings(page);
 await page.locator('#pipBackground').selectOption('landscape');
 await page.locator('#cardGalleryOpen').click();
 await page.locator('#cardGalleryFilter').selectOption('pip');
 await expect(page.locator('#cardGalleryGrid .gallery-tile').nth(1).locator('.pip-landscape')).toHaveCount(1);
});

test('manual pile holds a physical card, leaves a refillable slot, and survives reload',async ({page})=>{
 await page.locator('#spreadQuickSelect').selectOption('three');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await saved(page,WORKSPACE)).state.placed.length).toBe(3);
 const before=await saved(page,WORKSPACE);
 await page.locator('#placementTools > button[aria-label="配置設定を開く"]').click();
 const add=page.locator('#addTablePile');
 await add.click();
 await page.locator('#zone').scrollIntoViewIfNeeded();
 const zone=await page.locator('#zone').boundingBox();
 await page.mouse.click(zone.x+zone.width*.83,zone.y+zone.height*.28);
 await expect(page.locator('.table-pile')).toHaveCount(1);
 const pile=await page.locator('.table-pile').boundingBox();
 const card=await page.locator('#zone .card[data-index="0"]').boundingBox();
 await page.mouse.move(card.x+card.width/2,card.y+card.height/2);
 await page.mouse.down();
 await page.mouse.move(pile.x+pile.width/2,pile.y+pile.height/2,{steps:12});
 await page.mouse.up();
 await expect.poll(async()=>(await saved(page,WORKSPACE)).state.tablePiles[0].cards.length).toBe(1);
 const deposited=await saved(page,WORKSPACE);
 const original=deposited.state.tablePiles[0].cards[0];
 expect(before.state.placed.some(c=>c.instanceId===original.instanceId)).toBe(true);
 expect(deposited.state.placed.some(c=>c.instanceId===original.instanceId)).toBe(false);
 expect(deposited.state.placed).toHaveLength(2);
 await page.reload();
 expect((await saved(page,WORKSPACE)).state.tablePiles[0].cards[0].instanceId).toBe(original.instanceId);
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await saved(page,WORKSPACE)).state.placed.length).toBe(3);
 const refilled=await saved(page,WORKSPACE);
 expect(refilled.state.placed.find(c=>c.slot===original.slot)?.instanceId).not.toBe(original.instanceId);
 await page.locator('#zone').scrollIntoViewIfNeeded();
 const visibleZone=await page.locator('#zone').boundingBox();
 const top=await page.locator('.table-pile-top').boundingBox();
 await page.mouse.move(top.x+top.width/2,top.y+top.height/2);
 await page.mouse.down();
 await page.mouse.move(visibleZone.x+visibleZone.width*.70,visibleZone.y+visibleZone.height*.70,{steps:12});
 await page.mouse.up();
 await expect.poll(async()=>(await saved(page,WORKSPACE)).state.tablePiles[0].cards.length).toBe(0);
 const withdrawn=await saved(page,WORKSPACE);
 expect(withdrawn.state.placed.some(c=>c.instanceId===original.instanceId)).toBe(true);
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#quickCollect').click();
 await expect.poll(async()=>(await saved(page,WORKSPACE)).state.deck.length).toBe(78);
 const collected=await saved(page,WORKSPACE);
 expect(new Set(collected.state.deck.map(c=>c.instanceId)).size).toBe(78);
 expect(collected.state.tablePiles).toHaveLength(0);
});

test('pile split, ordered multi-card transfer, and whole-pile merge preserve identities',async ({page})=>{
 const seeded=await page.evaluate(key=>{
  const data=JSON.parse(localStorage.getItem(key));
  const cards=data.state.deck.splice(0,4);
  data.state.tablePiles=[
   {id:'pile-1',x:30,y:43,cards:cards.slice(0,3)},
   {id:'pile-2',x:77,y:43,cards:cards.slice(3)}
  ];
  localStorage.setItem(key,JSON.stringify(data));
  return {source:cards.slice(0,3).map(c=>c.instanceId),target:cards[3].instanceId};
 },WORKSPACE);
 await page.reload();
 await page.locator('#zone').scrollIntoViewIfNeeded();
 const p1=page.locator('.table-pile[data-pile-id="pile-1"]');
 const p2=page.locator('.table-pile[data-pile-id="pile-2"]');
 // Fan toward the left: a lower card's exposed right edge is draggable.
 const face=(pile,index)=>pile.locator('.table-pile-top[data-pile-index="'+index+'"]');
 const fan=async pile=>{
  const grip=await pile.locator('.table-pile-fan-grip').boundingBox();
  const card=await face(pile,0).boundingBox();
  await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);
  await page.mouse.down();
  await page.mouse.move(grip.x+grip.width/2-card.width*.85,grip.y+grip.height/2,{steps:12});
  await page.mouse.up();
  await expect(face(pile,1)).toBeVisible();
 };
 const exposed=async(pile,index)=>{
  const target=await face(pile,index).boundingBox(),upper=await face(pile,index-1).boundingBox();
  // Negative fan offset exposes the right edge of each lower card.
  const x=(Math.max(target.x,upper.x+upper.width)+target.x+target.width)/2;
  expect(target.x+target.width-upper.x-upper.width).toBeGreaterThan(4);
  const y=target.y+target.height/2;
  expect(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('.table-pile-top')?.dataset.pileIndex,{x,y})).toBe(String(index));
  return {x,y};
 };
 await expect(face(p1,0)).toHaveAttribute('data-instance-id',seeded.source[0]);
 await fan(p1);
 await expect(face(p1,1)).toHaveAttribute('data-instance-id',seeded.source[1]);
 let grab=await exposed(p1,1),dst=await face(p2,0).boundingBox();
 await page.mouse.move(grab.x,grab.y);
 await page.mouse.down();
 await page.mouse.move(dst.x+dst.width/2,dst.y+dst.height/2,{steps:12});
 await page.mouse.up();
 await expect.poll(async()=> (await saved(page,WORKSPACE)).state.tablePiles[1].cards.length).toBe(3);
 let state=(await saved(page,WORKSPACE)).state;
 expect(state.tablePiles[0].cards.map(c=>c.instanceId)).toEqual([seeded.source[2]]);
 expect(state.tablePiles[1].cards.map(c=>c.instanceId)).toEqual([seeded.source[0],seeded.source[1],seeded.target]);
 await expect(face(p2,0)).toHaveAttribute('data-instance-id',seeded.source[0]);

 await fan(p2);
 grab=await exposed(p2,1);
 const zone=await page.locator('#zone').boundingBox();
 await page.mouse.move(grab.x,grab.y);
 await page.mouse.down();
 await page.mouse.move(zone.x+zone.width*.54,zone.y+zone.height*.77,{steps:12});
 await page.mouse.up();
 await expect(page.locator('.table-pile')).toHaveCount(3);
 state=(await saved(page,WORKSPACE)).state;
 expect(state.tablePiles[2].cards.map(c=>c.instanceId)).toEqual(seeded.source.slice(0,2));
 expect(state.tablePiles[1].cards.map(c=>c.instanceId)).toEqual([seeded.target]);

 await page.locator('#zone').scrollIntoViewIfNeeded();
 const p3=page.locator('.table-pile[data-pile-id="pile-3"]');
 const src=await p3.locator('.table-pile-handle').boundingBox();
 dst=await p2.locator('.table-pile-top').boundingBox();
 await page.mouse.move(src.x+src.width/2,src.y+src.height/2);
 await page.mouse.down();
 await page.mouse.move(dst.x+dst.width/2,dst.y+dst.height/2,{steps:12});
 await page.mouse.up();
 await expect(page.locator('.table-pile')).toHaveCount(2);
 state=(await saved(page,WORKSPACE)).state;
 expect(state.tablePiles.find(p=>p.id==='pile-2').cards.map(c=>c.instanceId)).toEqual([seeded.source[0],seeded.source[1],seeded.target]);
 expect(state.tablePiles.find(p=>p.id==='pile-3')).toBeUndefined();
 const all=[...state.deck,...state.placed,...state.tablePiles.flatMap(p=>p.cards)].map(c=>c.instanceId);
 expect(all).toHaveLength(78);
 expect(new Set(all).size).toBe(78);
 await page.reload();
 expect((await saved(page,WORKSPACE)).state.tablePiles.find(p=>p.id==='pile-2').cards.map(c=>c.instanceId)).toEqual([seeded.source[0],seeded.source[1],seeded.target]);
});

test('fresh and dealt cards are unique by physical ID',async ({page})=>{
 const getIds=async()=>{const w=await saved(page,WORKSPACE);return [...w.state.deck,...w.state.placed,...(w.state.removed||[])].map(c=>c.id)};
 for(let k=0;k<4;k++){
  let ids=await getIds();
  expect(ids).toHaveLength(78);
  expect(new Set(ids).size).toBe(78);
  await page.locator('#quickDeal').click();
  await expect.poll(async()=> (await saved(page,WORKSPACE)).state.placed.length).toBe(10);
  ids=await getIds();expect(new Set(ids).size).toBe(78);
  await page.locator('#quickCollect').click({force:true});
  await page.reload();
  await page.locator('#newSessionStandalone').click();
 }
});

test('duplicate IDs in persisted workspace are blocked before dealing',async ({page})=>{
 await page.evaluate(key=>{
  const w=JSON.parse(localStorage.getItem(key));
  w.state.deck[1].id=w.state.deck[0].id;
  localStorage.setItem(key,JSON.stringify(w));
 },WORKSPACE);
 const initial=await saved(page,WORKSPACE);
 await page.reload();
 await expect(page.locator('#status')).toContainText('重複しています');
 expect(await saved(page,WORKSPACE)).toEqual(initial);
 page.once('dialog',dialog=>dialog.dismiss());
 await page.locator('#newSessionStandalone').click();
 expect(await saved(page,WORKSPACE)).toEqual(initial);
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#newSessionStandalone').click();
 const after=await saved(page,WORKSPACE);
 expect(after.state.placed).toHaveLength(0);
 expect(new Set(after.state.deck.map(c=>c.id)).size).toBe(78);
});

test('language selection supersedes one-off preset names but keeps unique custom names',async ({page})=>{
 await page.evaluate(()=>{
  const all=TabulaCatalog.cards,s=TabulaDeckStore;
  const d=s.fresh(all,'deck_test_language','Old French names');
  d.names=s.frenchNames(all);
  d.names.major_00='Le Mat — édition privée';
  localStorage.setItem(s.KEY,JSON.stringify([d]));
  const w=JSON.parse(localStorage.getItem('tabula_sortium_v01'));
  w.settings.deckId=d.id;
  localStorage.setItem('tabula_sortium_v01',JSON.stringify(w));
 });
 await page.reload();
 await openCardDisplaySettings(page);
 await page.locator('#cardLanguage').selectOption('de');
 const d=(await saved(page,'tabula_sortium_deck_library_v1'))[0];
 expect(d.language).toBe('de');
 expect(d.names.major_01).toBeUndefined();
 expect(d.names.major_00).toBe('Le Mat — édition privée');
 await page.locator('#cardGalleryOpen').click();
 await page.locator('#cardGalleryFilter').selectOption('major');
 await expect(page.locator('#cardGalleryGrid .gallery-tile').nth(1)).toContainText('Der Magier');
 await expect(page.locator('#cardGalleryGrid .gallery-tile').first()).toContainText('Le Mat — édition privée');
});

test('deck editor Fool shortcut toggles unnumbered and zero and survives save',async ({page})=>{
 await openCurrentDeckEditor(page);
 await expect(page.locator('#deckEditorUnnumbered')).toHaveText('愚者を番号なしに');
 await page.locator('#deckEditorUnnumbered').click();
 await expect(page.locator('.deck-major-number[data-major="major_00"]')).toHaveValue('none');
 await expect(page.locator('#deckEditorUnnumbered')).toHaveText('愚者を0番に');
 await page.locator('#deckEditorUnnumbered').click();
 await expect(page.locator('.deck-major-number[data-major="major_00"]')).toHaveValue('0');
 await expect(page.locator('#deckEditorUnnumbered')).toHaveText('愚者を番号なしに');
 await page.locator('.deck-major-number[data-major="major_00"]').selectOption('none');
 await expect(page.locator('#deckEditorUnnumbered')).toHaveText('愚者を0番に');
 await page.locator('#deckEditorSave').click();
 expect((await saved(page,'tabula_sortium_deck_library_v1'))[0].majorNumbers.major_00).toBeNull();
 const deckId=(await saved(page,'tabula_sortium_deck_library_v1'))[0].id;
 await page.locator('#modalClose').click();
 await openCurrentDeckEditor(page,deckId);
 await expect(page.locator('#deckEditorUnnumbered')).toHaveText('愚者を0番に');
 await page.locator('#deckEditorUnnumbered').click();
 await page.locator('#deckEditorSave').click();
 expect((await saved(page,'tabula_sortium_deck_library_v1'))[0].majorNumbers.major_00).toBe(0);
});

test('standard pip label is concise while deck editor preserves descriptive labels',async ({page})=>{
 await expect(page.locator('#pipBackground option[value="none"]')).toHaveText('シンプル');
 await openCurrentDeckEditor(page);
 await expect(page.locator('#deckEditorPip option[value="none"]')).toContainText('スートを全面に大きく配置');
 await expect(page.locator('#deckEditorSwap')).toHaveText('力 VIII ↔ 正義 XI');
});

test('full artwork subtitles complement multilingual titles rather than duplicating them',async ({page})=>{
 await openCardDisplaySettings(page);
 await page.locator('#cardLanguage').selectOption('fr');
 await page.locator('#cardGalleryOpen').click();
 await page.locator('#cardGalleryFilter').selectOption('major');
 await page.locator('#cardGalleryGrid .gallery-tile').nth(8).click();
 const french=await page.locator('#cardGalleryLarge').evaluate(el=>decodeURIComponent(el.outerHTML));
 expect(french).toContain('La Force');
 expect(french).toContain('STRENGTH');
 await page.locator('#cardGalleryBack').click();
 await page.locator('#cardGalleryClose').click();
 await openCardDisplaySettings(page);
 await page.locator('#cardLanguage').selectOption('en');
 await page.locator('#cardGalleryOpen').click();
 await page.locator('#cardGalleryFilter').selectOption('major');
 await page.locator('#cardGalleryGrid .gallery-tile').nth(8).click();
 const english=await page.locator('#cardGalleryLarge').evaluate(el=>decodeURIComponent(el.outerHTML));
 expect(english).toContain('Strength');
 expect(english).toContain('MAJOR ARCANA');
 await expect(page.locator('#cardGalleryLabel')).toContainText('Strength');
 await expect(page.locator('.deck-setting-heading').filter({hasText:'デッキ設定'}).first()).toHaveText('デッキ設定');
});

test('tabletop label language can follow card names or use an independent language',async ({page})=>{
 await openCardDisplaySettings(page);
 await page.locator('#cardLanguage').selectOption('fr');
 await expect(page.locator('#tableCardLanguage')).toHaveValue('linked');
 await page.locator('#quickDeal').click();
 await expect.poll(async()=>(await saved(page,WORKSPACE)).state.placed.length).toBe(10);
 await expect(page.locator('#quickDeal')).toHaveAttribute('title','スプレッドへディール');
 await page.locator('#quickRevealAll').click();
 await expect(page.locator('#zone .zone-label').first()).toBeVisible();
 const linked=await page.locator('#zone .zone-label').allTextContents();
 expect(linked.some(s=>s.includes('La ')||s.includes(' de '))).toBeTruthy();
 await openCardDisplaySettings(page);
 await page.locator('#tableCardLanguage').selectOption('ja');
 const japanese=await page.locator('#zone .zone-label').allTextContents();
 expect(japanese.some(s=>s.includes('の')||s.includes('力')||s.includes('世界')||s.includes('愚者'))).toBeTruthy();
 await expect(page.locator('#cardLanguage')).toHaveValue('fr');
 await page.reload();
 await expect(page.locator('#tableCardLanguage')).toHaveValue('ja');
});


test('standard altars and custom altar JSON survive storage round trips', async ({page})=>{
 test.setTimeout(60000);
 const key='tabula_sortium_altar_library_v1';
 const choose=async id=>page.locator('#altarShortcut').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));},id);
 await expect(page.locator('#altarShortcut optgroup[label="標準アルター"] option')).toHaveCount(17);
 const before=await saved(page,WORKSPACE);
 await choose('standard:twin-pillars');
 await expect(page.locator('#altar .altar-object')).toHaveCount(6);
 const candles=(await saved(page,WORKSPACE)).settings.candles;
 expect(candles.map(c=>c.size)).toEqual([160,160,80,80,80,80]);
 expect((await saved(page,WORKSPACE)).state.deck).toEqual(before.state.deck);
 await choose('standard:hexagram');
 await expect(page.locator('#altar .altar-object')).toHaveCount(6);
 await page.locator('#openAltarLibrary').evaluate(b=>b.click());
 await page.locator('#altarName').fill('保存検証');
 await page.locator('#altarSaveForm button[type="submit"]').click();
 const entry=(await saved(page,key))[0];
 expect(entry.data.figure).toEqual({clothFigure:'hexagram',clothFigureSize:76});
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#altarExport').click()]);
 let raw='';for await(const chunk of await download.createReadStream())raw+=chunk.toString();
 expect(JSON.parse(raw).altar).toEqual(entry);
 page.once('dialog',d=>d.accept());
 await page.locator('#altarDelete').click();
 await expect.poll(async()=> (await saved(page,key)).length).toBe(0);
 await page.locator('#modalClose').click();
 await page.locator('#externalFile').setInputFiles({name:'altar.json',mimeType:'application/json',buffer:Buffer.from(raw)});
 await expect.poll(async()=>await saved(page,key)).toEqual([entry]);
 await choose('standard:planets');
 await choose('saved:保存検証');
 await expect(page.locator('#altar .altar-object')).toHaveCount(6);
 const restored=await saved(page,WORKSPACE);
 expect(restored.settings.clothFigure).toBe('hexagram');
 expect(restored.settings.candles).toEqual(entry.data.objects.map(({type,...c})=>c));
 await page.reload();
 await expect(page.locator('#altar .altar-object')).toHaveCount(6);
 expect((await saved(page,WORKSPACE)).settings.candles).toEqual(restored.settings.candles);
 expect(await saved(page,key)).toEqual([entry]);
});


test('independent tables retain their own altar presets when switching', async ({page})=>{
 const key='tabula_sortium_dual_session_v1';
 const choose=async id=>page.locator('#altarShortcut').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));},id);
 await choose('standard:twin-pillars');
 const main=(await saved(page,WORKSPACE)).settings.candles;
 await page.locator('#tableAddOpen').click();
 await page.locator('#tableAddMode').selectOption('independent');
 await page.locator('#independentDeckSelect').selectOption('builtin');
 await page.locator('#independentTableAdd').click();
 await expect(page.locator('#workspaceTable')).toHaveValue('table2');
 await choose('standard:planets');
 await expect(page.locator('#altar .altar-object')).toHaveCount(7);
 const extra=(await saved(page,key)).tables.table2.candles;
 expect(extra).toHaveLength(7);
 expect(extra).not.toEqual(main);
 await page.locator('#workspaceTable').selectOption('main');
 await expect(page.locator('#altar .altar-object')).toHaveCount(6);
 expect((await saved(page,key)).tables.table1.candles).toEqual(main);
 await page.locator('#workspaceTable').selectOption('table2');
 await expect(page.locator('#altar .altar-object')).toHaveCount(7);
 const restored=await saved(page,key);
 expect(restored.tables.table1.candles).toEqual(main);
 expect(restored.tables.table2.candles).toEqual(extra);
});
