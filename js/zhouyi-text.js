// Editable reference texts are stored in content/dice/zhouyi-text.json.
const data=await globalThis.TabulaContent.read('dice/zhouyi-text.json').catch(e=>{console.warn('Dice reference load:',e);return {}});
export const hexagrams=Array.isArray(data.hexagrams)?data.hexagrams:[];
