import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const out='promo-captures';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const scenes=[["01-mixed-study",null,"free",6,0,"gothic","double",18,"プラトンダイス"],["02-mixed-study",null,"free",6,4,"astral","sun",16,"アストロダイス"],["03-mixed-study","PLAYING CARD","free",6,0,"classic","ten",10,"アストロダイス"],["04-mixed-study",null,"free",8,2,"astral","zodiac",12,"プラトンダイス"],["05-mixed-study","LENORMAND","free",7,0,"lovely","moon",12,"アストロダイス"],["06-mixed-study",null,"free",6,0,"gothic","twin-pillars",6,"プラトンダイス"],["07-mixed-study",null,"free",7,4,"psychic","triangle-altar",3,"プラトンダイス"],["08-mixed-study","PLAYING CARD","free",8,3,"classic","planets",7,"アストロダイス"]];
const layouts=[[[29,25],[50,20],[71,25],[30,70],[50,76],[70,70]],[[28,26],[38,30],[62,30],[72,26],[30,65],[70,65]],[[25,28],[34,33],[43,38],[57,38],[66,33],[75,28]],[[30,23],[50,20],[70,23],[28,48],[72,48],[30,73],[50,77],[70,73]],[[27,27],[43,30],[59,26],[72,34],[29,68],[46,73],[64,68]],[[30,24],[45,28],[60,24],[70,42],[65,70],[35,70]],[[28,24],[36,29],[44,34],[56,34],[64,29],[72,24],[50,76]],[[25,25],[40,24],[55,27],[70,24],[25,74],[40,70],[55,75],[70,71]]];
const report=[];
try{
 for(const [name,deck,spread,count,color,theme,preset,flames,dice] of scenes){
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
    if(spread==='free'){
     for(let n=0;n<count;n++){
      await page.locator('#quickDeal').click();
      await page.waitForFunction(k=>document.querySelectorAll('#zone .card').length===k,n+1);
      await page.waitForFunction(()=>!document.querySelector('#quickDeal').disabled);
     }
     await page.evaluate(points=>{
      const key='tabula_sortium_v01',data=JSON.parse(localStorage.getItem(key));
      data.state.placed.forEach((c,i)=>{c.x=points[i][0];c.y=points[i][1];});
      localStorage.setItem(key,JSON.stringify(data));
     },layouts[scenes.findIndex(v=>v[0]===name)]);
     await page.reload();
     await page.locator('#quickDeal').waitFor({state:'visible'});
    }else await page.locator('#quickDeal').click();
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

   if(dice){
    await page.locator('#toolbarDeckButton').click();
    await page.locator('#toolbarDeckMenu .toolbar-add-tools summary').click();
    await page.locator('#toolbarDeckMenu button').filter({hasText:'＋ ダイスを追加…'}).click();
    await page.locator('#diceSetDialog').getByRole('button',{name:new RegExp(dice)}).click();
    await page.waitForFunction(()=>window.TabulaDiceWorkspace.isContextReady(),{},{timeout:30000});
    if(await page.locator('#zone .card').count()!==count)throw Error('Card count changed after adding dice');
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
   if(dice||spread==='platonic'||spread==='astro'){
    await page.waitForFunction(()=>window.TabulaDiceTable.actionState().roll||window.TabulaDiceTable.actionState().collect);
    await page.evaluate(()=>{const t=window.TabulaDiceTable;if(!t.actionState().roll&&t.actionState().collect)t.collect();});
    await page.waitForFunction(()=>window.TabulaDiceTable.actionState().roll);
    await page.evaluate(()=>window.TabulaDiceTable.roll());
    await page.waitForTimeout(1000);
    await page.waitForFunction(()=>!window.TabulaDiceTable.busy(),{},{timeout:90000}).catch(async()=>{console.log(name,'settle timeout',await page.evaluate(()=>({state:window.TabulaDiceTable.actionState(),snapshot:window.TabulaDiceTable.snapshot()})));});
    console.log(name,'dice',JSON.stringify(await page.evaluate(()=>window.TabulaDiceTable.snapshot())));
   }
   if(!dice)for(let i=0;i<8&&await page.locator('#zone .zone-label').count();i++)await page.locator('#toolbarLabelToggle').click();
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
