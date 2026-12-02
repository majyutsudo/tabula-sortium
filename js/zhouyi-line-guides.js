// Editable reference texts are stored in content/dice/zhouyi-line-guides.json.
const data=await globalThis.TabulaContent.read('dice/zhouyi-line-guides.json').catch(e=>{console.warn('Dice reference load:',e);return {}});
export const lineGuides=Array.isArray(data.lineGuides)?data.lineGuides:[];
