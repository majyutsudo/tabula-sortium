import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const out='promo-captures';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const scenes=[
 ['01-black-temple',null,'fiveCross',5,0,'gothic',1,8],
 ['02-astral-zodiac',null,'horoscope',13,0,'astral',2,12],
 ['03-red-witch','PLAYING CARD','pentagram',5,4,'gothic',1,10],
 ['04-white-oracle',null,'three',3,2,'minimal',2,6],
 ['05-rose-room','LENORMAND','three',3,2,'lovely',1,8],
 ['06-psychic-circle',null,'fiveCross',5,3,'psychic',2,12],
 ['07-golden-grand-figure',null,'foliGrandFigure',78,0,'classic',0,0],
 ['08-night-tableau','LENORMAND','grandTableau9',36,0,'astral',0,0],
 ['09-cardinal-altar','PLAYING CARD','fiveCross',5,3,'classic',2,4],
 ['10-twelve-flames',null,'three',3,0,'gothic',2,12],
 ['11-silver-pentacle',null,'pentagram',5,2,'astral',1,10],
 ['12-crimson-oracle',null,'three',3,4,'psychic',2,8]
];
const report=[];
try{
 for(const [name,deck,spread,count,color,theme,figure,flames] of scenes){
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
   await page.locator('#clothFigureOptions button').nth(figure).evaluate(b=>b.click());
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
   if(flames){
    // Remove the two default candles and compose a fresh altar after dealing.
    await page.locator('#candleAdd').evaluate(b=>b.click());
    for(let k=0;k<3&&await page.locator('#altar .altar-object').count();k++){
     await page.locator('#altar .altar-object').first().evaluate(b=>b.click());
     await page.locator('#candleRemove').evaluate(b=>b.click());
    }
    const positions=flames===4?[[.07,.12],[.93,.12],[.07,.86],[.93,.86]]:Array.from({length:flames},(_,i)=>[i%2?.94:.06,.12+Math.floor(i/2)*.74/(Math.ceil(flames/2)-1)]);
    for(let i=0;i<flames;i++){
     await page.locator('#candleAdd').evaluate(b=>b.click());
     const palette=page.locator(theme==='astral'?'#candleZodiacSwatches button':'#candleSwatches button');
     await palette.nth(theme==='astral'?i%12:theme==='gothic'?1:i%Math.min(5,await palette.count())).evaluate(b=>b.click());
     await page.locator('#candleSize').evaluate(e=>{e.value='60';e.dispatchEvent(new Event('change',{bubbles:true}))});
     await page.locator('#candleLength').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))},i%2?'short':'long');
     const candle=page.locator('#altar .altar-object').last();
     const box=await candle.boundingBox(),surface=await page.locator('#surface').boundingBox();
     if(!box||!surface)throw Error('Candle not visible');
     await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
     await page.mouse.down();
     await page.mouse.move(surface.x+surface.width*positions[i][0],surface.y+surface.height*positions[i][1],{steps:8});
     await page.mouse.up();
    }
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
