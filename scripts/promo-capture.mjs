import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const out='promo-captures';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const scenes=[["01-free-study",null,"free",7,0,"gothic","twin-pillars",6],["02-free-study",null,"free",9,4,"astral","double",18],["03-free-study","PLAYING CARD","free",7,0,"classic","ten",10],["04-free-study","LENORMAND","free",9,2,"lovely","moon",12],["05-free-study",null,"free",9,0,"gothic","temple-path",6],["06-free-study","PLAYING CARD","free",12,3,"classic","quarters",4],["07-free-study",null,"free",6,4,"psychic","sun",16],["08-free-study",null,"free",7,0,"astral","triangle-altar",3],["09-free-study","LENORMAND","free",9,0,"classic","pentagram",5],["10-free-study",null,"free",9,2,"astral","planets",7],["11-free-study",null,"free",9,0,"gothic","light",24],["12-free-study","PLAYING CARD","free",9,4,"psychic","zodiac",12]];
const layouts=[[[25,27],[40,32],[55,26],[70,31],[35,58],[50,62],[65,56]],[[50,19],[65,29],[73,49],[65,68],[50,78],[35,68],[27,49],[35,29],[50,48]],[[28,30],[36,34],[44,38],[52,42],[60,46],[68,50],[76,54]],[[28,26],[45,25],[62,27],[32,48],[49,46],[66,49],[36,70],[53,69],[70,72]],[[33,25],[38,30],[43,35],[57,35],[62,30],[67,25],[50,57],[45,73],[55,73]],[[25,25],[40,23],[55,27],[70,25],[30,46],[45,50],[60,45],[75,49],[25,72],[40,69],[55,74],[70,70]],[[50,23],[35,40],[65,40],[29,65],[50,62],[71,65]],[[30,30],[35,34],[40,38],[60,38],[65,34],[70,30],[50,65]],[[28,23],[44,29],[60,23],[72,39],[62,58],[46,53],[30,61],[42,76],[60,75]],[[25,36],[38,28],[51,36],[64,28],[77,36],[32,65],[46,58],[60,65],[73,58]],[[35,24],[50,20],[65,24],[32,46],[50,48],[68,46],[35,70],[50,76],[65,70]],[[28,27],[42,33],[56,28],[70,34],[34,55],[48,60],[62,55],[76,60],[48,77]]];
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
