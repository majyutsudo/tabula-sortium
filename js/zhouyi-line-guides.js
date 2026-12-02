// Editable reference texts are stored in content/dice/zhouyi-line-guides.json.
const data=await fetch(new URL('../content/dice/zhouyi-line-guides.json',import.meta.url),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).catch(e=>{console.warn('Dice reference load:',e);return {}});
export const lineGuides=Array.isArray(data.lineGuides)?data.lineGuides:[];
