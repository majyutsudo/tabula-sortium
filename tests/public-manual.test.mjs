import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('public manuals match their source',()=>execFileSync(process.execPath,['scripts/sync-public-manual.mjs','--check']));
test('public manuals have ten chapters and no executable app scripts',()=>{for(const path of ['manual/index.html','manual/en/index.html']){const html=fs.readFileSync(path,'utf8');assert.equal((html.match(/<h3 id="[^"]+">/g)||[]).length,10);assert.equal((html.match(/<script\b/g)||[]).length,1);assert.ok(html.includes('application/ld+json'));}});
