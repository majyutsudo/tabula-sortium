import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const out='promo-captures';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const scenes=[
 ['01-zodiac-ring',null,'three',3,0,'astral',2,12,'ring'],
 ['02-elemental-altar',null,'fiveCross',5,0,'classic',2,4,'cross'],
 ['03-star-temple',null,'three',3,0,'gothic',3,5,'star'],
 ['04-lunar-altar',null,'empty',0,0,'astral',2,9,'arc'],
 ['05-seven-planets',null,'empty',0,3,'classic',1,7,'ring'],
 ['06-oracle-of-the-dead',null,'three',3,0,'gothic',2,14,'gate'],
 ['07-cosmos',null,'platonic',5,0,'astral',2,12,'ring'],
 ['08-magicians-table',null,'three',3,0,'classic',1,6,'asymmetric'],
 ['09-circle-of-fire',null,'empty',0,4,'gothic',1,16,'ring'],
 ['10-white-sanctuary',null,'empty',0,2,'minimal',2,12,'square'],
 ['11-rose-pentacle','LENORMAND','three',3,2,'lovely',3,5,'star'],
 ['12-crimson-shrine','PLAYING CARD','pentagram',5,4,'psychic',1,10,'gate']
];
const report=[];
try{
 for(const [name,deck,spread,count,color,theme,figure,flames,layout] of scenes){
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
   if(spread==='empty'){
    await page.evaluate(()=>{const t=window.TabulaTableTools;for(const item of t.sharedInventory().tools){if(!t.removeSharedTool(item.id,'占具',{confirmed:true}))throw Error('Could not clear table')}});
   }else if(spread==='lot'){
    await page.evaluate(()=>window.TabulaTableTools.switchTool('lot:draw'));
    await page.locator('.lot-quick-actions').getByRole('button',{name:/引く/}).click();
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
    await page.waitForFunction(n=>document.querySelectorAll('#zone .card.faceup').length===n,count,{timeout:30000});
   }
   if(flames){
    // Remove the two default candles and compose a fresh altar after dealing.
    await page.locator('#candleAdd').evaluate(b=>b.click());
    for(let k=0;k<3&&await page.locator('#altar .altar-object').count();k++){
     await page.locator('#altar .altar-object').first().evaluate(b=>b.click());
     await page.locator('#candleRemove').evaluate(b=>b.click());
    }
    const positions=Array.from({length:flames},(_,i)=>{
     const a=2*Math.PI*i/flames-Math.PI/2;
     if(layout==='cross')return [[.5,.20],[.78,.50],[.5,.80],[.22,.50]][i];
     if(layout==='arc'){const b=Math.PI*i/(flames-1);return [.5-.38*Math.cos(b),.60-.38*Math.sin(b)]}
     if(layout==='gate')return [i%2?.82:.18,.16+Math.floor(i/2)*.68/(Math.ceil(flames/2)-1)];
     if(layout==='square'){const k=i%3;return [[.18+.32*k,.15],[.85,.18+.32*k],[.82-.32*k,.85],[.15,.82-.32*k]][Math.floor(i/3)]}
     if(layout==='asymmetric')return [[.12,.18],[.24,.12],[.82,.15],[.88,.35],[.80,.72],[.68,.85]][i];
     return [.5+.40*Math.cos(a),.5+.40*Math.sin(a)];
    });
    for(let i=0;i<flames;i++){
     await page.locator('#candleAdd').evaluate(b=>b.click());
     const palette=page.locator(name==='01-zodiac-ring'||name==='07-cosmos'?'#candleZodiacSwatches button':'#candleSwatches button');
     await palette.nth(name==='01-zodiac-ring'||name==='07-cosmos'?i%12:name==='04-lunar-altar'?[1,11][i%2]:name==='05-seven-planets'?[5,1,3,4,6,7,2][i]:name==='02-elemental-altar'?[5,3,7,6][i]:name==='06-oracle-of-the-dead'||name==='12-crimson-shrine'?[2,3][i%2]:name==='10-white-sanctuary'?1:name==='11-rose-pentacle'?9:name==='09-circle-of-fire'?[3,4,5][i%3]:i%Math.min(5,await palette.count())).evaluate(b=>b.click());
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
   if(name==='08-magicians-table'){
    await page.evaluate(()=>window.TabulaTableTools.switchTool('lot:draw'));
    await page.locator('.lot-quick-actions').getByRole('button',{name:/引く/}).click();
    await page.locator('#lotTableLayer .instrument-lot-paper').first().waitFor({state:'visible'});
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
