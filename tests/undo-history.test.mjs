import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/undo-history.js';
test('history ignores no-op snapshots, bounds entries, restores in reverse order',()=>{const h=globalThis.TabulaUndoHistory.create({limit:2});assert.equal(h.push({x:0},{x:0}),false);h.push({x:0},{x:1});h.push({x:1},{x:2});h.push({x:2},{x:3});assert.equal(h.length,2);assert.deepEqual(h.pop(),{x:2});assert.deepEqual(h.pop(),{x:1});assert.equal(h.length,0);h.push({x:1},{x:2});h.clear();assert.equal(h.length,0)});
