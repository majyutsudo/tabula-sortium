// Editable reference texts are stored in content/dice/zhouyi-text.json.
const data=await fetch(new URL('../content/dice/zhouyi-text.json',import.meta.url),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).catch(e=>{console.warn('Dice reference load:',e);return {}});
export const hexagrams=Array.isArray(data.hexagrams)?data.hexagrams:[];
