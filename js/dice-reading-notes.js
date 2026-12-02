// Editable reference texts are stored in content/dice/dice-reading-notes.json.
const data=await globalThis.TabulaContent.read('dice/dice-reading-notes.json').catch(e=>{console.warn('Dice reference load:',e);return {}});
export const numberNotes=Array.isArray(data.numberNotes)?data.numberNotes:[];
export const astroKeywords=Array.isArray(data.astroKeywords)?data.astroKeywords:[];
