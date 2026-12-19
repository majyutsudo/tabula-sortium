import {test,expect} from '@playwright/test';
for(const path of ['/manual/','/manual/en/']){
 test('manual navigation and responsive layout '+path,async({page})=>{
  await page.goto(path);
  await expect(page.locator('article h3')).toHaveCount(14);
  await expect(page.locator('.contents a')).toHaveCount(14);
  await expect(page.locator('article h4')).toHaveCount(45);
  await expect(page.locator('.contents a[href="#shuffle"]')).toHaveCount(1);
  await expect(page.locator('.contents a[href="#celestial-time"]')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.locator('.contents a[href="#backups"]').click();
  await expect(page).toHaveURL(/#backups$/);
  await expect(page.locator('#backups')).toBeInViewport();
  await expect(page.locator('a.launch')).toHaveAttribute('href',path.includes('/en/')?'../../table.html':'../table.html');
  expect(await page.evaluate(()=>Array.from(document.styleSheets).some(s=>s.href?.endsWith('/manual/manual.css')&&s.cssRules.length>0))).toBeTruthy();
  const md=await page.request.get(path+'reference.md');
  expect(md.ok()).toBeTruthy();
  const markdown=page.locator('a[href="reference.md"]');
  const filename=path.includes('/en/')?'TABULA-manual-en.md':'TABULA-manual-ja.md';
  await expect(markdown).toHaveAttribute('download',filename);
  const [download]=await Promise.all([page.waitForEvent('download'),markdown.click()]);
  expect(download.suggestedFilename()).toBe(filename);
  expect(await download.failure()).toBeNull();
  await expect(page).toHaveURL(/#backups$/);
  await expect(page.locator('a.launch')).toBeAttached();
 });
}
test('entrance links to manual',async({page})=>{await page.goto('/');const book=page.locator('a.book-secret[href="manual/index.html"]');await expect(book).toHaveCount(1);await book.locator('rect').first().click();await expect(page).toHaveURL(/\/manual\/(?:index\.html)?$/);});
