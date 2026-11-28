import {test,expect} from '@playwright/test';
test('manual deal and automatic deal preserve frame visibility independently of snapping',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/table.html');
 await page.locator('#spreadQuickSelect').selectOption('three');
 await page.locator('#placementTools > button[aria-label="配置設定を開く"]').click();
 const frames=page.locator('#quickFrames'),zone=page.locator('#zone');
 await expect(frames).toHaveAttribute('aria-pressed','false');
 await frames.click();
 await expect(zone).not.toHaveClass(/frames-hidden/);
 for(let i=0;i<2;i++){
  await zone.locator('.slot').first().click({force:true});
  await expect(zone.locator('.card')).toHaveCount(i+1);
  await expect(frames).toHaveAttribute('aria-pressed','true');
  await expect(zone).not.toHaveClass(/frames-hidden/);
 }
 await page.locator('#quickDeal').click();
 await expect(zone.locator('.card')).toHaveCount(3);
 await expect(frames).toHaveAttribute('aria-pressed','true');
 await page.reload();
 await expect(frames).toHaveAttribute('aria-pressed','true');
 await expect(zone).not.toHaveClass(/frames-hidden/);
});
