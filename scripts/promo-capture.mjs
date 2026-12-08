import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const out='promo-captures';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const scenes=[
 ['01-tarot-celtic',null,'celtic',10,0],
 ['02-tarot-three',null,'three',3,2],
 ['03-tarot-star',null,'grandStar',22,3],
 ['04-tarot-grand-figure',null,'foliGrandFigure',78,0],
 ['05-playing-cross','PLAYING CARD','fiveCross',5,4],
 ['06-playing-three','PLAYING CARD','three',3,1],
 ['07-lenormand-tableau','LENORMAND','grandTableau9',36,2],
 ['08-lenormand-three','LENORMAND','three',3,3],
 ['09-lot',null,'lot',1,0],
 ['10-platonic',null,'platonic',5,1],
 ['11-astro',null,'astro',3,2]
];
const report=[];
try{
 for(const [name,deck,spread,count,color] of scenes){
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
   if(spread==='lot'){
    await page.evaluate(()=>window.TabulaTableTools.switchTool('lot:draw'));
    await page.locator('.lot-quick-actions').getByRole('button',{name:/引く/}).click();
    await page.locator('#lotTableLayer .instrument-lot-paper').first().waitFor({state:'visible'});
    await page.waitForFunction(()=>!window.TabulaLotWorkspace.preferencesBusy());
   }else if(spread==='platonic'||spread==='astro'){
    await page.evaluate(()=>window.TabulaDiceWorkspace.chooseSet());
    await page.locator('#diceSetDialog').getByRole('button',{name:spread==='platonic'?/プラトンダイス/:/アストロダイス/}).click();
    await page.waitForFunction(()=>window.TabulaDiceWorkspace.isContextReady(),{},{timeout:30000});
    const felt=await page.locator('#dice-felt').boundingBox();
    await page.mouse.move(felt.x+felt.width*.3,felt.y+felt.height*.7);
    await page.mouse.down();
    await page.mouse.move(felt.x+felt.width*.65,felt.y+felt.height*.3,{steps:12});
    await page.mouse.up();
    await page.waitForFunction(()=>window.TabulaDiceTable.snapshot().poses?.filter(p=>p.visible).length>0,{},{timeout:30000});
    await page.waitForTimeout(5000);
   }else{
    await page.locator('#spreadQuickSelect').selectOption(spread);
    await page.locator('#quickDeal').click();
    await page.waitForFunction(n=>document.querySelectorAll('#zone .card').length===n,count,{timeout:45000});
    await page.waitForFunction(()=>!document.querySelector('#quickDeal').disabled);
    await page.locator('#quickRevealAll').evaluate(b=>{if(!b.disabled)b.click()});
    await page.waitForFunction(n=>document.querySelectorAll('#zone .card.faceup').length===n,count,{timeout:30000});
   }
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))});
   await page.waitForTimeout(1200);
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
