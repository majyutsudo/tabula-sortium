import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const out='promo-captures';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const scenes=[
 ['01-pillars',null,'three',3,0,'gothic','red-black',2],
 ['02-twin-pillars',null,'empty',0,0,'classic','twin-pillars',6],
 ['03-temple-path',null,'pentagram',5,0,'gothic','temple-path',6],
 ['04-triangle',null,'empty',0,0,'gothic','triangle-altar',3],
 ['05-solar-oracle',null,'three',3,4,'psychic','sun',16],
 ['06-cosmos',null,'platonic',5,0,'astral','zodiac',12],
 ['07-elemental-dice',null,'astro',3,2,'classic','elements',4],
 ['08-planetary-dice',null,'astro',3,3,'classic','planets',7],
 ['09-platonic-star',null,'platonic',5,0,'gothic','pentagram',5],
 ['10-rose-pentacle','LENORMAND','three',3,2,'lovely','pentagram',5],
 ['11-gate','PLAYING CARD','three',3,4,'psychic','ten',10],
 ['12-double-circle',null,'three',3,0,'astral','double',18]
];
const report=[];
try{
 for(const [name,deck,spread,count,color,theme,preset,flames] of scenes.filter(s=>s[2]==='platonic'||s[2]==='astro')){
  const context=await browser.newContext({viewport:{width:1600,height:900},deviceScaleFactor:1,locale:'ja-JP'});
  const page=await context.newPage();
  try{
   await page.goto('http://127.0.0.1:4173/table.html');
   await page.locator('#quickDeal').waitFor({state:'visible'});
   await page.waitForFunction(()=>!document.querySelector('#quickDeal').disabled);
   await page.locator('#swatches button').nth(color).evaluate(b=>b.click());
   if(deck){
    await page.locator('#toolbarDeckButton').click();
    await page.locator('#toolbarDeckMenu [data-deck-id]').filter({hasText:deck}).first().click();
   }
   await page.locator('#visualTheme').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))},theme);
   if(spread==='empty'){
    await page.evaluate(()=>{const t=window.TabulaTableTools;for(const item of t.sharedInventory().tools){if(!t.removeSharedTool(item.id,'占具',{confirmed:true}))throw Error('Could not clear table')}});
   }else if(spread==='lot'){
    await page.evaluate(()=>window.TabulaTableTools.switchTool('lot:draw'));
    await page.locator('.lot-quick-actions button').filter({hasText:/引く/}).first().evaluate(b=>b.click());
    await page.locator('#lotTableLayer .instrument-lot-paper').first().waitFor({state:'visible'});
    await page.waitForFunction(()=>!window.TabulaLotWorkspace.preferencesBusy());
   }else if(spread==='platonic'||spread==='astro'){
    await page.evaluate(()=>window.TabulaDiceWorkspace.chooseSet());
    await page.locator('#diceSetDialog').getByRole('button',{name:spread==='platonic'?/プラトンダイス/:/アストロダイス/}).click();
    await page.waitForFunction(()=>window.TabulaDiceWorkspace.isContextReady(),{},{timeout:30000});
    // Roll after altar setup so applying the altar cannot reset the physical poses.


   }else{
    await page.locator('#spreadQuickSelect').selectOption(spread);
    await page.locator('#quickDeal').click();
    if(spread==='grandStar'||spread==='foliGrandFigure'){
     const dialog=page.getByRole('dialog',{name:'相談者カードを選択'});
     await dialog.waitFor({state:'visible',timeout:10000});
     await dialog.getByRole('button',{name:/★/}).first().click();
    }
    await page.waitForFunction(n=>document.querySelectorAll('#zone .card').length===n,count,{timeout:90000});
    await page.waitForFunction(()=>!document.querySelector('#quickDeal').disabled);
    await page.locator('#quickRevealAll').evaluate(b=>{if(!b.disabled)b.click()});
    await page.waitForTimeout(2500);
    const revealed=await page.locator('#zone .card.faceup').count();
    if(revealed!==count){await page.locator('#quickRevealAll').evaluate(b=>{if(!b.disabled)b.click()});await page.waitForTimeout(2500);}
    console.log(name,'cards',await page.locator('#zone .card').count(),'faceup',await page.locator('#zone .card.faceup').count());
   }

   await page.waitForTimeout(1800);
   await page.locator('#altarShortcut').evaluate((e,id)=>{const value='standard:'+id;if(!Array.from(e.options).some(o=>o.value===value))throw Error('Missing altar preset '+id);e.value=value;e.dispatchEvent(new Event('change',{bubbles:true}));},preset);
   for(let attempt=0;attempt<4;attempt++){
    if(await page.locator('#altar .altar-object').count()===flames)break;
    await page.waitForTimeout(1500);
    await page.locator('#altarShortcut').evaluate((e,id)=>{e.value='standard:'+id;e.dispatchEvent(new Event('change',{bubbles:true}));},preset);
   }
   const actual=await page.locator('#altar .altar-object').count();
   if(actual!==flames)throw Error('Altar '+preset+' expected '+flames+' got '+actual+'; '+await page.locator('#altarShortcut').inputValue());
   if(spread==='platonic'||spread==='astro'){
    await page.waitForFunction(()=>window.TabulaDiceTable.actionState().roll||window.TabulaDiceTable.actionState().collect);
    await page.evaluate(()=>{const t=window.TabulaDiceTable;if(!t.actionState().roll&&t.actionState().collect)t.collect();});
    await page.waitForFunction(()=>window.TabulaDiceTable.actionState().roll);
    await page.evaluate(()=>window.TabulaDiceTable.roll());
    await page.waitForTimeout(1000);
    await page.waitForFunction(()=>!window.TabulaDiceTable.busy(),{},{timeout:90000}).catch(async()=>{console.log(name,'settle timeout',await page.evaluate(()=>({state:window.TabulaDiceTable.actionState(),snapshot:window.TabulaDiceTable.snapshot()})));});
    console.log(name,'dice',JSON.stringify(await page.evaluate(()=>window.TabulaDiceTable.snapshot())));
   }
   for(let i=0;i<8&&await page.locator('#zone .zone-label').count();i++)await page.locator('#toolbarLabelToggle').click();
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))});
   await page.waitForTimeout(5500);
   await page.screenshot({path:out+'/'+name+'.png'});
   report.push({name,status:'captured'});
  }catch(e){
   report.push({name,status:'failed',error:String(e)});
   await page.screenshot({path:out+'/'+name+'-diagnostic.png'}).catch(()=>{});
  }finally{await context.close()}
 }
}finally{await browser.close();await writeFile(out+'/report.json',JSON.stringify(report,null,2))}
console.log(report);
if(report.some(s=>s.status==='failed'))process.exitCode=1;
