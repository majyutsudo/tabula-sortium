// Editable reference texts are stored in content/dice/dice-meanings.json.
const data=await globalThis.TabulaContent.read('dice/dice-meanings.json').catch(e=>{console.warn('Dice reference load:',e);return {}});
export const astro=Array.isArray(data.astro)?data.astro:[];
export const trigrams=Array.isArray(data.trigrams)?data.trigrams:[];
export const hexagramGuides=Array.isArray(data.hexagramGuides)?data.hexagramGuides:[];
