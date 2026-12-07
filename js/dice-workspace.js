/* TABULA v0.725 — shared table tool-specific actions. */
(()=>{'use strict';
 const picker=document.getElementById('instrumentItem');
 const source=document.getElementById('deckLibrarySelect');
 const section=document.getElementById('instrumentChoiceSection');
 const workspace=document.getElementById('diceWorkspace');
 if(!picker||!source||!section||!workspace)return;
 let loadPromise=null,activationToken=0,appliedToken=-1;
 const isContextReady=()=>appliedToken===activationToken&&window.TabulaDiceTable?.isReady()===true&&document.body.classList.contains('tabula-dice-mode');
 const diceSelect=document.getElementById('dice-preset');
 const settingsDialog=document.getElementById('diceSettingsDialog');
 const setDialog=document.getElementById('diceSetDialog');
 const changeSet=document.getElementById('diceChangeSet');
 const setChoices=document.getElementById('diceSetChoices');
 const draftPanel=document.getElementById('diceSetDraft');
 const draftRows=document.getElementById('diceDraftRows');
 const draftResultMode=document.getElementById('diceDraftResultMode');
 const draftCornerMode=document.getElementById('diceDraftCornerMode');
 const presetName=document.getElementById('dicePresetName');
 const message=document.getElementById('diceSetMessage');
 const PRESET_STORAGE='tabula_normal_dice_presets_v1';
 let draft=[],chooseFor=null,draftRequest=0,onChoose=null;
 const normalDie=(color='#c7b48d')=>({sides:6,color,surface:'standard',faceStyle:'ring-pips'});
 const cloneDice=dice=>structuredClone(dice);
 const builtInSets=[
  {name:'1ダイス',description:'6面ダイス× 1',mode:'normal',dice:[normalDie()]},
  {name:'2ダイス',description:'色違いの6面ダイス× 2',mode:'normal',dice:[normalDie('#c7b48d'),normalDie('#a0252b')]},
  {name:'アルケミーダイス',description:'6面ダイス× 3（黒曜石・象牙・磨き金）',mode:'normal',dice:[
   {color:'#24252b',surface:'obsidian'},
   {color:'#a0252b',surface:'ivory'},
   {color:'#ebbe67',surface:'gold'}
  ].map(die=>({...normalDie(die.color),...die,faceStyle:'ring-numerals'}))},
  {name:'蓄光ダイス',darkRoom:true,description:'青緑に光る6面ダイス× 3',mode:'normal',dice:Array.from({length:3},()=>({...normalDie(),surface:'glow',faceStyle:'pips'}))},
  {name:'プラトンダイス',description:'五つの無刻印の正多面体 · 位置関係を読む',mode:'platonic'},
  {name:'暦占ダイス',description:'6個で月日と時刻を占う · TABULAオリジナル',mode:'calendar'},
  {name:'アストロダイス',description:'12面体× 3（天体、十二宮、ハウス）',mode:'astro'},
  {name:'易占ダイス',description:'8面× 2、6面× 1（上卦、下卦、動爻）',mode:'iching'}
 ];
 function displayName(snapshot,mode=snapshot?.mode){
  if(mode!=='normal')return builtInSets.find(s=>s.mode===mode)?.name||'ダイス';
  if(!snapshot?.settings?.length)return 'ダイス';
  const normalize=dice=>JSON.stringify(dice.map(window.TabulaStorage.restoreNormalDie));
  const signature=normalize(snapshot.settings);
  const matches=[...builtInSets.filter(s=>s.mode==='normal'),...savedSets()].filter(s=>normalize(s.dice)===signature&&!!s.darkRoom===!!snapshot.darkRoom&&(s.resultMode||'latest')===(snapshot.resultMode||'latest')&&window.TabulaStorage.diceCornerMode(s.cornerMode)===window.TabulaStorage.diceCornerMode(snapshot.cornerMode));
  return matches.length===1?matches[0].name:'ダイス';
 }
 const commonDiceMetadata=()=>window.TabulaInstrumentData;
 let draftMetadata={};let draftMetadataForm=null;
 function validPreset(set){return (set=>typeof set?.name==='string'&&window.TabulaStorage.validDiceCornerMode(set.cornerMode)&&Array.isArray(set.dice)&&set.dice.length>=1&&set.dice.length<=8&&set.dice.every(d=>window.TabulaStorage.validDiceSetting(d,'sum')&&window.TabulaStorage.diceSurfaces.includes(d.surface)))(set)}
 function savedSets(){
  try {
   const sets=JSON.parse(localStorage.getItem(PRESET_STORAGE));
   if(!Array.isArray(sets))return [];const valid=sets.filter(validPreset);let changed=false;const seen=new Set();for(const v of valid){if(typeof v.id!=='string'||!v.id||seen.has(v.id)){v.id=window.TabulaContentIdentity.uuid();changed=true}seen.add(v.id)}if(changed)localStorage.setItem(PRESET_STORAGE,JSON.stringify(sets));return valid;
  }catch{return []}
 }
 function setMessage(text){
  message.textContent=text;message.hidden=!text;
 }
 function applySet(mode,dice,resultMode,darkRoom=false,metadata={},cornerMode=metadata.cornerMode){
  const bridge=window.TabulaTableTools,current=bridge?.context();
  if(!chooseFor||current?.tableId!==chooseFor.tableId||current?.id!==chooseFor.id)return;
  const size=!onChoose?current.dice?.scale:undefined;
  const intrinsicSize=!onChoose?current.dice?.intrinsicScale:undefined;
  const snapshot=dice||size?{schema:1,mode,settings:dice?cloneDice(dice):[],resultMode,...(cornerMode!==undefined?{cornerMode}:{}),darkRoom,metadata:commonDiceMetadata()?.setMetadata(metadata)||{},force:current.dice?.force,scale:size,intrinsicScale:intrinsicSize}:null;
  const accepted=onChoose?onChoose('dice:'+mode,snapshot):bridge.switchTool('dice:'+mode,{replaceDice:true,snapshot});
  if(accepted)setDialog.close();
  else setMessage('セットを変更できませんでした。');
 }
 function addChoice(name,description,choose,className='',parent=setChoices){
  const button=document.createElement('button');button.type='button';button.className=className;
  const title=document.createElement('strong');title.textContent=name;
  const detail=document.createElement('small');detail.textContent=description;
  button.append(title,detail);button.addEventListener('click',choose);parent.append(button);return button;
 }
 function renderSetChoices(){
  setChoices.replaceChildren();
  const bridge=window.TabulaTableTools,ctx=bridge?.context(),saved=ctx?.dice;
  if(!onChoose&&ctx?.tableId==='main'&&ctx.id.startsWith('card:')&&saved?.schema===1&&document.body.classList.contains('tabula-shared-surface')){
   addChoice('卓上のダイスを使用','現在の位置・出目・設定を維持して操作を切り替える',()=>{
    if(bridge.context().id!==chooseFor?.id||bridge.context().tableId!==chooseFor?.tableId)return;
    if(bridge.switchTool('dice:'+saved.mode))setDialog.close();
   });
  }
  for(const set of builtInSets)addChoice(set.name,set.description,()=>applySet(set.mode,set.dice,undefined,set.darkRoom));
  for(const set of savedSets()){
   const row=document.createElement('div');row.className='dice-saved-set-row';
   row.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:stretch;grid-column:1/-1';
   const choice=addChoice(set.name,set.dice.map(die=>'D'+die.sides).join('・'),()=>applySet('normal',set.dice,set.resultMode,set.darkRoom,set),'',row);
   choice.style.minWidth='0';
   const remove=document.createElement('button');remove.type='button';remove.textContent='削除';remove.title='「'+set.name+'」を削除';remove.setAttribute('aria-label',remove.title);
   remove.addEventListener('click',()=>{
    if(!window.confirm('「'+set.name+'」を削除しますか？'))return;
    try{localStorage.setItem(PRESET_STORAGE,JSON.stringify(savedSets().filter(item=>item.id!==set.id)));}
    catch{setMessage('プリセットを削除できませんでした。');return}
    renderSetChoices();setMessage('「'+set.name+'」を削除しました。');
   });
   row.append(remove);setChoices.append(row);
  }
 }
 let managementReturn=null,editingId=null,draftDarkRoom=false;
 const editorDialog=document.getElementById('diceEditorDialog'),draftHome=draftPanel.parentElement,draftAnchor=document.getElementById('diceSetChoices');
 async function openDraft(source=null,copy=false){
  const dialog=managementReturn?editorDialog:setDialog;
  editingId=source&&!copy?source.id:null;draftDarkRoom=source?.darkRoom===true;
  const request=++draftRequest;
  try{
   await loadEngine();
   if(!dialog.open||request!==draftRequest)return;
   {
    const engine=window.TabulaDiceTable;
    draft=source?cloneDice(source.dice):[engine.defaultNormalDie()];
    draftResultMode.value=source?.resultMode||'latest';draftCornerMode.value=window.TabulaStorage.diceCornerMode(source?.cornerMode);
    presetName.value=source?(copy?(source.name.slice(0,35)+'（複製）'):source.name):'';draftMetadata={...(commonDiceMetadata()?.setMetadata(source||{})||{}),alternateExtraction:false};setMessage('');
    engine.editNormalDraft(draftRows,draft);
    draftPanel.hidden=false;
    if(!draftMetadataForm&&commonDiceMetadata()){const details=document.createElement('details'),summary=document.createElement('summary'),host=document.createElement('div');summary.textContent='共通情報項目';details.append(summary,host);presetName.closest('label')?.after(details);if(!details.isConnected)presetName.after(details);draftMetadataForm=commonDiceMetadata().metadataEditor(host,()=>draftMetadata,()=>{},['alternateExtraction']);}
    draftMetadataForm?.refresh();
   }
   const heading=document.getElementById('diceSetDraftTitle');
   if(managementReturn){const nameLabel=presetName.closest('label'),details=nameLabel?.nextElementSibling;if(nameLabel){draftPanel.prepend(nameLabel);if(details?.tagName==='DETAILS')nameLabel.after(details)}heading.hidden=true;presetName.focus({preventScroll:true});return}
   heading.focus({preventScroll:true});
   const top=dialog.scrollTop+heading.getBoundingClientRect().top-dialog.getBoundingClientRect().top-18;
   const behavior=window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
   dialog.scrollTo({top,behavior});
  }catch{if(dialog.open&&request===draftRequest)setMessage('ダイスの設定を読み込めませんでした。')}
 }
 function openSetDialog(callback=null){
  if(setDialog.open||window.TabulaDiceTable?.busy())return;
  draftRequest++;
  chooseFor=window.TabulaTableTools?.context();onChoose=callback;
  if(!chooseFor)return;
  draftPanel.hidden=true;presetName.value='';draftMetadata={};draftMetadataForm?.refresh();setMessage('');
  renderSetChoices();setDialog.showModal();
 }
 setDialog.addEventListener('close',()=>{if(!setDialog.open){chooseFor=null;onChoose=null;draftRequest++;}});
 document.getElementById('diceNewSet').addEventListener('click',()=>openDraft());
 changeSet.addEventListener('click',()=>openSetDialog());
 window.addEventListener('tabula:choose-dice-set',event=>openSetDialog(event.detail));
 document.getElementById('diceUseDraft').addEventListener('click',()=>applySet('normal',draft,draftResultMode.value,draftDarkRoom,draftMetadata,draftCornerMode.value));
 function savePreset(name,dice,resultMode,darkRoom,metadata,targetId=null,cornerMode=undefined){
  name=name.trim();
  if(!name)return 'プリセット名を入力してください。';
  if(name.length>40)return 'プリセット名は40文字以内にしてください。';
  const sets=savedSets();
  if(builtInSets.some(set=>set.name===name))return '標準プリセットは上書きできません。別の名前を入力してください。';
  const existing=sets.findIndex(set=>targetId?set.id===targetId:set.name===name);
  if(targetId&&sets.some(v=>v.id!==targetId&&v.name===name))return '同じ名前のプリセットが存在します。';
  const record={id:sets[existing]?.id||window.TabulaContentIdentity.uuid(),name,dice:cloneDice(dice),resultMode,...(cornerMode!==undefined?{cornerMode}:{}),darkRoom:darkRoom===true,...(commonDiceMetadata()?.setMetadata(metadata)||{})};
  if(!validPreset(record))return 'ダイスの設定が不正です。';
  if(existing>=0&&!targetId&&!window.confirm('「'+name+'」を上書きしますか？'))return '保存をキャンセルしました。';
  if(existing>=0)sets[existing]=record;else sets.push(record);
  try{localStorage.setItem(PRESET_STORAGE,JSON.stringify(sets));}
  catch{return 'プリセットを保存できませんでした。'}
  return '';
 }
 document.getElementById('diceSavePreset').addEventListener('click',()=>{
  const name=presetName.value.trim(),error=savePreset(name,draft,draftResultMode.value,draftDarkRoom,draftMetadata,editingId,draftCornerMode.value);
  if(error){setMessage(error);presetName.focus();return}
  if(managementReturn){editorDialog.close();return}renderSetChoices();setMessage('「'+name+'」を保存しました。');
 });
 const activeName=document.getElementById('diceActivePresetName'),activeMessage=document.getElementById('diceActivePresetMessage'),activeSave=document.getElementById('diceSaveActivePreset');
 activeSave.addEventListener('click',()=>{
  const snapshot=window.TabulaDiceTable?.snapshot();
  if(!isContextReady()||window.TabulaDiceTable?.busy()||snapshot?.mode!=='normal')return;
  const name=activeName.value.trim(),error=savePreset(name,snapshot.settings,snapshot.resultMode,snapshot.darkRoom,snapshot.metadata,null,snapshot.cornerMode);
  activeMessage.textContent=error||'「'+name+'」を保存しました。';
  if(error)activeName.focus();else activeName.value='';
 });
 document.getElementById('diceChooseOtherSet').addEventListener('click',()=>{
  settingsDialog.close();openSetDialog();
 });
 const cardActions=document.querySelector('.table-shortcuts:not(.dice-quick-actions)');
 const diceActions=document.getElementById('diceQuickActions');
 const cardResults=document.getElementById('liveResults');

 const toolbarToolName=document.getElementById('toolbarDeckName');
 function updateToolbarTool(id){
  if(!toolbarToolName)return;
  const names={'dice:normal':'ダイス','dice:astro':'アストロダイス','dice:iching':'易占ダイス','dice:calendar':'暦占ダイス','dice:platonic':'プラトンダイス'};
  const label=id.startsWith('dice:')?displayName(window.TabulaTableTools?.context()?.dice,id.slice(5)):names[id]||source.selectedOptions[0]?.textContent||'カード';
  toolbarToolName.textContent=label.replace(/（.*?枚）/g,'').trim();
  const button=document.getElementById('toolbarDeckButton');if(button)button.title='使用する道具：'+label;
 }
 // Leave card-only functions in their usual positions, but prevent editing
 // the preserved card session while the user is working with dice.
 const cardOnlyControls=[
  ...['spreadQuickSelect','spreadInfoButton','cardGalleryOpen','quickPositions','quickReturn','quickCollect','quickFaceDown','quickRevealAll','presetSnapToggle'].map(id=>document.getElementById(id)).filter(Boolean)
 ];
 const spreadSelect=document.getElementById('spreadQuickSelect'),spreadInfo=document.getElementById('spreadInfoButton');
 const spreadCaption=spreadSelect.parentElement.querySelector('span');
 const castingSelect=document.createElement('select');castingSelect.id='castingQuickSelect';castingSelect.setAttribute('aria-label','投擲法を選択');castingSelect.hidden=true;
 const castingInfo=document.createElement('button');castingInfo.type='button';castingInfo.id='castingInfoButton';castingInfo.textContent='ⓘ';castingInfo.title='占法の解説';castingInfo.setAttribute('aria-label','占法の解説');castingInfo.hidden=true;
 const castingSide=document.createElement('div');castingSide.className='casting-side';castingSide.hidden=true;
 const sideLabel=document.createElement('label');sideLabel.className='field';sideLabel.textContent='投擲法';
 const sideSelect=document.createElement('select');sideSelect.setAttribute('aria-label','投擲法を選択');sideLabel.append(sideSelect);
 const sideInfo=document.createElement('button');sideInfo.type='button';sideInfo.textContent='占法の解説';castingSide.append(sideLabel,sideInfo);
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
 const engineState=()=>isContextReady()?window.TabulaDiceTable?.actionState?.()||{}:{};
 const diceActionsBindings=['collect','mix','roll'].map((key,i)=>TabulaToolActions.bind(document.getElementById(['diceQuickCollect','diceQuickMix','diceQuickRoll'][i]),{enabled:()=>!!engineState()[key],...(key==='mix'?{pressed:()=>engineState().mixing}:{run:()=>window.TabulaDiceTable?.[key]?.()})}));
 const newReading=document.getElementById('newSessionStandalone');
 const sizeUI=window.TabulaToolSize;
 function configureSizeControls(dice){sizeUI.caption(dice?'ダイス':'札',dice?['ダイスそのものの大きさを調整','ダイスサイズ倍率','ダイスサイズを小さくする','ダイスサイズを大きくする','ダイスを標準サイズに戻す']:null);}
 function syncDiceSize(){
  if(!document.body.classList.contains('tabula-dice-mode'))return;
  const engine=window.TabulaDiceTable;
  const ready=isContextReady()&&engine.getMode()===diceSelect.value;
  const blocked=!ready||engine.busy()||engine.inspectionActive();
  const shared=window.TabulaTableTools?.sharedInventory?.();
  const tableScale=shared?window.TabulaTableTools.diceTableScale():null;
  const size=ready?(tableScale===null?engine.sizePercent():Math.round(tableScale*100)):null;
  const limits=tableScale===null?engine?.sizeLimits:{min:80,max:230,standard:100};
  if(shared)sizeUI.caption('卓',['卓上の占具の大きさを調整','卓上サイズ倍率','卓上の占具を小さくする','卓上の占具を大きくする','卓上の占具を標準サイズに戻す']);
  sizeUI.paint({percent:size,blocked,minReached:ready&&size<=limits.min,maxReached:ready&&size>=limits.max,resetReached:ready&&size===limits.standard});
 }
 window.addEventListener('tabula:dice-size',syncDiceSize);
 function syncActionStates(){
  syncDiceSize();
  window.TabulaTableTools?.refreshUndo();
  const inspecting=window.TabulaDiceTable?.inspectionActive()===true;
  if(document.body.classList.contains('tabula-dice-mode'))newReading.disabled=inspecting||!isContextReady()||window.TabulaDiceTable.busy();
  diceActionsBindings.forEach(binding=>binding.sync());
  document.getElementById('diceQuickSettings').disabled=inspecting;
  changeSet.disabled=inspecting;
  document.getElementById('dice-force').disabled=inspecting;
  document.getElementById('diceQuickMixLabel').textContent='混ぜる';
 }
 window.addEventListener('tabula:dice-actions',syncActionStates);
 syncActionStates();
 const settingsButton=document.getElementById('diceQuickSettings');
 const nativeSettings=TabulaToolSettings.nativeDialog(settingsDialog);
 TabulaToolSettings.register('dice',{...nativeSettings,async open(origin,current){
  const token=activationToken;
  try{
   await loadEngine();
   if(!current()||token!==activationToken||!document.body.classList.contains('tabula-dice-mode')||!window.TabulaDiceTable?.isReady()||window.TabulaDiceTable.busy())return false;
   if(settingsDialog.open)return true;
   document.getElementById('diceFixedSetNote').hidden=diceSelect.value==='normal';
   document.getElementById('diceActivePresetControls').hidden=diceSelect.value!=='normal';activeName.value='';activeMessage.textContent='';
   return nativeSettings.open();
  }catch{return false}
 }});
 settingsButton.addEventListener('click',()=>TabulaToolSettings.open('dice',settingsButton));
 const results=window.TabulaToolResults;
 const resultsButton=document.getElementById('diceQuickResults');
 const parkButton=document.getElementById('diceQuickPark');
 const parkBinding=TabulaToolActions.bind(parkButton,{enabled:()=>!!engineState().park,run:()=>window.TabulaDiceTable?.park?.()});
 function syncParkShortcut(){
  const shared=!!window.TabulaTableTools?.sharedInventory?.();
  parkButton.hidden=!shared;resultsButton.hidden=shared;
  parkBinding.sync();
 }
 window.addEventListener('tabula:dice-actions',syncParkShortcut);
 window.addEventListener('tabula:tool-context',syncParkShortcut);
 syncParkShortcut();

 results.register('dice',{button:resultsButton,autoOpen:true});
 const felt=document.getElementById('dice-felt');
 for(const type of ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','wheel']){
  felt.addEventListener(type,event=>event.stopPropagation());
 }
 function loadEngine(){
  if(!loadPromise)loadPromise=import('./dice-table-engine.js?v=shared2').catch(err=>{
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
  if(window.TabulaDiceTable?.inspectionActive())results.setOpen(true);
 });
 function configureInspector(dice){
  if(!inspector)return;
  window.TabulaDiceTable?.setInspection(false);
  inspector.disabled=dice;
  inspector.title=dice?'虫眼鏡を押してから、卓上のダイスか結果欄の出目を選びます。':cardInspectorTitle;
  inspector.setAttribute('aria-label',dice?'ダイスの出目を見る':'カードを見る');
  inspector.dataset.toolLabel=dice?'ダイスの出目を見る':'カードを見る';
 }
 function leaveDice(){
  activationToken++;appliedToken=-1;
  window.TabulaDiceTable?.cancelPendingRestore?.();
  window.TabulaDiceTable?.setInspection(false);
  if(document.body.classList.contains('tabula-dice-mode'))configureInspector(false);
  if(document.body.classList.contains('tabula-dice-mode'))newReading.disabled=false;
  const wasDice=document.body.classList.contains('tabula-dice-mode');
  document.body.classList.remove('tabula-dice-mode');workspace.hidden=true;
  if(wasDice){configureSizeControls(false);window.dispatchEvent(new Event('tabula:card-size'));}
  cardActions.hidden=false;diceActions.hidden=true;
  setCardControlsInactive(false);
  configureCasting(false);
  changeSet.hidden=true;
  results.leave('dice');
  requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 function switchToDice(id,snapshot=null){
  const token=++activationToken;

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
  // Use the common results disclosure; initially show dice outcomes.
  results.enter('dice');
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
   appliedToken=token;
   requestAnimationFrame(()=>{if(token===activationToken)window.TabulaDiceTable?.resize()});
   syncActionStates();
  }).catch(()=>{if(token===activationToken&&document.body.classList.contains('tabula-dice-mode'))syncActionStates()});
 }
 function showPassiveDice(snapshot){
  if(!snapshot?.poses?.some(p=>p.visible))return;
  const token=activationToken;
  loadEngine().then(()=>{
   if(token!==activationToken||!document.body.classList.contains('tabula-shared-dice-present')||document.body.classList.contains('tabula-dice-mode'))return;
   const engine=window.TabulaDiceTable;
   if(engine&&JSON.stringify(engine.snapshot())!==JSON.stringify(snapshot))engine.restorePassive(snapshot,snapshot.mode);
   engine?.resize();
  }).catch(error=>console.warn('Passive dice presentation:',error));
 }
 function managePreset(id,copy,done){
  if(editorDialog.open||setDialog.open)return;
  const source=id?savedSets().find(v=>v.id===id):null;if(id&&!source)return;
  managementReturn=done;editorDialog.insertBefore(draftPanel,editorDialog.querySelector('form'));editorDialog.insertBefore(message,editorDialog.querySelector('form'));document.getElementById('diceUseDraft').hidden=true;document.getElementById('diceSavePreset').textContent='保存';editorDialog.showModal();openDraft(source,copy);
 }
 editorDialog.addEventListener('close',()=>{draftRequest++;draftPanel.hidden=true;const nameLabel=presetName.closest('label'),details=nameLabel?.nextElementSibling,actions=document.getElementById('diceSavePreset').parentElement;if(nameLabel){actions.prepend(nameLabel);if(details?.tagName==='DETAILS')nameLabel.after(details)}document.getElementById('diceSetDraftTitle').hidden=false;draftHome.insertBefore(draftPanel,draftAnchor);draftHome.insertBefore(message,draftAnchor);document.getElementById('diceUseDraft').hidden=false;document.getElementById('diceSavePreset').textContent='プリセットに保存';const done=managementReturn;managementReturn=null;editingId=null;done?.()});
 window.TabulaDiceWorkspace=Object.freeze({displayName,managePreset,validPreset,listPresets:savedSets,editPreset(id,copy=false){const source=savedSets().find(v=>v.id===id);if(!source)return;openSetDialog();if(setDialog.open)openDraft(source,copy)},importPreset(record){if(!validPreset(record))throw Error('ダイス設定が不正です。');const name=record.name.trim();if(!name||name.length>40)throw Error('プリセット名は1〜40文字にしてください。');const sets=savedSets(),id=typeof record.id==='string'&&record.id.trim()?record.id:window.TabulaContentIdentity.uuid();if(sets.some(v=>v.id===id))throw Error('同じダイスセットIDが登録済みです。');if(builtInSets.some(v=>v.name===name)||sets.some(v=>v.name===name))throw Error('同じ名前のプリセットが登録済みです。');const clean={id,name,dice:cloneDice(record.dice),resultMode:record.resultMode,...(record.cornerMode!==undefined?{cornerMode:record.cornerMode}:{}),darkRoom:record.darkRoom===true,...(commonDiceMetadata()?.setMetadata(record)||{})};if(!validPreset(clean))throw Error('ダイス設定が不正です。');localStorage.setItem(PRESET_STORAGE,JSON.stringify([...sets,clean]))},deletePreset(id){const sets=savedSets(),v=sets.find(x=>x.id===id);if(!v||!confirm('「'+v.name+'」を削除しますか？'))return false;localStorage.setItem(PRESET_STORAGE,JSON.stringify(sets.filter(x=>x.id!==id)));return true},isContextReady,showPassiveDice,leave:leaveDice,showDice:switchToDice,chooseSet:openSetDialog,closeSettings:()=>{if(settingsDialog.open)settingsDialog.close()}});
 window.addEventListener('resize',()=>{
  if(document.body.classList.contains('tabula-dice-mode')||document.body.classList.contains('tabula-shared-dice-present'))window.TabulaDiceTable?.resize();
 });

})();
