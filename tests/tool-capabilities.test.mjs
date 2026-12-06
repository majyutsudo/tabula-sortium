import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/tool-capabilities.js';
test('tool feature profiles expose supported operations',()=>{const C=globalThis.TabulaToolCapabilities;assert.equal(C.forTool('card:builtin').independent,true);assert.equal(C.forTool('dice:astro').undo,true);assert.deepEqual(C.forTool('lot:draw').labels,['number','off']);assert.equal(C.forTool('lot:draw').independent,false)});

import '../js/tool-labels.js';
test('label captions follow tool profiles without changing stored modes',()=>{const L=globalThis.TabulaToolLabels;const choices=[['card','カード名'],['off','非表示']];assert.equal(L.name('card','card',choices),'カード名');assert.equal(L.name('dice','card',choices),'ダイス名');assert.equal(L.name('lot','off',choices),'非表示');assert.deepEqual(L.cycle(['number','off'],['card','off']),['off'])});

import {readFileSync} from 'node:fs';
test('long lot paper permits external position labels without unclipping printed sections',()=>{const css=readFileSync(new URL('../css/tabula.css',import.meta.url),'utf8');assert.match(css,/\.lot-table-layer \.instrument-lot-paper\.object-paper-long\{[^}]*overflow:visible\}/);assert.match(css,/\.object-paper-long \.object-paper-section\{[^}]*overflow:hidden\}/);assert.match(css,/\.lot-table-layer\.lot-labels-off \.lot-position-label\{display:none!important\}/)});

test('standard tool menu follows capability profiles and excludes unsupported additional-table tools',()=>{const C=globalThis.TabulaToolCapabilities;assert.deepEqual(C.menuTools().map(p=>p.kind),['dice','lot']);assert.deepEqual(C.menuTools({additionalTable:true}).map(p=>p.kind),['dice']);assert.equal(C.forTool('lot:draw').selection.mode,'direct');assert.equal(C.forTool('dice:normal').selection.mode,'chooser')});

test('lot size multiplier applies after fitting and camera leaves lot objects available for dragging',()=>{const lot=readFileSync(new URL('../js/lot-workspace.js',import.meta.url),'utf8'),app=readFileSync(new URL('../js/tabula.js',import.meta.url),'utf8');assert.match(lot,/function longPaperUnit\(\)\{return Math\.min\(150,Math\.max\(40,layer\.clientHeight\*\.90\/3\)\)\*effectivePaperScale\(\)\}/);assert.match(lot,/function effectivePaperScale\(\)\{return paperScale\*lotTableScale\(\)\}/);assert.match(lot,/longUnit=longPaperUnit\(\)/);assert.match(app,/\.instrument-lot-paper,\.lot-bundle,button,input,select,textarea,a'\)&&!instrumentOwnsPointer\(e\)\)\{oneFingerPan=/)});


test('sealed-only lot bundles use stick dimensions and no legacy paper backing',()=>{const lot=readFileSync(new URL('../js/lot-workspace.js',import.meta.url),'utf8'),css=readFileSync(new URL('../css/tabula.css',import.meta.url),'utf8');assert.match(lot,/const sealed=faces\.every\(sheet=>sheet\.classList\.contains\('sealed'\)\)/);assert.match(lot,/depth\.hidden=expanded\|\|sealed\|\|long\|\|card/);assert.match(lot,/width=sealed\?unit\*\.32:long\?longUnit:unit,height=sealed\?unit\*1\.0333333333/);assert.match(css,/\.lot-table-layer \.lot-bundle\.lot-bundle-sealed\{width:calc\(var\(--lot-paper-unit\)\*\.32\);height:calc\(var\(--lot-paper-unit\)\*1\.0333333333\)/);assert.match(css,/\.lot-bundle-sealed>\.lot-bundle-depth\{display:none!important\}/)});
