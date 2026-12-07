/* TABULA — normal-table lot drawing, persistent separately from the card/dice workspace. */
(function(root){'use strict';
let state=null,key=null,opened=new Set(),mixed=false,busy=false,previous='card:builtin',active=false,openMode='revelation',paperScale=1;
const S=root.TabulaInstrumentStore,I=root.TabulaContentIdentity;
const $=id=>document.getElementById(id);
let saved=null;try{saved=S.readLot(localStorage)}catch(e){console.warn('籤の卓を復元できませんでした',e)}
let present=!!saved?.present;
let supplyPosition=saved?.supplyPosition||null;
if(saved){state=saved.state;key=state?I.key(state.set.identity):null;opened=new Set(saved.opened);openMode=saved.openMode||'revelation';paperScale=saved.paperScale||1;}
function resultFace(item,{tabletop=true}={}){
 if(!state?.set.catalogueRef)return V.paperFace(item);
 const a=node('article',null,'instrument-lot-paper object-paper-face lot-card-result');
 const artwork=root.TabulaTableTools.renderCatalogueCard(state.set.catalogueRef,item.id,{tabletop});
 if(artwork)a.append(artwork);else a.append(node('h3',item.name||'カード'),node('p',item.body||''));
 return a;
}
function resultName(item){return state?.set.catalogueRef?item.name||'カード':item.fortune||''}
function snapshot(){return S.lotSnapshot({version:1,active,present,openMode,paperScale,supplyPosition,count:Math.max(1,Math.min(400,Math.floor(Number(count.value)||1))),state,opened:[...opened]})}
const undoHistory=TabulaUndoHistory.create();
let lastPhysical=null,historyReady=false;
function tableObjectKeys(){
 if(!present||!state)return [];
 const bundles=state.bundles||[],members=new Set(bundles.flatMap(b=>b.items)),model=root.TabulaSharedTable;
 return [...state.drawn.filter(id=>!members.has(id)).map(id=>model.objectKey('main-lot','paper',id)),...bundles.map(b=>model.objectKey('main-lot','bundle',b.id))];
}
function physicalSnapshot(){return {state:state?JSON.parse(JSON.stringify(state)):null,opened:[...opened],mixed,supplyPosition:supplyPosition?{...supplyPosition}:null}}
function canUndo(){return active&&!busy&&!inspecting&&!V.revealActive()&&!W.any()&&undoHistory.length>0}
function undo(){if(!canUndo())return;const before=undoHistory.pop();state=before.state;opened=new Set(before.opened);mixed=before.mixed;supplyPosition=before.supplyPosition||null;selectedId=null;rotating=false;lastPhysical=physicalSnapshot();paint();root.TabulaTableTools.lotStatus('直前の卓上操作を取り消しました。')}
function resetHistory(){undoHistory.clear();lastPhysical=physicalSnapshot();root.TabulaTableTools?.refreshUndo()}
function persist(){if(historyReady){const next=physicalSnapshot();undoHistory.push(lastPhysical,next);lastPhysical=next;root.TabulaTableTools?.refreshUndo()}try{localStorage.setItem(S.LOT_KEY,JSON.stringify(snapshot()));root.TabulaTableTools?.persistSharedObjectOrder();return true}catch(e){console.warn('籤の卓を保存できませんでした',e);root.TabulaTableTools?.lotStatus?.('籤の卓を保存できませんでした。');return false}}
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const vesselKey='tabula_lot_vessel_preferences_v1';
let vesselPrefs={};try{const v=JSON.parse(localStorage.getItem(vesselKey)||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))vesselPrefs=v}catch(e){}
function vesselBase(){return (sets().find(v=>I.key(v.identity)===key)||state?.set)?.vessel||S.vesselAppearance(null)}
function vesselSettings(){return S.vesselAppearance(vesselPrefs[key],vesselBase())}
function vesselControls(host){
 const settings=vesselSettings(),group=node('div',null,'stack');
 const style=node('select');style.append(new Option('木製・六角','wood'),new Option('黒漆・四角','lacquer'));style.value=settings.style;
 const name=node('input');name.maxLength=24;name.value=settings.name;
 const right=node('input');right.maxLength=32;right.value=settings.right;
 const suffix=node('input');suffix.maxLength=8;suffix.value=settings.suffix;
 for(const [caption,input] of [['籤筒の形式',style],['社寺・堂号',name],['左側面の接尾語',suffix],['右側面の銘文',right]]){const l=node('label',caption,'field');l.append(input);group.append(l)}
 const save=node('button','籤筒の外観を適用');save.type='button';save.onclick=()=>{vesselPrefs[key]=S.vesselAppearance({style:style.value,name:name.value,right:right.value,suffix:suffix.value});try{localStorage.setItem(vesselKey,JSON.stringify(vesselPrefs))}catch(e){root.TabulaTableTools.lotStatus('籤筒の設定を保存できませんでした。')}paint()};
 const reset=node('button','セットの標準意匠に戻す');reset.type='button';reset.onclick=()=>{delete vesselPrefs[key];try{localStorage.setItem(vesselKey,JSON.stringify(vesselPrefs))}catch(e){}const v=vesselSettings();style.value=v.style;name.value=v.name;right.value=v.right;suffix.value=v.suffix;paint()};
 group.append(save,reset,node('p','黒漆筒の左右の銘文は空欄にできます。','mini'));host.append(group);
}
function lacquerArt(art,v){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 148 272');
 svg.innerHTML='<defs><linearGradient id="lotLacLeft"><stop stop-color="#141210"/><stop offset=".55" stop-color="#35302b"/><stop offset="1" stop-color="#201b18"/></linearGradient><linearGradient id="lotLacRight"><stop stop-color="#29231e"/><stop offset="1" stop-color="#100e0d"/></linearGradient><filter id="lotLacContactShadow" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="1.1"/></filter></defs><path d="M38 242L74 264L110 242" fill="none" stroke="#000" stroke-opacity=".38" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" filter="url(#lotLacContactShadow)"/><g stroke="#a44b38" stroke-width="1" stroke-linejoin="round"><path d="M38 36L74 58V264L38 242Z" fill="url(#lotLacLeft)"/><path d="M74 58L110 36V242L74 264Z" fill="url(#lotLacRight)"/><path d="M38 36L74 14L110 36L74 58Z" fill="#292521"/><g fill="none" stroke="#a04b39" stroke-width=".65"><path d="M42 43L70 60V257L42 240Z M78 60L106 43V240L78 257Z M42 36L74 17L106 36L74 55Z"/></g></g><ellipse cx="62" cy="29" rx="4.5" ry="2.8" fill="#070605" stroke="#70534a" stroke-width=".6"/>';
 function inscription(value,x,y,skew){const chars=Array.from(value);if(!chars.length)return;const g=document.createElementNS(ns,'g');g.setAttribute('transform','translate('+x+' '+y+') skewY('+skew+')');const size=Math.min(15,160/chars.length);for(const [i,ch] of chars.entries()){const t=document.createElementNS(ns,'text');t.setAttribute('x','0');t.setAttribute('transform','scale(.70588235 1)');t.setAttribute('y',String(i*size));t.setAttribute('fill','#c3654d');t.setAttribute('text-anchor','middle');t.setAttribute('font-family','Yu Mincho, Hiragino Mincho ProN, serif');t.setAttribute('font-size',String(size*.92));t.textContent=ch;g.append(t)}svg.append(g)}
 inscription(v.name?v.name+v.suffix:'',56,80,31);inscription(v.right,92,80,-31);const body=document.createElementNS(ns,'g');body.setAttribute('transform','translate(74 0) scale(1.4166667 1) translate(-74 0)');for(const child of [...svg.children])if(child.tagName.toLowerCase()!=='defs')body.append(child);svg.append(body);art.replaceChildren(svg);art.classList.add('lot-vessel-lacquer');
}
function sets(){return S.allSets(localStorage).filter(v=>root.TabulaInstrumentData.extractionMethods(v.type,v).includes('vessel')).concat(root.TabulaInstrumentData.catalogues().filter(v=>v.kind==='deck'&&v.items.length&&v.extraction?.includes('vessel')).map(S.vesselProjection))}
const layer=node('section',null,'lot-table-layer');layer.id='lotTableLayer';layer.hidden=true;$('surface').append(layer);
const bar=node('nav',null,'table-shortcuts lot-quick-actions');bar.hidden=true;$('diceQuickActions').after(bar);
const picker=node('label',null,'field lot-set-picker');picker.hidden=true;picker.append(document.createTextNode('使用する籤'));const select=node('select');picker.append(select);$('instrumentPicker').append(picker);
const shortcut=$('spreadQuickSelect').parentElement,caption=shortcut.querySelector('span');
const quickSet=node('select');quickSet.id='lotQuickSelect';quickSet.hidden=true;quickSet.setAttribute('aria-label','籤セットを選択');shortcut.append(quickSet);
const quickInfo=node('button','ⓘ');quickInfo.id='lotInfoButton';quickInfo.type='button';quickInfo.hidden=true;quickInfo.title='籤セットの解説';quickInfo.setAttribute('aria-label',quickInfo.title);shortcut.append(quickInfo);

const count=node('input');count.type='number';count.min='1';count.max='400';count.value=String(saved?.count||1);count.onchange=persist;count.setAttribute('aria-label','一度に引く本数');
const label=node('label','抽出数');label.append(count);

const mode=node('select');mode.setAttribute('aria-label','籤のオープン方式');mode.append(new Option('REVELATION — 浮上開示','revelation'),new Option('STANDARD — 通常','normal'));mode.value=openMode;mode.onchange=()=>{openMode=mode.value;persist()};const openLabel=node('label','オープン方式');openLabel.append(mode);
const action=(symbol,name,fn)=>TabulaToolActions.createButton(bar,{symbol,label:name,run:fn,enabled:()=>!busy});
const reduceMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const V=root.TabulaObjectView,W=V.windowHost(),viewerOwner=Symbol('instrument-object-viewer'),focusDialog=W.dialog;
const focusButton=node('button','籤筒を手に取る','lot-focus-trigger');focusButton.type='button';focusButton.hidden=true;
let focusItem=null,selectedId=null,rotating=false,inspecting=false,inspectionMode='single',inspectionIds=[],comparisonIds=null;
const displayed=new Map();
function syncSelection(){
 if(!active)return;
 if(selectedId&&!displayed.has(selectedId))selectedId=null;
 $('cardControls').hidden=!selectedId;
 if($('enlargeSelected'))$('enlargeSelected').hidden=true;
 for(const [id,entry] of displayed)entry.el.classList.toggle('object-selected',id===selectedId);
 $('rotateDragMode').setAttribute('aria-pressed',String(rotating));
 $('rotateDragMode').textContent=rotating?'回転終了':'回転モード';
 if(selectedId){const entry=displayed.get(selectedId);$('cardSelectionName').textContent=entry.label;$('cardAngle').textContent=(entry.position().angle??0)+'°'}
}
function choose(id){selectedId=id;syncSelection()}
function clearSelectionForMove(){if(!rotating&&selectedId){selectedId=null;syncSelection()}}
function rotateSelected(delta,reset=false){if(busy||!selectedId)return;const entry=displayed.get(selectedId);if(!entry)return;const p=entry.position();entry.commit({...p,angle:root.TabulaCardRules.rotateAngle(p.angle??0,delta,reset)});syncSelection()}
function toggleRotation(){rotating=!rotating;syncSelection();root.TabulaTableTools.lotStatus(rotating?'回転モード：籤をドラッグして回転します。':'回転モードを終了しました。')}
layer.addEventListener('pointerdown',e=>{if(!e.target.closest('.instrument-lot-paper,.lot-vessel,.lot-bundle')){selectedId=null;rotating=false;syncSelection()}});

function viewerActive(){return W.active(viewerOwner)}
function openFocus(origin){
 return W.show(viewerOwner,{origin:origin||document.activeElement,layout:state?.set.catalogueRef?'wide':'compact',label:'占具のクローズアップ',locked:()=>busy,onClose:()=>{focusItem=null;comparisonIds=null;root.TabulaTableTools.refreshUndo()},fallback:()=>focusButton});
}

function showPaper(id,origin=null,onDone=null){
 if(busy||V.revealActive()||!state?.drawn.includes(id))return;
 if(openMode==='revelation'&&!opened.has(id)&&!viewerActive()){
  const source=origin||[...layer.querySelectorAll('[data-lot-id]')].find(el=>el.dataset.lotId===id&&!el.hidden);
  const item=state.set.items.find(x=>x.id===id);
  if(source){
   const cardFace=state.set.catalogueRef?root.TabulaTableTools.renderCatalogueCardRevelation(state.set.catalogueRef,item.id):null;
   const front=cardFace||resultFace(item,{tabletop:false});if(!cardFace)front.classList.add('lot-revelation-paper');
   const back=source.cloneNode(true);back.classList.remove('object-free-position','object-selected','object-dragging','lot-bundle-sheet');back.removeAttribute('style');back.classList.add('lot-revelation-stick');
   if(V.revealObject({origin:source,area:$('surface'),face:front,back,opening:'unfold',onPaperSound:duration=>root.TabulaTableTools.playLotSound('open',duration),...root.TabulaToolEffects.revelation({preset:root.TabulaTableTools.effectPreset()}),onReveal:()=>{selectedId=null;rotating=false;opened=new Set(S.openItems(state,[...opened],[id]));persist()},onClose:({cancelled=false}={})=>{paint();onDone?.(cancelled)}}))return true;
  }
 }
 if(!openFocus(origin))return;if(!opened.has(id))root.TabulaTableTools.playLotSound('open');selectedId=null;rotating=false;opened=new Set(S.openItems(state,[...opened],[id]));focusItem=id;paint();W.focusClose(viewerOwner);return false
}
function showComparison(origin,ids=null){if(busy||!state?.drawn.length||!openFocus(origin))return;if(Array.isArray(ids))comparisonIds=ids.slice();else if(!viewerActive()||comparisonIds===null)comparisonIds=null;focusItem='all';selectedId=null;rotating=false;syncSelection();paintFocus();W.focusClose(viewerOwner)}
function closeFocus(){W.close(viewerOwner)}
function paintFocus(){
 if(!viewerActive())return;
 focusDialog.replaceChildren();
 const header=node('header',null,'instrument-focus-header');header.append(node('h2',state?.set.name||'籤'));
 const back=V.closeButton('卓へ戻る',closeFocus,{disabled:busy});header.append(back);
 const body=node('div',null,'instrument-focus-body');
 if(focusItem==='all'){
  const entries=(comparisonIds||state.drawn).filter(id=>opened.has(id)).map((id,i)=>{const item=state.set.items.find(x=>x.id===id);return {ordinal:i+1,label:'第'+(item.number??i+1)+'番',name:opened.has(id)?resultName(item):'未開封',face:opened.has(id)?resultFace(item):node('div','籤','lot-comparison-hidden'),onSelect:()=>showPaper(id)}});
  body.append(V.resultGrid(entries));V.mountViewer(focusDialog,{header,body,mode:'comparison'});return;
 }
 if(focusItem!==null&&state.drawn.includes(focusItem)){
  const item=state.set.items.find(x=>x.id===focusItem);
  if(state.set.catalogueRef){
   const detail=root.TabulaTableTools.renderCatalogueCardDetail(state.set.catalogueRef,item.id);
   if(detail){const controls=V.navigationControls({entries:(comparisonIds||state.drawn).filter(id=>opened.has(id)),selected:focusItem,onSelect:showPaper,onCompare:()=>showComparison(null,comparisonIds),className:'instrument-focus-actions'});
    const toggle=V.button('文章：表示',()=>{toggle.textContent=detail.toggle()?'文章：表示':'文章：非表示'});controls.row.append(toggle);
    header.querySelector('h2').textContent=item.name||state.set.name;
    const content=V.element('div','object-viewer-content');V.mountViewer(content,{header,body:detail.body,footer:controls.row,animate:false});focusDialog.replaceChildren(content);return;
   }
  }
  const paper=resultFace(item,{tabletop:false});paper.classList.add('lot-focus-paper');
  body.append(paper);
  const controls=V.navigationControls({entries:(comparisonIds||state.drawn).filter(id=>opened.has(id)),selected:focusItem,onSelect:showPaper,onCompare:()=>showComparison(null,comparisonIds),className:'instrument-focus-actions'});
  V.mountViewer(focusDialog,{header,body,footer:controls.row,animate:false});return;
 }
 const source=layer.querySelector('.lot-vessel');
 if(source){const large=source.cloneNode(true);large.classList.add('lot-focus-vessel');large.querySelector('svg')?.querySelectorAll('[id]').forEach(e=>{const old=e.id;e.id='focus-'+old;large.querySelector('svg').querySelectorAll('[fill]').forEach(p=>{if(p.getAttribute('fill')==='url(#'+old+')')p.setAttribute('fill','url(#focus-'+old+')')})});large.disabled=busy||!state?.remaining.length;large.onclick=()=>draw.click();body.append(large)}
 const results=node('div',null,'instrument-focus-results');for(const id of state?.drawn||[]){const item=state.set.items.find(x=>x.id===id),b=node('button',item?.number!=null?'第'+item.number+'番':'籤');b.type='button';b.disabled=busy;b.onclick=()=>showPaper(id);results.append(b)}body.append(results);focusDialog.append(header,body);
 const controls=node('div',null,'instrument-focus-actions');for(const [label,original] of [['混ぜる',mix],['引く',draw],['すべて開く',reveal]]){const b=node('button',label);b.type='button';b.disabled=busy||original.disabled;if(original===mix)bindShake(b);else b.onclick=()=>original.click();controls.append(b)}focusDialog.append(controls);
 const note=node('p','籤紙は卓上に置かれます。','instrument-focus-note');focusDialog.append(note);
}
focusButton.onclick=()=>{if(busy||!state||viewerActive()||!openFocus(focusButton))return;focusItem=null;paintFocus();W.focusClose(viewerOwner)};

function animateVessel(kind,finish){
 if(busy||inspecting||!state?.remaining.length)return;
 busy=true;root.TabulaTableTools.prepareDiceSound();if(kind==='drawing')root.TabulaTableTools.playLotSound('draw');root.TabulaTableTools.refreshUndo();for(const vessel of [layer.querySelector('.lot-vessel'),viewerActive()?focusDialog.querySelector('.lot-vessel'):null])if(vessel)vessel.classList.add(kind);
 for(const b of bar.querySelectorAll('button'))b.disabled=true;select.disabled=count.disabled=focusButton.disabled=true;if(viewerActive())focusDialog.querySelectorAll('button').forEach(b=>b.disabled=true);
 const duration=reduceMotion()?0:kind==='shaking'?650:850;
 setTimeout(()=>{try{finish()}finally{busy=false;select.disabled=count.disabled=focusButton.disabled=false;paint()}},duration);
}
let shakeTimer=null,shakeOwner=null;
function startShake(owner){
 if(busy||inspecting||!state?.remaining.length)return false;
 busy=true;shakeOwner=owner;root.TabulaTableTools.prepareDiceSound();root.TabulaTableTools.refreshUndo();
 for(const vessel of [layer.querySelector('.lot-vessel'),focusDialog.querySelector('.lot-vessel')])vessel?.classList.add('shaking');
 for(const b of bar.querySelectorAll('button'))if(b!==owner)b.disabled=true;
 select.disabled=count.disabled=focusButton.disabled=true;
 const tick=()=>{if(!shakeOwner)return;root.TabulaTableTools.playLotSound('shake');shakeTimer=setTimeout(tick,155+Math.random()*130)};tick();return true;
}
function stopShake(){if(!shakeOwner)return;clearTimeout(shakeTimer);shakeTimer=null;shakeOwner=null;root.TabulaTableTools.playLotSound('settle');mixed=true;busy=false;select.disabled=count.disabled=focusButton.disabled=false;paint()}
function bindShake(b){
 b.style.touchAction='none';
 b.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();if(startShake(b))b.setPointerCapture(e.pointerId)});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,stopShake);
 b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)startShake(b)}});
 b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();stopShake()}});
 b.addEventListener('blur',stopShake);
}
const mix=action('⟳','混ぜる',()=>{});bindShake(mix);
window.addEventListener('blur',stopShake);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopShake()});
const draw=action('◇','引く',()=>{const n=Number(count.value);if(!Number.isInteger(n)||n<1||n>state?.remaining.length){alert('残りの本数以内で抽出数を指定してください。');return}animateVessel('drawing',()=>{state=S.deal(state,n);selectedId=null;rotating=false;mixed=false})});
const reveal=action('◉','オープン',()=>{if(!state?.drawn.length||busy||inspecting||V.revealActive())return;if(openMode==='revelation'&&!viewerActive()){const pending=state.drawn.filter(id=>!opened.has(id));if(pending.length){const next=(cancelled=false)=>{if(cancelled||!pending.length)return;showPaper(pending.shift(),null,next)};next();return}}if(state.drawn.length===1){showPaper(state.drawn[0]);return}opened=new Set(S.openItems(state,[...opened],state.drawn));paint();showComparison()});
const collect=action('↶','回収',()=>{if(state?.drawn.length&&!confirm('すべての籤を戻しますか？'))return;reset()});
const detail=node('button','結果');detail.onclick=()=>{if(!state)return;const host=node('div',null,'stack');for(const id of state.drawn){const x=state.set.items.find(v=>v.id===id),p=node('p',opened.has(id)?[x.number!=null?'第'+x.number+'番':'',x.name,x.fortune,x.body,x.translation&&'現代語訳：'+x.translation,x.interpretation&&'解釈例：'+x.interpretation].filter(Boolean).join('\n'):'未開封の籤');p.style.whiteSpace='pre-wrap';host.append(p)}if(!state.drawn.length)host.append(node('p','まだ籤を引いていません。'));const exportButton=node('button','占例を書き出す');exportButton.type='button';exportButton.disabled=!state.drawn.length;exportButton.onclick=()=>root.TabulaTableTools.exportLot({format:'tabula-lot-reading',version:1,createdAt:new Date().toISOString(),set:{name:state.set.name,identity:state.set.identity,source:state.set.source},items:state.drawn.map(id=>({opened:opened.has(id),item:state.set.items.find(v=>v.id===id)}))});const compare=node('button','クローズアップ');compare.type='button';compare.disabled=!state.drawn.length;compare.onclick=()=>{root.TabulaTableTools.closeDetail();showComparison(detail)};host.append(compare,exportButton);root.TabulaTableTools.openDiceDetail(host,detail);};
const settingsButton=action('⚙','設定',()=>TabulaToolSettings.open('lot',settingsButton));
TabulaToolSettings.register('lot',TabulaToolSettings.viewerDialog({title:'籤の設定',enabled:()=>!busy&&!V.revealActive(),fallback:()=>settingsButton,content:()=>{const host=node('div',null,'stack');label.className=openLabel.className='field';host.append(label,openLabel);vesselControls(host);return host}}));
const utilityOwner=Symbol('lot-utility');
function showUtility(title,content,origin){if(busy||V.revealActive())return;if(!W.show(utilityOwner,{origin,layout:'compact',label:title,fallback:()=>settingsButton}))return;const header=node('div',null,'object-viewer-header');header.append(node('h2',title),V.closeButton('×',()=>W.close(utilityOwner),{className:'object-viewer-close'}));const body=node('div',null,'lot-utility-body');body.append(content);W.dialog.replaceChildren(header,body);W.focusClose(utilityOwner)}
bar.prepend(collect);
function reset(){if(inspecting)setInspection(false);selectedId=null;rotating=false;const v=sets().find(v=>I.key(v.identity)===key);state=v?S.session(v):state?S.returnItems(state):null;opened=new Set();mixed=false;paint()}
function refresh(){const rows=sets();const current=rows.find(v=>I.key(v.identity)===key);if(state&&!state.drawn.length&&current&&current.identity.revisionId!==state.set.identity.revisionId){state=S.session(current);opened=new Set();}select.replaceChildren(...rows.map(v=>new Option(v.name,I.key(v.identity))));if(state?.drawn.length&&!rows.some(v=>I.key(v.identity)===key)){select.add(new Option(state.set.name+'（保存時のセット）',key));}else if(!rows.some(v=>I.key(v.identity)===key)){key=rows[0]?I.key(rows[0].identity):null;reset()}select.value=key||'';syncSetPicker()}
function syncSetPicker(){const rows=[...select.options];if(rows.length!==quickSet.options.length||rows.some((o,i)=>o.value!==quickSet.options[i]?.value||o.text!==quickSet.options[i]?.text))quickSet.replaceChildren(...rows.map(o=>o.cloneNode(true)));quickSet.value=select.value;root.TabulaTableTools?.refreshToolbar?.()}
select.onchange=()=>{if(busy||V.revealActive()){select.value=key;syncSetPicker();return}if(state?.drawn.length&&!confirm('現在の籤を回収してセットを変更しますか？')){select.value=key;syncSetPicker();return}key=select.value;syncSetPicker();historyReady=false;reset();resetHistory();historyReady=true};
quickSet.onchange=()=>{select.value=quickSet.value;select.onchange()};
function lotTableScale(){return root.TabulaTableTools?.diceTableScale?.()||1}
function effectivePaperScale(){return paperScale*lotTableScale()}
function longPaperUnit(){return Math.min(150,Math.max(40,layer.clientHeight*.90/3))*effectivePaperScale()}
function syncToolbar(){
 layer.style.setProperty('--lot-paper-unit',(150*effectivePaperScale())+'px');
 layer.style.setProperty('--lot-long-unit',longPaperUnit()+'px');
 if(!active)return;
 root.TabulaTableTools.refreshUndo();
 const shared=document.body.classList.contains('tabula-shared-surface'),scale=shared?lotTableScale():paperScale;
 root.TabulaToolSize.paint({percent:Math.round(scale*100),minReached:scale<=.800001,maxReached:scale>=2.299999});
 root.TabulaToolSize.caption(shared?'卓':'籤',shared?['卓上の占具の大きさを調整','共通サイズ倍率','占具を小さくする','占具を大きくする','標準倍率に戻す']:['籤紙そのものの大きさを調整','籤紙サイズ倍率','籤紙を小さくする','籤紙を大きくする','籤紙を標準サイズに戻す']);
 $('inspectCards').disabled=busy||!opened.size;$('inspectCards').setAttribute('aria-pressed',String(inspecting));
 $('newSessionStandalone').disabled=busy||V.revealActive();
 quickSet.disabled=busy;quickInfo.disabled=!state;settingsButton.disabled=busy;
}
function changeSize(delta,reset=false){if(busy||V.revealActive())return;paperScale=reset?1:Math.max(.8,Math.min(2.3,Math.round((paperScale+delta)*100)/100));syncToolbar();paint()}
function applyLabelMode(mode){layer.classList.toggle('lot-labels-off',mode==='off')}
function setInspection(on){inspecting=!!on&&!!opened.size;root.TabulaTableTools.refreshUndo();if(!inspecting){inspectionMode='single';inspectionIds=[];comparisonIds=null;}selectedId=null;rotating=false;layer.classList.toggle('lot-inspection-mode',inspecting);$('inspectCards').setAttribute('aria-pressed',String(inspecting));syncSelection();syncInspection();for(const a of layer.querySelectorAll('.instrument-lot-paper:not(.sealed)'))a.setAttribute('aria-label',inspecting?'籤紙を拡大':'籤紙を閉じる');root.TabulaTableTools.lotStatus(inspecting?'閲覧モード：開封済みの籤をクリック（Escで終了）。':'通常操作に戻りました。')}
function inspectionState(){return {active:inspecting,mode:inspectionMode,count:inspectionIds.length,available:opened.size}}
function syncInspection(){inspectionIds=inspectionIds.filter(id=>opened.has(id));for(const a of layer.querySelectorAll('[data-lot-id]')){const i=inspecting&&inspectionMode==='multi'?inspectionIds.indexOf(a.dataset.lotId):-1;a.classList.toggle('inspection-picked',i>=0);if(i>=0)a.dataset.inspectionOrder=String(i+1);else delete a.dataset.inspectionOrder}root.TabulaTableTools.refreshInspection()}
function chooseInspectionMode(mode){if(!inspecting)return;inspectionMode=mode==='multi'?'multi':'single';inspectionIds=[];syncInspection();root.TabulaTableTools.lotStatus(inspectionMode==='multi'?'比較する籤を順に選んでください。':'一枚閲覧：開封済みの籤をクリックしてください。')}
function clearInspection(){inspectionIds=[];syncInspection()}
function selectAllInspection(){if(!inspecting||inspectionMode!=='multi')return;inspectionIds=state.drawn.filter(id=>opened.has(id));syncInspection();root.TabulaTableTools.lotStatus(inspectionIds.length+'枚選択しました。')}
function compareInspection(origin){if(inspecting&&inspectionIds.length>=2)showComparison(origin,inspectionIds)}
function inspect(){if(busy||V.revealActive()||(!opened.size&&!inspecting))return;setInspection(!inspecting)}
function inspectPaper(id,origin){if(inspecting&&!opened.has(id)){root.TabulaTableTools.lotStatus('未開封の籤です。閲覧モードを終了して開いてください。');return}if(inspecting&&inspectionMode==='multi'){const i=inspectionIds.indexOf(id);if(i>=0)inspectionIds.splice(i,1);else inspectionIds.push(id);syncInspection();return}if(inspecting||!opened.has(id)){showPaper(id,origin);return}if(busy||V.revealActive())return;root.TabulaTableTools.playLotSound('close');opened=new Set(S.openItems(state,[...opened],[id],false));selectedId=null;rotating=false;paint();root.TabulaTableTools.lotStatus('籤紙を閉じました。')}
function newReading(){if(busy||V.revealActive())return false;reset();return true}
function resultRows(){return (state?.drawn||[]).map((id,i)=>{const item=state.set.items.find(v=>v.id===id);return {label:'第'+(i+1)+'札',text:opened.has(id)?[item.number!=null?'第'+item.number+'番':'',resultName(item)].filter(Boolean).join('　'):'未開封',body:opened.has(id)?String(item.body||'').trim().split(/\s+/u).filter(Boolean):[],revealed:opened.has(id)}})}
function restoreReading(value){const v=S.lotSnapshot(value);if(!v.state||busy||V.revealActive())return false;setInspection(false);historyReady=false;state=v.state;key=I.key(state.set.identity);opened=new Set(v.opened);openMode=v.openMode;mode.value=openMode;paperScale=v.paperScale;count.value=v.count;selectedId=null;rotating=false;mixed=false;refresh();paint();resetHistory();historyReady=true;return {persisted:persist()}}
function guide(origin=$('spreadNotebook')){
 if(!state)return;
 const set=state.set,host=node('div',null,'stack');
 host.append(node('h2',set.name),node('p','籤数：'+set.items.length+'本'),node('h3','使用方法'),node('p',set.instructions||'籤筒を混ぜ、指定した本数を引き、籤紙を開いて結果を読む。'));
 const select=node('select');select.setAttribute('aria-label','籤文を選択');select.append(...set.items.map((item,i)=>new Option((item.number!=null?'第'+item.number+'番':String(i+1))+(resultName(item)?'　'+resultName(item):''),item.id)));
 const preview=node('div',null,'stack');function paint(){const item=set.items.find(v=>v.id===select.value);preview.replaceChildren();if(item)preview.append(resultFace(item))}
 select.onchange=paint;host.append(node('h3','籤文一覧'),select,preview);paint();

 showUtility('籤の手帖',host,origin?.isConnected?origin:$('spreadNotebook'));
}
function info(origin=quickInfo){
 if(!state)return;const set=sets().find(v=>I.key(v.identity)===key)||state.set,host=node('div',null,'stack');
 host.append(node('h2',set.name),node('p','籤数：'+set.items.length+'本'));
 if(set.description)host.append(node('p',set.description));
 if(set.vesselDescription)host.append(node('h3','籤筒の解説'),node('p',set.vesselDescription));
 if(set.source){const p=node('p',set.source);p.style.whiteSpace='pre-wrap';host.append(node('h3','出典'),p)}
 if(set.note){const details=node('details');details.append(node('summary','資料注記'),node('p',set.note));host.append(details)}
 showUtility('籤セットの解説',host,origin);
}
quickInfo.onclick=()=>info(quickInfo);
function configureToolbar(on){
 quickSet.hidden=quickInfo.hidden=!on;
 if(on){caption.textContent='籤セット';shortcut.title='籤セットを選択';$('inspectCards').title='開封済みの籤を見る';$('inspectCards').dataset.toolLabel='籤を見る';$('inspectCards').setAttribute('aria-label','開封済みの籤を見る');$('spreadNotebook').title='籤の手帖';$('spreadNotebook').dataset.toolLabel='籤の手帖';$('spreadNotebook').setAttribute('aria-label','籤の手帖');syncToolbar();root.TabulaTableTools.refreshToolbar()}
 else{caption.textContent='展開法';shortcut.title='展開法を選択';$('inspectCards').disabled=false;$('inspectCards').title='カードを見る';$('inspectCards').dataset.toolLabel='カードを見る';$('inspectCards').setAttribute('aria-label','カードを見る');$('spreadNotebook').title='手帖を開く';$('spreadNotebook').dataset.toolLabel='手帖';$('spreadNotebook').setAttribute('aria-label','手帖を開く');$('newSessionStandalone').disabled=false;document.querySelector('.toolbar-size-label').textContent='札';root.TabulaTableTools.refreshToolbar()}
}
function paint(){if(busy)return;syncToolbar();if(state)state=S.placePending(state);persist();const scrollTop=layer.scrollTop;displayed.clear();layer.replaceChildren();if(!state){layer.append(node('p','籤セットがありません。占具管理室で登録してください。'));draw.disabled=mix.disabled=reveal.disabled=collect.disabled=detail.disabled=focusButton.disabled=true;syncSelection();return}
 const title=node('div',state.set.name,'lot-table-title');layer.append(title);
 const wrap=node('div',null,'lot-table-content');const vessel=node('button',null,'lot-vessel');vessel.type='button';vessel.setAttribute('aria-label','籤を引く');const art=node('span',null,'lot-vessel-art');art.innerHTML="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 148 230\"><defs><linearGradient id=\"wood\" x2=\"1\" y2=\"0\"><stop stop-color=\"#5d4129\"/><stop offset=\".22\" stop-color=\"#9c7646\"/><stop offset=\".48\" stop-color=\"#b99560\"/><stop offset=\".8\" stop-color=\"#7b5635\"/><stop offset=\"1\" stop-color=\"#493421\"/></linearGradient><linearGradient id=\"cap\" x2=\"0\" y2=\"1\"><stop stop-color=\"#ac895a\"/><stop offset=\"1\" stop-color=\"#62472f\"/></linearGradient></defs><ellipse cx=\"74\" cy=\"215\" rx=\"53\" ry=\"8\" fill=\"#17130e\" opacity=\".4\"/><g stroke=\"#503b25\" stroke-width=\"1.1\" stroke-linejoin=\"round\"><path d=\"M26 53L48 38H100L122 53V196L100 211H48L26 196Z\" fill=\"url(#wood)\"/><path d=\"M26 53L48 68V211L26 196Z\" fill=\"#785438\"/><path d=\"M100 68L122 53V196L100 211Z\" fill=\"#67482d\"/><path d=\"M48 68H100V211H48Z\" fill=\"#ac8754\"/><g fill=\"none\" opacity=\".26\" stroke=\"#5d3c23\"><path d=\"M34 74Q30 125 36 186M42 82Q45 138 40 194M55 77Q60 114 54 151T58 199M65 73Q61 140 67 190M90 77Q85 123 91 165T89 202M111 79Q116 137 109 189\"/></g><path d=\"M23 52L47 35H101L125 52V62L101 79H47L23 62Z\" fill=\"url(#cap)\"/><path d=\"M23 52L47 35H101L125 52L101 69H47Z\" fill=\"#c09b67\"/><ellipse cx=\"74\" cy=\"52\" rx=\"10\" ry=\"5\" fill=\"#36281b\"/><path d=\"M23 190L47 207H101L125 190V201L101 218H47L23 201Z\" fill=\"#735336\"/></g><g fill=\"#49331e\" text-anchor=\"middle\" font-family=\"serif\"><text x=\"74\" y=\"123\" font-size=\"23\">御</text><text x=\"74\" y=\"153\" font-size=\"23\">籤</text></g><g stroke=\"#735532\" stroke-width=\".65\" fill=\"none\"><rect x=\"54\" y=\"93\" width=\"40\" height=\"75\" rx=\"1\"/><rect x=\"57\" y=\"96\" width=\"34\" height=\"69\" rx=\"1\"/></g></svg>";const appearance=vesselSettings();if(appearance.style==='lacquer')lacquerArt(art,appearance);art.append(node('i',null,'lot-emerging-stick'));vessel.append(art,node('small','残り '+state.remaining.length+' 本'));vessel.onclick=()=>{if(!inspecting)draw.click()};vessel.classList.toggle('mixed',mixed);wrap.append(vessel);
 function showSupply(p){
  if(p){vessel.style.left=p.x+'%';vessel.style.top=p.y+'%';vessel.style.bottom='auto';vessel.style.transform='translate(-50%,-50%)'}
  else{for(const k of ['left','top','bottom','transform'])vessel.style.removeProperty(k)}
 }
 showSupply(supplyPosition);
 vessel.style.touchAction='none';vessel.style.cursor='grab';vessel.title='クリックで籤を引く／ドラッグで籤筒を移動';
 root.TabulaObjectDrag.bind(vessel,{area:()=>wrap,enabled:()=>active&&!busy&&!inspecting&&!V.revealActive(),preview:showSupply,commit:p=>{const before=supplyPosition;supplyPosition=S.supplyPosition(p);if(!persist()){supplyPosition=before;showSupply(before)}else showSupply(supplyPosition)},cancel:()=>showSupply(supplyPosition),min:12,max:88});

 const papers=node('div',null,'lot-table-papers');
 const positions=new Map((state.positions||[]).map(p=>[p.id,p])),bundles=state.bundles||[];
 const members=new Set(bundles.flatMap(b=>b.items));
 function face(id,i){
  const x=state.set.items.find(v=>v.id===id),a=node('article',null,'instrument-lot-paper instrument-lot-vertical');a.dataset.lotId=id;
  if(!opened.has(id)){a.classList.add('sealed');const b=node('button',null,'lot-stick');b.type='button';b.append(node('span',x.number!=null?'第'+x.number+'番':'籤 '+(i+1),'lot-stick-number'),node('small','籤紙を開く'));b.onclick=()=>inspectPaper(id,a);a.append(b)}
  else{const paper=resultFace(x);if(paper.classList.contains('lot-card-result'))a.classList.add('lot-card-result');else a.classList.add('object-paper-face');if(paper.classList.contains('object-paper-long'))a.classList.add('object-paper-long');a.replaceChildren(...paper.childNodes);a.tabIndex=0;a.setAttribute('role','button');a.setAttribute('aria-label',inspecting?'籤紙を拡大':'籤紙を閉じる');a.onclick=()=>inspectPaper(id,a);a.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inspectPaper(id,a)}}}
  const label=node('span',root.TabulaUiFormat.lotPositionLabel(i),'lot-position-label');a.append(label);
  return a;
 }
 function attach(a,ref,initial,label){
  const id=ref.kind==='bundle'?'bundle:'+ref.id:'object:'+ref.id;
  a.dataset.tableObjectKey=root.TabulaSharedTable.objectKey('main-lot',ref.kind==='bundle'?'bundle':'paper',ref.id);
  let position=initial;
  function current(){if(position)return {...position};const r=a.getBoundingClientRect(),rect=wrap.getBoundingClientRect();return {...root.TabulaObjectSnap.screenPoint({x:r.left+r.width/2,y:r.top+r.height/2},rect,{min:4,max:96}),angle:0}}
  function showPosition(p){a.classList.add('object-free-position');a.style.left=p.x+'%';a.style.top=p.y+'%';a.style.setProperty('--object-angle',(p.angle??position?.angle??0)+'deg')}
  function restorePosition(){if(position)showPosition(position);else{a.classList.remove('object-free-position');a.style.removeProperty('left');a.style.removeProperty('top');a.style.removeProperty('--object-angle')}}
  function commit(p){const next={...p,angle:p.angle??position?.angle??0};state=ref.kind==='bundle'?S.moveBundle(state,ref.id,next):S.moveObject(state,ref.id,next);position=next;showPosition(next);persist();syncSelection()}
  if(position)showPosition(position);
  const entry={el:a,ref,position:current,commit,label};displayed.set(id,entry);
  const intent=root.TabulaObjectDrag.stackIntent(a,()=>[...displayed.values()].filter(e=>e!==entry));
  root.TabulaObjectDrag.bindSelection(a,{enabled:()=>active&&!busy&&!rotating&&!inspecting,accept:e=>!e.target.closest('.table-pile-fan-grip,.table-pile-handle'),onSelect:()=>choose(id),longPress:true});
  a.addEventListener('keydown',e=>{if(!busy&&!inspecting&&e.shiftKey&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopImmediatePropagation();choose(id)}},true);
  root.TabulaObjectDrag.bind(a,{area:()=>wrap,enabled:()=>active&&!busy&&!rotating&&!inspecting,accept:e=>ref.kind!=='bundle'||!!e.target.closest('.table-pile-handle'),onStart:clearSelectionForMove,preview:p=>{showPosition(p);intent.update()},commit:p=>{
   const target=intent.finish();
   if(target){
    try{const result=S.stackObjects(state,ref,target.ref,target.position());state=result.state;selectedId=null;paint();root.TabulaTableTools.raiseSharedObject(root.TabulaSharedTable.objectKey('main-lot','bundle',result.id));root.TabulaTableTools.lotStatus('籤を重ねて束にしました。')}
    catch(e){restorePosition();root.TabulaTableTools.lotStatus('束を作れませんでした：'+e.message)}
   }else{commit(p);root.TabulaTableTools.raiseSharedObject(a.dataset.tableObjectKey)}
  },cancel:()=>{intent.clear();restorePosition()},min:4,max:96});
  let rotationOrigin=null;
  root.TabulaObjectDrag.bindRotation(a,{enabled:()=>active&&!busy&&rotating&&!inspecting,angle:()=>position?.angle??0,onStart:()=>{choose(id);rotationOrigin=current()},preview:angle=>{showPosition({...rotationOrigin,angle});$('cardAngle').textContent=angle+'°'},commit:angle=>commit({...rotationOrigin,angle}),cancel:()=>{restorePosition();syncSelection()}});
  a.addEventListener('contextmenu',e=>{if(busy||inspecting||e.pointerType==='touch')return;e.preventDefault();choose(id);rotateSelected(90)});
 }
 for(const [i,id] of state.drawn.entries()){
  if(members.has(id))continue;
  const cell=node('div',null,'lot-object-cell');papers.append(cell);
  const a=face(id,i);cell.append(a);const x=state.set.items.find(v=>v.id===id);
  attach(a,{kind:'object',id},positions.get(id),'選択中：籤 '+(x?.number??i+1));
 }
 for(const bundle of bundles){
  const a=node('div',null,'lot-bundle'),depth=node('div',null,'lot-bundle-depth');a.style.setProperty('--pile-tool-size','26px');a.append(depth);
  const faces=bundle.items.map((id,i)=>{const sheet=face(id,state.drawn.indexOf(id));sheet.classList.add('lot-bundle-sheet');sheet.style.zIndex=String(bundle.items.length-i);a.append(sheet);return sheet});
  let fan=bundle.fan||{dx:0,dy:0};
  function showFan(next){
   fan=next;const expanded=root.TabulaObjectEngine.fanExpanded(fan,bundle.items.length);
   const sealed=faces.every(sheet=>sheet.classList.contains('sealed'));
   const long=faces.some(sheet=>sheet.classList.contains('object-paper-long'));
   const card=faces.some(sheet=>sheet.classList.contains('lot-card-result'));
   depth.hidden=expanded||sealed||long||card;
   a.classList.toggle('lot-bundle-sealed',sealed);
   a.classList.toggle('lot-bundle-long',long);
   a.classList.toggle('lot-bundle-mixed',long&&faces.some(sheet=>sheet.classList.contains('sealed')));
   const unit=150*effectivePaperScale(),longUnit=longPaperUnit();
   const width=sealed?unit*.32:long?longUnit:unit,height=sealed?unit*1.0333333333:long?longUnit*3:card?unit*1.5:unit*1.5333333333;
   faces.forEach((sheet,i)=>{
    sheet.hidden=false;
    const offset=root.TabulaObjectEngine.fanOffset(fan,bundle.items.length,i,{w:width,h:height});
    sheet.style.left='calc(50% + '+offset.x+'px)';
    sheet.style.top='calc(50% + '+offset.y+'px)';
   });
  }
  showFan(fan);
  const grip=root.TabulaObjectDrag.pileTool('fan');
  root.TabulaObjectDrag.bindFan(grip,{enabled:()=>!busy&&!rotating&&!inspecting,read:()=>({...fan}),dimensions:()=>({w:a.offsetWidth||150,h:a.offsetHeight||230,count:bundle.items.length,angle:displayed.get('bundle:'+bundle.id).position().angle}),onStart:clearSelectionForMove,preview:showFan,commit:next=>{showFan(next);state=S.setBundleFan(state,bundle.id,next.dx,next.dy);persist()},cancel:showFan});
  const handle=root.TabulaObjectDrag.pileTool('handle');handle.title='束をドラッグで移動・クリックで選択';handle.onclick=()=>choose('bundle:'+bundle.id);
  const badge=root.TabulaObjectDrag.pileTool('count');badge.textContent=bundle.items.length+'枚';
  a.append(handle,badge,grip);const cell=node('div',null,'lot-bundle-cell');cell.append(a);papers.append(cell);
  // The visible sheet selects a top block, like a card pile. A plain tap
  // remains an ordinary reading; capture starts only after movement.
  faces.forEach((sheet,index)=>{
   let start=null,suppress=false,untrack=null;
   const clear=()=>{untrack?.();untrack=null;if(start){start=null;for(const part of faces)part.style.removeProperty('transform')}a.classList.remove('object-dragging')};
   sheet.addEventListener('pointerdown',ev=>{
    if(start||busy||rotating||inspecting||ev.button!==0)return;ev.stopPropagation();suppress=false;
    const rect=wrap.getBoundingClientRect(),r=sheet.getBoundingClientRect();
    start={id:ev.pointerId,x:ev.clientX,y:ev.clientY,origin:root.TabulaObjectSnap.screenPoint({x:r.left+r.width/2,y:r.top+r.height/2},rect,{min:4,max:96}),rect,moved:false,last:null};
    untrack=root.TabulaObjectDrag.trackPointer(sheet,ev.pointerId,{move,finish,cancel:clear});
   });
   const move=ev=>{
    if(!start||ev.pointerId!==start.id)return;ev.stopPropagation();
    const dx=ev.clientX-start.x,dy=ev.clientY-start.y;
    if(!start.moved&&Math.hypot(dx,dy)<7)return;
    if(!start.moved){start.moved=true;clearSelectionForMove();sheet.setPointerCapture(ev.pointerId);a.classList.add('object-dragging')}
    ev.preventDefault();const angle=displayed.get('bundle:'+bundle.id).position().angle*Math.PI/180;
    const lx=dx*Math.cos(angle)+dy*Math.sin(angle),ly=-dx*Math.sin(angle)+dy*Math.cos(angle);
    for(let i=0;i<=index;i++)faces[i].style.transform='translate('+lx+'px,'+ly+'px)';
    start.last=root.TabulaObjectSnap.dragPoint(start.origin,{x:dx,y:dy},start.rect,{min:4,max:96});
   };
   const finish=ev=>{
    if(!start||ev.pointerId!==start.id)return;ev.stopPropagation();const old=start;
    if(!old.moved){clear();return}
    suppress=true;const candidates=[...displayed.values()].filter(entry=>entry.ref.kind!=='bundle'||entry.ref.id!==bundle.id);
    const target=root.TabulaObjectDrag.overlapTarget(sheet,candidates);
    clear();if(Math.hypot(ev.clientX-old.x,ev.clientY-old.y)<=28||!old.last)return;
    try{
     const pose=displayed.get('bundle:'+bundle.id).position();
     const result=S.withdrawBundle(state,bundle.id,{...old.last,angle:pose.angle},index+1);
     let raised=result;
     if(target){const merged=S.stackObjects(result.state,{kind:result.kind,id:result.id},target.ref,target.position());state=merged.state;selectedId=null;raised=merged}
     else{state=result.state;selectedId=null}
     paint();
     root.TabulaTableTools.raiseSharedObject(root.TabulaSharedTable.objectKey('main-lot',raised.kind==='object'?'paper':'bundle',raised.id));
    }catch(err){root.TabulaTableTools.lotStatus(err.message);paint()}
   };
   sheet.addEventListener('pointerleave',()=>{if(start&&!start.moved)clear()});
   sheet.addEventListener('click',ev=>{if(suppress){suppress=false;ev.preventDefault();ev.stopImmediatePropagation()}},true);
  });
  attach(a,{kind:'bundle',id:bundle.id},bundle,'選択中：束 '+bundle.items.length+'枚');
 }
 wrap.append(papers);layer.append(wrap);layer.scrollTop=scrollTop;root.TabulaTableTools.sharedObjectOrder();
 count.max=String(Math.max(1,state.remaining.length));if(Number(count.value)>Number(count.max))count.value=count.max;draw.disabled=mix.disabled=!state.remaining.length;reveal.disabled=state.drawn.every(id=>opened.has(id));collect.disabled=!state.drawn.length;detail.disabled=!opened.size;focusButton.disabled=false;if(active){syncSelection();syncInspection();paintFocus();root.TabulaTableTools.refreshResults()}
}
function resetPreferences(){if(busy||V.revealActive())return false;openMode='revelation';mode.value=openMode;paperScale=1;supplyPosition=null;count.value='1';if(active)paint();return persist()}
// Passive presentation never enables lot actions or alters the active toolbar.
function syncPassivePresentation(shared){
 if(active){layer.inert=false;return}
 const visible=!!(shared&&present&&state);
 const repaint=visible&&layer.hidden;
 layer.inert=true;layer.hidden=!visible;
 layer.classList.toggle('lot-passive',visible);
 if(repaint)paint();
}
function syncTableScale(){if(!busy&&!layer.hidden&&state)paint()}
function removeFromTable(){
 if(active||busy||V.revealActive()||W.any())return false;
 const before={state,opened,mixed,present,selectedId,rotating,historyReady};
 state=state?S.returnItems(state):null;opened=new Set();mixed=false;present=false;selectedId=null;rotating=false;historyReady=false;
 if(!persist()){({state,opened,mixed,present,selectedId,rotating,historyReady}=before);return false}
 resetHistory();historyReady=true;syncPassivePresentation(false);layer.replaceChildren();displayed.clear();root.TabulaTableTools.sharedObjectOrder();return true;
}
root.TabulaLotWorkspace={displayName:()=>state?.set?.name||'籤',tableObjectKeys,removeFromTable,syncTableScale,isPresent:()=>present&&!!state,syncPassivePresentation,resetPreferences,preferencesBusy:()=>busy,snapshot,resultRows,restoreReading,canUndo,undo,isActive:()=>active,syncSelection,rotateSelected,toggleRotation,syncToolbar,changeSize,applyLabelMode,rememberPrevious:id=>{if(id!=='lot:draw')previous=id},inspect,inspectionActive:()=>inspecting,inspectionState,chooseInspectionMode,clearInspection,selectAllInspection,compareInspection,setInspection,newReading,guide,activate(){active=true;present=true;layer.inert=false;layer.classList.remove('lot-passive');document.body.classList.add('tabula-lot-mode');layer.hidden=bar.hidden=picker.hidden=false;configureToolbar(true);historyReady=false;refresh();paint();if(!lastPhysical||JSON.stringify(lastPhysical)!==JSON.stringify(physicalSnapshot()))resetHistory();historyReady=true;root.TabulaTableTools.refreshUndo()},deactivate(){if(!active)return;if(inspecting)setInspection(false);W.close(viewerOwner,{force:true,restore:false});W.close(utilityOwner,{force:true,restore:false});active=false;selectedId=null;rotating=false;document.body.classList.remove('tabula-lot-mode');root.TabulaTableTools.refreshSelection();layer.hidden=bar.hidden=picker.hidden=true;configureToolbar(false);persist();root.TabulaTableTools.refreshUndo();root.TabulaTableTools.refreshResults()},leave(){return !busy&&!V.revealActive()},previous:()=>previous,restoreActive(){if(saved?.active){previous=root.TabulaTableTools.context().id;root.TabulaTableTools.switchTool('lot:draw')}}};
})(globalThis);
