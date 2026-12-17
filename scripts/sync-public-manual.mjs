import fs from 'node:fs';
const source=fs.readFileSync('content/manual.html','utf8');
const path='manual/index.html';
const page=fs.readFileSync(path,'utf8');
const next=page.replace(/<article>[\s\S]*?<\/article>/,()=>'<article>'+source+'</article>');
if(!page.includes('<article>'))throw Error('Missing article');
if(process.argv.includes('--check')){if(next!==page)throw Error('Run node scripts/sync-public-manual.mjs');}else fs.writeFileSync(path,next);
