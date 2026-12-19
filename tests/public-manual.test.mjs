import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('public manuals match their source',()=>execFileSync(process.execPath,['scripts/sync-public-manual.mjs','--check']));
test('public manuals have fourteen chapters and no executable app scripts',()=>{for(const path of ['manual/index.html','manual/en/index.html']){const html=fs.readFileSync(path,'utf8');assert.equal((html.match(/<h3 id="[^"]+">/g)||[]).length,14);assert.equal((html.match(/<h4>/g)||[]).length,45);assert.ok(html.includes('id="shuffle"')&&html.includes('id="celestial-time"'));assert.equal((html.match(/<script\b/g)||[]).length,1);assert.ok(html.includes('application/ld+json'));}});
test('entrance and table use the same magical clock cache versions',()=>{const entry=fs.readFileSync('index.html','utf8'),table=fs.readFileSync('table.html','utf8');for(const re of [/magic-clock\.css\?v=\d+/,/magic-clock-ui\.mjs\?v=\d+/]){assert.ok(entry.match(re));assert.equal(entry.match(re)[0],table.match(re)[0]);}});

test('Markdown downloads without replacing the manual page',()=>{for(const [path,name] of [['manual/index.html','TABULA-manual-ja.md'],['manual/en/index.html','TABULA-manual-en.md']]){const html=fs.readFileSync(path,'utf8');assert.ok(html.includes(`href="reference.md" download="${name}" target="_blank" rel="noopener"`));}});

test('application and public manual version labels match the release version',()=>{const v=JSON.parse(fs.readFileSync('package.json','utf8')).version;const label='v'+v.replace(/^(\d+\.\d+)\.0$/,'$1');const entry=fs.readFileSync('index.html','utf8'),table=fs.readFileSync('table.html','utf8');assert.ok(entry.includes('TABULA entrance / '+label+' -->'));assert.ok(table.includes('TABULA SORTIUM '+label+' —'));for(const path of ['manual/index.html','manual/en/index.html']){const html=fs.readFileSync(path,'utf8');assert.ok(html.includes('"softwareVersion":"'+v+'"'));assert.ok(html.includes(' — '+label+'</h2>'));}});
