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
 ['11-astro',null,'astro',3,2],
 ['12-ritual-cross',null,'fiveCross',5,0],
 ['13-ritual-horoscope',null,'horoscope',13,3],
 ['14-ritual-playing','PLAYING CARD','pentagram',5,4],
 ['15-mixed-oracle',null,'three',3,0]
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
   if(name.startsWith('12-')||name.startsWith('13-')||name.startsWith('14-')||name.startsWith('15-')){
    await page.locator('#clothFigureOptions button').nth(name.startsWith('13-')?2:1).evaluate(b=>b.click());
    for(let i=0;i<3;i++){
     await page.locator('#candleAdd').evaluate(b=>b.click());
     await page.locator('#candleSwatches button').nth(i+1).evaluate(b=>b.click());
     const candle=page.locator('#altar .altar-object').last();
     const box=await candle.boundingBox(),surface=await page.locator('#surface').boundingBox();
     if(box&&surface){
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      await page.mouse.down();
      await page.mouse.move(surface.x+surface.width*[.12,.5,.88][i],surface.y+surface.height*.12,{steps:10});
      await page.mouse.up();
     }
    }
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
    await page.locator('#diceQuickRoll').click();
    await page.waitForFunction(()=>{const s=window.TabulaDiceTable.snapshot();return !s.held&&s.poses?.some(p=>p.visible)},{},{timeout:45000});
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
    await page.waitForFunction(n=>document.querySelectorAll('#zone .card.faceup').length===n,count,{timeout:30000});
   }
   if(name.startsWith('15-')){
    await page.evaluate(()=>window.TabulaTableTools.switchTool('lot:draw'));
    await page.locator('.lot-quick-actions').getByRole('button',{name:/引く/}).click();
    await page.locator('#lotTableLayer .instrument-lot-paper').first().waitFor({state:'visible'});
    await page.waitForFunction(()=>!window.TabulaLotWorkspace.preferencesBusy());
   }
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
