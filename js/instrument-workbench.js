/* First instrument-set workbench. This modal does not change the active tabletop. */
(function(root){'use strict';
function mount({open,close,creator,download,status,editDeck,manageCards,manageDice,deleteDeck,exportDeck,importDeck,refreshCatalogue=()=>{}}){
 const S=root.TabulaInstrumentStore,D=root.TabulaInstrumentData,I=root.TabulaContentIdentity;
 const $=id=>document.getElementById(id);
 let selected=null,filter='all';
 const button=document.createElement('button');button.type='button';button.textContent='占具の編集・管理';button.className='instrument-manager-open';$('instrumentPicker').append(button);
 const get=()=>S.read(localStorage);
 const standard=()=>S.standardSets();
 const allSets=()=>[...standard(),...get()];
 const isStandard=v=>standard().some(x=>I.key(x.identity)===I.key(v.identity));
 function home(){
  open('<h2>占具管理室</h2><p class="mini">INSTRUMENTARIUM</p><div class="instrument-manager-actions" id="instFilters"></div><div class="stack" id="instCatalogue"></div><div class="instrument-manager-actions"><button id="instNew">新規作成</button><button id="instImport">占具の読み込み</button><button id="instDice">ダイス設定</button></div><input id="instFile" type="file" accept=".json,application/json" hidden>');
  const host=$('instCatalogue');
  function button(label,action,disabled=false){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;b.onclick=action;return b}
  function paint(){
   $('instFilters').replaceChildren(...[['all','すべて'],['card','カード'],['dice','ダイス'],['lot','籤']].map(([id,label])=>{const b=button(label,()=>{filter=id;paint()});b.setAttribute('aria-pressed',String(filter===id));return b}));
   host.replaceChildren();
   const rows=D.catalogues().filter(v=>v.presentation!=='rune'&&(filter==='all'||v.presentation===filter));
   for(const c of rows){
    const row=document.createElement('section');row.className='instrument-catalogue-row';
    const info=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('p');title.textContent=c.name.replace(/（\d+枚）$/,'');meta.className='mini';meta.textContent=c.items.length+(c.presentation==='lot'?'本':c.presentation==='rune'?'個':'枚')+' · '+({card:'カード',lot:'籤',rune:'ルーン'}[c.presentation]||c.presentation);info.append(title,meta);row.append(info);
    const actions=document.createElement('div');actions.className='instrument-manager-actions';
    if(c.kind==='deck'){const standard=['builtin','simple','playing-cards','lenormand'].includes(c.id)||!/^deck_|^blueprint_/.test(c.id);actions.append(button('編集',()=>editDeck(c.id,false),standard),button('複製',()=>editDeck(c.id,true)),button('書き出し',()=>exportDeck(c.id)),button('削除',()=>{if(deleteDeck(c.id))home()},standard))}
    else{
     const v=allSets().find(x=>I.key(x.identity)===c.id);if(!v)continue;
     const standard=isStandard(v);
     actions.append(button('編集',()=>edit(v),standard),button('複製',()=>edit({...v,name:v.name+'（複製）'},true)),button('書き出し',()=>download(S.portable(v),'TABULA_instrument.json')),button('削除',()=>{if(confirm('「'+v.name+'」を削除しますか？')){S.write(localStorage,get().filter(x=>I.key(x.identity)!==c.id));refreshCatalogue();home()}},standard));
    }
    row.append(actions);host.append(row);
   }
   const dice=root.TabulaDiceWorkspace;
   if(filter==='all'||filter==='dice')for(const v of dice?.listPresets()||[]){
    const row=document.createElement('section');row.className='instrument-catalogue-row';const info=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('p');title.textContent=v.name;meta.className='mini';meta.textContent=v.dice.length+'個 · ダイス';info.append(title,meta);row.append(info);
    const actions=document.createElement('div');actions.className='instrument-manager-actions';actions.append(button('編集',()=>{close();dice.editPreset(v.id)}),button('複製',()=>{close();dice.editPreset(v.id,true)}),button('書き出し',()=>download({format:'tabula-instrument-set',version:1,kind:'dice',preset:v},'TABULA_DICE_'+v.name.replace(/[^\p{L}\p{N}_-]/gu,'_')+'.json')),button('削除',()=>{if(dice.deletePreset(v.id))home()}));row.append(actions);host.append(row);
   }
   if(!host.children.length)host.textContent='登録された占具はありません。';
  }
  $('instNew').onclick=()=>{open('<h2>新しい占具</h2><div class="stack" id="instNewChoices"></div>');const choices=$('instNewChoices');for(const c of D.catalogues().filter(v=>v.kind==='deck'))choices.append(button(c.name.replace(/（\d+枚）$/,'')+'を元に作成',()=>editDeck(c.id,true)));choices.append(button('ダイスセットを新しく組む',manageDice),button('籤を新規作成',()=>edit(null)),button('戻る',home))};
  $('instDice').onclick=manageDice;$('instImport').onclick=()=>$('instFile').click();
  $('instFile').onchange=async()=>{try{const file=$('instFile').files[0];if(!file)return;const data=JSON.parse(await file.text());if(data.format==='tabula-instrument-set'&&data.version===1){if(data.kind==='card'){importDeck(data);home();return}if(data.kind==='dice'){root.TabulaDiceWorkspace.importPreset(data.preset);home();return}}const v=S.parse(data),key=I.key(v.identity);if(v.type!=='lot')throw Error('現在は籤のセットのみ読み込めます。');if(allSets().some(x=>I.key(x.identity)===key))throw Error('同じ作品IDが登録済みです。');S.write(localStorage,[...get(),v]);refreshCatalogue();home()}catch(e){alert(e.message)}};
  paint();
 }
 function show(){home()}
 function edit(original,copy=false){
  let items=original?original.items.map(x=>({...x})):[{id:I.uuid(),number:1,body:''}];
  open('<h2>占具セット編集</h2><label class="field">名称<input id="instName"></label><label class="field">種類<select id="instType"><option value="lot">籤</option><option value="card">カード</option><option value="dice">ダイス</option></select></label><label class="field">由来・解説<textarea id="instDescription" rows="3"></textarea></label><label class="field">使用方法<textarea id="instInstructions" rows="3"></textarea></label><label class="field">出典<input id="instSource"></label><label class="field">資料注記<textarea id="instNote" rows="3"></textarea></label><details id="instCommonExtra"><summary>共通情報項目</summary><div id="instCommonFields"></div></details><div id="instVessel" class="stack"><label class="field">籤筒の形式<select id="instVesselStyle"><option value="wood">木製・六角</option><option value="lacquer">黒漆・四角</option></select></label><label class="field">社寺・堂号<input id="instVesselName" maxlength="24"></label><label class="field">左側面の接尾語<input id="instVesselSuffix" maxlength="8"></label><label class="field">右側面の銘文<input id="instVesselRight" maxlength="32"></label></div><label class="field">個体<select id="instItem"></select></label><div class="instrument-editor-grid"><div id="instEditPreview" class="instrument-editor-preview"></div><div id="instFields" class="stack"></div></div><div class="instrument-manager-actions"><button id="instAdd">個体を追加</button><button id="instRemove">個体を削除</button><button id="instCancel">キャンセル</button><button class="primary" id="instSave">保存</button></div>');
  $('instName').value=original?.name||'';$('instType').value=original?.type||'lot';$('instSource').value=original?.source||'';for(const k of ['Description','Instructions','Note'])$('inst'+k).value=original?.[k.toLowerCase()]||'';
  const metadataDraft={...D.setMetadata(original||{})};const metadataForm=D.metadataEditor($('instCommonFields'),()=>metadataDraft,()=>{},['description','instructions','source','note']);
  const appearance=S.vesselAppearance(original?.vessel);for(const [k,v] of Object.entries(appearance))$('instVessel'+k[0].toUpperCase()+k.slice(1)).value=v;
  let index=0;
  function paint(){$('instVessel').hidden=false;const item=items[index],select=$('instItem');select.replaceChildren(...items.map((x,i)=>new Option((i+1)+' · '+([x.name||x.number||'未設定',x.fortune].filter(Boolean).join('　')),String(i))));select.value=String(index);const host=$('instFields');host.replaceChildren();const preview=$('instEditPreview');const updatePreview=()=>{preview.replaceChildren(root.TabulaObjectView.paperFace(item))};updatePreview();
   D.itemEditor(host,{record:item,primary:D.visibleFields($('instType').value,item).map(f=>f.id),onChange:(id,value)=>{item[id]=value;updatePreview()}});$('instRemove').disabled=items.length===1;
  }
  $('instItem').onchange=()=>{index=Number($('instItem').value);paint()};$('instType').onchange=paint;
  $('instAdd').onclick=()=>{if(items.length>=400)return;items.push({id:I.uuid(),number:items.length+1,body:''});index=items.length-1;paint()};
  $('instRemove').onclick=()=>{if(items.length>1&&confirm('この個体を削除しますか？')){items.splice(index,1);index=Math.min(index,items.length-1);paint()}};
  $('instCancel').onclick=show;
  $('instSave').onclick=()=>{try{const c=creator(),old=original?.identity;if(old&&!copy&&old.creator.id!==c.id)throw Error('他の制作者のセットは複製して編集してください。');const identity=old&&!copy?I.revise(old,c):I.newIdentity(c,old),v=S.normalize({identity,name:$('instName').value,type:$('instType').value,source:$('instSource').value,description:$('instDescription').value,instructions:$('instInstructions').value,note:$('instNote').value,...metadataForm.read(),vessel:{style:$('instVesselStyle').value,name:$('instVesselName').value,suffix:$('instVesselSuffix').value,right:$('instVesselRight').value},items});selected=I.key(identity);S.write(localStorage,[...get().filter(x=>I.key(x.identity)!==selected),v]);refreshCatalogue();show();status('占具セットを保存しました。')}catch(e){alert(e.message)}};
  paint();
 }
 button.onclick=home;
 const old=$('deckEditCurrent');if(old){old.hidden=true;old.closest('.instrument-management')?.setAttribute('hidden','');}
 return {open:home};
}
root.TabulaInstrumentWorkbench=Object.freeze({mount});
})(globalThis);
