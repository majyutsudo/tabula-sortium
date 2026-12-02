import { test, expect } from '@playwright/test';

const WORKSPACE='tabula_sortium_v01';
const FORMAT='tabula-instrument-set';
const metadata={description:'由来の検証',instructions:'操作の検証',source:'資料A',note:'資料注記',vesselDescription:'筒の解説',bagDescription:'袋の解説',stockDescription:'山札の解説',castDescription:'投擲の解説'};
const documentFor=(kind,fields)=>({format:FORMAT,version:1,kind,...fields});
const rowFor=(page,name)=>page.locator('#instCatalogue .instrument-catalogue-row').filter({has:page.getByText(name,{exact:true})});
const workspace=page=>page.evaluate(key=>{const w=JSON.parse(localStorage.getItem(key));return {deckId:w.settings.deckId,state:w.state}},WORKSPACE);
async function upload(page,doc){
 await page.locator('#instFile').setInputFiles({name:'instrument.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
}
async function download(page,row){
 const [file]=await Promise.all([page.waitForEvent('download'),row.getByRole('button',{name:'書き出し',exact:true}).click()]);
 const stream=await file.createReadStream(),chunks=[];
 for await(const chunk of stream)chunks.push(chunk);
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
test.beforeEach(async({page})=>{
 await page.goto('/table.html');
 await expect(page.locator('#quickDeal')).toBeVisible();
 const toggle=page.locator('#instrumentChoiceSection .section-toggle');
 if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
 await page.locator('.instrument-manager-open').click();
 await expect(page.locator('#instCatalogue')).toBeVisible();
});
async function roundTrip(page,doc,name,expected=doc){
 const before=await workspace(page);
 await upload(page,doc);
 const row=rowFor(page,name);
 await expect(row).toHaveCount(1);
 const first=await download(page,row);
 expect(first).toEqual(expected);
 // A repeated import must not silently duplicate or overwrite the definition.
 const rejection=page.waitForEvent('dialog');
 const duplicateUpload=upload(page,first);
 const alert=await rejection;
 expect(alert.message()).toMatch(/同じ.*ID/);
 await alert.accept();await duplicateUpload;
 await expect(row).toHaveCount(1);
 expect(await download(page,row)).toEqual(first);
 page.once('dialog',dialog=>dialog.accept());
 await row.getByRole('button',{name:'削除',exact:true}).click();
 await expect(row).toHaveCount(0);
 await upload(page,first);
 await expect(row).toHaveCount(1);
 expect(await download(page,row)).toEqual(first);
 expect(await workspace(page)).toEqual(before);
}
test('portable tarot definition retains ID, selected cards, numbering, names and metadata',async({page})=>{
 const definition=await page.evaluate(metadata=>{
  const cards=TabulaCatalog.cards,d=TabulaDeckStore.fresh(cards,'deck_roundtrip','往復検証タロット');
  const texts=Object.fromEntries(cards.map(c=>[c.id,{body:'解説 '+c.id,source:'資料C'}]));
  return {...d,...metadata,texts,alternateExtraction:true,included:d.included.slice(0,22),names:{major_00:'旅人'},majorNumbers:{major_00:null},language:'fr',backColor:'navy',pipBackground:'none'};
 },metadata);
 const doc=documentFor('card',{model:'tarot',definition});
 await roundTrip(page,doc,definition.name);
});
test('portable lots retain creator, revision, individual IDs, texts, vessel and extraction',async({page})=>{
 const set=await page.evaluate(metadata=>TabulaInstrumentStore.parse({format:'tabula-instrument-set',version:1,set:{
  identity:TabulaContentIdentity.newIdentity(TabulaContentIdentity.load(localStorage)),type:'lot',name:'往復検証籤',...metadata,alternateExtraction:true,
  vessel:{style:'lacquer',name:'試験堂',suffix:'御籤筒',right:'ARS SORTIUM'},
  items:[{id:'lot-a',number:1,name:'第一籤',fortune:'吉',body:'漢詩',translation:'現代語訳',interpretation:'解釈例',keywords:'星',source:'原本',note:'注記'},{id:'lot-b',number:2,fortune:'凶',body:'第二首'}]
 }}),metadata);
 const doc={format:FORMAT,version:1,set};
 await roundTrip(page,doc,set.name);
});
test('portable dice retain ID, custom faces, appearance, result mode and metadata',async({page})=>{
 const preset={id:'dice-roundtrip',name:'往復検証ダイス',dice:[{sides:6,color:'#a0252b',surface:'ivory',faceStyle:'custom',userLabel:'星',faces:Array.from({length:6},(_,i)=>({glyph:String(i+1),name:'星'+(i+1),value:i+1,body:'解説'+i,source:'資料B'}))},{sides:12,color:'#c7b48d',surface:'glow',faceStyle:'numerals',glowColor:'blue'}],resultMode:'latest',darkRoom:true,...metadata};
 await roundTrip(page,documentFor('dice',{preset}),preset.name);
});

test('copied tarot explanations are independent and gallery follows selected deck',async({page})=>{
 const definition=await page.evaluate(()=>{
  const cards=TabulaCatalog.cards,d=TabulaDeckStore.fresh(cards,'deck_text_parent','解説検証・原本');
  return {...d,texts:Object.fromEntries(cards.map(c=>[c.id,{body:'原本の解説 '+c.id,source:'原典'}]))};
 });
 await upload(page,documentFor('card',{model:'tarot',definition}));
 const parent=rowFor(page,definition.name);
 await expect(parent).toHaveCount(1);
 await parent.getByRole('button',{name:'複製',exact:true}).click();
 await expect(page.locator('#deckEditorName')).toBeVisible();
 await page.locator('#deckEditorName').fill('解説検証・複製');
 await page.locator('#deckEditorSave').click();
 const copy=rowFor(page,'解説検証・複製');
 await expect(copy).toHaveCount(1);
 const copyDoc=await download(page,copy);
 expect(copyDoc.definition.id).not.toBe(definition.id);
 expect(copyDoc.definition.texts).toEqual(definition.texts);
 await page.locator('#modalClose').click();
 await page.locator('#cardGalleryOpen').click();
 await page.locator('#cardGalleryDeck').selectOption(copyDoc.definition.id);
 await page.locator('#cardGalleryFilter').selectOption('major');
 await page.locator('#cardGalleryGrid .gallery-tile').first().click();
 await expect(page.locator('#galleryCardText')).toContainText('原本の解説 major_00');
 await page.getByRole('button',{name:'文章を編集',exact:true}).click();
 await page.locator('#cardTextFields').getByLabel('本文',{exact:true}).fill('複製だけの解説');
 await page.locator('#cardTextSave').click();
 await expect(page.locator('#galleryCardText')).toContainText('複製だけの解説');
 await page.locator('#cardGalleryBack').click();
 await page.locator('#cardGalleryDeck').selectOption(definition.id);
 await page.locator('#cardGalleryGrid .gallery-tile').first().click();
 await expect(page.locator('#galleryCardText')).toContainText('原本の解説 major_00');
 await expect(page.locator('#galleryCardText')).not.toContainText('複製だけの解説');
 await page.locator('#cardGalleryBack').click();
 await page.locator('#cardGalleryClose').click();
 await page.locator('.instrument-manager-open').click();
 const after=await download(page,copy);
 expect(after.definition.texts.major_00.body).toBe('複製だけの解説');
 expect((await download(page,parent)).definition.texts).toEqual(definition.texts);
 await page.reload();
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem(TabulaDeckStore.KEY)));
 expect(stored.find(d=>d.id===copyDoc.definition.id).texts.major_00.body).toBe('複製だけの解説');
 expect(stored.find(d=>d.id===definition.id).texts).toEqual(definition.texts);
});

test('deck editor card explanations are committed only on deck save',async({page})=>{
 const definition=await page.evaluate(()=>{
  const cards=TabulaCatalog.cards,d=TabulaDeckStore.fresh(cards,'deck_editor_text_test','編集室解説検証');
  return {...d,texts:Object.fromEntries(cards.map(c=>[c.id,{body:'保存前 '+c.id,source:''}]))};
 });
 await upload(page,documentFor('card',{model:'tarot',definition}));
 const row=rowFor(page,definition.name);
 await expect(row).toHaveCount(1);
 async function edit(){
  await row.getByRole('button',{name:'編集',exact:true}).click();
  await page.locator('#deckCardTextEditor > summary').click();
  await page.locator('#deckCardTextSelect').selectOption('major_00');
  await expect(page.locator('#deckCardTextFields').getByLabel('本文',{exact:true})).toHaveValue('保存前 major_00');
  await page.locator('#deckCardTextFields').getByLabel('本文',{exact:true}).fill('編集室で変更');
 }
 await edit();
 await page.locator('#deckCardTextSelect').selectOption('major_01');
 await page.locator('#deckCardTextSelect').selectOption('major_00');
 await expect(page.locator('#deckCardTextFields').getByLabel('本文',{exact:true})).toHaveValue('編集室で変更');
 await page.locator('#deckEditorCancel').click();
 await expect(row).toHaveCount(1);
 expect((await download(page,row)).definition.texts.major_00.body).toBe('保存前 major_00');
 await edit();
 await page.locator('#deckEditorSave').click();
 await expect(row).toHaveCount(1);
 expect((await download(page,row)).definition.texts.major_00.body).toBe('編集室で変更');
 expect((await download(page,row)).definition.texts.major_01.body).toBe('保存前 major_01');
});

test('text-only exchange stages matching records, rejects foreign cards and preserves deck structure',async({page})=>{
 const definition=await page.evaluate(()=>{
  const cards=TabulaCatalog.cards,d=TabulaDeckStore.fresh(cards,'deck_exchange_test','文章交換検証');
  return {...d,description:'',faceStyle:'simple',backColor:'navy',texts:Object.fromEntries(cards.map(c=>[c.id,{body:'原文 '+c.id,source:'原典'}]))};
 });
 await upload(page,documentFor('card',{model:'tarot',definition}));
 const row=rowFor(page,definition.name);
 await expect(row).toHaveCount(1);
 async function openEditor(){
  await row.getByRole('button',{name:'編集',exact:true}).click();
  await expect(page.locator('#deckEditorName')).toBeVisible();
  await page.locator('#deckCardTextEditor > summary').click();
  await expect(page.locator('#deckCardTextFields').getByLabel('本文',{exact:true})).toBeVisible();
 }
 async function textFile(texts,accept){
  const dialog=page.waitForEvent('dialog');
  const uploading=page.locator('#deckTextFile').setInputFiles({name:'texts.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'tabula-card-texts',version:2,deckId:'deck_other',texts}))});
  const prompt=await dialog;
  const message=prompt.message();
  await prompt.accept();await uploading;
  expect(message).toMatch(accept?/下書きに読み込み/:/属さない/);
 }
 const changed={body:'交換した解説',source:'新資料',keywords:'月',upright:'正位置',reversed:'逆位置'};
 await openEditor();
 await textFile({foreign_card:{body:'不正な対象',source:''}},false);
 await page.locator('#deckCardTextSelect').selectOption('major_00');
 await expect(page.locator('#deckCardTextFields').getByLabel('本文',{exact:true})).toHaveValue('原文 major_00');
 await textFile({major_00:changed},true);
 await expect(page.locator('#deckCardTextFields').getByLabel('本文',{exact:true})).toHaveValue(changed.body);
 const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#deckTextExport').click()]);
 const chunks=[];for await(const chunk of await file.createReadStream())chunks.push(chunk);
 const exported=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 expect(exported).toMatchObject({format:'tabula-card-texts',version:2,deckId:definition.id,deckName:definition.name});
 expect(exported.texts.major_00).toEqual(changed);
 expect(exported.texts.major_01).toEqual(definition.texts.major_01);
 await page.locator('#deckEditorCancel').click();
 expect((await download(page,row)).definition).toEqual(definition);
 await openEditor();
 await textFile({major_00:changed},true);
 await page.locator('#deckEditorSave').click();
 await expect(row).toHaveCount(1);
 expect((await download(page,row)).definition).toEqual({...definition,texts:{...definition.texts,major_00:changed}});
});

for(const family of ['playing','lenormand']){
 test('portable '+family+' deck retains card IDs, names, texts and metadata',async({page})=>{
  const definition=await page.evaluate(({family,metadata})=>{
   const api=TabulaDeckBlueprint,base=family==='playing'?api.builtInPlaying:TabulaLenormand.blueprint;
   const d=structuredClone(base);d.id='blueprint_roundtrip_'+family;d.name='往復検証 '+family;
   Object.assign(d,metadata,{alternateExtraction:true});
   const all=api.generate({...d,included:undefined});
   d.texts=Object.fromEntries(all.map(c=>[c.id,{body:'本文 '+c.id,source:'資料D',keywords:'鍵',upright:'正',reversed:'逆',fortune:'吉',note:'注記'}]));
   if(family==='lenormand'){d.included=all.slice(0,12).map(c=>c.id);d.cards[0].name='独自名称'}
   else{const c=all[0];const i=d.cards.findIndex(x=>x.id===c.id);const record={...c,name:'独自名称'};if(i>=0)d.cards[i]=record;else d.cards.push(record)}
   return JSON.parse(JSON.stringify(d));
  },{family,metadata});
  await roundTrip(page,documentFor('card',{model:'blueprint',definition}),definition.name);
 });
}
