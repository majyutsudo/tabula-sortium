import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const out='promo-captures';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const scenes=[
 ['01-solar-oracle',null,'three',3,0,'gothic','sun',16],
 ['02-hexagram',null,'three',3,0,'classic','hexagram',6],
 ['03-seven-planets',null,'empty',0,3,'classic','planets',7],
 ['04-jachin-boaz',null,'three',3,0,'gothic','red-black',14],
 ['05-light-circle',null,'empty',0,2,'minimal','light',24],
 ['06-double-circle',null,'three',3,0,'astral','double',18],
 ['07-cosmos',null,'platonic',5,0,'astral','zodiac',12],
 ['08-magicians-table',null,'three',3,0,'classic','pentagram',5],
 ['09-lunar-oracle',null,'lot',0,0,'astral','moon',12],
 ['10-elemental-dice',null,'astro',3,2,'classic','elements',4],
 ['11-rose-pentacle','LENORMAND','three',3,2,'lovely','pentagram',5],
 ['12-gate','PLAYING CARD','three',3,4,'psychic','ten',10]
];
const report=[];
try{
 for(const [name,deck,spread,count,color,theme,preset,flames] of scenes){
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
    await page.evaluate(()=>window.TabulaDiceTable.roll());
    await page.waitForFunction(()=>{const s=window.TabulaDiceTable.snapshot();return s.poses?.some(p=>p.visible)},{},{timeout:45000});
    await page.waitForTimeout(8000);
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
   if(name==='08-magicians-table'){
    await page.evaluate(()=>window.TabulaTableTools.switchTool('lot:draw'));
    await page.waitForTimeout(1800);
    await page.locator('.lot-quick-actions button').filter({hasText:/引く/}).first().evaluate(b=>b.click());
    await page.locator('#lotTableLayer .instrument-lot-paper').first().waitFor({state:'visible'});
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
