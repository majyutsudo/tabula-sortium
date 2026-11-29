/* Shared label mode selection and toolbar presentation. */
(function(root){'use strict';
function cycle(allowed,preferred){const selected=preferred.filter(id=>allowed.includes(id));return selected.length?selected:allowed}
function name(kind,mode,choices){return root.TabulaToolCapabilities.forTool(kind).labelNames[mode]||choices.find(([id])=>id===mode)?.[1]||'カード名'}
function paint(kind,mode,modes,choices){const button=document.getElementById('toolbarLabelToggle');if(!button)return;button.textContent=name(kind,mode,choices);button.dataset.labelMode=mode;button.title='ラベル表示を切り替える（'+modes.map(id=>name(kind,id,choices)).join(' → ')+'）';button.setAttribute('aria-label',button.title)}
root.TabulaToolLabels=Object.freeze({cycle,name,paint});
})(globalThis);
