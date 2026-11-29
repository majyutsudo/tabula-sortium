import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/tool-capabilities.js';
test('tool feature profiles expose supported operations',()=>{const C=globalThis.TabulaToolCapabilities;assert.equal(C.forTool('card:builtin').independent,true);assert.equal(C.forTool('dice:astro').undo,true);assert.deepEqual(C.forTool('lot:draw').labels,['number','off']);assert.equal(C.forTool('lot:draw').independent,false)});

import '../js/tool-labels.js';
test('label captions follow tool profiles without changing stored modes',()=>{const L=globalThis.TabulaToolLabels;const choices=[['card','カード名'],['off','非表示']];assert.equal(L.name('card','card',choices),'カード名');assert.equal(L.name('dice','card',choices),'ダイス名');assert.equal(L.name('lot','off',choices),'非表示');assert.deepEqual(L.cycle(['number','off'],['card','off']),['off'])});
