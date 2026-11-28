import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/tool-capabilities.js';
test('tool feature profiles expose supported operations',()=>{const C=globalThis.TabulaToolCapabilities;assert.equal(C.forTool('card:builtin').independent,true);assert.equal(C.forTool('dice:astro').undo,false);assert.deepEqual(C.forTool('lot:draw').labels,['number','off']);assert.equal(C.forTool('lot:draw').independent,false)});
