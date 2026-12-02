// Editable reference texts are stored in content/dice/dice-meanings.json.
const data=await fetch(new URL('../content/dice/dice-meanings.json',import.meta.url),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).catch(e=>{console.warn('Dice reference load:',e);return {}});
export const astro=Array.isArray(data.astro)?data.astro:[];
export const trigrams=Array.isArray(data.trigrams)?data.trigrams:[];
export const hexagramGuides=Array.isArray(data.hexagramGuides)?data.hexagramGuides:[];
