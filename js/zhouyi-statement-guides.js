// Editable reference texts are stored in content/dice/zhouyi-statement-guides.json.
const data=await globalThis.TabulaContent.read('dice/zhouyi-statement-guides.json').catch(e=>{console.warn('Dice reference load:',e);return {}});
export const statementGuides=Array.isArray(data.statementGuides)?data.statementGuides:[];
