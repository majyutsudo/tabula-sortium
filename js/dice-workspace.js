/* TABULA v0.725 — shared table tool-specific actions. */
(()=>{'use strict';
 const picker=document.getElementById('instrumentItem');
 const source=document.getElementById('deckLibrarySelect');
 const section=document.getElementById('instrumentChoiceSection');
 const workspace=document.getElementById('diceWorkspace');
 if(!picker||!source||!section||!workspace)return;
 let loadPromise=null,activationToken=0;
 const diceSelect=document.getElementById('dice-preset');
 const settingsDialog=document.getElementById('diceSettingsDialog');
 const setDialog=document.getElementById('diceSetDialog');
 const changeSet=document.getElementById('diceChangeSet');
 const setChoices=document.getElementById('diceSetChoices');
 const draftPanel=document.getElementById('diceSetDraft');
 const draftRows=document.getElementById('diceDraftRows');
 const draftResultMode=document.getElementById('diceDraftResultMode');
 const presetName=document.getElementById('dicePresetName');
 const message=document.getElementById('diceSetMessage');
 const PRESET_STORAGE='tabula_normal_dice_presets_v1';
 let draft=[],chooseFor=null,draftRequest=0,onChoose=null;
 const normalDie=(color='#c7b48d')=>({sides:6,color,surface:'standard',faceStyle:'ring-pips'});
 const cloneDice=dice=>dice.map(die=>({...die}));
 const builtInSets=[
  ...[1,2,3].map(count=>({name:count+'ダイス',description:'6面ダイス× '+count,mode:'normal',dice:Array.from({length:count},()=>normalDie())})),
  {name:'アルケミーダイス',description:'6面ダイス× 3（黒曜石・赤い象牙風・磨き金）',mode:'normal',dice:[
   {color:'#24252b',surface:'obsidian'},
   {color:'#a0252b',surface:'ivory'},
   {color:'#ebbe67',surface:'gold'}
  ].map(die=>({...normalDie(die.color),...die,faceStyle:'ring-numerals'}))},
  {name:'蓄光ダイス',darkRoom:true,description:'青緑に光る6面ダイス× 3',mode:'normal',dice:Array.from({length:3},()=>({...normalDie(),surface:'glow',faceStyle:'pips'}))},
  {name:'暦占ダイス',description:'6個で月日と時刻を占う · TABULAオリジナル',mode:'calendar'},
  {name:'アストロダイス',description:'12面体× 3（天体、十二宮、ハウス）',mode:'astro'},
  {name:'易占ダイス',description:'8面× 2、6面× 1（上卦、下卦、動爻）',mode:'iching'}
 ];
 function savedSets(){
  try {
   const sets=JSON.parse(localStorage.getItem(PRESET_STORAGE));
   return Array.isArray(sets)?sets.filter(set=>typeof set?.name==='string'&&Array.isArray(set.dice)&&set.dice.length>=1&&set.dice.length<=8&&set.dice.every(d=>d&&[6,8,10,12,20].includes(d.sides)&&/^#[0-9a-f]{6}$/i.test(d.color)&&['standard','ring','ivory','brass','glow','obsidian','gold'].includes(d.surface))):[];
  }catch{return []}
 }
 function setMessage(text){
  message.textContent=text;message.hidden=!text;
 }
 function applySet(mode,dice,resultMode,darkRoom=false){
  const bridge=window.TabulaTableTools,current=bridge?.context();
  if(!chooseFor||current?.tableId!==chooseFor.tableId||current?.id!==chooseFor.id)return;
  const size=!onChoose?current.dice?.scale:undefined;
  const snapshot=dice||size?{schema:1,mode,settings:dice?cloneDice(dice):[],resultMode,darkRoom,force:current.dice?.force,scale:size}:null;
  const accepted=onChoose?onChoose('dice:'+mode,snapshot):bridge.switchTool('dice:'+mode,{replaceDice:true,snapshot});
  if(accepted)setDialog.close();
  else setMessage('セットを変更できませんでした。');
 }
 function addChoice(name,description,choose,className=''){
  const button=document.createElement('button');button.type='button';button.className=className;
  const title=document.createElement('strong');title.textContent=name;
  const detail=document.createElement('small');detail.textContent=description;
  button.append(title,detail);button.addEventListener('click',choose);setChoices.append(button);
 }
 function renderSetChoices(){
  setChoices.replaceChildren();
  addChoice('新しく組む','個数・面数・素材・目の意匠・色・ラベルを指定',openDraft,'dice-set-custom');
  for(const set of builtInSets)addChoice(set.name,set.description,()=>applySet(set.mode,set.dice,undefined,set.darkRoom));
  for(const set of savedSets())addChoice(set.name,set.dice.map(die=>'D'+die.sides).join('・'),()=>applySet('normal',set.dice,set.resultMode));
 }
 async function openDraft(){
  const request=++draftRequest;
  try{
   await loadEngine();
   if(!setDialog.open||request!==draftRequest)return;
   if(draftPanel.hidden){
    const engine=window.TabulaDiceTable;
    const previous=!onChoose&&chooseFor?.id==='dice:normal'?chooseFor.dice?.settings:null;
    draft=previous?.length?cloneDice(previous):[engine.defaultNormalDie()];
    draftResultMode.value=previous?.length&&chooseFor.dice?.resultMode==='accumulate'?'accumulate':'latest';
    engine.editNormalDraft(draftRows,draft);
    draftPanel.hidden=false;
   }
   const heading=document.getElementById('diceSetDraftTitle');
   heading.focus({preventScroll:true});
   const top=setDialog.scrollTop+heading.getBoundingClientRect().top-setDialog.getBoundingClientRect().top-18;
   const behavior=window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
   setDialog.scrollTo({top,behavior});
  }catch{if(setDialog.open&&request===draftRequest)setMessage('ダイスの設定を読み込めませんでした。')}
 }
 function openSetDialog(callback=null){
  if(setDialog.open||window.TabulaDiceTable?.busy())return;
  chooseFor=window.TabulaTableTools?.context();onChoose=callback;
  if(!chooseFor)return;
  draftPanel.hidden=true;presetName.value='';setMessage('');
  renderSetChoices();setDialog.showModal();
 }
 setDialog.addEventListener('close',()=>{if(!setDialog.open){chooseFor=null;onChoose=null;draftRequest++;}});
 changeSet.addEventListener('click',()=>openSetDialog());
 window.addEventListener('tabula:choose-dice-set',event=>openSetDialog(event.detail));
 document.getElementById('diceUseDraft').addEventListener('click',()=>applySet('normal',draft,draftResultMode.value));
 document.getElementById('diceSavePreset').addEventListener('click',()=>{
  const name=presetName.value.trim();
  if(!name){setMessage('プリセット名を入力してください。');presetName.focus();return}
  const sets=savedSets();
  if(sets.some(set=>set.name===name)||builtInSets.some(set=>set.name===name)){
   setMessage('同じ名前のプリセットがあります。');presetName.focus();return;
  }
  try{localStorage.setItem(PRESET_STORAGE,JSON.stringify([...sets,{name,dice:cloneDice(draft),resultMode:draftResultMode.value}]));}
  catch{setMessage('プリセットを保存できませんでした。');return}
  renderSetChoices();setMessage('「'+name+'」を保存しました。');
 });
 document.getElementById('diceChooseOtherSet').addEventListener('click',()=>{
  settingsDialog.close();openSetDialog();
 });
 const cardActions=document.querySelector('.table-shortcuts:not(.dice-quick-actions)');
 const diceActions=document.getElementById('diceQuickActions');
 const cardResults=document.getElementById('liveResults');
 const resultToggle=document.getElementById('toggleResults');
 const toolbarToolName=document.getElementById('toolbarDeckName');
 function updateSharedLabelCaption(id){
  const button=document.getElementById('toolbarLabelToggle');
  if(!button||button.dataset.labelMode!=='card')return;
  button.textContent=id.startsWith('dice:')?'ダイス名':'カード名';
 }
 function updateToolbarTool(id){
  if(!toolbarToolName)return;
  const names={'dice:normal':'ダイス','dice:astro':'アストロダイス','dice:iching':'易占ダイス','dice:calendar':'暦占ダイス'};
  const label=names[id]||source.selectedOptions[0]?.textContent||'カード';
  toolbarToolName.textContent=label.replace(/（.*?枚）/g,'').trim();
  updateSharedLabelCaption(id);
  const button=document.getElementById('toolbarDeckButton');if(button)button.title='使用する道具：'+label;
 }
 // Leave card-only functions in their usual positions, but prevent editing
 // the preserved card session while the user is working with dice.
 const cardOnlyControls=[
  ...['spreadQuickSelect','spreadInfoButton','tableUndo','cardGalleryOpen','quickPositions','quickReturn','quickCollect','quickFaceDown','quickRevealAll','presetSnapToggle'].map(id=>document.getElementById(id)).filter(Boolean)
 ];
 const spreadSelect=document.getElementById('spreadQuickSelect'),spreadInfo=document.getElementById('spreadInfoButton');
 const spreadCaption=spreadSelect.parentElement.querySelector('span');
 const castingSelect=document.createElement('select');castingSelect.id='castingQuickSelect';castingSelect.setAttribute('aria-label','投擲法を選択');castingSelect.hidden=true;
 const castingInfo=document.createElement('button');castingInfo.type='button';castingInfo.id='castingInfoButton';castingInfo.textContent='ⓘ';castingInfo.title='投擲法の解説';castingInfo.setAttribute('aria-label','投擲法の解説');castingInfo.hidden=true;
 const castingSide=document.createElement('div');castingSide.className='casting-side';castingSide.hidden=true;
 const sideLabel=document.createElement('label');sideLabel.className='field';sideLabel.textContent='投擲法';
 const sideSelect=document.createElement('select');sideSelect.setAttribute('aria-label','投擲法を選択');sideLabel.append(sideSelect);
 const sideInfo=document.createElement('button');sideInfo.type='button';sideInfo.textContent='投擲法の解説';castingSide.append(sideLabel,sideInfo);
 section.querySelector('.instrument-picker').after(castingSide);
 spreadSelect.after(castingSelect);spreadInfo.after(castingInfo);
 for(const select of [castingSelect,sideSelect]){
  for(const row of window.TabulaCasting.entries())select.add(new Option(row.label,row.id));
  select.onchange=()=>{window.TabulaCasting.select(select.value);syncCasting()};
 }
 castingInfo.onclick=sideInfo.onclick=()=>window.TabulaCasting.guide();
 function syncCasting(){const rows=window.TabulaCasting.entries(),id=window.TabulaCasting.selection();for(const select of [castingSelect,sideSelect]){if(select.options.length!==rows.length||rows.some((v,i)=>select.options[i]?.value!==v.id||select.options[i]?.text!==v.label))select.replaceChildren(...rows.map(v=>new Option(v.label,v.id)));select.value=id;}}
 window.addEventListener('tabula:casting-change',syncCasting);
 function configureCasting(on){
  spreadSelect.hidden=spreadInfo.hidden=on;castingSelect.hidden=castingInfo.hidden=castingSide.hidden=!on;
  if(spreadCaption)spreadCaption.textContent=on?'投擲法':'展開法';
  spreadSelect.parentElement.title=on?'投擲法を選択':'展開法を選択';
  const notebook=document.getElementById('spreadNotebook');notebook.title=on?'投擲法手帖':'手帖を開く';notebook.setAttribute('aria-label',notebook.title);
  if(on)syncCasting();
 }
 const cardOperationsToggle=document.querySelector("#operations .section-toggle");
 function setCardControlsInactive(inactive){
  if(cardOperationsToggle)cardOperationsToggle.disabled=inactive;
  cardOnlyControls.forEach(element=>{
   element.inert=inactive;
   // Preserve the button's original disabled state. An unavailable tool
   // is visually distinct from a currently disabled card action.
   element.classList.toggle('dice-unavailable',inactive);
   if(inactive){
    if(!element.hasAttribute('data-dice-previous-aria-disabled')){
     element.dataset.dicePreviousAriaDisabled=element.getAttribute('aria-disabled')??'__absent__';
    }
    element.setAttribute('aria-disabled','true');
   }else{
    const previous=element.dataset.dicePreviousAriaDisabled;
    if(previous!==undefined){
     if(previous==='__absent__')element.removeAttribute('aria-disabled');
     else element.setAttribute('aria-disabled',previous);
     delete element.dataset.dicePreviousAriaDisabled;
    }
   }
  });
 }
 // Attach existing dice UI fragments to TABULA's permanent interface.
 const addHolder=(parent,id,cls='')=>{
  const holder=document.createElement('div');holder.id=id;
  if(cls)holder.className=cls;parent.append(holder);return holder;
 };
 const settingsHolder=document.getElementById('diceSettingsHolder');
 const strengthHolder=addHolder(document.getElementById('tableActionSettings'),'diceStrengthHolder','dice-workspace');
 const resultsHolder=addHolder(cardResults,'diceResultsHolder','dice-workspace');
 const configChildren=[...workspace.querySelectorAll(':scope > .normal-config')];
 for(const element of configChildren)settingsHolder.append(element);
 strengthHolder.append(workspace.querySelector('.force-control'));
 resultsHolder.append(workspace.querySelector('.iching-outcome'));
 document.getElementById('status').after(document.getElementById('dice-status'));
 const sourceButtons=[
  document.getElementById('dice-collect'),
  document.getElementById('dice-mix'),
  document.getElementById('dice-roll')
 ];
 const proxyButtons=[
  document.getElementById('diceQuickCollect'),
  document.getElementById('diceQuickMix'),
  document.getElementById('diceQuickRoll')
 ];
 const newReading=document.getElementById('newSessionStandalone');
 const startCardReading=newReading.onclick;
 newReading.onclick=event=>{
  if(!document.body.classList.contains('tabula-dice-mode')){
   startCardReading.call(newReading,event);return;
  }
  const engine=window.TabulaDiceTable;
  if(!engine?.isReady()||engine.busy()||engine.inspectionActive())return;
  if(engine.snapshot()?.results?.some(Number.isInteger)&&!confirm('現在の出目を消して、新しい占いを始めますか？'))return;
  engine.reset(diceSelect.value);
 };
 const sizeControls=document.querySelector('.toolbar-card-size');
 const sizeLabel=sizeControls.querySelector('.toolbar-size-label');
 const sizeValue=document.getElementById('cardSizeQuickValue');
 const sizeButtons=['zoomOut','zoomIn','zoomReset'].map(id=>document.getElementById(id));
 const sizeElements=[sizeControls,sizeValue,...sizeButtons];
 const cardSizeTitles=sizeElements.map(element=>element.title);
 function configureSizeControls(dice){
  sizeLabel.textContent=dice?'ダイス':'札';
  const titles=dice?['ダイスそのものの大きさを調整','ダイスサイズ倍率','ダイスサイズを小さくする','ダイスサイズを大きくする','ダイスを標準サイズに戻す']:cardSizeTitles;
  sizeElements.forEach((element,i)=>{
   element.title=titles[i];
   if(i)element.setAttribute('aria-label',titles[i]);
  });
 }
 function syncDiceSize(){
  if(!document.body.classList.contains('tabula-dice-mode'))return;
  const engine=window.TabulaDiceTable;
  const ready=engine?.isReady()&&engine.getMode()===diceSelect.value;
  const blocked=!ready||engine.busy()||engine.inspectionActive();
  const size=ready?engine.sizePercent():null;
  sizeValue.textContent=size===null?'—':size+'%';
  sizeButtons[0].disabled=blocked||size<=engine.sizeLimits.min;
  sizeButtons[1].disabled=blocked||size>=engine.sizeLimits.max;
  sizeButtons[2].disabled=blocked||size===engine.sizeLimits.standard;
 }
 window.addEventListener('tabula:dice-size',syncDiceSize);
 function syncActionStates(){
  syncDiceSize();
  const inspecting=window.TabulaDiceTable?.inspectionActive()===true;
  if(document.body.classList.contains('tabula-dice-mode'))newReading.disabled=inspecting||!window.TabulaDiceTable?.isReady()||window.TabulaDiceTable.busy();
  proxyButtons.forEach((btn,i)=>{btn.disabled=inspecting||sourceButtons[i].disabled});
  document.getElementById('diceQuickSettings').disabled=inspecting;
  changeSet.disabled=inspecting;
  document.getElementById('dice-force').disabled=inspecting;
  const mixing=sourceButtons[1].getAttribute('aria-pressed')==='true';
  document.getElementById('diceQuickMixLabel').textContent='混ぜる';
  proxyButtons[1].setAttribute('aria-pressed',String(mixing));
 }
 sourceButtons.forEach(button=>new MutationObserver(syncActionStates).observe(button,{attributes:true,attributeFilter:['disabled','aria-pressed']}));
 proxyButtons.forEach((button,i)=>{
  if(i!==1)button.addEventListener('click',()=>sourceButtons[i].click());
 });
 syncActionStates();
 const settingsButton=document.getElementById('diceQuickSettings');
 settingsButton.addEventListener('click',async()=>{
  const token=activationToken;
  try{
   await loadEngine();
   if(token!==activationToken||!document.body.classList.contains('tabula-dice-mode')||!window.TabulaDiceTable?.isReady()||window.TabulaDiceTable.busy()||settingsDialog.open)return;
   document.getElementById('diceFixedSetNote').hidden=diceSelect.value==='normal';
   settingsDialog.showModal();
  }catch{}
 });
 let cardResultsOpen=false;
 const resultsButton=document.getElementById('diceQuickResults');
 function setDiceResultsOpen(open){
  cardResults.hidden=!open;
  resultToggle.setAttribute('aria-expanded',String(open));
  resultToggle.textContent=open?'結果を閉じる ▴':'結果を表示 ▾';
  resultsButton.setAttribute('aria-pressed',String(open));
 }
 function toggleDiceResults(){setDiceResultsOpen(cardResults.hidden)}
 resultsButton.addEventListener('click',toggleDiceResults);
 resultToggle.addEventListener('click',event=>{
  if(!document.body.classList.contains('tabula-dice-mode'))return;
  event.preventDefault();event.stopImmediatePropagation();toggleDiceResults();
 },true);
 const felt=document.getElementById('dice-felt');
 for(const type of ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','wheel']){
  felt.addEventListener(type,event=>event.stopPropagation());
 }
 function loadEngine(){
  if(!loadPromise)loadPromise=import('./dice-table-engine.js?v=0876').catch(err=>{
   loadPromise=null;
   document.getElementById('dice-status').textContent='ダイスの読み込みに失敗しました：'+err.message;
   throw err;
  });
  return loadPromise;
 }
 const inspector=document.getElementById('inspectCards');
 const cardInspectorTitle=inspector?.title;
 if(inspector)new MutationObserver(syncActionStates).observe(inspector,{attributes:true,attributeFilter:['aria-pressed']});
 inspector?.addEventListener('click',()=>{
  if(window.TabulaDiceTable?.inspectionActive())setDiceResultsOpen(true);
 });
 function configureInspector(dice){
  if(!inspector)return;
  window.TabulaDiceTable?.setInspection(false);
  inspector.disabled=dice;
  inspector.title=dice?'虫眼鏡を押してから、卓上のダイスか結果欄の出目を選びます。':cardInspectorTitle;
  inspector.setAttribute('aria-label',dice?'ダイスの出目を見る':'カードを見る');
  inspector.dataset.toolLabel=dice?'ダイスの出目を見る':'カードを見る';
 }
 function switchToCard(id){
  activationToken++;
  if(document.body.classList.contains('tabula-dice-mode'))configureInspector(false);
  if(document.body.classList.contains('tabula-dice-mode'))newReading.disabled=false;
  const wasDice=document.body.classList.contains('tabula-dice-mode');
  document.body.classList.remove('tabula-dice-mode');workspace.hidden=true;
  if(wasDice){configureSizeControls(false);window.dispatchEvent(new Event('tabula:card-size'));}
  cardActions.hidden=false;diceActions.hidden=true;
  setCardControlsInactive(false);
  configureCasting(false);
  changeSet.hidden=true;
  resultsButton.setAttribute('aria-pressed','false');
  cardResults.hidden=!cardResultsOpen;
  resultToggle.setAttribute('aria-expanded',String(cardResultsOpen));
  resultToggle.textContent=cardResultsOpen?'結果を閉じる ▴':'結果を表示 ▾';
  if(id&&source.value!==id&&[...source.options].some(o=>o.value===id)){
   source.value=id;source.dispatchEvent(new Event('change',{bubbles:true}));
  }
  updateToolbarTool('card:'+source.value);
  requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 function switchToDice(id,snapshot=null){
  const token=++activationToken;
  if(!document.body.classList.contains('tabula-dice-mode'))cardResultsOpen=!cardResults.hidden;
  document.body.classList.add('tabula-dice-mode');workspace.hidden=true;
  configureSizeControls(true);
  configureInspector(true);
  cardActions.hidden=true;diceActions.hidden=false;
  setCardControlsInactive(true);
  configureCasting(true);
  syncActionStates();
  changeSet.hidden=false;
  const placementTools=document.getElementById('placementToolsContent');
  if(placementTools){placementTools.hidden=true;placementTools.style.display='none';}
  // Dice outcomes are primary information: open immediately on entering
  // a dice table; the five-button RESULTS action still toggles the panel.
  setDiceResultsOpen(true);
  section.classList.remove('is-collapsed');
  const toggle=section.querySelector('.section-toggle');
  if(toggle)toggle.setAttribute('aria-expanded','true');
  diceSelect.value=id;
  updateToolbarTool('dice:'+id);
  if(!window.TabulaDiceTable?.isReady()){
   document.getElementById('dice-status').textContent='物理エンジンを読み込み中…';
  }
  loadEngine().then(()=>{
   if(token!==activationToken||!document.body.classList.contains('tabula-dice-mode'))return;
   window.TabulaDiceTable?.restore(snapshot,id);
   requestAnimationFrame(()=>window.TabulaDiceTable?.resize());
   syncActionStates();
  }).catch(()=>{});
 }
 function applyCurrentTable(detail){
  const current=detail||window.TabulaTableTools?.context?.();
  if(!current)return;
  if(settingsDialog.open)settingsDialog.close();
  if(current.id==='lot:draw'){switchToCard(null);picker.value='lot';window.TabulaLotWorkspace.activate();if(toolbarToolName)toolbarToolName.textContent='籤';TabulaToolCapabilities.apply(current.id);return;}
  window.TabulaLotWorkspace.deactivate();
  picker.value=current.id.startsWith('dice:')?'dice':'card';
  if(current.id.startsWith('dice:'))switchToDice(current.id.slice(5),current.dice);
  else switchToCard(current.id.slice(5));
  TabulaToolCapabilities.apply(current.id);
 }
 picker.addEventListener('change',()=>{
  const selected=picker.value;
  const bridge=window.TabulaTableTools;
  const previous=bridge?.context()?.id||'card:'+source.value;
  if(selected==='lot'){if(!bridge?.switchTool('lot:draw'))picker.value=previous.startsWith('dice:')?'dice':'card';return;}
  if(previous==='lot:draw'){if(!window.TabulaLotWorkspace.leave()) {picker.value='lot';return;}const underlying=window.TabulaLotWorkspace.previous();if(!bridge.switchTool(underlying)){picker.value='lot';return;}if(selected==='card'&&underlying.startsWith('card:'))return;}
  if(selected==='dice'){
   picker.value=previous.startsWith('dice:')?'dice':'card';
   openSetDialog();return;
  }
  if(!bridge?.switchTool('card:'+(source.value||'builtin'))){
   picker.value=previous.startsWith('dice:')?'dice':'card';
   return;
  }
  // The table model emits tabula:tool-context after the transition.
 });
 window.addEventListener('tabula:tool-context',event=>applyCurrentTable(event.detail));
 source.addEventListener('change',()=>{
  if(!document.body.classList.contains('tabula-dice-mode')&&!document.body.classList.contains('tabula-lot-mode')){
   window.TabulaTableTools?.updateCard(source.value);
   picker.value='card';
  }
 });
 window.addEventListener('resize',()=>{
  if(document.body.classList.contains('tabula-dice-mode'))window.TabulaDiceTable?.resize();
 });
 window.TabulaLotWorkspace.restoreActive();
 applyCurrentTable();
 if(window.TabulaTableTools)document.documentElement.setAttribute('data-table-tools-ready','');
})();
