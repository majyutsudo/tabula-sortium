// Editable reference texts are stored in content/dice/zhouyi-statement-guides.json.
const data=await fetch(new URL('../content/dice/zhouyi-statement-guides.json',import.meta.url),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).catch(e=>{console.warn('Dice reference load:',e);return {}});
export const statementGuides=Array.isArray(data.statementGuides)?data.statementGuides:[];
