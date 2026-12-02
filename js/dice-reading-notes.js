// Editable reference texts are stored in content/dice/dice-reading-notes.json.
const data=await fetch(new URL('../content/dice/dice-reading-notes.json',import.meta.url),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).catch(e=>{console.warn('Dice reference load:',e);return {}});
export const numberNotes=Array.isArray(data.numberNotes)?data.numberNotes:[];
export const astroKeywords=Array.isArray(data.astroKeywords)?data.astroKeywords:[];
