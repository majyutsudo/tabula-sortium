
(()=>{'use strict';let inspectMode=false,tableDetailFocus=null,inspectSelectionMode='single',inspectSelection=[];const $=id=>document.getElementById(id);const {majors,suitDefs,ranks,cards}=TabulaCatalog;const SPREAD_LIBRARY_KEY='tabula_sortium_spread_library_v1';let spreadLibrary=[];const SPREAD_MENU_KEY='tabula_spread_menu_v1';let builtinSpreadMenu=null;
let creatorProfile=null;
function currentCreator(){return creatorProfile||(creatorProfile=TabulaContentIdentity.load(localStorage))}
function loadSpreadLibrary(){
 spreadLibrary=TabulaSpreadStore.read(localStorage,SPREAD_LIBRARY_KEY);
 try{const prepared=TabulaSpreadStore.prepareLibrary(spreadLibrary,[],currentCreator());TabulaSpreadStore.write(localStorage,SPREAD_LIBRARY_KEY,prepared);spreadLibrary=prepared}catch(e){console.warn('Spread identity initialization:',e)}
 refreshCustomPresets();
}
function editCreatorProfile(){
 try{
  const p=currentCreator();
  const name=prompt('制作者ID：'+p.id+'\n制作者名（公開ファイルに記録されます。空欄でも可）',p.name);if(name===null)return;
  const website=prompt('Webサイト（任意・公開ファイルに記録されます）',p.website);if(website===null)return;
  creatorProfile=TabulaContentIdentity.save(localStorage,{...p,name:name.trim(),website:website.trim()});
  try{storeSpreadLibrary()}catch(e){renderSpreadArchive();alert('制作者プロフィールは保存しましたが、既存作品の表示情報を更新できませんでした：'+e.message);return}
  setStatus('制作者情報を保存しました。');
 }catch(e){alert(e.message)}
}
function newLocalSpreadId(){return 'custom_'+TabulaContentIdentity.uuid()}
let archiveTab='mine',archivePackOpen=new Set();
function isMySpread(v){return v.mySpread!==false}
function myArchiveRows(){return spreadLibrary.filter(isMySpread)}
function libraryWorkKey(v){return v.identity?TabulaContentIdentity.key(v.identity):''}
function libraryPackKeys(packs){return new Set(packs.flatMap(p=>p.spreads.map(libraryWorkKey)))}
function libraryProtected(v){
 if(v.librarySingle||v.mySpread===false)return true;
 const key=libraryWorkKey(v);
 return packLibrary().some(p=>p.spreads.some(x=>libraryWorkKey(x)===key));
}
function removeLibraryItems(packs,items){
 const removed=spreadLibrary.filter(v=>!items.some(q=>q.id===v.id));
 if(removed.some(v=>v.id===settings.spread)){alert('現在使用中のスプレッドです。別の展開法に切り替えてから削除してください。');return false}
 try{writePackAndSpreads(packs,items);return true}catch(e){alert('削除できませんでした：'+e.message);return false}
}
function removeLibrarySingle(v){
 if(!confirm('「'+v.name+'」をLIBRARYの単体スプレッドから削除しますか？ MY SPREADSや他のパックにあるものは残ります。'))return;
 const packs=packLibrary(),keys=libraryPackKeys(packs);
 const items=spreadLibrary.flatMap(q=>q.id!==v.id?[q]:isMySpread(q)||keys.has(libraryWorkKey(q))?[{...q,librarySingle:false}]:[]);
 removeLibraryItems(packs,items);
}
function removeLibraryPack(data){
 const mixed=methodPacks().find(p=>TabulaSpreadStore.packKey(p.pack)===TabulaSpreadStore.packKey(data.pack));if(mixed){removeMethodPack(mixed);return}
 if(!confirm('「'+data.pack.name+'」をLIBRARYから削除しますか？ MY SPREADSに追加した作品や他のパックは残ります。'))return;
 const S=TabulaSpreadStore,key=S.packKey(data.pack),packs=packLibrary().filter(p=>S.packKey(p.pack)!==key),remaining=libraryPackKeys(packs),removed=libraryPackKeys([data]);
 const items=spreadLibrary.flatMap(v=>{
  if(removed.has(libraryWorkKey(v))&&!isMySpread(v)&&!v.librarySingle&&!remaining.has(libraryWorkKey(v)))return [];
  return [{...v,packSources:(v.packSources||[]).filter(p=>S.packKey(p)!==key)}];
 });
 if(removeLibraryItems(packs,items))archivePackOpen.delete(key);
}
function setMySpread(v,value){
 const before=spreadLibrary;
 spreadLibrary=spreadLibrary.map(q=>q.id===v.id?{...q,mySpread:value}:q);
 try{storeSpreadLibrary();setStatus(value?'MY SPREADSに追加しました。':'MY SPREADSから外しました。')}catch(e){spreadLibrary=before;alert('保存できません：'+e.message)}
}
function duplicateArchiveSpread(v){
 if(spreadLibrary.length>=TabulaSpreadStore.MAX_LIBRARY){alert('登録上限に達しています。');return null}
 const base=v.name+' のコピー';let name=base,n=2;
 while(spreadLibrary.some(p=>p.name===name))name=base+' '+n++;
 const copy={...JSON.parse(JSON.stringify(v)),id:newLocalSpreadId(),name,identity:TabulaContentIdentity.newIdentity(currentCreator(),v.identity),mySpread:true,librarySingle:false,packSources:[],groups:[],favorite:false};
 spreadLibrary.push(copy);
 try{storeSpreadLibrary();return spreadLibrary.find(q=>q.id===copy.id)}catch(e){spreadLibrary.pop();alert('複製を保存できませんでした。');return null}
}
function editableArchiveSpread(v){
 if(!libraryProtected(v))return v;
 alert('LIBRARYの原本を保持するため、このスプレッドは「複製」してから編集してください。');
 return null;
}
function archiveSearchText(v){
 return [v.name,v.alternate,v.author,v.identity?.creator.name,v.overview,v.method,v.notes,v.source,...v.slots.map(s=>s.name)].filter(Boolean).join(' ').normalize('NFKC').toLocaleLowerCase();
}
function archiveMatches(v,terms,packName=''){
 const hay=archiveSearchText(v)+' '+packName.normalize('NFKC').toLocaleLowerCase();
 return terms.every(t=>hay.includes(t));
}
function openNewArchivePack(){
 if(castingLibrary().some(v=>v.myCasting!==false)){openMethodPackEditor();return}
 const rows=myArchiveRows();if(!rows.length){alert('書き出すスプレッドがありません。');return}
 modal('<h2>パックで書き出し</h2><p class="mini">収録するスプレッドを選択してください。</p><div class="row"><button type="button" id="archivePackAll">全選択</button><button type="button" id="archivePackNone">選択解除</button></div><div id="archivePackSelection" class="stack" style="max-height:35vh;overflow:auto"></div><label class="field">パック名<input id="archiveNewPackName" maxlength="100"></label><button type="button" id="archiveNewPack">書き出す</button>');
 const chosen=new Set(),list=$('archivePackSelection'),checks=[];
 for(const v of rows){
  const label=document.createElement('label'),input=document.createElement('input');label.className='archive-pack-choice';input.type='checkbox';
  input.onchange=()=>{if(input.checked)chosen.add(v.id);else chosen.delete(v.id);syncButton()};
  label.append(input,document.createTextNode(v.name+'（'+v.slots.length+'枚）'));list.append(label);checks.push([v,input]);
 }
 function syncButton(){$('archiveNewPack').textContent=chosen.size+'篇をパックで書き出す';$('archiveNewPack').disabled=!chosen.size}
 function all(value){chosen.clear();for(const [v,input] of checks){input.checked=value;if(value)chosen.add(v.id)}syncButton()}
 $('archivePackAll').onclick=()=>all(true);$('archivePackNone').onclick=()=>all(false);
 $('archiveNewPackName').value='TABULA スプレッド集';syncButton();
 $('archiveNewPack').onclick=()=>{
  try{
   const name=$('archiveNewPackName').value.trim(),items=myArchiveRows().filter(v=>chosen.has(v.id));
   if(!name){alert('パック名を入力してください。');return}
   if(!items.length)return;
   const data=TabulaSpreadStore.newPack(name,currentCreator(),items);
   downloadJSON(data,'TABULA_SPREAD_PACK_'+fileNamePart(name)+'.json');closeModal();setStatus('スプレッドパックを書き出しました。');
  }catch(e){alert('書き出せませんでした：'+e.message)}
 };
}
let archivePackCacheRaw,archivePackCache=[];
function packLibrary(){const raw=localStorage.getItem(TabulaSpreadStore.PACK_LIBRARY_KEY);if(raw!==archivePackCacheRaw){const next=TabulaSpreadStore.readPacks(localStorage);archivePackCache=next;archivePackCacheRaw=raw}return archivePackCache}
function writePackAndSpreads(packs,items){
 const next=TabulaSpreadStore.prepareLibrary(items,TabulaSpreadStore.read(localStorage,SPREAD_LIBRARY_KEY),currentCreator());
 const normalized=TabulaSpreadStore.normalizePackLibrary(packs);
 writeRestoredStorage(new Map([[SPREAD_LIBRARY_KEY,JSON.stringify(next)],[TabulaSpreadStore.PACK_LIBRARY_KEY,JSON.stringify(normalized)]]));
 spreadLibrary=next;refreshCustomPresets();if(!$('spreadArchive').hidden)renderSpreadArchive();
}
function syncSpreadShortcut(){
 const shortcut=$('spreadQuickSelect'),source=$('spread');if(!shortcut||!source)return;
 // Do not rebuild a native select while its popup is being used. Changing
 // its option nodes during a selection can discard the user's choice.
 syncCustomSpreadOptions();
 if(source.value!==settings.spread)source.value=settings.spread;
 const options=[...source.options];
 const stale=shortcut.options.length!==options.length||options.some((option,i)=>{
  const current=shortcut.options[i];
  return current.value!==option.value||current.text!==option.text||current.disabled!==option.disabled;
 });
 if(stale)shortcut.replaceChildren(...options.map(option=>option.cloneNode(true)));
 if(shortcut.value!==settings.spread)shortcut.value=settings.spread;
 if(typeof syncOpenMode==='function')syncOpenMode();
}
function spreadMenuEntries(includeActive=false){
 if(!builtinSpreadMenu)builtinSpreadMenu=[...$('spread').options].filter(o=>o.value!=='__menu_settings'&&!o.dataset.custom).map(o=>({id:o.value,name:o.text}));
 const rows=spreadLibrary.filter(v=>isMySpread(v)||(includeActive&&v.id===settings.spread));
 return [...builtinSpreadMenu,...rows.map(v=>({id:v.id,name:rows.some(q=>q.id!==v.id&&q.name===v.name)?v.name+' — '+(v.identity?.creator?.name||'制作者名なし')+' ['+(v.identity?.id||v.id).slice(-8)+']':v.name,custom:true}))];
}
function normalizeSpreadMenu(v,pinned='free'){
 const clean=a=>Array.isArray(a)?[...new Set(a.filter(x=>typeof x==='string'&&x.length<=180&&x!==pinned&&x!=='__menu_settings'))].slice(0,600):[];
 return {order:clean(v?.order),hidden:clean(v?.hidden)};
}
function readSpreadMenu(){try{return normalizeSpreadMenu(JSON.parse(localStorage.getItem(SPREAD_MENU_KEY)||'{}'))}catch{return normalizeSpreadMenu(null)}}
function orderedSpreadMenu(entries,prefs,pinned='free'){
 const ranks=new Map(prefs.order.map((id,i)=>[id,i]));
 return entries.slice().sort((a,b)=>a.id===pinned?-1:b.id===pinned?1:(ranks.get(a.id)??1e6)-(ranks.get(b.id)??1e6));
}
function syncCustomSpreadOptions(){
 const select=$('spread');if(!select)return;
 const prefs=readSpreadMenu(),entries=orderedSpreadMenu(spreadMenuEntries(true),prefs),eligible=new Set(spreadMenuEntries().map(v=>v.id));
 const rows=entries.filter(v=>v.id==='free'||v.id===settings.spread||(eligible.has(v.id)&&!prefs.hidden.includes(v.id)));
 rows.push({id:'__menu_settings',name:'表示するスプレッドを設定…'});
 const options=[...select.options];
 if(options.length===rows.length&&options.every((o,i)=>o.value===rows[i].id&&o.textContent===rows[i].name))return;
 select.replaceChildren(...rows.map(v=>{const o=new Option(v.name,v.id);if(v.custom)o.dataset.custom='1';return o}));
}
function openMethodMenuSettings({entries,read,key,pinned,title,note,notify,status}){
 const prefs=read();let rows=orderedSpreadMenu(entries(),prefs,pinned).filter(v=>v.id!==pinned).map(v=>({...v,on:!prefs.hidden.includes(v.id)}));
 modal('<h2>'+title+'</h2><p class="note">'+note+'</p><div class="row" style="flex-wrap:wrap"><button type="button" id="spreadMenuAll">全表示</button><button type="button" id="spreadMenuReset">標準に戻す</button></div><div id="spreadMenuRows" class="stack" style="max-height:50vh;overflow:auto"></div><div class="row" style="flex-wrap:wrap"><button type="button" id="spreadMenuCancel">キャンセル</button><button type="button" class="primary" id="spreadMenuSave">保存</button></div>');
 const paint=()=>{
  const root=$('spreadMenuRows');root.replaceChildren();
  rows.forEach((v,i)=>{
   const row=document.createElement('div');row.className='spread-menu-setting-row';
   const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=v.on;check.onchange=()=>{v.on=check.checked};label.append(check,document.createTextNode(v.name+(v.custom?'（登録）':'')));row.append(label);
   for(const [delta,caption] of [[-1,'↑'],[1,'↓']]){
    const btn=document.createElement('button');btn.type='button';btn.textContent=caption;btn.setAttribute('aria-label',v.name+(delta<0?'を上へ':'を下へ'));btn.disabled=i+delta<0||i+delta>=rows.length;
    btn.onclick=()=>{[rows[i],rows[i+delta]]=[rows[i+delta],rows[i]];paint()};row.append(btn);
   }
   root.append(row);
  });
 };
 $('spreadMenuAll').onclick=()=>{rows.forEach(v=>v.on=true);paint()};
 $('spreadMenuReset').onclick=()=>{rows=entries().filter(v=>v.id!==pinned).map(v=>({...v,on:true}));paint()};
 $('spreadMenuCancel').onclick=closeModal;
 $('spreadMenuSave').onclick=()=>{try{localStorage.setItem(key,JSON.stringify(normalizeSpreadMenu({order:rows.map(v=>v.id),hidden:rows.filter(v=>!v.on).map(v=>v.id)},pinned)));notify();closeModal();setStatus(status)}catch(e){alert('保存できませんでした：'+e.message)}};
 paint();
}
function openSpreadMenuSettings(){
 openMethodMenuSettings({entries:spreadMenuEntries,read:readSpreadMenu,key:SPREAD_MENU_KEY,pinned:'free',title:'表示するスプレッドを設定',note:'卓上とサイドメニューに共通の表示設定です。フリースプレッドは常に先頭に表示されます。非表示でも図鑑・手帖から使用できます。',notify:syncSpreadShortcut,status:'展開法の表示設定を保存しました。'});
}
function refreshCustomPresets(){
 Object.keys(presets).filter(k=>k.startsWith('custom_')).forEach(k=>delete presets[k]);
 spreadLibrary.forEach(v=>presets[v.id]=v.slots.map(p=>({...p})));
 syncSpreadShortcut();
}
function storeSpreadLibrary(){const next=TabulaSpreadStore.prepareLibrary(spreadLibrary,TabulaSpreadStore.read(localStorage,SPREAD_LIBRARY_KEY),currentCreator());TabulaSpreadStore.write(localStorage,SPREAD_LIBRARY_KEY,next);spreadLibrary=next;refreshCustomPresets();if($('spreadArchive')&&!$('spreadArchive').hidden)renderSpreadArchive()}
let spreadWorkbench=null;let spreadSnap=true;
function validStoredDeckPosition(p){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100}
function spreadDeckPosition(id=settings.spread){const p=spreadLibrary.find(v=>v.id===id)?.deckPosition||TabulaCatalog.builtinSpreadDeckPositions?.[id];return validStoredDeckPosition(p)?{x:p.x,y:p.y}:null}
function syncSpreadDeckPositionButton(){const b=$('saveSpreadDeckPosition');if(b)b.hidden=!!dualSession||!!spreadWorkbench||!spreadLibrary.some(v=>v.id===settings.spread)}
function saveDeckPositionForSpread(){const spread=spreadLibrary.find(v=>v.id===settings.spread);if(!spread||dualSession||spreadWorkbench)return;if(!editableArchiveSpread(spread))return;const p=settings.deckPosition;if(!validStoredDeckPosition(p)){setStatus('山札を移動してから、この位置を保存してください。');return}const before=spread.deckPosition;spread.deckPosition={x:p.x,y:p.y};try{storeSpreadLibrary();setStatus('「'+spread.name+'」に山札の位置を保存しました。')}catch(e){if(before===undefined)delete spread.deckPosition;else spread.deckPosition=before;setStatus('山札の位置を保存できませんでした。')}}
let archiveReturnScroll=null,archiveScrollEpoch=0;
function closeSpreadArchive({restoreScroll=true}={}){
 const archive=$('spreadArchive'),wasOpen=!archive.hidden,restore=archiveReturnScroll;
 const epoch=++archiveScrollEpoch;archiveReturnScroll=null;
 archive.hidden=true;document.body.classList.remove('spread-archive-open');setNotebookButtonState(false);
 applyDesktopTableView();applyTableCamera();render();
 if(restoreScroll&&wasOpen&&restore){
  const reset=()=>{
   if(epoch!==archiveScrollEpoch||!archive.hidden)return;
   if(restore.main)restore.main.scrollTo({left:restore.mainX,top:restore.mainY,behavior:'instant'});
   window.scrollTo({left:restore.x,top:restore.y,behavior:'instant'});
  };
  reset();requestAnimationFrame(()=>{reset();requestAnimationFrame(reset)});
 }
}
function openSpreadArchive(){
 const archive=$('spreadArchive');
 if(archive.hidden){
  const main=archive.closest('.main');
  archiveReturnScroll={x:window.scrollX,y:window.scrollY,main,mainX:main?.scrollLeft||0,mainY:main?.scrollTop||0};
  ++archiveScrollEpoch;
 }
 renderSpreadArchive();archive.hidden=false;
 document.body.classList.add('spread-archive-open');setNotebookButtonState(true);
 archive.scrollIntoView({block:'start',behavior:'instant'});
}
const spreadThumb=TabulaUiFormat.spreadThumb;

function editStoredSpreadDeal(spread){
 if(!editableArchiveSpread(spread))return;
 const steps=spread.deal?.steps||[];
 const current=steps.find(x=>x.type==='select-card');
 const currentShuffle=steps.find(x=>x.type==='shuffle');
 const currentCut=steps.find(x=>x.type==='cut');
 if(steps.filter(x=>x.type==='select-card').length>1||steps.filter(x=>x.type==='shuffle').length>1||steps.filter(x=>x.type==='cut').length>1
  ||steps.some(x=>!['select-card','shuffle','cut','deal-remaining'].includes(x.type))){
  alert('複数の特殊工程を持つ手順はJSONで編集してください。');return;
 }
 const overlay=document.createElement('div');
 overlay.style.cssText='position:fixed;inset:0;z-index:14000;display:flex;align-items:center;justify-content:center;padding:16px;background:#07110eea';
 const panel=document.createElement('section');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','スプレッドのディール設定');
 panel.style.cssText='width:min(550px,95vw);padding:20px;background:#192620;color:#e5d9bf;border:1px solid #a68d60;border-radius:9px;max-height:85vh;overflow:auto';
 const heading=document.createElement('h3');heading.textContent=spread.name+' — ディール設定';
 const mode=document.createElement('select');mode.add(new Option('通常ディール','off'));mode.add(new Option('最初にカードを選ぶ','on'));mode.value=current?'on':'off';
 const target=document.createElement('select');spread.slots.forEach((slot,i)=>target.add(new Option((i+1)+'番 '+(slot.name||''),String(i+1))));target.value=String(current?.target||1);
 const orientation=document.createElement('select');for(const [id,label] of [['keep','山札の正逆位置を維持'],['upright','正位置'],['reversed','逆位置'],['random','ランダム']])orientation.add(new Option(label,id));orientation.value=current?.orientation||'keep';
 const role=document.createElement('input');role.type='checkbox';role.checked=current?.role==='significator';
 const allowed=document.createElement('select');allowed.add(new Option('全カードから選択','any'));allowed.add(new Option('プレイングカードの人物札（J・Q・K）のみ','playing-court'));allowed.value=current?.allowed||'any';
 const row=(caption,control)=>{const el=document.createElement('label');el.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:12px 0;font-size:13px';el.append(document.createTextNode(caption),control);return el};
 const recommendedNote=document.createElement('textarea');recommendedNote.rows=2;recommendedNote.maxLength=500;recommendedNote.value=current?.recommendedNote||'';
 recommendedNote.placeholder='推奨カードについての説明（任意）';recommendedNote.setAttribute('aria-label','推奨カードの説明');
 recommendedNote.style.cssText='display:block;width:100%;box-sizing:border-box;margin:8px 0;padding:8px;background:#101a16;color:#eee;border:1px solid #7e7053;';
 const recommendationTitle=document.createElement('strong');recommendationTitle.textContent='推奨カード（最大12枚）';recommendationTitle.style.cssText='display:block;margin:16px 0 7px;font-size:13px';
 const recommendationHint=document.createElement('p');recommendationHint.textContent='選択したカードはディール時の一覧で先頭に表示されます。推奨以外のカードも、選択範囲内なら選べます。';recommendationHint.style.cssText='font-size:12px;line-height:1.55;margin:4px 0 10px;opacity:.85';
 const search=document.createElement('input');search.type='search';search.placeholder='推奨するカードを検索';search.setAttribute('aria-label','推奨するカードを検索');search.style.cssText='width:100%;box-sizing:border-box;padding:8px;background:#101a16;color:#eee;border:1px solid #7e7053';
 const picks=document.createElement('div');picks.style.cssText='margin-top:9px;max-height:175px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:5px';
 const selected=new Set(current?.recommendations||[]);
 const availableCards=workingCards();
 const renderRecommendations=()=>{
  picks.replaceChildren();const q=search.value.trim().toLocaleLowerCase();
  const options=availableCards.filter(c=>TabulaSpreadDeal.eligible(c,allowed.value))
   .sort((a,b)=>Number(selected.has(b.id))-Number(selected.has(a.id)));
  for(const card of options){
   const label=displayCard(card).name;
   if(q&&!label.toLocaleLowerCase().includes(q)&&!card.id.toLocaleLowerCase().includes(q))continue;
   const holder=document.createElement('label');holder.style.cssText='display:flex;align-items:center;gap:7px;padding:5px 7px;background:#29392e;border-radius:4px;font-size:12px;cursor:pointer';
   const box=document.createElement('input');box.type='checkbox';box.checked=selected.has(card.id);box.disabled=!box.checked&&selected.size>=12;
   box.onchange=()=>{if(box.checked)selected.add(card.id);else selected.delete(card.id);renderRecommendations()};
   holder.append(box,document.createTextNode(label));picks.append(holder);
  }
  if(!picks.childElementCount){const message=document.createElement('span');message.textContent='該当するカードがありません。';picks.append(message)}
 };
 const controlRows=[row('配置先',target),row('正逆位置',orientation),row('相談者カードとして配置',role),row('選択可能なカード',allowed)];
 const recommendationSection=document.createElement('div');recommendationSection.append(recommendationTitle,recommendationHint,search,picks,recommendedNote);
 const update=()=>{for(const x of [...controlRows,recommendationSection])x.hidden=mode.value==='off'};
 mode.onchange=update;allowed.onchange=renderRecommendations;search.oninput=renderRecommendations;update();renderRecommendations();
 const shuffleEnabled=document.createElement('input');shuffleEnabled.type='checkbox';shuffleEnabled.checked=!!currentShuffle;
 const shuffleRecipe=document.createElement('select');shuffleRecipe.setAttribute('aria-label','シャッフルレシピを選択');
 shuffleRecipe.add(new Option('そのとき選択されているレシピ','selected'));
 recipes.forEach(item=>shuffleRecipe.add(new Option(item.name,item.id)));
 shuffleRecipe.value=currentShuffle?.source==='recipe'?currentShuffle.recipeId:'selected';
 if(![...shuffleRecipe.options].some(o=>o.value===shuffleRecipe.value))shuffleRecipe.value='selected';
 const cutEnabled=document.createElement('input');cutEnabled.type='checkbox';cutEnabled.checked=!!currentCut;
 const cutRepeat=document.createElement('select');cutRepeat.setAttribute('aria-label','カットの反復回数');for(let i=1;i<=5;i++)cutRepeat.add(new Option(i+'回',String(i)));cutRepeat.value=String(currentCut?.repetitions||1);
 const cutCount=document.createElement('select');cutCount.setAttribute('aria-label','カットする束の数');
 for(let i=2;i<=8;i++)cutCount.add(new Option(i+'分割',String(i)));
 cutCount.value=String(currentCut?.count||3);
 const stepsHeading=document.createElement('strong');stepsHeading.textContent='続けて実行する工程';stepsHeading.style.cssText='display:block;margin:18px 0 7px';
 const stepsHint=document.createElement('p');stepsHint.textContent='カード選択（設定時）→シャッフル→カット→残りの配札の順に実行します。カットは卓上で束を積み直す順番を選びます。';
 stepsHint.style.cssText='font-size:12px;line-height:1.65;color:#cfbe9d';
 const shuffleRow=row('シャッフルを実行',shuffleEnabled),recipeRow=row('使用する手順',shuffleRecipe),cutRow=row('カットを実行',cutEnabled),countRow=row('分割数',cutCount),repeatRow=row('カットの回数',cutRepeat);
 const toggleSteps=()=>{recipeRow.hidden=!shuffleEnabled.checked;countRow.hidden=repeatRow.hidden=!cutEnabled.checked};
 shuffleEnabled.onchange=toggleSteps;cutEnabled.onchange=toggleSteps;toggleSteps();
 const save=document.createElement('button');save.type='button';save.textContent='保存';
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='キャンセル';
 for(const b of [cancel,save])b.style.cssText='padding:8px 14px;background:#29392e;color:#e9dec9;border:1px solid #a68d60;border-radius:4px;margin-right:7px';
 function close(){overlay.remove();document.removeEventListener('keydown',escape)}
 const escape=e=>{if(e.key==='Escape'){e.preventDefault();close()}};
 cancel.onclick=close;overlay.onpointerdown=e=>{if(e.target===overlay)close()};
 save.onclick=()=>{
  let candidate=null;
  const procedure=[];
  if(mode.value==='on'){
   const validRecommendations=availableCards.filter(c=>selected.has(c.id)&&TabulaSpreadDeal.eligible(c,allowed.value)).map(c=>c.id);
   procedure.push({type:'select-card',target:Number(target.value),role:role.checked?'significator':'ordinary',orientation:orientation.value,allowed:allowed.value,recommendations:validRecommendations,recommendedNote:recommendedNote.value.trim()});
  }
  if(shuffleEnabled.checked){
   procedure.push(shuffleRecipe.value==='selected'?{type:'shuffle',source:'selected'}:{type:'shuffle',source:'recipe',recipeId:shuffleRecipe.value});
  }
  if(cutEnabled.checked)procedure.push({type:'cut',count:Number(cutCount.value),repetitions:Number(cutRepeat.value)});
  if(procedure.length)candidate={version:1,steps:[...procedure,{type:'deal-remaining',order:'slot-order',excludeOccupied:true}]};
  try{if(candidate){candidate=TabulaSpreadDeal.normalize(candidate,spread.slots.length);TabulaSpreadStore.portableSpread({...spread,deal:candidate})}}catch(e){alert(e.message);return}
  const previous=spread.deal;
  if(candidate)spread.deal=candidate;else delete spread.deal;
  try{storeSpreadLibrary()}catch(e){if(previous)spread.deal=previous;else delete spread.deal;alert('保存できませんでした。');return}
  close();setStatus('ディール設定を保存しました。');
 };
 panel.append(heading,row('カード選択',mode),...controlRows,recommendationSection,stepsHeading,stepsHint,shuffleRow,recipeRow,cutRow,countRow,repeatRow,cancel,save);
 overlay.append(panel);document.body.append(overlay);document.addEventListener('keydown',escape);
}
function archiveButton(parent,label,fn){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b;
}
function archiveEntry(v,mode,original=v){
 const row=document.createElement('article');row.className='archive-entry';
 const thumb=document.createElement('div');thumb.className='archive-thumb';thumb.innerHTML=spreadThumb(original.slots);
 const info=document.createElement('div');info.className='archive-info';
 const name=document.createElement('strong');name.textContent=original.name;
 const count=document.createElement('small');count.textContent=original.slots.length+'枚'+(original.slots.some(slot=>slot.fixedCard)?' · 固定札 '+original.slots.filter(slot=>slot.fixedCard).length+'枚':'')+(original.identity?.creator.name?' · '+original.identity.creator.name:'');info.append(name,count);
 const actions=document.createElement('div');actions.className='archive-actions';
 const action=(label,fn)=>archiveButton(actions,label,fn);
 if(!v){
  const note=document.createElement('small');note.textContent='登録済み作品と改訂・内容が異なります。原本はパックに保存されています。';info.append(note);
 }else{
  action('使う',()=>{if(changeActiveSpread(v.id)){closeSpreadArchive();setStatus('「'+v.name+'」を選択しました。')}});
  action('解説',()=>openSpreadGuide(v.id));
  if(mode==='mine'){
   action('編集',()=>{if(!editableArchiveSpread(v))return;closeSpreadArchive({restoreScroll:false});openStoredSpreadWorkbench(v)});
   action('ディール設定',()=>{if(editableArchiveSpread(v))editStoredSpreadDeal(v)});
   action('書き出し',()=>exportSingleSpread(v));
   action('複製',()=>duplicateArchiveSpread(v));
   if(libraryProtected(v))action('外す',()=>{if(confirm('MY SPREADSから外しますか？ LIBRARYには残ります。'))setMySpread(v,false)});
   else action('削除',()=>{
    if(!confirm('「'+v.name+'」を削除しますか？'))return;
    const before=spreadLibrary;spreadLibrary=spreadLibrary.filter(p=>p.id!==v.id);
    try{storeSpreadLibrary()}catch(e){spreadLibrary=before;alert('削除できませんでした。');return}
    if(settings.spread===v.id)settings.spread='free';sync();renderSpreadArchive();saveLocal();
   });
  }else{
   const add=action(isMySpread(v)?'追加済み':'＋ MY SPREADS',()=>setMySpread(v,true));add.disabled=isMySpread(v);if(mode==='single')action('削除',()=>removeLibrarySingle(v));
  }
 }
 row.append(thumb,info,actions);return row;
}
function renderSpreadArchive(){
 const mine=archiveTab==='mine',root=$('archiveItems');root.replaceChildren();
 $('archiveTabMine').setAttribute('aria-selected',String(mine));$('archiveTabLibrary').setAttribute('aria-selected',String(!mine));
 $('archiveMyTools').hidden=!mine;$('archiveLibraryTools').hidden=mine;
 $('archiveCapture').hidden=!!dualSession;$('archiveViewTitle').textContent=mine?'REGISTERED SPREADS':'LIBRARY';
 if(mine){
  const rows=myArchiveRows();$('archiveCount').textContent=rows.length+'篇';$('archiveExportPack').disabled=!rows.length;
  for(const v of rows)root.append(archiveEntry(v,'mine'));
  if(!rows.length){const p=document.createElement('p');p.className='archive-empty';p.textContent='まだ登録されたスプレッドはありません。卓から作成するか、LIBRARYから追加してください。';root.append(p)}
  return;
 }
 const packs=packLibrary(),keys=libraryPackKeys(packs),terms=$('archiveSearch').value.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
 const index=new Map(spreadLibrary.map(v=>[libraryWorkKey(v),v]));
 let count=0;
 for(const data of packs){
  const rows=data.spreads.filter(v=>archiveMatches(v,terms,data.pack.name));if(!rows.length)continue;
  count+=rows.length;const key=TabulaSpreadStore.packKey(data.pack),details=document.createElement('details');details.className='archive-pack-folder';details.open=archivePackOpen.has(key)||terms.length>0;
  details.ontoggle=()=>{if(terms.length)return;if(details.open)archivePackOpen.add(key);else archivePackOpen.delete(key)};
  const summary=document.createElement('summary');summary.textContent=data.pack.name+'（'+rows.length+'篇）';details.append(summary);
  const toolbar=document.createElement('div');toolbar.className='row archive-pack-toolbar';
  archiveButton(toolbar,'パックを書き出す',()=>{const mixed=methodPacks().find(p=>TabulaSpreadStore.packKey(p.pack)===key);downloadJSON(mixed||data,(mixed?'TABULA_METHOD_PACK_':'TABULA_SPREAD_PACK_')+fileNamePart(data.pack.name)+'.json')});archiveButton(toolbar,'削除',()=>removeLibraryPack(data));details.append(toolbar);
  for(const v of rows){
   const local=index.get(libraryWorkKey(v)),same=local&&local.identity.revisionId===v.identity.revisionId&&TabulaSpreadStore.sameContent(local,v);
   details.append(archiveEntry(same?local:null,'library',v));
  }
  root.append(details);
 }
 const loose=spreadLibrary.filter(v=>(v.librarySingle||(!isMySpread(v)&&!keys.has(libraryWorkKey(v))))&&archiveMatches(v,terms));
 if(loose.length){
  count+=loose.length;const details=document.createElement('details');details.className='archive-pack-folder';details.open=archivePackOpen.has('single')||terms.length>0;
  details.ontoggle=()=>{if(terms.length)return;if(details.open)archivePackOpen.add('single');else archivePackOpen.delete('single')};
  const summary=document.createElement('summary');summary.textContent='単体スプレッド（'+loose.length+'篇）';details.append(summary);
  for(const v of loose)details.append(archiveEntry(v,'single'));root.append(details);
 }
 $('archiveCount').textContent=count+'篇';
 if(!count){const p=document.createElement('p');p.className='archive-empty';p.textContent=terms.length?'該当するスプレッドはありません。':'読み込んだスプレッドはありません。';root.append(p)}
}
function exportSingleSpread(spread){
 try{
  const data=TabulaSpreadStore.exportPortable(spread);
  downloadJSON(data,'TABULA_SPREAD_'+fileNamePart(spread.name)+'.json');
  setStatus('スプレッドを書き出しました。');
 }catch(e){alert('書き出せませんでした：'+e.message)}
}
function importSingleSpread(data){return importSpreadBundles([data])}
function importSpreadBundles(documents){
 try{
  const I=TabulaContentIdentity,S=TabulaSpreadStore,staged=S.stagePacks(packLibrary(),documents),items=staged.accepted.flatMap(d=>S.importBundle(d));
  if(items.length>TabulaSpreadStore.MAX_LIBRARY)throw Error('一度に読み込める作品数は'+TabulaSpreadStore.MAX_LIBRARY+'件までです。');
  const next=spreadLibrary.map(v=>({...v,groups:[...(v.groups||[])],packSources:[...(v.packSources||[])]}));
  const indexed=new Map(next.filter(v=>v.identity).map(v=>[I.key(v.identity),v]));
  let added=0,duplicates=0,conflicts=0,linked=0;
  const mergeSource=(v,p)=>{const key=p.creator.id+':'+p.id;if(v.packSources.some(q=>q.creator.id+':'+q.id===key))return false;v.packSources.push(p);linked++;return true};
  for(const {spread,pack} of items){
   const legacyMatch=!spread.identity?next.find(v=>S.sameContent(v,spread)):null;
   const identity=spread.identity||legacyMatch?.identity||I.newIdentity({id:I.uuid(),name:'',website:''});
   const key=I.key(identity),existing=indexed.get(key);
   if(existing){
    if(existing.identity.revisionId!==identity.revisionId||existing.identity.revision!==identity.revision||!TabulaSpreadStore.sameContent(existing,spread))conflicts++;
    else{duplicates++;for(const source of spread.packSources||[])mergeSource(existing,source);if(pack)mergeSource(existing,pack);else if(!existing.librarySingle){existing.librarySingle=true;linked++}}
    continue;
   }
   const v={...spread,identity,id:newLocalSpreadId(),mySpread:false,librarySingle:!pack,groups:[],packSources:[]};
   for(const source of spread.packSources||[])mergeSource(v,source);
   if(pack)mergeSource(v,pack);next.push(v);indexed.set(key,v);added++;
  }
  if(next.length>TabulaSpreadStore.MAX_LIBRARY)throw Error('登録上限（'+TabulaSpreadStore.MAX_LIBRARY+'件）を超えます。');
  const summary='スプレッド：新規 '+added+'篇／登録済み '+duplicates+'篇／内容の相違 '+conflicts+'篇。\\nパック：新規 '+staged.added+'件／登録済み '+staged.unchanged+'件／内容の相違 '+staged.conflicts+'件。';
  if(!added&&!linked&&!staged.added){alert(summary+'\\n追加するデータはありません。既存データは上書きしません。');return false}
  if(!confirm(summary+'\\n既存作品は重複登録・上書きしません。現在の卓は変更されません。登録しますか？'))return false;
  archiveTab='library';writePackAndSpreads(staged.packs,next);
  setStatus('スプレッドを'+added+'篇登録しました。');return true;
 }catch(e){alert('読み込めませんでした：'+e.message);return false}
}
async function readSpreadFiles(files){
 if(!files.length)return;
 try{
  if(files.length>TabulaSpreadStore.MAX_LIBRARY||files.reduce((n,f)=>n+f.size,0)>16*1024*1024)throw Error('ファイルの合計が上限（16MB）を超えています。');
  const documents=await Promise.all(files.map(async file=>JSON.parse(await file.text())));
  const ordinary=documents.filter(d=>!['casting','method-pack'].includes(d?.kind));
  if(ordinary.length)importSpreadBundles(ordinary);
  for(const doc of documents.filter(d=>['casting','method-pack'].includes(d?.kind)))importMethodDocument(doc);
 }catch(e){alert('ファイルを読み込めませんでした：'+e.message)}
}
function setNotebookButtonState(open){const b=$('spreadNotebook');b.setAttribute('aria-pressed',String(open));b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'手帖を閉じる':'手帖を開く');b.title=open?'手帖を閉じる':'手帖を開く';b.dataset.toolLabel=open?'手帖を閉じる':'手帖';}
$('spreadNotebook').setAttribute('aria-controls','spreadArchive');setNotebookButtonState(false);$('spreadNotebook').onclick=()=>TabulaToolInspection.run('notebook');$('archiveClose').onclick=closeSpreadArchive;$('archiveCapture').onclick=()=>{spreadCapture()};$('archiveImport').onclick=()=>$('archiveImportFile').click();$('archiveImportFile').onchange=e=>{const files=[...(e.target.files||[])];e.target.value='';readSpreadFiles(files)};$('archiveTabMine').onclick=()=>{archiveTab='mine';renderSpreadArchive()};$('archiveTabLibrary').onclick=()=>{archiveTab='library';renderSpreadArchive()};$('archiveSearch').oninput=renderSpreadArchive;$('archiveExportPack').onclick=openNewArchivePack;$('archiveCreatorProfile').onclick=editCreatorProfile;


/* One encyclopedia entry per spread definition: no duplicate diagrams or libraries. */
const SpreadGuide=TabulaSpreadEncyclopedia;
function spreadGuideEntry(id){return SpreadGuide.entry(id,presets,spreadLibrary)}
function spreadGuideText(t){return escapeHTML(t||'')}
function openSpreadGuide(id){
 const spread=spreadGuideEntry(id);
 if(!spread){setStatus('スプレッドが見つかりません。');return}
 const related=spread.slots||[];
 let html='<div class="spread-guide"><div class="spread-guide-kicker">TABULA SORTIUM / SPREAD ENCYCLOPEDIA</div><h2>'+spreadGuideText(spread.name)+'</h2>';
 html+='<p class="spread-guide-meta">'+related.length+'枚'+(spread.alternate?' · '+spreadGuideText(spread.alternate):'')+'</p>';
 if(spread.author)html+='<p class="spread-guide-meta"><strong>考案者</strong> '+spreadGuideText(spread.author)+'</p>';
 if(spread.source)html+='<p class="spread-guide-meta"><strong>出典</strong> '+spreadGuideText(spread.source)+'</p>';
 html+='<div id="spreadGuideDiagram" class="spread-guide-diagram-wrap">'+SpreadGuide.diagram(related,{interactive:true})+'</div>';
 if(spread.overview)html+='<section class="spread-guide-prose"><h3>概要</h3><p>'+spreadGuideText(spread.overview)+'</p></section>';
 if(spread.method)html+='<section class="spread-guide-prose"><h3>使用方法</h3><p>'+spreadGuideText(spread.method)+'</p></section>';
 if(related.length){
  html+='<section class="spread-guide-positions"><h3>位置の意味</h3><div class="spread-guide-positions-list">';
  related.forEach((slot,i)=>{html+='<button type="button" class="spread-guide-position" data-spread-position="'+i+'"><b>'+(i+1)+'</b><span>'+spreadGuideText(slot.name||'位置'+(i+1))+'</span></button>'});
  html+='</div><p id="spreadGuidePositionDetail" class="spread-guide-slot-detail"></p></section>';
 }
 if(spread.notes)html+='<section class="spread-guide-prose"><h3>備考</h3><p>'+spreadGuideText(spread.notes)+'</p></section>';
 html+='<div class="row spread-guide-actions"><button type="button" id="spreadGuideAtlas">スプレッド図鑑</button>';
 if(!spread.builtin){const local=spreadLibrary.find(v=>v.id===id);if(local&&!libraryProtected(local))html+='<button type="button" id="spreadGuideEdit">解説を編集</button>';}
 html+='<button type="button" id="spreadGuideUse" class="primary">この展開法を使う</button></div></div>';
 modal(html);
 const showPosition=i=>{
  const slot=related[i];if(!slot)return;
  document.querySelectorAll('.spread-guide-position').forEach(el=>el.classList.toggle('is-selected',Number(el.dataset.spreadPosition)===i));
  document.querySelectorAll('.spread-diagram-slot').forEach(el=>el.classList.toggle('is-selected',Number(el.dataset.spreadSlot)===i));
  const detail=$('spreadGuidePositionDetail');detail.replaceChildren();
  const strong=document.createElement('strong');strong.textContent=(i+1)+'. '+(slot.name||'位置'+(i+1));detail.append(strong);
  if(slot.detail){const p=document.createElement('span');p.textContent=slot.detail;detail.append(p)}
 };
 document.querySelectorAll('.spread-guide-position').forEach(el=>el.onclick=()=>showPosition(Number(el.dataset.spreadPosition)));
 document.querySelectorAll('.spread-diagram-slot').forEach(el=>{
  const open=()=>showPosition(Number(el.dataset.spreadSlot));
  el.addEventListener('click',open);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}});
 });
 if(related.length)showPosition(0);
 $('spreadGuideAtlas').onclick=()=>openSpreadAtlas();
 if($('spreadGuideEdit'))$('spreadGuideEdit').onclick=()=>openSpreadGuideEditor(spread.id);
 $('spreadGuideUse').onclick=()=>{
  if(spread.id===settings.spread){closeModal();setStatus('この展開法を使用しています。');return}
  if(!changeActiveSpread(spread.id))return;
  closeModal();if(!$('spreadArchive').hidden)closeSpreadArchive();
  setStatus('展開法「'+spread.name+'」を選択しました。');
 };
}
function syncToolbarSoundButton(){
 const button=$('toolbarSoundToggle');if(!button)return;
 const on=settings.sound===true;
 button.setAttribute('aria-pressed',String(on));
 button.setAttribute('aria-label',on?'操作音：ON（押すとOFF）':'操作音：OFF（押すとON）');
 button.title=on?'操作音：ON':'操作音：OFF';
 button.innerHTML=on
 ?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM16 9c1.5 1.5 1.5 4.5 0 6M19 6c3 3 3 9 0 12"/></svg>'
 :'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zM17 9l5 6M22 9l-5 6"/></svg>';
}
function openSpreadAtlas(){
 const ranks=new Map(spreadMenuEntries().map((option,i)=>[option.id,i]));
 const list=SpreadGuide.entries(presets,spreadLibrary).sort((a,b)=>(ranks.get(a.id)??Number.MAX_SAFE_INTEGER)-(ranks.get(b.id)??Number.MAX_SAFE_INTEGER));
 modal('<div class="spread-atlas"><div class="spread-guide-kicker">TABULA SORTIUM / SPREAD ENCYCLOPEDIA</div><h2>スプレッド図鑑</h2><label class="field">スプレッドを検索<input id="spreadAtlasSearch" type="search" placeholder="名前・考案者・出典・枚数" autocomplete="off"></label><div class="spread-atlas-filters"><button type="button" data-spread-filter="all" class="is-selected">すべて</button><button type="button" data-spread-filter="builtin">プリセット</button><button type="button" data-spread-filter="custom">自作</button></div><p id="spreadAtlasCount" class="spread-guide-meta"></p><div id="spreadAtlasList" class="spread-atlas-list"></div></div>');
 let filter='all';
 const paint=()=>{
  const query=$('spreadAtlasSearch').value.trim().toLocaleLowerCase();
  const matches=list.filter(v=>(filter==='all'||(filter==='builtin')===v.builtin)&&(!query||[v.name,v.alternate,v.author,v.source,v.overview,String(v.slots.length)].join(' ').toLocaleLowerCase().includes(query)));
  $('spreadAtlasCount').textContent=matches.length+' 件';
  const area=$('spreadAtlasList');area.replaceChildren();
  if(!matches.length){const empty=document.createElement('p');empty.textContent='該当するスプレッドはありません。';area.append(empty);return}
  for(const spread of matches){
   const btn=document.createElement('button');btn.type='button';btn.className='spread-atlas-item';
   const diagram=document.createElement('div');diagram.className='spread-atlas-thumb';diagram.innerHTML=SpreadGuide.diagram(spread.slots);
   const label=document.createElement('span');label.className='spread-atlas-item-text';
   const title=document.createElement('strong');title.textContent=spread.name;
   const detail=document.createElement('small');detail.textContent=spread.slots.length+'枚'+(spread.author?' · '+spread.author:'')+(spread.alternate?' · '+spread.alternate:'');
   label.append(title,detail);btn.append(diagram,label);btn.onclick=()=>openSpreadGuide(spread.id);area.append(btn);
  }
 };
 $('spreadAtlasSearch').oninput=paint;
 document.querySelectorAll('[data-spread-filter]').forEach(el=>el.onclick=()=>{filter=el.dataset.spreadFilter;document.querySelectorAll('[data-spread-filter]').forEach(btn=>btn.classList.toggle('is-selected',btn===el));paint()});
 paint();
}
function openSpreadGuideEditor(id){
 const original=spreadLibrary.find(v=>v.id===id);
 if(!original){setStatus('登録スプレッドが見つかりません。');return}if(!editableArchiveSpread(original))return;
 const fields=[['alternate','別名・外国語名','text'],['author','考案者','text'],['source','出典・文献','text'],['overview','概要','textarea'],['method','使用方法','textarea'],['notes','備考','textarea']];
 let html='<div class="spread-guide-editor"><h2>スプレッド解説の編集</h2><p class="spread-guide-meta">'+spreadGuideText(original.name)+' · '+original.slots.length+'枚</p><p>入力した内容はスプレッドの登録データと一緒に保存します。位置の意味は配置編集で変更できます。</p>';
 for(const [key,label,type] of fields){
  const value=spreadGuideText(original[key]||'');
  html+='<label class="field">'+label+(type==='textarea'?'<textarea data-spread-guide-field="'+key+'" rows="4" maxlength="4000">'+value+'</textarea>':'<input data-spread-guide-field="'+key+'" maxlength="'+(key==='source'?500:120)+'" value="'+value+'">')+'</label>';
 }
 const policy=original.framePolicy||{};
 const modeLabels=['STANDARD — 通常','QUICK — 高速','SIMULTANEOUS — 一斉','FLOAT — 浮遊反転','BLOOM — 開花','REVELATION — 浮上開示'];
 html+='<label class="field">オープン方式<select id="spreadOpenMode"><option value="">通常の設定に従う</option>'+TabulaSpreadStore.OPEN_MODES.map((mode,i)=>'<option value="'+mode+'"'+(original.openMode===mode?' selected':'')+'>'+modeLabels[i]+'</option>').join('')+'</select></label>';
 html+='<h3>配置枠の操作設定</h3><label><input type="checkbox" id="spreadPileSnap" '+(policy.pileSnap!==false?'checked':'')+'> 束を通常の配置枠へ吸着・登録する</label><label><input type="checkbox" id="spreadKeepEmptyFrames" '+(policy.keepEmptyFrames!==false?'checked':'')+'> 定義済みの空の束を保持する</label><label><input type="checkbox" id="spreadInitialFrames" '+(policy.initialVisible===true?'checked':'')+'> 初期状態で配置枠を表示する</label>';
 html+='<div class="row"><button type="button" id="spreadGuideEditCancel">キャンセル</button><button type="button" class="primary" id="spreadGuideEditSave">解説を保存</button></div></div>';
 modal(html);
 $('spreadGuideEditCancel').onclick=()=>openSpreadGuide(id);
 $('spreadGuideEditSave').onclick=()=>{
  const values={};document.querySelectorAll('[data-spread-guide-field]').forEach(field=>{values[field.dataset.spreadGuideField]=field.value.trim()});
  const idx=spreadLibrary.findIndex(v=>v.id===id);if(idx<0)return;
  const backup=spreadLibrary[idx];
  spreadLibrary[idx]={...backup,...SpreadGuide.details(values),framePolicy:{pileSnap:$('spreadPileSnap').checked,keepEmptyFrames:$('spreadKeepEmptyFrames').checked,initialVisible:$('spreadInitialFrames').checked}};
  const mode=$('spreadOpenMode').value;
  if(TabulaSpreadStore.OPEN_MODES.includes(mode))spreadLibrary[idx].openMode=mode;else delete spreadLibrary[idx].openMode;
  try{storeSpreadLibrary()}catch(e){spreadLibrary[idx]=backup;alert('解説を保存できませんでした。');return}
  syncOpenMode();openSpreadGuide(id);setStatus('「'+backup.name+'」の解説を保存しました。');
 };
}

function spreadCapture(){
 if(dualSession){setStatus('スプレッド編集は一組モードで行ってください。');return}
 closeSpreadArchive({restoreScroll:false});
 const piles=state.tablePiles||[],count=state.placed.length+piles.length;
 if(!count){alert('卓にカードまたは空の束を配置してから実行してください。');return}
 if(count>TabulaSpreadStore.MAX_SPREAD_SLOTS){alert('スプレッドに登録できる配置は'+TabulaSpreadStore.MAX_SPREAD_SLOTS+'位置までです。');return}
 if(spreadWorkbench)return;
 // Editing uses temporary visual cards for physical pile frames. Restore the
 // complete original session on both save and cancel, including pile contents.
 const savedSession=JSON.parse(JSON.stringify(state)),previousCardSize=zoom;
 const cards=selectedCards().length?selectedCards():workingCards();
 const roles={},names={},details=[];
 const sourceSlots=getSlots();
 const numbered=[];
 state.placed=state.placed.map((p,i)=>{
  const slot=Number.isInteger(p.slot)?sourceSlots[p.slot]:null;
  if(slot){names[i]=slot.name||'位置'+(p.slot+1);details[i]=slot.detail||'';numbered.push({index:i,slot:p.slot});}
  // Keep the actual layout but detach editing geometry from the source method.
  const lift=cardDisplayLiftPx(p),height=$('zone').offsetHeight;
  const angle=settings.spread==='celtic'&&p.slot===1&&p.faceUp?80:p.angle;
  return {id:p.id,faceUp:p.faceUp,reversed:p.reversed,slot:null,x:p.x,y:p.y+(height>0?lift/height*100:0),angle,manualMoved:false,dragOrder:p.dragOrder};
 });
 piles.forEach((pile,i)=>{
  const index=state.placed.length+i,card=cards[index%cards.length];
  state.placed.push({id:card.id,reversed:false,faceUp:false,slot:null,x:pile.x,y:pile.y,angle:0,manualMoved:false,dragOrder:index});
  roles[index]=TabulaTablePiles.roleOf(pile);
  const slot=Number.isInteger(pile.slot)?sourceSlots[pile.slot]:null;
  names[index]=slot?.name||'束'+(i+1);
  if(slot){details[index]=slot.detail||'';numbered.push({index,slot:pile.slot});}
 });
 state.tablePiles=[];
 const ordered=numbered.sort((a,b)=>a.slot-b.slot);
 const chosen=new Set(ordered.map(v=>v.slot)).size===ordered.length?ordered.map(v=>v.index):[];
 spreadWorkbench={previousCardSize,original:JSON.parse(JSON.stringify(state.placed)),originalIndices:state.placed.map((_,i)=>i),chosen,names,roles,details,title:'新しいスプレッド',savedSession,circle:{active:false,radiusPx:null,rotation:0,facing:($('spreadCircleFacing')?.value||'radial')}};
 spreadWorkbench.fixedCards={};
 spreadWorkbench.figureDraft=TabulaClothFigures.normalize(settings.clothFigure,settings.clothFigureSize);$('spreadIncludeFigure').checked=false;$('spreadIncludeAltar').checked=false;
 $('spreadSave').textContent='スプレッドを登録';
 document.body.classList.add('spread-workbench-active');$('spreadWorkbench').hidden=false;
 spreadSnap=true;$('spreadSnapToggle').textContent='グリッド吸着：ON';$('zone').classList.add('spread-grid');
 $('zone').style.setProperty('--workgrid',($('spreadGridSize').value||24)+'px');
 refreshWorkbench();render();$('spreadWorkbench').scrollIntoView({block:'nearest',behavior:'instant'});
}
function openStoredSpreadWorkbench(source){
 if(dualSession){setStatus('スプレッド編集は一組モードで行ってください。');return}
 if(spreadWorkbench)return;
 if(!source||!Array.isArray(source.slots)||!source.slots.length){alert('このスプレッドには編集できる配置がありません。');return}if(!editableArchiveSpread(source))return;
 // Editing uses working copies of the registered positions, not the real deck or its cards.
 // Preserve the entire current session so cancellation/saving returns to the same table.
 const savedSession=JSON.parse(JSON.stringify(state)),previousCardSize=zoom;
 applySpreadCardSize(source.id,false);
 state.tablePiles=[];
 const slots=JSON.parse(JSON.stringify(source.slots));
 const sourceCards=selectedCards().length?selectedCards():workingCards();
 state.placed=slots.map((slot,i)=>({id:workingCard(slot.fixedCard?.id)?.id||sourceCards[i%sourceCards.length].id,reversed:slot.fixedCard?.reversed===true,faceUp:!!workingCard(slot.fixedCard?.id)&&slot.fixedCard?.faceUp===true,slot:null,x:Number(slot.x)||0,y:Number(slot.y)||0,angle:Number(slot.angle)||0,manualMoved:false,dragOrder:i}));
 state.selected=null;
 const original=JSON.parse(JSON.stringify(state.placed));
 spreadWorkbench={previousCardSize,original,originalIndices:state.placed.map((_,i)=>i),chosen:slots.map((_,i)=>i),names:Object.fromEntries(slots.map((v,i)=>[i,v.name||'位置'+(i+1)])),roles:Object.fromEntries(slots.map((v,i)=>[i,v.frameRole||'card'])),title:source.name,editingId:source.id,savedSession,details:slots.map(v=>v.detail||''),circle:{active:false,radiusPx:null,rotation:0,facing:($('spreadCircleFacing')?.value||'radial')}};
 document.body.classList.add('spread-workbench-active');$('spreadWorkbench').hidden=false;
 spreadWorkbench.fixedCards=Object.fromEntries(slots.flatMap((slot,i)=>slot.fixedCard?[[i,{...slot.fixedCard}]]:[]));
 spreadWorkbench.figureDraft=source.figure||TabulaClothFigures.normalize(settings.clothFigure,settings.clothFigureSize);$('spreadIncludeFigure').checked=!!source.figure;spreadWorkbench.altarDraft=source.altar?normalizeAltar(source.altar):null;$('spreadIncludeAltar').checked=!!source.altar;
 $('spreadSave').textContent='変更を保存';spreadSnap=true;
 $('spreadSnapToggle').textContent='グリッド吸着：ON';$('zone').classList.add('spread-grid');
 $('zone').style.setProperty('--workgrid',($('spreadGridSize').value||24)+'px');
 refreshWorkbench();render();$('spreadWorkbench').scrollIntoView({block:'nearest',behavior:'instant'});
}
function spreadRemovePosition(index){
 const w=spreadWorkbench;
 if(!w||!Number.isInteger(index)||index<0||index>=state.placed.length)return;
 if(state.placed.length<=1){setStatus('位置を0にはできません。');return}
 state.placed.splice(index,1);
 w.chosen=w.chosen.filter(i=>i!==index).map(i=>i>index?i-1:i);
 const shift=entries=>Object.fromEntries(Object.entries(entries||{}).filter(([key])=>Number(key)!==index).map(([key,value])=>[Number(key)>index?Number(key)-1:Number(key),value]));
 w.names=shift(w.names);w.roles=shift(w.roles);w.fixedCards=shift(w.fixedCards);
 if(Array.isArray(w.details))w.details.splice(index,1);
 if(Array.isArray(w.originalIndices))w.originalIndices.splice(index,1);
 state.selected=null;
 if(w.circle)w.circle.active=false;
 refreshWorkbench();render();
 setStatus('位置を1つ削除しました。');
}
function spreadChoose(index){if(!spreadWorkbench)return;const w=spreadWorkbench;state.selected=index;if(!w.chosen.includes(index))w.chosen.push(index);refreshWorkbench();render()}
function nudgeWorkbenchSelection(event){
 if(!spreadWorkbench||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
 if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
 if(event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
 const index=state.selected,card=Number.isInteger(index)?state.placed[index]:null;
 if(!card)return;
 const rect=$('zone').getBoundingClientRect();if(!(rect.width>0&&rect.height>0))return;
 event.preventDefault();
 const step=event.shiftKey?10:1;
 const dx=event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0;
 const dy=event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0;
 const x=Math.max(0,Math.min(100,card.x+dx/rect.width*100));
 const y=Math.max(0,Math.min(100,card.y+dy/rect.height*100));
 if(x===card.x&&y===card.y)return;
 card.x=x;card.y=y;card.manualMoved=true;
 if(spreadWorkbench.circle)spreadWorkbench.circle.active=false;
 render();
}
document.addEventListener('keydown',nudgeWorkbenchSelection);
const normalizeAngle=TabulaSpreadGeometry.normalizeAngle;
function workbenchTargets(){const w=spreadWorkbench,arr=state.placed;if(!w||!Array.isArray(arr))return[];return w.chosen.length===arr.length?w.chosen:[...arr.keys()]}
function getWorkbenchCircleBounds(count){const rect=$('zone').getBoundingClientRect(),m=metrics();const margin=18;const max=Math.max(48,Math.min(rect.width/2-m.w*.62-margin,rect.height/2-m.h*.62-margin));const cardStep=Math.max(m.w,m.h)*.72+10;const min=Math.max(48,Math.max(m.w*.78,count>1?(cardStep*count)/(2*Math.PI):0));const clampedMin=Math.min(min,Math.max(48,max));const initial=Math.min(max,Math.max(clampedMin,Math.min(max*.82,clampedMin+Math.max(18,m.w*.35))));return{min:clampedMin,max:Math.max(clampedMin,max),initial}}
const describeCircleFacing=TabulaSpreadGeometry.describeCircleFacing;
const circleFacingAngle=TabulaSpreadGeometry.circleFacingAngle;
function updateSpreadCircleUi(){const w=spreadWorkbench,status=$('spreadCircleStatus'),sel=$('spreadCircleFacing');if(!status||!sel)return;if(!w){status.textContent='円形整列：未実行';return}const facing=(w.circle&&w.circle.facing)||sel.value||'radial';sel.value=facing;if(!w.circle||!w.circle.active){status.textContent='円形整列：未実行';return}const radius=Math.round(Number(w.circle.radiusPx)||0);const rotation=Math.round(normalizeAngle(w.circle.rotation||0));status.textContent=`円形整列：半径 ${radius}px ／ 回転 ${rotation}° ／ ${describeCircleFacing(facing)}`;}
function applyWorkbenchCircle(opts={}){const w=spreadWorkbench;if(!w)return;const arr=state.placed,chosen=workbenchTargets();if(!chosen.length)return;const rect=$('zone').getBoundingClientRect();if(!w.circle)w.circle={active:false,radiusPx:null,rotation:0,facing:($('spreadCircleFacing')?.value||'radial')};const bounds=getWorkbenchCircleBounds(chosen.length);if(opts.facing)w.circle.facing=opts.facing;if(!w.circle.active||opts.auto||!Number.isFinite(Number(w.circle.radiusPx))){w.circle.radiusPx=bounds.initial;if(!Number.isFinite(Number(w.circle.rotation)))w.circle.rotation=0;}if(typeof opts.radiusDelta==='number')w.circle.radiusPx=Number(w.circle.radiusPx||bounds.initial)+opts.radiusDelta;if(typeof opts.rotationDelta==='number')w.circle.rotation=normalizeAngle((Number(w.circle.rotation)||0)+opts.rotationDelta);w.circle.radiusPx=Math.max(bounds.min,Math.min(bounds.max,Number(w.circle.radiusPx)||bounds.initial));w.circle.active=true;
 TabulaSpreadGeometry.placeOnCircle(arr,chosen,w.circle.radiusPx,w.circle.rotation,w.circle.facing,rect.width,rect.height);
 const offsetX=Number(w.circle.offsetX)||0,offsetY=Number(w.circle.offsetY)||0;
 if(offsetX||offsetY)TabulaSpreadGeometry.translatePositions(chosen.map(i=>arr[i]),offsetX,offsetY);
 updateSpreadCircleUi();render()}
function workbenchFixedCard(index){
 const card=state.placed[index];
 return {id:card.id,reversed:card.reversed===true,faceUp:card.faceUp===true};
}
function renderWorkbenchFixedControls(w,index,number,row,role){
 const controls=document.createElement('div');controls.className='spread-fixed-controls';row.append(controls);
 const label=document.createElement('label');label.className='choice spread-fixed-toggle';
 const enabled=document.createElement('input');enabled.type='checkbox';enabled.checked=!!w.fixedCards[index];enabled.disabled=role.value!=='card';
 enabled.setAttribute('aria-label',(number+1)+'番のカードを固定');
 label.append(enabled,document.createTextNode('カードを固定'));controls.append(label);
 enabled.onchange=()=>{if(enabled.checked)w.fixedCards[index]=workbenchFixedCard(index);else delete w.fixedCards[index];refreshWorkbench();render()};
 const fixed=w.fixedCards[index];if(!fixed)return;
 const details=document.createElement('div');details.className='spread-fixed-details';
 const card=document.createElement('select');card.setAttribute('aria-label',(number+1)+'番の固定札');
 const candidates=workingCards();
 if(!candidates.some(c=>c.id===fixed.id))card.add(new Option(fixed.id+'（現在のデッキにありません）',fixed.id));
 candidates.forEach(c=>card.add(new Option(displayCard(c).name,c.id)));card.value=fixed.id;
 const orientation=document.createElement('select');orientation.setAttribute('aria-label',(number+1)+'番の固定札の正逆');orientation.add(new Option('正位置','up'));orientation.add(new Option('逆位置','rev'));orientation.value=fixed.reversed?'rev':'up';
 const facing=document.createElement('select');facing.setAttribute('aria-label',(number+1)+'番の固定札の表裏');facing.add(new Option('表向き','face'));facing.add(new Option('裏向き','back'));facing.value=fixed.faceUp?'face':'back';
 const change=()=>{const value={id:card.value,reversed:orientation.value==='rev',faceUp:facing.value==='face'};w.fixedCards[index]=value;if(workingCard(value.id))Object.assign(state.placed[index],value);render()};
 card.onchange=orientation.onchange=facing.onchange=change;
 details.append(card,orientation,facing);controls.append(details);
}
function refreshWorkbench(){const w=spreadWorkbench;if(!w)return;$('spreadWorkbenchHint').textContent=(w.chosen.length===state.placed.length?'番号付け完了。名前や配置を調整して登録できます。':`${w.chosen.length+1}番にするカードをタップ（${w.chosen.length}/${state.placed.length}）`)+'　／ 選択カード：矢印1px・Shift＋矢印10px';updateSpreadCircleUi();const fields=$('spreadWorkbenchFields');fields.replaceChildren();const title=document.createElement('label');title.textContent='名前';const ti=document.createElement('input');ti.value=w.title;ti.placeholder='スプレッド名';ti.oninput=()=>w.title=ti.value;title.append(ti);fields.append(title);const sizeLabel=document.createElement('label');sizeLabel.textContent='カードサイズ';const sizeInput=document.createElement('input');sizeInput.type='range';sizeInput.id='spreadCardSize';sizeInput.min='.8';sizeInput.max='2.3';sizeInput.step='.05';sizeInput.value=zoom;sizeInput.setAttribute('aria-label','スプレッドに保存するカードサイズ');sizeInput.oninput=()=>{setCardSize(Number(sizeInput.value));render();applyTableCamera()};sizeLabel.append(sizeInput);fields.append(sizeLabel);
 if(!w.editingId){
  const all=document.createElement('button');all.type='button';all.id='spreadFixAllCards';all.textContent='配置したカードをすべて固定';
  all.onclick=()=>{state.placed.forEach((_,i)=>{if((w.roles[i]||'card')==='card')w.fixedCards[i]=workbenchFixedCard(i)});refreshWorkbench();render()};
  fields.append(all);
 }
 if(Object.keys(w.fixedCards).length){
  const clear=document.createElement('button');clear.type='button';clear.id='spreadClearFixedCards';clear.textContent='固定札をすべて解除';
  clear.onclick=()=>{w.fixedCards={};refreshWorkbench();render()};fields.append(clear);
 }
 const appendPosition=(index,number)=>{
 const row=document.createElement('div');row.className='spread-workbench-position-row';
 const label=document.createElement('label');label.textContent=number===null?'未採番':(number+1)+'番';
 if(number!==null){
  const inp=document.createElement('input');inp.value=w.names[index]??('位置'+(number+1));
  inp.oninput=()=>w.names[index]=inp.value;label.append(inp);
 }else{
  const note=document.createElement('span');note.className='spread-position-unassigned';
  note.textContent='カード '+(index+1);label.append(note);
 }
 row.append(label);
 let role;
 if(number!==null){
  role=document.createElement('select');role.setAttribute('aria-label',(number+1)+'番の配置枠の種類');
  [['card','単札の位置'],['pile','空の束（積み重ね可能）'],['tableau','場札の束'],['foundation','組札の束'],['waste','捨て札の束']].forEach(([value,text])=>{const opt=document.createElement('option');opt.value=value;opt.textContent=text;role.append(opt)});
  role.value=w.roles?.[index]||'card';role.onchange=()=>{w.roles[index]=role.value;if(role.value!=='card')delete w.fixedCards[index];refreshWorkbench();render()};row.append(role);
 }
 const remove=document.createElement('button');remove.type='button';remove.className='spread-position-remove';
 remove.textContent='削除';remove.setAttribute('aria-label',(number===null?'未採番カード '+(index+1):(number+1)+'番の位置')+'を削除');
 remove.title='この位置を削除（ほかのカードは動かしません）';
 remove.disabled=state.placed.length<=1;
 remove.onclick=()=>spreadRemovePosition(index);
 row.append(remove);if(role)renderWorkbenchFixedControls(w,index,number,row,role);fields.append(row);
};
w.chosen.forEach((index,i)=>appendPosition(index,i));
state.placed.forEach((_,index)=>{if(!w.chosen.includes(index))appendPosition(index,null)});}
function translateWorkbench(direction){
 const w=spreadWorkbench,positions=state.placed;
 if(!w||!positions.length)return;
 const zone=$('zone').getBoundingClientRect(),step=Number($('spreadTranslateStep').value)||12;
 if(!(zone.width>0&&zone.height>0))return;
 const dx=direction==='left'?-step/zone.width*100:direction==='right'?step/zone.width*100:0;
 const dy=direction==='up'?-step/zone.height*100:direction==='down'?step/zone.height*100:0;
 const moved=TabulaSpreadGeometry.translatePositions(positions,dx,dy);
 if(w.circle?.active){
  w.circle.offsetX=(Number(w.circle.offsetX)||0)+moved.x;
  w.circle.offsetY=(Number(w.circle.offsetY)||0)+moved.y;
 }
 render();
}
for(const direction of ['Left','Up','Down','Right']){
 $('spreadTranslate'+direction).addEventListener('click',()=>translateWorkbench(direction.toLowerCase()));
}
function spreadEnd(restore=true){if(!spreadWorkbench)return;const previousCardSize=spreadWorkbench.previousCardSize;if(spreadWorkbench.savedSession)state=spreadWorkbench.savedSession;else if(restore)state.placed=spreadWorkbench.original;spreadWorkbench=null;setCardSize(previousCardSize);document.body.classList.remove('spread-workbench-active');$('spreadWorkbench').hidden=true;$('zone').classList.remove('spread-grid');updateSpreadCircleUi();render();saveLocal()}
$('spreadUndoNumber').onclick=()=>{if(spreadWorkbench){spreadWorkbench.chosen.pop();refreshWorkbench();render()}};
$('spreadNumberReset').onclick=()=>{if(spreadWorkbench){spreadWorkbench.chosen=[];refreshWorkbench();render()}};
$('spreadCircle').onclick=()=>{if(spreadWorkbench&&workbenchTargets().length)applyWorkbenchCircle({auto:true})};$('spreadCircleWider').onclick=()=>applyWorkbenchCircle({radiusDelta:24});$('spreadCircleTighter').onclick=()=>applyWorkbenchCircle({radiusDelta:-24});$('spreadCircleRotateLeft').onclick=()=>applyWorkbenchCircle({rotationDelta:-15});$('spreadCircleRotateRight').onclick=()=>applyWorkbenchCircle({rotationDelta:15});$('spreadCircleFacing').onchange=()=>{if(!spreadWorkbench)return;if(!spreadWorkbench.circle)spreadWorkbench.circle={active:false,radiusPx:null,rotation:0,facing:'radial'};spreadWorkbench.circle.facing=$('spreadCircleFacing').value;if(spreadWorkbench.circle.active)applyWorkbenchCircle({facing:spreadWorkbench.circle.facing});else updateSpreadCircleUi()};$('spreadGridSize').onchange=()=>$('zone').style.setProperty('--workgrid',$('spreadGridSize').value+'px');$('spreadSnapToggle').onclick=()=>{spreadSnap=!spreadSnap;$('spreadSnapToggle').textContent='グリッド吸着：'+(spreadSnap?'ON':'OFF');$('zone').classList.toggle('spread-grid',spreadSnap)};
$('spreadRestoreLayout').onclick=()=>{if(spreadWorkbench){
 const w=spreadWorkbench;
 state.placed=state.placed.map((p,i)=>{
  const original=w.original?.[w.originalIndices?.[i]??i];
  return original?{...p,x:original.x,y:original.y,angle:original.angle,manualMoved:original.manualMoved}:p;
 });
 if(w.circle)w.circle.active=false;updateSpreadCircleUi();render();
}};
$('spreadCancel').onclick=()=>spreadEnd(true);
$('spreadIncludeAltar').onchange=()=>{if(spreadWorkbench)spreadWorkbench.altarDraft=null;};
$('spreadSave').onclick=()=>{const w=spreadWorkbench;if(!w)return;if(w.chosen.length!==state.placed.length){alert('すべてのカードを番号順にタップしてください。');return}const name=w.title.trim();if(!name){alert('スプレッド名を入力してください。');return}if(name.length>100){alert('スプレッド名は100文字以内にしてください。');return}let altar;try{if($('spreadIncludeAltar').checked)altar=w.altarDraft||captureAltar();}catch(e){alert(e.message);return}const slots=w.chosen.map((index,i)=>{const p=state.placed[index];return{x:p.x,y:p.y,angle:((Number(p.angle)||0)%360+360)%360,name:(w.names[index]||'位置'+(i+1)).trim(),frameRole:w.roles?.[index]||'card',detail:w.details?.[index]||'',...(w.fixedCards[index]?{fixedCard:{...w.fixedCards[index]}}:{})}});if(w.editingId){const idx=spreadLibrary.findIndex(v=>v.id===w.editingId);if(idx<0){alert('編集対象が見つかりません。');return}const original=spreadLibrary[idx];if(original.deal){try{TabulaSpreadDeal.normalize(original.deal,slots.length)}catch(e){alert('ディール設定の配置先が現在の枠数と一致しません。'+e.message);return}}spreadLibrary[idx]={...original,name,slots,cardSize:zoom};if($('spreadIncludeFigure').checked)spreadLibrary[idx].figure={...w.figureDraft};else delete spreadLibrary[idx].figure;if(altar)spreadLibrary[idx].altar=altar;else delete spreadLibrary[idx].altar;if(settings.spread===w.editingId)delete settings.spreadFigureOverride;try{storeSpreadLibrary()}catch(e){spreadLibrary[idx]=original;alert('変更を保存できませんでした：'+e.message);return}spreadEnd(true);if(settings.spread===w.editingId)applySpreadCardSize(w.editingId);sync();render();saveLocal();setStatus('スプレッド「'+name+'」の変更を保存しました。');return;}if(spreadLibrary.length>=TabulaSpreadStore.MAX_LIBRARY){alert('登録上限に達しています。');return}const id=newLocalSpreadId();spreadLibrary.push({id,name,slots,cardSize:zoom,...($('spreadIncludeFigure').checked?{figure:{...w.figureDraft}}:{}),...(altar?{altar}:{}),...(validStoredDeckPosition(settings.deckPosition)?{deckPosition:{...settings.deckPosition}}:{})});try{storeSpreadLibrary()}catch(e){spreadLibrary.pop();alert('保存できませんでした：'+e.message);return}spreadEnd(true);setStatus('スプレッド「'+name+'」を登録しました。')};
function editCurrentSpread(){const v=spreadLibrary.find(v=>v.id===settings.spread);if(!v){alert('登録済みスプレッドを選んでください。');return}openStoredSpreadWorkbench(v)}
const {presets,colors}=TabulaCatalog;const STORAGE_SCHEMA_VERSION=TabulaStorage.schemaVersion;const KEY='tabula_sortium_v01';/* One authoritative starting configuration for a new workspace and both reset paths.
   Mutable preference maps are recreated for every use, never shared by reference. */
const DEFAULT_SETTINGS=Object.freeze({
 deckId:'builtin',cutCount:3,shuffleMethod:'overhand',pool:'all',cardDesign:'standard',
 spread:'celtic',color:0,clothFigure:'none',clothFigureSize:76,altar:false,labels:true,crossLabelLayer:'front',
 sound:false,reversals:true,visualTheme:'classic',effectPreset:'ritual',
 dealAnimation:'standard',openMode:'auto',framesVisible:false,presetSnap:true,
 initialOrder:'random',quickWashDirection:'random',quickWashRounds:1,
 dealSkipFirst:0,dealSkipSchedule:'',dealFaceUp:false,
 cardLanguage:'original',tableCardLanguage:'linked',pipBackground:'landscape',
 deckAppearance:'standard',cardBackColor:'sepia',playingBackColor:'burgundy',playingOrientationMarks:false
});
function createDefaultSettings(overrides={}){
 return {
  ...DEFAULT_SETTINGS,
  reversalsByDeck:{},spreadDealOrders:{},compactShortcutVisibility:{},
  refillShortcutVisibility:{},deckBackColors:{builtin:'sepia'},altarVisibilityByTool:{},
  ...overrides
 };
}
let settings=createDefaultSettings();let state={deck:[],placed:[],cutStage:null,selected:null,completionShown:false,dealCheckpoint:null,removed:[],tablePiles:[]};let dualSession=null,dualSingleBackup=null,dualDealBusy=false;const DUAL_SESSION_KEY='tabula_sortium_dual_session_v1';const DUAL_RESTORE_ONCE_KEY='tabula_sortium_dual_restore_once_v1';let recipes=[{id:'single',name:'単独シャッフル',steps:[{method:'overhand',reps:1,groups:1}]}];let recipeId='single';const methods={wash:'ウォッシュ',hindu:'ヒンズー',overhand:'オーバーハンド',riffle:'リフル',pile:'パイル'};function selectedRecipe(){return recipes.find(r=>r.id===recipeId)||recipes[0]}function syncRecipes(){const el=$('shuffleRecipe');if(!el)return;el.replaceChildren(...recipes.map(r=>{const opt=document.createElement('option');opt.value=r.id;opt.textContent=r.name;return opt}));el.value=recipeId;const quick=$('quickShuffleChoice');if(quick){quick.replaceChildren();const single=recipes.find(r=>r.id==='single');const currentMethod=single?.steps?.[0]?.method||settings.shuffleMethod||'overhand';for(const [method,label] of [['hindu','ヒンズー'],['overhand','オーバーハンド'],['riffle','リフル'],['pile','パイル（山分け）']]){const option=document.createElement('option');option.value='method:'+method;option.textContent=label;quick.append(option)}const custom=recipes.filter(r=>r.id!=='single');if(custom.length){const group=document.createElement('optgroup');group.label='登録済みシャッフル手順';custom.forEach(r=>{const option=document.createElement('option');option.value='recipe:'+r.id;option.textContent=r.name;group.append(option)});quick.append(group)}const editOption=document.createElement('option');editOption.value='__edit__';editOption.textContent='手順を編集・登録…';quick.append(editOption);quick.value=recipeId==='single'?'method:'+currentMethod:'recipe:'+recipeId}const tag=$('activeRecipeLabel');if(tag){const r=selectedRecipe();tag.textContent='シャッフル手順：'+(r?r.name:'単独シャッフル');tag.title='卓上のシャッフルボタンで実行される手順';}}function shuffleStepDefaults(method){return {method,reps:1,groups:method==='pile'?4:method==='hindu'||method==='overhand'?7:1,washDirection:'random'}}
function normStep(st){return TabulaShuffle.normStep(st,methods)}
const applyShuffleMethod=TabulaShuffle.applyShuffleMethod;
const washSequence=TabulaShuffle.washSequence;
function recipeEditor(){const recipe=selectedRecipe();const editing=recipe.id!=='single';let steps=recipe.steps.map(x=>normStep(x));let h='<h2>'+(editing?'シャッフル手順の編集':'シャッフル手順の登録')+'</h2><p class="note">方式ごとに設定項目が変わります。登録済みの手順は内容を上書き保存できます。</p><label class="field">名前<input id="recipeName" maxlength="70" value="'+escapeHTML(editing?recipe.name:'新しい手順')+'"></label><div id="recipeSteps"></div><div class="row"><button id="addRecipeStep" type="button">工程を追加</button><button id="saveRecipe" class="primary" type="button">'+(editing?'変更を保存':'名前を付けて保存')+'</button>'+(editing?'<button id="saveRecipeAs" type="button">別名で保存</button><button id="deleteRecipeInEditor" type="button">この手順を削除</button>':'')+'</div>';modal(h);

function readSteps(){const root=$('recipeSteps');if(!root)return;root.querySelectorAll('.recipe-step').forEach(row=>{const i=Number(row.dataset.i),st=steps[i];for(const field of ['reps','groups']){const el=row.querySelector('[data-field="'+field+'"]');if(el)st[field]=Math.max(1,Number(el.value)||1)}const dir=row.querySelector('[data-field="washDirection"]');if(dir)st.washDirection=dir.value})}
function draw(){const root=$('recipeSteps');root.innerHTML=steps.map((st,i)=>{const isWash=st.method==='wash',isPile=st.method==='pile',isPackets=st.method==='hindu'||st.method==='overhand';const label=isWash?'混合巡回数':isPackets?'巡回数':'シャッフル回数';const extra=isPile?'<label>分割数<input type="number" data-field="groups" min="2" max="12" value="'+st.groups+'"></label>':isPackets?'<label>取り分け回数<input type="number" data-field="groups" min="1" max="30" value="'+st.groups+'"></label>':isWash?'<label>混合方式<select data-field="washDirection"><option value="random" '+(st.washDirection==='random'?'selected':'')+'>ランダム</option><option value="cw" '+(st.washDirection==='cw'?'selected':'')+'>右回転</option><option value="ccw" '+(st.washDirection==='ccw'?'selected':'')+'>左回転</option><option value="alternate" '+(st.washDirection==='alternate'?'selected':'')+'>交互回転</option></select></label>':'';return '<div class="recipe-step" data-i="'+i+'"><b>'+(i+1)+'.</b><select class="recipe-method" data-i="'+i+'">'+Object.entries(methods).map(([v,n])=>'<option value="'+v+'" '+(st.method===v?'selected':'')+'>'+n+'</option>').join('')+'</select><label>'+label+'<input type="number" data-field="reps" min="1" max="100" value="'+st.reps+'"></label>'+(extra||'<span class="recipe-extra-empty" aria-hidden="true"></span>')+'<button type="button" class="recipe-remove" data-i="'+i+'">×</button></div>'}).join('');root.querySelectorAll('.recipe-remove').forEach(b=>b.onclick=()=>{readSteps();if(steps.length<=1)return;steps.splice(+b.dataset.i,1);draw()});root.querySelectorAll('.recipe-method').forEach(el=>el.onchange=()=>{readSteps();steps[+el.dataset.i]=shuffleStepDefaults(el.value);draw()})}
$('addRecipeStep').onclick=()=>{readSteps();steps.push(shuffleStepDefaults('overhand'));draw()};
function storeRecipe(asNew){readSteps();steps=steps.map(normStep);if(steps.reduce((n,x)=>n+x.reps,0)>100){alert('合計100巡以下にしてください。');return}const name=$('recipeName').value.trim();if(!name){alert('手順の名前を入力してください。');return}const existing=recipes.find(r=>r.name===name&&r.id!==(asNew?'':recipe.id));if(existing){alert(asNew?'別名で保存するには、現在の手順とは異なる新しい名前を入力してください。':'同じ名前の登録手順がすでにあります。別の名前にしてください。');$('recipeName').focus();$('recipeName').select();return}if(editing&&!asNew){recipe.name=name;recipe.steps=steps;recipeId=recipe.id;}else{let id='recipe_'+Date.now();while(recipes.some(r=>r.id===id))id+='_1';recipes.push({id,name,steps});recipeId=id;}syncRecipes();saveLocal();closeModal();setStatus('シャッフル手順「'+name+'」を'+(editing&&!asNew?'更新':'登録')+'しました。')}
$('saveRecipe').onclick=()=>storeRecipe(false);if(editing){$('saveRecipeAs').onclick=()=>storeRecipe(true);$('deleteRecipeInEditor').onclick=()=>{if(!confirm('登録済みシャッフル手順「'+recipe.name+'」を削除しますか？ この操作は取り消せません。'))return;recipes=recipes.filter(r=>r.id!==recipe.id);recipeId='single';syncRecipes();saveLocal();closeModal();setStatus('シャッフル手順「'+recipe.name+'」を削除しました。')}}draw()}
function escapeHTML(t){return String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}function runRecipe(manual=false,workflowOptions=null){if(document.getElementById('physicalCutOverlay')){setStatus('カット中はウォッシュ・シャッフルできません。');workflowOptions?.onComplete?.(false);return;}if(shuffleBusy){workflowOptions?.onComplete?.(false);return}if(state.deck.length<2){setStatus('シャッフルには2枚以上必要です。');workflowOptions?.onComplete?.(false);return}const recipe=workflowOptions?.recipeId?recipes.find(r=>r.id===workflowOptions.recipeId):selectedRecipe();if(!recipe){setStatus('指定されたシャッフル手順が見つかりません。');workflowOptions?.onComplete?.(false);return false}shuffleBusy=true;updateStandaloneAvailability();let i=0;const next=()=>{if(i>=recipe.steps.length){shuffleBusy=false;updateStandaloneAvailability();render();saveLocal();play('shuffle');setStatus('「'+recipe.name+'」の手順を完了しました。');workflowOptions?.onComplete?.(true);return}const st=normStep(recipe.steps[i++]),reps=st.reps;let round=0;const perform=()=>{if(round>=reps){next();return}const current=round++;const direction=st.washDirection==='alternate'?(current%2===0?'cw':'ccw'):st.washDirection;setStatus('工程 '+i+'/'+recipe.steps.length+'：'+methods[st.method]+' '+round+'/'+reps+(st.method==='wash'?'巡 · '+({random:'ランダム',cw:'右回転',ccw:'左回転',alternate:'交互回転'})[direction]:st.method==='pile'?'回 · '+st.groups+'分割':st.method==='hindu'||st.method==='overhand'?'巡 · '+st.groups+'回取り分け':'回'));animateShuffle(st.method,()=>{state.deck=applyShuffleMethod(state.deck.slice(),st,manual,current);if(settings.reversals&&st.method==='wash')state.deck.forEach(c=>{if(Math.random()<.45)c.reversed=Math.random()<.5});perform()},manual,{direction,piles:st.groups})};perform()};next()}
// View state is independent of a reading, card sizes, and future deck instances.
const TABLE_CAMERA_KEY='tabula_table_camera_v1';
let tableCamera={scale:1,x:0,y:0};
try{const v=JSON.parse(localStorage.getItem(TABLE_CAMERA_KEY)||'null');if(v&&[v.scale,v.x,v.y].every(Number.isFinite))tableCamera={scale:Math.max(1,Math.min(4,v.scale)),x:v.x,y:v.y}}catch(e){}
function mobileCameraEnabled(){return window.matchMedia('(pointer:coarse)').matches&&Math.min(window.screen.width||window.innerWidth,window.screen.height||window.innerHeight)<=780}
let mobileTableCamera={...tableCamera},cameraWasEnabled=null;
let resettingAllData=false;
function saveTableCamera(){if(resettingAllData||!mobileCameraEnabled())return;mobileTableCamera={...tableCamera};try{localStorage.setItem(TABLE_CAMERA_KEY,JSON.stringify(tableCamera))}catch(e){}}
function clampTableCamera(){
 const surface=$('surface'),stage=$('stage');
 const mx=Math.max(0,(surface.offsetWidth*tableCamera.scale-stage.clientWidth)/2+10),my=Math.max(0,(surface.offsetHeight*tableCamera.scale-stage.clientHeight)/2+10);
 tableCamera.x=Math.max(-mx,Math.min(mx,tableCamera.x));tableCamera.y=Math.max(-my,Math.min(my,tableCamera.y));
 if(tableCamera.scale===1)tableCamera.x=tableCamera.y=0;
}
function applyTableCamera(){
 const enabled=mobileCameraEnabled();
 if(enabled!==cameraWasEnabled){
  if(enabled)tableCamera={...mobileTableCamera};
  else{if(cameraWasEnabled!==false)mobileTableCamera={...tableCamera};tableCamera={scale:1,x:0,y:0};}
  cameraWasEnabled=enabled;
 }
 if(!enabled&&desktopTableEnabled()){tableCamera={scale:desktopTableScale(),x:desktopTablePan.x,y:desktopTablePan.y};}
 const help=document.querySelector('.camera-help');if(help)help.hidden=!enabled;
 const output=$('tableZoomLabel');if(output)output.hidden=!enabled;
 $('zoomReset').textContent='標準';$('zoomReset').title='カードサイズを標準に戻す';
 $('zoomIn').title='カードサイズを大きくする';$('zoomOut').title='カードサイズを小さくする';
 $('stage').classList.toggle('mobile-camera-enabled',enabled);
 clampTableCamera();if(!enabled&&desktopTableEnabled()){desktopTablePan={x:tableCamera.x,y:tableCamera.y};}
 $('surface').style.transform=`translate(${tableCamera.x}px,${tableCamera.y}px) scale(${tableCamera.scale})`;
 const label=$('tableZoomLabel');if(label)label.textContent=Math.round(tableCamera.scale*100)+'%';
 syncCardSizeButtonState();
}
function zoomTableAt(scale,clientX,clientY){
 if(!mobileCameraEnabled())return;
 const r=$('stage').getBoundingClientRect(),px=clientX-r.left-r.width/2,py=clientY-r.top-r.height/2;
 const next=Math.max(1,Math.min(4,scale)),ratio=next/tableCamera.scale;
 tableCamera.x=px-(px-tableCamera.x)*ratio;tableCamera.y=py-(py-tableCamera.y)*ratio;tableCamera.scale=next;applyTableCamera();
}
function resetTableCamera(){tableCamera={scale:1,x:0,y:0};applyTableCamera();saveTableCamera()}
function installTableCamera(){
 const stage=$('stage');
 // The tabletop itself captures touch gestures; this separate button
 // remains accessible even when the tabletop fills a landscape phone.
 const landscapeEscape=document.createElement('button');
 landscapeEscape.type='button';landscapeEscape.id='landscapeScrollControls';
 landscapeEscape.className='landscape-scroll-controls';
 landscapeEscape.textContent='操作へ ↓';
 landscapeEscape.setAttribute('aria-label','卓の下の操作ボタンへ移動');
 landscapeEscape.onclick=()=>{
  const actions=[...document.querySelectorAll('.table-shortcuts')].find(el=>el.getClientRects().length);
  if(!actions)return;
  // Reveal the entire five-button row near the bottom of the viewport,
  // keeping as much of the tabletop visible above it as possible.
  const bottom=actions.getBoundingClientRect().bottom+window.scrollY;
  const viewportHeight=window.visualViewport?.height||window.innerHeight;
  window.scrollTo({top:Math.max(0,bottom-viewportHeight+16),behavior:'smooth'});
 };
 stage.closest('.stage-shell').append(landscapeEscape);
 $('zoomReset').textContent='全体';$('zoomReset').title='卓全体を表示';$('zoomIn').title='卓を拡大';$('zoomOut').title='卓を縮小';
 const label=document.createElement('output');label.id='tableZoomLabel';label.setAttribute('aria-label','卓の表示倍率');$('zoomReset').after(label);
 const help=document.createElement('div');help.className='camera-help';help.textContent='2本指で拡大 ／ 拡大後は卓の余白を1本指で移動 ／ 全景で戻る';stage.closest('.stage-shell').after(help);
 const host=$('cardDesign').closest('section');const field=document.createElement('label');field.className='field camera-card-size';field.textContent='カードサイズ';const size=document.createElement('input');size.type='range';size.id='cardSizeScale';size.min='0.8';size.max='2.3';size.step='0.05';
 try{const saved=localStorage.getItem('tabula_card_size_v2');const v=saved===null?NaN:Number(saved);if(v>=.8&&v<=2.3)zoom=v}catch(e){}size.value=zoom;size.setAttribute('aria-label','カードサイズ');size.oninput=()=>{setCardSize(Number(size.value));render();applyTableCamera();if(!spreadWorkbench)saveLocal()};field.append(size);host.append(field);
 const touches=new Map();let gesture=null,blocked=false,mousePan=null,oneFingerPan=null,suppressClickUntil=0,firstCard=null;
 function cancelCardGesture(){
  cancelCardLongPress();if(firstCard&&state.placed[firstCard.index]){const p=state.placed[firstCard.index];p.x=firstCard.x;p.y=firstCard.y;if(firstCard.manualMoved===undefined)delete p.manualMoved;else p.manualMoved=firstCard.manualMoved;const node=$('zone').querySelector(`[data-index="${firstCard.index}"]`);if(node){node.style.left=p.x+'%';node.style.top=`calc(${p.y}% + ${cardDisplayLiftPx(p)}px)`;}}
  drag?.untrack?.();clearStackIntent(drag);clearPileDropTarget();drag=null;dragMoved=false;clearDeckPreview();stage.querySelectorAll('.dragging').forEach(n=>n.classList.remove('dragging'));refreshTableLabels();
 }
 function resetCameraGesture(){
  const ids=[...touches.keys(),oneFingerPan?.id,mousePan?.id].filter(id=>id!=null);
  if(firstCard&&drag)cancelCardGesture();
  touches.clear();gesture=null;blocked=false;oneFingerPan=null;mousePan=null;firstCard=null;suppressClickUntil=0;
  stage.classList.remove('camera-moving');
  for(const id of ids){try{if(stage.hasPointerCapture(id))stage.releasePointerCapture(id)}catch(e){}}
  saveTableCamera();
 }
 const recovery=document.createElement('button');
 recovery.type='button';recovery.textContent='全景に戻る';recovery.setAttribute('aria-label','卓の拡大と移動を解除して全景に戻る');
 recovery.style.cssText='position:absolute;right:8px;bottom:8px;z-index:100;min-height:36px;touch-action:manipulation';
 stage.closest('.stage-shell').append(recovery);
 function syncRecovery(){recovery.hidden=!mobileCameraEnabled()||tableCamera.scale<=1}
 recovery.onclick=()=>{resetCameraGesture();resetTableCamera();syncRecovery()};
 // Modal dialogs can interrupt a captured touch before its final event reaches the stage.
 document.addEventListener('close',e=>{if(e.target instanceof HTMLDialogElement)resetCameraGesture()},true);
 // Custom overlays and tool/table transitions can also interrupt a gesture.
 const modalBg=$('modalBg');
 let modalWasOpen=modalBg.classList.contains('open');
 new MutationObserver(()=>{const open=modalBg.classList.contains('open');if(open!==modalWasOpen){modalWasOpen=open;resetCameraGesture()}}).observe(modalBg,{attributes:true,attributeFilter:['class']});
 let cameraContextKey=null;
 window.addEventListener('tabula:tool-context',e=>{const next=JSON.stringify([e.detail?.id,e.detail?.tableId]);if(next!==cameraContextKey){cameraContextKey=next;resetCameraGesture()}});
 window.addEventListener('blur',resetCameraGesture);
 window.addEventListener('pagehide',resetCameraGesture);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)resetCameraGesture()});
 stage.addEventListener('lostpointercapture',e=>{if(e.target===stage&&(touches.has(e.pointerId)||oneFingerPan?.id===e.pointerId||mousePan?.id===e.pointerId))resetCameraGesture()});
 function pair(){const [a,b]=[...touches.values()];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}}
 function startPair(){const p=pair(),r=stage.getBoundingClientRect();gesture={...p,scale:tableCamera.scale,localX:(p.x-r.left-r.width/2-tableCamera.x)/tableCamera.scale,localY:(p.y-r.top-r.height/2-tableCamera.y)/tableCamera.scale}}
 function stopEvent(e){e.preventDefault();e.stopImmediatePropagation()}
 stage.addEventListener('pointerdown',e=>{
  // The placement menu is independently scrollable and must not start
  // the tabletop camera's drag or pinch capture.
  if(e.target.closest('#placementToolsContent'))return;
  if(!mobileCameraEnabled()||pilePlacementArmed)return;
  if(e.pointerType==='touch'){
   // A new primary contact always starts a fresh gesture. On mobile Safari,
   // a cancelled/captured pointer can otherwise leave an orphaned ID in the
   // gesture map and incorrectly suppress every later card tap and drag.
   if(e.isPrimary){
    resetCameraGesture();
   }
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(touches.size===1){blocked=false;const card=e.target.closest('.card');const index=card?Number(card.dataset.index):-1;const p=state.placed[index];firstCard=p?{index,x:p.x,y:p.y,manualMoved:p.manualMoved}:null;}
   if(touches.size===1&&tableCamera.scale>1&&!e.target.closest('.card,.table-pile,#deck,.slot,.altar-object,.instrument-lot-paper,.lot-bundle,button,input,select,textarea,a')&&!instrumentOwnsPointer(e)){oneFingerPan={id:e.pointerId,x:e.clientX,y:e.clientY,viewX:tableCamera.x,viewY:tableCamera.y,moved:false};stage.setPointerCapture(e.pointerId);stopEvent(e);}
   if(touches.size>=2){oneFingerPan=null;blocked=true;cancelCardGesture();startPair();stage.classList.add('camera-moving');for(const id of touches.keys()){try{stage.setPointerCapture(id)}catch(e){}}stopEvent(e)}
  }else if(e.button===1){cancelCardGesture();mousePan={id:e.pointerId,x:e.clientX,y:e.clientY,viewX:tableCamera.x,viewY:tableCamera.y};stage.setPointerCapture(e.pointerId);stage.classList.add('camera-moving');stopEvent(e)}
 },true);
 stage.addEventListener('pointermove',e=>{
  if(!mobileCameraEnabled()||pilePlacementArmed)return;
  if(touches.has(e.pointerId))touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(blocked&&touches.has(e.pointerId)){if(touches.size>=2&&gesture){const p=pair(),r=stage.getBoundingClientRect();tableCamera.scale=Math.max(1,Math.min(4,gesture.scale*p.d/gesture.d));tableCamera.x=p.x-r.left-r.width/2-gesture.localX*tableCamera.scale;tableCamera.y=p.y-r.top-r.height/2-gesture.localY*tableCamera.scale;applyTableCamera()}stopEvent(e)}
  else if(oneFingerPan&&oneFingerPan.id===e.pointerId){const dx=e.clientX-oneFingerPan.x,dy=e.clientY-oneFingerPan.y;if(Math.hypot(dx,dy)>4)oneFingerPan.moved=true;if(oneFingerPan.moved){tableCamera.x=oneFingerPan.viewX+dx;tableCamera.y=oneFingerPan.viewY+dy;stage.classList.add('camera-moving');applyTableCamera()}stopEvent(e)}
  else if(mousePan&&mousePan.id===e.pointerId){tableCamera.x=mousePan.viewX+e.clientX-mousePan.x;tableCamera.y=mousePan.viewY+e.clientY-mousePan.y;applyTableCamera();stopEvent(e)}
 },true);
 function end(e){
  if(!mobileCameraEnabled()||pilePlacementArmed)return;
  if(touches.has(e.pointerId))touches.delete(e.pointerId);
  if(blocked){suppressClickUntil=Date.now()+450;stopEvent(e);if(touches.size>=2)startPair();else gesture=null;if(!touches.size){blocked=false;firstCard=null;stage.classList.remove('camera-moving');saveTableCamera()}else if(touches.size===1&&e.type==='pointerup'&&tableCamera.scale>1){const [id,p]=touches.entries().next().value;blocked=false;firstCard=null;oneFingerPan={id,x:p.x,y:p.y,viewX:tableCamera.x,viewY:tableCamera.y,moved:true}}}
  if(oneFingerPan&&oneFingerPan.id===e.pointerId){const moved=oneFingerPan.moved;oneFingerPan=null;stage.classList.remove('camera-moving');saveTableCamera();if(moved)suppressClickUntil=Date.now()+450;else if(e.type==='pointerup'){state.selected=null;updateCardSelection()}stopEvent(e)}
  if(mousePan&&mousePan.id===e.pointerId){mousePan=null;suppressClickUntil=Date.now()+450;stage.classList.remove('camera-moving');saveTableCamera();stopEvent(e)}
 }
 stage.addEventListener('pointerup',end,true);stage.addEventListener('pointercancel',end,true);
 // Pointer capture may end outside the stage (or after a card is re-rendered).
 // Forget only tracked stage touches; unrelated UI pointers are untouched.
 function releaseOrphanedTouch(e){
  if(!touches.has(e.pointerId))return;
  touches.delete(e.pointerId);
  if(!touches.size){
   blocked=false;gesture=null;oneFingerPan=null;firstCard=null;
   stage.classList.remove('camera-moving');
   saveTableCamera();
  }
 }
 window.addEventListener('pointerup',releaseOrphanedTouch);
 window.addEventListener('pointercancel',releaseOrphanedTouch);
 stage.addEventListener('click',e=>{if(mobileCameraEnabled()&&!pilePlacementArmed&&(blocked||Date.now()<suppressClickUntil))stopEvent(e)},true);
 stage.addEventListener('wheel',e=>{
  if(!mobileCameraEnabled())return;
  if(e.ctrlKey||e.metaKey){stopEvent(e);zoomTableAt(tableCamera.scale*Math.exp(-e.deltaY*.002),e.clientX,e.clientY);saveTableCamera()}
  else if(tableCamera.scale>1){stopEvent(e);const unit=e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1;tableCamera.x-=(e.shiftKey?e.deltaY:e.deltaX)*unit;tableCamera.y-=(e.shiftKey?0:e.deltaY)*unit;applyTableCamera();saveTableCamera()}
 },{passive:false,capture:true});
 window.addEventListener('resize',()=>{resetCameraGesture();applyTableCamera();syncRecovery()});
 new MutationObserver(syncRecovery).observe($('surface'),{attributes:true,attributeFilter:['style']});applyTableCamera();syncRecovery();
}

// Discrete desktop views use real layout dimensions, with document scrolling only.
const DESKTOP_TABLE_VIEWS={full:{label:'全景',scale:1},zoom:{label:'近景',scale:1.5},close:{label:'接写',scale:2}};
let desktopTableView='full',desktopTablePan={x:0,y:0},desktopZoomStep=1;
try{const v=JSON.parse(localStorage.getItem('tabula_desktop_table_pan_v1')||'null');if(v&&[v.x,v.y].every(Number.isFinite))desktopTablePan={x:v.x,y:v.y}}catch(e){}
function saveDesktopTablePan(){try{localStorage.setItem('tabula_desktop_table_pan_v1',JSON.stringify(desktopTablePan))}catch(e){}}
try{const v=localStorage.getItem('tabula_desktop_table_view_v1');if(DESKTOP_TABLE_VIEWS[v])desktopTableView=v}catch(e){}
try{const stored=Number(localStorage.getItem('tabula_desktop_zoom_step_v1'));desktopZoomStep=stored>=1&&stored<=6?Math.min(4,Math.round(stored)):({full:1,zoom:2,close:4}[desktopTableView]||1)}catch(e){}
function desktopTableEnabled(){return window.innerWidth>780&&!mobileCameraEnabled()}
const DESKTOP_ZOOM_SCALES=[1,1.3,1.6,2];function desktopTableScale(){return desktopTableEnabled()?DESKTOP_ZOOM_SCALES[desktopZoomStep-1]:1}
function applyDesktopTableView(){
 const enabled=desktopTableEnabled();document.body.classList.toggle('pc-table-view',enabled);document.body.classList.toggle('pc-table-expanded',enabled&&desktopZoomStep>1);
 document.body.style.setProperty('--desktop-table-scale',String(desktopTableScale()));
 const base=Math.min(740,Math.max(260,window.innerWidth-340));document.body.style.setProperty('--desktop-table-width',base+'px');
 const group=$('desktopTableViews');if(group){group.hidden=!enabled;group.querySelectorAll('button[data-distance]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.distance)===desktopZoomStep)));}
}
// Camera capture runs before the instrument's own pointer handlers.
function instrumentOwnsPointer(e){
 const engine=window.TabulaDiceTable;
 return !!(document.body.classList.contains('tabula-dice-mode')&&engine?.snapshot?.()?.held)
  ||!!(document.body.classList.contains('tabula-shared-dice-present')&&engine?.hitsTableDie?.(e.clientX,e.clientY))
  ||!!sharedToolAtPoint(e);
}
function installDesktopTableViews(){
 const group=document.createElement('div');group.id='desktopTableViews';group.setAttribute('role','group');group.setAttribute('aria-label','卓を見る距離');const viewLabel=document.createElement('span');viewLabel.className='table-view-label';viewLabel.textContent='卓';viewLabel.setAttribute('aria-hidden','true');group.append(viewLabel);
 const labels=['卓全体（100%）','少し近づく（130%）','近づく（160%）','細部を見る（200%）'];
 for(let step=1;step<=4;step++){
  const button=document.createElement('button');button.type='button';button.dataset.distance=step;if(step===1)button.id='tableViewReset';
  button.title=labels[step-1];button.setAttribute('aria-label',labels[step-1]);
  const height=12+(step-1)*5;button.style.setProperty('--card-icon-height',height+'px');button.style.setProperty('--card-icon-width',(height*22/32)+'px');
  button.innerHTML='<svg viewBox="0 0 26 36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="2" y="2" width="22" height="32" rx="2"/><path d="m13 12 4 6-4 6-4-6z" stroke-width="1"/></svg>';
  button.onclick=()=>{const previous=desktopZoomStep;desktopZoomStep=step;desktopTableView=step===1?'full':'zoom';if(step===1)desktopTablePan={x:0,y:0};else desktopTablePan={x:desktopTablePan.x*DESKTOP_ZOOM_SCALES[step-1]/DESKTOP_ZOOM_SCALES[previous-1],y:desktopTablePan.y*DESKTOP_ZOOM_SCALES[step-1]/DESKTOP_ZOOM_SCALES[previous-1]};try{localStorage.setItem('tabula_desktop_zoom_step_v1',String(step))}catch(e){}applyDesktopTableView();applyTableCamera();render();saveDesktopTablePan();};
  group.append(button);
 }
  // Grab only bare tabletop space; cards and inspection retain their own events.
 const stage=$('stage');let backgroundPan=null,backgroundMoved=false;
 stage.addEventListener('pointerdown',e=>{
  backgroundMoved=false;
  if(e.button!==0||e.pointerType==='touch'||!desktopTableEnabled()||desktopTableScale()<=1||e.target.closest('.card,.table-pile,#deck,.slot,.altar-object,.instrument-lot-paper,.lot-bundle,button,input,select,textarea,a')||instrumentOwnsPointer(e))return;
  backgroundPan={id:e.pointerId,x:e.clientX,y:e.clientY,panX:desktopTablePan.x,panY:desktopTablePan.y};stage.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();
 },true);
 stage.addEventListener('pointermove',e=>{
  if(!backgroundPan||backgroundPan.id!==e.pointerId)return;
  const dx=e.clientX-backgroundPan.x,dy=e.clientY-backgroundPan.y;
  if(Math.hypot(dx,dy)>4)backgroundMoved=true;
  if(backgroundMoved){document.body.classList.add('pc-table-dragging');desktopTablePan={x:backgroundPan.panX+dx,y:backgroundPan.panY+dy};applyTableCamera();}
  e.preventDefault();e.stopImmediatePropagation();
 },true);
 function endBackgroundPan(e){if(!backgroundPan||backgroundPan.id!==e.pointerId)return;backgroundPan=null;saveDesktopTablePan();document.body.classList.remove('pc-table-dragging');e.preventDefault();e.stopImmediatePropagation()}
 stage.addEventListener('pointerup',endBackgroundPan,true);stage.addEventListener('pointercancel',endBackgroundPan,true);
 function resetBackgroundPan(){const id=backgroundPan?.id;backgroundPan=null;backgroundMoved=false;document.body.classList.remove('pc-table-dragging');if(id!=null){try{if(stage.hasPointerCapture(id))stage.releasePointerCapture(id)}catch(e){}saveDesktopTablePan()}}
 stage.addEventListener('lostpointercapture',e=>{if(e.target===stage&&backgroundPan?.id===e.pointerId)resetBackgroundPan()});
 window.addEventListener('blur',resetBackgroundPan);
 window.addEventListener('pagehide',resetBackgroundPan);
 window.addEventListener('resize',resetBackgroundPan);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)resetBackgroundPan()});
 document.addEventListener('close',e=>{if(e.target instanceof HTMLDialogElement)resetBackgroundPan()},true);
 new MutationObserver(resetBackgroundPan).observe($('modalBg'),{attributes:true,attributeFilter:['class']});
 window.addEventListener('tabula:tool-context',resetBackgroundPan);
 stage.addEventListener('click',e=>{if(backgroundMoved&&!e.target.closest('.card,#deck,button')){e.preventDefault();e.stopImmediatePropagation();backgroundMoved=false}},true);

 $('zoomReset').after(group);window.addEventListener('resize',()=>{applyDesktopTableView();applyTableCamera();render()});applyDesktopTableView();
}

let customIds=cards.map(c=>c.id);
let deckLibrary=TabulaDeckStore.read(localStorage,cards);
function activeDeck(){return deckLibrary.find(d=>d.id===settings.deckId)||null}
const BUILTIN_PLAYING=TabulaDeckBlueprint.builtInPlaying;const BUILTIN_LENORMAND=TabulaLenormand.blueprint;
function activeBlueprint(){return blueprintFor(settings.deckId)}
// The reversal preference belongs to each deck identity, not to the tabletop.
// Only the two built-in Tarot choices start enabled; every playing/custom deck starts disabled.
function initialDeckSettings(id){
 const deckId=id||DEFAULT_SETTINGS.deckId;
 return {
  pool:deckId===BUILTIN_PLAYING.id?'fiftyTwo':'all',
  reversals:deckId==='builtin'||deckId==='simple',
  cardBackColor:deckId===BUILTIN_LENORMAND.id?'green':DEFAULT_SETTINGS.cardBackColor,
  cardDesign:deckId==='simple'||!!blueprintFor(deckId)?'simple':'standard'
 };
}
function defaultReversalsForDeck(id){return initialDeckSettings(id).reversals}
function reversalsForDeck(id,preferences=settings){
 const map=preferences.reversalsByDeck;
 return map&&typeof map==='object'&&!Array.isArray(map)&&typeof map[id]==='boolean'
  ?map[id]:defaultReversalsForDeck(id);
}
function syncDeckReversals(){
 if(liveCombinedRegistry())return;
 settings.reversals=reversalsForDeck(settings.deckId||'builtin');
}
function setDeckReversals(enabled){
 const id=settings.deckId||'builtin';
 const map=settings.reversalsByDeck;
 settings.reversalsByDeck={...(map&&typeof map==='object'&&!Array.isArray(map)?map:{}),[id]:!!enabled};
 settings.reversals=!!enabled;
}
function isPlayingBlueprint(b){return !!b&&(b.id===BUILTIN_PLAYING.id||b.playingFamily===true)}
function isLenormandBlueprint(b){return !!b&&(b.id===BUILTIN_LENORMAND.id||b.lenormandFamily===true)}
function activeBlueprintNameSet(blueprint=activeBlueprint(),preferences=settings){
 if(!blueprint)return 'primary';
 const selected=preferences.blueprintNameSets?.[blueprint.id]||'primary';
 return TabulaDeckBlueprint.nameSets(blueprint).some(s=>s.id===selected)?selected:'primary';
}
function workingCards(){
 const blueprint=activeBlueprint();
 return blueprint?blueprintCards(blueprint):cards;
}
function blueprintCards(blueprint,preferences=settings){
 if(blueprint.lotStock)return blueprint.cards.map(c=>({...c,group:'other',suit:null,symbol:'',rankLabel:String(c.number??'')}));
 const suits=new Map(blueprint.suits.map(s=>[s.id,s]));
 const ranks=new Map(blueprint.ranks.map(r=>[r.id,r]));
 const nameSet=activeBlueprintNameSet(blueprint,preferences);
 return TabulaDeckBlueprint.generate(blueprint).map(c=>{
  const suit=suits.get(c.suitId),rank=ranks.get(c.rankId);
  return {...c,name:isPlayingBlueprint(blueprint)?(c.names?.[nameSet]||(nameSet==='primary'?c.name:TabulaDeckBlueprint.playingName(c,nameSet))):TabulaDeckBlueprint.nameOf(c,nameSet),group:c.kind==='joker'?'joker':TabulaDeckBlueprint.isPlayingCourt(c)?'court':'minor',suit:c.suitId||null,symbol:c.symbol||suit?.symbol||'✦',
   number:rank?.order||0,rankLabel:c.number??rank?.label??'',cardColor:c.cardColor||suit?.color||'black'};
 });
}
function workingCard(id){return workingCards().find(c=>c.id===id)||null}
function effectiveCardLanguage(){return activeDeck()?.language||settings.cardLanguage||'original'}
function effectivePipBackground(){return activeDeck()?.pipBackground||settings.pipBackground||'landscape'}
function displayCard(c){if(activeBlueprint())return workingCard(c.id)||c;const original=cards.find(v=>v.id===c.id)||c,d=activeDeck();return {...original,name:d?.names?.[original.id]||TabulaDeckStore.translatedName(original,effectiveCardLanguage()),number:original.group==='major'&&d&&Object.hasOwn(d.majorNumbers,original.id)?d.majorNumbers[original.id]:original.number}}
function tableCardName(c){const lang=settings.tableCardLanguage||'linked';if(activeBlueprint()){if(activeBlueprint().id===BUILTIN_PLAYING.id&&lang!=='linked')return TabulaDeckBlueprint.playingName(c,lang);return displayCard(c).name;}return lang==='linked'?displayCard(c).name:TabulaDeckStore.translatedName(c,lang)}
function storeDeckLibrary(){try{TabulaDeckStore.write(localStorage,deckLibrary,cards);return true}catch(e){setStatus('デッキの保存に失敗しました。');return false}}

// The quick menu mirrors the original selector; the existing deck transition
// remains the only place that changes cards and asks for confirmation.
function cardStockLabel(definitionId,config,ids=[],combined=null){
 if(combined)return {name:'結合デッキ',detail:'全'+combined.sources.reduce((n,source)=>n+source.instances.length,0)+'枚'};
 const bp=blueprintFor(definitionId);
 const name=definitionId==='builtin'?'TABULA TAROT':definitionId==='simple'?'シンプル・タロット':bp?.name||deckLibrary.find(d=>d.id===definitionId)?.name||'カード';
 const pool=config?.pool||'all',count=cardsForPool(definitionId,pool,ids,bp).length;
 const labels={major:'大アルカナ',minor:'小アルカナ',court:'コートカード',fiftyTwo:'ジョーカーなし',piquet32:'ピケ',russian36:'36枚組（6〜A）',euchre24:'ユーカー',latin40:'40枚組',custom:'任意選択'};
 return {name,detail:pool==='all'?'全'+count+'枚':(labels[pool]||'選択カード')+'（'+count+'枚）'};
}
function liveCardStockLabel(){return cardStockLabel(settings.deckId,settings,customIds,liveCombinedRegistry())}
function syncLiveCardStockLabel(){
 const name=$('toolbarDeckName'),button=$('toolbarDeckButton');
 if(!name||!button||!activeToolId().startsWith('card:')||spreadWorkbench)return;
 const label=liveCardStockLabel();
 const main=document.createElement('span'),detail=document.createElement('span');
 main.className='toolbar-stock-name';main.textContent=label.name;
 detail.className='toolbar-stock-detail';detail.textContent=label.detail;
 name.replaceChildren(main,detail);
 button.title=label.name+' — '+label.detail;
}
function concreteToolName(kind,definitionId,snapshot){
 if(kind==='lot')return window.TabulaLotWorkspace?.displayName?.()||'籤';
 const names={normal:'ダイス',astro:'アストロダイス',iching:'易占ダイス',calendar:'暦占ダイス',platonic:'プラトンダイス'};
 return window.TabulaDiceWorkspace?.displayName?.(snapshot,definitionId)||names[definitionId]||'ダイス';
}
function refreshToolbarDeckPicker(){
 const root=$('toolbarDeckPicker'),menu=$('toolbarDeckMenu'),button=$('toolbarDeckButton'),name=$('toolbarDeckName'),source=$('deckLibrarySelect');
 if(!root||!menu||!button||!name||!source)return;
 const diceActive=document.body.classList.contains('tabula-dice-mode');
 const lotActive=document.body.classList.contains('tabula-lot-mode');
 const empty=activeToolId()==='empty:';
 const selected=diceActive||lotActive||empty?null:source.value;
 const entries=[...source.options],definitions=entries.filter(o=>!o.value.startsWith('combined:'));
 const chosen=entries.find(o=>o.value===selected);
 if(empty){name.textContent='占具を選択';button.title='卓に占具を追加する'}else if(lotActive||diceActive){const label=concreteToolName(lotActive?'lot':'dice',activeToolId().split(':')[1],activeDiceSnapshot());name.textContent=label;button.title='使用する道具：'+label}else{
  syncLiveCardStockLabel();
 }
 button.disabled=!!dualSession&&!isIndependentTables();
 menu.replaceChildren();
 const standardIds=new Set(['builtin',BUILTIN_PLAYING.id,BUILTIN_LENORMAND.id]);
 function heading(label){
  const title=document.createElement('div');title.className='toolbar-deck-group';title.textContent=label;menu.append(title);
 }
 function appendDeckGroup(label,options){
  if(!options.length)return;
  heading(label);
  for(const option of options){
   const choice=document.createElement('button');choice.type='button';choice.className='toolbar-deck-option';
   choice.setAttribute('role','menuitemradio');choice.setAttribute('aria-checked',String(option.value===selected));
   choice.dataset.deckId=option.value;choice.textContent=option.text;choice.tabIndex=-1;
   if(option.value===selected)choice.classList.add('selected');
   choice.addEventListener('click',()=>{
    closeToolbarDeckMenu(true);
    if(inventory){window.TabulaTableTools.replaceSharedTool('card:'+option.value);return;}
    if(diceActive||lotActive||empty||isIndependentTables()){
     window.TabulaTableTools?.switchTool('card:'+option.value);
     return;
    }
    if(option.value===source.value)return;
    source.value=option.value;
    source.dispatchEvent(new Event('change',{bubbles:true}));
    refreshToolbarDeckPicker();
   });
   menu.append(choice);
  }
 }
 const inventory=window.TabulaTableTools?.sharedInventory();
 if(inventory?.tools.length){
  heading(inventory.tools.length>1?'卓上の占具':'現在の占具');
  const cardCount=inventory.tools.filter(t=>t.kind==='card').length;
  const counts=new Map(),ordinals=new Map();
  for(const tool of inventory.tools)counts.set(tool.definitionId,(counts.get(tool.definitionId)||0)+1);
  for(const tool of inventory.tools){
   const row=document.createElement('div');row.className='toolbar-shared-tool-row';row.setAttribute('role','presentation');
   const choice=document.createElement('button');choice.type='button';choice.className='toolbar-deck-option';
   choice.setAttribute('role','menuitemradio');choice.tabIndex=-1;
   const active=tool.id===inventory.activeId;
   choice.setAttribute('aria-checked',String(active));choice.classList.toggle('selected',active);
   choice.dataset.toolInstanceId=tool.id;
   const ordinal=(ordinals.get(tool.definitionId)||0)+1;ordinals.set(tool.definitionId,ordinal);
   const w=tool.kind==='card'&&tool.id!==liveCardInstanceId?parkedCardTools.tools.find(t=>t.id===tool.id)?.state:null;
   const stock=tool.kind==='card'?(w?cardStockLabel(tool.definitionId,w.settings,w.customIds,w.combined):liveCardStockLabel()):null;
   const base=stock?stock.name:concreteToolName(tool.kind,tool.definitionId,mainToolState.dice);
   const label=base+((counts.get(tool.definitionId)||0)>1?' #'+ordinal:'')+(stock?' — '+stock.detail:'');
   choice.textContent=label;choice.title=active?'操作中：'+label:'操作対象にする：'+label;
   choice.addEventListener('click',()=>{closeToolbarDeckMenu(true);window.TabulaTableTools.selectSharedTool(tool.id)});
   row.append(choice);
   {
    const remove=document.createElement('button');remove.type='button';remove.className='toolbar-deck-option toolbar-shared-remove';
    remove.setAttribute('role','menuitem');remove.tabIndex=-1;remove.dataset.removeSharedTool=tool.id;
    remove.textContent='×';remove.title=label+'を片付ける';remove.setAttribute('aria-label',remove.title);
    remove.addEventListener('click',()=>{closeToolbarDeckMenu(true);window.TabulaTableTools.removeSharedTool(tool.id,label)});
    row.append(remove);
   }
   menu.append(row);
  }
 }
 if(inventory&&!diceActive&&!lotActive&&!empty){
  const combined=liveCombinedRegistry(),ordinary=inventory.tools.filter(t=>t.kind==='card'&&!t.definitionId.startsWith('combined:'));
  if(combined||ordinary.length>=2){const choice=document.createElement('button');choice.type='button';choice.className='toolbar-deck-option';choice.setAttribute('role','menuitem');choice.tabIndex=-1;choice.textContent=combined?'結合デッキを分離…':'カードデッキを結合…';choice.onclick=()=>{closeToolbarDeckMenu(true);openCardComposition()};menu.append(choice)}
 }
 appendDeckGroup(empty?'占具を選択':inventory?'占具を交換':'TABULA DECKS',definitions.filter(o=>standardIds.has(o.value)));
 if(!button.disabled){
  const tools=TabulaToolCapabilities.menuTools({additionalTable:!!dualSession});
  if(tools.length&&!inventory)heading('その他の占具');
  for(const profile of tools){
   const spec=profile.selection,active=profile.kind==='dice'?diceActive:profile.kind==='lot'?lotActive:false;
   const direct=spec.mode==='direct',choice=document.createElement('button');choice.type='button';choice.className='toolbar-deck-option';
   choice.setAttribute('role',direct?'menuitemradio':'menuitem');choice.tabIndex=-1;
   if(direct){choice.setAttribute('aria-checked',String(active));if(active)choice.classList.add('selected')}
   choice.textContent=active&&spec.activeLabel?spec.activeLabel:spec.label;
   choice.addEventListener('click',()=>{
    closeToolbarDeckMenu(true);
    if(!inventory){if(!direct||!active)window.TabulaToolWorkspace?.select(profile.kind);return}
    if(profile.kind==='dice')window.TabulaDiceWorkspace.chooseSet((target,snapshot)=>window.TabulaTableTools.replaceSharedTool(target,snapshot));
    else if(!active)window.TabulaTableTools.replaceSharedTool('lot:draw');
   });
   menu.append(choice);
  }
 }
 appendDeckGroup('ユーザー作成占具',definitions.filter(o=>o.value!=='simple'&&!standardIds.has(o.value)));
 if(inventory&&!empty){
  const group=document.createElement('details');group.className='toolbar-add-tools';
  const summary=document.createElement('summary');summary.textContent='＋ 別の占具を追加…';group.append(summary);
  for(const option of definitions.filter(o=>o.value!=='simple')){
   const choice=document.createElement('button');choice.type='button';choice.className='toolbar-deck-option';choice.dataset.addSharedCard=option.value;
   choice.textContent='＋ '+option.text;choice.addEventListener('click',()=>{closeToolbarDeckMenu(true);window.TabulaTableTools.addSharedCard(option.value)});group.append(choice);
  }
  if(!inventory.tools.some(t=>t.kind==='dice')){
   const choice=document.createElement('button');choice.type='button';choice.className='toolbar-deck-option';choice.textContent='＋ ダイスを追加…';choice.onclick=()=>{closeToolbarDeckMenu(true);window.TabulaDiceWorkspace.chooseSet()};group.append(choice);
  }
  if(!inventory.tools.some(t=>t.kind==='lot')){
   const choice=document.createElement('button');choice.type='button';choice.className='toolbar-deck-option';choice.textContent='＋ 籤を追加';choice.onclick=()=>{closeToolbarDeckMenu(true);window.TabulaTableTools.switchTool('lot:draw')};group.append(choice);
  }
  menu.append(group);
 }
}
function closeToolbarDeckMenu(restoreFocus=false){
 const root=$('toolbarDeckPicker'),menu=$('toolbarDeckMenu'),button=$('toolbarDeckButton');
 if(!root||!menu||!button)return;
 menu.hidden=true;button.setAttribute('aria-expanded','false');if(restoreFocus)button.focus();
}
function installToolbarDeckPicker(){
 const root=document.createElement('div');root.id='toolbarDeckPicker';root.className='toolbar-deck-picker';
 root.innerHTML='<button type="button" id="toolbarDeckButton" aria-haspopup="menu" aria-expanded="false" aria-controls="toolbarDeckMenu" aria-label="使用する道具を選択"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="4" width="12" height="16" rx="2"/><rect x="7" y="2" width="12" height="16" rx="2"/></svg><span id="toolbarDeckName"></span><span class="toolbar-deck-chevron" aria-hidden="true">▾</span></button><div id="toolbarDeckMenu" class="toolbar-deck-menu" role="menu" aria-label="使用する道具" hidden></div>';
 const button=root.querySelector('button'),menu=root.querySelector('[role="menu"]');
 button.addEventListener('click',()=>{if(button.disabled)return;const opening=menu.hidden;closeToolbarDeckMenu();if(opening){refreshToolbarDeckPicker();menu.hidden=false;button.setAttribute('aria-expanded','true');menu.scrollTop=0;(menu.querySelector('.selected')||menu.querySelector('button'))?.focus({preventScroll:true});}});
 root.addEventListener('keydown',e=>{if(menu.hidden)return;const options=[...menu.querySelectorAll('button, summary')].filter(n=>!n.disabled&&(!n.closest('details:not([open])')||n.tagName==='SUMMARY'));const index=options.indexOf(document.activeElement);
  if(e.key==='Escape'){e.preventDefault();closeToolbarDeckMenu(true);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();options[(index+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();}
  else if(e.key==='Home'||e.key==='End'){e.preventDefault();options[e.key==='Home'?0:options.length-1]?.focus();}
  else if(e.key==='Tab')closeToolbarDeckMenu();
 });
 document.addEventListener('pointerdown',e=>{if(!root.contains(e.target))closeToolbarDeckMenu();});
 refreshToolbarDeckPicker();
 return root;
}
function refreshDeckPicker(){independentDeckChoices();const picker=$('deckLibrarySelect');if(!picker)return;picker.replaceChildren(new Option('TABULA TAROT（78枚）','builtin'),new Option(BUILTIN_PLAYING.name+'（54枚）',BUILTIN_PLAYING.id),new Option(BUILTIN_LENORMAND.name,BUILTIN_LENORMAND.id));for(const d of deckLibrary)picker.add(new Option(d.name+'（'+d.included.length+'枚）',d.id));if(globalThis.TabulaDeckBlueprint)for(const d of TabulaDeckBlueprint.load())picker.add(new Option(d.name+'（'+TabulaDeckBlueprint.generate(d).length+'枚）',d.id));for(const v of lotStockSets())picker.add(new Option(v.name+'（'+v.items.length+'本・山札）','instrument:'+TabulaContentIdentity.key(v.identity)));const combined=liveCombinedRegistry();if(combined)picker.add(new Option('結合デッキ（'+combined.sources.reduce((n,s)=>n+s.instances.length,0)+'枚）',settings.deckId));picker.value=combined?settings.deckId:activeBlueprint()?.id||activeDeck()?.id||'builtin';refreshToolbarDeckPicker();}
let audioCtx=null,zoom=defaultCardSize(),drag=null,dragMoved=false;const rnd=TabulaShuffle.rnd;
const randomize=TabulaShuffle.randomize;
// French-suited historic packs. Each list identifies actual ranks, never an
// arbitrary number of cards. Presets apply only to the built-in 52-card pack.
const PLAYING_POOL_RANKS=Object.freeze({
  piquet32:[1,7,8,9,10,11,12,13],
  russian36:[1,6,7,8,9,10,11,12,13],
  euchre24:[1,9,10,11,12,13],
  latin40:[1,2,3,4,5,6,7,11,12,13]
});
function selectBlueprintCards(blueprint,pool,ids){
 const available=blueprintCards(blueprint);
 if(pool==='custom'){
  const selected=new Set(ids);
  return available.filter(c=>selected.has(c.id));
 }
 const builtIn=isPlayingBlueprint(blueprint);
 const ranks=builtIn?PLAYING_POOL_RANKS[pool]:null;
 if(ranks)return available.filter(c=>c.rankId&&ranks.includes(Number(c.rankId.slice(1))));
 if(builtIn&&pool==='fiftyTwo')return available.filter(c=>c.kind!=='joker');
 return available;
}
function cardsForPool(deckId,pool,ids=[],blueprint=blueprintFor(deckId)){
 if(blueprint)return selectBlueprintCards(blueprint,pool,ids);
 const registered=deckLibrary.find(deck=>deck.id===deckId);
 return TabulaCardRules.selectCards(cards,pool,ids).filter(card=>!registered||registered.included.includes(card.id));
}
function selectedCards(){
 const blueprint=activeBlueprint();
 const selected=cardsForPool(settings.deckId,settings.pool,customIds,blueprint);
 return blueprint?selected:selected.sort((a,b)=>a.group==='major'&&b.group==='major'?((displayCard(a).number??-1)-(displayCard(b).number??-1)):0);
}
function cardPoolOptions(deckId,blueprint=blueprintFor(deckId)){
 if(isPlayingBlueprint(blueprint))return [
  ['all','全54枚（ジョーカー2枚）'],['fiftyTwo','52枚（ジョーカーなし）'],
  ['russian36','36枚（6〜A）'],['piquet32','32枚（7〜A／ピケ）'],
  ['euchre24','24枚（9〜A）'],['latin40','40枚（A・2〜7・J/Q/K）'],
  ['custom','任意に選択…']
 ];
 if(blueprint)return [['all','デッキ全'+TabulaDeckBlueprint.generate(blueprint).length+'枚'],['custom','任意に選択…']];
 const tarotPools=[['all','タロット全',78],['major','大アルカナ',22],['minor','小アルカナ',56],['court','コートカード',16]];
 const registered=deckLibrary.some(deck=>deck.id===deckId);
 return [...tarotPools.flatMap(([pool,label,total])=>{
  const count=registered?cardsForPool(deckId,pool).length:total;
  return count?[[pool,(registered&&pool==='all'?'収録カード全':label)+count+'枚']]:[];
 }),['custom','任意に選択…']];
}
function syncCardPoolOptions(select,options){
 if(select.options.length!==options.length||[...select.options].some((option,i)=>option.value!==options[i][0]||option.textContent!==options[i][1]))
  select.replaceChildren(...options.map(([value,label])=>new Option(label,value)));
}
// Ordered stock is an explicit deck-level policy. For the playing deck:
// NDO: two Jokers, Spades A-K, Diamonds A-K, Clubs K-A, Hearts K-A.
// Existing subsets retain their relative positions in that full order.
function orderedCardIds(mode,deckId=settings.deckId){
 const blueprint=blueprintFor(deckId);
 if(isPlayingBlueprint(blueprint)&&mode==='ordered'){
  const suits=[['spades',false],['diamonds',false],['clubs',true],['hearts',true]];
  return ['playing-joker-1','playing-joker-2',...suits.flatMap(([suit,reverse])=>{
   const ranks=Array.from({length:13},(_,i)=>i+1);
   if(reverse)ranks.reverse();
   return ranks.map(rank=>'c_'+suit+'_r'+rank);
  })];
 }
 if(blueprint)return TabulaDeckBlueprint.generate(blueprint).map(c=>c.id);
 return cards.map(c=>c.id);
}
function sortPhysicalCards(items,mode,deckId=settings.deckId){
 const order=orderedCardIds(mode,deckId);
 const indices=new Map(order.map((id,i)=>[id,i]));
 return items.slice().sort((a,b)=>(indices.get(a.id)??Number.MAX_SAFE_INTEGER)-(indices.get(b.id)??Number.MAX_SAFE_INTEGER))
  .map(c=>({...c,reversed:false}));
}function setStatus(t){$('status').textContent=t}function play(type,volume=1){if(!settings.sound)return;try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();const t=audioCtx.currentTime,osc=audioCtx.createOscillator(),g=audioCtx.createGain();osc.type='triangle';osc.frequency.setValueAtTime(type==='flip'?360:160,t);osc.frequency.exponentialRampToValueAtTime(type==='flip'?180:90,t+.06);g.gain.setValueAtTime(.065*volume,t);g.gain.exponentialRampToValueAtTime(.001,t+.075);osc.connect(g);g.connect(audioCtx.destination);osc.start(t);osc.stop(t+.085)}catch(e){}}
// Prepare audio in the direct click gesture; animationend may run after the
// browser's autoplay permission window. No audible sound is played here.
function prepareOpeningSound(){if(!settings.sound)return;try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});}catch(e){}}
let diceImpactNoise,lastDiceImpact=-Infinity;
function playDiceImpact(strength){
 if(!settings.sound||audioCtx?.state!=='running')return;
 const time=audioCtx.currentTime;
 if(time-lastDiceImpact<.085)return;
 try{
  if(!diceImpactNoise){
   diceImpactNoise=audioCtx.createBuffer(1,Math.ceil(audioCtx.sampleRate*.055),audioCtx.sampleRate);
   const samples=diceImpactNoise.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  const strike=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter();
  const tap=audioCtx.createOscillator(),tapLevel=audioCtx.createGain(),envelope=audioCtx.createGain();
  strike.buffer=diceImpactNoise;
  filter.type='bandpass';filter.frequency.value=1200+1300*strength;filter.Q.value=.65;
  tap.type='triangle';tap.frequency.value=190+55*strength+Math.random()*45;
  tapLevel.gain.setValueAtTime(.42,time);
  tapLevel.gain.exponentialRampToValueAtTime(.004,time+.024);
  envelope.gain.setValueAtTime(.043*strength,time);
  envelope.gain.exponentialRampToValueAtTime(.0001,time+.05);
  strike.connect(filter);filter.connect(envelope);
  tap.connect(tapLevel);tapLevel.connect(envelope);
  envelope.connect(audioCtx.destination);
  strike.start(time);tap.start(time);tap.stop(time+.05);
  lastDiceImpact=time;
 }catch(e){}
}
function soundAtAnimationEnd(node,animationName,volume=1){
 if(!node||!settings.sound)return;
 node.addEventListener('animationend',event=>{
  if(event.target===node&&event.animationName===animationName)play('flip',volume);
 },{once:false});
}
function freshStandaloneStock(){
 const randomOrder=settings.initialOrder==='random';
 const combined=liveCombinedRegistry();
 if(combined){const stock=TabulaPhysicalIdentity.nextCombinedReading(state,combined.sources,{reversals:randomOrder&&settings.reversals,orderedIds:randomOrder?null:source=>orderedCardIds('ordered',source.original.definitionId)});return randomOrder?randomize(stock):stock}
 const stock=TabulaPhysicalIdentity.nextReading(state,selectedCards(),{reversals:randomOrder&&settings.reversals});
 return randomOrder?randomize(stock):sortPhysicalCards(stock,settings.initialOrder);
}
function restoreEmptyStandaloneStock(){
 if(dualSession||isDiceTool(activeToolId())||state.deck.length||state.placed.length
    ||(state.removed||[]).length||(state.tablePiles||[]).some(pile=>pile.cards.length))return;
 const deck=freshStandaloneStock();
 if(!deck.length){
  setStatus('山札を復元できませんでした。「使用する道具」でカード構成を選び直してください。');
  return;
 }
 state.deck=deck;state.dealCheckpoint=null;
 render();
 if(saveLocal())setStatus('カード構成から山札を復元しました（'+deck.length+'枚）。');
}
function initialize(){
 clearTableUndo();
 // A new reading uses the selected spread's saved/default card size.
 applySpreadCardSize(settings.spread);
 if(dualSession){
  if(dualBusy())return;
  // A new reading operates only on the selected table. Another table may
  // retain cards from this same shared physical deck.
  if(state.placed.length||(state.removed||[]).length||(state.tablePiles||[]).some(p=>p.cards.length)){
   if(!dualCollect())return;
  }
  // Preserve the selected frame presentation when starting a new reading.
  initializePresetFrames(state,settings.spread);
  state.deck=settings.initialOrder==='random'
   ?randomize(state.deck.map(c=>({...c,reversed:settings.reversals?Math.random()<.5:false})))
   :sortPhysicalCards(state.deck,settings.initialOrder).map(c=>settings.reversals?c:{...c,reversed:false});
  state.dealCheckpoint=null;state.cutStage=null;state.selected=null;state.completionShown=false;
  render();dualSave();
  setStatus('新しい占いを始めました。山札 '+state.deck.length+'枚。');
  return;
 }
 // Preserve the selected frame presentation when starting a new reading.
 state={deck:freshStandaloneStock(),
  placed:[],cutStage:null,selected:null,completionShown:false,dealCheckpoint:null,removed:[],tablePiles:[]};initializePresetFrames(state,settings.spread);render();setStatus(`新しい占いを始めました（山札${state.deck.length}枚）。`);saveLocal()}function defaultDealOrder(spread){return TabulaCardRules.defaultDealOrder(presets,spread)}
function getDealOrder(spread=settings.spread){
 const order=TabulaCardRules.getDealOrder(presets,spread,settings.spreadDealOrders);
 // Four Seasons has ten physical frames but exactly six automatic deal targets.
 return spread==='fourSeasons'?order.filter(i=>i>=0&&i<6):order;
}
function parseDealOrderInput(raw,spread=settings.spread){return TabulaCardRules.parseDealOrderInput(raw,presets,spread)}
function syncDealOrderField(){const el=$('spreadDealOrder'),help=$('spreadOrderHelp'),reset=$('resetSpreadDealOrder');if(!el)return;const spread=settings.spread,count=getSlots().length;el.disabled=spread==='free'||spread==='fourSeasons';reset.disabled=spread==='free'||spread==='fourSeasons';el.value=spread==='free'?'':getDealOrder().map(n=>n+1).join(', ');help.textContent=spread==='fourSeasons'?'フォー・シーズンズでは①〜⑥にのみ配札します。':spread==='free'?'自由配置では配札位置の指定順はありません。':`位置番号1〜${count}を並べ替えます。カードの意味・結果番号はそのままです。`}
function anchoredPileAtSlot(slot){
 return (state.tablePiles||[]).find(pile=>pile.slot===slot)||null;
}
function occupiedSpreadSlots(){
 return new Set([
  ...state.placed.map(card=>card.slot),
  ...(state.tablePiles||[]).filter(pile=>pile.cards.length>0).map(pile=>pile.slot)
 ].filter(Number.isInteger));
}
function hasOccupiedSpreadSlot(slot){return occupiedSpreadSlots().has(slot)}
function nextDealSlot(){const occupied=occupiedSpreadSlots();return getDealOrder().find(slot=>!occupied.has(slot))??-1}
function arrangementOrder(){
 const slots=getSlots();
 const keys=settings.spread==='monteCarlo'?getDealOrder().map(i=>'slot:'+i):TabulaTableArrangement.locationOrder(state,slots,slots.length?getDealOrder():[]);
 const preference=document.getElementById('arrangementOrderChoice')?.value||'defined';
 if(preference!=='spatial')return keys;
 const point=key=>{
  if(key.startsWith('slot:')){const p=slots[Number(key.slice(5))];return{x:p.x,y:p.y}}
  const p=state.tablePiles.find(p=>p.id===key.slice(5));return{x:p.x,y:p.y};
 };
 return keys.map((key,i)=>({key,i,p:point(key)}))
  .sort((a,b)=>a.p.y-b.p.y||a.p.x-b.p.x||a.i-b.i)
  .map(v=>v.key);
}

// Monte Carlo uses the same fixed-slot arrangement engine as the manual
// controls, but presents each physical move instead of teleporting the grid.
/* Validate a proposed table arrangement in the physical workspace before
   altering the active view. This also protects the other table's inventory. */
function assertArrangementSafe(nextState){
 if(!dualSession)return;
 const proposed=dualClone(dualSession);
 proposed.piles[proposed.activePile]=dualClone(nextState.deck);
 const table=proposed.tables[proposed.activeTable];
 table.placed=dualClone(nextState.placed);
 table.removed=dualClone(nextState.removed||[]);
 table.tablePiles=dualClone(nextState.tablePiles||[]);
 TabulaMultiWorkspace.validate(proposed);
}
async function animateMonteArrangement(action,order){
 if(autoDealBusy||openingBusy)return;
 const slots=getSlots();
 const before=state.placed.map((c,i)=>({key:c.instanceId||c.id,slot:c.slot,index:i}));
 const initialCount=before.filter(c=>Number.isInteger(c.slot)).length;
 const originalSpread=settings.spread;
 const initialDeck=state.deck.length;
 const result=action==='compact'
  ?TabulaTableArrangement.compact(state,slots,order)
  :TabulaTableArrangement.refill(state,slots,order,{faceUp:settings.dealFaceUp===true});
 const count=action==='compact'?result.moves:result.dealt;
 assertArrangementSafe(result.state);
 if(!count){setStatus(action==='compact'?'詰め直す空き位置がありません。':'補充する空き位置がないか、山札がありません。');return}
 const oldPositions=new Map();
 if(action==='compact'){
  const nodes=[...$('zone').querySelectorAll('.card[data-index]')];
  for(const item of before){
   if(!Number.isInteger(item.slot))continue;
   const node=nodes.find(n=>Number(n.dataset.index)===item.index);
   if(node)oldPositions.set(item.key,node.getBoundingClientRect());
  }
 }
 autoDealBusy=true;
 try{
  // Commit one atomic arrangement result. Animation only changes presentation.
  state.placed=result.state.placed;
  state.tablePiles=result.state.tablePiles;
  state.deck=result.state.deck;
  state.selected=null;state.completionShown=false;
  render();saveLocal();
  if(action==='compact'){
   const motions=[];
   for(let i=0;i<state.placed.length;i++){
    const card=state.placed[i],key=card.instanceId||card.id;
    const old=oldPositions.get(key);
    if(!old||!Number.isInteger(card.slot))continue;
    const node=$('zone').querySelector('.card[data-index="'+i+'"]');
    if(!node||!node.animate)continue;
    const next=node.getBoundingClientRect();
    const dx=old.left-next.left,dy=old.top-next.top;
    if(Math.abs(dx)+Math.abs(dy)<2)continue;
    const motion=node.animate(
     [{transform:'translate('+dx+'px,'+dy+'px) '+getComputedStyle(node).transform},{transform:getComputedStyle(node).transform}],
     {duration:650,delay:motions.length*190,easing:'cubic-bezier(.2,.7,.2,1)'});
    motions.push(motion.finished.catch(()=>{}));
   }
   play('deal');
   await Promise.all(motions);
  }else{
   // The stock has already been updated atomically; animate each newly dealt
   // card from its physical deck position with the existing arrival motion.
   const oldKeys=new Set(before.map(c=>c.key));
   const newCards=state.placed.map((c,i)=>({c,i})).filter(v=>!oldKeys.has(v.c.instanceId||v.c.id));
   const deckRect=$('deck').getBoundingClientRect();
   for(const {i} of newCards){const node=$('zone').querySelector('.card[data-index="'+i+'"]');if(node)node.style.visibility='hidden'}
   for(const {i} of newCards){
    if(settings.spread!==originalSpread)break;
    const node=$('zone').querySelector('.card[data-index="'+i+'"]');if(node)node.style.visibility='';
    await animateCardFromDeck(i,deckRect);
    play('deal');
    await new Promise(resolve=>setTimeout(resolve,45));
   }
  }
  if(settings.spread===originalSpread)maybeTriggerCompletionEffect();
  if(settings.spread===originalSpread)setStatus(action==='compact'
   ?count+'か所を順番に詰め直しました。'
   :count+'か所に山札から補充しました。');
 }finally{autoDealBusy=false}
}
function executeArrangement(action){
 if(spreadWorkbench){setStatus('スプレッド編集中は整理できません。');return}
 if(autoDealBusy||openingBusy||shuffleBusy||dualDealBusy||state.cutStage){setStatus('配札やカードの開封が終わってから操作してください。');return}
 const order=arrangementOrder();
 if(!order.length){setStatus('配置枠がありません。「＋ 束を置く」から作成できます。');return}
 if(settings.spread==='monteCarlo'&&action==='compact'){animateMonteArrangement(action,order).catch(e=>setStatus(e.message));return}
 try{
  const result=action==='compact'
   ?TabulaTableArrangement.compact(state,getSlots(),order)
   :TabulaTableArrangement.refill(state,getSlots(),order,{faceUp:settings.dealFaceUp===true});
  const count=action==='compact'?result.moves:result.dealt;
  assertArrangementSafe(result.state);
  if(!count){setStatus(action==='compact'?'詰め直す空き位置がありません。':'補充する空き位置がないか、山札がありません。');return}
  state.placed=result.state.placed;
  state.tablePiles=result.state.tablePiles;
  state.deck=result.state.deck;
  state.selected=null;
  state.completionShown=false;
  play('deal');commitTableChange();
  setStatus(action==='compact'?count+'か所のカードを指定順に詰め直しました。':count+'か所の空き位置に山札から補充しました。');
 }catch(e){setStatus(e.message)}
}

function alignRegisteredSpreadPositions(){
 if(spreadWorkbench)return;
 const slots=getSlots();
 for(const card of state.placed){
  if(card.manualMoved||!Number.isInteger(card.slot)||!slots[card.slot])continue;
  const slot=slots[card.slot];card.x=slot.x;card.y=slot.y;
  if(card.origin){card.origin.x=slot.x;card.origin.y=slot.y;}
 }
 for(const pile of state.tablePiles||[]){
  if(pile.manualMoved||!Number.isInteger(pile.slot)||!slots[pile.slot])continue;
  pile.x=slots[pile.slot].x;pile.y=slots[pile.slot].y;
 }
}
function initializePresetFrames(target,spreadId){
 const slots=presets[spreadId]||[];
 if(!Array.isArray(target.tablePiles))target.tablePiles=[];
 slots.forEach((slot,i)=>{
  const role=slot.frameRole;
  if(!role||role==='card'||target.tablePiles.some(p=>p.slot===i))return;
  if(!['pile','tableau','foundation','waste','discard'].includes(role))return;
  let n=1;while(target.tablePiles.some(p=>p.id==='pile-'+n))n++;
  target.tablePiles.push({id:'pile-'+n,slot:i,x:slot.x,y:slot.y,role,fan:{dx:0,dy:0},cards:[]});
 });
}
function activeGridCardWidth(m){
 const sources=dualSession?.mixed?['A','B']:[dualSession?.activePile||null];
 return Math.max(...sources.map(source=>m.w*(appearanceForPile(source)==='pocket'?.82:1)));
}
function getSlots(){
 if(spreadWorkbench)return [];
 // Responsive projections must never mutate shared preset definitions.
 let slots=(presets[settings.spread]||[]).map(slot=>({...slot}));
 if(window.innerWidth>780){
  const m=metrics();
  slots=TabulaSpreadGeometry.fitGridColumns(slots,m.z.width,activeGridCardWidth(m));
 }
 // Mobile Grand Tableau: make horizontal and vertical edge gaps equal in pixels.
 // Use actual rendered card dimensions rather than percentage-point guesses.
 if(window.innerWidth<=780&&(settings.spread==='grandTableau8'||settings.spread==='grandTableau9')){
  const m=metrics(),cols=settings.spread==='grandTableau8'?8:9;
  if(m.z.width>0&&m.z.height>0){
   const rowStepPx=m.z.height*.171;
   const gapPx=rowStepPx-m.h;
   const colStepPercent=100*(m.w+gapPx)/m.z.width;
   slots.forEach((slot,i)=>{
    const centeredCol=settings.spread==='grandTableau8'&&i>=32?i-33.5:(i%cols)-(cols-1)/2;
    slot.x=50+centeredCol*colStepPercent;
   });
   // Existing cards on registered slots should follow the same responsive grid.
   for(const card of state.placed){
    if(card.manualMoved||!Number.isInteger(card.slot)||!slots[card.slot])continue;
    card.x=slots[card.slot].x;
    if(card.origin)card.origin.x=card.x;
   }
   for(const pile of state.tablePiles||[]){
    if(pile.manualMoved||!Number.isInteger(pile.slot)||!slots[pile.slot])continue;
    pile.x=slots[pile.slot].x;
   }
  }
 }
 // Card-relative slot offsets allow intentional overlap with readable labels.
 // Applied to spread data rather than hardcoding a specific spread.
 if(slots.some(slot=>Number.isFinite(slot.offsetCardHeightsY)&&slot.offsetCardHeightsY!==0)){
  const m=metrics(),height=m.z.height;
  if(height>0)slots.forEach(slot=>{
   if(Number.isFinite(slot.offsetCardHeightsY))
    slot.y+=slot.offsetCardHeightsY*m.h/height*100;
  });
 }
 if(settings.spread==='waiteCeltic'&&state.waiteFacing==='left'&&slots[4]&&slots[5]){
  const former={x:slots[4].x,y:slots[4].y};
  slots[4].x=slots[5].x;slots[4].y=slots[5].y;
  slots[5].x=former.x;slots[5].y=former.y;
 }
 return slots;
}function metrics(){const rect=$('zone').getBoundingClientRect();const z={width:$('zone').offsetWidth,height:$('zone').offsetHeight};const scale=zoom;const pc=window.innerWidth>780;const w=Math.min(z.width*(pc?.129:.12),z.height*(pc?.268:.25),pc?92:85)*scale;return{w,h:w*1.52,z:rect}}const TABULA_TAROT_IMAGES={"major_00":"images/decks/tabula-tarot/base/major_00.webp","major_01":"images/decks/tabula-tarot/base/major_01.webp","major_02":"images/decks/tabula-tarot/base/major_02.webp","major_03":"images/decks/tabula-tarot/base/major_03.webp","major_04":"images/decks/tabula-tarot/base/major_04.webp","major_05":"images/decks/tabula-tarot/base/major_05.webp","major_06":"images/decks/tabula-tarot/base/major_06.webp","major_07":"images/decks/tabula-tarot/base/major_07.webp","major_08":"images/decks/tabula-tarot/base/major_08.webp","major_09":"images/decks/tabula-tarot/base/major_09.webp","major_10":"images/decks/tabula-tarot/base/major_10.webp","major_11":"images/decks/tabula-tarot/base/major_11.webp","major_12":"images/decks/tabula-tarot/base/major_12.webp","major_13":"images/decks/tabula-tarot/base/major_13.webp","major_14":"images/decks/tabula-tarot/base/major_14.webp","major_15":"images/decks/tabula-tarot/base/major_15.webp","major_16":"images/decks/tabula-tarot/base/major_16.webp","major_17":"images/decks/tabula-tarot/base/major_17.webp","major_18":"images/decks/tabula-tarot/base/major_18.webp","major_19":"images/decks/tabula-tarot/base/major_19.webp","major_20":"images/decks/tabula-tarot/base/major_20.webp","major_21":"images/decks/tabula-tarot/base/major_21.webp","wands_14":"images/decks/tabula-tarot/base/wands_14.webp","wands_13":"images/decks/tabula-tarot/base/wands_13.webp","wands_12":"images/decks/tabula-tarot/base/wands_12.webp","wands_11":"images/decks/tabula-tarot/base/wands_11.webp","cups_14":"images/decks/tabula-tarot/base/cups_14.webp","cups_13":"images/decks/tabula-tarot/base/cups_13.webp","cups_12":"images/decks/tabula-tarot/base/cups_12.webp","cups_11":"images/decks/tabula-tarot/base/cups_11.webp","swords_14":"images/decks/tabula-tarot/base/swords_14.webp","swords_13":"images/decks/tabula-tarot/base/swords_13.webp","swords_12":"images/decks/tabula-tarot/base/swords_12.webp","swords_11":"images/decks/tabula-tarot/base/swords_11.webp","pentacles_14":"images/decks/tabula-tarot/base/pentacles_14.webp","pentacles_13":"images/decks/tabula-tarot/base/pentacles_13.webp","pentacles_12":"images/decks/tabula-tarot/base/pentacles_12.webp","pentacles_11":"images/decks/tabula-tarot/base/pentacles_11.webp","wands_01":"images/decks/tabula-tarot/base/wands_01.webp","wands_02":"images/decks/tabula-tarot/base/wands_02.webp","wands_03":"images/decks/tabula-tarot/base/wands_03.webp","wands_04":"images/decks/tabula-tarot/base/wands_04.webp","wands_05":"images/decks/tabula-tarot/base/wands_05.webp","wands_06":"images/decks/tabula-tarot/base/wands_06.webp","wands_07":"images/decks/tabula-tarot/base/wands_07.webp","wands_08":"images/decks/tabula-tarot/base/wands_08.webp","wands_09":"images/decks/tabula-tarot/base/wands_09.webp","wands_10":"images/decks/tabula-tarot/base/wands_10.webp","cups_01":"images/decks/tabula-tarot/base/cups_01.webp","cups_02":"images/decks/tabula-tarot/base/cups_02.webp","cups_03":"images/decks/tabula-tarot/base/cups_03.webp","cups_04":"images/decks/tabula-tarot/base/cups_04.webp","cups_05":"images/decks/tabula-tarot/base/cups_05.webp","cups_06":"images/decks/tabula-tarot/base/cups_06.webp","cups_07":"images/decks/tabula-tarot/base/cups_07.webp","cups_08":"images/decks/tabula-tarot/base/cups_08.webp","cups_09":"images/decks/tabula-tarot/base/cups_09.webp","cups_10":"images/decks/tabula-tarot/base/cups_10.webp","swords_01":"images/decks/tabula-tarot/base/swords_01.webp","swords_02":"images/decks/tabula-tarot/base/swords_02.webp","swords_03":"images/decks/tabula-tarot/base/swords_03.webp","swords_04":"images/decks/tabula-tarot/base/swords_04.webp","swords_05":"images/decks/tabula-tarot/base/swords_05.webp","swords_06":"images/decks/tabula-tarot/base/swords_06.webp","swords_07":"images/decks/tabula-tarot/base/swords_07.webp","swords_08":"images/decks/tabula-tarot/base/swords_08.webp","swords_09":"images/decks/tabula-tarot/base/swords_09.webp","swords_10":"images/decks/tabula-tarot/base/swords_10.webp","pentacles_01":"images/decks/tabula-tarot/base/pentacles_01.webp","pentacles_02":"images/decks/tabula-tarot/base/pentacles_02.webp","pentacles_03":"images/decks/tabula-tarot/base/pentacles_03.webp","pentacles_04":"images/decks/tabula-tarot/base/pentacles_04.webp","pentacles_05":"images/decks/tabula-tarot/base/pentacles_05.webp","pentacles_06":"images/decks/tabula-tarot/base/pentacles_06.webp","pentacles_07":"images/decks/tabula-tarot/base/pentacles_07.webp","pentacles_08":"images/decks/tabula-tarot/base/pentacles_08.webp","pentacles_09":"images/decks/tabula-tarot/base/pentacles_09.webp","pentacles_10":"images/decks/tabula-tarot/base/pentacles_10.webp"};
function tabletopFaceMarkup(c,appearance,config,blueprint,definition){
 if(blueprint)return blueprintCardMarkup(c,blueprint,config);
 if(config.cardDesign==='standard'&&TABULA_TAROT_IMAGES[c.id])return cardArtworkMarkup(finishedCardSource(c,true,appearance,definition,config)).replace('class="card-art"','class="card-art tarot-face-art"');
 const original=cards.find(v=>v.id===c.id)||c;
 const display={...original,name:definition?.names?.[original.id]||TabulaDeckStore.translatedName(original,definition?.language||config.cardLanguage||'original'),number:original.group==='major'&&definition&&Object.hasOwn(definition.majorNumbers,original.id)?definition.majorNumbers[original.id]:original.number};
 return simpleCardMarkup(display);
}
function cardMark(c,appearance='standard'){return tabletopFaceMarkup(displayCard(c),appearance,settings,activeBlueprint(),activeDeck())}
function blueprintCardMarkup(c,blueprint=activeBlueprint(),preferences=settings){
 if(c.lotItem)return TabulaObjectView.paperFace(c.lotItem).outerHTML;
 if(c.id.startsWith('lenormand-'))return TabulaLenormand.faceMarkup(c,facePrefs.lenormand);
 const originalRank=String(c.rankLabel??'');
 const playingRank=isPlayingBlueprint(blueprint)&&/^([2-9]|10)$/.test(originalRank)&&facePrefs.playing==='roman'
  ?romanValue(Number(originalRank)):originalRank;
 const artwork=TabulaDeckBlueprint.playingFaceMarkup(c,c.symbol,c.cardColor,playingRank,preferences.playingOrientationMarks===true);
 if(artwork)return artwork;
 const line=(!c.suitId&&!c.rankId&&typeof c.oracleLine==='string')?c.oracleLine.trim():'';
 const ink=TabulaDeckBlueprint.inkColor(c.cardColor);
 if(line){
  const subtitle=String(c.rankLabel??'').trim();
  return '<div class="blueprint-card-face blueprint-oracle-face" style="color:'+ink+'"><span class="blueprint-oracle-emblem">'+escapeHTML(c.symbol||'✦')+'</span><div class="blueprint-oracle-content"><span class="blueprint-oracle-title">'+escapeHTML(c.name||'名称未設定')+'</span>'+(subtitle?'<span class="blueprint-oracle-subtitle">'+escapeHTML(subtitle)+'</span>':'')+'<span class="blueprint-oracle-rule" aria-hidden="true">◇</span><span class="blueprint-card-oracle-line">'+escapeHTML(line)+'</span></div><span class="blueprint-oracle-footer" aria-hidden="true">✦</span></div>';
 }
 return '<div class="blueprint-card-face" style="color:'+ink+'"><span class="blueprint-card-rank">'+escapeHTML(String(c.rankLabel??''))+'</span><span class="blueprint-card-symbol">'+escapeHTML(c.symbol||'✦')+'</span><span class="blueprint-card-title">'+escapeHTML(c.name||'名称未設定')+'</span></div>';
}
/* Shared by the actual table cards and the simple-deck gallery. */
// One compact, fixed-proportion design for tabletop and encyclopedia.
// Long names occupy the SAME reserved area, with adaptive type size only.
function simpleMajorTitle(name){
 const value=String(name||'').trim(),wide=(value.match(/[\u3000-\u9fff\uf900-\ufaff\u3040-\u30ff]/g)||[]).length;
 const units=wide?wide*1.75+(value.length-wide)*.95:value.length;
 let lines=[value];
 if(!wide&&units>15&&/\s/.test(value)){
  const words=value.split(/\s+/),a=[],b=[];
  let count=0;const half=value.length/2;
  for(const w of words){if(!b.length&&count<half){a.push(w);count+=w.length+1}else b.push(w)}
  if(a.length&&b.length)lines=[a.join(' '),b.join(' ')];
 }
 const max=Math.max(...lines.map(line=>line.length));
 const size=wide?(units<=7?17:units<=10?14.5:units<=13?12.5:10.5):
  (lines.length>1?(max<=12?12:10):units<=8?16:units<=12?13:units<=17?11:9);
 return {lines,size};
}
function simpleCardMarkup(c){
 if(c.group==='major'){
  const title=simpleMajorTitle(c.name);
  const lines=title.lines.map(line=>'<span>'+escapeHTML(line)+'</span>').join('');
  // Keep the numeral in the upper register and the name in a stable central
  // text field. Ornamental divider echoes the printed border.
  return '<div class="simple-card simple-major"><div class="simple-major-number">'+
   escapeHTML(faceNumber(c.number,'major'))+
   '</div><div class="simple-major-name" style="font-size:'+title.size+'px">'+lines+
   '</div><div class="simple-major-flourish" aria-hidden="true">✦</div></div>';
 }
 const rank=c.number<=10?faceNumber(c.number,'pip'):['P','Kn','Q','K'][c.number-11];
 const symbols={
 wands:'<svg viewBox="0 0 48 70" aria-hidden="true"><path d="M10 63 L37 7" stroke="#54361f" stroke-width="7" stroke-linecap="round"/><path d="M10 63 L37 7" stroke="#ad8550" stroke-width="3" stroke-linecap="round"/><path d="M27 28 Q12 11 14 10 Q27 13 30 24 M24 34 Q38 30 42 21 Q30 22 24 34" fill="#608052" stroke="#35533d" stroke-width="1.5"/></svg>',
 cups:'<svg viewBox="0 0 48 70" aria-hidden="true"><path d="M7 11 Q4 42 24 44 Q44 42 41 11 Z M24 44 V59 M13 61 H35" fill="#c6a158" stroke="#72552b" stroke-width="3" stroke-linejoin="round"/><path d="M12 17 H36" stroke="#f2d792" stroke-width="3"/></svg>',
 swords:'<svg viewBox="0 0 48 70" aria-hidden="true"><path d="M24 4 L29 49 L24 57 L19 49Z" fill="#b9c2c1" stroke="#45575b" stroke-width="2"/><path d="M24 6 V50" stroke="#eef4ed" stroke-width="2"/><path d="M9 51 H39 M24 52 V65" stroke="#927446" stroke-width="5" stroke-linecap="round"/><circle cx="24" cy="65" r="3" fill="#b89553"/></svg>',
 pentacles:'<svg viewBox="0 0 70 70" aria-hidden="true"><circle cx="35" cy="35" r="28" fill="#c4a05b" stroke="#6a4f30" stroke-width="3"/><circle cx="35" cy="35" r="23" fill="none" stroke="#ead49e" stroke-width="2"/><path d="M35 12 L48.5 53 L13.5 27 H56.5 L21.5 53 Z" fill="none" stroke="#5a442d" stroke-width="3" stroke-linejoin="round"/></svg>'};
 return '<div class="simple-card simple-minor"><div class="simple-minor-symbol">'+
  (symbols[c.suit]||'')+'</div><div class="simple-minor-rule" aria-hidden="true"></div>'+
  '<div class="simple-minor-rank">'+escapeHTML(rank)+'</div></div>';
}
function celticCrossShift(){return window.innerWidth<=780?Math.round(Math.min(30,metrics().h*.32)):76}
function cardDisplayLiftPx(item){return settings.spread==='celtic'&&item.slot===1&&item.faceUp&&!item.manualMoved?celticCrossShift():0}
function cardDisplayRotation(item){return TabulaUiFormat.cardDisplayRotation(item,settings.spread)}
// Grid position labels show column–row; preserve full names in slot data.
function compactGridPositionName(name){
 const match=/^(\d+)行(\d+)列$/.exec(String(name||''));
 return match?match[2]+'–'+match[1]:name;
}
function gridPositionTitle(name){
 const compact=compactGridPositionName(name);
 return compact!==name?'列–行：'+compact:name;
}
function createPlacedSlotLabel(item,slot,slotIndex,m){
  // Position numbers belong to the spread, not to the physical card.
  // Keep them at their original slot even if the card is reversed or dragged.
  const t=document.createElement('span');t.className='zone-label';
  t.textContent=window.innerWidth<=780?String(slotIndex+1):`${slotIndex+1} ${compactGridPositionName(slot.name)}`;
  t.title=`${slotIndex+1} ${gridPositionTitle(slot.name)}`;
  if(window.innerWidth<=780)t.classList.add('mobile-num-label');
  const dist=window.innerWidth<=780?m.h*.52+5:m.h*.52+8;
  const angle=Number(slot.angle)||0, rad=angle*Math.PI/180;
  // Distinct positions may intentionally share the same coordinates (e.g.
  // the Significator beneath the first Celtic card). Fan their labels out
  // without moving the cards or changing the spread definition.
  const coincident=getSlots().map((p,i)=>({p,i}))
   .filter(({p})=>Math.abs(p.x-slot.x)<0.01&&Math.abs(p.y-slot.y)<0.01)
   .map(({i})=>i);
  const labelOrder=coincident.indexOf(slotIndex);
  const separation=labelOrder<0?0:(labelOrder-(coincident.length-1)/2)*m.w*1.3;
  const dx=Math.sin(rad)*dist+separation,dy=-Math.cos(rad)*dist;
  t.style.left=`calc(${slot.x}% + ${dx.toFixed(1)}px)`;
  t.style.top=`calc(${slot.y}% + ${dy.toFixed(1)}px)`;
  t.style.transform=`translate(-50%,-50%) rotate(${angle}deg)`;
  t.style.zIndex=settings.crossLabelLayer==='front'?'310':'2';
  return t;
}
const {arm:armCardLongPress,move:moveCardLongPress,cancel:cancelCardLongPress}=TabulaObjectDrag.createLongPress();
let selectedPileId=null,rotationDragMode=false;
function selectedRotationTarget(){
 if(selectedPileId)return(state.tablePiles||[]).find(p=>p.id===selectedPileId)||null;
 const i=state.selected;
 return Number.isInteger(i)?state.placed[i]||null:null;
}
function updateCardSelection(){
 if(window.TabulaLotWorkspace?.isActive()){window.TabulaLotWorkspace.syncSelection();return;}
 $('enlargeSelected')?.removeAttribute('hidden');
 const i=state.selected,cardValid=!selectedPileId&&Number.isInteger(i)&&i>=0&&i<state.placed.length;
 const pile=selectedPileId?(state.tablePiles||[]).find(p=>p.id===selectedPileId):null;
 if(selectedPileId&&!pile)selectedPileId=null;
 const panel=$('cardControls');
 if(panel)panel.hidden=!(cardValid||pile);
 document.querySelectorAll('#zone .card').forEach(el=>el.classList.toggle('is-selected',cardValid&&Number(el.dataset.index)===i));
 $('zone').classList.toggle('rotation-mode-active',rotationDragMode);
 document.querySelectorAll('#zone .table-pile').forEach(el=>el.classList.toggle('is-rotation-selected',!!pile&&el.dataset.pileId===pile.id));
 const toggle=$('rotateDragMode');
 toggle.setAttribute('aria-pressed',String(rotationDragMode));
 toggle.textContent=rotationDragMode?'回転終了':'回転モード';
 toggle.title=rotationDragMode?'通常のカード移動に戻る':'回転モード中はカード・束を直接ドラッグして回す';
 if(!(cardValid||pile))return;
 const target=pile||state.placed[i];
 const definition=!pile?physicalCardDetail(target):null;
 $('cardSelectionName').textContent=pile?'選択中：'+(pile.slot!=null?'配置 '+(pile.slot+1)+' · ':'')+'束 '+pile.id.replace('pile-',''):
  '選択中：'+(target.faceUp&&definition?definition.display.name:'伏せ札');
 $('cardAngle').textContent=((Number(target.angle||0)%360)+360)%360+'°';
}
function selectCard(index){selectedPileId=null;state.selected=index;updateCardSelection()}
function selectPile(id){selectedPileId=id;state.selected=null;updateCardSelection()}
function clearSelectionForMove(){if(spreadWorkbench||rotationDragMode)return;if(state.selected!=null||selectedPileId){state.selected=null;selectedPileId=null;updateCardSelection()}}
function rotateSelected(delta,reset=false){if(window.TabulaLotWorkspace?.isActive()){window.TabulaLotWorkspace.rotateSelected(delta,reset);return;}const item=selectedRotationTarget();if(!item)return;item.angle=TabulaCardRules.rotateAngle(Number(item.angle)||0,delta,reset);render();saveLocal()}
$('rotateDragMode').addEventListener('click',()=>{
 if(window.TabulaLotWorkspace?.isActive()){window.TabulaLotWorkspace.toggleRotation();return;}
 rotationDragMode=!rotationDragMode;
 updateCardSelection();
 if(rotationDragMode)setStatus('回転モード：カードや束をドラッグ。再度押すと終了します。');
 else setStatus('回転モードを終了しました。');
});
// Rotation mode takes priority over ordinary card/pile dragging. Capture the
// pointer before per-card listeners can flip, move, stack or withdraw cards.
const makeCardUndo=()=>TabulaUndoHistory.create({equal:(a,b)=>a.state===b.state});
let tableUndo=makeCardUndo();
const retainedCardUndo=new Map();
function selectCardUndo(previousId,nextId){
 retainedCardUndo.set(previousId,tableUndo);
 tableUndo=retainedCardUndo.get(nextId)||makeCardUndo();
 retainedCardUndo.delete(nextId);
 syncTableUndo();
}
function captureTableUndo(){return dualSession||spreadWorkbench?null:{spread:settings.spread,deckId:settings.deckId,cardSize:zoom,state:JSON.stringify(state)}}
function syncTableUndo(){const b=$('tableUndo');if(b){if(window.TabulaLotWorkspace?.isActive()){b.disabled=!window.TabulaLotWorkspace.canUndo();return}if(document.body.classList.contains('tabula-dice-mode')){b.disabled=!TabulaToolCapabilities.forTool('dice:normal').undo||!window.TabulaDiceTable?.canUndo?.();return}const last=tableUndo.at(-1);b.disabled=!last||!!dualSession||!!spreadWorkbench||last.spread!==settings.spread||last.deckId!==settings.deckId}}
function rememberTableUndo(before){if(!before||dualSession||spreadWorkbench||before.state===JSON.stringify(state))return;tableUndo.push(before,{state:JSON.stringify(state)});syncTableUndo()}
function clearTableUndo(){tableUndo.clear();syncTableUndo()}
function undoTableEdit(){if(window.TabulaLotWorkspace?.isActive()){window.TabulaLotWorkspace.undo();return}if(document.body.classList.contains('tabula-dice-mode')){if(TabulaToolCapabilities.forTool('dice:normal').undo&&window.TabulaDiceTable?.undo?.())setStatus('直前のダイス操作を取り消しました。');syncTableUndo();return}if(TabulaObjectView.revealActive()||TabulaObjectView.windowHost().any()||openingBusy)return;if(!tableUndo.length||dualSession||spreadWorkbench)return;const before=tableUndo.at(-1);if(before.spread!==settings.spread||before.deckId!==settings.deckId){clearTableUndo();return}const candidate=JSON.parse(before.state);const combined=liveCombinedRegistry();if(combined){try{TabulaPhysicalIdentity.combinedInventory(candidate,combined.sources)}catch(e){setStatus('個体の整合性を確認できず、UNDOを中止しました。');return}}tableUndo.pop();state=candidate;if(!sharedScaleLocked())setCardSize(before.cardSize,false);render();saveLocal();syncTableUndo();setStatus('直前の卓上操作を取り消しました。')}
$('tableUndo').onclick=undoTableEdit;
document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=='z'||e.target.closest('input,textarea,select,[contenteditable="true"]')||$('tableUndo')?.disabled||TabulaObjectView.revealActive()||TabulaObjectView.windowHost().any()||$('modalBg').classList.contains('open'))return;e.preventDefault();undoTableEdit()});
let activeBodyRotation=null,ignoreRotationClickUntil=0;
function startBodyRotation(e,element,target){
 if(activeBodyRotation||!rotationDragMode||e.button!==0||!target)return;
 cancelCardLongPress();
 e.preventDefault();e.stopImmediatePropagation();
 const beforeRotate=captureTableUndo();
 const initial=Number(target.angle)||0;
 const angleAt=TabulaObjectDrag.rotationGesture(element.getBoundingClientRect(),e,initial);
 const pointerId=e.pointerId;
 const stop=ev=>{ev.preventDefault();ev.stopImmediatePropagation()};
 const update=ev=>{
  if(ev.pointerId!==pointerId)return;
  stop(ev);
  target.angle=angleAt(ev);
  if(element.classList.contains('table-pile'))element.style.transform='translate(-50%,-50%) rotate('+target.angle+'deg)';
  else element.style.setProperty('--rotation',cardDisplayRotation(target)+'deg');
  $('cardAngle').textContent=target.angle+'°';
 };
 const cleanup=()=>{
  untrack();
  if(element.hasPointerCapture(pointerId))element.releasePointerCapture(pointerId);
  element.classList.remove('body-rotating');
  activeBodyRotation=null;
 };
 const finish=ev=>{
  if(ev.pointerId!==pointerId)return;
  stop(ev);ignoreRotationClickUntil=Date.now()+300;
  cleanup();rememberTableUndo(beforeRotate);render();saveLocal();
 };
 const cancel=ev=>{
  if(ev.pointerId!==pointerId)return;
  stop(ev);target.angle=initial;cleanup();render();
 };
 activeBodyRotation={pointerId,element,cancel};
 element.classList.add('body-rotating');
 const untrack=TabulaObjectDrag.trackPointer(element,pointerId,{move:update,finish,cancel,capture:true});
 element.setPointerCapture(pointerId);
}
TabulaObjectDrag.bindSelection($('zone'),{enabled:()=>!rotationDragMode&&!pilePlacementArmed&&!spreadWorkbench&&!inspectionEnabled(),accept:e=>!!e.target.closest('.card,.table-pile')&&!e.target.closest('button,select,input,textarea'),onSelect:e=>{
 const card=e.target.closest('.card'),pile=e.target.closest('.table-pile');
 if(card)selectCard(Number(card.dataset.index));else if(pile)selectPile(pile.dataset.pileId);
}});
$('zone').addEventListener('pointerdown',e=>{
 if(!rotationDragMode||pilePlacementArmed||inspectionEnabled()||e.button!==0)return;
 if(e.target.closest('button,select,input,textarea,.table-pile-fan-grip,.table-pile-role-select'))return;
 const card=e.target.closest('.card');
 const pile=e.target.closest('.table-pile');
 if(card){
  const index=Number(card.dataset.index),item=state.placed[index];
  if(!item)return;
  selectCard(index);startBodyRotation(e,card,item);
 }else if(pile){
  const item=(state.tablePiles||[]).find(p=>p.id===pile.dataset.pileId);
  if(!item)return;
  selectPile(item.id);startBodyRotation(e,pile,item);
 }
},true);
$('zone').addEventListener('click',e=>{
 if(rotationDragMode&&Date.now()<ignoreRotationClickUntil&&e.target.closest('.card,.table-pile')){
  e.preventDefault();e.stopImmediatePropagation();
 }
},true);
$('rotateLeft').addEventListener('click',()=>rotateSelected(-90));$('rotateFineLeft').addEventListener('click',()=>rotateSelected(-15));$('rotateZero').addEventListener('click',()=>rotateSelected(0,true));$('rotateFineRight').addEventListener('click',()=>rotateSelected(15));$('rotateRight').addEventListener('click',()=>rotateSelected(90));
$('zone').addEventListener('contextmenu',e=>e.preventDefault());
$('surface').addEventListener('contextmenu',e=>e.preventDefault());
$('zone').addEventListener('pointerdown',e=>{if(e.target===$('zone')){state.selected=null;selectedPileId=null;rotationDragMode=false;updateCardSelection()}});
let naturalTilt=false;
function updateNaturalTiltButton(){
 let panel=document.getElementById('placementTools');
 if(!panel){
  panel=document.createElement('div');panel.id='placementTools';
  panel.style.cssText='position:absolute;right:12px;bottom:12px;z-index:10000;display:flex;flex-direction:column;align-items:flex-end;gap:5px;pointer-events:auto;';
  const trigger=document.createElement('button');trigger.type='button';trigger.textContent='·';trigger.setAttribute('aria-label','配置設定を開く');trigger.title='配置設定';
  trigger.style.cssText='width:20px;height:20px;padding:0;border:1px solid #9d8862;border-radius:50%;background:#182621ed;color:#d6c6a5;font-size:15px;line-height:16px;cursor:pointer;opacity:.65;';
  const content=document.createElement('div');content.id='placementToolsContent';content.hidden=true;
  content.style.cssText='padding:8px;border:1px solid #9d8862;border-radius:6px;background:#182621f5;display:flex;flex-direction:column;gap:6px;box-shadow:0 4px 16px #0008;';
  trigger.onclick=()=>{content.hidden=!content.hidden;content.style.display=content.hidden?'none':'flex';};
  content.style.display='none';
  panel.append(content,trigger);$('surface').append(panel);
 }
 let pickButton=document.getElementById('physicalCardPickButton');
 if(!pickButton){
  pickButton=document.createElement('button');pickButton.id='physicalCardPickButton';pickButton.type='button';pickButton.textContent='カードを指定して置く';
  pickButton.style.cssText='padding:6px 9px;background:#29392e;color:#e5d9bf;border:1px solid #9d8862;border-radius:4px;cursor:pointer;font-size:12px;';
  pickButton.onclick=()=>window.openPhysicalCardPicker?.();
  document.getElementById('placementToolsContent').append(pickButton);
 }
 let button=document.getElementById('naturalTiltButton');
 if(!button){
  button=document.createElement('button');button.id='naturalTiltButton';button.type='button';
  button.style.cssText='padding:5px 8px;border:1px solid #9d8862;border-radius:5px;background:#182621;color:#d6c6a5;font-size:11px;cursor:pointer;';
  button.onclick=()=>{naturalTilt=!naturalTilt;updateNaturalTiltButton();setStatus('手置き：'+(naturalTilt?'ON':'OFF'));};
  document.getElementById('placementToolsContent').append(button);
 }
 // Keep the five basic shortcuts for ordinary readings. Pile creation is
 // a specialist placement tool, grouped with manual placement options.
 const addPile=document.getElementById('addTablePile');
 const placementContent=document.getElementById('placementToolsContent');
 if(addPile&&placementContent&&addPile.parentElement!==placementContent){
  placementContent.append(addPile);
  addPile.classList.add('placement-add-pile');
 }
 // Specialist tools are grouped by purpose, not by creation order.
 const content=document.getElementById('placementToolsContent');
 if(content){
  let layout=content.querySelector('.placement-tools-layout');
  if(!layout){
   layout=document.createElement('div');layout.className='placement-tools-layout';
   const placement=document.createElement('section');placement.className='placement-tools-group';placement.dataset.group='placement';
   const placementHeading=document.createElement('div');placementHeading.className='placement-tools-heading';placementHeading.textContent='配置';
   placement.append(placementHeading);
   const behavior=document.createElement('section');behavior.className='placement-tools-group';behavior.dataset.group='behavior';
   const behaviorHeading=document.createElement('div');behaviorHeading.className='placement-tools-heading';behaviorHeading.textContent='操作';
   behavior.append(behaviorHeading);
   layout.append(placement,behavior);content.append(layout);
  }
  const placement=layout.querySelector('[data-group="placement"]');
  const behavior=layout.querySelector('[data-group="behavior"]');
  for(const id of ['freeSnapButton','physicalCardPickButton','addTablePile']){
   const control=document.getElementById(id);
   if(control){control.removeAttribute('style');control.classList.add('placement-tools-button');placement.append(control)}
  }
  let arrangement=layout.querySelector('[data-group="arrangement"]');
  if(!arrangement){
   arrangement=document.createElement('section');
   arrangement.className='placement-tools-group';arrangement.dataset.group='arrangement';
   const heading=document.createElement('div');heading.className='placement-tools-heading';
   heading.textContent='場所の整理';
   arrangement.append(heading);
   const orderLabel=document.createElement('label');orderLabel.className='placement-tools-order-label';
   orderLabel.textContent='順序';
   const select=document.createElement('select');select.id='arrangementOrderChoice';
   select.setAttribute('aria-label','場所を詰める・補充する順序');
   select.innerHTML='<option value="defined">配置順・配札順</option><option value="spatial">卓の上から左順</option>';
   orderLabel.append(select);arrangement.append(orderLabel);
   const compact=document.createElement('button');compact.id='arrangementCompact';
   compact.type='button';compact.className='placement-tools-button';
   compact.textContent='空きを詰める';compact.onclick=()=>executeArrangement('compact');
   const refill=document.createElement('button');refill.id='arrangementRefill';
   refill.type='button';refill.className='placement-tools-button';
   refill.textContent='空きを一括補充';refill.onclick=()=>executeArrangement('refill');
   arrangement.append(compact,refill);
   const visibility=document.createElement('label');visibility.className='compact-shortcut-toggle';
   const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.id='compactShortcutVisibility';
   checkbox.onchange=()=>{if(!settings.compactShortcutVisibility||typeof settings.compactShortcutVisibility!=='object')settings.compactShortcutVisibility={};settings.compactShortcutVisibility[settings.spread]=checkbox.checked;syncCompactShortcut();saveLocal()};
   visibility.append(checkbox,document.createTextNode('「詰める」を卓に表示'));
   arrangement.append(visibility);
   const refillVisibility=document.createElement('label');refillVisibility.className='compact-shortcut-toggle';
   const refillCheckbox=document.createElement('input');refillCheckbox.type='checkbox';refillCheckbox.id='refillShortcutVisibility';
   refillCheckbox.onchange=()=>{
    if(!settings.refillShortcutVisibility||typeof settings.refillShortcutVisibility!=='object')settings.refillShortcutVisibility={};
    settings.refillShortcutVisibility[settings.spread]=refillCheckbox.checked;
    syncCompactShortcut();saveLocal();
   };
   refillVisibility.append(refillCheckbox,document.createTextNode('「一括補充」を卓に表示'));
   arrangement.append(refillVisibility);
   layout.append(arrangement);
  }
  // All frame controls belong to the tabletop placement menu.
  // Move the existing switch rather than creating competing state handlers.
  const frameContainer=$('quickFrames')?.closest('.table-display-frame-control');
  let saveDeck=$('saveSpreadDeckPosition');
  if(!saveDeck){saveDeck=document.createElement('button');saveDeck.id='saveSpreadDeckPosition';saveDeck.type='button';saveDeck.textContent='山札の位置をこのスプレッドに保存';saveDeck.title='先に山札の✥をドラッグし、その位置を登録スプレッドの初期位置として記録';saveDeck.onclick=saveDeckPositionForSpread;}
  saveDeck.classList.add('placement-tools-button');placement.append(saveDeck);syncSpreadDeckPositionButton();
  for(const id of ['quickFrames','presetSnapToggle']){
   const frameButton=$(id);
   if(!frameButton)continue;
   frameButton.removeAttribute('hidden');
   frameButton.classList.add('placement-tools-button');
   placement.append(frameButton);
  }
  if(frameContainer)frameContainer.remove();
  const hand=document.getElementById('naturalTiltButton');
  if(hand){hand.removeAttribute('style');hand.classList.add('placement-tools-button');behavior.append(hand)}
  layout.append(behavior);
 }
 syncCompactShortcut();
 button.textContent=naturalTilt?'◌ 手置き ON':'◌ 手置き OFF';
 button.title='テスト用：手を離した方向へ最大150pxの滑りと軽い衝突（自動傾きなし）';
 button.setAttribute('aria-pressed',String(naturalTilt));
}
// Shared compact shortcut: a preset provides only the initial visibility.
function compactShortcutShown(){
 const overrides=settings.compactShortcutVisibility;
 if(overrides&&typeof overrides==='object'&&Object.hasOwn(overrides,settings.spread))return overrides[settings.spread]===true;
 return settings.spread==='monteCarlo';
}
function refillShortcutShown(){
 const overrides=settings.refillShortcutVisibility;
 if(overrides&&typeof overrides==='object'&&Object.hasOwn(overrides,settings.spread))return overrides[settings.spread]===true;
 return settings.spread==='monteCarlo';
}
function syncCompactShortcut(){
 const surface=$('surface');if(!surface)return;
 let tray=$('tableArrangementShortcuts');
 if(!tray){tray=document.createElement('div');tray.id='tableArrangementShortcuts';surface.append(tray)}
 let shortcut=$('quickCompactAction');
 if(!shortcut){
  shortcut=document.createElement('button');shortcut.id='quickCompactAction';shortcut.type='button';
  shortcut.textContent='▥ 詰める';shortcut.title='メニューの「空きを詰める」を実行';
  shortcut.onclick=()=>executeArrangement('compact');
  tray.append(shortcut);
 }
 shortcut.hidden=!compactShortcutShown()||!!spreadWorkbench;
 let refill=$('quickRefillAction');
 if(!refill){
  refill=document.createElement('button');refill.id='quickRefillAction';refill.type='button';
  refill.textContent='▥ 一括補充';refill.title='メニューの「空きを一括補充」を実行';
  refill.onclick=()=>executeArrangement('refill');
  tray.append(refill);
 }
 refill.hidden=!refillShortcutShown()||!!spreadWorkbench;
 const checkbox=$('compactShortcutVisibility');
 if(checkbox)checkbox.checked=compactShortcutShown();
 const refillCheckbox=$('refillShortcutVisibility');
 if(refillCheckbox)refillCheckbox.checked=refillShortcutShown();
}
function recordTiltSample(track,e){
 if(!track)return;
 const now=performance.now(),x=e.clientX,y=e.clientY;
 if(!track.samples)track.samples=[];
 const previous=track.samples[track.samples.length-1];
 // Store actual movements only. In particular, a stationary pointerup must
 // never dilute the estimated velocity with an extra zero-motion interval.
 if(previous&&Math.hypot(x-previous.x,y-previous.y)<0.3)return;
 if(previous)track.lastMotionAt=now;
 track.samples.push({x,y,t:now});
 track.samples=track.samples.filter(p=>now-p.t<180).slice(-24);
}

// Subtle hand-placement glide and contact; independent from the archived
// free-spread long-slide/impact experiment.
let activeHandGlide=null;
function stopFreeSlide(){
 if(!activeHandGlide)return;
 const glide=activeHandGlide;activeHandGlide=null;
 cancelAnimationFrame(glide.frame);
 for(const body of glide.bodies){
  if(body.node.isConnected)body.node.classList.remove('sliding');
 }
 saveLocal();
}
function handGlideVector(track){
 if(!naturalTilt||!track?.samples?.length||!track.lastMotionAt)return null;
 const pts=track.samples,last=pts[pts.length-1];
 // Use the final actual motion even if release follows a brief pause.
 // Keep the same v0.343 speed-to-distance response for immediate releases.
 const first=[...pts].reverse().find(p=>last.t-p.t>=65&&last.t-p.t<=135)
           ||pts.find(p=>last.t-p.t>=8)
           ||pts[0];
 if(first===last)return null;
 const dt=Math.max(8,last.t-first.t),dx=last.x-first.x,dy=last.y-first.y;
 const norm=Math.hypot(dx,dy);
 if(norm<0.3)return null;
 const speed=norm/dt;
 const age=Math.max(0,performance.now()-track.lastMotionAt);
 // Instead of a hard 115ms cutoff, fade the remaining momentum smoothly
 // after a short pause. Immediate throws retain exactly their old range.
 const releaseFade=Math.exp(-Math.max(0,age-60)/140);
 const length=Math.min(150,speed*75)*releaseFade;
 return {dx:dx/norm*length,dy:dy/norm*length};
}
function startHandGlide(item,node,track){
 if(!naturalTilt||spreadWorkbench||!node?.isConnected||
    (settings.spread==='free'&&freeSnapMode!=='off'))return false;
 const motion=handGlideVector(track);
 if(!motion||Math.hypot(motion.dx,motion.dy)<0.1)return false;
 const zone=$('zone'),w=zone.offsetWidth,h=zone.offsetHeight;
 if(!w||!h)return false;
 stopFreeSlide();
 const bodies=state.placed.map((card,i)=>({
  item:card,node:zone.querySelector('.card[data-index="'+i+'"]'),vx:0,vy:0
 })).filter(body=>body.node);
 const origin=bodies.find(body=>body.item===item);
 if(!origin)return false;
 // Screen pixels per millisecond; damping governs the short travel.
 origin.vx=motion.dx/125;origin.vy=motion.dy/125;
 const rects=new Map(bodies.map(body=>[body,{
  w:body.node.offsetWidth/w*100,h:body.node.offsetHeight/h*100
 }]));
 const pairKey=(i,j)=>i<j?i+':'+j:j+':'+i;
 const stacked=new Set();
 function overlaps(a,b){
  const sa=rects.get(a),sb=rects.get(b);
  return Math.abs(a.item.x-b.item.x)<(sa.w+sb.w)/2-0.05 &&
         Math.abs(a.item.y-b.item.y)<(sa.h+sb.h)/2-0.05;
 }
 for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
  if(overlaps(bodies[i],bodies[j]))stacked.add(pairKey(i,j));
 }
 const desktop=window.innerWidth>780,lower=desktop?-50:0,upper=desktop?150:100;
 function place(body,x,y){
  body.item.x=Math.max(lower,Math.min(upper,x));
  body.item.y=Math.max(lower,Math.min(upper,y));
  body.node.style.left=body.item.x+'%';
  body.node.style.top=body.item.y+'%';
 }
 const glide={bodies,frame:0};activeHandGlide=glide;
 origin.node.classList.add('sliding');
 let previous=performance.now(),elapsed=0;
 function step(now){
  if(activeHandGlide!==glide)return;
  if(!origin.node.isConnected||!state.placed.includes(item)){stopFreeSlide();return}
  const dt=Math.min(32,Math.max(0,now-previous));previous=now;elapsed+=dt;
  const steps=Math.max(1,Math.ceil(dt/6)),tick=dt/steps;
  for(let sub=0;sub<steps;sub++){
   for(let i=0;i<bodies.length;i++){
    const body=bodies[i],speed=Math.hypot(body.vx,body.vy);
    if(speed<0.006)continue;
    const oldX=body.item.x,oldY=body.item.y;
    const moveX=body.vx*tick/w*100,moveY=body.vy*tick/h*100;
    const endX=Math.max(lower,Math.min(upper,oldX+moveX));
    const endY=Math.max(lower,Math.min(upper,oldY+moveY));
    const dx=endX-oldX,dy=endY-oldY;
    if(!dx&&!dy){body.vx=0;body.vy=0;continue}
    let best=null;
    for(let j=0;j<bodies.length;j++){
     if(i===j)continue;
     const other=bodies[j],pair=pairKey(i,j);
     const halfX=(rects.get(body).w+rects.get(other).w)/2-0.05;
     const halfY=(rects.get(body).h+rects.get(other).h)/2-0.05;
     const rx=oldX-other.item.x,ry=oldY-other.item.y;
     const initiallyOverlapped=Math.abs(rx)<halfX&&Math.abs(ry)<halfY;
     if(stacked.has(pair)){
      if(!initiallyOverlapped)stacked.delete(pair);
      else continue;
     }
     // Swept AABB: check the entire segment, not just the end of a frame.
     // This prevents fast movements from tunneling through thin overlaps.
     if(initiallyOverlapped)continue;
     const tx1=dx===0?-Infinity:(-halfX-rx)/dx;
     const tx2=dx===0?Infinity:(halfX-rx)/dx;
     const ty1=dy===0?-Infinity:(-halfY-ry)/dy;
     const ty2=dy===0?Infinity:(halfY-ry)/dy;
     if((dx===0&&Math.abs(rx)>=halfX)||(dy===0&&Math.abs(ry)>=halfY))continue;
     const enterX=Math.min(tx1,tx2),exitX=Math.max(tx1,tx2);
     const enterY=Math.min(ty1,ty2),exitY=Math.max(ty1,ty2);
     const firstContact=Math.max(enterX,enterY);
     const enter=Math.max(firstContact,0),exit=Math.min(exitX,exitY,1);
     if(firstContact<0||enter>exit||enter>1||exit<=0)continue;
     if(!best||enter<best.t){
      const normalX=enterX>enterY?(dx>0?1:-1):0;
      const normalY=enterY>=enterX?(dy>0?1:-1):0;
      best={t:enter,other,normalX,normalY};
     }
    }
    if(best){
     const t=Math.max(0,best.t-0.0001);
     place(body,oldX+dx*t,oldY+dy*t);
     // Only the component travelling into the contacted edge transfers.
     const toward=body.vx*best.normalX+body.vy*best.normalY;
     if(toward>0.15){
      const gain=Math.min(0.65,(toward-0.15)*2.6);
      best.other.vx=Math.max(-0.45,Math.min(0.45,best.other.vx+body.vx*gain));
      best.other.vy=Math.max(-0.45,Math.min(0.45,best.other.vy+body.vy*gain));
      best.other.node.classList.add('sliding');
     }
     body.vx=0;body.vy=0;
    }else{
     place(body,endX,endY);
    }
   }
   const damping=Math.exp(-tick/125);
   for(const body of bodies){body.vx*=damping;body.vy*=damping}
  }
  if(bodies.every(body=>Math.hypot(body.vx,body.vy)<0.006)||elapsed>550){
   stopFreeSlide();refreshDraggedSlotLabel(item);return;
  }
  glide.frame=requestAnimationFrame(step);
 }
 glide.frame=requestAnimationFrame(step);
 return true;
}
let freeSnapMode='off';
function snapFreePosition(x,y,excludeId=null){
 if(settings.spread!=='free'||freeSnapMode==='off')return {x,y};
 const z=$('zone').getBoundingClientRect(),m=metrics();
 const available=state.placed.filter(c=>!c.auxiliaryPile&&c.id!==excludeId);
 return TabulaObjectSnap.align({x,y},available,{w:m.w,h:m.h},z,{mode:freeSnapMode==='grid'?'grid':'edge'});
}
function syncFreeSnapButton(){
 updateNaturalTiltButton();
 let button=document.getElementById('freeSnapButton');
 if(!button){
  button=document.createElement('button');button.id='freeSnapButton';button.type='button';
  button.style.cssText='padding:5px 8px;border:1px solid #9d8862;border-radius:5px;background:#182621;color:#d6c6a5;font-size:11px;cursor:pointer;';
  button.onclick=()=>{
   freeSnapMode=freeSnapMode==='off'?'grid':freeSnapMode==='grid'?'object':'off';
   syncFreeSnapButton();setStatus('フリースプレッド：'+({off:'自由配置',grid:'グリッドスナップ',object:'カード吸着'}[freeSnapMode]));
  };
  document.getElementById('placementToolsContent').prepend(button);
 }
 button.hidden=settings.spread!=='free';
 button.style.display=button.hidden?'none':'block';
 button.textContent={off:'⊞ 自由',grid:'⊞ 格子',object:'⊞ カード吸着'}[freeSnapMode];
 button.title='自由配置 → 格子吸着 → カード吸着';
 button.setAttribute('aria-pressed',String(freeSnapMode!=='off'));
}
// A deliberate hover over an independent placed card arms a two-card stack.
function cardStackIntent(node,enabled){
 return TabulaObjectDrag.stackIntent(node,()=>Array.from($('zone').querySelectorAll('.card[data-index]'),el=>({el})),{threshold:.48,basis:'source',rank:'area',strict:true,requireGlow:true,enabled});
}
function clearStackIntent(active){active?.stackIntent?.clear()}
function updateStackIntent(active,node){
 if(!active)return;
 if(!active.stackIntent)active.stackIntent=cardStackIntent(node,()=>drag===active&&dragMoved&&!dualSession&&!spreadWorkbench&&!pilePlacementArmed);
 active.stackIntent.update();
}
// Return the closest *vacant* preset frame to the drop centre. In star-like
// spreads two frames may overlap, so the nearest frame might be occupied while
// another vacant frame is a valid destination.
function vacantDropSlot(item,index){
 if(!dragMoved||spreadWorkbench||dualSession||settings.presetSnap===false||settings.spread==='free'||settings.spread==='monteCarlo')return null;
 const slots=getSlots(),m=metrics(),z=$('zone').getBoundingClientRect();
 const cw=Math.max(1,m.w),ch=Math.max(1,m.h);
 if(!z.width||!z.height)return null;
 const free=slots.map((p,i)=>({...p,i})).filter(v=>!state.placed.some((c,j)=>j!==index&&c.slot===v.i)
   &&!(state.tablePiles||[]).some(p=>p.slot===v.i));
 return TabulaObjectSnap.nearestFrame(item,free,{scaleX:z.width/100/cw,scaleY:z.height/100/ch,maxScore:0.85})?.i??null;
}
// The renderer receives its deck-specific inputs explicitly. The live adapter
// preserves all current appearance policies, including legacy mixed decks.
function liveCombinedRegistry(){return sharedSurfaceEnabled()&&!spreadWorkbench?parkedCardTools.tools.find(t=>t.id===liveCardInstanceId)?.state?.combined:null}
function liveCardPresentation(){
 const combined=liveCombinedRegistry();
 if(combined)return TabulaSharedTable.cardPresentationRouter({settings,combined},retainedCardPresentation);
 return {
  card:item=>workingCard(item.id)||workingCards()[0],
  appearance:appearanceForCard,
  dimensions:applyPhysicalCardDimensions,
  backTone:dualBackTone,
  spread:settings.spread,
  crossShift:m=>window.innerWidth<=780?Math.round(Math.min(30,m.h*.32)):76,
  mark:cardMark,
  back:applyPlayingBack
 };
}
// Passive cards use explicit deck settings and never borrow the active
// workspace, event handlers, selection indices or DOM identifiers.
function clearSourceBack(element){
 delete element.dataset.retainedBack;
 element.style.removeProperty('--retained-back-image');
 element.style.removeProperty('--retained-back-color');
}
function physicalBackPresentation(element,item,source=null){
 const combined=liveCombinedRegistry();
 if(!combined){applyPlayingBack(element,source??item?.sourceDeck);return}
 if(!item){clearSourceBack(element);return}
 TabulaSharedTable.cardPresentationRouter({settings,combined},retainedCardPresentation).back(element,item.sourceDeck);
}
function physicalPresentationSize(element,m,item,fallbackAppearance){
 if(item&&liveCombinedRegistry()){
  const p=liveCardPresentation();return p.dimensions(element,m,p.appearance(item),item);
 }
 return applyPhysicalCardDimensions(element,m,fallbackAppearance);
}
function retainedCardPresentation(config){
 const bp=blueprintFor(config.deckId),definition=deckLibrary.find(d=>d.id===config.deckId)||null;
 const catalogue=bp?blueprintCards(bp,config):cards;
 const tone=validBackTone(config.cardBackColor,'sepia');
 const playingTone=validBackTone(config.playingBackColor,'burgundy');
 const family=cardBackFamily(bp,config.cardDesign);
 const artwork=cardBackArtwork(family,family==='tabula-playing-cards'?playingTone:tone);
 function back(element){
  element.removeAttribute('data-playing-back');element.removeAttribute('data-playing-back-tone');element.removeAttribute('data-lenormand-back');element.removeAttribute('data-lenormand-back-tone');element.style.removeProperty('--playing-back-base');
  element.dataset.retainedBack=artwork.image?'image':'plain';
  if(artwork.image){
   element.style.setProperty('--retained-back-image',artwork.image);
   element.style.setProperty('--retained-back-color',artwork.color);
  }else{
   element.style.removeProperty('--retained-back-image');
   element.style.removeProperty('--retained-back-color');
  }
 }
 return {
  card:item=>catalogue.find(c=>c.id===item.id),
  appearance:()=>validAppearance(config.deckAppearance),
  dimensions:(element,m,appearance)=>applyPhysicalCardDimensions(element,m,appearance,bp),
  backTone:()=>tone,spread:config.spread,
  crossShift:m=>window.innerWidth<=780?Math.round(Math.min(30,m.h*.32)):76,
  mark:(c,appearance)=>tabletopFaceMarkup(c,appearance,config,bp,definition),back
 };
}
function renderRetainedCards(){
 const zone=$('zone'),surface=$('surface');
 if(!zone||!surface)return;
 let layer=$('retainedCardLayer');
 if(!layer){layer=document.createElement('div');layer.id='retainedCardLayer';layer.className='table-zone';layer.inert=true;layer.setAttribute('aria-hidden','true');zone.before(layer)}
 layer.replaceChildren();
 let stocks=$('retainedStockLayer');
 if(!stocks){stocks=document.createElement('div');stocks.id='retainedStockLayer';stocks.inert=true;stocks.setAttribute('aria-hidden','true');zone.before(stocks)}
 stocks.replaceChildren();
 if(!sharedSurfaceEnabled()||spreadWorkbench)return;
 // Match the active zone exactly, including layout-specific CSS.
 Object.assign(layer.style,{left:zone.offsetLeft+'px',top:zone.offsetTop+'px',width:zone.offsetWidth+'px',height:zone.offsetHeight+'px',transform:'none'});
 const base=metrics();
 for(const tool of parkedCardTools.tools){
  if(tool.id===liveCardInstanceId)continue;
  const w=tool.state;if(!w?.state||!w.settings)continue;
  const m=base;
  const presentation=TabulaSharedTable.cardPresentationRouter(w,retainedCardPresentation);
  for(const [index,item] of w.state.placed.entries()){
   if(!presentation.card(item))continue;
   const {node}=createCardPresentation(item,index,m,presentation);
   delete node.dataset.index;
   node.dataset.retainedToolId=tool.id;
   node.dataset.tableObjectKey=TabulaSharedTable.objectKey(tool.id,'card',item.instanceId||item.id);
   layer.append(node);
  }
  // Nonempty physical piles preserve their top card, orientation and fan.
  for(const pile of w.state.tablePiles||[]){
   if(!pile.cards.length)continue;
   const holder=document.createElement('div');holder.className='retained-pile';
   holder.dataset.retainedToolId=tool.id;holder.dataset.retainedPileId=pile.id;
   holder.dataset.tableObjectKey=TabulaSharedTable.objectKey(tool.id,'pile',pile.id);
   holder.style.left=pile.x+'%';holder.style.top=pile.y+'%';
   holder.style.transform='translate(-50%,-50%) rotate('+(Number(pile.angle)||0)+'deg)';
   const appearance=presentation.appearance(pile.cards[0]);
   presentation.dimensions(holder,m,appearance,pile.cards[0]);
   const size={w:parseFloat(holder.style.width),h:parseFloat(holder.style.height)};
   const fan=TabulaTablePiles.fanOf(pile),expanded=TabulaObjectEngine.fanExpanded(fan,pile.cards.length);
   holder.classList.toggle('retained-stack-depth',pile.cards.length>1&&!expanded);
   for(let i=(expanded?pile.cards.length-1:0);i>=0;i--){
    const item=pile.cards[i],card=presentation.card(item);
    if(!card)continue;
    const face=document.createElement('div');face.className='table-pile-top'+(item.faceUp?' is-face-up':' is-face-down');
    const offset=expanded?TabulaObjectEngine.fanOffset(fan,pile.cards.length,i,size):{x:0,y:0};
    Object.assign(face.style,{left:offset.x+'px',top:offset.y+'px',zIndex:String(10+pile.cards.length-1-i)});
    if(item.faceUp){
     const artwork=document.createElement('div');artwork.className='table-pile-artwork';artwork.style.transform='rotate('+(item.reversed?180:0)+'deg)';
     artwork.innerHTML=presentation.mark(card,presentation.appearance(item),item);face.append(artwork);
    }else{face.innerHTML='<div class="face back"></div>';presentation.back(face.firstElementChild,item.sourceDeck)}
    holder.append(face);
   }
   layer.append(holder);
  }
  function stock(kind,list,position){
   if(!list?.length)return;
   const node=document.createElement('div');node.className='retained-stock retained-stack-depth';
   node.dataset.retainedToolId=tool.id;node.dataset.retainedStock=kind;
   const appearance=presentation.appearance(list[0]);
   presentation.dimensions(node,m,appearance,list[0]);
   const sw=surface.offsetWidth||1,sh=surface.offsetHeight||1;
   const width=parseFloat(node.style.width),height=parseFloat(node.style.height);
   const x=Math.max(18,Math.min(position.x*sw/100,sw-width-18));
   const y=Math.max(18,Math.min(position.y*sh/100,sh-height-18));
   node.style.left=x+'px';node.style.top=y+'px';
   node.innerHTML='<div class="face back"></div>';presentation.back(node.firstElementChild,list[0].sourceDeck);
   if(settings.labels){const count=document.createElement('span');count.className='retained-stock-count';count.textContent=(kind==='removed'?'除外 ':'山札 ')+list.length+'枚';node.append(count)}
   stocks.append(node);
  }
  stock('deck',w.state.deck,w.settings.deckPosition||spreadDeckPosition(w.settings.spread)||{x:3.5,y:83});
  stock('removed',w.state.removed,{x:6,y:5.8});
 }
}
function createCardPresentation(item,index,m,presentation=liveCardPresentation()) {const c=presentation.card(item);const node=document.createElement('div');node.className='card'+(item.faceUp?' faceup':'')+(item.reversed?' no-reversal-spin':'');if(c.lotItem)node.classList.add('lot-stock-card');node.dataset.index=index;node.dataset.appearance=presentation.appearance(item);presentation.dimensions(node,m,node.dataset.appearance,item);if(node.dataset.appearance==='worn'){node.dataset.wearVariant=wearVariant(item);if(wornMaterialAvailable(item.id))node.dataset.wornAsset='true'}if(item.sourceDeck){node.dataset.sourceDeck=item.sourceDeck;node.dataset.backTone=presentation.backTone(item.sourceDeck)}if(item.significator){node.dataset.significator='true';node.title='シグニフィケイター';}const crossOpen=presentation.spread==='celtic'&&item.slot===1&&item.faceUp&&!item.manualMoved;
 const move=crossOpen?presentation.crossShift(m):0;
 node.style.left=item.x+'%';node.style.top=`calc(${item.y}% + ${move}px)`;
 node.style.setProperty('--rotation',((presentation.spread==='celtic'&&item.slot===1&&item.faceUp?80:item.angle)+(item.reversed&&item.faceUp?180:0))+'deg');node.style.setProperty('--z',String(item.dragOrder?1000+item.dragOrder:index+5));
node.innerHTML=`<div class="card-inner"><div class="face back"></div><div class="face front">${presentation.mark(c,node.dataset.appearance,item)}</div></div>`;presentation.back(node.querySelector('.face.back'),item.sourceDeck);return {node,c,crossOpen};
}
function cardHTML(item,index,m){
 const {node,c,crossOpen}=createCardPresentation(item,index,m);
 if(sharedSurfaceEnabled()&&!spreadWorkbench)node.dataset.tableObjectKey=TabulaSharedTable.objectKey(liveCardInstanceId,'card',item.instanceId||item.id);
if(inspectMode&&inspectSelectionMode==='multi'){
 const selectedNumber=inspectSelection.indexOf(index);
 if(selectedNumber>=0){node.classList.add('inspection-picked');node.setAttribute('data-inspection-order',String(selectedNumber+1));}
}
node.addEventListener('pointerdown',e=>{if(pilePlacementArmed||e.button!==0||inspectionEnabled()||drag?.type==='placed')return;stopFreeSlide();const rect=$('zone').getBoundingClientRect();if(spreadWorkbench)selectCard(index);drag={beforeUndo:captureTableUndo(),type:'placed',idx:index,startX:e.clientX,startY:e.clientY,origX:item.x,origY:item.y+(crossOpen?celticCrossShift()*tableCamera.scale/rect.height*100:0),rect};recordTiltSample(drag,e);dragMoved=false;drag.longPress=armCardLongPress(e,()=>selectCard(index));node.setPointerCapture(e.pointerId);
// Each grab raises the selected card to the highest persistent stack layer.
const nextOrder=Math.max(0,...state.placed.map(p=>Number(p.dragOrder)||0))+1;
item.dragOrder=nextOrder;
raiseSharedObject(node.dataset.tableObjectKey);
node.style.setProperty('--z',String(1000+nextOrder));
node.classList.add('dragging');const active=drag;active.untrack=TabulaObjectDrag.trackPointer(node,e.pointerId,{move:movePlaced,finish:finishPlaced,cancel:cancelPlaced});});function movePlaced(e){if(!drag||drag.type!=='placed'||drag.idx!==index)return;recordTiltSample(drag,e);moveCardLongPress(drag.longPress,e);const delta={x:e.clientX-drag.startX,y:e.clientY-drag.startY};const offset=TabulaObjectSnap.percentDelta(delta,drag.rect);if(Math.abs(offset.x)+Math.abs(offset.y)>1.5)dragMoved=true;if(dragMoved){cancelCardLongPress();clearSelectionForMove();if(!item.manualMoved&&settings.spread==='celtic'&&item.slot===1&&item.faceUp){item.manualMoved=true;}const desktop=window.innerWidth>780;const point=TabulaObjectSnap.dragPoint({x:drag.origX,y:drag.origY},delta,drag.rect,{min:desktop?-50:0,max:desktop?150:100});item.x=point.x;item.y=point.y;node.style.left=item.x+'%';node.style.top=item.y+'%';refreshDraggedSlotLabel(item);updateStackIntent(drag,node);if(canDropOnTablePile())highlightPileDropTarget(e.clientX,e.clientY)}}function finishPlaced(e){if(pilePlacementArmed||!drag||drag.type!=='placed'||drag.idx!==index)return;node.classList.remove('dragging');node.style.cursor='';recordTiltSample(drag,e);const releasedDrag=drag;cancelCardLongPress();clearPileDropTarget();const stackTarget=releasedDrag.stackIntent?.finish()?.el;const stackIndex=stackTarget?Number(stackTarget.dataset.index):null;const stackReady=!!stackTarget;const vacantTarget=vacantDropSlot(item,index);clearStackIntent(releasedDrag);drag=null;if(stackReady&&vacantTarget===null&&!dualSession&&!spreadWorkbench){TabulaTablePiles.stackPlaced(state,index,stackIndex);rememberTableUndo(releasedDrag.beforeUndo);commitTableChange();setStatus('重ねた2枚を束にしました。');return}if(dragMoved&&canDropOnTablePile()){const pileId=pileAtPoint(e.clientX,e.clientY);if(pileId){TabulaTablePiles.deposit(state,index,pileId);rememberTableUndo(releasedDrag.beforeUndo);commitTableChange();setStatus('カードを束に重ねました。');return}}if(spreadWorkbench&&dragMoved&&spreadSnap){const z=$('zone').getBoundingClientRect();const spacing=(Number($('spreadGridSize').value)||24)*tableCamera.scale;const px=z.width*item.x/100,py=z.height*item.y/100;item.x=Math.max(0,Math.min(100,Math.round(px/spacing)*spacing/z.width*100));item.y=Math.max(0,Math.min(100,Math.round(py/spacing)*spacing/z.height*100));node.style.left=item.x+'%';node.style.top=item.y+'%';}if(!spreadWorkbench&&dragMoved&&settings.spread==='free'&&freeSnapMode!=='off'){const p=snapFreePosition(item.x,item.y,item.id);item.x=p.x;item.y=p.y;node.style.left=item.x+'%';node.style.top=item.y+'%';}if(spreadWorkbench&&!dragMoved){spreadChoose(index);return}
// Allow existing cards (including freely placed significators) to be
// registered to empty preset frames after dragging. Monte Carlo retains its
// dedicated 5x5 removal/compaction behavior below.
let snappedToPreset=false;
if(vacantTarget!==null){
 const pos=getSlots()[vacantTarget],angle=Number(pos.angle)||0;
 item.slot=vacantTarget;item.x=pos.x;item.y=pos.y;item.angle=angle;
 item.origin={x:pos.x,y:pos.y,angle};item.manualMoved=false;
 node.style.left=item.x+'%';node.style.top=item.y+'%';
 snappedToPreset=true;
 setStatus((vacantTarget+1)+'番の枠にカードを配置しました。');
}
if(dragMoved&&settings.spread==='monteCarlo'&&!spreadWorkbench&&!dualSession&&settings.presetSnap!==false){
 // Resolve the physical drop against the 25 visible frames, not the card's
 // original slot metadata. A free target becomes its new registered location.
 const slots=getSlots();
 const closest=slots.map((p,i)=>({i,dx:Math.abs(item.x-p.x),dy:Math.abs(item.y-p.y)}))
  .filter(p=>p.dx<=7&&p.dy<=9.5)
  .sort((a,b)=>(a.dx/7)**2+(a.dy/9.5)**2-(b.dx/7)**2-(b.dy/9.5)**2)[0];
 if(closest){
  const occupied=state.placed.some((c,i)=>i!==index&&c.slot===closest.i)
   ||(state.tablePiles||[]).some(p=>p.slot===closest.i&&p.cards.length);
  if(!occupied){
   const pos=slots[closest.i];
   item.slot=closest.i;item.x=pos.x;item.y=pos.y;
   item.angle=pos.angle??item.angle??0;
   item.origin={x:pos.x,y:pos.y,angle:item.angle};
   item.manualMoved=false;
   node.style.left=item.x+'%';node.style.top=item.y+'%';
   setStatus((closest.i+1)+'番の枠にカードを配置しました。');
  }else if(item.slot!==closest.i){
   // Do not let a card appear to occupy a different, already filled frame.
   const original=Number.isInteger(item.slot)?slots[item.slot]:null;
   if(original){item.x=original.x;item.y=original.y;node.style.left=item.x+'%';node.style.top=item.y+'%'}
   setStatus('この枠にはカードがあります。空き枠を選んでください。');
  }
 }
}
if(dragMoved&&settings.spread==='monteCarlo'&&Number.isInteger(item.slot)){
 // Dragging a Monte Carlo card outside the 5x5 playing field removes it
 // from the 25 active positions, while keeping the physical card on the table.
 // Compaction/refill only sees cards still assigned to an active slot.
 const outsideGrid=item.x<12||item.x>88||item.y<3||item.y>97;
 if(outsideGrid){
  item.slot=null;item.manualMoved=true;
  setStatus('枠外のカードを詰め直し対象から外しました。');
 }
}

const flipped=!dragMoved&&!releasedDrag.longPress?.triggered;
if(flipped&&revealSingleCard(item,node,releasedDrag.beforeUndo))return;
if(flipped){item.faceUp=!item.faceUp;play('flip')}if(dragMoved&&spreadWorkbench)selectCard(index);if(dragMoved&&settings.spread==='monteCarlo')maybeTriggerCompletionEffect();
// Keep the tapped DOM node mounted. Rebuilding it while the pointer is released
// makes mobile Safari jump to alternating scroll anchors.
node.classList.toggle('faceup',item.faceUp);
const openedCross=settings.spread==='celtic'&&item.slot===1&&item.faceUp&&!item.manualMoved;
const moveCross=openedCross?celticCrossShift():0;
node.style.top=`calc(${item.y}% + ${moveCross}px)`;
node.classList.toggle('no-reversal-spin',!!item.reversed);node.style.setProperty('--rotation',cardDisplayRotation(item)+'deg');if(dragMoved)refreshSpreadFrames();refreshDraggedSlotLabel(item);
const cardData=physicalCardDetail(item)?.display||{name:item.id},position=item.slot!=null?getSlots()[item.slot]:null;
$('infoText').textContent=`${cardData.name}（${item.reversed?'逆位置':'正位置'}）${position?` — ${item.slot+1}. ${position.name}：${position.detail}`:' — 自由配置'}`;
if(!item.faceUp)$('infoText').textContent='伏せ札'+(position?' — '+position.name:'');updateLiveResults();maybeTriggerCompletionEffect(flipped&&item.faceUp);rememberTableUndo(releasedDrag.beforeUndo);saveLocal();if(dragMoved&&!snappedToPreset)startHandGlide(item,node,releasedDrag)}function cancelPlaced(){if(!drag||drag.type!=='placed'||drag.idx!==index)return;cancelCardLongPress();clearPileDropTarget();clearStackIntent(drag);node.classList.remove('dragging');drag=null}node.addEventListener('contextmenu',e=>{e.preventDefault();if(inspectionEnabled()||e.pointerType==='touch')return;const before=captureTableUndo();item.angle=(item.angle+90)%360;rememberTableUndo(before);render();saveLocal()});if(inspectionEnabled()){node.tabIndex=0;node.setAttribute('role','button');node.setAttribute('aria-label',item.faceUp?c.name+(inspectSelectionMode==='multi'?'を比較選択':'を拡大する'):'伏せ札');}node.addEventListener('click',()=>{if(inspectionEnabled())inspectTableCard(index,node)});node.addEventListener('keydown',e=>{if(inspectionEnabled()&&(e.key==='Enter'||e.key===' ')){e.preventDefault();inspectTableCard(index,node)}});return node}const RESULTS_VIS_KEY='tabula_sortium_results_visible';let resultsVisible=false;try{resultsVisible=localStorage.getItem(RESULTS_VIS_KEY)==='1'}catch(e){};
function syncResultsVisibility(){window.TabulaToolResults.syncDefault(resultsVisible)}
function updateLiveResults(){const root=$('liveResultsRows');if(!root)return;if(window.TabulaLotWorkspace?.isActive()){syncResultsVisibility();root.replaceChildren();const rows=window.TabulaLotWorkspace.resultRows();for(const entry of rows){const row=document.createElement('div');row.className='live-result-row lot-live-result-row';const left=document.createElement('div');left.className='live-result-pos';left.textContent=entry.label;const right=document.createElement('div');right.className='live-result-card'+(entry.revealed?'':' unrevealed');right.textContent=entry.text;row.append(left,right);if(entry.body?.length){const poem=document.createElement('div');poem.className='lot-live-poem';for(const line of entry.body){const part=document.createElement('span');part.textContent=line;poem.append(part)}row.append(poem)}root.append(row)}$('liveResultsCount').textContent=rows.filter(r=>r.revealed).length+' / '+rows.length;return}syncResultsVisibility();if(!resultsVisible)return;const spread=getSlots(),all=Array.isArray(state.placed)?state.placed:[];const entries=[];if(settings.spread!=='free'){spread.forEach((slot,i)=>entries.push({label:`${i+1}. ${slot.name}`,item:all.find(p=>p.slot===i)||(state.tablePiles||[]).find(p=>p.slot===i)?.cards[0]}));}all.filter(p=>p.slot==null||settings.spread==='free').forEach((item,i)=>entries.push({label:item.significator?'シグニフィケイター':`${settings.spread==='free'?i+1+'. 自由配置':'補助 '+(i+1)}`,item}));root.replaceChildren();entries.forEach(({label,item})=>{const row=document.createElement('div');row.className='live-result-row';const left=document.createElement('div');left.className='live-result-pos';left.textContent=label;const right=document.createElement('div');right.className='live-result-card';if(!item){right.classList.add('unrevealed');right.textContent='未配札'}else if(!item.faceUp){right.classList.add('unrevealed');right.textContent='裏向き'}else{right.textContent=`${physicalCardName(item)}（${item.reversed?'逆位置':'正位置'}）`;}row.append(left,right);root.append(row)});$('liveResultsCount').textContent=`${entries.filter(e=>e.item?.faceUp&&!e.item.significator).length} / ${entries.filter(e=>e.item&&!e.item.significator).length}枚公開`;if(!entries.length){const empty=document.createElement('div');empty.className='mini';empty.textContent='まだカードがありません。';root.append(empty)}}
$('toggleResults').addEventListener('click',()=>{resultsVisible=!resultsVisible;try{localStorage.setItem(RESULTS_VIS_KEY,resultsVisible?'1':'0')}catch(e){}updateLiveResults()});syncResultsVisibility();
const BACK_COLOR_LABELS={"sepia":"セピア","green":"緑","burgundy":"深紅","navy":"紺","purple":"紫","black":"黒","ivory":"象牙色"};
const TABULA_BACK_PALETTE={green:'#0d3428',burgundy:'#651622',navy:'#11234b',purple:'#3b2458',black:'#18191a',sepia:'#55331d',ivory:'#e6d6b1'};
function validBackTone(tone,fallback){return Object.hasOwn(TABULA_BACK_PALETTE,tone)?tone:fallback}
function cardBackFamily(bp,design){
 return isPlayingBlueprint(bp)?'tabula-playing-cards':isLenormandBlueprint(bp)?'tabula-lenormand':design==='standard'?'tabula-tarot':null;
}
function cardBackArtwork(family,tone){
 return {family,tone,color:TABULA_BACK_PALETTE[tone],image:family?'var(--back-art-'+family+'-'+tone+')':null};
}
function playingBackPreference(){return validBackTone(settings.playingBackColor,'burgundy')}
function lenormandBackTone(source=null){
 const tone=dualSession?dualBackTone(source||dualSession.activePile):settings.cardBackColor;
 return validBackTone(tone,'green');
}
function applyPlayingBack(element,source=null){
 // Clear source-specific styling when a persistent stock element returns to ordinary use.
 clearSourceBack(element);
 const family=cardBackFamily(blueprintFor(independentTableForSource(source)?.deckId||settings.deckId),settings.cardDesign);
 const playing=family==='tabula-playing-cards';
 const lenormand=family==='tabula-lenormand';
 element.toggleAttribute('data-playing-back',playing);
 element.toggleAttribute('data-lenormand-back',lenormand);
 if(lenormand){
  const tone=lenormandBackTone(source);
  element.setAttribute('data-lenormand-back-tone',tone);
 }else element.removeAttribute('data-lenormand-back-tone');
 if(playing){
  const tone=dualSession?dualBackTone(source||dualSession.activePile):playingBackPreference();
  const artwork=cardBackArtwork(family,tone);
  element.style.setProperty('--playing-back-base',artwork.color);
  element.setAttribute('data-playing-back-tone',artwork.tone);
 }else {
  element.style.removeProperty('--playing-back-base');
  element.removeAttribute('data-playing-back-tone');
 }
}
function syncTabulaBack(){
 const tone=usesPlayingBack()
  ?dualSession?dualBackTone(dualSession.activePile):playingBackPreference()
  :validBackTone(settings.cardBackColor,'sepia');
 settings.cardBackColor=tone;
 const input=$('cardBackColor');
 if(input)input.value=tone;
 document.body.dataset.tabulaBack=settings.cardDesign==='standard'?'on':'off';
 document.body.dataset.tabulaBackTone=tone;
 document.body.style.setProperty('--tabula-back-base',cardBackArtwork(null,tone).color);
}
let lastRenderedSpread=null;
// Piles are opt-in tabletop objects, not incidental overlaps in a tarot spread.
// Single-table only in this first integration; the legacy two-table mode is unchanged.
let pilePlacementArmed=false;
const pileTakeCounts=new Map();
const pileTakeOpen=new Set();
function tablePoint(clientX,clientY){
 const rect=$('zone').getBoundingClientRect();
 return TabulaObjectSnap.screenPoint({x:clientX,y:clientY},rect,{min:4,max:96});
}
function canDropOnTablePile(){
 return !spreadWorkbench&&(!dualSession||settings.spread==='fourSeasons');
}
function pileAtPoint(clientX,clientY,excludeId=null){
 const candidates=[];
 for(const el of $('zone').querySelectorAll('.table-pile')){
  if(el.dataset.pileId===excludeId)continue;
  const r=el.getBoundingClientRect();
  if(clientX>=r.left-8&&clientX<=r.right+8&&clientY>=r.top-8&&clientY<=r.bottom+8){
   const dx=clientX-(r.left+r.right)/2,dy=clientY-(r.top+r.bottom)/2;
   candidates.push({id:el.dataset.pileId,distance:dx*dx+dy*dy});
  }
 }
 // Nearby physical frames overlap at large card sizes; never choose
 // whichever happened to render last instead of the closest target.
 candidates.sort((a,b)=>a.distance-b.distance);
 return candidates[0]?.id||null;
}
function pileOverlapDestination(zone,el){
    const moving=el.getBoundingClientRect();
    let destination=null,bestArea=0;
    for(const candidate of zone.querySelectorAll('.table-pile')){
     if(candidate===el)continue;
     const target=candidate.getBoundingClientRect();
     const overlapX=Math.max(0,Math.min(moving.right,target.right)-Math.max(moving.left,target.left));
     const overlapY=Math.max(0,Math.min(moving.bottom,target.bottom)-Math.max(moving.top,target.top));
     const area=overlapX*overlapY;
     const minArea=Math.min(moving.width*moving.height,target.width*target.height);
     if(area>=minArea*.15&&area>bestArea){destination=candidate.dataset.pileId;bestArea=area}
    }
    return destination;
}
function highlightPileDropTarget(clientX,clientY,excludeId=null){
 showPileDropTarget(pileAtPoint(clientX,clientY,excludeId));
}
function showPileDropTarget(target){
 for(const el of $('zone').querySelectorAll('.table-pile')){
  el.classList.toggle('pile-drop-target',!!target&&el.dataset.pileId===target);
 }
}
function clearPileDropTarget(){
 $('zone').querySelectorAll('.pile-drop-target').forEach(el=>el.classList.remove('pile-drop-target'));
}
function pileDropPosition(clientX,clientY){
 const point=tablePoint(clientX,clientY);
 if(settings.spread==='free'||settings.presetSnap===false)return point;
 const available=getSlots().map((s,i)=>({...s,slot:i})).filter(s=>!hasOccupiedSpreadSlot(s.slot)&&!anchoredPileAtSlot(s.slot));
 const best=TabulaObjectSnap.nearestFrame(point,available,{maxScore:64,inclusive:false});
 if(best)return {x:best.x,y:best.y,angle:best.angle,slot:best.slot};
 return point;
}
function renderTablePiles(zone,m){
 if(spreadWorkbench)return;
 for(const pile of TabulaTablePiles.piles(state)){
  const el=document.createElement('div');el.className='table-pile';el.dataset.pileId=pile.id;
  if(sharedSurfaceEnabled()&&pile.cards.length)el.dataset.tableObjectKey=TabulaSharedTable.objectKey(liveCardInstanceId,'pile',pile.id);
   // Empty physical piles are placement frames, not cards. Their layer never depends on creation order.
   el.classList.toggle('pile-is-occupied',pile.cards.length>0);
   el.classList.toggle('pile-is-empty',pile.cards.length===0);
   el.classList.toggle('pile-has-multiple',pile.cards.length>1);
  el.style.setProperty('--pile-tool-size',Math.max(16,Math.min(30,Math.round(m.w*0.18)))+'px');
  el.style.left=pile.x+'%';el.style.top=pile.y+'%';
  const presentation=liveCardPresentation(),top=pile.cards[0];
 const pileSize=top?presentation.dimensions(el,m,presentation.appearance(top),top):applyPhysicalCardDimensions(el,m,appearanceForCard(top));el.style.transform='translate(-50%,-50%) rotate('+(Number(pile.angle)||0)+'deg)';
  
  const title=TabulaObjectDrag.pileTool('handle');
  const roleLabels={pile:'束',tableau:'場札',foundation:'組札',waste:'タロン',discard:'捨て札'};
  const role=TabulaTablePiles.roleOf(pile);
  const anchoredSlot=Number.isInteger(pile.slot)?getSlots()[pile.slot]:null;
  const pileLabel=role==='pile'?pile.id.replace('pile-','束 '):roleLabels[role]+' '+pile.id.replace('pile-','');
  // Pile metadata is presented through the shared label system. Keep this
  // handle independently operable even with all text labels hidden.
  title.textContent='✥';
  title.title=(anchoredSlot?(pile.slot+1)+'. '+anchoredSlot.name+' — ':'')+pileLabel+' · '+pile.cards.length+'枚／ドラッグで移動・クリックで役割を設定';
  title.setAttribute('aria-label',title.title);
  title.setAttribute('aria-expanded','false');
  const roleSelect=document.createElement('select');roleSelect.className='table-pile-role-select';
  roleSelect.hidden=true;roleSelect.setAttribute('aria-label','この束の役割');
  for(const [value,label] of Object.entries(roleLabels)){
   const option=document.createElement('option');option.value=value;option.textContent=label;
   roleSelect.append(option);
  }
  roleSelect.value=role;
  roleSelect.addEventListener('pointerdown',e=>e.stopPropagation());
  roleSelect.onchange=()=>{
   TabulaTablePiles.setRole(state,pile.id,roleSelect.value);
   render();saveLocal();setStatus('束の役割を「'+roleLabels[roleSelect.value]+'」に設定しました。');
  };
  el.append(title,roleSelect);
  if(pile.cards.length){
   const fan=TabulaTablePiles.fanOf(pile);
   const expanded=TabulaObjectEngine.fanExpanded(fan,pile.cards.length);
   // Decorative paper edges sit behind the real card and never capture events.
   // Do not build layers when the pile is fanned: those physical cards are
   // already visible and remain directly draggable.
   el.classList.toggle('has-card-depth',pile.cards.length>1&&!expanded);
   if(pile.cards.length>1&&!expanded){
    const depth=document.createElement('div');depth.className='table-pile-depth';
    const layers=Math.min(3,pile.cards.length-1);
    for(let i=layers;i>=1;i--){
     const edge=document.createElement('span');edge.className='table-pile-depth-sheet';
     edge.style.setProperty('--depth-index',String(i));
     depth.append(edge);
    }
    el.append(depth);
   }
   const faces=[];
   // Closed piles render only their top card. The first fan gesture lazily
   // creates every lower face before applying the initial spread distance.
   function makePileFace(i){
    const item=pile.cards[i],card=presentation.card(item);
    const face=document.createElement('div');
    face.className='table-pile-top'+(item.faceUp?' is-face-up':' is-face-down');
    face.dataset.instanceId=item.instanceId||'';
    face.dataset.cardId=item.id;
    face.dataset.pileIndex=String(i);
    face.title=expanded?'タップでこの札を裏返す／ドラッグでこの札から上の'+(i+1)+'枚を移動':'タップで一番上の札を裏返す／ドラッグして取り出す';
    const offset=expanded?TabulaObjectEngine.fanOffset(fan,pile.cards.length,i,pileSize):{x:0,y:0};
    face.style.left=offset.x+'px';
    face.style.top=offset.y+'px';
    face.style.zIndex=String(10+pile.cards.length-1-i);
    face.style.setProperty('--rotation',((item.angle||0)+(item.reversed&&item.faceUp?180:0))+'deg');
    if(item.faceUp&&card){
     // Stack faces align with the pile; only upright/reversed orientation
     // affects the artwork, not the card's loose-table rotation.
     const artwork=document.createElement('div');
     artwork.className='table-pile-artwork';
     artwork.style.transform='rotate('+(item.reversed?180:0)+'deg)';
     artwork.innerHTML=presentation.mark(card,presentation.appearance(item),item);
     face.append(artwork);
    }else{face.innerHTML='<div class="face back"></div>';presentation.back(face.firstElementChild,item.sourceDeck);}
    el.append(face);faces.push(face);
    return face;
   }
   function materializePileFaces(){
    if(faces.length===pile.cards.length)return;
    for(let i=pile.cards.length-1;i>=0;i--){
     if(!faces.some(face=>Number(face.dataset.pileIndex)===i))makePileFace(i);
    }
   }
   if(expanded)materializePileFaces();else makePileFace(0);
   const fanGrip=TabulaObjectDrag.pileTool('fan');
   const applyFan=next=>{
    materializePileFaces();
    TabulaTablePiles.setFan(state,pile.id,next.dx,next.dy);
    faces.forEach(face=>{
     const index=Number(face.dataset.pileIndex),offset=TabulaObjectEngine.fanOffset(next,pile.cards.length,index,pileSize);
     face.style.left=offset.x+'px';
     face.style.top=offset.y+'px';
    });
   };
   TabulaObjectDrag.bindFan(fanGrip,{read:()=>TabulaTablePiles.fanOf(pile),dimensions:()=>({w:pileSize.w*(tableCamera.scale||1),h:pileSize.h*(tableCamera.scale||1),count:pile.cards.length}),preview:applyFan,commit:next=>{TabulaTablePiles.setFan(state,pile.id,next.dx,next.dy);render();saveLocal()},cancel:initial=>{TabulaTablePiles.setFan(state,pile.id,initial.dx,initial.dy);render()}});
   el.append(fanGrip);
   // Count is informational only; selecting several cards happens by
   // spreading the pile and dragging the desired depth.
   const countBadge=TabulaObjectDrag.pileTool('count');
   countBadge.textContent=pile.cards.length+'枚';
   countBadge.setAttribute('aria-hidden','true');
   el.append(countBadge);
   for(const face of faces)face.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;e.preventDefault();e.stopPropagation();
    const startX=e.clientX,startY=e.clientY;let dragged=false;
    const hold=armCardLongPress(e,()=>selectPile(pile.id));
    const index=Number(face.dataset.pileIndex);
    const count=expanded?index+1:1;
    const moving=expanded?faces.filter(node=>Number(node.dataset.pileIndex)<=index):[face];
    // Consistent with independent-card dwell: a stationary intentional overlap
    // arms stack creation, while a quick release preserves ordinary withdrawal.
    const stackIntent=cardStackIntent(face,()=>dragged&&!dualSession&&!spreadWorkbench&&!pilePlacementArmed);
    const clearPileStack=()=>stackIntent.clear();
    const updatePileStack=()=>stackIntent.update();
    face.setPointerCapture(e.pointerId);
    const move=ev=>{
     moveCardLongPress(hold,ev);
     if(!dragged&&Math.hypot(ev.clientX-startX,ev.clientY-startY)>7){
      dragged=true;clearSelectionForMove();el.classList.add('pile-drag-active');
     }
     if(dragged){
      for(const node of moving)node.style.transform='translate('+(ev.clientX-startX)+'px,'+(ev.clientY-startY)+'px)';
      updatePileStack();
      if(!dualSession&&!spreadWorkbench)highlightPileDropTarget(ev.clientX,ev.clientY,pile.id);
     }
    };
    const finish=ev=>{
     clearPileDropTarget();
     const heldSelected=hold.triggered;
     const stackNode=stackIntent.finish()?.el;
     const stackIndex=stackNode?Number(stackNode.dataset.index):null;
     const stackReady=dragged&&!!stackNode;
     clear();
     // Returning near the original grab point cancels an accidental pickup.
     if(dragged&&Math.hypot(ev.clientX-startX,ev.clientY-startY)<=28){
      render();setStatus('カードの移動を取り消しました。');return;
     }
     if(!dragged){
      if(heldSelected)return;
      if(revealSingleCard(pile.cards[index],face,captureTableUndo()))return;
      TabulaTablePiles.flipCard(state,pile.id,index);
      play('flip');commitTableChange();
      setStatus('束の'+(index+1)+'枚目のカードを'+(pile.cards[index].faceUp?'表':'裏')+'向きにしました。');
      return;
     }
     const destination=pileAtPoint(ev.clientX,ev.clientY,pile.id);
     try{
      if(stackReady&&!dualSession&&!spreadWorkbench){
       TabulaTablePiles.stackFromPile(state,pile.id,stackIndex,count);
       pileTakeCounts.delete(pile.id);
       setStatus(count+'枚を重ねて束を作りました。');
      }else if(destination){
       TabulaTablePiles.transfer(state,pile.id,destination,count);
       raiseSharedObject(TabulaSharedTable.objectKey(liveCardInstanceId,'pile',destination));
       pileTakeCounts.delete(pile.id);
       setStatus('上から'+count+'枚を別の束に重ねました。');
      }else if(count>1){
       const point=tablePoint(ev.clientX,ev.clientY),target=pileFrameTarget(point);
       const child=TabulaTablePiles.split(state,pile.id,count,point.x,point.y);
       if(target)TabulaTablePiles.registerFrame(state,child.id,target);
       pileTakeCounts.delete(pile.id);
       setStatus('上から'+count+'枚を新しい束に分けました。');
      }else{
       const pos=pileDropPosition(ev.clientX,ev.clientY);
       TabulaTablePiles.withdraw(state,pile.id,pos);
       pileTakeCounts.delete(pile.id);
       setStatus('束の一番上を取り出しました。');
      }
      commitTableChange();
     }catch(err){render();setStatus(err.message)}
    };
    const clear=()=>{
     cancelCardLongPress();
     clearPileDropTarget();
     clearPileStack();
     untrack();
     window.removeEventListener('keydown',onKeyDown,true);
    };
    const cancel=()=>{clear();render()};
    const onKeyDown=ev=>{
     if(ev.key!=='Escape')return;
     ev.preventDefault();ev.stopPropagation();
     clear();render();setStatus('カードの移動を取り消しました。');
    };
    const untrack=TabulaObjectDrag.trackPointer(face,e.pointerId,{move,finish,cancel});
    window.addEventListener('keydown',onKeyDown,true);
   });

  }else{
   const empty=document.createElement('span');empty.className='table-pile-empty';
   empty.textContent=''; // A bare frame is sufficient; keep interaction guidance in tooltips and the future help sheet.
   if(anchoredSlot&&!(settings.spread==='fourSeasons'&&pile.slot>=6)){
    empty.classList.add('refill-ready');
    empty.title='山札からこの位置に1枚補充';empty.setAttribute('aria-label','山札からこの位置に1枚補充');empty.setAttribute('role','button');empty.tabIndex=0;empty.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();empty.click()}});
    empty.addEventListener('click',event=>{
     event.preventDefault();event.stopPropagation();
     if(!state.deck.length){setStatus('山札にカードがありません。');return}
     drawAt(pile.slot);
    });
   }
   el.append(empty);
   const close=document.createElement('button');close.type='button';close.className='table-pile-remove';close.textContent='×';close.title='空の束を削除';
   close.onclick=()=>{if(persistentPileFrame(pile)){setStatus('この配置枠は再利用できます。');return}TabulaTablePiles.removeEmpty(state,pile.id);render();saveLocal()};if(persistentPileFrame(pile))close.hidden=true;el.append(close);
  }
  title.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;e.preventDefault();e.stopPropagation();
   const sx=e.clientX,sy=e.clientY;
   // Preserve the pile center relative to the grabbed handle, rather than snapping
   // the pile center to the pointer on the first movement.
   const startRect=el.getBoundingClientRect();
   const centerX=startRect.left+startRect.width/2;
   const centerY=startRect.top+startRect.height/2;
   let moved=false;
   title.setPointerCapture(e.pointerId);
   const position=ev=>tablePoint(centerX+ev.clientX-sx,centerY+ev.clientY-sy);
   const move=ev=>{
    if(!moved&&Math.hypot(ev.clientX-sx,ev.clientY-sy)<6)return;
    if(!moved){moved=true;clearSelectionForMove();if(pile.cards.length)el.classList.add('pile-drag-active')}
    const pt=position(ev);el.style.left=pt.x+'%';el.style.top=pt.y+'%';
    showPileDropTarget(pile.cards.length?pileOverlapDestination(zone,el):null);
   };
   const clear=()=>{clearPileDropTarget();el.classList.remove('pile-drag-active');untrack()};
   const end=ev=>{
    clear();
    if(!moved){
     selectPile(pile.id);
     roleSelect.hidden=!roleSelect.hidden;
     title.setAttribute('aria-expanded',String(!roleSelect.hidden));
     return;
    }
    const pt=position(ev);
    el.style.left=pt.x+'%';el.style.top=pt.y+'%';
    const destination=pileOverlapDestination(zone,el);
    if(destination&&pile.cards.length){
     const count=pile.cards.length;
     TabulaTablePiles.transfer(state,pile.id,destination,count);
     // Registered Four Seasons locations survive moving their entire contents.
     if(!persistentPileFrame(pile))
      TabulaTablePiles.removeEmpty(state,pile.id);
     pileTakeCounts.delete(pile.id);
     setStatus('束ごと'+count+'枚を別の束の上に重ねました。');
    }else{
     const target=persistentPileFrame(pile)?null:pileFrameTarget(pt,pile);
     if(target){
      TabulaTablePiles.registerFrame(state,pile.id,target);
      setStatus((target.slot+1)+'番の枠に束を配置しました。');
     }else{
      TabulaTablePiles.relocate(state,pile.id,pt.x,pt.y);
      if(Number.isInteger(pile.slot))pile.manualMoved=true;
      if(Number.isInteger(pile.slot)&&!persistentPileFrame(pile)&&
         ((spreadFramePolicy().pileSnap&&settings.presetSnap!==false&&!dualSession)||
          (settings.spread==='monteCarlo'&&(pile.x<12||pile.x>88||pile.y<3||pile.y>97)))){
       TabulaTablePiles.detachFrame(state,pile.id);
      }
     }
    }
    // Raise the surviving physical pile only after a successful move.
    if(pile.cards.length||destination)raiseSharedObject(TabulaSharedTable.objectKey(liveCardInstanceId,'pile',destination||pile.id));
    commitTableChange();
   };
   const cancel=()=>{clear();render()};
   const untrack=TabulaObjectDrag.trackPointer(title,e.pointerId,{move,finish:end,cancel});
   title.addEventListener('click',e=>{
    if(e.detail!==0)return;
    selectPile(pile.id);
    roleSelect.hidden=!roleSelect.hidden;
    title.setAttribute('aria-expanded',String(!roleSelect.hidden));
   });
  });
  zone.append(el);
 }
}
// Frame visibility is separate from the stored spread geometry.
// Spread display policy: built-in overrides and optional user-defined spread fields.
const BUILTIN_FRAME_POLICIES=Object.freeze({fourSeasons:{initialVisible:true,pileSnap:false},monteCarlo:{pileSnap:false}});
function spreadFramePolicy(id=settings.spread){
 const custom=spreadLibrary.find(item=>item.id===id);
 const policy=BUILTIN_FRAME_POLICIES[id]||custom?.framePolicy||{};
 return {initialVisible:policy.initialVisible===true,pileSnap:policy.pileSnap!==false,keepEmptyFrames:policy.keepEmptyFrames!==false};
}
function persistentPileFrame(pile){
 const slot=Number.isInteger(pile.slot)?getSlots()[pile.slot]:null;
 return !!(slot?.frameRole&&slot.frameRole!=='card'&&spreadFramePolicy().keepEmptyFrames);
}
function pileFrameTarget(point,pile=null){
 if(settings.presetSnap===false||!spreadFramePolicy().pileSnap||settings.spread==='free'||spreadWorkbench||dualSession)return null;
 const z=$('zone').getBoundingClientRect(),m=metrics();
 if(!z.width||!z.height)return null;
 const available=getSlots().map((p,i)=>({...p,slot:i})).filter(p=>!state.placed.some(c=>c.slot===p.slot)&&!(state.tablePiles||[]).some(q=>q!==pile&&q.slot===p.slot));
 return TabulaObjectSnap.nearestFrame(point,available,{scaleX:z.width/100/Math.max(1,m.w),scaleY:z.height/100/Math.max(1,m.h),maxScore:0.85});
}
function resetFramesForSpread(id=settings.spread){
 settings.framesVisible=spreadFramePolicy(id).initialVisible;
}
function syncPresetSnap(){
 const button=$('presetSnapToggle');
 if(!button)return;
 const enabled=settings.presetSnap!==false;
 button.textContent='配置枠への吸着：'+(enabled?'ON':'OFF');
 button.setAttribute('aria-pressed',String(enabled));
 button.title=enabled?'手動移動した個体・束を許可された空き配置枠へ吸着させる':'手動移動では配置枠に吸着させない（通常の配札は維持）';
}
// Reconcile only placement frames; keep card nodes, pointer state and scroll intact.
function refreshSpreadFrames(zone=$('zone')){
 const occupied=occupiedSpreadSlots(),registered=new Set((state.tablePiles||[]).map(p=>p.slot).filter(Number.isInteger));
 const existing=new Map();
 for(const frame of zone.querySelectorAll('.slot[data-slot-index]')){
  const index=Number(frame.dataset.slotIndex);
  if(existing.has(index))frame.remove();else existing.set(index,frame);
 }
 getSlots().forEach((p,i)=>{
  const pile=registered.has(i),visible=!occupied.has(i)||pile||settings.spread==='monteCarlo';
  let n=existing.get(i);existing.delete(i);
  if(!visible){n?.remove();return}
  if(!n){
   n=document.createElement('div');n.className='slot';n.dataset.slotIndex=String(i);
   const number=document.createElement('span');number.className='slot-num';number.textContent=String(i+1);n.append(number);
   n.addEventListener('click',()=>{if(!n.classList.contains('registered-pile-frame'))drawAt(i)});
   zone.prepend(n);
  }
  n.classList.toggle('registered-pile-frame',pile);
  n.style.left=p.x+'%';n.style.top=p.y+'%';n.style.setProperty('--angle',p.angle+'deg');
  n.style.pointerEvents=pile?'none':'';
  const number=n.querySelector('.slot-num');if(number)number.hidden=!spreadWorkbench;
 });
 for(const frame of existing.values())frame.remove();
}
function syncFrameVisibility(){
 const visible=settings.framesVisible!==false;
 $('zone').classList.toggle('frames-hidden',!visible&&!spreadWorkbench);
 const button=$('quickFrames');
 if(button){
  button.textContent='配置枠：'+(visible?'ON':'OFF');
  button.setAttribute('aria-pressed',String(visible));
  button.title=visible?'配置枠を隠す':'配置枠を表示する';
 }
}
function setFrameVisibility(visible,persist=true){
 settings.framesVisible=!!visible;
 syncFrameVisibility();
 if(persist)saveLocal();
}
function render(){
 syncLiveCardStockLabel();
 syncOpenMode();
 renderActiveClothFigure();
 stopFreeSlide();
 syncFrameVisibility();syncPresetSnap();
 alignRegisteredSpreadPositions();
 updateAppearanceControls();
 refreshClothIndicators();
 if(lastRenderedSpread!==null&&lastRenderedSpread!==settings.spread){
  // A manually moved deck belongs to the current spread only.
  // Switching spreads restores the destination spread's default deck position.
  settings.deckPosition=spreadDeckPosition(settings.spread);
 }
 lastRenderedSpread=settings.spread;
 syncFreeSnapButton();updateNaturalTiltButton();syncSpreadDeckPositionButton();syncTabulaBack();$('surface').classList.toggle('celtic-spread',settings.spread==='celtic');$('surface').classList.toggle('four-seasons-spread',settings.spread==='fourSeasons');updateLiveResults();const m=metrics(),zone=$('zone');$('deck')?.style.setProperty('--deck-tool-size',Math.max(16,Math.min(30,Math.round(m.w*0.18)))+'px');zone.innerHTML='';zone.style.setProperty('--cw',m.w+'px');zone.style.setProperty('--ch',m.h+'px');const assigned=new Set([...occupiedSpreadSlots(),...(state.tablePiles||[]).map(pile=>pile.slot).filter(Number.isInteger)]);refreshSpreadFrames(zone);state.placed.forEach((p,i)=>{const card=cardHTML(p,i,m);if(spreadWorkbench&&spreadWorkbench.chosen.includes(i))card.classList.add('spread-numbered');zone.append(card)});if(spreadWorkbench){state.placed.forEach((p,i)=>{const b=document.createElement('span');b.className='spread-edit-badge'+(spreadWorkbench.chosen.includes(i)?'':' unassigned');const k=spreadWorkbench.chosen.indexOf(i);b.textContent=k<0?'?':String(k+1);b.style.left=`calc(${p.x}% + ${m.w*.48}px)`;b.style.top=`calc(${p.y}% - ${m.h*.48}px)`;zone.append(b)})}if(settings.labels&&!spreadWorkbench){state.placed.forEach(item=>{if(item.slot==null)return;const slot=getSlots()[item.slot];if(!slot)return;zone.append(createPlacedSlotLabel(item,slot,item.slot,m))});getSlots().forEach((p,i)=>{if(assigned.has(i))return;const t=document.createElement('span');t.className='zone-label';t.textContent=window.innerWidth<=780?String(i+1):`${i+1} ${compactGridPositionName(p.name)}`;t.title=`${i+1} ${gridPositionTitle(p.name)}`;if(window.innerWidth<=780)t.classList.add('mobile-num-label');const dist=window.innerWidth<=780?m.h*.52+5:m.h*.52+8;const rad=p.angle*Math.PI/180;t.style.left=`calc(${p.x}% + ${(Math.sin(rad)*dist).toFixed(1)}px)`;t.style.top=`calc(${p.y}% - ${(Math.cos(rad)*dist).toFixed(1)}px)`;t.style.transform=`translate(-50%,-50%) rotate(${p.angle}deg)`;t.style.zIndex=(settings.crossLabelLayer==='front'?'310':'2');zone.append(t)})}renderTablePiles(zone,m);updateCardSelection();const deck=$('deck');const renderedDeckSource=dualSession?.mixed?state.deck[0]?.sourceDeck:(isIndependentTables()?dualSession.activePile:'A');physicalBackPresentation(deck,state.deck[0],renderedDeckSource);deck.dataset.appearance=appearanceForCard(state.deck[0]);if(!liveCombinedRegistry())deck.dataset.appearance=appearanceForPile(renderedDeckSource);if(deck.dataset.appearance==='worn')deck.dataset.wearVariant=wearVariant(dualSession?.mixed?state.deck[0]:(isIndependentTables()?state.deck[0]:(dualSession?.piles.A[0]||state.deck[0])));else delete deck.dataset.wearVariant;if(dualSession){deck.dataset.backTone=dualSession.mixed?dualBackTone(state.deck[0]?.sourceDeck):dualBackTone(isIndependentTables()?dualSession.activePile:'A')}else delete deck.dataset.backTone;deck.classList.toggle('empty',dualSession&&!dualSession.mixed&&!isIndependentTables()?dualSession.piles.A.length===0:state.deck.length===0);deck.style.setProperty('--cw',m.w+'px');deck.style.setProperty('--ch',m.h+'px');physicalPresentationSize(deck,m,state.deck[0],deck.dataset.appearance);positionSecondDeck(m);$('surface').classList.toggle('compact-spread',settings.spread!=='celtic');$('spreadNotebook').hidden=!!spreadWorkbench;$('deckCount').textContent=`山札 ${state.deck.length}枚 / 配札 ${state.placed.filter(c=>!c.auxiliaryPile).length}枚 / 別札 ${state.placed.filter(c=>c.auxiliaryPile).length}枚 / 束 ${(state.tablePiles||[]).reduce((n,p)=>n+(p.cards?.length||0),0)}枚 / 除外 ${(state.removed||[]).length}枚`;applyDeckPosition();const removedSize=(state.removed||[]).length;const removedPile=$('removedPile');physicalBackPresentation(removedPile.querySelector('.removed-pile-card'),state.removed?.at(-1));removedPile.style.setProperty('--cw',m.w+'px');removedPile.style.setProperty('--ch',m.h+'px');physicalPresentationSize(removedPile,m,state.removed?.at(-1),appearanceForCard(state.removed?.at(-1)));removedPile.classList.toggle('visible',removedSize>0);$('removedPileCount').textContent=removedSize+'枚';$('removedPileCount').hidden=!settings.labels;const s=state.selected;if(s!=null&&state.placed[s]){const p=state.placed[s],c=physicalCardDetail(p)?.display||{name:p.id},pos=p.slot!=null?getSlots()[p.slot]:null;$('infoText').textContent=`${c.name}（${p.reversed?'逆位置':'正位置'}）${pos?` — ${p.slot+1}. ${pos.name}：${pos.detail}`:' — 自由配置'}`}else if(inspectionEnabled()){$('infoText').textContent='表向きのカードをクリックすると、完成形と説明が開きます。'}else{$('infoText').textContent='カードをクリックすると表裏が切り替わります。ドラッグで移動できます。基本の配札後も、山札から補助カードを自由に追加できます。右クリックで90°回転（PC）。'}$('altar').classList.toggle('hidden',!settings.altar);$('altar').hidden=!settings.altar;$('altar').style.display=settings.altar?'':'none';$('cloth').style.setProperty('--cloth',colors[settings.color][1]);$('clothName').textContent=colors[settings.color][0];$('swatches').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('active',i===settings.color));updateCompletionAppearance();renderRetainedCards();refreshSharedObjectOrder();}function parseDealSchedule(value){
 const plan=new Map(),raw=String(value||'').trim();if(!raw)return plan;
 for(const token of raw.split(/[,，、;；\n]+/)){
  const t=token.trim();if(!t)continue;
  const m=t.match(/^(\d+)\s*[:：]\s*(\d+)$/);
  if(!m)throw Error('追加指定は「4:2, 7:1」の形式で入力してください。');
  const ordinal=Number(m[1]),count=Number(m[2]);
  if(ordinal<1||ordinal>200||count<1||count>78)throw Error('指定範囲を確認してください（配札番号1〜200、除外枚数1〜78）。');
  plan.set(ordinal,(plan.get(ordinal)||0)+count);
 }
 return plan;
}
function activeFixedReservations(){
 const slots=spreadWorkbench?[]:presets[settings.spread]||[];
 if(!slots.some(slot=>slot.fixedCard))return null;
 const occupied=new Map(state.placed.filter(c=>Number.isInteger(c.slot)).map(c=>[c.slot,c]));
 for(const pile of state.tablePiles||[])if(pile.cards.length&&Number.isInteger(pile.slot))occupied.set(pile.slot,{});
 return TabulaSpreadStore.reserveFixedCards(state.deck,slots,occupied);
}
function applyDealRemoval(fixed=null,needsUnreserved=false){
 const ordinal=state.placed.filter(c=>!c.significator).length+1;
 let plan;try{plan=parseDealSchedule(settings.dealSkipSchedule)}catch(e){setStatus(e.message);return false}
 const count=(ordinal===1?Math.max(0,Math.trunc(Number(settings.dealSkipFirst)||0)):0)+(plan.get(ordinal)||0);
 // On a fixed spread, a normal draw or omission must never consume a reserved card.
 const eligible=fixed?state.deck.filter(c=>!fixed.reserved.has(c)):null;
 if(eligible&&eligible.length<count+(needsUnreserved?1:0)){setStatus('固定札を確保すると配札・除外用のカードが不足します。');return false}
 if(!Array.isArray(state.removed))state.removed=[];
 if(!state.placed.some(c=>!c.significator)&&!Array.isArray(state.dealCheckpoint))state.dealCheckpoint=state.deck.map(c=>({...c}));
 if(state.deck.length<=count){setStatus(`第${ordinal}枚の配札前に山札が不足しています（除外${count}枚、残り${state.deck.length}枚）。`);return false}
 if(count){if(eligible){const removed=eligible.slice(0,count);for(const card of removed)state.deck.splice(state.deck.indexOf(card),1);state.removed.push(...removed)}else state.removed.push(...state.deck.splice(0,count));setStatus(`第${ordinal}枚の配札前に${count}枚を取り除きました（累計${state.removed.length}枚）。`)}
 return true;
}
function animateCardFromDeck(index,sourceRect){
 const zone=$('zone');
 // Use the placed card itself: the destination frame may be rotated, but
 // its post-transform bounding box must NEVER become the flying card's size.
 const cardsOnTable=Array.from(zone.children).filter(el=>el.classList.contains('card'));
 return animateDealtCard(cardsOnTable[index],sourceRect);
}
function animateDealtCard(card,sourceRect,pileAngle){
 if(!card?.animate||!sourceRect)return Promise.resolve();
 const end=card.getBoundingClientRect();if(!end.width||!end.height)return Promise.resolve();
 if(card.classList.contains('faceup'))card.classList.add('instant-faceup');
 const visualScale=tableCamera.scale||1;
 const physicalWidth=card.offsetWidth*visualScale;
 const physicalHeight=card.offsetHeight*visualScale;
 const angle=pileAngle??(Number.parseFloat(getComputedStyle(card).getPropertyValue('--rotation'))||0);
 // Equivalent angle within [-180,180): a 315-degree destination should
 // rotate through -45 degrees rather than making almost a full revolution.
 const arrivalAngle=((angle+180)%360+360)%360-180;
 const endX=end.left+end.width/2,endY=end.top+end.height/2;
 const ghost=card.cloneNode(true);
 ghost.style.cssText='position:fixed;pointer-events:none;margin:0;z-index:100000;left:'+endX+'px;top:'+endY+'px;width:'+physicalWidth+'px;height:'+physicalHeight+'px;transform:translate(-50%,-50%) rotate('+arrivalAngle+'deg);';
 // A cloned card leaves #zone, losing zone-scoped Worn rules. Copy the
 // rendered back directly to the flying face instead of adding new CSS.
 if(pileAngle!==undefined||card.dataset.appearance==='worn'){
  const originalBack=card.querySelector('.face.back');
  const ghostBack=ghost.querySelector('.face.back');
  if(originalBack&&ghostBack){
   const computed=getComputedStyle(originalBack);
   for(const prop of ['background-image','background-size','background-position','background-repeat','filter','border']){
    ghostBack.style.setProperty(prop,computed.getPropertyValue(prop),'important');
   }
  }
 }
 document.body.append(ghost);
 card.style.visibility='hidden';
 const dx=sourceRect.left+sourceRect.width/2-endX,dy=sourceRect.top+sourceRect.height/2-endY;
 // The translate is in viewport coordinates; only the card itself rotates.
 // Keep the card's own aspect ratio unchanged throughout the entire flight.
 const flight=TabulaDealAnimation.create(
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'standard':settings.dealAnimation,
  {dx,dy,arrivalAngle,wind:Math.random()*2-1,
   bounds:{
    minX:Math.min(dx,physicalWidth*.68+8-endX),
    maxX:Math.max(dx,window.innerWidth-physicalWidth*.68-8-endX),
    minY:Math.min(dy,physicalHeight*.68+8-endY),
    maxY:Math.max(dy,window.innerHeight-physicalHeight*.68-8-endY)
   }}
 );
 const animation=ghost.animate(flight.frames,{duration:flight.duration,easing:flight.easing});
 const finished=animation.finished.catch(()=>{}).then(()=>{ghost.remove();card.style.visibility='';card.classList.remove('instant-faceup')});
 // Allow custom workflow scheduling to use the actual preset duration,
 // without changing the Promise-based interface for ordinary dealing.
 finished.duration=flight.duration;
 return finished;
}
// Select a physical card from the current deck and place it at an exact table point.
let chosenPhysicalCardId=null;
let chosenPhysicalRole='ordinary';
function installPhysicalCardPicker(){
 const panel=document.createElement('div');panel.id='physicalCardPicker';
 panel.style.cssText='position:fixed;inset:0;z-index:12000;background:#07110ed9;display:none;align-items:center;justify-content:center;padding:16px;';
 const dialog=document.createElement('div');dialog.style.cssText='width:min(580px,94vw);max-height:82vh;overflow:auto;background:#192620;color:#e5d9bf;border:1px solid #a68d60;border-radius:9px;padding:18px;box-shadow:0 14px 48px #000a;';
 const head=document.createElement('div');head.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;';
 const title=document.createElement('strong');title.textContent='山札からカードを選ぶ';
 const close=document.createElement('button');close.type='button';close.textContent='閉じる';close.onclick=()=>panel.style.display='none';
 head.append(title,close);
 const filter=document.createElement('input');filter.type='search';filter.placeholder='カード名を検索';filter.setAttribute('aria-label','カード名を検索');filter.style.cssText='width:100%;box-sizing:border-box;padding:9px;background:#101a16;color:#eee;border:1px solid #7e7053;border-radius:4px;margin-bottom:12px;';
 const list=document.createElement('div');list.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(125px,1fr));gap:7px;';
 const note=document.createElement('p');note.style.cssText='font-size:12px;opacity:.75;margin:0 0 12px';note.textContent='カードを選び、配置枠または卓上をクリックしてください。選んだカードは山札から抜かれます。';
 const roleRow=document.createElement('label');roleRow.style.cssText='display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:13px;cursor:pointer;';
 const signifyCheck=document.createElement('input');signifyCheck.type='checkbox';signifyCheck.style.accentColor='#b99b68';
 roleRow.append(signifyCheck,document.createTextNode('シグニフィケイターとして配置'));
 // Directly edit the live deck, so normal Deal and existing snapshot saves
 // require no additional scenario state or separate persistence format.
 let pickerMode='place';
 const tabs=document.createElement('div');
 tabs.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:0 0 13px;';
 const placeTab=document.createElement('button'),orderTab=document.createElement('button');
 placeTab.type=orderTab.type='button';
 placeTab.textContent='卓に配置';orderTab.textContent='山札の順序を編集';
 const orderHint=document.createElement('p');
 orderHint.style.cssText='font-size:12px;line-height:1.65;margin:0 0 12px;color:#d7c7a7;';
 orderHint.textContent='上から配る順番です。≡をドラッグして移動できます。スマホでは≡を押したまま移動してください。正逆も個別に指定できます。';
 const orderCount=document.createElement('span');
 orderCount.style.cssText='display:block;font-size:11px;margin:0 0 9px;color:#c7b696;';
 tabs.append(placeTab,orderTab);
 const refreshMode=()=>{
  const editing=pickerMode==='order';
  title.textContent=editing?'山札の順序を編集':'山札からカードを選ぶ';
  note.hidden=editing;roleRow.style.display=editing?'none':'flex';
  returnTitle.hidden=editing;returns.style.display=editing?'none':'flex';
  orderHint.hidden=!editing;orderCount.hidden=!editing;
  list.style.gridTemplateColumns=editing?'minmax(0,1fr)':'repeat(auto-fill,minmax(125px,1fr))';
  for(const [button,on] of [[placeTab,!editing],[orderTab,editing]]){
   button.setAttribute('aria-pressed',String(on));
   button.style.cssText='min-width:0;padding:10px 6px;border-radius:5px;border:1px solid '+(on?'#d0b47e':'#75684e')+';background:'+(on?'#5b4b31':'#29392e')+';color:#f4e7cb;font-size:12px;';
  }
  populate();
 };
 placeTab.onclick=()=>{pickerMode='place';filter.value='';refreshMode()};
 orderTab.onclick=()=>{pickerMode='order';chosenPhysicalCardId=null;filter.value='';refreshMode()};
 const returnTitle=document.createElement('p');returnTitle.style.cssText='margin:16px 0 8px;font-size:13px';returnTitle.textContent='指定して置いたカードを山札へ戻す';
 const returns=document.createElement('div');returns.style.cssText='display:flex;flex-wrap:wrap;gap:6px;';
 dialog.append(head,tabs,note,roleRow,orderHint,orderCount,filter,list,returnTitle,returns);panel.append(dialog);document.body.append(panel);
 panel.addEventListener('pointerdown',e=>{if(e.target===panel)panel.style.display='none'});
 const buttonStyle='padding:8px 6px;background:#29392e;color:#e9dec9;border:1px solid #7b6b4e;border-radius:4px;cursor:pointer;text-align:left;font-size:12px;';
 function moveInDeck(sourceId,targetId){
  if(!sourceId||!targetId||sourceId===targetId)return;
  const start=state.deck.findIndex(c=>c.instanceId===sourceId||(!c.instanceId&&c.id===sourceId));
  const end=state.deck.findIndex(c=>c.instanceId===targetId||(!c.instanceId&&c.id===targetId));
  if(start<0||end<0)return;
  const [entry]=state.deck.splice(start,1);
  state.deck.splice(end,0,entry);
  state.dealCheckpoint=null;
  saveLocal();render();populate();
  setStatus('山札の順序を変更しました。次のディールから適用されます。');
 }
 function populate(){
  list.replaceChildren();returns.replaceChildren();
  const q=filter.value.trim().toLocaleLowerCase();
  if(pickerMode==='order'){
   const entries=state.deck.map((entry,index)=>({entry,index})).filter(({entry})=>{
    const name=physicalCardName(entry,{sourceLabel:true});
    return !q||name.toLocaleLowerCase().includes(q)||entry.id.toLocaleLowerCase().includes(q);
   });
   orderCount.textContent='山札 '+state.deck.length+'枚 ／ 表示 '+entries.length+'枚（上が最初に配るカード）';
   let draggingId=null;
   const keyOf=e=>e.instanceId||e.id;
   for(const {entry,index} of entries){
    const id=keyOf(entry),name=physicalCardName(entry,{sourceLabel:true});
    const row=document.createElement('div');
    row.dataset.deckCardId=id;
    row.style.cssText='display:flex;align-items:center;gap:7px;min-width:0;padding:6px;border:1px solid #75684e;border-radius:5px;background:#27392f;color:#e9dec9;font-size:12px;';
    const indexLabel=document.createElement('span');indexLabel.textContent=String(index+1);
    indexLabel.style.cssText='width:24px;text-align:right;flex:none;color:#bbaa86;font-variant-numeric:tabular-nums;';
    const grip=document.createElement('button');grip.type='button';grip.textContent='≡';grip.setAttribute('aria-label',name+'をドラッグして並べ替え');
    grip.style.cssText='padding:6px 8px;min-width:31px;min-height:34px;cursor:grab;touch-action:none;background:#455446;color:#ead4a5;border:1px solid #8c7b56;border-radius:4px;';
    const label=document.createElement('span');label.textContent=name;label.style.cssText='flex:1;min-width:0;overflow-wrap:anywhere;';
    const reverse=document.createElement('label');reverse.style.cssText='display:flex;align-items:center;gap:3px;white-space:nowrap;cursor:pointer;font-size:11px;';
    const check=document.createElement('input');check.type='checkbox';check.checked=!!entry.reversed;check.setAttribute('aria-label',name+'を逆位置にする');
    check.onchange=()=>{
     const current=state.deck.find(c=>keyOf(c)===id);
     if(!current)return;current.reversed=check.checked;state.dealCheckpoint=null;
     saveLocal();setStatus(name+'：'+(check.checked?'逆位置':'正位置')+'に指定しました。');
    };
    reverse.append(check,document.createTextNode('逆'));
    const up=document.createElement('button'),down=document.createElement('button');
    for(const [button,text,delta] of [[up,'↑',-1],[down,'↓',1]]){
     button.type='button';button.textContent=text;button.title=delta<0?'一つ上へ':'一つ下へ';
     button.setAttribute('aria-label',name+(delta<0?'を一つ上へ':'を一つ下へ'));
     button.disabled=index+delta<0||index+delta>=state.deck.length;
     button.style.cssText='padding:4px 5px;min-width:26px;min-height:32px;background:#29392e;color:#e9dec9;border:1px solid #7b6b4e;border-radius:4px;';
     button.onclick=()=>{
      const adjacent=state.deck[index+delta];
      if(adjacent)moveInDeck(id,keyOf(adjacent));
     };
    }
    // Pointer-based reordering works with touch and mouse without requiring
    // an external drag library. Only the grip captures touch, leaving list
    // scrolling and checkbox interaction unaffected.
    grip.addEventListener('pointerdown',event=>{
     if(event.button!==0||state.deck.length<2)return;
     draggingId=id;grip.setPointerCapture(event.pointerId);row.style.opacity='.7';
    });
    grip.addEventListener('pointerup',event=>{
     if(!draggingId)return;
     const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-deck-card-id]');
     const destination=target?.dataset.deckCardId;
     row.style.opacity='';draggingId=null;
     if(destination&&destination!==id)moveInDeck(id,destination);
    });
    grip.addEventListener('pointercancel',()=>{draggingId=null;row.style.opacity='';});
    row.append(indexLabel,grip,label,reverse,up,down);
    list.append(row);
   }
   if(!entries.length){const empty=document.createElement('p');empty.textContent='該当するカードは山札にありません。';list.append(empty)}
   return;
  }
  for(const entry of state.deck){
   if(!physicalCardDetail(entry))continue;
   const name=physicalCardName(entry,{sourceLabel:true});
   if(q&&!name.toLocaleLowerCase().includes(q)&&!entry.id.toLocaleLowerCase().includes(q))continue;
   const b=document.createElement('button');b.type='button';b.textContent=name;b.style.cssText=buttonStyle;
   b.onclick=()=>{chosenPhysicalCardId=entry.instanceId||entry.id;chosenPhysicalRole=signifyCheck.checked?'significator':'ordinary';panel.style.display='none';setStatus('「'+name+'」を'+(chosenPhysicalRole==='significator'?'シグニフィケイターとして':'')+'選択中。卓上をクリックして配置（Escで解除）。');};
   list.append(b)
  }
  if(!list.childElementCount){const empty=document.createElement('span');empty.textContent='該当するカードは山札にありません。';list.append(empty)}
  for(const item of state.placed.filter(c=>c.physicalSelection)){
   const b=document.createElement('button');b.type='button';
   b.textContent=physicalCardName(item,{sourceLabel:true})+' ↩';b.style.cssText=buttonStyle;
   b.onclick=()=>{
    const idx=state.placed.findIndex(c=>c.physicalSelection&&(item.instanceId?c.instanceId===item.instanceId:c.id===item.id));
    if(idx<0)return;
    const [removed]=state.placed.splice(idx,1);
    state.deck.unshift(TabulaPhysicalIdentity.preserveCard(removed));
    render();saveLocal();populate();setStatus('カードを山札へ戻しました。');
   };returns.append(b)
  }
  returnTitle.style.display=returns.childElementCount?'block':'none';
 }
 filter.addEventListener('input',populate);
 window.openPhysicalCardPicker=()=>{chosenPhysicalCardId=null;pickerMode='place';filter.value='';refreshMode();panel.style.display='flex';filter.focus()};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&chosenPhysicalCardId){chosenPhysicalCardId=null;setStatus('指定カードの配置を解除しました。')}});
 $('zone').addEventListener('click',e=>{
  if(!chosenPhysicalCardId||panel.style.display==='flex')return;
  e.preventDefault();e.stopImmediatePropagation();
  const idx=state.deck.findIndex(c=>(c.instanceId||c.id)===chosenPhysicalCardId);
  if(idx<0){chosenPhysicalCardId=null;setStatus('選択したカードは山札にありません。');return}
  const rect=$('zone').getBoundingClientRect();
  const x=(e.clientX-rect.left)/rect.width*100,y=(e.clientY-rect.top)/rect.height*100;
  if(x<0||x>100||y<0||y>100)return;
  // A selected card placed on a registered frame owns that slot, so a later
  // automatic deal skips it. Grand Star always reserves slot 1 for its
  // significator; the exact preset coordinates take precedence over a click.
  const slots=getSlots();
  const selectedFrame=e.target.closest('.slot');
  const registeredIndex=selectedFrame&&selectedFrame.parentElement===$('zone')
   ?Number(selectedFrame.dataset.slotIndex):null;
  // A hidden frame has pointer-events:none, so its DOM element cannot be the
  // click target. Resolve the closest preset position geometrically as well.
  const m=metrics(),hitW=Math.max(1,m.w),hitH=Math.max(1,m.h);
  let nearest=null,nearestDistance=Infinity;
  if(settings.spread!=='free'){
   for(let i=0;i<slots.length;i++){
    const center=slots[i],dx=(x-center.x)*rect.width/100,dy=(y-center.y)*rect.height/100;
    const distance=(dx/hitW)**2+(dy/hitH)**2;
    if(distance<nearestDistance){nearest=i;nearestDistance=distance;}
   }
  }
  const isRegistered=Number.isInteger(registeredIndex)&&registeredIndex>=0&&registeredIndex<slots.length;
  const nearbySlot=nearestDistance<=0.65?nearest:null;
  const targetSlot=settings.spread==='grandStar'&&chosenPhysicalRole==='significator'
   ?0:(settings.spread!=='free'?(isRegistered?registeredIndex:nearbySlot):null);
  if(targetSlot!==null&&(hasOccupiedSpreadSlot(targetSlot)
     ||(state.tablePiles||[]).some(p=>p.slot===targetSlot))){
   setStatus('その配置枠にはすでにカードがあります。');return;
  }
  const slot=targetSlot!==null?slots[targetSlot]:null;
  const placement=slot?{x:slot.x,y:slot.y,angle:slot.angle}:{x,y,angle:0};
  const [entry]=state.deck.splice(idx,1);
  state.placed.push({...entry,slot:targetSlot,...placement,origin:{...placement},
   faceUp:true,dragOrder:nextPlacedStackOrder(),physicalSelection:true,
   significator:chosenPhysicalRole==='significator'});
  chosenPhysicalCardId=null;play('deal');render();saveLocal();
  setStatus(chosenPhysicalRole==='significator'?'シグニフィケイターを配置しました。':'指定カードを山札から抜いて配置しました。');
 },true);
}
function nextPlacedStackOrder(){return Math.max(0,...state.placed.map(c=>Number(c.dragOrder)||0))+1}
function drawAt(slot=null,x=null,y=null,animateArrival=true){if(document.getElementById('physicalCutOverlay')){setStatus('カット中は配札できません。');return;}if(settings.spread==='fourSeasons'&&fourSeasonsHandGuard())return;if(!state.deck.length){setStatus('山札にカードがありません。');return}const slots=getSlots();const presetFacing=spreadDealPlan()?.steps.find(step=>step.type==='deal-remaining')?.faceUp;
 const dealFaceUp=typeof presetFacing==='boolean'?presetFacing:settings.dealFaceUp===true;if(settings.spread==='fourSeasons'&&slot!==null&&slot>=6){setStatus('フォー・シーズンズの自動配札先は①〜⑥のみです。');return}if(settings.spread!=='free'&&slot===null&&x===null&&y===null){slot=nextDealSlot();if(slot<0){setStatus('基本の配札は完了しました。山札をドラッグして補助カードを追加できます。');return}}if(slot!==null&&hasOccupiedSpreadSlot(slot)){setStatus('その位置にはすでにカードがあります。');return}const refillPile=slot!==null?anchoredPileAtSlot(slot):null;const physical=[...state.deck,...state.placed,...(state.removed||[]),...(state.tablePiles||[]).flatMap(p=>p.cards)];
 const seen=new Set(),duplicate=physical.find(c=>{const key=c.instanceId||c.id;if(seen.has(key))return true;seen.add(key);return false});
 if(duplicate){setStatus('カードが重複しています（'+duplicate.id+'）。バックアップを確認してください。');return}
 let fixed;try{fixed=activeFixedReservations()}catch(e){setStatus(e.message);return}
 const assignment=slot!==null?slots[slot]?.fixedCard:null;
 if(assignment&&refillPile){setStatus('固定札の位置には束を配置できません。');return}
 if(!applyDealRemoval(fixed,!!fixed&&!assignment))return;
 const chosen=fixed?(assignment?fixed.bySlot.get(slot):state.deck.find(c=>!fixed.reserved.has(c))):state.deck[0];
 if(!chosen){setStatus('配札できるカードがありません。');return}
 if(refillPile){
  // Refill the original registered location without creating a second card
  // location. Keep its ID, role and fan properties intact.
  const opening=TabulaTablePiles.roleOf(refillPile)==='waste'||dealFaceUp;
  const sourceRect=activeStockElement().getBoundingClientRect();
  if(fixed&&state.deck[0]!==chosen){state.deck.splice(state.deck.indexOf(chosen),1);state.deck.unshift(chosen)}
  TabulaTablePiles.drawFromDeck(state,refillPile.id,opening);
  play('deal');render();saveLocal();
  setStatus((slot+1)+'番の空いた束に1枚補充しました。');
  if(animateArrival&&settings.spread==='fourSeasons'){
   const face=[...$('zone').querySelectorAll('.table-pile')]
    .find(el=>el.dataset.pileId===refillPile.id)?.querySelector('.table-pile-top[data-pile-index="0"]');
   return animateDealtCard(face,sourceRect,Number(refillPile.angle)||0);
  }
  return Promise.resolve();
 }
 const sourceRect=activeStockElement().getBoundingClientRect(),next=state.deck.splice(state.deck.indexOf(chosen),1)[0],pos=slot!==null?slots[slot]:{x:x??50,y:y??50,angle:0};
 const faceUp=assignment?assignment.faceUp:dealFaceUp;
 state.placed.push({...next,...(assignment?{reversed:assignment.reversed}:{}),slot,x:pos.x,y:pos.y,angle:pos.angle,origin:{x:pos.x,y:pos.y,angle:pos.angle},faceUp,dragOrder:nextPlacedStackOrder()});play('deal');render();
 const arrival=animateArrival?animateCardFromDeck(state.placed.length-1,sourceRect):Promise.resolve();
 setStatus(`配札しました（${state.placed.length}枚・${faceUp?'表':'裏'}向き）。${faceUp?'':'カードをクリックして開いてください。'}`);
 saveLocal();return arrival;
}
// Previous fixed setTimeout(i*340) starts could pile up after a slow render,
// especially on the first deal after a spread switch. Wait for each flying
// card to complete before scheduling the next one.
let autoDealBusy=false;
// Four Seasons exposes the next stock card beside the physical stock instead
// of dealing it to a foundation, tableau, or talon automatically.
// A Four Seasons stock card must be placed in one of the ten registered
// physical frames before another card can leave the stock. Spatial movement
// alone never clears the outstanding hand.
function fourSeasonsHasUnplacedHand(){
 return state.placed.some(c=>!Number.isInteger(c.slot))
  ||(state.tablePiles||[]).some(p=>!Number.isInteger(p.slot)&&p.cards.length>0);
}
function fourSeasonsHandGuard(){
 if(settings.spread==='fourSeasons'&&fourSeasonsHasUnplacedHand()){
  setStatus('枠外の手札をファウンデーション・場札・タロンへ移してください。');
  return true;
 }
 return false;
}
async function revealFourSeasonsStock(stock=activeStockElement()){
 if(document.getElementById('physicalCutOverlay')){setStatus('カット中はカードを開けません。');return;}
 if(!state.deck.length){setStatus('山札がありません。');return}
 if(fourSeasonsHandGuard())return;
 const zone=$('zone');
 const zr=zone.getBoundingClientRect(),sr=stock.getBoundingClientRect();
 const m=metrics(),w=m.w*(tableCamera.scale||1);
 const cx=sr.left+sr.width/2+w*.3,cy=sr.top+sr.height/2-m.h*(tableCamera.scale||1)*1.2;
 const x=Math.max(7,Math.min(93,(cx-zr.left)/zr.width*100));
 const y=Math.max(8,Math.min(92,(cy-zr.top)/zr.height*100));
 if(!applyDealRemoval())return;
 const card=state.deck.shift();
 state.placed.push({...card,slot:null,x,y,angle:0,origin:{x,y,angle:0},
  faceUp:true,manualMoved:true,fourSeasonsReveal:true,dragOrder:nextPlacedStackOrder()});
 play('deal');render();saveLocal();
 setStatus('山札から1枚開きました。タロンまたは場札へドラッグしてください。');
 await animateCardFromDeck(state.placed.length-1,sr);
}
// Per-spread interactive prerequisites are resolved before the existing
// automatic deal. The modal never mutates the physical deck on cancellation.
let spreadDealPreparing=false;
function spreadDealPlan(){return globalThis.TabulaSpreadDeal?.resolve(settings.spread,spreadLibrary)||null}
function chooseSpreadDealCard(step){
 return new Promise(resolve=>{
  const overlay=document.createElement('div');overlay.className='spread-deal-selection';
  overlay.style.cssText='position:fixed;inset:0;z-index:13000;display:flex;align-items:center;justify-content:center;padding:16px;background:#07110eea;';
  const panel=document.createElement('section');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','相談者カードを選択');
  panel.style.cssText='box-sizing:border-box;width:min(600px,95vw);max-height:85vh;overflow:auto;padding:20px;background:#192620;color:#e5d9bf;border:1px solid #a68d60;border-radius:9px;box-shadow:0 14px 48px #000a;';
  const heading=document.createElement('h2');heading.textContent='相談者カードを選択';heading.style.cssText='font-size:19px;margin:0 0 12px;';
  const hint=document.createElement('p');hint.textContent='選択したカードを'+step.target+'番「'+(getSlots()[step.target-1]?.name||'代表カード')+'」に配置し、残りのカードを配ります。';hint.style.cssText='font-size:13px;line-height:1.65;';
  const recommendationNote=document.createElement('p');recommendationNote.textContent=step.recommendedNote||((step.recommendations||[]).length?'推奨カードは★印で先頭に表示します。推奨以外のカードも選択できます。':'');
  recommendationNote.style.cssText='font-size:12px;line-height:1.65;color:#d6c39a;margin:8px 0 12px;';
  const facingRow=document.createElement('label');facingRow.style.cssText='display:block;margin:12px 0;font-size:13px;';
  const facing=document.createElement('select');facing.setAttribute('aria-label','相談者カードの向き');
  for(const [value,name] of [['left','左向き（第6札が左・第5札が右）'],['right','右向き（第5札が左・第6札が右）']])facing.add(new Option(name,value));
  facing.value='left';facingRow.append(document.createTextNode('相談者カードの向き： '),facing);facingRow.hidden=step.askFacing!==true;
  const search=document.createElement('input');search.type='search';search.placeholder='カード名を検索';search.setAttribute('aria-label','カード名を検索');search.style.cssText='width:100%;box-sizing:border-box;padding:8px;font-size:16px;background:#101a16;color:#eee;border:1px solid #7e7053;border-radius:4px;';
  const label=document.createElement('label');label.textContent='正逆位置： ';label.style.cssText='display:block;margin:14px 0;font-size:13px;';
  const orientation=document.createElement('select');orientation.setAttribute('aria-label','選んだカードの正逆位置');
  for(const [value,name] of [['keep','現在の山札の設定に従う'],['upright','正位置'],['reversed','逆位置'],['random','ランダム']])orientation.add(new Option(name,value));
  orientation.value=step.orientation||'keep';orientation.style.cssText='max-width:100%;padding:6px;font-size:16px;background:#101a16;color:#eee;border:1px solid #7e7053;';label.append(orientation);
  const entries=document.createElement('div');entries.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(125px,1fr));gap:7px;margin:12px 0;';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='キャンセル';cancel.style.cssText='padding:8px 14px;background:#29392e;color:#e9dec9;border:1px solid #7b6b4e;border-radius:4px;';
  const footer=document.createElement('div');footer.style.cssText='display:flex;justify-content:flex-end;';
  footer.append(cancel);panel.append(heading,hint,recommendationNote,facingRow,search,label,entries,footer);overlay.append(panel);
  let finished=false;const finish=value=>{if(finished)return;finished=true;document.removeEventListener('keydown',escape);overlay.remove();resolve(value)};
  const escape=event=>{if(event.key==='Escape'){event.preventDefault();finish(null)}};
  cancel.onclick=()=>finish(null);overlay.addEventListener('pointerdown',event=>{if(event.target===overlay)finish(null)});
  function populate(){
   entries.replaceChildren();const q=search.value.trim().toLocaleLowerCase();
   const recommended=step.recommendations||[];
   const reservations=activeFixedReservations();
   const available=state.deck.filter(card=>!reservations?.reserved.has(card)&&TabulaSpreadDeal.eligible(physicalCardDetail(card)?.c,step.allowed))
    .map((card,index)=>({card,index,name:physicalCardName(card,{sourceLabel:true})}));
   available.sort((a,b)=>{const ar=recommended.indexOf(a.card.id),br=recommended.indexOf(b.card.id);return (ar<0?999:ar)-(br<0?999:br)||a.index-b.index});
   for(const {card,name} of available){
    if(q&&!name.toLocaleLowerCase().includes(q)&&!card.id.toLocaleLowerCase().includes(q))continue;
    const button=document.createElement('button');button.type='button';button.textContent=name+(recommended.includes(card.id)?' ★':'');
    button.style.cssText='padding:9px 7px;background:#29392e;color:#e9dec9;border:1px solid #7b6b4e;border-radius:4px;cursor:pointer;text-align:left;font-size:12px;';
    button.onclick=()=>finish({identity:card.instanceId||card.id,orientation:orientation.value,...(step.askFacing?{facing:facing.value}:{})});
    entries.append(button);
   }
   if(!entries.childElementCount){const empty=document.createElement('p');empty.textContent='該当するカードがありません。';entries.append(empty)}
  }
  search.addEventListener('input',populate);populate();document.body.append(overlay);document.addEventListener('keydown',escape);
   // Mobile Safari may page-zoom when focus lands in a search field. Let the
   // user explicitly open the keyboard; desktop retains convenient autofocus.
   if(!mobileCameraEnabled())search.focus({preventScroll:true});
 });
}
function showSpreadDealShortageDialog(required,available){
 const existing=document.getElementById('spreadDealShortageDialog');
 if(existing){existing.querySelector('button')?.focus();return}
 const overlay=document.createElement('div');overlay.id='spreadDealShortageDialog';
 overlay.style.cssText='position:fixed;inset:0;z-index:13000;display:flex;align-items:center;justify-content:center;padding:16px;background:#07110eea;';
 const panel=document.createElement('section');panel.setAttribute('role','alertdialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','spreadDealShortageTitle');
 panel.style.cssText='width:min(460px,95vw);padding:22px;background:#192620;color:#e5d9bf;border:1px solid #a68d60;border-radius:9px;box-shadow:0 14px 48px #000a;';
 const heading=document.createElement('h2');heading.id='spreadDealShortageTitle';heading.textContent='カードが不足しています';
 heading.style.cssText='font-size:19px;margin:0 0 14px;color:#eed7ab;';
 const explanation=document.createElement('p');explanation.textContent='グランドフィギュア（大図形）は'+required+'枚を使用するスプレッドです。';
 explanation.style.cssText='font-size:14px;line-height:1.7;';
 const count=document.createElement('p');count.textContent='必要：'+required+'枚 ／ 現在の山札：'+available+'枚（不足：'+(required-available)+'枚）';
 count.style.cssText='font-size:14px;line-height:1.7;font-weight:bold;';
 const note=document.createElement('p');note.textContent='78枚のカードを含むデッキを選んでから、再度ディールしてください。山札や配置は変更していません。';
 note.style.cssText='font-size:13px;line-height:1.7;color:#cfbe9d;';
 const footer=document.createElement('div');footer.style.cssText='display:flex;justify-content:flex-end;margin-top:18px;';
 const ok=document.createElement('button');ok.type='button';ok.textContent='閉じる';
 ok.style.cssText='padding:9px 20px;border:1px solid #a68d60;border-radius:4px;background:#354737;color:#f2e4c6;cursor:pointer;';
 function close(){document.removeEventListener('keydown',onKey);overlay.remove()}
 const onKey=e=>{if(e.key==='Escape'){e.preventDefault();close()}};
 ok.onclick=close;overlay.addEventListener('pointerdown',e=>{if(e.target===overlay)close()});
 footer.append(ok);panel.append(heading,explanation,count,note,footer);overlay.append(panel);
 document.body.append(overlay);document.addEventListener('keydown',onKey);ok.focus();
}
async function runSpreadDealPrerequisites(){
 const plan=spreadDealPlan();if(!plan||spreadWorkbench)return true;
 const previous=state.spreadDealProgress?.spread===settings.spread?state.spreadDealProgress:null;
 if(previous?.pile&&dualSession&&previous.pile!==dualSession.activePile){
  setStatus('このディールは山札'+previous.pile+'で進行中です。元の山札に切り替えてから再開してください。');return false;
 }
 if(!previous&&(state.placed.length||(state.removed||[]).length||(state.tablePiles||[]).some(p=>p.cards.length)))return true;
 const required=getSlots().length;
 if(!state.deck.length&&!previous&&!dualSession)initialize();
 // Respect the selected deck. Historical recommendations are advisory only.
 const needed=getDealOrder().filter(i=>!hasOccupiedSpreadSlot(i)).length;
 if(state.deck.length<needed){
  if(settings.spread==='foliGrandFigure')showSpreadDealShortageDialog(required,state.deck.length);
  else setStatus('このスプレッドには'+required+'枚必要です。現在の山札は'+state.deck.length+'枚です。デッキは変更していません。');
  return false;
 }
 const reservations=activeFixedReservations();
 for(const step of plan.steps){
  if(step.type==='select-card'&&!hasOccupiedSpreadSlot(step.target-1)&&!state.deck.some(c=>!reservations?.reserved.has(c)&&TabulaSpreadDeal.eligible(workingCard(c.id),step.allowed))){
   setStatus('選択可能なカードが山札にありません。ディール設定またはデッキを確認してください。');return false;
  }
 }
 const startingSpread=settings.spread,startingSession=dualSession,startingTable=dualSession?.activeTable,startingPile=dualSession?.activePile;
 const sameDealContext=()=>settings.spread===startingSpread&&dualSession===startingSession
  &&(!dualSession||(dualSession.activeTable===startingTable&&dualSession.activePile===startingPile));
 // Every operation is performed in the order registered by the spread.
 // A cancelled selection leaves its own step untouched; already completed
 // shuffles or cuts stay completed, like physical handling of a real deck.
 for(let stepIndex=previous?.stepIndex||0;stepIndex<plan.steps.length;stepIndex++){
  const step=plan.steps[stepIndex];
  state.spreadDealProgress={spread:startingSpread,pile:startingPile||null,stepIndex,repeat:stepIndex===(previous?.stepIndex??-1)?(previous.repeat||0):0};
  saveLocal();
  if(!sameDealContext()||spreadWorkbench){
   setStatus('ディール中に卓が変更されたため、手順を中断しました。');return false;
  }
  if(step.type==='select-card'){
   if(hasOccupiedSpreadSlot(step.target-1))continue;
   const selectionDeck=state.deck;
   const selected=await chooseSpreadDealCard(step);
   if(!selected){setStatus('相談者カードの選択を中止しました。');return false}
   if(!sameDealContext()||spreadWorkbench||state.deck!==selectionDeck){
    setStatus('選択中に卓が変わったため、ディールを中止しました。');return false;
   }
   const index=state.deck.findIndex(c=>(c.instanceId||c.id)===selected.identity);
   if(index<0||hasOccupiedSpreadSlot(step.target-1)){setStatus('選択カードを配置できませんでした。');return false}
   const original=state.deck.map(c=>({...c}));
   if(step.askFacing&&['left','right'].includes(selected.facing))state.waiteFacing=selected.facing;
   const [card]=state.deck.splice(index,1),slot=step.target-1,pos=getSlots()[slot];
   if(selected.orientation==='upright')card.reversed=false;
   else if(selected.orientation==='reversed')card.reversed=true;
   else if(selected.orientation==='random')card.reversed=settings.reversals===true&&Math.random()<.5;
   if(!Array.isArray(state.dealCheckpoint))state.dealCheckpoint=original;
   state.placed.push({...card,slot,x:pos.x,y:pos.y,angle:pos.angle,origin:{...pos},faceUp:true,
    dragOrder:nextPlacedStackOrder(),physicalSelection:true,significator:step.role==='significator'});
   play('deal');render();saveLocal();
  }else if(step.type==='shuffle'){
   if(state.deck.length<2){setStatus('シャッフルするカードが足りません。');return false}
   const recipe=step.source==='recipe'?recipes.find(x=>x.id===step.recipeId):selectedRecipe();
   if(!recipe){setStatus('指定したシャッフル手順が見つかりません。');return false}
   const success=await new Promise(resolve=>runRecipe(false,{recipeId:recipe.id,onComplete:resolve}));
   if(!success)return false;
  }else if(step.type==='cut'){
   if(state.deck.length<step.count){setStatus('指定された分割数に対して山札が不足しています。');return false}
   for(let repeat=state.spreadDealProgress.repeat;repeat<(step.repetitions||1);repeat++){
    setStatus('カット '+(repeat+1)+' / '+(step.repetitions||1)+' 回：束を積み直してください。');
    const success=await new Promise(resolve=>cutModal(true,{count:step.count,onComplete:resolve}));
    if(!success)return false;
    state.spreadDealProgress.repeat=repeat+1;saveLocal();
   }
  }
  state.spreadDealProgress={spread:startingSpread,pile:startingPile||null,stepIndex:stepIndex+1,repeat:0};saveLocal();
 }
 delete state.spreadDealProgress;saveLocal();
 return true;
}
let dealCancelRequested=false;
function syncDealButton(){const button=$('quickDeal');if(!button)return;const active=autoDealBusy;button.title=active?'進行中のディールを中断（配ったカードは残します）':'スプレッドへディール';const parts=button.querySelectorAll('span');if(parts[0])parts[0].textContent=active?'■':'▧';if(parts[1])parts[1].textContent=active?'中断':'ディール';}
async function dealAuto(){
 if(document.getElementById('physicalCutOverlay')){setStatus('カット中はディールできません。');return;}
 if(autoDealBusy){dealCancelRequested=true;setStatus('配札を中断しています。');return;}
 if(spreadDealPreparing)return;
 const hasFixed=(presets[settings.spread]||[]).some(slot=>slot.fixedCard);
 if(hasFixed&&!spreadWorkbench){
  if(!state.deck.length&&!state.placed.length&&!(state.removed||[]).length&&!(state.tablePiles||[]).some(p=>p.cards.length)&&!dualSession)initialize();
  try{activeFixedReservations()}catch(e){setStatus(e.message+' ディールを中止しました。');return}
  if(state.deck.length<getDealOrder().filter(i=>!hasOccupiedSpreadSlot(i)).length){setStatus('固定札を含むスプレッドの配札に必要なカードが不足しています。');return}
 }
 if(spreadDealPlan()&&(!state.placed.length||state.spreadDealProgress?.spread===settings.spread)){
  spreadDealPreparing=true;
  try{if(!await runSpreadDealPrerequisites())return}
  catch(e){setStatus('スプレッドのディール設定を実行できません：'+e.message);return}
  finally{spreadDealPreparing=false}
 }
 // The Four Seasons preset always uses its six registered deal targets,
 // regardless of any user-configured dealing workbench.
 if(settings.spread==='fourSeasons'){
  if(fourSeasonsHandGuard())return;
  if(!state.deck.length){setStatus('山札がありません。');return}
  const vacancies=getDealOrder().filter(i=>!hasOccupiedSpreadSlot(i));
  if(!vacancies.length){await revealFourSeasonsStock();return}
   autoDealBusy=true;dealCancelRequested=false;syncDealButton();
  try{
   for(const slot of vacancies){
    if(dealCancelRequested||settings.spread!=='fourSeasons'||!state.deck.length)break;
    await drawAt(slot);
    await new Promise(resolve=>setTimeout(resolve,25));
   }
  }finally{autoDealBusy=false;syncDealButton();if(dealCancelRequested)setStatus('配札を中断しました。')}
  return;
 }
 if(!dualSession&&!hasFixed&&!spreadDealPlan()&&dealWorkbenchController?.executeSelected())return;
 if(!state.deck.length){
  // A truly empty, undealt workspace may be initialized by the deal action.
  // Never reset an existing completed or partially dealt reading.
  const emptyTable=!state.placed.length&&!(state.removed||[]).length&&!(state.tablePiles||[]).some(p=>p.cards.length);
  if(!dualSession&&emptyTable){initialize();}
  if(!state.deck.length){setStatus('山札にカードがありません。新しい占いを始めてください。');return;}
 }
 if(settings.spread==='free'){drawAt(null,25+rnd(50),20+rnd(55));return}
 const unfilled=getDealOrder().filter(i=>!hasOccupiedSpreadSlot(i));
 if(!unfilled.length){setStatus('基本の配札が完了しました。山札から補助カードを追加できます。');return}
 const startingSpread=settings.spread,startingSession=dualSession;
 const alreadyDealt=state.placed.length;
 const monteDeal=beginMonteCarloDeal();
 autoDealBusy=true;dealCancelRequested=false;syncDealButton();
 if(dualSession)dualDealBusy=true;
 try{
  // Let the new spread's DOM/layout paint before launching the first card.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  for(const slot of unfilled){
   if(dealCancelRequested||settings.spread!==startingSpread||dualSession!==startingSession||!state.deck.length)break;
   const before=state.deck.length;
   await drawAt(slot);
   if(state.deck.length===before)break; // Respect a rejected draw instead of silently continuing.
   // Maintain approximately the old deliberate 340-ms rhythm, while
   // preventing work on a blocked main thread from bunching card arrivals.
   await new Promise(resolve=>setTimeout(resolve,20));
  }
 }finally{
  autoDealBusy=false;syncDealButton();
  if(startingSession)dualDealBusy=false;
  finishMonteCarloDeal(monteDeal);
  if(dealCancelRequested)setStatus('配札を中断しました。');
 }
 if(!dealCancelRequested&&settings.spread===startingSpread&&state.placed.length>alreadyDealt&&getDealOrder().some(i=>!hasOccupiedSpreadSlot(i))&&!state.deck.length)
  setStatus('山札がなくなりました。残りの位置には配札できません。');
 // The final arrival animation is complete; check face-up spreads once.
 if(settings.spread===startingSpread&&dualSession===startingSession){maybeTriggerCompletionEffect();saveLocal();}
}
let shuffleBusy=false;
function animateShuffle(method,done,manual=false,opts={}){let layer=$('shuffleLayer');layer.innerHTML='';layer.classList.add('active');$('surface').classList.add('shuffle-in-progress');const samples=TabulaPool.preview(state.deck,method==='wash'?44:32),n=samples.length;const w=layer.clientWidth||500,h=layer.clientHeight||500;const originX=w*.5,originY=h*.5;const m=metrics(),sprites=[];for(let i=0;i<n;i++){let c=document.createElement('div');c.className='shuffle-card';const sample=samples[i],appearance=appearanceForCard(sample),bp=blueprintFor(independentTableForSource(sample?.sourceDeck)?.deckId||settings.deckId);const physical=liveCombinedRegistry()?physicalPresentationSize(c,m,sample,appearance):physicalCardDimensions(m,appearance,bp),spriteW=Math.min(physical.w,w*.22),spriteH=spriteW*(physical.h/physical.w);physicalBackPresentation(c,sample);if(dualSession)c.dataset.backTone=dualBackTone(sample?.sourceDeck||dualSession.activePile);c.dataset.appearance=appearance;if(c.dataset.appearance==='worn')c.dataset.wearVariant=wearVariant(sample);c.style.zIndex=i;c.style.width=spriteW+'px';c.style.height=spriteH+'px';c.style.left=originX+'px';c.style.top=originY+'px';layer.append(c);sprites.push(c)}const seq=method==='wash'?3:method==='overhand'||method==='hindu'?3:method==='riffle'?3:2;let animations=[];sprites.forEach((c,i)=>{let spreadX,spreadY,rot;if(method==='wash'){const theta=Math.random()*Math.PI*2,rad=Math.sqrt(Math.random())*Math.min(w,h)*.35;spreadX=Math.cos(theta)*rad;spreadY=Math.sin(theta)*rad;rot=(Math.random()-.5)*340;if(opts.direction==='cw'||opts.direction==='ccw'){const sign=opts.direction==='cw'?1:-1;rot=sign*(140+Math.random()*100);}}else if(method==='riffle'){spreadX=(i%2===0?-w*.19:w*.19)+((i%6)-3)*1.4;spreadY=(i%4)*1.4;rot=i%2===0?-7:7;}else if(method==='pile'){spreadX=((i%(opts.piles||4))-((opts.piles||4)-1)/2)*Math.min(w*.13,w*.65/(opts.piles||4));spreadY=((i%3)-1)*3;rot=0;}else if(method==='hindu'){spreadX=0;spreadY=h*.14*(i%3-1)+(i%9-4)*2;rot=i%2?3:-3;}else{spreadX=w*.14*(i%3-1);spreadY=-h*.14+(i%9)*4;rot=i%2?6:-6;}const circleDir=opts.direction==='ccw'?-1:1;const swirl=method==='wash'&&(opts.direction==='cw'||opts.direction==='ccw');const midX=swirl?(-spreadY*circleDir*.88):(method==='wash'?spreadX*.65+Math.sin(i*2)*w*.16:spreadX*.6);const midY=swirl?(spreadX*circleDir*.88):(method==='wash'?spreadY*.7+Math.cos(i*1.7)*h*.13:spreadY*.65);const frames=[{transform:'translate(-50%,-50%) translate(0px,0px) rotate(0deg)'},{transform:`translate(-50%,-50%) translate(${spreadX}px,${spreadY}px) rotate(${rot}deg)`,offset:.27},{transform:`translate(-50%,-50%) translate(${midX}px,${midY}px) rotate(${method==='wash'?(opts.direction==='cw'?rot+110:opts.direction==='ccw'?rot-110:rot+110):rot*1.4}deg)`,offset:.7},{transform:'translate(-50%,-50%) translate(0px,0px) rotate(0deg)'}];const anim=c.animate(frames,{duration:manual?1000:850,delay:i*9,easing:'ease-in-out',fill:'forwards'});animations.push(anim)});Promise.all(animations.map(a=>a.finished.catch(()=>{}))).then(()=>{layer.innerHTML='';layer.classList.remove('active');$('surface').classList.remove('shuffle-in-progress');done()})}
function runWashQuick(){if(document.getElementById('physicalCutOverlay')){setStatus('カット中はウォッシュ・シャッフルできません。');return;}
 if(shuffleBusy)return;
 if(state.deck.length<2){setStatus('ウォッシュには2枚以上必要です。');return}
 const direction=settings.quickWashDirection||'random';
 if(direction==='none'){setStatus('単独ウォッシュは「なし」に設定されています。');return}
 const rounds=Math.max(1,Math.min(10,Number(settings.quickWashRounds)||1));
 const labels={random:'ランダム',cw:'右回転',ccw:'左回転',alternate:'交互回転'};
 shuffleBusy=true;
 for(const id of ['quickWash','quickShuffle'])if($(id))$(id).disabled=true;
 let round=0;
 const next=()=>{
  if(round>=rounds){
   shuffleBusy=false;
   for(const id of ['quickWash','quickShuffle'])if($(id))$(id).disabled=false;updateStandaloneAvailability();
   play('shuffle');render();saveLocal();setStatus('ウォッシュ（'+labels[direction]+'・'+rounds+'巡）完了。');
   return;
  }
  const current=round++;
  const dir=direction==='alternate'?(current%2===0?'cw':'ccw'):direction;
  setStatus('ウォッシュ '+labels[dir]+' '+round+'/'+rounds+'巡…');
  animateShuffle('wash',()=>{
   state.deck=washSequence(state.deck,dir,current);
   if(settings.reversals)state.deck.forEach(c=>{if(Math.random()<.45)c.reversed=Math.random()<.5});
   next();
  },false,{direction:dir});
 };
 next();
}
const HISTORY_KEY='tabula_sortium_history_v034';
let snapshots=[];
function loadSnapshots(){snapshots=TabulaReadingHistory.read(localStorage,HISTORY_KEY,v=>TabulaToolReadings.validRecord(v,validateReading))}
function readingSaveFailure(reason){
 const message=reason==='limit'?'占例の保存上限（'+TabulaToolReadings.limit.toLocaleString('ja-JP')+'件）に達しました。':'ブラウザの保存容量不足などにより、占例を保存できませんでした。';
 alert(message+'\n\nバックアップを書き出して保存し、不要な占例を削除してから再度保存してください。\n\n現在の卓上の状態は保持されています。');
}
function storeSnapshots(notify=true){try{TabulaReadingHistory.write(localStorage,HISTORY_KEY,snapshots);return true}catch(e){setStatus('占例を保存できませんでした。');if(notify)readingSaveFailure('storage');return false}}
const EXPORT_FORMAT='tabula-sortium';
const fileNamePart=TabulaStorage.fileNamePart;
function downloadJSON(payload,name){const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000)}
function exportOne(v){if(!v)return;downloadJSON(TabulaToolReadings.singleExport(v,EXPORT_FORMAT),'TABULA_READING_'+fileNamePart(v.name)+'.json');setStatus('占例をJSONに書き出しました。')}
function exportReadings(list){
 if(!list.length){setStatus('書き出す占例を選択してください。');return}
 downloadJSON(TabulaToolReadings.bundleExport(list,TabulaReadingHistory.readingBundle),
  'TABULA_READINGS_'+new Date().toISOString().slice(0,10)+'.json');
 setStatus(list.length+'件の占例を書き出しました。');
}
function importReadings(list){
 if(!TabulaToolReadings.validCollection(list,validateReading)||!list.length){
  alert('占例の内容または件数が不正です。取り込みは行っていません。');return;
 }
 const imported=list.map(v=>JSON.parse(JSON.stringify(v)));
 const {added,duplicates,conflicts}=TabulaReadingHistory.planImport(snapshots,imported);
 const summary='新規 '+added.length+'件 / 重複 '+duplicates.length+'件 / 同じIDで異なる内容 '+conflicts.length+'件';
 if(!added.length){alert('追加する占例はありません。\\n'+summary+'\\n既存の占例は変更していません。');return}
 if(snapshots.length+added.length>TabulaToolReadings.limit){alert('占例の保存上限（'+TabulaToolReadings.limit.toLocaleString('ja-JP')+'件）を超えるため、取り込みを中止しました。\n\nバックアップを書き出して保存し、不要な占例を削除してから再度読み込んでください。\n\n既存の占例は変更していません。');return}
 if(!confirm(summary+'\\n新規の占例だけを追加しますか？ 現在の卓と既存の占例は変更しません。'))return;
 const original=snapshots;
 snapshots=[...added,...snapshots];
 if(!storeSnapshots()){snapshots=original;return}
 setStatus(added.length+'件を追加しました（重複 '+duplicates.length+'件・競合 '+conflicts.length+'件はスキップ）。');
}

function environmentSettings(source){
 const defaults=createDefaultSettings();
 const lengths={visualTheme:40,effectPreset:40,deckId:180,spread:180};
 const out={};
 for(const [key,value] of Object.entries(defaults)){
  const item=source[key];
  if(typeof value==='number'&&Number.isFinite(item))out[key]=item;
  if(typeof value==='boolean'&&typeof item==='boolean')out[key]=item;
  if(typeof value==='string'&&typeof item==='string'&&item.length<=(lengths[key]||300))out[key]=item;
 }
 Object.assign(out,TabulaClothFigures.normalize(source.clothFigure,source.clothFigureSize));
 if(source.castingFigure)out.castingFigure=TabulaClothFigures.normalize(source.castingFigure.clothFigure,source.castingFigure.clothFigureSize);
 if(TabulaContentIdentity.validId(source.castingId))out.castingId=source.castingId;
 if(validCardSize(source.cardSize))out.cardSize=source.cardSize;
 if(Number.isFinite(source.deckPosition?.x)&&Number.isFinite(source.deckPosition?.y)){
  out.deckPosition={x:source.deckPosition.x,y:source.deckPosition.y};
 }
 if(Array.isArray(source.candles))out.candles=normalizeCandleSettings(source.candles);
 if(source.altarVisibilityByTool)out.altarVisibilityByTool=normalizeAltarVisibility(source.altarVisibilityByTool);
 if(source.spreadFigureOverride?.id===source.spread&&source.spreadFigureOverride?.figure)out.spreadFigureOverride={id:source.spread,figure:TabulaClothFigures.normalize(source.spreadFigureOverride.figure.clothFigure,source.spreadFigureOverride.figure.clothFigureSize)};
 for(const key of ['reversalsByDeck','deckBackColors','compactShortcutVisibility','refillShortcutVisibility']){
  const map=source[key];
  if(map&&typeof map==='object'&&!Array.isArray(map)){
   out[key]=Object.fromEntries(Object.entries(map).filter(([id,v])=>!['__proto__','constructor','prototype'].includes(id)
    &&typeof v===(key==='deckBackColors'?'string':'boolean')));
  }
 }
 if(source.spreadDealOrders&&typeof source.spreadDealOrders==='object'&&!Array.isArray(source.spreadDealOrders))out.spreadDealOrders=Object.fromEntries(Object.entries(source.spreadDealOrders).filter(([id,order])=>Object.hasOwn(presets,id)&&Array.isArray(order)&&order.every(n=>Number.isInteger(n)&&n>=0&&n<400)&&new Set(order).size===order.length));
 return out;
}
function portableDiceDefinition(snapshot,mode){
 const v=snapshot.definition;
 if(v==null)return {};
 if(!TabulaStorage.validDiceDefinition(snapshot,mode))throw Error('ダイス定義が不正です。');
 return {definition:structuredClone(v)};
}
function portableDiceSettings(v,{allowEmptyPreset=false}={}){
 if(!v||!['normal','astro','iching','calendar','platonic'].includes(v.mode)||!Array.isArray(v.settings)||v.settings.length>8)throw Error('ダイス設定が不正です。');
 const count=v.mode==='normal'?v.settings.length:v.mode==='calendar'?6:v.mode==='platonic'?5:3;
 if(!v.settings.length?!(allowEmptyPreset&&v.mode!=='normal'):v.settings.length!==count)throw Error('ダイスの個数が不正です。');
 const settings=v.settings.map(d=>TabulaStorage.portableDieSetting(d,v.mode==='normal'?'sum':'symbols'));
 return {schema:1,mode:v.mode,settings,metadata:TabulaInstrumentData.setMetadata(v.metadata),...portableDiceDefinition(v,v.mode),resultMode:v.resultMode==='accumulate'?'accumulate':'latest',darkRoom:v.darkRoom===true,scheme:v.scheme==='redUpper'?'redUpper':'blackUpper',colors:Array.isArray(v.colors)&&v.colors.length===3&&v.colors.every(c=>/^#[0-9a-f]{6}$/i.test(c))?v.colors.slice():null,...(TabulaStorage.validCalendarYear(v.calendarYear)?{calendarYear:v.calendarYear}:{}),...(Number.isFinite(v.scale)&&v.scale>0?{scale:v.scale}:{}),releaseMode:v.releaseMode==='drop'?'drop':'throw',...(Number.isFinite(v.force)?{force:Math.max(0,Math.min(100,v.force))}:{})};
}
function environmentDice(dice,id){
 if(!dice||!isDiceTool(id))return null;
 if(dice.mode!==id.slice(5))throw Error('ダイスの設定が不正です。');
 return portableDiceSettings(dice,{allowEmptyPreset:true});
}
function environmentTool(id,dice,deckId){
 if(id==='empty:')return {id,dice:null};
 if(isDiceTool(id))return {id,dice:environmentDice(dice,id)};
 return {id:'card:'+deckId,dice:null};
}
function environmentTable(t){
 const savedSettings=t.savedSettings?environmentSettings(t.savedSettings):null;
 const tool=environmentTool(t.toolId,t.diceSnapshot,t.deckId||savedSettings?.deckId||'builtin');
 const out={name:typeof t.name==='string'?t.name.slice(0,80):'',spread:t.spread||'free',
  cardSize:validCardSize(t.cardSize)?t.cardSize:undefined,deckId:t.deckId,pool:t.pool,
  color:Number.isInteger(t.color)?t.color:0,altar:!!t.altar,
  ...TabulaClothFigures.normalize(t.clothFigure,t.clothFigureSize),
  candles:environmentSettings({candles:t.candles}).candles,savedSettings,diceSnapshot:tool.dice};
 if(t.toolId)out.toolId=tool.id;
 return out;
}
// Altar presets are independent of the active method and physical stock.
// Typed objects leave room for future props; unsupported types are rejected
// rather than silently discarded by this version.
const ALTAR_LIBRARY_KEY='tabula_sortium_altar_library_v1';
function normalizeAltar(data){return TabulaSpreadStore.normalizeAltar(data)}
function normalizeCandleSettings(candles){
 return normalizeAltar({schema:1,visible:true,color:0,objects:candles.map(c=>({type:'candle',...c,length:c?.length==='short'?'short':'long',size:[60,80,100,120,140,160,180].includes(Number(c?.size))?Number(c.size):100,lit:!!c?.lit}))}).objects.map(({type,...c})=>c);
}
function captureAltar(includeFigure=false){
 const config=includeFigure?(isDiceTool(activeToolId())?castingConfig():cardFigureConfig()):null;
 return normalizeAltar({schema:1,visible:!!settings.altar,color:settings.color,objects:normalizeCandleSettings(altarCandles()).map(c=>({type:'candle',...c})),...(config?{figure:TabulaClothFigures.normalize(config.clothFigure,config.clothFigureSize)}:{})});
}
function normalizeAltarEntry(entry){
 const name=typeof entry?.name==='string'?entry.name.trim():'';
 if(!name||name.length>80)throw Error('アルターの名前を確認してください。');
 return {name,data:normalizeAltar(entry.data)};
}
function normalizeAltarLibrary(list){
 if(!Array.isArray(list))throw Error('アルターの一覧が不正です。');
 const rows=list.map(normalizeAltarEntry);
 if(new Set(rows.map(v=>v.name)).size!==rows.length)throw Error('アルターの名前が重複しています。');
 return rows;
}
function readAltarLibrary(){return normalizeAltarLibrary(JSON.parse(localStorage.getItem(ALTAR_LIBRARY_KEY)??'[]'))}
function storeAltarEntry(entry){
 const clean=normalizeAltarEntry(entry),list=readAltarLibrary(),index=list.findIndex(v=>v.name===clean.name);
 if(index>=0&&!confirm('同じ名前のアルターを上書きしますか？'))return false;
 if(index<0)list.push(clean);else list[index]=clean;
 localStorage.setItem(ALTAR_LIBRARY_KEY,JSON.stringify(list));syncAltarShortcut();return true;
}
function installAltarSettings(v,includeCloth=true){
 settings.altar=v.visible;
 if(includeCloth)settings.color=v.color;
 settings.candles=v.objects.map(({type,...c})=>c);
 selectedCandle=null;$('altarToggle').checked=settings.altar;
}
function applyAltar(data,includeCloth=true,closeLibrary=true,includeFigure=true){
 if(storageOperationBusy()||spreadWorkbench)throw Error('卓の操作が終わってからアルターを開いてください。');
 const v=normalizeAltar(data),previous={altar:settings.altar,color:settings.color,candles:settings.candles,selected:selectedCandle,visibility:settings.altarVisibilityByTool,clothFigure:settings.clothFigure,clothFigureSize:settings.clothFigureSize,castingFigure:settings.castingFigure,castingId:settings.castingId,spreadFigureOverride:settings.spreadFigureOverride};
 installAltarSettings(v,includeCloth);
 if(includeFigure&&v.figure){
  if(isDiceTool(activeToolId())){delete settings.castingId;settings.castingFigure=v.figure;}
  else if(spreadLibrary.find(q=>q.id===settings.spread)?.figure)settings.spreadFigureOverride={id:settings.spread,figure:v.figure};
  else Object.assign(settings,v.figure);
 }
 const refresh=()=>{$('altarToggle').checked=settings.altar;render();renderActiveClothFigure();syncCandleControls();};
 refresh();
 if(!saveLocal()){
  settings.altar=previous.altar;settings.color=previous.color;settings.candles=previous.candles;selectedCandle=previous.selected;settings.altarVisibilityByTool=previous.visibility;
  for(const key of ['clothFigure','clothFigureSize','castingFigure','castingId','spreadFigureOverride']){if(previous[key]===undefined)delete settings[key];else settings[key]=previous[key];}
  refresh();throw Error('アルターを保存できなかったため、元の設定に戻しました。');
 }
 if(closeLibrary)closeModal();setStatus('アルターを切り替えました。占具と配置は維持されています。');
}
// Derive the shortcut from the current snapshot, not a persisted preset name.
 // This also works for independent tables, restored environments and edited presets.
// Built-in altar templates are generated in the current table aspect ratio.
function standardAltarPresets(){
 const white='#eee4ce',gold='#d8b977',red='#a62f30',black='#343239',silver='#a8adb2';
 const ring=(n,r=1)=>Array.from({length:n},(_,i)=>[r*Math.sin(i*2*Math.PI/n),-r*Math.cos(i*2*Math.PI/n)]);
 const rows=(n)=>Array.from({length:n*2},(_,i)=>[i%2?.94:.06,.23+Math.floor(i/2)*.48/(n-1)]);
 return [
  ['quarters','四方位','quarters',ring(4),[white]],
  ['pentagram','五芒星','pentagram',ring(5),[white]],
  ['hexagram','六芒星','hexagram',ring(6),[white]],
  ['eight','八方位','circle',ring(8),[white]],
  ['twelve','十二灯の円','circle',ring(12),[white]],
  ['double','二重円','double-circle',[...ring(12),...ring(6,.5)],[white]],
  ['light','光の円','circle',ring(24),[white]],
  ['elements','四大元素','quarters',ring(4),['#44704b','#e4c65c',red,'#3c6091']],
  ['planets','七惑星','heptagram-7-3',ring(7),[gold,'#44704b','#d07c32',white,black,'#3c6091',red]],
  ['zodiac','十二宮','twelve',ring(12),['#c62828','#e65100','#ff9800','#ffb300','#fdd835','#c0ca33','#43a047','#009688','#1565c0','#283593','#7b1fa2','#ad1457']],
  ['sun','太陽の祭壇','circle',ring(16),[red,gold]],
  ['moon','月の祭壇','circle',ring(12),[white,silver]],
  ['red-black','二灯の祭壇',null,[[.24,.32,180,'long'],[.76,.32,180,'long']],[black,white]],
  ['twin-pillars','双柱の祭壇',null,[[.24,.27,160,'long'],[.76,.27,160,'long'],[.16,.40,80,'short'],[.32,.40,80,'short'],[.68,.40,80,'short'],[.84,.40,80,'short']],[black,white,black,black,white,white]],
  ['triangle-altar','三角の祭壇',null,[[.22,.25,140,'long'],[.78,.25,140,'long'],[.50,.74,100,'long']],[black,white,gold]],
  ['temple-path','神殿への道',null,[[.33,.14,80,'short'],[.67,.14,80,'short'],[.24,.42,80,'short'],[.76,.42,80,'short'],[.15,.70,80,'short'],[.85,.70,80,'short']],[black,white]],
  ['ten','十灯の祭壇',null,rows(5),[gold]]
 ];
}
function standardAltarData(row){
 const id=row[0];
 const [,name,figure,points,palette]=row;
 const host=$('altar'),surface=$('surface'),w=host.clientWidth||surface.clientWidth,h=host.clientHeight||surface.clientHeight;
 if(!w||!h)throw Error('卓の表示を確認してください。');
 const radius=Math.min(w,h)*.76*.49;
 const objects=points.map(([x,y,size=60,length='short'],i)=>({type:'candle',id:'standard-'+id+'-'+i,x:figure?50+x*radius/w*100:x*100,y:figure?50+y*radius/h*100:y*100,color:palette[i%palette.length],length,size,lit:true}));
 return normalizeAltar({schema:1,visible:true,color:settings.color,objects,...(figure?{figure:TabulaClothFigures.normalize(figure,76)}:{})});
}
function openStandardAltar(id){
 const row=standardAltarPresets().find(v=>v[0]===id);
 if(!row)throw Error('標準アルターが見つかりません。');
 const [,name,figure]=row;
 applyAltar(standardAltarData(row),false,false);
 setStatus('標準アルター「'+name+'」を開きました。');
}
function syncAltarShortcut(){
 const picker=$('altarShortcut');if(!picker)return;
 try{
  const list=readAltarLibrary(),current=captureAltar(true),signature=JSON.stringify(current);
  const base=[['custom','カスタム（現在の配置）'],['hidden','キャンドルなし']];
  const standardChoices=standardAltarPresets().map(v=>['standard:'+v[0],v[1]]);
  const savedChoices=list.map(v=>['saved:'+v.name,v.name]);
  const choices=[...base,...standardChoices,...savedChoices];
  if(picker.options.length!==choices.length||choices.some(([value,label],i)=>picker.options[i]?.value!==value||picker.options[i]?.textContent!==label)||!picker.querySelector('optgroup')){
   const group=(label,rows)=>{const g=document.createElement('optgroup');g.label=label;g.append(...rows.map(([value,name])=>new Option(name,value)));return g;};
   picker.replaceChildren(...base.map(([value,label])=>new Option(label,value)),group('標準アルター',standardChoices),...(savedChoices.length?[group('マイアルター',savedChoices)]:[]));
  }
  const match=list.find(v=>JSON.stringify(v.data)===signature||(!v.data.figure&&JSON.stringify(v.data)===JSON.stringify(captureAltar())));
  const sameObjects=(a,b)=>a.length===b.length&&a.every((c,i)=>{const d=b[i];return Math.abs(c.x-d.x)<.01&&Math.abs(c.y-d.y)<.01&&c.color.toLowerCase()===d.color.toLowerCase()&&c.length===d.length&&c.size===d.size&&c.lit===d.lit;});
  const standard=current.visible&&standardAltarPresets().find(row=>{try{return sameObjects(current.objects,standardAltarData(row).objects)}catch(e){return false}});
  picker.value=!current.visible?'hidden':match?'saved:'+match.name:standard?'standard:'+standard[0]:'custom';
  picker.disabled=false;
  syncAltarPicker(picker,list);
 }catch(e){picker.replaceChildren(new Option('アルター一覧を読み込めません',''));picker.disabled=true;syncAltarPicker(picker,[]);}
}
function syncAltarPicker(picker,list){
 const menu=$('altarPicker'),host=$('altarPickerOptions'),name=$('altarPickerName');if(!menu||!host||!name)return;
 const figures=new Map(standardAltarPresets().map(v=>['standard:'+v[0],v[2]]));
 for(const v of list)figures.set('saved:'+v.name,v.data.figure?.clothFigure);
 const rows=Array.from(picker.options).map(o=>[o.value,o.textContent,o.parentElement.tagName==='OPTGROUP'?o.parentElement.label:'',figures.get(o.value)||'none']);
 const signature=JSON.stringify(rows);
 if(host.dataset.signature!==signature){
  host.replaceChildren();let group='';
  for(const [value,label,section,figure] of rows){
   if(section&&section!==group){const heading=document.createElement('div');heading.className='altar-picker-heading';heading.textContent=section;host.append(heading);}group=section;
   const button=document.createElement('button');button.type='button';button.dataset.value=value;button.innerHTML=TabulaClothFigures.icon(figure);button.append(label);
   button.onclick=()=>{picker.value=value;picker.dispatchEvent(new Event('change',{bubbles:true}));menu.open=false;menu.querySelector('summary').focus();};host.append(button);
  }
  host.dataset.signature=signature;
 }
 name.textContent=picker.selectedOptions[0]?.textContent||'カスタム';
 for(const button of host.querySelectorAll('button')){button.disabled=picker.disabled;button.setAttribute('aria-pressed',String(button.dataset.value===picker.value));}
 menu.onkeydown=e=>{if(e.key==='Escape'&&menu.open){e.preventDefault();menu.open=false;menu.querySelector('summary').focus();}};
}
function openAltarShortcut(value){
 try{
  if(value==='custom')return;
  if(value==='hidden'){
   const current=captureAltar();applyAltar({...current,visible:false},false,false);
  }else if(value.startsWith('standard:')){
   openStandardAltar(value.slice(9));
  }else if(value.startsWith('saved:')){
   const entry=readAltarLibrary().find(v=>v.name===value.slice(6));
   if(!entry)throw Error('登録されたアルターが見つかりません。');
   applyAltar(entry.data,true,false);
  }
 }catch(e){alert(e.message)}finally{syncAltarShortcut()}
}
function openAltarLibrary(){
 try{
  readAltarLibrary();
  modal(`<h2>アルターを保存・管理</h2><p class="mini">キャンドルの配置とクロスの色・図柄を保存します。占具・配札・演出は変更しません。</p>
   <form id="altarSaveForm" class="stack"><strong>現在のアルターを保存</strong><label>アルターの名前 <input id="altarName" maxlength="80" required></label><button type="submit">保存</button></form>
   <hr><div class="stack"><strong>保存済みアルターの管理</strong><label>保存したアルター <select id="altarSelect"></select></label>
   <label class="choice"><input type="checkbox" id="altarIncludeCloth" checked>クロスの色も変更する</label>
   <label class="choice"><input type="checkbox" id="altarIncludeFigure" checked>クロスの図柄も変更する</label>
   <div class="row"><button type="button" id="altarOpen">開く</button><button type="button" id="altarExport">書き出す（JSON）</button><button type="button" id="altarDelete">選択項目を削除</button></div></div><p class="mini" id="altarMessage" role="status"></p>`);
  const picker=$('altarSelect'),message=$('altarMessage');
  const refresh=(name='')=>{
   const list=readAltarLibrary();syncAltarShortcut();picker.replaceChildren(...list.map(v=>new Option(v.name,v.name)));
   if(list.some(v=>v.name===name))picker.value=name;
   if(!list.length)picker.add(new Option('保存したアルターはありません',''));
   for(const id of ['altarSelect','altarOpen','altarExport','altarDelete'])$(id).disabled=!list.length;
  };
  const act=fn=>{try{fn()}catch(e){message.textContent=e.message}};
  const selected=()=>readAltarLibrary().find(v=>v.name===picker.value);
  $('altarSaveForm').onsubmit=e=>{e.preventDefault();act(()=>{const name=$('altarName').value.trim();if(storeAltarEntry({name,data:captureAltar(true)})){refresh(name);message.textContent='「'+name+'」を保存しました。'}})};
  $('altarOpen').onclick=()=>act(()=>{const v=selected();if(v)applyAltar(v.data,$('altarIncludeCloth').checked,true,$('altarIncludeFigure').checked)});
  $('altarExport').onclick=()=>act(()=>{const v=selected();if(v)downloadJSON({format:EXPORT_FORMAT,kind:'altar',version:1,altar:v},'TABULA_ALTAR_'+fileNamePart(v.name)+'.json')});
  $('altarDelete').onclick=()=>act(()=>{const v=selected();if(v&&confirm('「'+v.name+'」を削除しますか？')){localStorage.setItem(ALTAR_LIBRARY_KEY,JSON.stringify(readAltarLibrary().filter(x=>x.name!==v.name)));refresh();message.textContent='アルターを削除しました。'}});
  refresh();
 }catch(e){alert(e.message)}
}
function importAltarDocument(data){
 try{
  if(data.version!==1)throw Error('対応していないアルター形式です。');
  const v=normalizeAltarEntry(data.altar);
  if(storeAltarEntry(v))setStatus('「'+v.name+'」をアルターに登録しました。');
 }catch(e){alert(e.message)}
}

const ENVIRONMENT_LIBRARY_KEY='tabula_sortium_environment_library_v1';
// Environment presets keep instrument configuration, never reading results.
function environmentCardWorkspace(workspace){
 const M=TabulaSharedTable,w=M.cardWorkspace(workspace),config={...w.settings};
 const all=[...w.state.deck,...w.state.placed,...(w.state.removed||[]),...(w.state.tablePiles||[]).flatMap(p=>p.cards)];
 let deck;
 requireEnvironmentSpread(config.spread);
 if(w.combined){
  for(const source of w.combined.sources)requireEnvironmentDeck(source.original.definitionId);
  deck=TabulaPhysicalIdentity.nextCombinedReading(w.state,w.combined.sources,{orderedIds:source=>orderedCardIds('ordered',source.original.definitionId)});
  if(config.initialOrder==='random')deck=randomize(deck.map(c=>({...c,reversed:!!config.reversals&&Math.random()<.5})));
 }else{
  deck=environmentStock(all.map(c=>c.id),config);
 }
 return validateCardWorkspaceCatalogue(M.cardWorkspace({...w,settings:config,state:{deck,placed:[],removed:[],tablePiles:[],selected:null,cutStage:null,dealCheckpoint:null,completionShown:false}}));
}
function captureSharedEnvironment(){
 const retained=serializeRetainedCards(),lot=window.TabulaLotWorkspace?.isPresent()?window.TabulaLotWorkspace.snapshot():null;
 const dice=isDiceTool(activeToolId())?window.TabulaDiceTable?.snapshot?.():mainToolState.dice;
 if(!retained&&!lot&&!dice)return null;
 const M=TabulaSharedTable,live=liveCardPresent?environmentCardWorkspace(sharedCardSnapshot()):null;
 const tools=(retained?.tools||[]).map(t=>({...t,state:environmentCardWorkspace(t.state)}));
 const cleanLot=lot?TabulaInstrumentStore.lotSnapshot({...lot,state:TabulaInstrumentStore.session(lot.state.set),opened:[]}):null;
 const vesselPrefs=JSON.parse(localStorage.getItem('tabula_lot_vessel_preferences_v1')||'{}');
 const vesselKey=lot?TabulaContentIdentity.key(lot.state.set.identity):null;
 return {liveId:liveCardInstanceId,live,tools,cardOrder:syncCardMenuOrder(),dice:dice?portableDiceSettings(dice,{allowEmptyPreset:true}):null,activeId:activeToolId(),lot:cleanLot,...(vesselKey&&vesselPrefs[vesselKey]?{lotVessel:TabulaInstrumentStore.vesselAppearance(vesselPrefs[vesselKey])}:{})};
}
function prepareSharedEnvironment(data,config){
 const v=data.shared,M=TabulaSharedTable;
 if(!v||typeof v.liveId!=='string'||!v.liveId||!Array.isArray(v.tools)||!Array.isArray(v.cardOrder))throw Error('複合卓の構成が不正です。');
 const live=v.live?environmentCardWorkspace(v.live):null;
 const tools=v.tools.map(t=>{if(t.kind!=='card'||t.definitionId!==t.state?.settings?.deckId)throw Error('占具の構成が不正です。');return {...t,state:environmentCardWorkspace(t.state)}});
 const ids=[...(live?[v.liveId]:[]),...tools.map(t=>t.id)];
 if(new Set(ids).size!==ids.length||tools.some(t=>t.id===v.liveId)||(!live&&tools.length))throw Error('占具の識別情報が不正です。');
 const lot=v.lot?TabulaInstrumentStore.lotSnapshot({...v.lot,state:TabulaInstrumentStore.session(v.lot.state.set),opened:[]}):null;
 const dice=v.dice?portableDiceSettings(v.dice,{allowEmptyPreset:true}):null;
 const active=v.activeId;
 if(active==='lot:draw'?!lot:active==='empty:'?!!(live||dice||lot):isDiceTool(active)?dice?.mode!==active.slice(5):!live||active!=='card:'+live.settings.deckId)throw Error('操作対象の占具が不正です。');
 if(lot)lot.active=active==='lot:draw';
 const mainId=isDiceTool(active)?active:live?'card:'+live.settings.deckId:dice?'dice:'+dice.mode:'empty:';
 const settings=live?{...config,...live.settings,cardSize:config.cardSize||live.zoom}:config;
 const ordinary={schemaVersion:STORAGE_SCHEMA_VERSION,environmentStart:true,settings,state:live?.state||{deck:[],placed:[],removed:[],tablePiles:[],selected:null,cutStage:null,dealCheckpoint:null,completionShown:false},customIds:live?.customIds||[],recipes,recipeId:environmentRecipeId(data),retainedCards:{schema:1,liveId:v.liveId,livePresent:!!live,tools,cardOrder:v.cardOrder,...(live?.combined?{liveCombined:live.combined}:{})}};
 parseRetainedCards(ordinary.retainedCards,undefined,undefined,{settings,state:ordinary.state,customIds:ordinary.customIds,zoom:settings.cardSize||1});
 return {ordinary,mainTool:{id:mainId,dice},workspace:null,restoreDouble:false,lot,lotVessel:v.lotVessel&&lot?TabulaInstrumentStore.vesselAppearance(v.lotVessel):null};
}
// Global label preferences belong to the workspace, not individual card stocks.
function captureLabelPreferences(){
 return {mode:labelMode,placement:labelPlacement,cycle:[...labelCycleModes]};
}
function stageLabelPreferences(target,prefs){
 if(prefs===undefined)return;
 const allowed=labelChoices.map(([id])=>id);
 if(!prefs||!allowed.includes(prefs.mode)||!['below','center','above'].includes(prefs.placement)||!Array.isArray(prefs.cycle)||!prefs.cycle.length||prefs.cycle.some(id=>!allowed.includes(id))||new Set(prefs.cycle).size!==prefs.cycle.length)throw Error('ラベル表示設定が不正です。');
 target.set('tabula_label_mode',prefs.mode);
 target.set('tabula_label_placement',prefs.placement);
 target.set(labelCycleKey,JSON.stringify(prefs.cycle));
}
function captureEnvironment(){
 if(storageOperationBusy())throw Error('卓の操作が終わってから保存してください。');
 const multi=backupMultiWorkspace();
 if(!multi){const shared=captureSharedEnvironment();if(shared)return {format:EXPORT_FORMAT,version:1,kind:'environment',settings:environmentSettings({...settings,cardSize:zoom,candles:altarCandles()}),stock:[],mainTool:null,extra:null,shared,recipeId,labelPreferences:captureLabelPreferences()};}
 const liveDice=isDiceTool(activeToolId())?window.TabulaDiceTable?.snapshot?.():null;
 const ordinary=dualSession?(dualSingleBackup||JSON.parse(localStorage.getItem(KEY)||'null')):null;
 const mainSettings=environmentSettings(ordinary?.settings||{...settings,cardSize:zoom,candles:altarCandles()});
 const main=ordinary?.state||state;
 const mainTool=environmentTool(mainToolState.id,!dualSession&&liveDice||mainToolState.dice,mainSettings.deckId);
 const stock=mainTool.id==='empty:'?[]:[...main.deck,...main.placed,...(main.removed||[]),...(main.tablePiles||[]).flatMap(p=>p.cards)].map(c=>c.id).sort();
 let extra=null;
 if(multi){
  if(dualSession){
   const t=multi.tables[multi.activeTable];
   if(isIndependentTables())t.savedSettings=environmentSettings(settings);else if(settings.spreadFigureOverride)t.savedSettings={...(t.savedSettings||{}),spread:settings.spread,spreadFigureOverride:dualClone(settings.spreadFigureOverride)};
   if(liveDice)t.diceSnapshot=liveDice;
  }
  extra={kind:multi.workspaceKind||'double',active:!!dualSession,activeTable:multi.activeTable,
   idsA:multi.instances.filter(c=>c.sourceDeck==='A').map(c=>c.id).sort(),
   idsB:multi.instances.filter(c=>c.sourceDeck==='B').map(c=>c.id).sort(),
   tables:{table1:environmentTable(multi.tables.table1),table2:environmentTable(multi.tables.table2)},
   appearances:multi.appearances,backColors:multi.backColors};
 }
 return {format:EXPORT_FORMAT,version:1,kind:'environment',settings:mainSettings,stock,mainTool,extra,recipeId,labelPreferences:captureLabelPreferences()};
}
function downloadEnvironment(data,name){
 downloadJSON(data,'TABULA_ENVIRONMENT_'+fileNamePart(name)+'.json');
}
function exportEnvironment(){
 try{
  downloadEnvironment(captureEnvironment(),new Date().toISOString().slice(0,10));
  setStatus('作業環境を書き出しました。');
 }catch(e){setStatus('作業環境を書き出せませんでした：'+e.message)}
}
function validEnvironmentLibrary(list){
 return Array.isArray(list)&&list.every(entry=>typeof entry?.name==='string'&&entry.name.trim()===entry.name
  &&entry.name.length>0&&entry.name.length<=80&&entry.data?.format===EXPORT_FORMAT
  &&entry.data.kind==='environment'&&entry.data.version===1
  &&entry.data.settings&&Array.isArray(entry.data.stock))
  &&new Set(list.map(entry=>entry.name)).size===list.length;
}
function readEnvironmentLibrary(){
 const list=JSON.parse(localStorage.getItem(ENVIRONMENT_LIBRARY_KEY)??'[]');
 if(!validEnvironmentLibrary(list))throw Error('保存した作業環境のデータを確認してください。');
 return list;
}
function openEnvironmentLibrary(){
 try{
  readEnvironmentLibrary();
  modal(`<h2>作業環境を保存・開く</h2>
   <form id="environmentSaveForm" class="stack">
    <label>作業環境の名前 <input id="environmentName" type="text" maxlength="80" required></label>
    <button type="submit">現在の環境を保存</button>
   </form>
   <hr>
   <div class="stack">
    <label>保存した作業環境 <select id="environmentSelect"></select></label>
    <div class="row environment-actions"><button type="button" id="environmentOpen">開く</button>
     <button type="button" id="environmentExportSaved">書き出す（JSON）</button>
     <button type="button" id="environmentDelete">削除</button></div>
   </div>
   <p class="mini" id="environmentMessage" role="status"></p>`);
  const picker=$('environmentSelect');
  const message=$('environmentMessage');
  const refresh=(selected='')=>{
   const list=readEnvironmentLibrary();
   picker.replaceChildren(...list.map(entry=>new Option(entry.name,entry.name)));
   if(list.some(entry=>entry.name===selected))picker.value=selected;
   if(!list.length)picker.add(new Option('保存した作業環境はありません',''));
   picker.disabled=!list.length;
   for(const id of ['environmentOpen','environmentExportSaved','environmentDelete'])$(id).disabled=!list.length;
  };
  const act=callback=>{
   try{callback()}catch(e){message.textContent=e.message}
  };
  const selected=()=>readEnvironmentLibrary().find(entry=>entry.name===picker.value);
  $('environmentSaveForm').onsubmit=event=>{
   event.preventDefault();
   act(()=>{
    const name=$('environmentName').value.trim();
    if(!name)throw Error('作業環境の名前を入力してください。');
    const list=readEnvironmentLibrary();
    const index=list.findIndex(entry=>entry.name===name);
    if(index>=0&&!confirm('同じ名前の作業環境を上書きしますか？'))return;
    const entry={name,data:captureEnvironment()};
    prepareEnvironment(entry.data);
    if(index<0)list.push(entry);
    else list[index]=entry;
    localStorage.setItem(ENVIRONMENT_LIBRARY_KEY,JSON.stringify(list));
    refresh(name);
    message.textContent='「'+name+'」を保存しました。';
   });
  };
  $('environmentOpen').onclick=()=>act(()=>{const entry=selected();if(entry)importEnvironment(entry.data)});
  $('environmentExportSaved').onclick=()=>act(()=>{
   const entry=selected();
   if(!entry)return;
   downloadEnvironment(entry.data,entry.name);
   message.textContent='「'+entry.name+'」を書き出しました。';
  });
  $('environmentDelete').onclick=()=>act(()=>{
   const entry=selected();
   if(!entry||!confirm('「'+entry.name+'」を削除しますか？'))return;
   localStorage.setItem(ENVIRONMENT_LIBRARY_KEY,JSON.stringify(readEnvironmentLibrary().filter(saved=>saved.name!==entry.name)));
   refresh();
   message.textContent='作業環境を削除しました。';
  });
  refresh();
 }catch(e){alert('作業環境の一覧を開けませんでした。'+e.message)}
}
function requireEnvironmentDeck(deckId){
 if(!['builtin','simple'].includes(deckId)&&!blueprintFor(deckId)&&!deckLibrary.some(d=>d.id===deckId))
  throw Error('使用するデッキが登録されていません：'+String(deckId));
}
function requireEnvironmentSpread(spread){
 if(spread!=='free'&&!Object.hasOwn(presets,spread))throw Error('使用するスプレッドが登録されていません：'+String(spread));
}
function requireEnvironmentCasting(config){
 if(config.castingId&&!castingLibrary().some(v=>v.id===config.castingId))throw Error('使用する投擲法が登録されていません：'+String(config.castingId));
}
function environmentStock(ids,config){
 const deckId=config.deckId;
 requireEnvironmentDeck(deckId);
 requireEnvironmentSpread(config.spread);
 const available=new Set(catalogueFor(deckId).map(c=>c.id));
 if(!Array.isArray(ids)||ids.length>400||new Set(ids).size!==ids.length||ids.some(id=>!available.has(id)))throw Error('デッキ構成が不正です。');
 const cards=ids.map(id=>({id,reversed:false}));
 return config.initialOrder==='random'?randomize(cards):sortPhysicalCards(cards,config.initialOrder,deckId);
}
function environmentRecipeId(data){
 if(data.recipeId===undefined)return recipeId;
 if(!recipes.some(r=>r.id===data.recipeId))throw Error('保存時のシャッフル手順が登録されていません。');
 return data.recipeId;
}
function prepareEnvironment(data){
 if(!data.settings||typeof data.settings!=='object'||Array.isArray(data.settings))throw Error('作業環境の設定が不正です。');
 const config=createDefaultSettings(environmentSettings(data.settings));
 requireEnvironmentCasting(config);
 if(data.shared)return prepareSharedEnvironment(data,config);
 const mainTool=environmentTool(data.mainTool?.id,data.mainTool?.dice,config.deckId);
 const deck=environmentStock(data.stock,config);
 if(mainTool.id==='empty:'?deck.length!==0:!deck.length)throw Error('メインのデッキ構成が不正です。');
 const ordinary={schemaVersion:STORAGE_SCHEMA_VERSION,environmentStart:true,settings:config,
  state:{deck,placed:[],removed:[],tablePiles:[],selected:null,cutStage:null,dealCheckpoint:null,completionShown:false},
  customIds:config.pool==='custom'?data.stock.slice():customIds,recipes,recipeId:environmentRecipeId(data),
  ...(mainTool.id==='empty:'?{retainedCards:{schema:1,liveId:'main-card',livePresent:false,tools:[]}}:{})};
 const extra=data.extra;
 if(extra==null)return {ordinary,mainTool,workspace:null,restoreDouble:false};
 if(!['double','single-shared','independent'].includes(extra.kind)||
    !['table1','table2'].includes(extra.activeTable)||!extra.tables?.table1||!extra.tables?.table2)throw Error('追加卓の構成が不正です。');
 const t1=environmentTable(extra.tables.table1),t2=environmentTable(extra.tables.table2);
 for(const t of [t1,t2])if(t.savedSettings)requireEnvironmentCasting(t.savedSettings);
 const independent=extra.kind==='independent';
 const stockFor=(ids,t)=>environmentStock(ids,{...config,...t.savedSettings,spread:t.spread,deckId:independent?t.deckId:config.deckId});
 const idsA=stockFor(extra.idsA,t1).map(c=>c.id),idsB=stockFor(extra.idsB,t2).map(c=>c.id);
 const expectsA=!independent||(!isDiceTool(t1.toolId)&&t1.toolId!=='empty:');
 const expectsB=extra.kind==='double'||independent&&!isDiceTool(t2.toolId)&&t2.toolId!=='empty:';
 if((expectsA!==!!idsA.length)||(expectsB!==!!idsB.length))throw Error('追加卓の山札が不正です。');
 const workspace=TabulaMultiWorkspace.table(TabulaMultiWorkspace.create(idsA,idsB),'table2',t2.name);
 Object.assign(workspace.tables.table1,t1);Object.assign(workspace.tables.table2,t2);
 if(extra.kind!=='double')workspace.workspaceKind=extra.kind;
 workspace.activeTable=extra.activeTable;
 workspace.activePile=independent&&extra.activeTable==='table2'?'B':'A';
 workspace.appearances={A:validAppearance(extra.appearances?.A),B:validAppearance(extra.appearances?.B)};
 workspace.backColors={...DUAL_BACK_DEFAULTS};
 for(const pile of ['A','B'])if(typeof extra.backColors?.[pile]==='string')workspace.backColors[pile]=extra.backColors[pile];
 if(!validBackupMultiWorkspace(workspace,config,TabulaDeckBlueprint.load()))throw Error('追加卓の構成が不正です。');
 return {ordinary,mainTool,workspace,restoreDouble:extra.kind==='double'&&extra.active===true};
}
function importEnvironment(data){
 try{
  if(storageOperationBusy())throw Error('卓の操作が終わってから読み込んでください。');
  const {ordinary,mainTool,workspace,restoreDouble,lot,lotVessel}=prepareEnvironment(data);
  if(!confirm('作業環境を読み込むと、現在の卓の配札・出目が消えます。必要な占例は記録一覧に残してから読み込んでください。切り替えますか？'))return;
  const values=new Map([[KEY,JSON.stringify(ordinary)],[TOOL_STORAGE_KEY,JSON.stringify(mainTool)],
   [DUAL_SESSION_KEY,workspace?JSON.stringify(workspace):null],[DUAL_RESTORE_ONCE_KEY,restoreDouble?'1':null],[TabulaInstrumentStore.LOT_KEY,lot?JSON.stringify(lot):null]]);
  if(lotVessel){const key='tabula_lot_vessel_preferences_v1',prefs=JSON.parse(localStorage.getItem(key)||'{}');prefs[TabulaContentIdentity.key(lot.state.set.identity)]=lotVessel;values.set(key,JSON.stringify(prefs));}
  stageLabelPreferences(values,data.labelPreferences);
  writeRestoredStorage(values);
  location.reload();
 }catch(e){alert('作業環境を読み込めませんでした：'+e.message)}
}
function writeRestoredStorage(values){
 const old=new Map(Array.from(values.keys(),key=>[key,localStorage.getItem(key)]));
 try{for(const [key,value] of values)value===null?localStorage.removeItem(key):localStorage.setItem(key,value)}
 catch(e){
  // Free space occupied by partially imported values before restoring originals.
  const changed=[...old].filter(([key,value])=>localStorage.getItem(key)!==value);
  for(const [key] of changed){try{localStorage.removeItem(key)}catch(_){}}
  for(const [key,value] of changed){try{if(value!==null)localStorage.setItem(key,value)}catch(_){}}
  const rollbackFailed=[...old].some(([key,value])=>localStorage.getItem(key)!==value);
  throw Error(rollbackFailed?'復元に失敗し、元の保存データの一部も戻せませんでした。バックアップファイルを保管してください。':'保存領域に書き込めませんでした。元の保存データは維持されています。');
 }
}
/* A full backup contains the ordinary table plus an optional saved physical
   multi-table workspace. This is independent of which table is currently visible. */
function backupMultiWorkspace(){
 let workspace=null;
 if(dualSession){
  if(dualBusy())throw Error('シャッフル・カットなどの操作を完了してからバックアップしてください。');
  workspace=dualClone(dualSession);
  workspace.piles[workspace.activePile]=dualClone(state.deck);
  const t=workspace.tables[workspace.activeTable];
  t.placed=dualClone(state.placed);t.removed=dualClone(state.removed||[]);t.tablePiles=dualClone(state.tablePiles||[]);
  t.spread=settings.spread;t.cardSize=zoom;
  if(isIndependentTables()){t.deckId=settings.deckId;t.pool=settings.pool;}
  t.color=settings.color;t.altar=!!settings.altar;
  t.clothFigure=settings.clothFigure;t.clothFigureSize=settings.clothFigureSize;
  t.candles=dualClone(altarCandles());t.selected=state.selected;
  t.completionShown=state.completionShown;t.dealCheckpoint=dualClone(state.dealCheckpoint);
  t.cutStage=dualClone(state.cutStage);
 }else{
  const raw=localStorage.getItem(DUAL_SESSION_KEY);
  if(raw)workspace=JSON.parse(raw);
 }
 if(workspace)TabulaMultiWorkspace.validate(workspace);
 return workspace;
}
function storageOperationBusy(){return dualBusy()||window.TabulaDiceTable?.busy?.()||window.TabulaLotWorkspace?.preferencesBusy?.()||TabulaObjectView.revealActive()}
function exportAllData(){
 try{
  if(storageOperationBusy())throw Error('占具の操作が完了してからバックアップしてください。');
  if(isDiceTool(activeToolId())){
   if(window.TabulaTableTools?.saveDice(window.TabulaDiceTable?.snapshot?.())!==true)throw Error('現在のダイスの状態を保存できませんでした。');
  }
  const multiWorkspace=backupMultiWorkspace();
  // During a double-deck session the normal main table is kept separately,
  // not in the currently visible state.
  const ordinary=dualSingleBackup
   ?{schemaVersion:STORAGE_SCHEMA_VERSION,settings:dualClone(dualSingleBackup.settings),state:dualClone(dualSingleBackup.state),customIds,recipes,recipeId}
   :dualSession?.workspaceKind==='single-shared'||dualSession?.workspaceKind==='independent'
    ?JSON.parse(localStorage.getItem(KEY)||'null')
    :{schemaVersion:STORAGE_SCHEMA_VERSION,settings,state,customIds,recipes,recipeId};
  const base=ordinary||{schemaVersion:STORAGE_SCHEMA_VERSION,settings,state,customIds,recipes,recipeId};
  const retained=serializeRetainedCards();
  if(retained)base.retainedCards=retained;
  base.sharedObjectOrder=reconcileSharedObjectOrder();
  downloadJSON({
   format:EXPORT_FORMAT,version:3,kind:'backup',exportedAt:new Date().toISOString(),
   workspace:base,multiWorkspace,labelPreferences:captureLabelPreferences(),facePreferences:Object.fromEntries(['major','pip','playing','lenormand'].map(key=>[key,facePrefs[key]])),
   mainToolState,activeMultiWorkspace:!!dualSession,
   snapshots,spreadLibrary,castingLibrary:castingLibrary(),methodPacks:methodPacks(),spreadMenu:readSpreadMenu(),castingMenu:readCastingMenu(),creatorProfile:currentCreator(),spreadPacks:packLibrary(),deckLibrary,blueprintLibrary:TabulaDeckBlueprint.load(),
   cardTextOverrides:cardTexts,deckIntroOverrides,environmentLibrary:readEnvironmentLibrary(),altarLibrary:readAltarLibrary(),instrumentSets:TabulaInstrumentStore.read(localStorage),lotWorkspace:TabulaLotWorkspace.snapshot(),lotVesselPreferences:JSON.parse(localStorage.getItem('tabula_lot_vessel_preferences_v1')||'{}'),normalDicePresets:JSON.parse(localStorage.getItem('tabula_normal_dice_presets_v1')||'[]'),dealActions:JSON.parse(localStorage.getItem('tabula-deal-actions-v1')||'[]')
  },'TABULA_BACKUP_'+new Date().toISOString().slice(0,10)+'.json');
  setStatus('全データのバックアップを書き出しました。');
 }catch(e){setStatus('バックアップを作成できませんでした：'+e.message)}
}
const validateReading=v=>{if(!TabulaStorage.validateReading(v))return false;if(v?.combined||v?.settings?.deckId?.startsWith('combined:')){try{TabulaSharedTable.combinedReadingWorkspace(v);return true}catch{return false}}return true};
function isLotStockId(id){return typeof id==='string'&&id.startsWith('instrument:')}
function lotStockSets(instruments=TabulaInstrumentStore.read(localStorage)){return TabulaInstrumentStore.allSets(localStorage,instruments).filter(v=>v.type==='lot'&&TabulaInstrumentData.extractionMethods(v.type,v).includes('stock'))}
function lotStockBlueprint(id,instruments){const set=lotStockSets(instruments).find(v=>'instrument:'+TabulaContentIdentity.key(v.identity)===id);if(!set)return null;return {id,name:set.name,description:set.description,lotStock:true,suits:[],ranks:[],nameSets:[{id:'primary',label:'基本名称'}],cards:set.items.map(item=>({...item,id:id+'/'+item.id,name:item.name||'第'+item.number+'番'+(item.fortune?'　'+item.fortune:''),lotItem:item,kind:'oracle'}))}}
function isBlueprintId(deckId){return isLotStockId(deckId)|| deckId===BUILTIN_LENORMAND.id||deckId===BUILTIN_PLAYING.id||typeof deckId==='string'&&deckId.startsWith('blueprint_')}
function blueprintFor(deckId,library,instruments){
 if(isLotStockId(deckId))return lotStockBlueprint(deckId,instruments);
 if(deckId===BUILTIN_PLAYING.id)return BUILTIN_PLAYING;
 if(deckId===BUILTIN_LENORMAND.id)return BUILTIN_LENORMAND;
 return isBlueprintId(deckId)?(library??TabulaDeckBlueprint.load()).find(d=>d.id===deckId)||null:null;
}
function catalogueFor(deckId,library,instruments){
 if(!isBlueprintId(deckId))return cards;
 const blueprint=blueprintFor(deckId,library,instruments);
 return blueprint?TabulaDeckBlueprint.generate(blueprint):null;
}
function validBlueprintLibrary(library){
 if(!Array.isArray(library))return false;
 try{
  return new Set(library.map(d=>d.id)).size===library.length
   &&library.every(d=>typeof d.id==='string'&&d.id.startsWith('blueprint_')&&TabulaDeckBlueprint.validate(d));
 }catch(e){return false}
}
function validBackupWorkspace(w,blueprints,instruments){
 if(!w||!TabulaStorage.supportsSchema(w.schemaVersion)||!w.settings||!Array.isArray(w.state?.deck))return false;
 const catalogue=catalogueFor(w.settings.deckId,blueprints,instruments);
 if(!w.retainedCards?.liveCombined&&(!catalogue||!TabulaStorage.validateReading(w.state,catalogue)))return false;
 try{if(!w.retainedCards?.liveCombined)TabulaPhysicalIdentity.ensureSingle(JSON.parse(JSON.stringify(w.state)));parseRetainedCards(w.retainedCards,blueprints,instruments,{settings:w.settings,state:w.state,customIds:w.customIds||[],zoom:w.settings.cardSize||1});readSharedObjectOrder(w.sharedObjectOrder)}catch{return false}
 const knownIds=new Set([...cards,...(catalogue||[])].map(c=>c.id));
 return Array.isArray(w.customIds)&&w.customIds.every(id=>knownIds.has(id))
  &&Array.isArray(w.recipes)&&w.recipes.length<=100;
}
function validBackupMultiWorkspace(workspace,settings,blueprints,instruments){
 if(workspace===null)return true;
 try{
  if(workspace.schemaVersion!==1||!['single-shared','independent',undefined].includes(workspace.workspaceKind))return false;
  if(!Array.isArray(workspace.instances)||workspace.instances.length>800||Object.keys(workspace.tables||{}).length!==2)return false;
  const independent=workspace.workspaceKind==='independent';
  const known=Object.fromEntries(['A','B'].map(source=>{
   const deckId=independent?workspace.tables[source==='A'?'table1':'table2']?.deckId:settings.deckId;
   return [source,new Set((catalogueFor(deckId,blueprints,instruments)||[]).map(c=>c.id))];
  }));
  return workspace.instances.every(c=>known[c.sourceDeck]?.has(c.id))
   &&Object.values(workspace.tables).every(t=>validateReading(t))
   &&TabulaMultiWorkspace.validate(workspace)===true;
 }catch(e){return false}
}
function importInstrumentDocument(data){
 if(data?.format!=='tabula-instrument-set'||data.version!==1)throw Error('占具セットJSONを選択してください。');
 if(data.kind==='card')importInstrumentDeck(data);
 else if(data.kind==='dice')window.TabulaDiceWorkspace.importPreset(data.preset);
 else {
  const v=TabulaInstrumentStore.parse(data),key=TabulaContentIdentity.key(v.identity);
  if(v.type!=='lot')throw Error('対応していない占具です。');
  if(TabulaInstrumentStore.allSets(localStorage).some(x=>TabulaContentIdentity.key(x.identity)===key))throw Error('同じ作品IDが登録済みです。');
  TabulaInstrumentStore.write(localStorage,[...TabulaInstrumentStore.read(localStorage),v]);
 }
 refreshDeckPicker();setStatus('占具を読み込みました。');
}
function readExternalFile(file){
 if(!file)return;
 if(file.size>16*1024*1024){alert('ファイルが大きすぎます（上限16MB）。');return}
 const reader=new FileReader();
 reader.onerror=()=>alert('ファイルを読み込めませんでした。');
 reader.onload=()=>{
  let data;
  try{data=JSON.parse(String(reader.result))}
  catch(e){alert('JSONファイルとして読み込めませんでした。');return}
  if(data?.format==='tabula-instrument-set'){try{importInstrumentDocument(data)}catch(e){alert(e.message)}return;}
  // Accept portable spreads through the existing general JSON import as well.
  if(data?.kind==='casting'||data?.kind==='method-pack'){importMethodDocument(data);return;}
  if(data?.kind==='spread'||data?.kind==='spread-pack'||(data&&!data.format&&!data.kind&&Array.isArray(data.slots))){
   importSingleSpread(data);return;
  }
  if(data?.format===EXPORT_FORMAT&&data.kind==='altar'){importAltarDocument(data);return;}
  if(data?.format===EXPORT_FORMAT&&data.kind==='environment'&&data.version===1){importEnvironment(data);return;}
  if(data?.format===EXPORT_FORMAT&&['spread','spread-pack'].includes(data.kind)){alert('これはスプレッドファイルです。スプレッド手帖のLIBRARYから読み込んでください。');return;}
  if(data?.format!==EXPORT_FORMAT||!((data.kind==='reading'&&data.version===1)||(data.kind==='readings'&&data.version===1)||(data.kind==='backup'&&[1,2,3].includes(data.version)))){
   alert('TABULA SORTIUMの対応するJSONファイルではありません。');return;
  }
  if(data.kind==='reading'||data.kind==='readings'){
   importReadings(data.kind==='reading'?[data.reading]:data.readings);
   return;
  }
  const w=data.workspace,extra=data.version>=2?data.multiWorkspace:null;
  const blueprints=data.blueprintLibrary===undefined?[]:data.blueprintLibrary;
  const validTextMap=map=>map&&typeof map==='object'&&!Array.isArray(map)&&Object.keys(map).length<=10000
   &&Object.entries(map).every(([id,v])=>id&&id!=='__proto__'&&id!=='constructor'&&id!=='prototype'&&id.length<=180
    &&(typeof v==='string'||v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.body==='string'&&(!Object.hasOwn(v,'source')||typeof v.source==='string')));
  const intros=data.deckIntroOverrides??{};
  const validIntros=intros&&typeof intros==='object'&&!Array.isArray(intros)&&Object.keys(intros).length<=100
   &&Object.entries(intros).every(([id,value])=>Object.hasOwn(BUILTIN_DECK_INTROS,id)&&typeof value==='string'&&value.length<=20000);
  const validTool=data.mainToolState===undefined||(data.mainToolState&&typeof data.mainToolState==='object'&&!Array.isArray(data.mainToolState)
   &&typeof data.mainToolState.id==='string'&&(data.mainToolState.id.startsWith('card:')||DICE_TOOL_IDS.includes(data.mainToolState.id)||data.mainToolState.id==='empty:')
   &&(data.mainToolState.dice==null||data.mainToolState.dice.schema===1));
  let validCreator=true,backupInstruments=[];try{if(data.altarLibrary!==undefined)normalizeAltarLibrary(data.altarLibrary);if(data.creatorProfile!==undefined)TabulaContentIdentity.profile(data.creatorProfile);if(data.spreadPacks!==undefined)TabulaSpreadStore.normalizePackLibrary(data.spreadPacks);if(data.castingLibrary!==undefined)normalizeCastings(data.castingLibrary);if(data.methodPacks!==undefined)normalizeMethodPacks(data.methodPacks);if(data.instrumentSets!==undefined)backupInstruments=TabulaInstrumentStore.library(data.instrumentSets);if(data.lotWorkspace!=null)TabulaInstrumentStore.lotSnapshot(data.lotWorkspace)}catch(e){validCreator=false}
   const valid=validCreator&&(data.environmentLibrary===undefined||validEnvironmentLibrary(data.environmentLibrary))&&validTool&&validIntros&&(data.cardTextOverrides===undefined||validTextMap(data.cardTextOverrides))
   &&validBlueprintLibrary(blueprints)&&validBackupWorkspace(w,blueprints,backupInstruments)
   &&TabulaToolReadings.validCollection(data.snapshots,validateReading)
   &&TabulaSpreadStore.validLibrary(data.spreadLibrary)
   &&Array.isArray(data.deckLibrary)&&data.deckLibrary.length<=50
   &&data.deckLibrary.every(d=>TabulaDeckStore.validate(d,cards))
   &&validBackupMultiWorkspace(extra,w.settings,blueprints,backupInstruments);
  if(!valid){alert('バックアップの内容が不正です。');return}
  if(storageOperationBusy()){alert('占具の操作が完了してから復元してください。');return}
  if(!confirm('全データを復元すると、通常の卓・追加卓・デッキ・保存記録・作業環境・設定を置き換えます。よろしいですか？'))return;
  // Stage all serialized values before touching storage. If any write fails,
  // roll back every affected key rather than keeping half an import.
  const keys=[KEY,HISTORY_KEY,SPREAD_LIBRARY_KEY,TabulaDeckStore.KEY,TabulaDeckBlueprint.KEY,DUAL_SESSION_KEY,DUAL_RESTORE_ONCE_KEY,
   'tabula_card_texts_v1',DECK_INTRO_OVERRIDES_KEY,TOOL_STORAGE_KEY];
  try{
   const values=[
    JSON.stringify(w),JSON.stringify(data.snapshots),
    JSON.stringify(data.spreadLibrary),JSON.stringify(data.deckLibrary),JSON.stringify(blueprints),
    extra?JSON.stringify(extra):null,
    extra&&data.activeMultiWorkspace&&extra.workspaceKind===undefined?'1':null,
    data.cardTextOverrides===undefined?localStorage.getItem('tabula_card_texts_v1'):JSON.stringify(data.cardTextOverrides),
    data.deckIntroOverrides===undefined?localStorage.getItem(DECK_INTRO_OVERRIDES_KEY):JSON.stringify(data.deckIntroOverrides),
    JSON.stringify(data.mainToolState||{id:'card:'+(w.settings?.deckId||'builtin'),dice:null})
   ];
   const restored=new Map(keys.map((key,i)=>[key,values[i]]));
   if(data.environmentLibrary!==undefined)restored.set(ENVIRONMENT_LIBRARY_KEY,JSON.stringify(data.environmentLibrary));
   restored.set(ALTAR_LIBRARY_KEY,JSON.stringify(normalizeAltarLibrary(data.altarLibrary??[])));
    if(data.creatorProfile!==undefined)restored.set(TabulaContentIdentity.KEY,JSON.stringify(TabulaContentIdentity.profile(data.creatorProfile)));
   restored.set(SPREAD_MENU_KEY,JSON.stringify(normalizeSpreadMenu(data.spreadMenu)));
   restored.set(CASTING_MENU_KEY,JSON.stringify(normalizeSpreadMenu(data.castingMenu,'none')));
   restored.set(TabulaSpreadStore.PACK_LIBRARY_KEY,JSON.stringify(TabulaSpreadStore.normalizePackLibrary(data.spreadPacks||[])));
   restored.set(CASTING_LIBRARY_KEY,JSON.stringify(normalizeCastings(data.castingLibrary||[])));
   restored.set(METHOD_PACK_KEY,JSON.stringify(normalizeMethodPacks(data.methodPacks||[])));
   restored.set(TabulaInstrumentStore.KEY,JSON.stringify(TabulaInstrumentStore.library(data.instrumentSets||[])));
   restored.set(TabulaInstrumentStore.LOT_KEY,data.lotWorkspace?JSON.stringify(TabulaInstrumentStore.lotSnapshot(data.lotWorkspace)):null);
   if(data.lotVesselPreferences!==undefined){if(!data.lotVesselPreferences||typeof data.lotVesselPreferences!=='object'||Array.isArray(data.lotVesselPreferences))throw Error('籤筒の設定が不正です。');restored.set('tabula_lot_vessel_preferences_v1',JSON.stringify(Object.fromEntries(Object.entries(data.lotVesselPreferences).map(([key,value])=>[key,TabulaInstrumentStore.vesselAppearance(value)]))))}
   {const presets=data.normalDicePresets??[];if(!Array.isArray(presets)||!presets.every(v=>window.TabulaDiceWorkspace.validPreset(v))||new Set(presets.map(v=>v.name)).size!==presets.length)throw Error('ダイスプリセットが不正です。');restored.set('tabula_normal_dice_presets_v1',JSON.stringify(presets))}
   if(data.dealActions!==undefined){if(!Array.isArray(data.dealActions)||!data.dealActions.every(v=>TabulaDealWorkbench.validAction(v)))throw Error('ディール手順が不正です。');restored.set('tabula-deal-actions-v1',JSON.stringify(data.dealActions))}
   if(data.facePreferences!==undefined){const v=data.facePreferences;const keys=['major','pip','playing','lenormand'];if(!v||keys.some(key=>!['roman','arabic'].includes(v[key])))throw Error('カードの数字表示設定が不正です。');restored.set(FACE_PREF_KEY,JSON.stringify(Object.fromEntries(keys.map(key=>[key,v[key]]))));}
   stageLabelPreferences(restored,data.labelPreferences);
   writeRestoredStorage(restored);
  }catch(e){
   alert('保存領域への復元に失敗しました。\n'+e.message+'\n空き容量を確認してください。');return;
  }
  // Reload through the usual startup path; a one-time marker also restores
  // an active double-deck mode without altering the ordinary main table.
  resettingAllData=true;
  location.reload();
 };
 reader.readAsText(file);
}

function freshName(){let d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`}

function diceReadingSnapshot(id,name){
 const context=window.TabulaTableTools?.context?.(),mode=context?.id?.startsWith('dice:')?context.id.slice(5):null;
 if(!mode)return null;
 if(window.TabulaDiceTable?.busy?.()){setStatus('ダイスが止まってから記録してください。');return null}
 const live=window.TabulaDiceTable?.snapshot?.();
 const dice=live?.mode===mode?live:context?.dice;
 if(!dice?.results?.every(Number.isInteger)){setStatus('すべてのダイスを振ってから占例を保存してください。');return null}
 if(mode==='calendar'&&!TabulaStorage.calendarResult(dice.results,dice.calendarYear)?.valid){setStatus('暦にある日付が出てから占例を保存してください。');return null}
 const v={kind:'dice',id,name,time:new Date().toISOString(),settings:{...dualClone(settings),...castingConfig()},
  dice:dualClone(dice),tableName:dualSession?.tables?.[dualSession.activeTable]?.name||'メイン卓',
  placed:[],deck:[],removed:[],tablePiles:[],slots:[],spread:'free'};
 return v;
}
function diceRecordPlacement(v,cloth){
 const d=v.dice,w=Number(d.bounds?.width),h=Number(d.bounds?.depth);
 if(!(w>0&&h>0)||!d.results.every((_,i)=>Number.isFinite(d.poses?.[i]?.p?.x)&&Number.isFinite(d.poses?.[i]?.p?.z)))return '';
 const unit=84/Math.max(w,h),size=Math.min(11,Math.max(6,32/Math.sqrt(d.results.length)));
 const config=TabulaClothFigures.normalize(v.settings?.clothFigure??v.settings?.castingFigure?.clothFigure??'none',v.settings?.clothFigureSize??v.settings?.castingFigure?.clothFigureSize);
 const fs=Math.min(w,h)*unit*config.clothFigureSize/100;
 const art=TabulaClothFigures.artwork(config.clothFigure);
 const figure=art?'<svg x="'+(50-fs/2)+'" y="'+(50-fs/2)+'" width="'+fs+'" height="'+fs+'">'+art+'</svg>':'';
 const marks=d.results.map((_,i)=>{
  const die=d.settings[i],p=d.poses[i].p,x=50+p.x*unit,y=50+p.z*unit;
  const color=/^#[0-9a-f]{6}$/i.test(die.color)?die.color:'#c7b48d';
  const label=TabulaUiFormat.diceFace(d,i);
  const name=d.mode==='platonic'?({4:'火',6:'地',8:'風',12:'宇宙',20:'水'}[die.sides]||''):die.userLabel||'';
  let shape;
  if(d.mode==='platonic'){
   const n=({4:3,6:4,8:4,12:5,20:6})[die.sides]||4,angle=die.sides===6?-Math.PI/4:-Math.PI/2;
   const pts=Array.from({length:n},(_,j)=>[Math.cos(angle+j*2*Math.PI/n),Math.sin(angle+j*2*Math.PI/n)]);
   const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),e=Math.max(...ys),k=size/Math.max(b-a,e-c);
   shape='<polygon points="'+pts.map(([u,t])=>[(u-(a+b)/2)*k,(t-(c+e)/2)*k].join(',')).join(' ')+'" fill="none" stroke="#e4e7eb" stroke-width=".65"/>';
  }else{
   shape='<rect x="'+(-size/2)+'" y="'+(-size/2)+'" width="'+size+'" height="'+size+'" rx="1" fill="'+color+'" stroke="#a99b7c" stroke-width=".4"/><text y="1.5" text-anchor="middle" font-size="4" fill="#fff" stroke="#222" stroke-width=".25" paint-order="stroke">'+escapeHTML(String(label??''))+'</text>';
  }
  return '<g transform="translate('+x+' '+y+')">'+shape+(name?'<text y="'+(size/2+3.4)+'" text-anchor="middle" font-size="3" fill="#eee0bc">'+escapeHTML(name)+'</text>':'')+'</g>';
 }).join('');
 return '<div class="snapshot-board" style="--record-cloth:'+escapeHTML(cloth)+'"><svg viewBox="0 0 100 100" style="display:block;width:100%;height:100%;position:absolute;inset:0" aria-label="保存されたダイスの配置">'+figure+marks+'</svg></div>';
}
function diceSnapshotPanel(v){
 const d=v.dice,m=d.mode;
 const names=m==='astro'?['天体','十二宮','ハウス']:m==='iching'?['上卦','下卦','動爻']:[];
 const astro=[
  ['☉ 太陽','☽ 月','☿ 水星','♀ 金星','♂ 火星','♃ 木星','♄ 土星','♅ 天王星','♆ 海王星','♇ 冥王星','☊ ドラゴンヘッド','☋ ドラゴンテイル'],
  ['♈ 牡羊座','♉ 牡牛座','♊ 双子座','♋ 蟹座','♌ 獅子座','♍ 乙女座','♎ 天秤座','♏ 蠍座','♐ 射手座','♑ 山羊座','♒ 水瓶座','♓ 魚座'],
  Array.from({length:12},(_,i)=>'第'+(i+1)+'ハウス')
 ];
 const iching=[['乾','兌','離','震','巽','坎','艮','坤'],['乾','兌','離','震','巽','坎','艮','坤'],['初','二','三','四','五','上']];
 const details=d.results.map((value,i)=>{
  if(m==='platonic'){const side=d.settings[i].sides;return '<div class="snapshot-row"><b>'+({4:'火',6:'地',8:'風',12:'宇宙',20:'水'}[side]||'')+'</b><span>'+({4:'正四面体',6:'正六面体',8:'正八面体',12:'正十二面体',20:'正二十面体'}[side]||'')+'</span></div>';}
  const name=names[i]||(m==='calendar'?d.settings[i]?.label:d.settings[i]?.userLabel)||'ダイス'+(i+1),label=m==='astro'?astro[i]?.[value-1]:m==='iching'?iching[i]?.[value-1]:m==='calendar'?d.displayFaces?.[i]?.glyph:'D'+d.settings[i].sides+' · '+value;
  const face=d.definition?.dice?.[i]?.faces?.[value-1];
  const customMode=m==='normal'&&['glyph','label','label-note'].includes(d.cornerMode);
  const savedLabel=customMode?TabulaStorage.diceFaceResult(d.settings[i],value,d.cornerMode):face?.glyph?(face.name&&face.name!==face.glyph?face.glyph+' '+face.name:face.glyph):label;
  return '<div class="snapshot-row"><b>'+escapeHTML(name)+'</b><span>'+escapeHTML(savedLabel||String(value))+'</span></div>';
 }).join('');
 const total=m==='normal'&&(d.cornerMode==='number'||(!d.cornerMode||d.cornerMode==='auto')&&!d.settings.some(die=>die.faceStyle==='custom'))?'<div class="snapshot-row"><b>合計</b><span>'+d.results.reduce((sum,value,i)=>sum+(d.definition?.dice?.[i]?.faces?.[value-1]?.value??value),0)+'</span></div>':'';
 let hex='';
 if(m==='iching'){
  const names=['乾','兌','離','震','巽','坎','艮','坤'];
  const h=d.hexagram;
  hex='<div class="snapshot-row"><b>卦の構成</b><span>'+names[d.results[0]-1]+'上・'+names[d.results[1]-1]+'下 ／ '+['初','二','三','四','五','上'][d.results[2]-1]+'爻変</span></div>';
  if(Number.isInteger(h?.primary)&&h.primary>=1&&h.primary<=64&&Number.isInteger(h?.changed)&&h.changed>=1&&h.changed<=64){
   hex+='<div class="snapshot-row"><b>本卦 → 之卦</b><span>'+String.fromCodePoint(0x4dc0+h.primary-1)+' 第'+h.primary+'卦 → '+String.fromCodePoint(0x4dc0+h.changed-1)+' 第'+h.changed+'卦</span></div>';
  }
 }
 const cloth=colors[Number.isInteger(v.settings?.color)?v.settings.color:0]?.[1]||'#171719';
 const heading=TabulaUiFormat.diceTitle(m,true);
 const faces=m==='platonic'?d.settings.map(die=>die.label||({4:'火',6:'地',8:'風',12:'宇宙',20:'水'}[die.sides])).join(' · '):m==='calendar'?TabulaStorage.calendarResult(d.results,d.calendarYear)?.text:d.results.map(String).join(' · ');
 return (diceRecordPlacement(v,cloth)||'<div class="snapshot-board dice-record-board" style="--record-cloth:'+escapeHTML(cloth)+'"><div class="dice-record-glyph">⚄</div><div class="dice-record-name">'+heading+'</div><div class="dice-record-faces">'+escapeHTML(faces||'')+'</div></div>')+'<div class="snapshot-details">'+details+total+hex+'</div>';
}

function currentReadingSnapshot(id,name){
 const combined=liveCombinedRegistry();
 const cardNames=state.placed.map(p=>physicalCardName(p,{table:true}));
 const selection=isIndependentTables()&&settings.pool==='custom'
  ?dualSession.instances.filter(card=>card.sourceDeck===dualSession.activePile).map(card=>card.id)
  :customIds;
 const obj=TabulaReadingHistory.createSnapshot({id,name,time:new Date().toISOString(),settings:{...settings,...cardFigureConfig()},state,slots:getSlots(),customIds:selection,recipeId,cardNames});
 if(combined){obj.combined=structuredClone(combined);obj.combinedCardNames=Object.fromEntries([...state.placed,...(state.tablePiles||[]).flatMap(p=>p.cards)].map(p=>[p.instanceId,physicalCardName(p,{table:true})]));}
 if(dualSession){
 obj.multiTableReading=true;
 obj.tableName=dualSession.tables[dualSession.activeTable]?.name||dualSession.activeTable;
 obj.sourcePile=dualSession.activePile;
 if(isIndependentTables()){
  // A reading in an independent workspace owns exactly one physical pile.
  // Save its table identity and the full inventory to restore ONLY that pile.
  const source=dualSession.activeTable==='table2'?'B':'A';
  obj.independentTable={tableId:dualSession.activeTable,source,
   instanceIds:dualSession.instances.filter(c=>c.sourceDeck===source).map(c=>c.instanceId)};
  obj.savedAppearance=appearanceForPile(source);
  obj.savedBackColor=dualBackTone(source);
 }
 }
 return obj;
}
// Reading adapters own eligibility, physical snapshots and restart operations.
const readingAdapters={
 lot:{
  ready(stage){const lot=window.TabulaLotWorkspace.snapshot();if(!lot.state?.drawn.length||(stage==='capture'&&TabulaObjectView.revealActive())){setStatus('保存する籤がありません。');return false}return true},
  capture(id,name){return {kind:'lot',id,name,time:new Date().toISOString(),settings:{...settings},lot:window.TabulaLotWorkspace.snapshot(),placed:[],spread:'free'}},
  success:'籤の占例を保存しました。',
  restore:restoreLotSnapshot,
  restart(){return window.TabulaLotWorkspace.newReading()}
 },
 dice:{
  ready(stage){if(stage==='capture')return true;if(window.TabulaDiceTable?.busy?.()){setStatus('投擲が完了してから保存してください。');return false}if(!window.TabulaDiceTable?.snapshot?.()?.results&&!activeDiceSnapshot()?.results){setStatus('保存する出目がありません。まずダイスを振ってください。');return false}return true},
  capture:diceReadingSnapshot,success:'ダイスの占例を保存しました。',
  restore:restoreDiceSnapshot,
  restart(saved){const engine=window.TabulaDiceTable;if(!saved&&(!engine?.isReady()||engine.busy()||engine.inspectionActive()))return false;if(engine?.reset?.(activeToolId().slice(5))!==true)return false;if(saved)setStatus('ダイスの占例を保存し、新しい投擲の準備ができました。')}
 },
 card:{
  ready(stage){if(!state.placed.length&&!(state.tablePiles||[]).some(p=>p.cards.length)){setStatus(stage==='capture'?'結果がありません。まずカードを配ってください。':'保存する占例がありません。');return false}return stage!=='capture'||!dualBusy()},
  capture:currentReadingSnapshot,success:'占例を保存しました。',
  restore:restoreCardSnapshot,
  restart(saved){if(workspaceRestoreFailed){if(!confirm('保存した卓を復元できませんでした。現在の保存データを上書きして新しい占いを始めますか？'))return false;workspaceRestoreFailed=false;}initialize();if(saved)setStatus('占例を保存し、同じ設定で新しい占いを開始しました。')}
 }
};
function activeReadingAdapter(){return readingAdapters[window.TabulaLotWorkspace?.isActive()?'lot':isDiceTool(activeToolId())?'dice':'card']}
function captureSnapshot(name,adapter=activeReadingAdapter()){
 const id='s_'+Date.now()+'_'+Math.random().toString(36).slice(2,7);
 return TabulaToolReadings.capture({adapter,id,name:name||freshName(),records:snapshots,validate:validateReading,persist:()=>storeSnapshots(false),status:setStatus,onFailure:readingSaveFailure});
}
function saveSnapshotModal(){if(!activeReadingAdapter().ready('dialog'))return;modal('<h2>占例を保存</h2><p class="note">現在の配置を固定して記録します。続けて占いをしても上書きされません。</p><label class="field">記録名（省略すると日時）<input id="snapshotName" maxlength="100" placeholder="'+freshName()+'"></label><div class="row"><button type="button" id="snapCancel">キャンセル</button><button type="button" id="snapConfirm" class="primary">占例を保存</button></div>');$('snapCancel').onclick=closeModal;$('snapConfirm').onclick=()=>{if(captureSnapshot($('snapshotName').value.trim()))closeModal()}}
function saveAndAgain(){const adapter=activeReadingAdapter();return TabulaToolReadings.saveAndRestart(()=>captureSnapshot('',adapter),adapter)}
const snapshotSummary=TabulaUiFormat.snapshotSummary;
const snapshotFace=(v,p)=>v.combinedCardNames?.[p.instanceId]??v.cardNames?.[p.originalIndex]??TabulaUiFormat.snapshotFace(p,cards);
function snapshotPanel(v){
 if(!v)return '<p class="note">記録を選択してください。</p>';
 if(v.kind==='dice')return diceSnapshotPanel(v);
 if(v.kind==='lot'){
  const l=v.lot,s=l.state,opened=new Set(l.opened),positions=new Map(s.positions.map(p=>[p.id,p])),members=new Set(s.bundles.flatMap(b=>b.items));
  const pieces=[...s.drawn.filter(id=>!members.has(id)).map(id=>({id,...positions.get(id)})),...s.bundles.map(b=>({id:b.items[0],x:b.x,y:b.y,angle:b.angle,count:b.items.length}))].map((p,i)=>{
   const item=s.set.items.find(i=>i.id===p.id),isOpen=opened.has(p.id),long=isOpen&&!!(item.translation||item.interpretation);
   const face=isOpen?TabulaUiFormat.lotResultFace(s.set,item):'未開封';
   return '<div class="snapshot-card snapshot-lot '+(long?'snapshot-lot-long':isOpen?'':'snapshot-lot-sealed')+'" title="'+escapeHTML((p.count?'束 '+p.count+'枚 · ':'')+face)+'" style="left:'+Number(p.x??50)+'%;top:'+Number(p.y??50)+'%;transform:translate(-50%,-50%) rotate('+Number(p.angle||0)+'deg);z-index:'+(i+5)+'"><span>'+escapeHTML(face)+'</span></div>';
  }).join('');
  return '<div class="snapshot-board" style="--record-cloth:'+escapeHTML(colors[v.settings?.color]?.[1]||'#171719')+'">'+pieces+'</div><div class="snapshot-details">'+s.drawn.map((id,i)=>{const item=s.set.items.find(x=>x.id===id);return '<div class="snapshot-row"><b>'+TabulaUiFormat.lotPositionLabel(i)+'</b><span>'+escapeHTML(opened.has(id)?[item.number,item.name,item.fortune,item.body].filter(x=>x!=null).join('　'):'未開封')+'</span></div>'}).join('')+'</div>';
 }
 const ordered=v.placed.map((p,i)=>({...p,originalIndex:i}));
 const piles=(Array.isArray(v.tablePiles)?v.tablePiles:[]).filter(p=>p&&Array.isArray(p.cards)&&p.cards.length);
 const cloth=colors[Number.isInteger(v.settings?.color)?v.settings.color:0]?.[1]||'#171719';
 const altar=v.settings?.altar?'<div class="record-altar">'+(v.settings.candles||[{x:8,y:25,color:'#d8b977',lit:true},{x:92,y:25,color:'#d8b977',lit:true}]).map((c,i)=>'<div style="position:absolute;left:'+Number(c.x)+'%;top:'+Number(c.y)+'%;width:12%;aspect-ratio:120/210;transform:translate(-50%,-94%)">'+candleArtwork(c,i)+'</div>').join('')+'</div>':'';
 const pieces=ordered.map((p,i)=>{
  const face=p.faceUp?snapshotFace(v,p):'裏向き',cross=v.spread==='celtic'&&p.slot===1&&p.faceUp;
  const angle=(cross?80:Number(p.angle||0))+(p.reversed&&p.faceUp?180:0);
  const y=Number(p.y||0)+(cross?38/70*9:0);
  return `<div class="snapshot-card" title="${escapeHTML(face)}" style="left:${Number(p.x)}%;top:${y}%;transform:translate(-50%,-50%) rotate(${angle}deg);z-index:${i+5}"><span style="transform:rotate(${p.reversed&&p.faceUp?180:0}deg)">${p.faceUp?escapeHTML(face):'✦'}</span></div>`;
 }).join('')+piles.map((pile,i)=>{
  const top=pile.cards[0],face=top.faceUp?snapshotFace(v,top):'裏向き';
  return `<div class="snapshot-card" title="${escapeHTML('束 '+pile.cards.length+'枚 · '+face)}" style="left:${Number(pile.x)}%;top:${Number(pile.y)}%;transform:translate(-50%,-50%) rotate(${Number(pile.angle)||0}deg);z-index:${ordered.length+i+5}"><span style="transform:rotate(${top.reversed&&top.faceUp?180:0}deg)">${top.faceUp?escapeHTML(face):'✦'}</span></div>`;
 }).join('');
 const rows=ordered.map((p,i)=>{let pos=p.slot!=null?v.slots?.[p.slot]:null;return `<div class="snapshot-row"><b>${pos?`${p.slot+1}. ${escapeHTML(pos.name)}`:`補助 ${i+1}`}</b><span>${p.faceUp?escapeHTML(snapshotFace(v,p)):'裏向き'}${p.reversed?'（逆）':''}</span></div>`}).join('')
  +piles.flatMap(pile=>pile.cards.map((card,index)=>{
   const label=Number.isInteger(pile.slot)&&v.slots?.[pile.slot]
    ?(pile.slot+1)+'. '+v.slots[pile.slot].name:'束 '+pile.id;
   const face=card.faceUp?snapshotFace(v,card):'裏向き';
   return `<div class="snapshot-row"><b>${escapeHTML(label)} · ${index+1}/${pile.cards.length}</b><span>${escapeHTML(face)}${card.reversed?'（逆）':''}</span></div>`;
  })).join('');
 return `<div class="snapshot-board" style="--record-cloth:${cloth}">${altar}${pieces}</div><div class="snapshot-details">${rows}</div>`;
}
function snapshotStockForTable(v,source){
 const convert=list=>(list||[]).map(({instanceId,sourceDeck,...card})=>source
  ?{...dualClone(card),instanceId:source+':'+card.id,sourceDeck:source}:dualClone({...card,...(instanceId?{instanceId}:{})}));
 return {deck:convert(v.deck),placed:convert(v.placed),removed:convert(v.removed),tablePiles:(v.tablePiles||[]).map(p=>({...dualClone(p),cards:convert(p.cards)})),
  dealCheckpoint:Array.isArray(v.dealCheckpoint)?convert(v.dealCheckpoint):null};
}
function snapshotTableSettings(v){
 const saved=v.settings||{};
 const spread=v.spread||saved.spread;
 return {spread:spread==='free'||Object.hasOwn(presets,spread)?spread:'free',
  ...TabulaClothFigures.normalize(saved.clothFigure,saved.clothFigureSize),
  spreadFigureOverride:{id:spread==='free'||Object.hasOwn(presets,spread)?spread:'free',figure:TabulaClothFigures.normalize(saved.clothFigure,saved.clothFigureSize)}};
}
function restoreIndependentTableSnapshot(v){
 const source=dualSession.activeTable==='table2'?'B':'A',tableId=dualSession.activeTable;
 const stock=snapshotStockForTable(v,source),layout=snapshotTableSettings(v);
 const candidate=dualClone(dualSession);
 const target=candidate.tables[tableId];
 const cardSize=validCardSize(v.settings?.cardSize)?v.settings.cardSize:spreadCardSize(layout.spread);
 Object.assign(target,layout,{color:settings.color,altar:!!settings.altar,candles:dualClone(altarCandles()),placed:stock.placed,removed:stock.removed,dealCheckpoint:stock.dealCheckpoint,
  tablePiles:stock.tablePiles,selected:null,completionShown:false,cutStage:null,cardSize,savedSettings:{...settings,...layout}});
 candidate.piles[source]=stock.deck;
 try{TabulaMultiWorkspace.validate(candidate)}
 catch(e){alert('復元前の確認に失敗しました。卓は変更していません：'+e.message);return}
 if(!confirm('記録「'+v.name+'」を、使用中のデッキで「'+target.name+'」へ復元しますか？'))return;
 dualSession=candidate;dualRestoreView();const persisted=dualSave();closeModal();
 setStatus(persisted?'「'+v.name+'」を「'+target.name+'」に復元しました。':'卓には復元しましたが、自動保存に失敗しました。');
 window.scrollTo({top:0,behavior:'instant'});
}
function restoreSnapshot(v){
 if(!v||dualBusy())return;
 return TabulaToolReadings.restore(v,readingAdapters);
}
function restoreLotSnapshot(v){if(dualSession){alert('籤の占例は通常卓で復元してください。');return}if(!confirm('記録「'+v.name+'」を復元しますか？'))return;if(!window.TabulaLotWorkspace?.isActive()&&!window.TabulaTableTools.switchTool('lot:draw'))return;const result=window.TabulaLotWorkspace.restoreReading(v.lot);if(result){closeModal();setStatus(result.persisted?'籤の占例を復元しました。':'卓には復元しましたが、自動保存に失敗しました。')}return}
function restoreDiceSnapshot(v){
  if(dualSession&&!isIndependentTables()){alert('ダイス占例はメイン卓か独立追加卓に復元してください。');return}
  const target='dice:'+v.dice.mode;
  if(activeToolId()===target&&window.TabulaDiceTable?.busy?.()){setStatus('ダイスの投擲が終わってから復元してください。');return}
  if(!confirm('記録「'+v.name+'」をこの卓へ復元しますか？ 現在の配札・出目は置き換わります。'))return;
  if(activeToolId()!==target&&!window.TabulaTableTools?.switchTool(target))return;
  settings.castingId=v.settings?.castingId;
  settings.castingFigure=TabulaClothFigures.normalize(v.settings?.castingFigure?.clothFigure??v.settings?.clothFigure,v.settings?.castingFigure?.clothFigureSize??v.settings?.clothFigureSize);
  const settingsSaved=saveLocal();
  const diceSaved=window.TabulaTableTools?.saveDice(dualClone(v.dice));
  notifyTool();closeModal();setStatus(settingsSaved&&diceSaved?'「'+v.name+'」のダイス占例を復元しました。':'卓には復元しましたが、自動保存に失敗しました。');
  window.scrollTo({top:0,behavior:'instant'});return;
}
function restoreCombinedReading(v){
 const registry=liveCombinedRegistry(),M=TabulaSharedTable;
 if(!sharedSurfaceEnabled()||dualSession||spreadWorkbench||storageOperationBusy()||drag||openingBusy||shuffleBusy||workspaceRestoreFailed||TabulaObjectView.windowHost().any()){alert('通常卓で操作が終了してから復元してください。');return}
 if(isDiceTool(activeToolId())||transientLotTool){alert('カードを操作対象にするか、空の卓で復元してください。');return}
 let w;try{w=validateCardWorkspaceCatalogue(M.combinedReadingWorkspace(v));const layout=snapshotTableSettings(v);w.settings={...w.settings,spread:layout.spread,spreadFigureOverride:layout.spreadFigureOverride};}catch(e){alert('結合デッキの占例を復元できません：'+e.message);return}
 if(!registry||!M.sameCombinedInventory(registry,v.combined)){
  if(!confirm('記録「'+v.name+'」の結合デッキを新たに卓へ追加しますか？ 現在の占具は維持されます。'))return;
  const wasPresent=liveCardPresent;
  try{
   const id='mix-'+TabulaContentIdentity.uuid(),mapping=new Map();
   w.combined.id=id;w.settings.deckId='combined:'+id;
   for(const source of w.combined.sources){
    source.id='card-'+TabulaContentIdentity.uuid();
    for(const c of source.instances){
     const instanceId=JSON.stringify([source.id,c.originalInstanceId]);
     mapping.set(c.instanceId,{instanceId,sourceDeck:source.id});c.instanceId=instanceId;
    }
   }
   for(const c of [...w.state.deck,...w.state.placed,...(w.state.removed||[]),...(w.state.tablePiles||[]).flatMap(p=>p.cards),...(w.state.dealCheckpoint||[])])Object.assign(c,mapping.get(c.instanceId));
   if(wasPresent)w.settings.deckPosition=newSharedStockPosition(zoom);
   w=validateCardWorkspaceCatalogue(M.cardWorkspace(w));
   const inventory=wasPresent?currentCardInventory():parkedCardTools;
   const next=M.add(inventory,{id,kind:'card',definitionId:w.settings.deckId,state:w});
   liveCardPresent=true;
   if(!applyCardComposition(next)){liveCardPresent=wasPresent;sync();render();notifyTool();return}
   closeModal();setStatus('「'+v.name+'」の結合デッキを卓へ追加しました。');
  }catch(e){liveCardPresent=wasPresent;alert('結合デッキの占例を復元できません：'+e.message)}
  return;
 }
 if(!confirm('記録「'+v.name+'」を使用中の結合デッキへ復元しますか？ 他の占具は維持されます。'))return;
 const before={settings,state,customIds,inventory:parkedCardTools,zoom,order:sharedObjectOrder.slice(),spread:lastRenderedSpread};
 try{
  const restored=M.restoreCardWorkspace(w,settings);
  parkedCardTools=M.update(parkedCardTools,liveCardInstanceId,w);
  settings=restored.settings;state=restored.state;customIds=restored.customIds;
  lastRenderedSpread=settings.spread;
  if(!sharedScaleLocked())setCardSize(validCardSize(w.zoom)?w.zoom:spreadCardSize(settings.spread),false);
  sync();render();
  if(!saveLocal())throw Error('保存できませんでした');
  clearTableUndo();closeModal();setStatus('「'+v.name+'」を結合デッキへ復元しました。');
 }catch(e){
  settings=before.settings;state=before.state;customIds=before.customIds;parkedCardTools=before.inventory;sharedObjectOrder=before.order;lastRenderedSpread=before.spread;setCardSize(before.zoom,false);sync();render();setStatus('占例を復元できませんでした：'+e.message);
 }
}
function restoreCardSnapshot(v){
 if(v.combined)return restoreCombinedReading(v);
 if(liveCombinedRegistry()){alert('通常デッキの占例は、対応する通常デッキへ切り替えてから復元してください。');return}
 if(isDiceTool(activeToolId())){alert('カード占例はカードを使用する卓に切り替えてから復元してください。');return}
 if((dualSession&&!isIndependentTables())||(v.multiTableReading&&!v.independentTable)){
  alert('共有卓・ダブルデッキモードの占例は記録一覧で閲覧できます。卓への直接復元には対応していません。');return;
 }
 if(!TabulaStorage.matchesDeck(v,selectedCards())){
  alert('使用中のデッキではこの占例を復元できません。記録時と同じ札構成のデッキを選択してください。');return;
 }
 if(isIndependentTables()){restoreIndependentTableSnapshot(v);return}
 if(!confirm('記録「'+v.name+'」を、使用中のデッキでメイン卓へ復元しますか？'))return;
 clearTableUndo();
 const layout=snapshotTableSettings(v);
 Object.assign(settings,layout);
 state=TabulaPhysicalIdentity.ensureSingle({...snapshotStockForTable(v,null),cutStage:null,selected:null,completionShown:false});
 if(!sharedScaleLocked())setCardSize(validCardSize(v.settings?.cardSize)?v.settings.cardSize:spreadCardSize(settings.spread));
 sync();render();const persisted=saveLocal();closeModal();
 setStatus(persisted?'「'+v.name+'」を復元しました。':'卓には復元しましたが、自動保存に失敗しました。');
 window.scrollTo({top:0,behavior:'instant'});
}

function registerSpreadFromReading(v){
 if(!v)return;
 if(v.kind==='dice'||v.kind==='lot'){setStatus('この占例にはカードのスプレッド登録を使用できません。');return}
 if(spreadLibrary.length>=TabulaSpreadStore.MAX_LIBRARY){alert('スプレッド手帖には'+TabulaSpreadStore.MAX_LIBRARY+'件まで登録できます。');return}
 const suggested=String(v.name||'読み込んだ占例').slice(0,80)+' のスプレッド';
 const entered=prompt('この占例の配置をスプレッド手帖に登録します。登録名を入力してください。',suggested);
 if(entered===null)return;
 const base=entered.trim().slice(0,100);
 if(!base){alert('スプレッド名を入力してください。');return}
 let name=base,number=2;
 while(spreadLibrary.some(p=>p.name===name)){
  const suffix='（'+number+++'）';
  name=base.slice(0,100-suffix.length)+suffix;
 }
 let item;
 try{
  item=TabulaSpreadStore.fromReading(v,newLocalSpreadId(),name);
  if(confirm('占例の図柄設定もスプレッドに含めますか？'))item.figure=TabulaClothFigures.normalize(v.settings?.clothFigure,v.settings?.clothFigureSize);
 }catch(e){alert('スプレッドを登録できません：'+e.message);return}
 spreadLibrary.push(item);
 try{storeSpreadLibrary()}catch(e){
  spreadLibrary.pop();refreshCustomPresets();
  alert('スプレッドを保存できませんでした。保存容量を確認してください。');return;
 }
 closeModal();openSpreadArchive();
 setStatus('占例からスプレッド「'+name+'」を登録しました。');
}
function compareModal(){
 if(!snapshots.length){modal('<h2>記録一覧</h2><p>保存した占い結果はまだありません。</p>');return}
 const checked=new Set();
 let rows=snapshots.map(v=>`<div class="history-row"><label class="choice" title="書き出す占例を選択"><input type="checkbox" data-reading-check="${escapeHTML(v.id)}" aria-label="${escapeHTML(v.name)}を選択"></label><div><b>${escapeHTML(v.name)}</b><div class="mini">${escapeHTML(snapshotSummary(v))} · ${new Date(v.time).toLocaleString('ja-JP')}</div></div><button type="button" data-export="${v.id}">書き出す</button>${v.kind==='dice'||v.kind==='lot'?'':'<button type="button" data-register-spread="'+v.id+'">スプレッド登録</button>'}<button type="button" data-rename="${v.id}">名称変更</button><button type="button" data-delete="${v.id}">削除</button></div>`).join('');
 let options=snapshots.map(v=>`<option value="${v.id}">${escapeHTML(v.name)}</option>`).join('');
 modal(`<h2>占例の記録一覧</h2><p class="note">まず1件を大きく表示します。比較を有効にすると2件を横に並べます。</p><div class="records-toolbar"><label class="choice"><input type="checkbox" id="compareEnabled"> 2件を比較する</label><span class="mini" id="compareHint">保存した記録を単独表示中</span></div><div class="record-viewport"><div class="snapshot-compare" id="snapshotCompare"><div class="record-a"><label class="field">表示する記録<select id="compareA">${options}</select></label><div id="snapViewA"></div><div class="record-restore"><button type="button" class="primary" id="restoreA">卓に復元</button><button type="button" id="exportA">書き出す</button><button type="button" id="registerSpreadA">スプレッド登録</button></div></div><div class="record-b"><label class="field">比較する記録<select id="compareB">${options}</select></label><div id="snapViewB"></div><div class="record-restore"><button type="button" class="primary" id="restoreB">卓に復元</button></div></div></div></div><h3>保存済みの占例（${snapshots.length}件）</h3><div class="reading-batch-actions"><button type="button" id="readingSelectAll">全件選択</button><button type="button" id="readingSelectNone">選択解除</button><button type="button" id="readingExportSelected">選択分を書き出し</button><button type="button" id="readingExportAll">全件書き出し</button><button type="button" id="readingImportBatch">追加読み込み</button></div><div id="readingSelectedCount" class="reading-batch-status" role="status">0件選択中</div><div>${rows}</div>`);
 $('modalBg').classList.add('records-active');
 const selectionCount=()=>{$('readingSelectedCount').textContent=checked.size+'件選択中';$('readingExportSelected').disabled=!checked.size;};
 document.querySelectorAll('[data-reading-check]').forEach(input=>input.onchange=()=>{if(input.checked)checked.add(input.dataset.readingCheck);else checked.delete(input.dataset.readingCheck);selectionCount()});
 $('readingSelectAll').onclick=()=>{document.querySelectorAll('[data-reading-check]').forEach(input=>{input.checked=true;checked.add(input.dataset.readingCheck)});selectionCount()};
 $('readingSelectNone').onclick=()=>{document.querySelectorAll('[data-reading-check]').forEach(input=>input.checked=false);checked.clear();selectionCount()};
 $('readingExportSelected').onclick=()=>exportReadings(snapshots.filter(v=>checked.has(v.id)));
 $('readingExportAll').onclick=()=>exportReadings(snapshots);
 $('readingImportBatch').onclick=()=>$('externalFile').click();
 selectionCount();
 $('compareB').selectedIndex=Math.min(1,snapshots.length-1);
 const repaint=()=>{
  let a=snapshots.find(s=>s.id===$('compareA').value),b=snapshots.find(s=>s.id===$('compareB').value);
  let comparing=$('compareEnabled').checked;
  $('snapshotCompare').classList.toggle('is-comparing',comparing);
  $('compareHint').textContent=comparing?'左・右の復元ボタンで対象を選べます':'保存した記録を単独表示中';$('restoreA').textContent=comparing?'左を復元':'卓に復元';
  $('registerSpreadA').hidden=a?.kind==='dice'||a?.kind==='lot';
  $('snapViewA').innerHTML=snapshotPanel(a);
  $('snapViewB').innerHTML=comparing?snapshotPanel(b):'';
 };
 $('registerSpreadA').onclick=()=>registerSpreadFromReading(snapshots.find(v=>v.id===$('compareA').value));$('exportA').onclick=()=>exportOne(snapshots.find(v=>v.id===$('compareA').value));$('restoreA').onclick=()=>restoreSnapshot(snapshots.find(v=>v.id===$('compareA').value));$('restoreB').onclick=()=>restoreSnapshot(snapshots.find(v=>v.id===$('compareB').value));$('compareA').onchange=repaint;$('compareB').onchange=repaint;$('compareEnabled').onchange=repaint;repaint();
 document.querySelectorAll('[data-export]').forEach(b=>b.onclick=()=>exportOne(snapshots.find(x=>x.id===b.dataset.export)));document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{if(!confirm('この結果を削除しますか？'))return;const previous=snapshots;snapshots=snapshots.filter(x=>x.id!==b.dataset.delete);if(!storeSnapshots()){snapshots=previous;return}compareModal()});
 document.querySelectorAll('[data-register-spread]').forEach(b=>b.onclick=()=>registerSpreadFromReading(snapshots.find(x=>x.id===b.dataset.registerSpread)));
 document.querySelectorAll('[data-rename]').forEach(b=>b.onclick=()=>{let v=snapshots.find(x=>x.id===b.dataset.rename);if(!v)return;const name=prompt('記録の名前',v.name);if(name===null)return;const previous=v.name;v.name=name.trim().slice(0,100)||v.name;if(!storeSnapshots()){v.name=previous;return}compareModal()});
}
function resetDeviceViewPreferences(){
 mobileTableCamera={scale:1,x:0,y:0};tableCamera={...mobileTableCamera};
 desktopTableView='full';desktopTablePan={x:0,y:0};desktopZoomStep=1;
 let persisted=true;
 try{
  for(const key of [TABLE_CAMERA_KEY,'tabula_desktop_table_pan_v1','tabula_desktop_table_view_v1','tabula_desktop_zoom_step_v1'])localStorage.removeItem(key);
 }catch(e){persisted=false}
 document.querySelectorAll('.shell>aside .section').forEach((section,i)=>{
  section.classList.add('is-collapsed');section.querySelector('.section-toggle')?.setAttribute('aria-expanded','false');
  try{localStorage.removeItem('tabula_sortium_section_'+i)}catch(e){persisted=false}
 });
 applyDesktopTableView();applyTableCamera();
 return persisted;
}
function resetSettingsAction(){
 if(storageOperationBusy()){setStatus('操作が完了してから設定を初期化してください。');return}
 if(!confirm('クロスや操作の設定を初期値に戻しますか？ 使用中の占具・配置・占例・登録した手順は残ります。'))return;
 const {deckId,pool,cardDesign,spread,castingId,castingFigure,spreadDealOrders}=settings;
 settings=createDefaultSettings({deckId,pool,cardDesign,spread,castingId,castingFigure,spreadDealOrders});applyToolAltarVisibility(activeToolId());
 resetFramesForSpread();recipeId='single';labelMode='card';
 try{localStorage.setItem('tabula_label_mode','card')}catch(e){}
 resetLabelCyclePreferences();syncRecipes();
 setCardSize(spreadCardSize(settings.spread));sync();render();notifyTool();
 const lotSaved=window.TabulaLotWorkspace?.resetPreferences?.()??true;
 const diceSaved=!isDiceTool(activeToolId())||window.TabulaDiceTable?.resetPreferences?.()===true;
 const viewSaved=resetDeviceViewPreferences();
 const persisted=saveLocal()&&lotSaved&&diceSaved&&viewSaved;
 setStatus(persisted?'設定を初期化しました。配札と記録は残ります。':'設定を初期化しましたが、自動保存に失敗しました。');
}
function resetEverythingAction(){
 if(dualSession){alert('全データの初期化は一組モードに戻してから実行してください。');return}
 if(storageOperationBusy()){setStatus('操作が完了してから初期化してください。');return}
 if(!confirm('現在の卓、占例、自作占具、占法、編集した解説、すべての設定を削除します。必要なデータは先にバックアップしてください。続けますか？'))return;
 if(!confirm('この操作は取り消せません。本当にすべて初期化しますか？'))return;
 try{
  const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(key=>key&&/^tabula[_-]/i.test(key));
  writeRestoredStorage(new Map(keys.map(key=>[key,null])));
 }catch(e){alert('初期化に失敗しました。'+e.message);return}
 resettingAllData=true;
 location.reload();
}
function modal(html){$('modalBg').classList.remove('records-active','card-viewer-active','tarot-deck-editor-active','playing-deck-editor-active');$('modalContent').innerHTML=html;$('modalBg').classList.add('open')}function cutModal(quick=false,workflowOptions=null){
 if(!workflowOptions&&spreadDealPreparing){setStatus('ディール手順の実行中はカット操作を変更できません。');return}
 if(!workflowOptions&&Number(settings.cutCount)===0){setStatus('カットは「なし」に設定されています。');return}
 if(state.deck.length<2){setStatus('カットには2枚以上必要です。');workflowOptions?.onComplete?.(false);return}
 if(document.getElementById('physicalCutOverlay')){workflowOptions?.onComplete?.(false);return}
 const count=Math.max(2,Math.min(Number(workflowOptions?.count??settings.cutCount)||3,8,state.deck.length));
 const lengths=TabulaShuffle.cutLengths(state.deck.length,count),sequence=[];
 const surface=$('surface'),overlay=document.createElement('div');
 overlay.id='physicalCutOverlay';
 overlay.style.cssText='position:absolute;inset:0;z-index:5000;pointer-events:none;overflow:hidden;';
 surface.append(overlay);
 // The physical cut piles replace the original stock until they are restacked.
 const originalDeckVisibility=$('deck').style.visibility;
 $('deck').style.visibility='hidden';
 surface.classList.add('cut-in-progress');
 updateStandaloneAvailability();
 const cutStyle=document.createElement('style');
 cutStyle.textContent='.cut-in-progress .slot,.cut-in-progress .zone-label,.cut-in-progress .slot-num{visibility:hidden!important}';
 overlay.append(cutStyle);
 const m=physicalCardDimensions(metrics(),appearanceForPile(dualSession?.activePile)),width=surface.clientWidth,height=surface.clientHeight;
 const cardW=Math.min(m.w,Math.max(30,(width-28)/(count+1.4))),cardH=cardW*(m.h/m.w);
 const center={x:width*.5-cardW*.5,y:height*.64-cardH*.5};
 const span=Math.min(width*.77,cardW*(count-1)*1.32);
 const positions=lengths.map((_,i)=>({x:width*.5-cardW*.5+(i-(count-1)/2)*(span/Math.max(1,count-1)),y:height*.50-cardH*.5}));
 const piles=[];
 function makeStack(i){
  const el=document.createElement('button');el.type='button';el.setAttribute('aria-label','束 '+String.fromCharCode(65+i)+'、'+lengths[i]+'枚');
  el.style.cssText='position:absolute;pointer-events:auto;cursor:pointer;border:0;background:transparent;padding:0;width:'+cardW+'px;height:'+(cardH+12)+'px;left:'+positions[i].x+'px;top:'+positions[i].y+'px;touch-action:manipulation;';
  const pileStart=lengths.slice(0,i).reduce((sum,n)=>sum+n,0);
  for(let j=0;j<Math.min(5,lengths[i]);j++){
   const card=document.createElement('span');card.className='face back';
   const sample=state.deck[pileStart+Math.min(lengths[i]-1,j)];
   if(dualSession)card.dataset.backTone=dualBackTone(sample?.sourceDeck||dualSession.activePile);
   card.dataset.appearance=appearanceForCard(sample);
   if(card.dataset.appearance==='worn')card.dataset.wearVariant=wearVariant(sample);
   card.style.cssText='position:absolute;display:block;box-sizing:border-box;width:'+cardW+'px;height:'+cardH+'px;left:0;top:'+(8-j*2)+'px;border-radius:4px;box-shadow:1px 2px 3px #0009;';
   physicalBackPresentation(card,sample);
   el.append(card);
  }
  const label=document.createElement('span');label.textContent=String.fromCharCode(65+i);
  label.style.cssText='position:absolute;left:0;right:0;top:'+(cardH+14)+'px;color:#ead6aa;text-align:center;font:12px sans-serif;text-shadow:0 1px 3px #000;';
  el.append(label);overlay.append(el);piles.push(el);
  el.onclick=()=>choose(i);
 }
 lengths.forEach((_,i)=>makeStack(i));
 const note=document.createElement('div');note.textContent='積み直す順に束を選ぶ';
 note.style.cssText='position:absolute;left:0;right:0;top:12%;text-align:center;color:#ead6aa;font:13px sans-serif;text-shadow:0 1px 4px #000;pointer-events:none;';
 overlay.append(note);
 let busy=false;
 async function choose(i){
  if(busy||sequence.includes(i))return;
  const el=piles[i];
  sequence.push(i);
  // Selection is silent and stationary: only the chosen pile becomes subdued.
  el.style.pointerEvents='none';
  el.style.filter='brightness(.38) saturate(.55)';
  el.style.transition='filter 200ms ease';
  note.textContent=sequence.map(n=>String.fromCharCode(65+n)).join(' → ');
  if(sequence.length!==count)return;
  busy=true;
  note.textContent='カットを完成しています…';
  await new Promise(resolve=>setTimeout(resolve,280));
  // All piles converge together. Their final stacking depth follows the chosen order:
  // the first selected pile is uppermost, the last selected pile is lowest.
  const animations=sequence.map((pileIndex,order)=>{
   const node=piles[pileIndex],from=positions[pileIndex];
   const dx=center.x-from.x+order*2,dy=center.y-from.y+order*4;
   node.style.zIndex=String(100+count-order);
   const animation=node.animate([
    {transform:'translate(0px,0px) scale(1)',filter:'brightness(.38) saturate(.55)'},
    {offset:.24,transform:'translate(0px,-9px) scale(1.015)',filter:'brightness(.72) saturate(.85)'},
    {transform:'translate('+dx+'px,'+dy+'px) scale(1)',filter:'brightness(1) saturate(1)'}
   ],{duration:720,delay:order*55,easing:'cubic-bezier(.24,.65,.25,1)',fill:'forwards'});
   return {node,dx,dy,animation};
  });
  await Promise.all(animations.map(({animation})=>animation.finished.catch(()=>{})));
  // Clear the persistent dimming on the actual pile elements, not just on
  // the animation keyframes, so the finished stack visibly brightens.
  // A fill-forwards animation overrides inline filter, so cancel it after
  // transferring the final transform. Then the complete stack is truly bright.
  animations.forEach(({node,dx,dy,animation})=>{
   node.style.transform='translate('+dx+'px,'+dy+'px) scale(1)';
   node.style.transition='none';
   animation.cancel();
   node.style.filter='none';
   node.style.opacity='1';
  });
  state.deck=TabulaShuffle.restack(state.deck,lengths,sequence);
  overlay.remove();surface.classList.remove('cut-in-progress');$('deck').style.visibility=originalDeckVisibility;render();updateStandaloneAvailability();for(const id of ['quickDeal','quickOpen','quickRevealAll']){const button=$(id);if(button)button.disabled=false;}updateStandaloneAvailability();saveLocal();play('shuffle');
  setStatus(count+'分割カット：'+sequence.map(n=>String.fromCharCode(65+n)).join(' → ')+' の順に積み直しました。');workflowOptions?.onComplete?.(true);
 }
}
// Resolve existing deck definitions without switching the active table or creating a second editable set.
TabulaInstrumentData.registerCatalogue('deck',()=>[...$('deckLibrarySelect').options].filter(o=>!isLotStockId(o.value)).map(option=>{
 const id=option.value,blueprint=blueprintFor(id),registered=deckLibrary.find(d=>d.id===id);
 const list=cardsForPool(id,'all',[],blueprint);
 return {id,name:blueprint?.name||registered?.name||(id==='builtin'?'TABULA TAROT':option.text),presentation:'card',extraction:TabulaInstrumentData.extractionMethods('card',blueprint||registered||{}),...TabulaInstrumentData.setMetadata(blueprint||registered||{}),description:deckIntroText(id),items:list.map(c=>{
  const named=blueprint?c:{...c,name:registered?.names?.[c.id]||TabulaDeckStore.translatedName(c,registered?.language||'original'),number:c.group==='major'&&registered&&Object.hasOwn(registered.majorNumbers,c.id)?registered.majorNumbers[c.id]:c.number};
  return {id:c.id,...TabulaInstrumentData.cardInfo(named,cardTextRecord(c,id))};
 })};
}));
TabulaInstrumentData.registerCatalogue('instrument',()=>TabulaInstrumentStore.allSets(localStorage).filter(v=>v.type==='lot'||v.type==='rune').map(v=>({id:TabulaContentIdentity.key(v.identity),name:v.name,presentation:v.type,extraction:TabulaInstrumentData.extractionMethods(v.type,v),identity:v.identity,items:v.items,...TabulaInstrumentData.setMetadata(v),vessel:v.vessel})));
let deckEditorFromManager=false;
const instrumentWorkbench=TabulaInstrumentWorkbench.mount({open:modal,close:()=>closeModal(true),creator:currentCreator,download:downloadJSON,status:setStatus,protectDefinition:(id)=>{if(dualSession){alert('追加卓・ダブルデッキを終了してから占具の定義を変更してください。');return false}if(cardDefinitionOnTable(id)){alert('卓上で使用中のデッキです。結合元の場合は分離し、該当デッキを片付けてから編集・削除してください。複製は可能です。');return false}return true},editDeck:(id,copy)=>{deckEditorFromManager=true;openDeckEditor(copy,id)},refreshCatalogue:refreshDeckPicker,deleteDeck:deleteRegisteredDeck,exportDeck:exportInstrumentDeck,importDocument:importInstrumentDocument});
function closeModal(force=false){if(force!==true&&(deckEditorFromManager||$('instCancel')||$('instNewChoices'))){deckEditorFromManager=false;instrumentWorkbench.open();return}deckEditorFromManager=false;$('modalBg').classList.remove('open','records-active','card-viewer-active','tarot-deck-editor-active','playing-deck-editor-active');if(tableDetailFocus){const origin=tableDetailFocus;tableDetailFocus=null;if(origin.isConnected)origin.focus();else $('inspectCards')?.focus();}}let workspaceRestoreFailed=false;
function saveStandaloneWorkspace(config,persistedState){
 if(workspaceRestoreFailed)throw Error('保存データの復元に失敗したため上書きできません。');
 const combined=liveCombinedRegistry();
 if(combined)validateCardWorkspaceCatalogue(TabulaSharedTable.cardWorkspace({settings:config,state:persistedState,customIds,zoom,combined}));
 else TabulaPhysicalIdentity.ensureSingle(persistedState);
 const retained=serializeRetainedCards();
 const order=reconcileSharedObjectOrder();
 localStorage.setItem(KEY,JSON.stringify({schemaVersion:STORAGE_SCHEMA_VERSION,settings:config,state:persistedState,customIds,recipes,recipeId,sharedObjectOrder:order,...(retained?{retainedCards:retained}:{})}));
}
function saveLocal(){
 if(workspaceRestoreFailed){setStatus('保存データの復元に失敗したため上書きしません。新しい占いを始めるかバックアップを読み込んでください。');return false}
 rememberAltarVisibility(activeToolId());
 if(dualSession)return dualSave();
 try{settings.cardSize=zoom;saveStandaloneWorkspace(settings,spreadWorkbench?.savedSession||state);return true}
 catch(e){setStatus('このブラウザでは保存できません。');return false}
}function restoreLocal(){try{const raw=localStorage.getItem(KEY);if(!raw){setStatus('保存された状態はありません。');return}const data=JSON.parse(raw);if(!TabulaStorage.supportsSchema(data.schemaVersion))throw Error('Unsupported workspace schema version');
 const restoredState={completionShown:false,...(data.state||{})};
 if(!data.retainedCards?.liveCombined)TabulaPhysicalIdentity.ensureSingle(restoredState);
 if(!TabulaStorage.validateReading(restoredState))throw Error('Invalid workspace state');
 restoreRetainedCards(data.retainedCards,{settings:data.settings,state:restoredState,customIds:data.customIds||[],zoom:data.settings?.cardSize||1});
 sharedObjectOrder=readSharedObjectOrder(data.sharedObjectOrder);
 settings={...settings,...(data.settings||{}),...TabulaClothFigures.normalize(data.settings?.clothFigure,data.settings?.clothFigureSize)};
 settings.altarVisibilityByTool=normalizeAltarVisibility(data.settings?.altarVisibilityByTool);
 if(data.environmentStart||(!Object.hasOwn(settings.altarVisibilityByTool,'card')&&altarToolKind(activeToolId())==='card'))rememberAltarVisibility(activeToolId());
 applyToolAltarVisibility(activeToolId(),settings);
 if(!settings.deckBackColors||typeof settings.deckBackColors!=='object'){
  // Legacy versions shared the active back tone across decks. Do not let
  // LENORMAND's green contaminate the restored TAROT default.
  settings.deckBackColors={builtin:settings.deckId==='builtin'&&settings.cardBackColor!=='green'&&Object.hasOwn(TABULA_BACK_PALETTE,settings.cardBackColor)?settings.cardBackColor:'sepia',[BUILTIN_LENORMAND.id]:'green'};
  if(settings.deckId==='builtin')settings.cardBackColor=settings.deckBackColors.builtin;
 }
 if(!liveCombinedRegistry()&&!catalogueFor(settings.deckId)){settings.deckId='builtin';settings.pool='all';settings.cardDesign='standard';customIds=cards.map(c=>c.id);sync();initialize();setStatus('標準デッキに切り替えました。');return}if(!data.environmentStart){settings.dealSkipFirst=0;settings.dealSkipSchedule='';}if(!settings.spreadDealOrders||typeof settings.spreadDealOrders!=='object')settings.spreadDealOrders={};workspaceRestoreFailed=false;state=restoredState;initializePresetFrames(state,settings.spread);customIds=data.customIds||customIds;if(Array.isArray(data.recipes)&&data.recipes.length){recipes=[recipes[0],...data.recipes.filter(r=>r.id!=='single'&&Array.isArray(r.steps))];const single=data.recipes.find(r=>r.id==='single');if(single&&Array.isArray(single.steps)&&single.steps.length)recipes[0]={...single,name:'単独シャッフル'};}recipeId=recipes.some(r=>r.id===data.recipeId)?data.recipeId:'single';setCardSize((data.environmentStart||sharedScaleLocked())&&validCardSize(data.settings?.cardSize)?data.settings.cardSize:settings.spread==='grandStar'?spreadCardSize('grandStar'):((!state.deck.length||state.placed.length||(state.tablePiles||[]).some(pile=>pile.cards.length))?(validCardSize(data.settings?.cardSize)?data.settings.cardSize:zoom):spreadCardSize(settings.spread)));syncRecipes();sync();render();setStatus('保存した卓を復元しました。')}catch(e){workspaceRestoreFailed=true;setStatus(String(e?.message||'').includes('duplicate')?'保存データ内でカードのIDが重複しています。復元できません。':'保存データの復元に失敗しました。')}}function updateDealRuleSummary(){const n=Number(settings.dealSkipFirst)||0,s=(settings.dealSkipSchedule||'').trim(),el=$('dealRuleSummary');if(!el)return;el.textContent=(n||s)?[n?`最初に${n}枚`:null,s?'途中除外あり':null].filter(Boolean).join(' / '):'設定なし'}
function updateStandaloneAvailability(){const cutting=!!document.getElementById('physicalCutOverlay');const noWash=settings.quickWashDirection==='none',noCut=Number(settings.cutCount)===0;const w=$('quickWash'),c=$('quickCut');if(w){w.disabled=noWash||cutting;w.title=cutting?'カット中はウォッシュできません':noWash?'単独ウォッシュは「なし」に設定されています':'単独ウォッシュを実行'}for(const id of ['quickShuffle']){const button=$(id);if(button)button.disabled=cutting||shuffleBusy}if(c){c.disabled=noCut||cutting;c.title=cutting?'カット中です':noCut?'カットは「なし」に設定されています':'山札をカット'}for(const id of ['quickDeal','quickOpen','quickRevealAll']){const button=$(id);if(button&&cutting)button.disabled=true}}function sync(){if(settings.deckId==='simple'){settings.deckId='builtin';settings.cardDesign='standard'}syncDeckReversals();if(activeBlueprint())settings.cardDesign='simple';else if(activeDeck())settings.cardDesign=activeDeck().faceStyle||'standard';else if(settings.deckId==='builtin')settings.cardDesign='standard';updateAppearanceControls();refreshDeckPicker();$('cardLanguage').value=effectiveCardLanguage();$('tableCardLanguage').value=settings.tableCardLanguage||'linked';$('pipBackground').value=effectivePipBackground();if(['cups','swords','wands','pentacles'].includes(settings.pool)){customIds=cards.filter(c=>c.suit===settings.pool).map(c=>c.id);settings.pool='custom'}$('cardDesign').value=settings.cardDesign==='standard'?'standard':'simple';const poolInput=$('pool');
 const poolOptions=liveCombinedRegistry()?[['all','結合した全カード']]:cardPoolOptions(settings.deckId);
 poolInput.disabled=!!liveCombinedRegistry();
 syncCardPoolOptions(poolInput,poolOptions);
 // Keep the saved pool (including a custom subset) when refreshing the UI.
 if(!poolOptions.some(([id])=>id===settings.pool))settings.pool='all';
 poolInput.value=settings.pool;$('spread').value=settings.spread;syncSpreadShortcut();syncDealOrderField();const initialOrderSelect=$('initialOrder');
 initialOrderSelect.disabled=false;
 const initialChoices=isPlayingBlueprint(activeBlueprint())
  ?[['random','ランダム（標準）'],['ordered','新品NDO'],['suitOrder','スート順（整列）']]
  :[['random','ランダム（標準）'],['ordered','新品（整列）']];
 if(initialOrderSelect.options.length!==initialChoices.length||[...initialOrderSelect.options].some((o,i)=>o.value!==initialChoices[i][0]||o.textContent!==initialChoices[i][1]))
  initialOrderSelect.replaceChildren(...initialChoices.map(([value,label])=>new Option(label,value)));
 if(!initialChoices.some(([value])=>value===settings.initialOrder))settings.initialOrder='ordered';
 initialOrderSelect.value=settings.initialOrder;$('quickWashDirection').value=settings.quickWashDirection||'random';$('quickWashRounds').value=settings.quickWashRounds||1;updateStandaloneAvailability();$('dealSkipFirst').value=Number(settings.dealSkipFirst)||0;$('dealSkipSchedule').value=settings.dealSkipSchedule||'';$('cutCountSetting').value=String(settings.cutCount??3);$('reversals').value=settings.reversals?'both':'upright';$('altarToggle').checked=settings.altar;syncFrameVisibility();$('crossLabelLayer').value=settings.crossLabelLayer==='front'?'front':'behind';syncToolbarSoundButton();$('shuffleMethod').value=settings.shuffleMethod||'overhand';$('visualTheme').value=settings.visualTheme||'classic';$('effectPreset').value=settings.effectPreset||'ritual';$('dealAnimation').value=TabulaDealAnimation.normalize(settings.dealAnimation);applyVisuals();syncRecipes();updateDealRuleSummary();updateStandaloneAvailability()}function applyVisuals(){document.body.dataset.visualTheme=settings.visualTheme||'classic';document.body.dataset.effectPreset=settings.effectPreset||'ritual';const desc={silent:'静かな反転。完成時の追加演出なし。',ritual:'暖かな金色の光。カードが厳かに反転される。',mystic:'青白い光輪。全札が開くと光が広がり、札の縁にかすかに残る。',psychic:'紫の霊光。全札が開くと光が脈打ち、札の縁にかすかに残る。'};if($('effectDescription'))$('effectDescription').textContent=desc[settings.effectPreset]||desc.ritual;updateCompletionAppearance()}function previewSelectedEffect(){
 if(isDiceTool(activeToolId()))window.TabulaDiceTable?.previewFinale();
 else previewVisualEffect(true);
}
let __effectTimer=null;function previewVisualEffect(finale=false){const stage=$('stage');stage.classList.remove('effect-demo','effect-finale');void stage.offsetWidth;stage.classList.add(finale?'effect-finale':'effect-demo');clearTimeout(__effectTimer);__effectTimer=setTimeout(()=>stage.classList.remove('effect-demo','effect-finale'),finale?3800:1900)}function coreTargetCount(){if(settings.spread==='free')return state.placed.length;return getSlots().length}function coreFaceUpCount(){if(settings.spread==='free')return state.placed.filter(p=>p.faceUp).length;return state.placed.filter(p=>p.slot!=null&&p.faceUp).length+(state.tablePiles||[]).filter(p=>Number.isInteger(p.slot)&&p.cards[0]?.faceUp).length}// Four Seasons: foundations are 0,6,7,8; their bottom-to-top sequence
// must be a complete cyclic run in a single suit. Array index zero is top.
const FOUR_SEASONS_FOUNDATIONS=[0,6,7,8];
function fourSeasonsFoundationResult(pile){
 if(!pile||pile.cards.length!==13)return null;
 const cards=pile.cards.map(c=>workingCard(c.id));
 if(cards.some(c=>!c||!c.suit||!Number.isInteger(c.number)||c.number<1||c.number>13))return null;
 const reversed=[...cards].reverse(),suit=reversed[0].suit,base=reversed[0].number;
 if(!reversed.every((c,i)=>c.suit===suit&&c.number===((base+i-1)%13)+1))return null;
 return {suit,base};
}
function fourSeasonsCompleted(){
 if(settings.spread!=='fourSeasons')return [];
 return FOUR_SEASONS_FOUNDATIONS.map(slot=>{
  const pile=(state.tablePiles||[]).find(p=>p.slot===slot);
  return {slot,pile,valid:fourSeasonsFoundationResult(pile)};
 }).filter(v=>v.valid);
}
function fourSeasonsCompleteCount(){const completed=fourSeasonsCompleted();return completed.length===4&&new Set(completed.map(v=>v.valid.base)).size===1&&new Set(completed.map(v=>v.valid.suit)).size===4?4:0}
let fourSeasonsSeen=new Set(),fourSeasonsWholeSeen=false;
function inspectFourSeasonsCompletion(){
 if(settings.spread!=='fourSeasons'){
  fourSeasonsSeen.clear();fourSeasonsWholeSeen=false;return;
 }
 const completed=fourSeasonsCompleted(),now=new Set(completed.map(v=>v.slot));
 const newly=completed.filter(v=>!fourSeasonsSeen.has(v.slot));
 const whole=fourSeasonsCompleteCount()===4;
 fourSeasonsSeen=now;
 if(newly.length){
  const last=newly[newly.length-1];
  const el=$('zone').querySelector('.table-pile[data-pile-id="'+last.pile.id+'"]');
  if(el&&settings.effectPreset!=='silent'){
   el.animate([{filter:'brightness(1)',boxShadow:'0 0 0 transparent'},
    {filter:'brightness(1.5)',boxShadow:'0 0 22px 8px rgba(235,203,119,.85)'},
    {filter:'brightness(1)',boxShadow:'0 0 0 transparent'}],{duration:1800,easing:'ease-in-out'});
  }
 }
 if(whole&&!fourSeasonsWholeSeen&&settings.effectPreset!=='silent'){
  for(const v of completed){
   const el=$('zone').querySelector('.table-pile[data-pile-id="'+v.pile.id+'"]');
   if(el)el.animate([{filter:'brightness(1)'},{filter:'brightness(1.7)'},{filter:'brightness(1)'}],
     {duration:2500,delay:FOUR_SEASONS_FOUNDATIONS.indexOf(v.slot)*300,easing:'ease-in-out'});
  }
  // Draw the four-season circuit only for the full four-foundation finale.
  const zone=$('zone'),ns='http://www.w3.org/2000/svg';
  zone.querySelectorAll('.four-seasons-finale').forEach(el=>el.remove());
  const layer=document.createElementNS(ns,'svg');
  layer.setAttribute('viewBox','0 0 100 100');
  layer.setAttribute('preserveAspectRatio','none');
  layer.setAttribute('class','four-seasons-finale');
  layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5000;overflow:visible';
  const points=FOUR_SEASONS_FOUNDATIONS.map(slot=>getSlots()[slot]);
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length];
   const line=document.createElementNS(ns,'path');
   line.setAttribute('d','M'+a.x+' '+a.y+' L'+b.x+' '+b.y);
   line.setAttribute('fill','none');
   line.setAttribute('stroke','#eacb83');
   line.setAttribute('stroke-width','0.65');
   line.setAttribute('stroke-linecap','round');
   line.setAttribute('pathLength','100');
   line.style.filter='drop-shadow(0 0 4px #ffdc96)';
   layer.append(line);
   line.animate([{strokeDasharray:'0 100',opacity:0},{strokeDasharray:'100 0',opacity:1},{strokeDasharray:'100 0',opacity:0}],
    {duration:2800,delay:i*260,easing:'ease-in-out',fill:'forwards'});
  }
  zone.append(layer);
  // The final full-table radiance follows the closing of all four paths.
  // The last path starts at 780 ms and finishes at 3580 ms.
  setTimeout(()=>{
   if(layer.isConnected&&settings.spread==='fourSeasons'&&fourSeasonsCompleteCount()===4&&settings.effectPreset!=='silent')
    previewVisualEffect(true);
  },3650);
  setTimeout(()=>layer.remove(),7600);
 }
 fourSeasonsWholeSeen=whole;
}
function isCoreSpreadOpen(){
 if(settings.spread==='fourSeasons')return fourSeasonsCompleteCount()===4;
 if(settings.spread==='monteCarlo'){
  // The stock and every registered 5x5 location must be empty.
  // Removed cards remain physical cards in loose off-board positions or piles.
  if(state.deck.length)return false;
  const active=state.placed.some(c=>Number.isInteger(c.slot)&&c.slot>=0&&c.slot<25)
   ||(state.tablePiles||[]).some(p=>Number.isInteger(p.slot)&&p.slot>=0&&p.slot<25&&p.cards.length);
  return !active&&(state.placed.length+(state.tablePiles||[]).reduce((n,p)=>n+p.cards.length,0)>0);
 }
 const target=coreTargetCount();return target>0&&coreFaceUpCount()>=target
}

let sequentialOpening=false,pendingOpenFinale=null;
function usesOrdinaryOpenFinale(){return settings.spread!=='fourSeasons'&&settings.spread!=='monteCarlo'}
function monteCarloGridOpen(){
 const open=coreFaceUpCount();
 if(!open||open!==occupiedSpreadSlots().size)return false;
 // Removed pairs still count toward the first full layout, so moving them
 // off the grid does not bring back the persistent glow on the remaining cards.
 const dealt=state.placed.length+(state.removed||[]).length
  +(state.tablePiles||[]).reduce((count,pile)=>count+pile.cards.length,0);
 return !state.deck.length||dealt>=coreTargetCount();
}
let monteCarloDeal=null;
function beginMonteCarloDeal(){
 if(settings.spread!=='monteCarlo'||monteCarloGridOpen())return null;
 monteCarloDeal={state};
 return monteCarloDeal;
}
function finishMonteCarloDeal(deal){
 if(!deal||monteCarloDeal!==deal)return;
 monteCarloDeal=null;
 if(settings.spread!=='monteCarlo'||state!==deal.state)return;
 updateCompletionAppearance();
 if(coreFaceUpCount()===coreTargetCount()&&settings.effectPreset!=='silent')previewVisualEffect(true);
}
function updateCompletionAppearance(){
 const stage=$('stage');
 if(!stage)return;
 const complete=isCoreSpreadOpen();
 const monteCarlo=settings.spread==='monteCarlo';
 const gridOpen=monteCarlo&&monteCarloDeal?.state!==state&&monteCarloGridOpen();
 const showingLastCard=sequentialOpening||pendingOpenFinale?.state===state;
 const restOpenCards=monteCarlo?gridOpen||complete:complete&&usesOrdinaryOpenFinale();
 stage.classList.toggle('normal-spread-open',restOpenCards&&!showingLastCard);
 for(const preset of ['ritual','mystic','psychic']){
  stage.classList.toggle('spread-complete-'+preset,complete&&settings.spread==='fourSeasons'&&settings.effectPreset===preset);
 }
}
function maybeTriggerCompletionEffect(waitForLastCard=false){
 const complete=isCoreSpreadOpen();
 if(usesOrdinaryOpenFinale()){
  if(!complete)pendingOpenFinale=null;
  else if(waitForLastCard&&!state.completionShown&&settings.effectPreset!=='silent'
      &&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&pendingOpenFinale?.state!==state){
   const pending={state,spread:settings.spread};
   pendingOpenFinale=pending;
   // Give the flip time to finish and keep the revealed face lit briefly.
   setTimeout(()=>{
    if(pendingOpenFinale!==pending)return;
    pendingOpenFinale=null;
    if(state!==pending.state||settings.spread!==pending.spread)return;
    maybeTriggerCompletionEffect();
    saveLocal();
   },settings.effectPreset==='ritual'?850:710);
  }
 }
 updateCompletionAppearance();
 if(settings.spread==='fourSeasons'){inspectFourSeasonsCompletion();return}
 if(!complete){state.completionShown=false;return}
 if(usesOrdinaryOpenFinale()&&(sequentialOpening||pendingOpenFinale?.state===state))return;
 if(!state.completionShown){
  state.completionShown=true;
  if(settings.effectPreset!=='silent')previewVisualEffect(true);
 }
}
function commitTableChange(){
 // A single post-commit path for physically moving, stacking and withdrawing cards.
 render();
 maybeTriggerCompletionEffect();
 saveLocal();
}

function activateDeck(id,ask=true){
 if(liveCombinedRegistry()&&liveCardPresent){if(id===settings.deckId)return true;setStatus('結合デッキを分離するか、別の占具を追加してから変更してください。');refreshDeckPicker();return false}
 if(id.startsWith('combined:'))return false;
 if(id==='simple')id='builtin';
 if(spreadDealPreparing){setStatus('ディール手順の実行中はデッキを変更できません。');refreshDeckPicker();return false}
 if(dualSession){setStatus('デッキの定義は一組モードで変更してください。');refreshDeckPicker();return false}
 const deck=deckLibrary.find(d=>d.id===id)||null;
 const blueprint=blueprintFor(id);
 if(ask&&(state.placed.length||(state.removed||[]).length)&&!confirm('デッキを変更すると、現在の配札を片付けて新しい山札を作ります。続けますか？')){refreshDeckPicker();return false}
 const previousId=settings.deckId||'builtin';
 if(previousId==='builtin'||previousId===BUILTIN_LENORMAND.id){
  settings.deckBackColors??={};
  if(Object.hasOwn(TABULA_BACK_PALETTE,settings.cardBackColor))
   settings.deckBackColors[previousId]=settings.cardBackColor;
 }
 settings.deckId=blueprint?.id||deck?.id||(id==='simple'?'simple':'builtin');
 syncDeckReversals();
 settings.pool=initialDeckSettings(settings.deckId).pool;
 customIds=(blueprint?TabulaDeckBlueprint.generate(blueprint):cards).map(c=>c.id);
 settings.cardDesign=blueprint?'simple':deck?.faceStyle||(id==='simple'?'simple':'standard');
 if(deck?.backColor)settings.cardBackColor=deck.backColor;
 else if(settings.deckId==='builtin'||settings.deckId===BUILTIN_LENORMAND.id){
  const fallback=initialDeckSettings(settings.deckId).cardBackColor;
  const saved=settings.deckBackColors?.[settings.deckId];
  settings.cardBackColor=Object.hasOwn(TABULA_BACK_PALETTE,saved)?saved:fallback;
 }else if(blueprint)settings.cardBackColor=initialDeckSettings(settings.deckId).cardBackColor;
 finishedCache.clear();
 sync();initialize();
 setStatus((blueprint?.name||deck?.name||(id==='simple'?'シンプル・タロット':'TABULA TAROT（標準）'))+' を読み込みました。');
 return true;
}
// One draft-bound card information editor for every card family.
function mountDeckTextEditor(anchor,readDraft,readCards,changed=()=>{}){
 const D=TabulaInstrumentData,details=document.createElement('details'),summary=document.createElement('summary');
 details.id='deckCardTextEditor';details.className='deck-editor-group';summary.textContent='カードの解説文';details.append(summary);
 const label=document.createElement('label'),select=document.createElement('select'),host=document.createElement('div'),reset=document.createElement('button'),hint=document.createElement('p');
 label.className='field';label.textContent='編集するカード';select.id='deckCardTextSelect';label.append(select);
 host.id='deckCardTextFields';host.className='stack';reset.type='button';reset.id='deckCardTextDefault';reset.textContent='標準の解説に戻す';
 hint.className='note';hint.textContent='変更はデッキを保存すると確定します。空欄の項目は詳細表示に現れません。';
 const actions=document.createElement('div'),exportButton=document.createElement('button'),importButton=document.createElement('button'),fileInput=document.createElement('input');
 actions.className='row';exportButton.type=importButton.type='button';exportButton.id='deckTextExport';importButton.id='deckTextImport';
 exportButton.textContent='解説文を書き出す';importButton.textContent='解説文を読み込む';
 fileInput.type='file';fileInput.accept='.json,application/json';fileInput.hidden=true;fileInput.id='deckTextFile';
 actions.append(exportButton,importButton,fileInput);
 details.append(label,host,reset,actions,hint);anchor.before(details);
 exportButton.onclick=()=>{try{const d=readDraft();downloadJSON(cardTextExportData(d.id,d),'TABULA_TEXTS_'+fileNamePart(d.name)+'.json')}catch(e){alert(e.message)}};
 importButton.onclick=()=>fileInput.click();
 fileInput.onchange=async()=>{try{
  const file=fileInput.files[0];if(!file)return;
  if(file.size>16*1024*1024)throw Error('ファイルが大きすぎます（上限16MB）。');
  const draft=readDraft(),data=JSON.parse(await file.text());
  if(!details.isConnected||draft!==readDraft())return;
  const imported=parseImportedCardTexts(data),current=completeDeckTexts(draft.id,draft);
  if(Object.keys(imported).some(id=>!Object.hasOwn(current,id)))throw Error('このデッキに属さないカード文章が含まれています。');
  if(!confirm(Object.keys(imported).length+'枚分の解説文を下書きに読み込みますか？ デッキを保存するまで確定されません。'))return;
  draft.texts={...current,...imported};paint();changed();
 }catch(e){alert('読み込みに失敗しました：'+e.message)}finally{fileInput.value=''}};

 let form=null;
 function paint(){
  const draft=readDraft(),id=select.value;if(!id)return;
  draft.texts??=completeDeckTexts(draft.id,draft);
  const record=D.textRecord(Object.hasOwn(draft.texts,id)?draft.texts[id]:DEFAULT_CARD_TEXTS[id]);
  form=D.itemEditor(host,{record,primary:['body','source'],only:D.textFields.map(f=>f.id),onChange:(key,value)=>{
   const current=readDraft();current.texts??={};current.texts[id]=D.textRecord({...current.texts[id]||record,[key]:value});changed();
  }});
 }
 function refresh(){
  const previous=select.value,list=readCards();
  select.replaceChildren(...list.map(c=>new Option(c.name||c.id,c.id)));
  if(list.some(c=>c.id===previous))select.value=previous;
  reset.disabled=!list.length;if(details.open)paint();
 }
 select.onchange=paint;details.addEventListener('toggle',()=>{if(details.open)refresh()});
 reset.onclick=()=>{const draft=readDraft(),id=select.value;if(!id)return;draft.texts??=completeDeckTexts(draft.id,draft);draft.texts[id]=D.textRecord(DEFAULT_CARD_TEXTS[id]);paint();changed()};
 refresh();return {refresh};
}
function openPlayingDeckEditor(source=BUILTIN_PLAYING,createCopy=false){
 const API=TabulaDeckBlueprint,original=source.id===BUILTIN_PLAYING.id;
 const existing=!createCopy&&!original&&source.playingFamily===true;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const makeDraft=(from=BUILTIN_PLAYING)=>{
  const copy=clone(from);
  copy.id='blueprint_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
  copy.playingFamily=true;
  copy.texts=completeDeckTexts(from.id,from);
  copy.name=from.id===BUILTIN_PLAYING.id?'新しいPLAYING CARD':from.name+'（複製）';
  copy.nameSets=clone(API.nameSets(BUILTIN_PLAYING));
  return copy;
 };
 let draft=existing?clone(source):makeDraft(createCopy?source:BUILTIN_PLAYING);
 let language='primary',group='all';
 const languages=API.nameSets(BUILTIN_PLAYING);
 const getName=(card,lang=language)=>card.names?.[lang]||(lang==='primary'?card.name:API.playingName(card,lang));
 const getOverride=(card)=>{
  let item=draft.cards.find(c=>c.id===card.id);
  if(!item){item=clone(card);draft.cards.push(item)}
  return item;
 };
 const status=message=>{const el=$('playingEditorStatus');if(el)el.textContent=message};
 const dirtyMark=()=>{status('未保存の変更があります。')};
 function groups(){
  return [['all','全54枚'],...BUILTIN_PLAYING.suits.map(s=>[s.id,s.symbol+' '+s.name]),['joker','ジョーカー']];
 }
 function renderCards(){
  const target=$('playingEditorCards');if(!target)return;
  const selected=API.generate(draft).filter(c=>group==='all'||group==='joker'&&c.kind==='joker'||c.suitId===group);
  $('playingEditorCount').textContent='（'+selected.length+'枚）';
  $('playingEditorTabs').replaceChildren(...groups().map(([id,label])=>{
   const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.className=id===group?'selected':'';btn.onclick=()=>{group=id;renderCards()};return btn;
  }));
  target.replaceChildren(...selected.map(card=>{
   const suit=draft.suits.find(s=>s.id===card.suitId),row=document.createElement('div');row.className='playing-editor-row';
   const mark=document.createElement('span');mark.className='playing-editor-mark';mark.textContent=suit?.symbol||'✦';mark.style.color=API.inkColor(suit?.color||'black');
   const number=document.createElement('input');number.type='text';number.value=card.number??'';number.maxLength=12;number.setAttribute('aria-label',card.id+' の表示番号');number.oninput=()=>{getOverride(card).number=number.value;dirtyMark()};
   const name=document.createElement('input');name.type='text';name.maxLength=120;name.value=getName(card);name.setAttribute('aria-label',card.id+' のカード名称');
   name.oninput=()=>{const edit=getOverride(card);if(language==='primary')edit.name=name.value;else{edit.names??={};edit.names[language]=name.value}dirtyMark()};
   row.append(mark,number,name);return row;
  }));
 }
 function render(){
  $('playingEditorName').value=draft.name;
  $('playingEditorDescription').value=draft.description||'';metadataForm?.refresh();
  $('playingEditorLanguage').replaceChildren(...languages.map(v=>new Option(v.label,v.id)));
  $('playingEditorLanguage').value=language;
  renderCards();textEditor?.refresh();
 }
 let markup='<h2>PLAYING CARDS — デッキ編集</h2><p class="note">標準54枚体系を元にカード名称と表示を編集できます。標準デッキは変更しません。</p>';
 markup+='<label class="field">デッキ名<input id="playingEditorName" maxlength="80"></label>';
 markup+='<label class="field">デッキの説明（任意）<textarea id="playingEditorDescription" rows="3" placeholder="カード図鑑に表示する紹介文。空欄の場合は表示しません。"></textarea></label>';
 markup+='<label class="field">カード名の言語<select id="playingEditorLanguage"></select></label>';
 markup+='<h3 class="playing-editor-heading">カードの名称と表示 <span id="playingEditorCount"></span></h3><div class="playing-editor-tabs" id="playingEditorTabs"></div>';
 markup+='<div class="playing-editor-rows" id="playingEditorCards"></div>';
 markup+='<p class="note">スート・ランクの構成と標準図像は維持されます。</p>';
 markup+='<div class="row deck-editor-footer"><button type="button" id="playingEditorCancel">キャンセル</button><button type="button" class="primary" id="playingEditorSave">デッキを保存</button></div><p class="note" id="playingEditorStatus" role="status"></p>';
 modal(markup);$('modalBg').classList.add('tarot-deck-editor-active','playing-direct-editor-active');
 $('playingEditorCancel').onclick=closeModal;

 $('playingEditorName').oninput=e=>{draft.name=e.target.value;dirtyMark()};
 $('playingEditorDescription').oninput=e=>{draft.description=e.target.value;dirtyMark()};
 const metadataForm=TabulaInstrumentData.metadataDetails($('playingEditorDescription').closest('label'),()=>draft,dirtyMark,['description']);
 const textEditor=mountDeckTextEditor($('playingEditorSave').parentElement,()=>draft,()=>API.generate(draft).map(c=>({...c,name:getName(c)})),dirtyMark);
 $('playingEditorLanguage').onchange=e=>{language=e.target.value;renderCards();textEditor.refresh()};
 $('playingEditorSave').onclick=()=>{
  draft.name=$('playingEditorName').value.trim();
  if(!draft.name){status('デッキ名を入力してください。');return}
  try{
   draft.texts=completeDeckTexts(draft.id,draft);API.save(draft);
   refreshDeckPicker();closeModal();setStatus('デッキを保存しました。');
  }catch(err){status('保存できませんでした：'+err.message)}
 };

 render();
}
function openLenormandDeckEditor(source=BUILTIN_LENORMAND,createCopy=false){
 const API=TabulaDeckBlueprint,original=source.id===BUILTIN_LENORMAND.id;
 const existing=!createCopy&&!original&&source.lenormandFamily===true;
 const clone=value=>JSON.parse(JSON.stringify(value));
 const newDraft=(from=BUILTIN_LENORMAND)=>{
  const copy=clone(from);
  copy.id='blueprint_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
  copy.lenormandFamily=true;
  copy.texts=completeDeckTexts(from.id,from);
  copy.name=from.id===BUILTIN_LENORMAND.id?'新しいLENORMAND':from.name+'（複製）';
  copy.nameSets=clone(BUILTIN_LENORMAND.nameSets);
  if(!Array.isArray(copy.included))copy.included=copy.cards.map(c=>c.id);
  return copy;
 };
 let draft=existing?clone(source):newDraft(createCopy?source:BUILTIN_LENORMAND);
 if(!Array.isArray(draft.included))draft.included=draft.cards.map(c=>c.id);
 let language='primary';
 const getCardName=c=>language==='primary'?c.name:(c.names?.en||'');
 const status=message=>{const node=$('lenormandEditorStatus');if(node)node.textContent=message};
 const dirtyMark=()=>{status('未保存の変更があります。')};
 function renderCards(){
  const box=$('lenormandEditorCards');if(!box)return;
  const included=new Set(draft.included);
  $('lenormandEditorCount').textContent='（収録'+included.size+'/36枚）';
  box.replaceChildren(...draft.cards.map(card=>{
   const row=document.createElement('div');row.className='playing-editor-row lenormand-editor-row';
   const check=document.createElement('input');check.type='checkbox';check.checked=included.has(card.id);
   check.setAttribute('aria-label',card.name+' を収録する');
   check.onchange=()=>{
    const ids=new Set(draft.included);
    if(check.checked)ids.add(card.id);else ids.delete(card.id);
    draft.included=draft.cards.filter(c=>ids.has(c.id)).map(c=>c.id);
    $('lenormandEditorCount').textContent='（収録'+draft.included.length+'/36枚）';dirtyMark();
   };
   const number=document.createElement('span');number.textContent=String(card.lenormandNumber||Number(card.id.slice(-2))).padStart(2,'0');
   number.className='lenormand-editor-number';
   const name=document.createElement('input');name.type='text';name.maxLength=120;name.value=getCardName(card);
   name.setAttribute('aria-label',card.id+' のカード名');
   name.oninput=()=>{
    if(language==='primary')card.name=name.value;
    else{card.names??={};card.names.en=name.value}
    dirtyMark();
   };
   row.append(check,number,name);return row;
  }));
 }
 function render(){
  $('lenormandEditorName').value=draft.name;
  $('lenormandEditorDescription').value=draft.description||'';metadataForm?.refresh();
  $('lenormandEditorLanguage').value=language;
  renderCards();textEditor?.refresh();
 }
 let markup='<h2>LENORMAND — デッキ編集</h2><p class="note">標準36枚を元にカード名・表示言語・収録カードを編集できます。標準デッキと図像は変更しません。</p>';
 markup+='<label class="field">デッキ名<input id="lenormandEditorName" maxlength="80"></label>';
 markup+='<label class="field">デッキの説明（任意）<textarea id="lenormandEditorDescription" rows="3" placeholder="カード図鑑に表示する紹介文。空欄の場合は表示しません。"></textarea></label>';
 markup+='<label class="field">カード名の言語<select id="lenormandEditorLanguage"><option value="primary">日本語</option><option value="en">English</option></select></label>';
 markup+='<h3 class="playing-editor-heading">収録カードと名称 <span id="lenormandEditorCount"></span></h3>';
 markup+='<div class="playing-editor-rows" id="lenormandEditorCards"></div>';
 markup+='<p class="note">左のチェックで収録札を選択します。番号・プレイングカードのインセット・標準図像は固定です。解説文は下の編集欄またはカード図鑑から編集できます。</p>';
 markup+='<div class="row deck-editor-footer"><button type="button" id="lenormandEditorCancel">キャンセル</button><button type="button" class="primary" id="lenormandEditorSave">デッキを保存</button></div><p class="note" id="lenormandEditorStatus" role="status"></p>';
 modal(markup);$('modalBg').classList.add('tarot-deck-editor-active','playing-direct-editor-active','lenormand-direct-editor-active');
 
 $('lenormandEditorCancel').onclick=closeModal;

 $('lenormandEditorName').oninput=e=>{draft.name=e.target.value;dirtyMark()};
 $('lenormandEditorDescription').oninput=e=>{draft.description=e.target.value;dirtyMark()};
 const metadataForm=TabulaInstrumentData.metadataDetails($('lenormandEditorDescription').closest('label'),()=>draft,dirtyMark,['description']);
 const textEditor=mountDeckTextEditor($('lenormandEditorSave').parentElement,()=>draft,()=>draft.cards.map(c=>({...c,name:getCardName(c)})),dirtyMark);
 $('lenormandEditorLanguage').onchange=e=>{language=e.target.value;renderCards();textEditor.refresh()};
 $('lenormandEditorSave').onclick=()=>{
  draft.name=$('lenormandEditorName').value.trim();
  if(!draft.name){status('デッキ名を入力してください。');return}
  if(draft.included.length===0){status('少なくとも1枚を収録してください。');return}
  if(draft.cards.some(c=>!c.name?.trim())){status('日本語のカード名を入力してください。');return}
  try{
   draft.texts=completeDeckTexts(draft.id,draft);API.save(draft);
   refreshDeckPicker();closeModal();setStatus('デッキを保存しました。');
  }catch(err){status('保存できませんでした：'+err.message)}
 };

 render();
}
function openDeckEditor(createCopy=false,targetId=settings.deckId){
 if(!createCopy&&!['builtin','simple',BUILTIN_PLAYING.id,BUILTIN_LENORMAND.id].includes(targetId)&&cardDefinitionOnTable(targetId)){setStatus('卓上で使用中のデッキは編集できません。複製するか、卓から片付けてください。');return}
 if(isLotStockId(targetId)){instrumentWorkbench.open();return}
 if(blueprintFor(targetId)){
 const b=blueprintFor(targetId);
 if(isPlayingBlueprint(b)){openPlayingDeckEditor(b,createCopy);return;}
 if(isLenormandBlueprint(b)){openLenormandDeckEditor(b,createCopy);return;}
 deckEditorFromManager=false;instrumentWorkbench.open();setStatus('このデッキはこの編集画面では編集できません。');return;
}
 const source=deckLibrary.find(d=>d.id===targetId)||null;
 const existing=createCopy?null:source;
 const draft=existing?structuredClone(existing):source?structuredClone(source):TabulaDeckStore.fresh(cards,'deck_temp','新しいデッキ');
 draft.texts=completeDeckTexts(source?.id||'builtin',source);
 if(!existing){
  draft.id='deck_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
  draft.name=source?source.name+'（複製）':'新しいデッキ';
  if(!source){draft.language=effectiveCardLanguage();draft.pipBackground=effectivePipBackground();draft.backColor=settings.cardBackColor||'sepia';draft.faceStyle=settings.cardDesign==='simple'?'simple':'standard'}
 }
 
 const groups=[['major','大アルカナ'],...suitDefs.map(([id,name])=>[id,name])];
 let html='<h2>TABULA TAROT — デッキ編集</h2><p class="note">標準78枚体系を元に名称・番号・図像設定・収録カードを編集できます。標準デッキは変更しません。</p>';
 html+='<label class="field">デッキ名<input id="deckEditorName" maxlength="80" value="'+escapeHTML(draft.name)+'"></label>';
 html+='<label class="field">デッキの説明（任意）<textarea id="deckEditorDescription" rows="3" placeholder="カード図鑑に表示する紹介文。空欄の場合は表示しません。"></textarea></label>';
 html+='<label class="field">表面デザイン<select id="deckEditorFaceStyle"><option value="standard">TABULA TAROT</option><option value="simple">シンプル・タロット</option></select></label>';
 html+='<label class="field">カード名の言語<select id="deckEditorLanguage">'+TabulaDeckStore.LANGUAGES.map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')+'</select></label>';
 html+='<div class="row deck-editor-shortcuts"><button type="button" id="deckEditorSwap">力 VIII ↔ 正義 XI</button><button type="button" id="deckEditorUnnumbered">愚者を番号なしに</button></div>';
 html+='<label class="field">小アルカナ数札の図像<select id="deckEditorPip"><option value="landscape">背景あり（風景とスート）</option><option value="none">背景なし（スートを全面に大きく配置）</option></select></label>';
 html+='<label class="field">裏面色<select id="deckEditorBack">'+TabulaDeckStore.COLORS.map(color=>'<option value="'+color+'">'+BACK_COLOR_LABELS[color]+'</option>').join('')+'</select></label>';
 html+='<p class="note">使用するカードをチェックし、必要な番号と名前を変更してください。</p>';
 for(const [group,label] of groups){
  const items=cards.filter(c=>group==='major'?c.group==='major':c.suit===group);
  html+='<details class="deck-editor-group" '+(group==='major'?'open':'')+'><summary>'+label+'（'+items.length+'枚）</summary><div class="deck-editor-rows">';
  for(const c of items){
   const rank=c.group==='major'?(Object.hasOwn(draft.majorNumbers,c.id)?draft.majorNumbers[c.id]:c.number):c.number;
   const number=c.group==='major'?'<select class="deck-major-number" data-major="'+c.id+'" aria-label="'+escapeHTML(c.name)+'の番号">'+'<option value="none" '+(rank===null?'selected':'')+'>番号なし</option>'+Array.from({length:22},(_,n)=>'<option value="'+n+'" '+(n===rank?'selected':'')+'>'+n+'</option>').join('')+'</select>':'<span class="deck-editor-rank">'+(c.number<=10?c.number:['P','N','Q','K'][c.number-11])+'</span>';
   html+='<div class="deck-editor-row"><label title="採用する"><input type="checkbox" class="deck-editor-include" value="'+c.id+'" '+(draft.included.includes(c.id)?'checked':'')+'></label>'+number+'<input class="deck-editor-card-name" data-name="'+c.id+'" maxlength="90" aria-label="'+escapeHTML(c.name)+'の表示名" value="'+escapeHTML(draft.names[c.id]||TabulaDeckStore.translatedName(c,draft.language||'original'))+'"></div>';
  }
  html+='</div></details>';
 }
 html+='<div class="row deck-editor-footer"><button type="button" id="deckEditorCancel">キャンセル</button><button type="button" class="primary" id="deckEditorSave">デッキを保存</button></div>';
 modal(html);
 $('modalBg').classList.add('tarot-deck-editor-active');

 $('deckEditorDescription').value=draft.description||'';
 TabulaInstrumentData.metadataDetails($('deckEditorDescription').closest('label'),()=>draft,()=>{},['description']);
 const textEditor=mountDeckTextEditor($('deckEditorSave').parentElement,()=>draft,()=>cards.map(c=>({...c,name:document.querySelector('.deck-editor-card-name[data-name="'+c.id+'"]')?.value||c.name})));

 $('deckEditorFaceStyle').value=draft.faceStyle||'standard';
 $('deckEditorLanguage').value=draft.language||'original';
 $('deckEditorPip').value=draft.pipBackground;
 $('deckEditorBack').value=draft.backColor;
 $('deckEditorCancel').onclick=closeModal;
 function refreshNumbers(){document.querySelectorAll('.deck-major-number').forEach(el=>{const card=cards.find(c=>c.id===el.dataset.major);el.value=String((Object.hasOwn(draft.majorNumbers,card.id)?draft.majorNumbers[card.id]:card.number)??'none')});const fool=Object.hasOwn(draft.majorNumbers,'major_00')?draft.majorNumbers.major_00:0;$('deckEditorUnnumbered').textContent=fool===null?'愚者を0番に':'愚者を番号なしに'}
 document.querySelectorAll('.deck-major-number').forEach(el=>{el.onchange=()=>{
  if(!TabulaDeckStore.swapNumber(draft,cards,el.dataset.major,el.value==='none'?null:Number(el.value)))return;
  refreshNumbers();
 }});
 refreshNumbers();
 $('deckEditorSwap').onclick=()=>{
  const force=cards.find(c=>c.id==='major_08');
  const value=Object.hasOwn(draft.majorNumbers,force.id)?draft.majorNumbers[force.id]:force.number;
  TabulaDeckStore.swapNumber(draft,cards,force.id,value===8?11:8);refreshNumbers();
 };
 $('deckEditorUnnumbered').onclick=()=>{const number=Object.hasOwn(draft.majorNumbers,'major_00')?draft.majorNumbers.major_00:0;TabulaDeckStore.swapNumber(draft,cards,'major_00',number===null?0:null);refreshNumbers()};
 $('deckEditorLanguage').onchange=e=>{
  const previous=draft.language||'original',next=e.target.value;
  document.querySelectorAll('.deck-editor-card-name').forEach(el=>{
   const c=cards.find(c=>c.id===el.dataset.name),prev=TabulaDeckStore.translatedName(c,previous);
   if(el.value===prev||el.value===draft.names[c.id])el.value=TabulaDeckStore.translatedName(c,next);
  });
  draft.language=next;textEditor.refresh();
 };
 $('deckEditorSave').onclick=()=>{
  draft.name=$('deckEditorName').value.trim();
  draft.description=$('deckEditorDescription').value.trim();
  draft.faceStyle=$('deckEditorFaceStyle').value;
  draft.language=$('deckEditorLanguage').value;
  draft.pipBackground=$('deckEditorPip').value;
  draft.backColor=$('deckEditorBack').value;
  draft.included=[...document.querySelectorAll('.deck-editor-include:checked')].map(el=>el.value);
  draft.names={};
  document.querySelectorAll('.deck-editor-card-name').forEach(el=>{
   const value=el.value.trim(),original=cards.find(c=>c.id===el.dataset.name);
   if(value&&value!==TabulaDeckStore.translatedName(original,draft.language))draft.names[el.dataset.name]=value;
  });
  if(!TabulaDeckStore.validate(draft,cards)){alert('デッキの設定が不正です。名前・番号・採用カードを確認してください。');return}
  const updated=deckLibrary.map(d=>d.id===draft.id?structuredClone(draft):d);
  if(!updated.some(d=>d.id===draft.id))updated.push(structuredClone(draft));
  if(updated.length>50){alert('保存できるデッキは50件までです。');return}
  const previous=deckLibrary;deckLibrary=updated;
  if(!storeDeckLibrary()){deckLibrary=previous;return}
  refreshDeckPicker();closeModal();setStatus('デッキ「'+draft.name+'」を保存しました。');
 };
}

$('blueprintNameSet').addEventListener('change',e=>{
 const blueprint=activeBlueprint();if(!blueprint)return;
 const selected=e.target.value;
 if(!TabulaDeckBlueprint.nameSets(blueprint).some(s=>s.id===selected))return;
 settings.blueprintNameSets??={};settings.blueprintNameSets[blueprint.id]=selected;
 render();if(GALLERY.visible)galleryRender();saveLocal();setStatus('名称セット「'+TabulaDeckBlueprint.nameSets(blueprint).find(s=>s.id===selected).label+'」を表示しました。');
});
$('cardLanguage').addEventListener('change',e=>{
 const language=e.target.value,d=activeDeck();
 if(d){
  // Old one-off language conversions are ordinary name overrides: discard only
  // values that exactly match a preset, retaining genuinely custom names.
  for(const [id,name] of Object.entries(d.names||{})){
   const original=cards.find(c=>c.id===id);
   if(original&&TabulaDeckStore.LANGUAGES.some(([code])=>TabulaDeckStore.translatedName(original,code)===name))delete d.names[id];
  }
  d.language=language;if(!storeDeckLibrary())return
 }else settings.cardLanguage=language;
 finishedCache.clear();render();if(GALLERY.visible)galleryRender();saveLocal();
 setStatus('カード名の言語を変更しました。');
});
$('tableCardLanguage').addEventListener('change',e=>{settings.tableCardLanguage=e.target.value;refreshTableLabels();saveLocal();setStatus('卓上カード名ラベルの言語を変更しました。')});
$('pipBackground').addEventListener('change',e=>{
 if(!deckCapabilities(dualSession?dualSession.activePile:null).pipBackground)return;
 const pip=e.target.value,d=activeDeck();
 if(d){d.pipBackground=pip;if(!storeDeckLibrary())return}
 else settings.pipBackground=pip;
 finishedCache.clear();render();if(GALLERY.visible)galleryRender();saveLocal();
 setStatus('小アルカナの図像を切り替えました。');
});
$('deckLibrarySelect').addEventListener('change',e=>activateDeck(e.target.value));
function exportInstrumentDeck(id){
 const blueprint=blueprintFor(id),deck=deckLibrary.find(v=>v.id===id);
 const definition=blueprint?structuredClone(blueprint):deck?structuredClone(deck):TabulaDeckStore.fresh(cards,'deck_'+TabulaContentIdentity.uuid(),'TABULA TAROT');
 definition.texts=completeDeckTexts(id,blueprint||deck);
 downloadJSON({format:'tabula-instrument-set',version:1,kind:'card',model:blueprint?'blueprint':'tarot',definition},'TABULA_DECK_'+fileNamePart(definition.name)+'.json');
}
function importInstrumentDeck(data){
 const definition=structuredClone(data.definition);
 if(!definition||typeof definition!=='object')throw Error('デッキの内容が不正です。');
 if(data.model==='blueprint'){
  if(!/^blueprint_[a-zA-Z0-9_-]+$/.test(definition.id||''))definition.id='blueprint_'+TabulaContentIdentity.uuid();
  if(TabulaDeckBlueprint.load().some(v=>v.id===definition.id))throw Error('同じデッキIDが登録済みです。');
  TabulaDeckBlueprint.validate(definition);TabulaDeckBlueprint.save(definition);
 }else if(data.model==='tarot'){
  if(!/^deck_[a-zA-Z0-9_-]+$/.test(definition.id||''))definition.id='deck_'+TabulaContentIdentity.uuid();
  if(deckLibrary.some(v=>v.id===definition.id))throw Error('同じデッキIDが登録済みです。');
  const clean=TabulaDeckStore.sanitize(definition,cards);if(!clean)throw Error('デッキの内容が不正です。');
  const old=deckLibrary;deckLibrary=[...old,clean];if(!storeDeckLibrary()){deckLibrary=old;throw Error('保存に失敗しました。')}
 }else throw Error('デッキ形式が不正です。');
 refreshDeckPicker();
}
function cardDefinitionOnTable(id){
 return TabulaSharedTable.referencedCardDefinitions({liveId:liveCardInstanceId,livePresent:liveCardPresent,deckId:settings.deckId,parkedCards:parkedCardTools.tools}).has(id);
}
function deleteRegisteredDeck(id){
 const d=deckLibrary.find(v=>v.id===id)||TabulaDeckBlueprint.load().find(v=>v.id===id);
 if(!d||['builtin','simple',BUILTIN_PLAYING.id,BUILTIN_LENORMAND.id].includes(id))return false;
   if(dualSession){alert('追加卓・ダブルデッキを終了してから削除してください。');return false}
   if(cardDefinitionOnTable(d.id)){alert('卓上で使用中のデッキです。結合元の場合は分離し、該当デッキを片付けてから削除してください。');return false}
   if(!confirm('「'+(d.name||d.id)+'」を削除しますか？ このデッキを使った保存済み占例や作業環境は残りますが、卓への復元ができなくなる場合があります。'))return;
   try{
    if(!deckLibrary.some(v=>v.id===id))TabulaDeckBlueprint.remove(d.id);
    else {const old=deckLibrary;deckLibrary=old.filter(q=>q.id!==d.id);if(!storeDeckLibrary()){deckLibrary=old;throw Error('保存に失敗しました。')}}
    refreshDeckPicker();if(GALLERY.visible){galleryDeckOptions();galleryRender()}
    setStatus('登録デッキを削除しました。');return true;
   }catch(e){alert('削除できませんでした：'+e.message);return false}
}
function customModal(){
 const selected=settings.pool==='custom'?customIds:selectedCards().map(c=>c.id);
 chooseCardSubset(settings.deckId,selected,ids=>{
  customIds=ids;settings.pool='custom';$('pool').value='custom';updateIndependentPool();initialize();
 });
}
function chooseCardSubset(deckId,selectedIds,onConfirm){
 const blueprint=blueprintFor(deckId);
 const catalogue=cardsForPool(deckId,'all',[],blueprint);
 const groups=blueprint
  ?[...blueprint.suits.map(s=>[s.id,s.name,catalogue.filter(c=>c.suitId===s.id)]),
      ...((catalogue.some(c=>c.kind==='joker'))?[['joker','ジョーカー',catalogue.filter(c=>c.kind==='joker')]]:[]),
      ...((catalogue.some(c=>!c.suitId&&c.kind!=='joker'))?[['other','その他',catalogue.filter(c=>!c.suitId&&c.kind!=='joker')]]:[])]
  :[['major','大アルカナ',catalogue.filter(c=>c.group==='major')],
    ...suitDefs.map(([id,name])=>[id,name,catalogue.filter(c=>c.suit===id)])];
 const selected=new Set(selectedIds);
 let h='<h2>使用カードを個別に選択</h2><p class="note">チェックしたカードだけを山札として使用します。</p><div class="row"><button type="button" id="allCards">すべて選択</button><button type="button" id="noCards">すべて解除</button></div>';
 groups.forEach(([,name,list])=>{
  if(!list.length)return;
  h+='<h3>'+escapeHTML(name)+'</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:7px">';
  list.forEach(c=>{
   h+='<label class="choice"><input type="checkbox" class="pick-card" value="'+escapeHTML(c.id)+'"'+(selected.has(c.id)?' checked':'')+'>'+escapeHTML(c.name)+'</label>';
  });
  h+='</div>';
 });
 h+='<p><button type="button" class="primary" id="confirmCards">このカード群を使用</button></p>';
 modal(h);
 $('allCards').onclick=()=>document.querySelectorAll('.pick-card').forEach(e=>e.checked=true);
 $('noCards').onclick=()=>document.querySelectorAll('.pick-card').forEach(e=>e.checked=false);
 $('confirmCards').onclick=()=>{
  const ids=[...document.querySelectorAll('.pick-card:checked')].map(el=>el.value);
  if(!ids.length){alert('カードを1枚以上選択してください。');return}
  closeModal();onConfirm(ids);
 };
}$('visualTheme').onchange=e=>{settings.visualTheme=e.target.value;applyVisuals();saveLocal()};$('effectPreset').onchange=e=>{settings.effectPreset=e.target.value;applyVisuals();saveLocal();previewSelectedEffect()};$('previewEffect').onclick=previewSelectedEffect;colors.forEach(([name,color],i)=>{const b=document.createElement('button');b.className='swatch';b.style.background=color;b.title=name;b.setAttribute('aria-label',name);b.onclick=()=>{settings.color=i;render();saveLocal()};$('swatches').append(b)});$('pool').onchange=e=>{if(dualSession||liveCombinedRegistry()){e.target.value=settings.pool;setStatus('カード構成は一組モードで変更してください。');return}if(e.target.value==='custom'){e.target.value=settings.pool;customModal();return}settings.pool=e.target.value;updateIndependentPool();initialize()};$('captureSpread').onclick=spreadCapture;$('editCustomSpread').onclick=editCurrentSpread;$('spread').onchange=e=>{if(e.target.value==='__menu_settings'){syncSpreadShortcut();openSpreadMenuSettings();return}if(changeActiveSpread(e.target.value))setStatus('展開法を切り替えました。山札の配列は維持しています。');else{e.target.value=settings.spread;syncSpreadShortcut();}};$('spreadDealOrder').addEventListener('change',e=>{try{const order=parseDealOrderInput(e.target.value);settings.spreadDealOrders={...(settings.spreadDealOrders||{}),[settings.spread]:order};syncDealOrderField();saveLocal();setStatus('配札順を保存しました。次にカードを配る際に適用されます。')}catch(err){setStatus(err.message);syncDealOrderField();alert(err.message)}});
$('resetSpreadDealOrder').onclick=()=>{settings.spreadDealOrders={...(settings.spreadDealOrders||{})};delete settings.spreadDealOrders[settings.spread];syncDealOrderField();saveLocal();setStatus('このスプレッドの配札順を番号順に戻しました。')};
$('playingOrientationMarks').onchange=e=>{settings.playingOrientationMarks=e.target.checked;render();saveLocal()};
$('reversals').onchange=e=>{
 setDeckReversals(e.target.value==='both');
 if(dualSession){
  // Preferences belong to deck IDs across workspaces. Copy the preference
  // to other independent tables without touching any of their physical cards.
  if(isIndependentTables()){
   const deckId=settings.deckId,choice=settings.reversals;
   for(const table of Object.values(dualSession.tables)){
    const stored=table.savedSettings;
    if(!stored)continue;
    stored.reversalsByDeck={...(stored.reversalsByDeck||{}),[deckId]:choice};
    if(table.deckId===deckId)stored.reversals=choice;
   }
  }
  // Keep cards on the table untouched; only the undealt stock adopts the
  // newly selected orientation policy.
  if(!settings.reversals)state.deck=state.deck.map(c=>({...c,reversed:false}));
  render();dualSave();
  setStatus(settings.reversals?'このデッキで正逆位置を使用します。':'このデッキの未配札カードを正位置に揃えました。配置済みのカードは維持します。');
 }else initialize();
};$('altarToggle').onchange=e=>{settings.altar=e.target.checked;render();saveLocal()};$('quickFrames').onclick=()=>{setFrameVisibility(settings.framesVisible===false);setStatus(settings.framesVisible?'配置枠を再表示しました。':'配置枠を非表示にしました。')};$('presetSnapToggle').onclick=()=>{settings.presetSnap=settings.presetSnap===false;syncPresetSnap();saveLocal();setStatus('配置枠への吸着：'+(settings.presetSnap?'ON':'OFF'));};$('initialOrder').onchange=e=>{settings.initialOrder=e.target.value;saveLocal();setStatus('デッキの初期状態を設定しました。')};$('cutCountSetting').onchange=e=>{settings.cutCount=Number(e.target.value);updateStandaloneAvailability();saveLocal()};$('dealAnimation').onchange=e=>{settings.dealAnimation=TabulaDealAnimation.normalize(e.target.value);e.target.value=settings.dealAnimation;saveLocal();setStatus('配札演出を「'+TabulaDealAnimation.MODES[settings.dealAnimation]+'」に変更しました。')};$('dealSkipFirst').onchange=e=>{const n=Math.max(0,Math.min(77,Math.trunc(Number(e.target.value)||0)));settings.dealSkipFirst=n;e.target.value=n;updateDealRuleSummary();saveLocal();setStatus('配札前の除外枚数を設定しました。')};$('dealSkipSchedule').onchange=e=>{try{parseDealSchedule(e.target.value);settings.dealSkipSchedule=e.target.value.trim();$('dealRuleStatus').textContent='除外タイミングを保存しました。';updateDealRuleSummary();saveLocal()}catch(err){$('dealRuleStatus').textContent=err.message;e.target.value=settings.dealSkipSchedule||''}};$('quickWashDirection').onchange=e=>{settings.quickWashDirection=e.target.value;updateStandaloneAvailability();saveLocal()};$('quickWashRounds').onchange=e=>{settings.quickWashRounds=Math.max(1,Math.min(10,Number(e.target.value)||1));e.target.value=settings.quickWashRounds;saveLocal()};$('crossLabelLayer').onchange=e=>{settings.crossLabelLayer=e.target.value;render();saveLocal()};$('shuffleMethod').onchange=e=>{settings.shuffleMethod=e.target.value;recipes.find(r=>r.id==='single').steps[0].method=e.target.value;recipeId='single';syncRecipes();saveLocal();setStatus('シャッフル方式を変更しました。')};$('newSessionStandalone').onclick=()=>TabulaToolReadings.restart(activeReadingAdapter());$('quickWash').onclick=()=>runWashQuick();const quickShuffleChoice=document.createElement('select');quickShuffleChoice.id='quickShuffleChoice';quickShuffleChoice.setAttribute('aria-label','卓上のシャッフル手順を選択');quickShuffleChoice.title='シャッフル手順を選択';const shuffleButton=$('quickShuffle');const shuffleGroup=document.createElement('div');shuffleGroup.className='quick-action-choice';shuffleButton.before(shuffleGroup);shuffleGroup.append(shuffleButton,quickShuffleChoice);quickShuffleChoice.onchange=()=>{const value=quickShuffleChoice.value;if(value==='__edit__'){syncRecipes();recipeEditor();return}if(value.startsWith('method:')){const method=value.slice(7);settings.shuffleMethod=method;const single=recipes.find(r=>r.id==='single');if(single){if(!single.steps.length)single.steps=[shuffleStepDefaults(method)];else single.steps[0].method=method}recipeId='single';$('shuffleMethod').value=method}else if(value.startsWith('recipe:')){recipeId=value.slice(7)}$('shuffleRecipe').value=recipeId;syncRecipes();saveLocal();setStatus('シャッフル手順を切り替えました。')};syncRecipes();$('quickShuffle').onclick=()=>runRecipe(false);$('quickCut').onclick=()=>cutModal(true);$('quickDeal').onclick=dealAuto;let openingBusy=false,openingStopRequested=false;
function syncOpeningControls(){
 const button=$('quickOpen');
 if(!button)return;
 button.disabled=false;
 button.title=openingBusy?'オープンを中断（すでに開いた札は維持）':'配札した伏せ札を順番に開く';
 const spans=button.querySelectorAll('span');
 if(spans[0])spans[0].textContent=openingBusy?'■':'◉';
 if(spans[1])spans[1].textContent=openingBusy?'中断':'オープン';
}
function startOpening(){
 openingBusy=true;openingStopRequested=false;syncOpeningControls();
 $('quickRevealAll').disabled=true;
}
function finishOpening(){
 sequentialOpening=false;
 openingBusy=false;openingStopRequested=false;syncOpeningControls();
 $('quickRevealAll').disabled=false;
}
function stopOpening(){
 if(!openingBusy)return;
 openingStopRequested=true;
 setStatus('オープンの中断を受け付けました。');
}
function openSequentially(){
 if(openingBusy)return;
 const closed=[...state.placed.filter(p=>!p.faceUp&&!p.auxiliaryPile).sort((a,b)=>(a.slot??999)-(b.slot??999)),...TabulaTablePiles.closedTopCards(state)];
 if(!closed.length){setStatus('開ける伏せ札がありません。');return}
 startOpening();
 sequentialOpening=true;
 const basePace={silent:330,ritual:760,mystic:470,psychic:430}[settings.effectPreset]||500;
 const pace=effectiveOpenMode()==='quick'?Math.max(110,Math.round(basePace/2)):basePace;
 let index=0;
 function step(){
  if(openingStopRequested){
   finishOpening();render();saveLocal();
   setStatus('オープンを中断しました（'+index+'/'+closed.length+'枚）。もう一度押すと残りを開きます。');
   return;
  }
  if(index>=closed.length){
   finishOpening();render();maybeTriggerCompletionEffect();saveLocal();
   setStatus(closed.length+'枚を開きました。');
   return;
  }
  closed[index].faceUp=true;index++;play('flip');render();saveLocal();
  setStatus('カードを開いています：'+index+'/'+closed.length+'枚');
  const lastCardPause=index===closed.length&&usesOrdinaryOpenFinale()&&settings.effectPreset!=='silent'?350:0;
  setTimeout(step,Math.max(pace,lastCardPause));
 }
 step();
}
/* All spread selectors must use the same collect-or-cancel transaction.
   Never discard pile frames containing physical cards. */
function changeActiveSpread(nextSpread){
 if(spreadDealPreparing){setStatus('ディール手順の実行中はスプレッドを変更できません。');return false}
 if(nextSpread===settings.spread){if(nextSpread==='grandStar'){applySpreadCardSize(nextSpread);render();saveLocal()}syncSpreadShortcut();return true}
 if(dualBusy())return false;
 const attachedAltar=spreadLibrary.find(v=>v.id===nextSpread)?.altar;
 const occupied=state.placed.length||(state.removed||[]).length||(state.tablePiles||[]).some(p=>p.cards.length);
 if(occupied&&!confirm(dualSession
  ?'現在の卓の配札と束を山札に回収して展開法を変更しますか？ 他の卓は維持されます。'
  :'現在の配札と束を山札に戻して展開法を変更しますか？'))return false;
 const useAttachedAltar=!!attachedAltar&&confirm('このスプレッドにはアルターが付属しています。付属のアルターを使用しますか？\nキャンセルすると現在のアルターを維持します。');
 if(dualSession){
  if(occupied&&!dualCollect())return false;
 }else if(occupied&&!restoreDealWithoutPrompt())return false;
 // Do not discard cards if a future pile type cannot be recovered.
 if((state.tablePiles||[]).some(p=>p.cards.length)){setStatus('束にカードが残っています。展開法を変更できません。');return false}
 settings.spread=nextSpread;delete settings.spreadFigureOverride;
 if(useAttachedAltar)installAltarSettings(attachedAltar);
 delete state.waiteFacing;delete state.spreadDealProgress;
 resetFramesForSpread(nextSpread);
 state.tablePiles=[];
 initializePresetFrames(state,nextSpread);
 $('spread').value=nextSpread;
 syncSpreadShortcut();
 applySpreadCardSize(nextSpread);
 syncDealOrderField();
 render();saveLocal();
 return true;
}
function recoverCardStock(checkpoint){
 try{state.deck=TabulaPhysicalIdentity.recoveredStock(state,{checkpoint,sources:liveCombinedRegistry()?.sources??null})}
 catch(e){setStatus('個体の整合性を確認できず、回収を中止しました：'+e.message);return false}
 state.tablePiles=[];state.placed=[];state.selected=null;state.completionShown=false;state.dealCheckpoint=null;state.removed=[];render();saveLocal();return true;
}
function restoreDealWithoutPrompt(){if(dualSession){setStatus('先に「カードを回収」を実行してください。');return false}if(!state.placed.length&&!(state.removed||[]).length&&!(state.tablePiles||[]).some(p=>p.cards.length))return false;return recoverCardStock(true)}
function collectForNextReading(){if(dualSession){dualCollect();return}if(!state.placed.length&&!(state.removed||[]).length&&!(state.tablePiles||[]).some(p=>p.cards.length)){setStatus('回収するカードがありません。');return}if(recoverCardStock(false))setStatus('配札と除外カードを回収しました。')}
function returnPositions(){
 const slots=getSlots();
 const piles=(state.tablePiles||[]).filter(pile=>Number.isInteger(pile.slot)&&slots[pile.slot]);
 if(!state.placed.length&&!piles.length){setStatus('戻すカードがありません。');return}
 for(const card of state.placed){
  const position=TabulaObjectEngine.originPose(slots[card.slot]||card.origin);
  if(!position)continue;
  Object.assign(card,position,{manualMoved:false,dragOrder:0});
 }
 for(const pile of piles){
  const position=TabulaObjectEngine.originPose(slots[pile.slot]);
  if(position)Object.assign(pile,position,{manualMoved:false});
 }
 render();saveLocal();setStatus('卓のカード位置を元に戻しました。');
}
$('quickPositions').onclick=returnPositions;
$('addTablePile').onclick=()=>{
 if(dualSession||spreadWorkbench){setStatus('束の自由操作は現在、単独卓で利用できます。');return}
 pilePlacementArmed=!pilePlacementArmed;
 $('addTablePile').setAttribute('aria-pressed',String(pilePlacementArmed));
 $('addTablePile').lastElementChild.textContent=pilePlacementArmed?'配置をやめる':'＋ 束を置く';
 $('zone').classList.toggle('pile-placement-armed',pilePlacementArmed);
 setStatus(pilePlacementArmed?'卓上の好きな場所をクリックして、空の束を作成してください。':'束の配置を終了しました。');
 if(pilePlacementArmed){blocked=false;oneFingerPan=null;suppressClickUntil=0;$('surface').scrollIntoView({block:'center',behavior:'instant'});}
};
$('surface').addEventListener('click',e=>{
 if(!pilePlacementArmed||dualSession||spreadWorkbench)return;
 if(e.target.closest('.table-pile,.deck,button'))return;
 const bounds=$('zone').getBoundingClientRect();
 if(e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom)return;
 e.preventDefault();e.stopImmediatePropagation();
 const pt=tablePoint(e.clientX,e.clientY);
 TabulaTablePiles.create(state,pt.x,pt.y);
 pilePlacementArmed=false;$('zone').classList.remove('pile-placement-armed');
 $('addTablePile').setAttribute('aria-pressed','false');$('addTablePile').lastElementChild.textContent='＋ 束を置く';
 render();saveLocal();setStatus('空の束を作成しました。札をドラッグして重ねられます。');
},true);

$('quickReturn').onclick=()=>{if(!state.placed.length&&!(state.removed||[]).length&&!(state.tablePiles||[]).some(p=>p.cards.length)){setStatus('戻す配札がありません。');return}if(confirm('配札前の山札の順番と正逆位置を復元しますか？')){restoreDealWithoutPrompt();setStatus('配札前の山札に戻しました。')}};
$('quickCollect').onclick=()=>{if(confirm('卓上のカードを配札順に回収して、同じデッキで次の占いを続けますか？'))collectForNextReading()};
$('quickFaceDown').onclick=()=>{state.placed.forEach(p=>p.faceUp=false);state.completionShown=false;render();saveLocal()};
function revealAllAtOnce(){
 if(document.getElementById('physicalCutOverlay')){setStatus('カット中はカードを開けません。');return;}
 if(openingBusy)return;
 const closed=state.placed.filter(p=>!p.faceUp&&!p.auxiliaryPile);
 if(!closed.length){setStatus('開ける伏せ札がありません。');return}
 closed.forEach(p=>{p.faceUp=true});
 // Instant reveal matches "all face down": no sound or completion effects.
 render();saveLocal();
 setStatus(closed.length+'枚を一度に開きました。');
}
async function revealAllFloating(){
 if(openingBusy)return;
 const targets=state.placed.map((card,index)=>({card,index})).filter(item=>!item.card.faceUp&&!item.card.auxiliaryPile);
 const piles=TabulaTablePiles.closedTopCards(state);
 const total=targets.length+piles.length;
 if(!total){setStatus('開ける伏せ札がありません。');return}
 startOpening();
 prepareOpeningSound();
 try{
  // Commit face-up DOM first. Both faces now exist, so CSS can animate a
  // real back-to-front 3-D flip rather than rotating a back-only card.
  targets.forEach(({card})=>{card.faceUp=true});
  piles.forEach(card=>{card.faceUp=true});
  render();saveLocal();
  const animated=[];
  if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
   for(const {index} of targets){
    const node=$('zone').querySelector('.card[data-index="'+index+'"]');
    if(node){node.classList.add('simultaneous-opening');animated.push(node)}
   }
   for(const card of piles){
    const node=[...$('zone').querySelectorAll('.table-pile-top')].find(el=>
     el.dataset.instanceId===(card.instanceId||'')&&el.classList.contains('is-face-up'));
    if(node){node.classList.add('simultaneous-opening');animated.push(node)}
   }
   if(animated.length)await new Promise(resolve=>setTimeout(resolve,860));
  }
  for(const node of animated)if(node.isConnected)node.classList.remove('simultaneous-opening');
  play('flip'); // One shared landing sound, regardless of card count.
  if(openingStopRequested)setStatus('オープンの演出を中断しました。開いた札は維持されます。');
  else{setStatus(total+'枚を一斉に開きました。');maybeTriggerCompletionEffect();}
 }finally{
  finishOpening();
 }
}

// Gentle opening presets designed to accompany PETAL and SPIRAL dealing.
// Keep card coordinates, rotations and reversed flags untouched. In BLOOM,
// schedule every flip on the same rendered DOM so adjacent reveals overlap.
async function openCeremonially(mode){
 if(openingBusy)return;
 const targets=state.placed.map((card,index)=>({card,index}))
  .filter(({card})=>!card.faceUp&&!card.auxiliaryPile)
  .sort((a,b)=>(a.card.slot??999)-(b.card.slot??999)||a.index-b.index);
 const piles=TabulaTablePiles.closedTopCards(state);
 const total=targets.length+piles.length;
 if(!total){setStatus('開ける伏せ札がありません。');return}
 const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const duration=mode==='bloom'?1350:1050,interval=125;
 const entries=[...targets.map(({card,index})=>({card,index})),...piles.map(card=>({card,pile:true}))];
 const animateEntry=(entry,delay=0)=>{
  const node=entry.pile
   ?[...$('zone').querySelectorAll('.table-pile-top')].find(el=>el.dataset.instanceId===(entry.card.instanceId||'')&&el.classList.contains('is-face-up'))
   :$('zone').querySelector('.card[data-index="'+entry.index+'"]');
  if(!node)return;
  node.style.setProperty('--ceremonial-delay',delay+'ms');
  node.classList.add('ceremonial-opening');
  // The flipped inner face and the raised pile finish on different nodes.
  // Listen to the actual landing rather than guessing a timeout.
  const landingNode=entry.pile?node:node.querySelector('.card-inner');
  soundAtAnimationEnd(landingNode,entry.pile?(mode==='bloom'?'tabula-bloom-pile-gust':'tabula-ceremonial-pile'):(mode==='bloom'?'tabula-bloom-gust':'tabula-ceremonial-turn'),mode==='bloom'?.55:1);
  if(mode==='bloom'){
   // A nearly simultaneous gust: coherent left-to-right wind, with tiny
   // deterministic differences so the cards do not move mechanically alike.
   const order=entry.index??entries.indexOf(entry);
   const drift=24+(order%5)*4;
   node.style.setProperty('--bloom-wind',drift+'px');
   node.style.setProperty('--bloom-wind-half',Math.round(drift*.5)+'px');
   node.style.setProperty('--bloom-tilt',((order%3)-1)*5+'deg');
   node.classList.add('bloom-opening');
  }
 };
 startOpening();
 prepareOpeningSound();
 $('zone').classList.add('ceremonial-opening-active');
 try{
  if(mode==='bloom'){
   entries.forEach(({card})=>{card.faceUp=true});
   render();saveLocal();
   if(!reduced){
    // Shuffle the reveal order on each invocation. Keep the existing
    // overlapping 125ms stagger, flip trajectories, and card state intact.
    const wave=[...entries];
    for(let i=wave.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));
     [wave[i],wave[j]]=[wave[j],wave[i]];
    }
    wave.forEach((entry,i)=>animateEntry(entry,i*interval));
    setStatus('BLOOM — 札がランダムな順番で開いています。');
    await new Promise(resolve=>setTimeout(resolve,duration+(entries.length-1)*interval+70));
    if(openingStopRequested){setStatus('BLOOMの演出を中断しました。開いた札は維持されます。');return;}
   }
  }else{
   for(let i=0;i<entries.length;i++){
    const entry=entries[i];
    entry.card.faceUp=true;
    render();saveLocal();
    if(!reduced){
     animateEntry(entry);
     setStatus('FLOAT — 浮遊反転：'+(i+1)+' / '+total+'枚');
     await new Promise(resolve=>setTimeout(resolve,duration+30));
    }
    if(openingStopRequested)break;
   }
  }
  if(openingStopRequested){render();saveLocal();setStatus('FLOATのオープンを中断しました。残りの伏せ札から再開できます。');return;}
  setStatus(total+'枚を'+(mode==='bloom'?'BLOOM（開花）':'FLOAT（浮遊反転）')+'で開きました。');
  render();saveLocal();maybeTriggerCompletionEffect();
 }finally{
  $('zone').classList.remove('ceremonial-opening-active');
  finishOpening();
 }
}
function spreadOpenMode(){return settings.spread==='one'?'revelation':spreadLibrary.find(v=>v.id===settings.spread)?.openMode}
function effectiveOpenMode(){return TabulaSpreadStore.resolveOpenMode(settings.openMode,settings.spread,spreadLibrary.find(v=>v.id===settings.spread))}
function syncOpenMode(){const el=$('tableOpenMode');if(el){el.value=effectiveOpenMode();el.disabled=TabulaSpreadStore.OPEN_MODES.includes(spreadOpenMode());el.title=el.disabled?'このスプレッドで指定されたオープン方式':'通常使用するオープン方式'}}
function singleRevelationEligible(card){return !spreadWorkbench&&!inspectionEnabled()&&!card.faceUp&&effectiveOpenMode()==='revelation'}
function revealSingleCard(card,node,beforeUndo,onDone=null){
 if(!singleRevelationEligible(card)||!node||TabulaObjectView.revealActive())return false;
 const detail=physicalCardDetail(card);if(!detail)return false;
 const face=cardRevelationFace(detail.display,detail.options);
 const back=TabulaObjectView.element('div','card-revelation-back');
 const original=node.querySelector('.face.back');
 if(original){const copy=original.cloneNode(true);copy.classList.add('card-revelation-back-art');back.append(copy)}
 if(card.reversed)face.classList.add('reversed');
 const tone=settings.effectPreset==='psychic'?'cool':'warm';
 prepareOpeningSound();
 return TabulaObjectView.revealObject({origin:node,area:$('surface'),face,back,...TabulaToolEffects.revelation({preset:settings.effectPreset,tone,eligible:coreTargetCount()===1&&state.placed.length===1&&!(state.tablePiles||[]).some(p=>p.cards.length)}),onReveal:()=>{card.faceUp=true;if(coreTargetCount()===1&&state.placed.length===1&&isCoreSpreadOpen())state.completionShown=true;play('flip');if(!onDone)rememberTableUndo(beforeUndo);saveLocal()},onClose:({cancelled=false}={})=>{render();if(onDone)onDone(cancelled);else{maybeTriggerCompletionEffect();saveLocal()}}});
}
function openByRevelation(){
 const initial=state,spread=settings.spread,undo=captureTableUndo();
 const entries=[...state.placed.map((card,index)=>({card,index,slot:card.slot})).filter(e=>!e.card.faceUp&&!e.card.auxiliaryPile),...(state.tablePiles||[]).filter(p=>p.cards[0]&&!p.cards[0].faceUp).map(p=>({card:p.cards[0],pile:p.id,slot:p.slot}))].sort((a,b)=>(a.slot??999)-(b.slot??999));
 if(!entries.length){setStatus('開ける伏せ札がありません。');return}
 startOpening();sequentialOpening=true;let i=0,changed=false;
 function finish(cancelled){finishOpening();if(state!==initial||settings.spread!==spread)return;render();if(changed)rememberTableUndo(undo);maybeTriggerCompletionEffect();saveLocal();setStatus(cancelled?'オープンを中断しました。':'伏せ札を開きました。')}
 function next(cancelled=false){
  if(cancelled||openingStopRequested||state!==initial||settings.spread!==spread)return finish(true);
  if(i>=entries.length)return finish(false);
  const e=entries[i++];if(e.card.faceUp)return next();
  const node=e.pile?[...$('zone').querySelectorAll('.table-pile-top')].find(n=>n.dataset.instanceId===e.card.instanceId):$('zone').querySelector('.card[data-index="'+e.index+'"]');
  if(!revealSingleCard(e.card,node,null,stop=>{changed=changed||e.card.faceUp;next(stop)})){setStatus('札の浮上位置を取得できませんでした。');finish(true)}
 }
 next();
}
function openWithSelectedMode(){
 if(document.getElementById('physicalCutOverlay')){setStatus('カット中はカードを開けません。');return;}
 if(openingBusy){stopOpening();return;}
 if(TabulaObjectView.revealActive())return;
 const mode=effectiveOpenMode();
 if(mode==='revelation')return openByRevelation();
 if(mode==='all')return revealAllFloating();
 if(mode==='float'||mode==='bloom')return openCeremonially(mode);
 return openSequentially();
}
$('quickRevealAll').onclick=revealAllAtOnce;
$('quickOpen').onclick=openWithSelectedMode;$('shuffleRecipe').onchange=e=>{recipeId=e.target.value;syncRecipes();saveLocal();setStatus('シャッフル手順を切り替えました。')};$('editRecipe').onclick=recipeEditor;$('deleteRecipe').onclick=()=>{if(recipeId==='single'){setStatus('標準手順は削除できません。');return}recipes=recipes.filter(r=>r.id!==recipeId);recipeId='single';syncRecipes();saveLocal();setStatus('登録した手順を削除しました。')};$('openAltarLibrary').onclick=openAltarLibrary;$('altarShortcut').onchange=e=>openAltarShortcut(e.target.value);$('openEnvironmentLibrary').onclick=openEnvironmentLibrary;$('exportEnvironment').onclick=exportEnvironment;$('exportAll').onclick=exportAllData;$('importExternal').onclick=()=>{$('externalFile').click()};$('externalFile').onchange=e=>{const f=e.target.files?.[0];e.target.value='';readExternalFile(f)};$('snapshotSave').onclick=saveSnapshotModal;$('quickSnapshotSave').onclick=saveSnapshotModal;$('quickSnapshotList').onclick=compareModal;$('snapshotAgain').onclick=saveAndAgain;$('snapshotList').onclick=compareModal;$('resetSettings').onclick=resetSettingsAction;$('resetEverything').onclick=resetEverythingAction;$('save').onclick=()=>{saveLocal();setStatus('現在の卓をブラウザー内に保存しました。')};$('restore').onclick=restoreLocal;$('modalClose').onclick=closeModal;$('modalBg').onclick=e=>{ /* 背景クリックでは閉じない。入力欄のテキスト選択・ドラッグ時の誤終了を防ぐ。 */ };function defaultCardSize(){return window.innerWidth<=780?1.75:1.3}
const validCardSize=TabulaStorage.validCardSize;
const {builtinSpreadCardSizes}=TabulaCatalog;function spreadCardSize(id){const stored=spreadLibrary.find(v=>v.id===id);if(validCardSize(stored?.cardSize))return stored.cardSize;const built=builtinSpreadCardSizes[id];if(built)return window.innerWidth<=780?built.mobile:built.desktop;return defaultCardSize()}
function syncCardSizeButtonState(){
 if(window.TabulaLotWorkspace?.isActive()){window.TabulaLotWorkspace.syncToolbar();return}
 if(document.body.classList.contains("tabula-dice-mode"))return;
 window.TabulaToolSize.paint({percent:Math.round(zoom*100),minReached:zoom<=.800001,maxReached:zoom>=2.299999});
}
function updateCardSizeQuickValue(){if(window.TabulaLotWorkspace?.isActive()){window.TabulaLotWorkspace.syncToolbar();return}if(document.body.classList.contains('tabula-dice-mode'))return;window.TabulaToolSize.value(Math.round(zoom*100));}function setCardSize(value,persist=true){const previousZoom=zoom;zoom=validCardSize(value)?value:defaultCardSize();if(previousZoom!==zoom&&persist&&sharedScaleLocked()){syncSharedDiceScale();window.TabulaLotWorkspace?.syncTableScale?.()}updateCardSizeQuickValue();syncCardSizeButtonState();for(const id of ['cardSizeScale','spreadCardSize']){const input=$(id);if(input)input.value=zoom;}if(persist){settings.cardSize=zoom;try{localStorage.setItem('tabula_card_size_v2',String(zoom))}catch(e){}}}
function syncSharedDiceScale(){
 const saved=mainToolState.dice;
 if(!saved)return;
 const next=window.TabulaDiceTable?.syncTableScale?.(saved);
 if(next){mainToolState.dice=next;storeMainTool()}
}
function sharedScaleLocked(){return sharedSurfaceEnabled()&&!spreadWorkbench&&(parkedCardTools.tools.some(t=>t.id!==liveCardInstanceId)||!!mainToolState.dice||isDiceTool(activeToolId())||transientLotTool||window.TabulaLotWorkspace?.isPresent?.())}
function applySpreadCardSize(id,persist=true){if(!sharedScaleLocked())setCardSize(spreadCardSize(id),persist)}

/* Card magnification is distinct from the table-camera zoom. One shared entry
   handles desktop controls and applies the same value with or without tables. */
function changeDesktopCardSize(delta,reset=false){
 if(window.TabulaLotWorkspace?.isActive()&&!sharedScaleLocked()){window.TabulaLotWorkspace.changeSize(delta,reset);return}
 if(document.body.classList.contains('tabula-dice-mode')&&!sharedScaleLocked()){
  window.TabulaDiceTable?.changeSize(Math.round(delta*200),reset);
  return;
 }
 if(sharedScaleLocked()&&(window.TabulaDiceTable?.busy?.()||window.TabulaDiceTable?.inspectionActive?.()||window.TabulaLotWorkspace?.preferencesBusy?.()||window.TabulaLotWorkspace?.inspectionActive?.()||TabulaObjectView.revealActive()))return;
 const before=zoom;
 const next=reset?(sharedScaleLocked()?1:spreadCardSize(settings.spread)):
  Math.max(.8,Math.min(2.3,Math.round((zoom+delta)*100)/100));
 setCardSize(next);
 if(zoom===before&&!reset){setStatus('カードサイズは'+(delta>0?'最大':'最小')+'倍率です（'+Math.round(zoom*100)+'%）。');return}
 render();
 applyTableCamera();
 if(!spreadWorkbench)saveLocal();
 setStatus('カードサイズを'+Math.round(zoom*100)+'%に変更しました。');
}
function bindCardSizeControls(){
 const actions={zoomIn:()=>changeDesktopCardSize(.1),zoomOut:()=>changeDesktopCardSize(-.1),
  zoomReset:()=>changeDesktopCardSize(0,true)};
 for(const [id,action] of Object.entries(actions)){
  const button=$(id);
  if(!button)throw Error('カードサイズ操作ボタンが見つかりません：'+id);
  button.type='button';
  button.onclick=event=>{event.preventDefault();action()};
 }
 syncCardSizeButtonState();
}
window.addEventListener('tabula:card-size',()=>{if(!window.TabulaLotWorkspace?.isActive()&&!document.body.classList.contains('tabula-dice-mode'))window.TabulaToolSize.caption('札',null);updateCardSizeQuickValue();syncCardSizeButtonState()});
bindCardSizeControls();const deck=$('deck');
const deckB=document.createElement('div');deckB.id='deckB';deckB.className='deck dual-second-deck';deckB.title='デッキB：クリックで配札、ドラッグで配札';deckB.hidden=true;
const labelA=document.createElement('span');labelA.className='dual-deck-identity';labelA.textContent='A';deck.append(labelA);
const labelB=document.createElement('span');labelB.className='dual-deck-identity';labelB.textContent='B';deckB.append(labelB);deck.after(deckB);
// The move handle is separate from deck dragging, which still deals a card.
// Coordinates are relative to the table surface and persist with the workspace.
const deckMoveHandle=document.createElement('button');
deckMoveHandle.type='button';
deckMoveHandle.className='deck-move-handle';
deckMoveHandle.textContent='✥';
deckMoveHandle.title='ここをドラッグして山札を移動';
deckMoveHandle.setAttribute('aria-label','山札を移動する（ドラッグ）');
deck.append(deckMoveHandle);
function applyDeckPosition(){
  const position=dualSession?(dualSession.deckPositions?.[dualSession.mixed?'mixed':'A']||null):settings.deckPosition;
  const pile=$('deck'),surface=$('surface');
  if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y)){
    for(const prop of ['left','top','right','bottom'])pile.style.removeProperty(prop);
    return;
  }
  const sw=surface.offsetWidth||1,sh=surface.offsetHeight||1;
  // Keep previously saved deck coordinates, but clamp them to the inner cloth
  // after a card-size change. The outer card shadow also needs breathing room.
  const inset=18;
  const x=Math.max(100*inset/sw,Math.min(Number(position.x),100*Math.max(inset,sw-pile.offsetWidth-inset)/sw));
  const y=Math.max(100*inset/sh,Math.min(Number(position.y),100*Math.max(inset,sh-pile.offsetHeight-inset)/sh));
  pile.style.left=x+'%';pile.style.top=y+'%';pile.style.right='auto';pile.style.bottom='auto';
}
let deckMove=null;
deckMoveHandle.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  e.preventDefault();e.stopPropagation();
  const surface=$('surface'),rect=surface.getBoundingClientRect();
  deckMove={pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,
    x:deck.offsetLeft,y:deck.offsetTop,
    scaleX:rect.width/(surface.offsetWidth||1),scaleY:rect.height/(surface.offsetHeight||1)};
  deckMoveHandle.setPointerCapture(e.pointerId);
});
deckMoveHandle.addEventListener('pointermove',e=>{
  if(!deckMove||deckMove.pointerId!==e.pointerId)return;
  e.preventDefault();e.stopPropagation();
  const surface=$('surface'),sw=surface.offsetWidth||1,sh=surface.offsetHeight||1;
  const x=Math.max(0,Math.min(sw-deck.offsetWidth,deckMove.x+(e.clientX-deckMove.startX)/(deckMove.scaleX||1)));
  const y=Math.max(0,Math.min(sh-deck.offsetHeight,deckMove.y+(e.clientY-deckMove.startY)/(deckMove.scaleY||1)));
  if(dualSession){dualSession.deckPositions??={};dualSession.deckPositions[dualSession.mixed?'mixed':'A']={x:100*x/sw,y:100*y/sh}}else settings.deckPosition={x:100*x/sw,y:100*y/sh};
  applyDeckPosition();
});
function finishDeckMove(e){
  if(!deckMove||deckMove.pointerId!==e.pointerId)return;
  e.stopPropagation();deckMove=null;saveLocal();
}
deckMoveHandle.addEventListener('pointerup',finishDeckMove);
deckMoveHandle.addEventListener('pointercancel',finishDeckMove);
deckMoveHandle.addEventListener('lostpointercapture',()=>{if(deckMove){deckMove=null;saveLocal()}});
deckMoveHandle.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});
// A lightweight preview follows the finger while drawing a card from the deck.
// The actual card is removed from the deck only when released over the table.
let deckPreview=null;
let deckHoverTarget=null;
function clearDeckHoverTarget(){
 if(deckHoverTarget){deckHoverTarget.classList.remove('deck-stack-hover');deckHoverTarget=null}
}
function updateDeckHoverTarget(e){
 const next=(!dualSession&&!spreadWorkbench&&dragMoved)
  ? [...$('zone').querySelectorAll('.card[data-index]')].filter(node=>{
      const r=node.getBoundingClientRect();
      return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    }).sort((a,b)=>(Number(state.placed[Number(b.dataset.index)]?.dragOrder)||Number(b.dataset.index))-(Number(state.placed[Number(a.dataset.index)]?.dragOrder)||Number(a.dataset.index)))[0]||null
  : null;
 if(next===deckHoverTarget)return;
 clearDeckHoverTarget();
 if(next){deckHoverTarget=next;next.classList.add('deck-stack-hover')}
}
function clearDeckPreview(){clearDeckHoverTarget();if(deckPreview){deckPreview.remove();deckPreview=null}}
function moveDeckPreview(e){if(!deckPreview)return;deckPreview.style.left=e.clientX+'px';deckPreview.style.top=e.clientY+'px'}
function beginDeckPreview(e){
  if(deckPreview)return;
  const m=metrics();
  deckPreview=document.createElement('div');
  deckPreview.className='deck-drag-preview';
  deckPreview.style.width=m.w*tableCamera.scale+'px';deckPreview.style.height=m.h*tableCamera.scale+'px';
  deckPreview.innerHTML='<span class="face back" aria-hidden="true"></span>';
  const source=dualSession?.mixed?state.deck[0]?.sourceDeck:dualSession?.activePile;
  physicalBackPresentation(deckPreview.firstElementChild,state.deck[0],source);
  if(dualSession)deckPreview.dataset.backTone=dualBackTone(source);
  deckPreview.dataset.appearance=liveCombinedRegistry()?appearanceForCard(state.deck[0]):appearanceForPile(source);if(deckPreview.dataset.appearance==='worn')deckPreview.dataset.wearVariant=wearVariant(state.deck[0]);
  document.body.append(deckPreview);moveDeckPreview(e);
}
function activeStockElement(){
 return $(dualSession?.activePile==='B'&&!isIndependentTables()?'deckB':'deck');
}
function installPileInteraction(pile,source){
pile.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(dualSession&&!isIndependentTables()&&!dualSession.mixed&&source!==dualSession.activePile){if(dualBusy())return;dualSwitchPile(source)}
  if(!state.deck.length)return;
  drag={type:'deck',startX:e.clientX,startY:e.clientY,pointerId:e.pointerId};recordTiltSample(drag,e);
  dragMoved=false;
  pile.setPointerCapture(e.pointerId);
});
pile.addEventListener('pointermove',e=>{
  if(drag?.type!=='deck'||drag.pointerId!==e.pointerId)return;
  if(!dragMoved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>8){
    dragMoved=true;beginDeckPreview(e);
  }
  if(dragMoved){recordTiltSample(drag,e);moveDeckPreview(e);updateDeckHoverTarget(e);}
});
pile.addEventListener('pointerup',e=>{
  if(drag?.type!=='deck'||drag.pointerId!==e.pointerId)return;
  recordTiltSample(drag,e);
  const releasedDrag=drag;
  drag=null;clearDeckPreview();
  if(!dragMoved){
   if(settings.spread==='fourSeasons'){
    if(autoDealBusy||openingBusy||fourSeasonsHandGuard())return;
    const next=nextDealSlot();
    if(next>=0)drawAt(next);
    else revealFourSeasonsStock(pile);
   }else drawAt();
   return;
  }
  if(fourSeasonsHandGuard())return;
  const r=$('zone').getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,y=(e.clientY-r.top)/r.height*100;
  if(x<0||x>100||y<0||y>100)return;
  // A stock card may land directly on an existing pile, without an
  // intermediate free card. Keep the stock-to-pile transfer atomic.
  const destination=canDropOnTablePile()?pileAtPoint(e.clientX,e.clientY):null;
  if(destination){
    if(!applyDealRemoval())return;
    // Turning stock into a talon reveals the card; other piles retain the deal setting.
    const recipient=TabulaTablePiles.find(state,destination);
    TabulaTablePiles.drawFromDeck(state,destination,TabulaTablePiles.roleOf(recipient)==='waste'||settings.dealFaceUp===true);
    play('deal');render();saveLocal();
    setStatus('山札から束の一番上へ1枚配札しました。');
    return;
  }
  // Dropping stock onto a single card makes a physical two-card pile,
  // without going through a second loose-card placement.
  if(!dualSession&&!spreadWorkbench){
   let targetIndex=-1,bestOrder=-Infinity;
   for(const node of $('zone').querySelectorAll('.card[data-index]')){
    const rect=node.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)continue;
    const index=Number(node.dataset.index),card=state.placed[index];
    if(!card)continue;
    const order=Number(card.dragOrder)||index;
    if(order>=bestOrder){targetIndex=index;bestOrder=order}
   }
   if(targetIndex>=0){
    if(!applyDealRemoval())return;
    try{
     TabulaTablePiles.stackFromDeck(state,targetIndex,settings.dealFaceUp===true);
     play('deal');render();saveLocal();
     setStatus('山札の1枚を単体の札に重ね、束を作りました。');
    }catch(error){setStatus(error.message)}
    return;
   }
  }
  const before=state.placed.length;
  if(settings.spread==='free'||getSlots().every((_,i)=>hasOccupiedSpreadSlot(i))){
    const p=snapFreePosition(x,y);
    drawAt(null,p.x,p.y,false);
  }else{
    const slots=getSlots(),available=slots.map((s,i)=>({...s,i})).filter(s=>!hasOccupiedSpreadSlot(s.i));
    const nearest=available.sort((a,b)=>(a.x-x)**2+(a.y-y)**2-(b.x-x)**2-(b.y-y)**2)[0];
    if(nearest)drawAt(nearest.i,null,null,false);
  }
  if(state.placed.length!==before+1)return;
  const card=state.placed[state.placed.length-1];
  const cardNode=$('zone').querySelector('.card[data-index="'+(state.placed.length-1)+'"]');
  startHandGlide(card,cardNode,releasedDrag);
  saveLocal();
});
pile.addEventListener('pointercancel',()=>{if(drag?.type==='deck')drag=null;clearDeckPreview()});
pile.addEventListener('lostpointercapture',()=>{clearDeckPreview();if(drag?.type==='deck')drag=null});
}
installPileInteraction(deck,'A');installPileInteraction(deckB,'B');
window.addEventListener('resize',render);
// Independent disclosure state; no navigation or form submission on toggle.
if((Number(settings.dealSkipFirst)||0)||(settings.dealSkipSchedule||'').trim())$('dealRulesDetails').open=true;


$('openHelp').addEventListener('click',async()=>{try{const content=await TabulaContent.read('manual.html','text');modal('<div class="help-popup-content"><h2>操作説明・仕様</h2>'+content+'</div>')}catch(e){console.warn('Manual load:',e);setStatus('操作説明を読み込めませんでした。もう一度お試しください。')}});


async function openAbout(){try{const publishedVersion=document.title.match(/TABULA SORTIUM v([0-9.]+(?: RC\d+)?)/)?.[1]||'unknown';modal(await TabulaContent.read('about.html','text'));$('aboutVersion').textContent='Version '+publishedVersion;$('aboutLegal').onclick=showAboutLegal}catch(e){console.warn('About load:',e);setStatus('Aboutを読み込めませんでした。')}}
async function showAboutLegal(){try{
 modal(await TabulaContent.read('copyright.html','text'));
 $('aboutBack').onclick=openAbout;
}catch(e){console.warn('Copyright load:',e);setStatus('著作権表記を読み込めませんでした。')}}
$('openAbout').addEventListener('click',openAbout);

document.querySelectorAll('.shell>aside .section').forEach((section,i)=>{const btn=section.querySelector('.section-toggle');const key='tabula_sortium_section_'+i;let closed=true;try{closed=localStorage.getItem(key)!=='open'}catch(e){}section.classList.toggle('is-collapsed',closed);btn.setAttribute('aria-expanded',String(!closed));btn.addEventListener('click',()=>{const next=!section.classList.contains('is-collapsed');section.classList.toggle('is-collapsed',next);btn.setAttribute('aria-expanded',String(!next));try{localStorage.setItem(key,next?'closed':'open')}catch(e){}})});
// TABULA TAROT image gallery; only the existing in-memory images are used.

// Render SVG as page content so its external image references remain loadable.
let artworkSerial=0;
function cardArtworkMarkup(source){
 if(!source.startsWith('data:image/svg+xml'))return `<img class="card-art" src="${source}" alt="" draggable="false">`;
 let svg=decodeURIComponent(source.slice(source.indexOf(',')+1));
 const prefix='card-art-'+(++artworkSerial)+'-';
 const ids=[...svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 for(const id of new Set(ids)){
  svg=svg.split('id="'+id+'"').join('id="'+prefix+id+'"');
  svg=svg.split('url(#'+id+')').join('url(#'+prefix+id+')');
  svg=svg.split('href="#'+id+'"').join('href="#'+prefix+id+'"');
 }
 return svg.replace('<svg ','<svg class="card-art" role="img" aria-label="カード" focusable="false" ');
}
function setCardArtwork(target,source){
 const template=document.createElement('template');template.innerHTML=cardArtworkMarkup(source);
 const node=template.content.firstElementChild;
 for(const attr of [...target.attributes])if(!['src','class','width','height'].includes(attr.name))node.setAttribute(attr.name,attr.value);
 node.classList.add(...target.classList);
 target.replaceWith(node);return node;
}

const GALLERY={visible:false,listed:[],focus:null,index:0,deckId:'builtin'};

/* Deck introductions are independent of card-level explanations.
   Built-ins retain their fixed defaults; text overrides and fold state are
   separate browser preferences. Custom decks store description with the deck. */
const BUILTIN_DECK_INTROS=Object.fromEntries(['simple','builtin',BUILTIN_PLAYING.id,BUILTIN_LENORMAND.id].map(id=>[id,'']));
TabulaContent.track(TabulaContent.read('decks/introductions.json').then(data=>{for(const id of Object.keys(BUILTIN_DECK_INTROS))if(typeof data?.[id]==='string')BUILTIN_DECK_INTROS[id]=data[id]}).catch(e=>console.warn('Deck introductions load:',e)));
const DECK_INTRO_OVERRIDES_KEY='tabula_deck_intro_overrides_v1';
const DECK_INTRO_FOLDS_KEY='tabula_deck_intro_folds_v1';
function readDeckIntroMap(key){
 try{const v=JSON.parse(localStorage.getItem(key)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}
}
let deckIntroOverrides=readDeckIntroMap(DECK_INTRO_OVERRIDES_KEY);
let deckIntroFolds=readDeckIntroMap(DECK_INTRO_FOLDS_KEY);
function deckIntroText(id=GALLERY.deckId){
 if(Object.hasOwn(BUILTIN_DECK_INTROS,id))
  return Object.hasOwn(deckIntroOverrides,id)?String(deckIntroOverrides[id]??''):BUILTIN_DECK_INTROS[id];
 const blueprint=blueprintFor(id);
 if(blueprint)return typeof blueprint.description==='string'?blueprint.description:'';
 const deck=deckLibrary.find(d=>d.id===id);
 return typeof deck?.description==='string'?deck.description:'';
}
function saveDeckIntroText(id,value){
 if(Object.hasOwn(BUILTIN_DECK_INTROS,id)){
  const next={...deckIntroOverrides,[id]:value};
  localStorage.setItem(DECK_INTRO_OVERRIDES_KEY,JSON.stringify(next));
  deckIntroOverrides=next;
  return;
 }
 const blueprint=blueprintFor(id);
 if(blueprint){
  TabulaDeckBlueprint.save({...blueprint,description:value});
  return;
 }
 const deck=deckLibrary.find(d=>d.id===id);
 if(!deck)throw Error('保存先のデッキが見つかりません。');
 const previous=deck.description;
 deck.description=value;
 if(!storeDeckLibrary()){
  if(previous===undefined)delete deck.description;else deck.description=previous;
  throw Error('デッキの保存に失敗しました。');
 }
}
function galleryDeckIntroRender(){
 const id=GALLERY.deckId,instrument=galleryInstrument(),text=(instrument?instrument.description||'':deckIntroText(id)).trim();
 const intro=$('galleryDeckIntro'),body=$('galleryDeckIntroBody'),toggle=$('galleryDeckIntroToggle');
 intro.hidden=!text;
 $('galleryDeckIntroText').textContent=text;
 const expanded=deckIntroFolds[id]!==true;
 body.hidden=!expanded;
 toggle.setAttribute('aria-expanded',String(expanded));
 $('galleryDeckIntroChevron').textContent=expanded?'⌃':'⌄';
 $('galleryDeckIntroEdit').textContent=text?'解説を編集':'解説を追加';
 $('galleryDeckIntroEdit').hidden=!!instrument;$('galleryDeckIntroDefault').hidden=!!instrument||!Object.hasOwn(BUILTIN_DECK_INTROS,id);
}
function galleryDeckIntroEditorClose(){
 $('galleryDeckIntroEditor').hidden=true;
 $('galleryDeckIntroEdit').setAttribute('aria-expanded','false');
 $('galleryDeckIntroStatus').textContent='';
}
function galleryDeckIntroEditorOpen(){
 $('galleryDeckIntroInput').value=deckIntroText();
 $('galleryDeckIntroEditor').hidden=false;
 $('galleryDeckIntroEdit').setAttribute('aria-expanded','true');
 $('galleryDeckIntroStatus').textContent='';
 $('galleryDeckIntroInput').focus();
}

const tarotGalleryFilters=Array.from($('cardGalleryFilter').options,o=>[o.value,o.text]);
const playingGalleryFilters=[['all','全54枚'],['pip','数札40枚'],['court','人物札12枚'],
 ['joker','ジョーカー2枚'],...BUILTIN_PLAYING.suits.map(s=>[s.id,s.name+'13枚'])];
function galleryBlueprint(){return blueprintFor(GALLERY.deckId)}
function galleryPlaying(){return isPlayingBlueprint(galleryBlueprint())}
function updateGalleryNumberControls(){
 const panel=document.querySelector('.face-preferences');
 if(!panel)return;
 const blueprint=galleryBlueprint();
 const category=isPlayingBlueprint(blueprint)?'playing':isLenormandBlueprint(blueprint)?'lenormand':'tarot';
 for(const select of panel.querySelectorAll('select[data-face]')){
  const type=select.dataset.face;
  select.closest('label').hidden=category==='tarot'?(type!=='major'&&type!=='pip'):type!==category;
 }
 panel.hidden=false;
}
function galleryFilters(){
 const instrument=galleryInstrument(),panel=document.querySelector('.face-preferences');if(panel)panel.hidden=!!instrument;
 if(instrument){const picker=$('cardGalleryFilter'),old=picker.value;const fortunes=[...new Set(instrument.items.map(x=>x.fortune).filter(Boolean))];picker.replaceChildren(new Option('すべて','all'),...fortunes.map(v=>new Option(v,'fortune:'+v)));picker.value=[...picker.options].some(o=>o.value===old)?old:'all';const gallery=$('cardGallery');gallery.querySelector('.gallery-brand').textContent=instrument.name;gallery.querySelector('.gallery-head small').textContent='INSTRUMENTARIUM · '+instrument.items.length+(instrument.presentation==='lot'?'本':'個')+'の図鑑';return}
 const blueprint=galleryBlueprint(),all=blueprint?TabulaDeckBlueprint.generate(blueprint):null;
 const picker=$('cardGalleryFilter');
 const customFilters=blueprint&&!galleryPlaying()?[
  ['all','全'+all.length+'枚'],
  ['pip','一般札 '+all.filter(c=>c.rankId&&!TabulaDeckBlueprint.isPlayingCourt(c)).length+'枚'],
  ['court','人物相当札 '+all.filter(c=>TabulaDeckBlueprint.isPlayingCourt(c)).length+'枚'],
  ['other','単独カード '+all.filter(c=>!c.suitId&&!c.rankId&&c.kind!=='joker').length+'枚'],
  ...blueprint.suits.map(s=>[s.id,s.name+' '+all.filter(c=>c.suitId===s.id).length+'枚'])
 ]:[];
 const filters=blueprint?(galleryPlaying()?playingGalleryFilters:customFilters):tarotGalleryFilters;
 const old=picker.value;
 if(picker.options.length!==filters.length||[...picker.options].some((o,i)=>o.value!==filters[i][0]||o.textContent!==filters[i][1]))
  picker.replaceChildren(...filters.map(([value,label])=>new Option(label,value)));
 picker.value=filters.some(([value])=>value===old)?old:'all';
 const gallery=$('cardGallery');
 gallery.querySelector('.gallery-brand').textContent=blueprint?.name||'TABULA TAROT';
 gallery.querySelector('.gallery-head small').textContent='THE CARDS · '+(all?.length??galleryDeck()?.included.length??78)+'枚の図鑑';
 updateGalleryNumberControls();
}
function galleryDeck(){return deckLibrary.find(d=>d.id===GALLERY.deckId)||null}
function gallerySimple(){return GALLERY.deckId==='simple'||!!galleryDeck()&&galleryDeck().faceStyle==='simple'}
function galleryCard(c){
 if(galleryInstrument())return {...c,name:[c.number!=null?'第'+c.number+'番':'',c.name,c.fortune].filter(Boolean).join('　')||c.id};
 if(galleryBlueprint()){const b=galleryBlueprint(),set=activeBlueprintNameSet(b);return {...c,name:galleryPlaying()?(c.names?.[set]||(set==='primary'?c.name:TabulaDeckBlueprint.playingName(c,set))):TabulaDeckBlueprint.nameOf(c,set)};}
 const d=galleryDeck();
 const language=d?.language||effectiveCardLanguage();
 return {...c,name:d?.names?.[c.id]||TabulaDeckStore.translatedName(c,language),
  number:c.group==='major'&&d&&Object.hasOwn(d.majorNumbers,c.id)?d.majorNumbers[c.id]:c.number};
}
function galleryInstrument(){return GALLERY.deckId.startsWith('instrument:')?TabulaInstrumentData.catalogue(GALLERY.deckId):null}
function galleryDeckOptions(){
 const picker=$('cardGalleryDeck'),previous=GALLERY.deckId;
 // Share the left-hand deck picker's order and labels, including custom decks.
 // Keeping one source prevents drift as new card systems are registered.
 const source=$('deckLibrarySelect');
 picker.replaceChildren(...[...source.options].filter(o=>!isLotStockId(o.value)&&!o.value.startsWith('combined:')).map(option=>new Option(option.text,option.value)),...TabulaInstrumentData.catalogues().filter(v=>v.kind==='instrument').map(v=>new Option(v.name+'（'+v.items.length+(v.presentation==='lot'?'本':'個')+'）',v.ref)));
 if(![...picker.options].some(o=>o.value===previous))GALLERY.deckId='builtin';
 picker.value=GALLERY.deckId;
}
// Render the exact tabletop face at a fixed reference card size, then
// uniformly scale it. No gallery-specific typography, icons or spacing.
const GALLERY_SIMPLE_WIDTH=90;
const gallerySimpleObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
 for(const entry of entries){
  const frame=entry.target,face=frame.firstElementChild;
  if(face)face.style.transform='scale('+(entry.contentRect.width/GALLERY_SIMPLE_WIDTH)+')';
 }
}):null;
function gallerySimpleArtwork(c){
 const frame=document.createElement('div');
 frame.className='card-art gallery-simple-face';
 const face=document.createElement('div');
 face.className='face front gallery-simple-inner';
 face.innerHTML=simpleCardMarkup(galleryCard(c));
 frame.append(face);
 frame.setAttribute('role','img');
 frame.setAttribute('aria-label',galleryCard(c).name);
 // Initialize for environments without ResizeObserver; refresh when attached.
 face.style.transform='scale(1)';
 gallerySimpleObserver?.observe(frame);
 return frame;
}
function galleryBlueprintArtwork(c){
 // Scale the same 90 × 135 face that appears on the tabletop, including
 // SVG courts, arbitrary suit symbols and multi-line oracle inscriptions.
 const frame=document.createElement('div');
 frame.className='card-art gallery-blueprint-face';
 const face=document.createElement('div');
 face.className='face front gallery-blueprint-inner';
 face.innerHTML=blueprintCardMarkup(c,galleryBlueprint());
 face.style.transform='scale(1)';
 frame.append(face);
 frame.setAttribute('role','img');
 frame.setAttribute('aria-label',galleryCard(c).name);
 gallerySimpleObserver?.observe(frame);
 return frame;
}
function galleryArtwork(c){
 if(galleryInstrument())return TabulaObjectView.paperFace(c);
 if(galleryBlueprint())return galleryBlueprintArtwork(c);
 if(gallerySimple())return gallerySimpleArtwork(c);
 const img=document.createElement('img');
 return setCardArtwork(img,finishedCardSource(c,false,'standard',galleryDeck()));
}
function gallerySelection(){
 const instrument=galleryInstrument();if(instrument){const filter=$('cardGalleryFilter').value;return instrument.items.filter(x=>filter==='all'||'fortune:'+x.fortune===filter)}
 const v=$('cardGalleryFilter').value,d=galleryDeck();
 if(galleryBlueprint()){
  const blueprint=galleryBlueprint(),suits=new Map(blueprint.suits.map(s=>[s.id,s]));
  return TabulaDeckBlueprint.generate(blueprint).map(c=>({
   ...c,group:c.kind==='joker'?'joker':TabulaDeckBlueprint.isPlayingCourt(c)?'court':'minor',
   suit:c.suitId||null,symbol:c.symbol||suits.get(c.suitId)?.symbol||'✦',
   cardColor:c.cardColor||suits.get(c.suitId)?.color||'black',rankLabel:c.number
  })).filter(c=>v==='all'||v==='pip'&&!!c.rankId&&c.group==='minor'
   ||v==='court'&&c.group==='court'||v==='joker'&&c.kind==='joker'
   ||v==='other'&&!c.suitId&&!c.rankId&&c.kind!=='joker'||c.suit===v);
 }
 return cards.filter(c=>{
  if(d&&!d.included.includes(c.id))return false;
  if(v==='all')return true;
  if(v==='major')return c.group==='major';
  if(v==='minor')return c.group!=='major';
  if(v==='pip')return c.group==='minor';
  if(v==='court')return c.group==='court';
  return c.suit===v;
 }).filter(c=>!!TABULA_TAROT_IMAGES[c.id]).sort((a,b)=>{
  // The encyclopedia follows this deck's assigned Major Arcana numbers,
  // not the fixed catalog IDs. Keep the original order of minor cards.
  if(a.group!=='major'||b.group!=='major')return 0;
  const na=galleryCard(a).number,nb=galleryCard(b).number;
  const va=na===null?Number.POSITIVE_INFINITY:na;
  const vb=nb===null?Number.POSITIVE_INFINITY:nb;
  return va-vb;
 });
}
function galleryCloseLarge(){
 $('cardGalleryLightbox').hidden=true;
 const art=$('cardGalleryLarge');if(art?.tagName==='IMG')art.removeAttribute('src');
 if(GALLERY.focus?.isConnected)GALLERY.focus.focus();
}
function galleryShowLarge(index,origin){
 const all=GALLERY.listed;if(!all.length)return;
 GALLERY.index=(index+all.length)%all.length;if(origin)GALLERY.focus=origin;
 const c=all[GALLERY.index],name=galleryCard(c).name;
 const next=galleryArtwork(c);
 const current=$('cardGalleryLarge');
 current.replaceWith(next);
 next.id='cardGalleryLarge';next.setAttribute('aria-label',name);
 if(next.tagName==='IMG')next.alt=name;
 const instrument=galleryInstrument();textToggle.hidden=!!instrument;textEdit.hidden=!!instrument;
 if(instrument){$('galleryCardText').hidden=true;galleryBody.classList.remove('has-copy')}else renderDetailText($('galleryCardText'),c,GALLERY.deckId);
 $('cardGalleryLabel').textContent=name+'  ·  '+(GALLERY.index+1)+' / '+all.length;
 $('cardGalleryLightbox').hidden=false;
}
function galleryRender(){
 galleryFilters();galleryDeckIntroRender();GALLERY.listed=gallerySelection();
 const instrument=galleryInstrument(),total=instrument?instrument.items.length:galleryBlueprint()?TabulaDeckBlueprint.generate(galleryBlueprint()).length:galleryDeck()?.included.length||78;
 $('cardGalleryCount').textContent=GALLERY.listed.length+' / '+total+(instrument?(instrument.presentation==='lot'?'本':'個'):'枚');
 const root=$('cardGalleryGrid');root.replaceChildren();
 for(const [i,c] of GALLERY.listed.entries()){
  const name=galleryCard(c).name,btn=document.createElement('button');
  btn.type='button';btn.className='gallery-tile';
  btn.setAttribute('aria-label',name+'を拡大する');
  const img=galleryArtwork(c);
  if(img.tagName==='IMG'){img.loading='lazy';img.decoding='async';img.alt='';}
  const txt=document.createElement('span');txt.textContent=name;
  btn.append(img,txt);
  btn.addEventListener('click',()=>galleryShowLarge(i,btn));root.append(btn);
 }
 $('cardGalleryScroll').scrollTop=0;
}
function galleryOpen(){
 if(GALLERY.visible)return;GALLERY.visible=true;
 // On first opening, use the active deck as a convenient initial selection.
 const lot=window.TabulaLotWorkspace?.isActive()?window.TabulaLotWorkspace.snapshot()?.state?.set:null;
 GALLERY.deckId=lot?(lot.catalogueRef?.startsWith('deck:')?lot.catalogueRef.slice(5):'instrument:'+TabulaContentIdentity.key(lot.identity)):activeBlueprint()?.id||activeDeck()?.id||'builtin';
 if(GALLERY.deckId.startsWith('combined:'))GALLERY.deckId=liveCombinedRegistry()?.sources[0]?.original?.definitionId||'builtin';
 galleryDeckOptions();
 $('cardGallery').hidden=false;document.body.classList.add('gallery-open');
 $('cardGalleryLightbox').hidden=true;galleryRender();$('cardGalleryClose').focus();
}
function galleryClose(){
 if(!GALLERY.visible)return;
 if(!$('cardGalleryLightbox').hidden)galleryCloseLarge();
 galleryDeckIntroEditorClose();
 GALLERY.visible=false;$('cardGallery').hidden=true;document.body.classList.remove('gallery-open');$('cardGalleryOpen').focus();
}
$('cardGalleryOpen').addEventListener('click',galleryOpen);
$('cardGalleryClose').addEventListener('click',galleryClose);
$('cardGalleryDeck').addEventListener('change',()=>{
 GALLERY.deckId=$('cardGalleryDeck').value;galleryCloseLarge();galleryDeckIntroEditorClose();galleryRender();
});
$('cardGalleryFilter').addEventListener('change',()=>{galleryCloseLarge();galleryRender()});

$('galleryDeckIntroToggle').addEventListener('click',()=>{
 const id=GALLERY.deckId,folded=$('galleryDeckIntroToggle').getAttribute('aria-expanded')==='true';
 const next={...deckIntroFolds,[id]:folded};
 try{localStorage.setItem(DECK_INTRO_FOLDS_KEY,JSON.stringify(next));deckIntroFolds=next}
 catch{deckIntroFolds=next}
 galleryDeckIntroRender();
});
$('galleryDeckIntroEdit').addEventListener('click',()=>{
 if($('galleryDeckIntroEditor').hidden)galleryDeckIntroEditorOpen();
 else galleryDeckIntroEditorClose();
});
$('galleryDeckIntroCancel').addEventListener('click',galleryDeckIntroEditorClose);
$('galleryDeckIntroDefault').addEventListener('click',()=>{
 $('galleryDeckIntroInput').value=BUILTIN_DECK_INTROS[GALLERY.deckId]||'';
});
$('galleryDeckIntroSave').addEventListener('click',()=>{
 const value=$('galleryDeckIntroInput').value.trim();
 try{
  saveDeckIntroText(GALLERY.deckId,value);
  galleryDeckIntroEditorClose();galleryDeckIntroRender();
 }catch(err){$('galleryDeckIntroStatus').textContent='保存できませんでした：'+(err?.message||err)}
});

$('cardGalleryBack').addEventListener('click',galleryCloseLarge);
$('cardGalleryPrev').addEventListener('click',()=>galleryShowLarge(GALLERY.index-1));
$('cardGalleryNext').addEventListener('click',()=>galleryShowLarge(GALLERY.index+1));
document.addEventListener('keydown',e=>{
 if(!GALLERY.visible)return;
 if(e.key==='Escape'){e.preventDefault();if(!$('cardGalleryLightbox').hidden)galleryCloseLarge();else galleryClose()}
 else if(!$('cardGalleryLightbox').hidden&&e.key==='ArrowLeft'){e.preventDefault();galleryShowLarge(GALLERY.index-1)}
 else if(!$('cardGalleryLightbox').hidden&&e.key==='ArrowRight'){e.preventDefault();galleryShowLarge(GALLERY.index+1)}
});

$('cardBackColor').addEventListener('change',e=>{
 const tone=e.target.value;
 if(usesPlayingBack()){
  if(dualSession)dualSession.backColors[dualSession.activePile]=tone;
  else settings.playingBackColor=tone;
  render();
 }else{
  settings.cardBackColor=tone;
  if(settings.deckId==='builtin'||settings.deckId===BUILTIN_LENORMAND.id){
   settings.deckBackColors??={};
   settings.deckBackColors[settings.deckId]=tone;
  }
  if(dualSession&&usesLenormandBack(dualSession.activePile)){
   dualSession.backColors[dualSession.activePile]=tone;
  }
  const d=activeDeck();
  if(d){d.backColor=tone;storeDeckLibrary()}
  syncTabulaBack();
  render();
 }
 saveLocal();
 setStatus('カードの裏面色を変更しました。');
});

const FACE_PREF_KEY='tabula_face_preferences_v1';
let facePrefs={major:'roman',pip:'arabic',playing:'arabic',lenormand:'arabic'};
try{Object.assign(facePrefs,JSON.parse(localStorage.getItem(FACE_PREF_KEY)||'{}'))}catch(e){}
for(const key of ['major','pip','playing','lenormand']){
 if(!['roman','arabic'].includes(facePrefs[key]))facePrefs[key]=key==='major'?'roman':'arabic';
}

function romanValue(n){if(!n)return '0';let out='';for(const [v,t] of [[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']])while(n>=v){out+=t;n-=v}return out}
function faceNumber(n,type){return n===null?'':facePrefs[type]==='roman'?romanValue(n):String(n)}
function installFaceControls(){
 const host=document.querySelector('.gallery-controls');
 const panel=document.createElement('div');panel.className='face-preferences';
 panel.innerHTML='<label>大アルカナの数字 <select data-face="major"><option value="roman">ローマ数字</option><option value="arabic">算用数字</option></select></label><label>数札の数字 <select data-face="pip"><option value="arabic">算用数字</option><option value="roman">ローマ数字</option></select></label><label>プレイングカードの数字 <select data-face="playing"><option value="arabic">算用数字</option><option value="roman">ローマ数字</option></select></label><label>ルノルマンの数字 <select data-face="lenormand"><option value="arabic">算用数字</option><option value="roman">ローマ数字</option></select></label>';
 host.after(panel);
 panel.querySelectorAll('select').forEach(el=>{el.value=facePrefs[el.dataset.face];el.addEventListener('change',()=>{facePrefs[el.dataset.face]=el.value;localStorage.setItem(FACE_PREF_KEY,JSON.stringify(facePrefs));render();if(GALLERY.visible){galleryRender();if(!$('cardGalleryLightbox').hidden)galleryShowLarge(GALLERY.index)}})});
 updateGalleryNumberControls();
}
installFaceControls();


const DETAIL_PIP_IMAGES={"wands": "images/decks/tabula-tarot/detail/wands.webp", "cups": "images/decks/tabula-tarot/detail/cups.webp", "swords": "images/decks/tabula-tarot/detail/swords.webp", "pentacles": "images/decks/tabula-tarot/detail/pentacles.webp"};
const dims={cups:{w:20,h:19,soloW:77,soloH:77},swords:{w:21,h:60,soloW:69,soloH:88},wands:{w:20,h:61,soloW:57,soloH:90},pentacles:{w:19,h:18,soloW:72,soloH:72}};
// Fixed suit-specific layout, normalized to the artwork area (0..100).
const coinLayouts={
 6:[[30,20],[70,20],[30,50],[70,50],[30,80],[70,80]],
 7:[[29,21],[71,21],[18,50],[50,50],[82,50],[29,79],[71,79]],
 8:[[22,20],[50,20],[78,20],[22,50],[78,50],[22,80],[50,80],[78,80]],
 9:[[22,20],[50,20],[78,20],[22,50],[50,50],[78,50],[22,80],[50,80],[78,80]],
 10:[[23,22],[77,22],[23,50],[77,50],[23,78],[77,78],[50,13],[50,38],[50,63],[50,88]]
};
const cupLayouts={
 7:[[50,12],[24,30],[76,30],[50,50],[24,70],[76,70],[50,88]],
 8:[[24,14],[76,14],[50,32],[24,50],[76,50],[50,68],[24,86],[76,86]],
 9:[[24,12],[76,12],[24,37],[76,37],[50,50],[24,63],[76,63],[24,88],[76,88]],
 10:[[24,12],[76,12],[50,25],[24,37],[76,37],[24,63],[76,63],[50,75],[24,88],[76,88]]
};
function geometricPips(n,radius){if(n===1)return [[50,50]];return Array.from({length:n},(_,i)=>{const theta=-Math.PI/2+i*2*Math.PI/n;return [50+radius*Math.cos(theta),50+radius*Math.sin(theta)]})}
function getFixedPips(suit,n){
 if(n===1)return [[50,50]];
 if(suit==='cups'||suit==='pentacles'){
  // Use the same upper/lower baselines as the four-pip card.
  if(n===2)return [[50,27],[50,73]];
  if(n===3)return [[50,27],[30,73],[70,73]];
  if(n===4)return [[30,27],[70,27],[30,73],[70,73]];
 }
 if(suit==='cups'&&n>=7)return cupLayouts[n];
 if(suit==='pentacles'&&n>=6)return coinLayouts[n];
 return geometricPips(n,suit==='pentacles'?30:25);
}
function rotatedAngle(suit,x,y){if(suit==='swords')return Math.atan2(x-50,50-y)*180/Math.PI;return 0}

const RESTORED_CARD_IMAGES={"major_15":"images/decks/tabula-tarot/restored/major_15.webp","major_16":"images/decks/tabula-tarot/restored/major_16.webp","major_18":"images/decks/tabula-tarot/restored/major_18.webp","major_19":"images/decks/tabula-tarot/restored/major_19.webp","major_21":"images/decks/tabula-tarot/restored/major_21.webp","major_09":"images/decks/tabula-tarot/restored/major_09.webp","major_14":"images/decks/tabula-tarot/restored/major_14.webp","pentacles_12":"images/decks/tabula-tarot/restored/pentacles_12.webp","major_00":"images/decks/tabula-tarot/restored/major_00.webp","major_08":"images/decks/tabula-tarot/restored/major_08.webp","major_12":"images/decks/tabula-tarot/restored/major_12.webp","major_04":"images/decks/tabula-tarot/restored/major_04.webp","cups_14":"images/decks/tabula-tarot/restored/cups_14.webp","major_05":"images/decks/tabula-tarot/restored/major_05.webp","major_10":"images/decks/tabula-tarot/restored/major_10.webp","pentacles_13":"images/decks/tabula-tarot/restored/pentacles_13.webp","cups_11":"images/decks/tabula-tarot/restored/cups_11.webp","major_07":"images/decks/tabula-tarot/restored/major_07.webp","cups_12":"images/decks/tabula-tarot/restored/cups_12.webp","wands_11":"images/decks/tabula-tarot/restored/wands_11.webp","major_11":"images/decks/tabula-tarot/restored/major_11.webp","major_13":"images/decks/tabula-tarot/restored/major_13.webp","wands_13":"images/decks/tabula-tarot/restored/wands_13.webp","wands_14":"images/decks/tabula-tarot/restored/wands_14.webp","pentacles_14":"images/decks/tabula-tarot/restored/pentacles_14.webp","cups_13":"images/decks/tabula-tarot/restored/cups_13.webp","swords_13":"images/decks/tabula-tarot/restored/swords_13.webp","major_17":"images/decks/tabula-tarot/restored/major_17.webp","major_20":"images/decks/tabula-tarot/restored/major_20.webp","wands_12":"images/decks/tabula-tarot/restored/wands_12.webp","major_01":"images/decks/tabula-tarot/restored/major_01.webp","swords_14":"images/decks/tabula-tarot/restored/swords_14.webp","pentacles_11":"images/decks/tabula-tarot/restored/pentacles_11.webp","major_06":"images/decks/tabula-tarot/restored/major_06.webp","major_03":"images/decks/tabula-tarot/restored/major_03.webp","swords_12":"images/decks/tabula-tarot/restored/swords_12.webp","major_02":"images/decks/tabula-tarot/restored/major_02.webp","swords_11":"images/decks/tabula-tarot/restored/swords_11.webp"};
// Display boxes in the 260 x 332 artwork area; edit here when changing Ace emblems.
const ACE_ART_LAYOUT={wands:{w:65,h:222.44,angle:0},cups:{w:160,h:159.36,angle:0},swords:{w:72,h:222.44,angle:180},pentacles:{w:140.4,h:140.4,angle:0}};
const finishedCache=new Map();
const majorEnglish=['THE FOOL','THE MAGICIAN','THE HIGH PRIESTESS','THE EMPRESS','THE EMPEROR','THE HIEROPHANT','THE LOVERS','THE CHARIOT','STRENGTH','THE HERMIT','WHEEL OF FORTUNE','JUSTICE','THE HANGED MAN','DEATH','TEMPERANCE','THE DEVIL','THE TOWER','THE STAR','THE MOON','THE SUN','JUDGEMENT','THE WORLD'];
/* One committed, fixed material SVG per TABULA card (78 files).
   No procedural paper wear is generated during rendering. */
const WORN_MATERIAL_ASSETS=Object.freeze(Object.fromEntries(
 Object.keys(TABULA_TAROT_IMAGES).map(id=>[id,'images/decks/tabula-tarot/worn/'+id+'.svg?v=0288'])
));
function wornMaterialAvailable(id){return Object.hasOwn(WORN_MATERIAL_ASSETS,id)}
function wornMaterialMarkup(id){
 if(!wornMaterialAvailable(id))return '';
 return '<image class="worn-material-layer" href="'+WORN_MATERIAL_ASSETS[id]+'" x="0" y="0" width="300" height="450" preserveAspectRatio="none" pointer-events="none"/>';
}
function finishedCardSource(c,tabletop=false,appearance='standard',deckOverride=undefined,preferences=settings){
 // A gallery-only deck is passed explicitly. Never change settings or the
 // active deck merely to render an illustration in the encyclopedia.
 const d=deckOverride===undefined?activeDeck():deckOverride;
 const language=deckOverride===undefined?effectiveCardLanguage():(d?.language||preferences.cardLanguage||'original');
 c=deckOverride===undefined?displayCard(c):{...c,
  name:d?.names?.[c.id]||TabulaDeckStore.translatedName(c,language),
  number:c.group==='major'&&d&&Object.hasOwn(d.majorNumbers,c.id)?d.majorNumbers[c.id]:c.number};
 const pipPlain=(deckOverride===undefined?effectivePipBackground():d?.pipBackground||preferences.pipBackground||'landscape')==='none';
 const wornMaterial=appearance==='worn'&&wornMaterialAvailable(c.id);
 const finishOverlay=wornMaterial?wornMaterialMarkup(c.id):'';
 const wornInk=wornMaterial?'#795a40':null;
 const wornPrintFilter=wornMaterial?'<filter id="wornPrint" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values=".58"/><feComponentTransfer><feFuncR type="linear" slope=".89" intercept=".065"/><feFuncG type="linear" slope=".89" intercept=".065"/><feFuncB type="linear" slope=".89" intercept=".065"/></feComponentTransfer></filter>':'';
 const key=(d?.id||'builtin')+':'+c.id+':'+c.name+':'+c.number+':'+language+':'+(pipPlain?'plain':'landscape')+':'+facePrefs.major+':'+facePrefs.pip+':'+(tabletop?'tabletop':'full')+(wornMaterial?':worn-material':'');if(finishedCache.has(key))return finishedCache.get(key);
 const pip=c.group==='minor';
 const rank=c.group==='major'?faceNumber(c.number,'major'):pip?faceNumber(c.number,'pip'):['PAGE','KNIGHT','QUEEN','KING'][c.number-11];
 // A secondary caption is complementary to the main title, never a duplicate.
 const original=cards.find(v=>v.id===c.id)||c;
 const englishTitle=TabulaDeckStore.translatedName(original,'en');
 const category=c.group==='major'?'MAJOR ARCANA':pip?'MINOR ARCANA':'COURT CARD';
 const en=c.name.trim().toLocaleLowerCase()===englishTitle.toLocaleLowerCase()?category:englishTitle.toUpperCase();
 let art='';
 if(pip&&c.number===1){
  // Generic Ace backgrounds and existing suit emblems remain independent assets.
  const ace=ACE_ART_LAYOUT[c.suit],cx=150,cy=48+332*.48;
  art=pipPlain?'':`<image class="pip-landscape ace-background" href="images/decks/tabula-tarot/ace-backgrounds/${c.suit}.webp?v=090" x="20" y="48" width="260" height="332" preserveAspectRatio="none"/>`;
  art+=`<image class="ace-emblem" href="${DETAIL_PIP_IMAGES[c.suit]}" x="${cx-ace.w/2}" y="${cy-ace.h/2}" width="${ace.w}" height="${ace.h}" preserveAspectRatio="xMidYMid meet" transform="rotate(${ace.angle} ${cx} ${cy})"/>`;
 }else if(pip){
  const landscape=!pipPlain&&c.number>=2&&c.number<=10;
  if(landscape){const bg='images/decks/tabula-tarot/landscapes/'+c.suit+'_'+String(c.number).padStart(2,'0')+'.webp?v=089';art+=`<image class="pip-landscape" href="${bg}" x="20" y="48" width="260" height="332" preserveAspectRatio="none"/ >`.replace('/ >','/>');}
  const d=dims[c.suit],long=c.suit==='wands'||c.suit==='swords';
  if(c.number===1){for(let i=0;i<40;i++){const a=i*Math.PI/20;art+=`<path d="M${150+45*Math.cos(a)} ${217+60*Math.sin(a)} L${150+110*Math.cos(a)} ${217+130*Math.sin(a)}" stroke="#ae8d54" opacity=".22" stroke-width=".7"/>`;}}
  const points=getFixedPips(landscape&&c.suit==='cups'?'pentacles':c.suit,c.number);
  for(const [j,[x,y]] of points.entries()){
   const factor=landscape&&long?.58:1;
   const w=258*(c.number===1?d.soloW:d.w)/100*factor,h=265.5*(c.number===1?d.soloH:d.h)/100*factor;
   let px=21+x*2.58,py=90+y*2.655,angle=c.number>1?rotatedAngle(c.suit,x,y):0;
   if(landscape){py=158.67+(y-50)*(long?2.1:2.2);if(!long&&c.number<=4)py=158.67+(y-50)*2.655;if(long&&c.number===2){px=150;py=158.67+(j?1:-1)*(h/2+4);angle=j?180:0;}}
   if(!art.includes('id="detailPip"'))art+=`<defs><image id="detailPip" href="${DETAIL_PIP_IMAGES[c.suit]}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/></defs>`;
   art+=`<use href="#detailPip" x="${px-w/2}" y="${py-h/2}" transform="rotate(${angle} ${px} ${py})"/>`;
  }
 }else{
  const box=[0,0,300,450]; // Redrawn major and court art uses the complete image.
  art=RESTORED_CARD_IMAGES[c.id]?`<image href="${RESTORED_CARD_IMAGES[c.id]}" x="20" y="48" width="260" height="332" preserveAspectRatio="xMidYMid meet"/>`:`<svg x="20" y="48" width="260" height="332" viewBox="${box.join(' ')}" preserveAspectRatio="xMidYMid meet"><image href="${RESTORED_CARD_IMAGES[c.id]||TABULA_TAROT_IMAGES[c.id]}" width="300" height="450"/></svg>`;
 }
 // The table uses a compact frame; galleries and the card inspector keep the full design.
 if(tabletop){
  const numberNames=['ACE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE','TEN'];
  const title=(language!=='original'||d)?c.name:(c.group==='major'?majorEnglish[Number(c.id.slice(-2))]:(pip?numberNames[c.number-1]:['PAGE','KNIGHT','QUEEN','KING'][c.number-11])+' OF '+c.suit.toUpperCase());
  let tableArt='';
  if(!pip){
   tableArt=`<image href="${RESTORED_CARD_IMAGES[c.id]||TABULA_TAROT_IMAGES[c.id]}" x="9" y="25" width="282" height="400" preserveAspectRatio="xMidYMid slice"/>`;
  }else{
   // Expand the background to the new art box; enlarge the symbols uniformly to retain their shapes.
   const background=art.match(/<image class="pip-landscape[^>]*\/>/);
   const symbols=background?art.replace(background[0],''):art;
   if(background)tableArt+=background[0].replace('x="20" y="48" width="260" height="332"','x="9" y="25" width="282" height="400"');
   const scale=282/260,tx=9-20*scale,ty=25+(400-332*scale)/2-48*scale;
   tableArt+=`<g transform="translate(${tx} ${ty}) scale(${scale})">${symbols}</g>`;
  }
  const tableSvg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 300 450"><defs><linearGradient id="tablePaper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fbefd2"/><stop offset="1" stop-color="#eddbb5"/></linearGradient><clipPath id="tableArtClip"><rect x="9" y="25" width="282" height="400"/></clipPath>${wornPrintFilter}</defs><rect x="1" y="1" width="298" height="448" rx="3" fill="url(#tablePaper)" stroke="#ad915d" stroke-width=".7"/><rect x="4.5" y="4.5" width="291" height="441" rx="1.5" fill="none" stroke="#957544" stroke-width=".65"/><g clip-path="url(#tableArtClip)"${wornMaterial?' filter="url(#wornPrint)"':''}>${tableArt}</g>${finishOverlay}<g fill="none" stroke="#8e6b3d" stroke-width=".6"><path d="M38 14H108M192 14H262M20 436H35M265 436H280"/><path d="M4.5 10Q10 10 10 4.5M290 4.5Q290 10 295.5 10M4.5 440Q10 440 10 445.5M290 445.5Q290 440 295.5 440"/></g><g fill="#8e6b3d"><path d="M106 14l2-1.3 2 1.3-2 1.3zM190 14l2-1.3 2 1.3-2 1.3z"/></g><text x="150" y="19" text-anchor="middle" fill="${wornInk||'#30251c'}" font-family="Georgia,serif" font-size="${rank.length>5?14:17}" font-weight="500">${rank}</text><text x="150" y="441" text-anchor="middle" fill="${wornInk||'#30251c'}" font-family="Georgia,serif" font-size="${title.length>22?10:11.5}" font-weight="500" letter-spacing=".6">${escapeHTML(title)}</text></svg>`;
  const source='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(tableSvg);finishedCache.set(key,source);return source;
 }
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 300 450"><defs><linearGradient id="paper" x2="1" y2="1"><stop stop-color="#fbefcf"/><stop offset="1" stop-color="#e5cda1"/></linearGradient>${wornPrintFilter}</defs><rect x="1" y="1" width="298" height="448" rx="10" fill="url(#paper)" stroke="#735b37" stroke-width="2"/><rect x="7" y="7" width="286" height="436" rx="5" fill="none" stroke="#ad8b51" stroke-width="2"/><rect x="12" y="12" width="276" height="426" rx="3" fill="none" stroke="#8b7049" stroke-width=".65"/><path d="M18 34H103M197 34H282M18 390H282" stroke="#a28554" stroke-width=".6"/><text x="150" y="34" text-anchor="middle" fill="${wornInk||'#43301b'}" font-family="Georgia,serif" font-size="${rank.length>5?17:22}">${rank}</text><g${wornMaterial?' filter="url(#wornPrint)"':''}>${art}</g>${finishOverlay}<text x="150" y="412" text-anchor="middle" fill="${wornInk||'#49341e'}" font-family="'Yu Mincho','Hiragino Mincho ProN',serif" font-size="14">${escapeHTML(c.name)}</text><text x="150" y="428" text-anchor="middle" fill="${wornInk||'#6c5130'}" font-family="Georgia,serif" font-size="8" letter-spacing=".8">${escapeHTML(en)}</text><g fill="#997841"><path d="M16 16l3 4-3 4-3-4zM284 16l3 4-3 4-3-4zM16 426l3 4-3 4-3-4zM284 426l3 4-3 4-3-4z"/></g></svg>`;
 const src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);finishedCache.set(key,src);return src;
}
const DEFAULT_CARD_TEXTS={};
const defaultCardTextsReady=TabulaContent.track(Promise.all(['tarot','playing-cards','lenormand'].map(async name=>{try{const records=await TabulaContent.read('cards/'+name+'.json');if(!records||typeof records!=='object'||Array.isArray(records))throw Error('Invalid card texts');for(const [id,record] of Object.entries(records)){if(record&&typeof record.body==='string'&&typeof record.source==='string')DEFAULT_CARD_TEXTS[id]=record}}catch(e){console.warn('Default card texts load:',name,e)}})));
function customTextDeck(id){return deckLibrary.find(d=>d.id===id)||TabulaDeckBlueprint.load().find(d=>d.id===id)||null}
function cardTextRecord(c,deckId=settings.deckId){
 if(c.lotItem)return TabulaInstrumentData.textRecord(c.lotItem);
 const deck=customTextDeck(deckId),D=TabulaInstrumentData;
 if(deck)return D.textRecord(Object.hasOwn(deck.texts||{},c.id)?deck.texts[c.id]:DEFAULT_CARD_TEXTS[c.id]);
 return D.textRecord(Object.hasOwn(cardTexts,c.id)?cardTexts[c.id]:DEFAULT_CARD_TEXTS[c.id]);
}
function completeDeckTexts(id,definition=null){
 const def=definition||customTextDeck(id),list=def?.suits?TabulaDeckBlueprint.generate({...def,included:undefined}):id===BUILTIN_PLAYING.id||id===BUILTIN_LENORMAND.id?TabulaDeckBlueprint.generate(blueprintFor(id)):cards;
 return Object.fromEntries(list.map(c=>[c.id,def?.texts&&Object.hasOwn(def.texts,c.id)?TabulaInstrumentData.textRecord(def.texts[c.id]):cardTextRecord(c,id)]));
}
function saveScopedCardTexts(deckId,records){
 const deck=customTextDeck(deckId);
 if(deck){
  const updated={...deck,texts:{...completeDeckTexts(deckId),...records}};
  if(deckLibrary.some(d=>d.id===deckId)){
   const previous=deckLibrary;deckLibrary=deckLibrary.map(d=>d.id===deckId?updated:d);
   if(!storeDeckLibrary()){deckLibrary=previous;throw Error('デッキの保存に失敗しました。')}
  }else TabulaDeckBlueprint.save(updated);
 }else{
  const next={...cardTexts,...records};localStorage.setItem('tabula_card_texts_v1',JSON.stringify(next));cardTexts=next;
 }
}
let detailTextVisible=true,cardTexts={};
try{cardTexts=JSON.parse(localStorage.getItem('tabula_card_texts_v1')||'{}')}catch(e){}
// Remove the retired introductory note from previously saved copies only.
try{let changed=false;for(const record of Object.values(cardTexts)){if(record&&typeof record==='object'&&record.source==="一般的なウェイト系の現代的解釈をもとにした初期解説。原典の逐語訳ではありません。"){record.source='';changed=true;}}if(changed)localStorage.setItem('tabula_card_texts_v1',JSON.stringify(cardTexts));}catch(e){}
function renderDetailText(root,c,deckId=settings.deckId){
 const record=cardTextRecord(c,deckId),fields=TabulaInstrumentData.textFields.filter(f=>record[f.id]?.trim());
 root.replaceChildren();root.hidden=!detailTextVisible||!fields.length;root.parentElement.classList.toggle('has-copy',!root.hidden);
 if(root.hidden)return;
 for(const f of fields){const body=document.createElement(f.id==='source'?'p':'div');body.className=f.id==='source'?'card-source':'card-prose';body.textContent=['body','source'].includes(f.id)?record[f.id]:f.label+'\n'+record[f.id];root.append(body);}
}
function editCardText(c,deckId=settings.deckId){
 const D=TabulaInstrumentData,record=cardTextRecord(c,deckId);
 modal('<h2>'+escapeHTML(c.name)+' · 情報編集</h2><div id="cardTextFields" class="stack"></div><p class="mini">空欄の項目は詳細表示に現れません。</p><div class="row"><button id="cardTextDefault" type="button">標準の解説に戻す</button><button id="cardTextCancel" type="button">キャンセル</button><button id="cardTextSave" class="primary" type="button">保存</button></div>');
 const form=D.itemEditor($('cardTextFields'),{record,primary:['body','source'],only:D.textFields.map(f=>f.id)});
 $('cardTextDefault').onclick=()=>form.fill(D.textRecord(DEFAULT_CARD_TEXTS[c.id]));
 $('cardTextCancel').onclick=closeModal;
 $('cardTextSave').onclick=()=>{try{saveScopedCardTexts(deckId,{[c.id]:D.textRecord(form.read())});closeModal();if(GALLERY.visible&&!$('cardGalleryLightbox').hidden)galleryShowLarge(GALLERY.index)}catch(e){alert('保存できませんでした：'+e.message)}};
}
// One shared label per position; preferences are independent of the reading.
let labelMode='card',galleryHideIdentifiers=true,labelPlacement='below';
try{labelPlacement=localStorage.getItem('tabula_label_placement')||'below'}catch(e){}
try{galleryHideIdentifiers=localStorage.getItem('tabula_detail_symbols')!=='show'}catch(e){}
try{labelMode=localStorage.getItem('tabula_label_mode')||'card'}catch(e){}
const labelChoices=[['card','カード名'],['position','番号＋位置名'],['positionPlain','位置名'],['number','番号のみ'],['off','非表示']];
const labelCycleKey='tabula_label_cycle_v1';
let labelCycleModes=['card','position','off'];
try{const saved=JSON.parse(localStorage.getItem(labelCycleKey)||'null');if(Array.isArray(saved)){const valid=labelChoices.map(x=>x[0]).filter(id=>saved.includes(id));if(valid.length)labelCycleModes=valid;}}catch(e){}
if(!labelChoices.some(c=>c[0]===labelMode))labelMode='card';
if(!labelCycleModes.includes(labelMode))labelCycleModes=labelChoices.map(x=>x[0]).filter(id=>labelCycleModes.includes(id)||id===labelMode);
const labelSettings=document.createElement('details');labelSettings.className='label-cycle-settings';
const labelSummary=document.createElement('summary');labelSummary.textContent='ラベル表示';
const labelHint=document.createElement('p');labelHint.className='mini';labelHint.textContent='卓上ボタンで切り替える項目（1つ以上選択）';
const labelOptions=document.createElement('div');labelOptions.className='label-cycle-options';
const labelInputs=new Map();
function labelCapabilities(){return TabulaToolCapabilities.forTool(window.TabulaLotWorkspace?.isActive()?'lot:draw':document.body.classList.contains('tabula-dice-mode')?'dice:normal':'card:default')}
function availableLabelModes(){return labelCapabilities().labels}
function activeLabelCycle(){return TabulaToolLabels.cycle(availableLabelModes(),labelCycleModes)}
function effectiveLabelMode(){const cycle=activeLabelCycle();return cycle.includes(labelMode)?labelMode:cycle[0]}
function syncLabelOptions(){const profile=labelCapabilities(),allowed=profile.labels;for(const [id,input] of labelInputs){const name=TabulaToolLabels.name(profile.kind,id,labelChoices);input.parentElement.hidden=!allowed.includes(id);input.checked=(!profile.labelPlacement?activeLabelCycle():labelCycleModes).includes(id);input.setAttribute('aria-label',name);input.nextSibling.nodeValue=name}placementLabel.hidden=!profile.labelPlacement}
for(const [id,name] of labelChoices){
 const label=document.createElement('label');const input=document.createElement('input');input.type='checkbox';input.value=id;input.checked=labelCycleModes.includes(id);input.setAttribute('aria-label',name);
 const caption=document.createTextNode(name);label.append(input,caption);labelOptions.append(label);labelInputs.set(id,input);
 input.addEventListener('change',()=>{
  const allowed=availableLabelModes(),next=allowed.filter(id=>labelInputs.get(id).checked);
  if(!next.length){input.checked=true;return}
  labelCycleModes=labelChoices.map(x=>x[0]).filter(id=>allowed.includes(id)?next.includes(id):labelCycleModes.includes(id));
  try{localStorage.setItem(labelCycleKey,JSON.stringify(labelCycleModes))}catch(e){}
  if(!next.includes(labelMode))setTableLabelMode(next[0]);
  syncToolbarLabelCycle();
 });
}
labelSettings.append(labelSummary,labelHint,labelOptions);
const placementSelect=document.createElement('select');placementSelect.id='labelPlacement';placementSelect.setAttribute('aria-label','ラベルの位置');placementSelect.innerHTML='<option value="below">カードの下</option><option value="center">カードの中央</option><option value="above">カードの上</option>';placementSelect.value=labelPlacement;placementSelect.onchange=()=>{labelPlacement=placementSelect.value;localStorage.setItem('tabula_label_placement',labelPlacement);refreshTableLabels()};
const placementLabel=document.createElement('label');placementLabel.className='label-cycle-placement';placementLabel.append(document.createTextNode('位置 '),placementSelect);
labelSettings.append(placementLabel);
$('tableLabelSettingsMount').replaceWith(labelSettings);

function resetLabelCyclePreferences(){
 labelCycleModes=['card','position','off'];
 for(const [id,input] of labelInputs)input.checked=labelCycleModes.includes(id);
 try{localStorage.removeItem(labelCycleKey)}catch(e){}
 syncToolbarLabelCycle();
}
function syncToolbarLabelCycle(){
 if(!$('toolbarLabelToggle'))return;
 syncLabelOptions();
 const kind=labelCapabilities().kind,mode=kind==='lot'?effectiveLabelMode():labelMode;
 TabulaToolLabels.paint(kind,mode,activeLabelCycle(),labelChoices);
 if(kind==='lot')window.TabulaLotWorkspace.applyLabelMode(mode);
}
function setTableLabelMode(mode){
 if(!labelChoices.some(([id])=>id===mode))return;
 labelMode=mode;
 try{localStorage.setItem('tabula_label_mode',mode)}catch(e){}
 refreshTableLabels();syncToolbarLabelCycle();
}
function refreshTableLabels(){
 const zone=$('zone');
 // A shared stacking level applies to all visible label modes, including pile labels.
 zone.style.setProperty('--table-label-z',settings.crossLabelLayer==='front'?'3000':'1');
 zone.querySelectorAll('.slot-num').forEach(e=>e.hidden=!spreadWorkbench);zone.querySelectorAll('.zone-label').forEach(e=>e.remove());if(labelMode==='off'||spreadWorkbench)return;
 const slots=getSlots(),m=metrics();
 function add(item,slot,i){
  const t=document.createElement('span');t.className='zone-label unified-label';
  // Free-spread cards have no numbered slots, so display the card name alone.
  // Outside free spread, a + still identifies an auxiliary (unslotted) card.
  const positionLabel=labelMode==='position'||labelMode==='positionPlain';
  const num=labelMode==='card'||(labelMode==='positionPlain'&&slot)?'':item?.slot==null&&item?(settings.spread==='free'?'':'＋'):String(i+1);
  let text=num;
  if(positionLabel&&slot)text+=(text?' · ':'')+compactGridPositionName(slot.name);
  if(labelMode==='card'&&item?.faceUp){
   text+=(text?' · ':'')+physicalCardName(item,{table:true})+(item.reversed?'〈逆〉':'');
  }
  if(!text)return;
  t.textContent=text;t.title=positionLabel&&slot?text+'（'+gridPositionTitle(slot.name)+'）':text;
  if(positionLabel&&slot){t.dataset.positionName=slot.name;t.dataset.positionNumber=String(i+1);}
  // Card names follow the card; position names remain anchored to the spread.
  const follow=labelMode==='card'&&item;
  const x=follow?item.x:slot?.x??item.x,y=follow?item.y:slot?.y??item.y;
  const angle=follow?cardDisplayRotation(item):Number(slot?.angle)||0,rad=angle*Math.PI/180;
  const halfHeight=(Math.abs(Math.cos(rad))*m.h+Math.abs(Math.sin(rad))*m.w)/2;
  const lift=follow?cardDisplayLiftPx(item):0;
  const offset=labelPlacement==='center'?0:labelPlacement==='below'?halfHeight+2:-halfHeight-2;
  const labelTransform=labelPlacement==='center'?'translate(-50%,-50%)':labelPlacement==='below'?'translate(-50%,0)':'translate(-50%,-100%)';
  t.style.left=x+'%';t.style.top=`calc(${y}% + ${lift+offset}px)`;t.style.setProperty('transform',labelTransform,'important');
  zone.append(t);
  // All label modes stay anchored to the same card/position center,
  // including near the table edges (no position-dependent horizontal clamping).

 }
 slots.forEach((slot,i)=>{if((state.tablePiles||[]).some(p=>p.slot===i))return;const item=state.placed.find(p=>p.slot===i);if(labelMode==='card'&&!item?.faceUp)return;add(item,slot,i)});
 state.placed.filter(p=>p.slot==null).forEach(p=>add(p,null,-1));
 // Physical piles participate in the SAME display modes as placed cards.
 // Labels are independent of movement handles and are never hit targets.
 for(const pile of state.tablePiles||[]){
  const slot=Number.isInteger(pile.slot)?slots[pile.slot]:null;
  const first=pile.cards[0];
  const roleNames={pile:'束',tableau:'場札',foundation:'組札',waste:'タロン',discard:'捨て札'};
  const role=roleNames[TabulaTablePiles.roleOf(pile)]||'束';
  const number=slot?String(pile.slot+1):pile.id.replace('pile-','');
  let label='';
  if(labelMode==='number')label=number;
  else if(labelMode==='position'||labelMode==='positionPlain')label=slot?(labelMode==='position'?number+' · ':'')+compactGridPositionName(slot.name):labelMode==='position'?role+' '+number:role;
  else if(labelMode==='card'&&first?.faceUp)label=physicalCardName(first,{table:true})+(first.reversed?'〈逆〉':'');
  if(!label)continue;
  const t=document.createElement('span');t.className='zone-label unified-label pile-label';
  t.textContent=label;t.title=label;
  if(slot&&(labelMode==='position'||labelMode==='positionPlain')){t.dataset.positionName=slot.name;t.dataset.positionNumber=number;}
  const x=pile.x,y=pile.y;
  const halfHeight=m.h/2+5;
  t.style.left=x+'%';
  t.style.top=`calc(${y}% + ${labelPlacement==='center'?0:labelPlacement==='below'?halfHeight:-halfHeight}px)`;
  t.style.setProperty('transform',labelPlacement==='center'?'translate(-50%,-50%)':labelPlacement==='below'?'translate(-50%,0)':'translate(-50%,-100%)','important');
  zone.append(t);
  // Pile labels use the same unclamped center alignment as card labels.
 }
}
function refreshDraggedSlotLabel(){refreshTableLabels()}
const baseRender=render;render=function(){baseRender();refreshTableLabels();inspectFourSeasonsCompletion()};
const galleryBody=document.createElement('div');galleryBody.className='detail-body';const galleryImage=$('cardGalleryLarge');galleryImage.before(galleryBody);galleryBody.append(galleryImage);const galleryCopy=document.createElement('aside');galleryCopy.id='galleryCardText';galleryCopy.className='detail-copy';galleryCopy.hidden=true;galleryBody.append(galleryCopy);
const textToggle=document.createElement('button');textToggle.type='button';textToggle.textContent='文章：表示';textToggle.onclick=()=>{detailTextVisible=!detailTextVisible;textToggle.textContent=detailTextVisible?'文章：表示':'文章：非表示';galleryShowLarge(GALLERY.index)};
const textEdit=document.createElement('button');textEdit.type='button';textEdit.textContent='文章を編集';textEdit.onclick=()=>editCardText(GALLERY.listed[GALLERY.index],GALLERY.deckId);document.querySelector('.gallery-lightbox-bar').append(textToggle,textEdit);
// Text-only files complement full instrument exports; they never change card definitions.
function cardTextExportData(id=settings.deckId,definition=null){
 const d=definition||customTextDeck(id)||blueprintFor(id);
 return {format:'tabula-card-texts',version:2,exportedAt:new Date().toISOString(),deckId:id,deckName:d?.name||'TABULA TAROT',texts:completeDeckTexts(id,d)};
}
function parseImportedCardTexts(data){
 if(!data||data.format!=='tabula-card-texts'||![1,2].includes(data.version??1)
  ||!data.texts||typeof data.texts!=='object'||Array.isArray(data.texts))
  throw Error('TABULAのカード文章JSON（v1／v2）を選択してください。');
 const entries=Object.entries(data.texts);
 if(entries.length>10000)throw Error('カード文章の件数が多すぎます。');
 const imported={};
 for(const [id,record] of entries){
  if(!id||id==='__proto__'||id==='constructor'||id==='prototype'||id.length>180)throw Error('カードIDが不正です。');
  if(typeof record==='string')imported[id]={body:record,source:''};
  else if(record&&typeof record==='object'&&!Array.isArray(record)&&typeof record.body==='string')
   imported[id]=TabulaInstrumentData.textRecord(record);
  else throw Error('カード「'+id+'」の文章データが不正です。');
 }
 if(!entries.length)throw Error('読み込む文章がありません。');
 return imported;
}
const enlarge=document.createElement('button');enlarge.id='enlargeSelected';enlarge.type='button';enlarge.textContent='拡大';$('cardControls').append(enlarge);
const cardViewerOwner=Symbol('table-object-viewer');
function showCardViewer(content,origin){
 const V=TabulaObjectView,W=V.windowHost();
 if(!W.show(cardViewerOwner,{origin:origin||document.activeElement,layout:'wide',label:'カードのクローズアップ',fallback:()=>inspectionButton}))return false;
 const close=V.closeButton('×',()=>W.close(cardViewerOwner),{className:'close object-viewer-close'});close.setAttribute('aria-label','卓へ戻る');
 content.classList.add('object-viewer-content');
 W.dialog.replaceChildren(close,content);W.focusClose(cardViewerOwner);return true;
}
// Shared card presentation: extraction mode does not determine the artwork.
function cardPresentation(c,{blueprint=activeBlueprint(),deck=undefined,appearance='standard',tabletop=false,preferences=null}={}){
 if(blueprint)return blueprintCardMarkup(c,blueprint,preferences||settings);
 if((preferences?preferences.cardDesign==='standard':deck===undefined?settings.cardDesign==='standard':deck?.faceStyle!=='simple')&&TABULA_TAROT_IMAGES[c.id])return cardArtworkMarkup(finishedCardSource(c,tabletop,appearance,deck,preferences||settings));
 return simpleCardMarkup(c);
}
// Resolve detail artwork and text together. The same physical source is
// used even when several cards share a catalogue face ID.
function physicalCardName(item,{table=false,sourceLabel=false}={}){
 const detail=physicalCardDetail(item);
 if(!detail)return item.id;
 const registry=liveCombinedRegistry();
 if(!registry)return table?tableCardName(detail.c):detail.display.name;
 const source=registry.sources.find(s=>s.id===item.sourceDeck),config=source.original.settings;
 const lang=config.tableCardLanguage||'linked',bp=detail.options.blueprint;
 const name=!table||lang==='linked'?detail.display.name:bp?(bp.id===BUILTIN_PLAYING.id?TabulaDeckBlueprint.playingName(detail.c,lang):detail.display.name):TabulaDeckStore.translatedName(detail.c,lang);
 return sourceLabel?name+'（組 '+(registry.sources.indexOf(source)+1)+'）':name;
}
function physicalCardDetail(item){
 const combined=liveCombinedRegistry();
 if(!combined){const c=workingCard(item.id);return c?{c,display:displayCard(c),deckId:settings.deckId,options:{appearance:appearanceForCard(item)}}:null}
 const source=combined.sources.find(s=>s.id===item.sourceDeck);
 if(!source)throw Error('Unknown card detail source');
 const config=source.original.settings,blueprint=blueprintFor(config.deckId),deck=deckLibrary.find(d=>d.id===config.deckId)||null;
 const c=liveCardPresentation().card(item);
 if(!c)return null;
 const display=blueprint?c:{...c,name:deck?.names?.[c.id]||TabulaDeckStore.translatedName(c,deck?.language||config.cardLanguage||'original'),number:c.group==='major'&&deck&&Object.hasOwn(deck.majorNumbers,c.id)?deck.majorNumbers[c.id]:c.number};
 return {c,display,deckId:config.deckId,options:{blueprint,deck,preferences:config,appearance:appearanceForCard(item)}};
}
function cardRevelationFace(c,options={}){
 if(c.lotItem)return TabulaObjectView.paperFace(c.lotItem);
 const face=TabulaObjectView.element('div','card-revelation-face');
 face.innerHTML=cardPresentation(c,{...options,tabletop:false});
 return face;
}
function renderCardDetailFrame(frame,c,{blueprint=activeBlueprint(),deck=undefined,appearance='standard',reversed=false,physical=null,preferences=null}={}){
 if(c.lotItem){const paper=TabulaObjectView.paperFace(c.lotItem);paper.id='tableCardLarge';frame.replaceChildren(paper);frame.style.transform=reversed?'rotate(180deg)':'';return}
 frame.replaceChildren();frame.style.transform='';frame.classList.toggle('worn-artwork',appearance==='worn');frame.dataset.appearance=appearance;
 frame.dataset.wornAsset=String(appearance==='worn'&&wornMaterialAvailable(c.id));
 if(appearance==='worn'&&physical)frame.dataset.wearVariant=wearVariant(physical);else delete frame.dataset.wearVariant;
 const visual=document.createElement(blueprint?'div':'template');
 if(blueprint){visual.className='blueprint-card-view';visual.innerHTML=cardPresentation(c,{blueprint,deck,appearance,preferences});frame.append(visual);visual.style.transform=reversed?'rotate(180deg)':''}
 else{visual.innerHTML=cardPresentation(c,{blueprint:null,deck,appearance,preferences});const art=visual.content.firstElementChild;if(art){art.id='tableCardLarge';art.setAttribute('aria-label',c.name);frame.append(art);if(appearance==='worn')frame.style.transform=reversed?'rotate(180deg)':'';else art.style.transform=reversed?'rotate(180deg)':''}}
}
function catalogueCardContext(ref,id){
 const deckId=ref.startsWith('deck:')?ref.slice(5):null;if(!deckId)return null;
 const blueprint=blueprintFor(deckId),deck=deckLibrary.find(x=>x.id===deckId)||null;
 if(!blueprint&&!deck&&deckId!=='builtin'&&deckId!=='simple')return null;
 const c=cardsForPool(deckId,'all',[],blueprint).find(x=>x.id===id);if(!c)return null;
 return {deckId,c:blueprint?c:{...c,name:deck?.names?.[c.id]||TabulaDeckStore.translatedName(c,deck?.language||settings.cardLanguage||'original'),number:c.group==='major'&&deck&&Object.hasOwn(deck.majorNumbers,c.id)?deck.majorNumbers[c.id]:c.number},blueprint,deck};
}
function openTableCard(index,{returnToComparison=false,origin=null}={}){
 const p=state.placed[index];if(!p)return;if(!p.faceUp){setStatus('表向きのカードを選ぶと拡大できます。');return}
 const detail=physicalCardDetail(p);if(!detail)return;
 const c=detail.display;
 const position=p.slot!=null?getSlots()[p.slot]:null,V=TabulaObjectView;
 let context=null;
 if(position){context=V.element('section','table-reading-context');context.setAttribute('aria-label','位置の意味');context.append(V.element('strong','',String(p.slot+1)+'. '+position.name));if(position.detail)context.append(V.element('p','',position.detail));}
 const body=V.element('div','table-card-view detail-body'),frame=V.element('div');frame.id='tableCardArtFrame';
 const art=V.element('img');art.id='tableCardLarge';art.alt=c.name;frame.append(art);
 const copy=V.element('aside','detail-copy');copy.id='tableCardText';copy.hidden=true;body.append(frame,copy);
 const footer=V.element('div','table-card-footer'),visible=state.placed.map((p,i)=>p.faceUp?i:-1).filter(i=>i>=0);
 const controls=V.navigationControls({entries:visible,selected:index,onSelect:i=>openTableCard(i,{returnToComparison}),ids:{previous:'tableCardPrev',next:'tableCardNext'}});
 footer.append(controls.row);
 if(returnToComparison)footer.append(V.button('比較に戻る',openInspectionComparison));
 const content=V.element('div','object-viewer-content');
 V.mountViewer(content,{title:c.name+(p.reversed?'〈逆位置〉':'〈正位置〉'),context,body,footer});
 if(!showCardViewer(content,origin))return;
 const update=()=>{renderCardDetailFrame($('tableCardArtFrame'),c,{...detail.options,reversed:p.reversed,physical:p});renderDetailText($('tableCardText'),detail.c,detail.deckId);
 };update();

 const copyToggle=document.createElement('button');copyToggle.type='button';copyToggle.textContent=detailTextVisible?'文章：表示':'文章：非表示';copyToggle.hidden=false;copyToggle.onclick=()=>{detailTextVisible=!detailTextVisible;copyToggle.textContent=detailTextVisible?'文章：表示':'文章：非表示';renderDetailText($('tableCardText'),detail.c,detail.deckId)};$('tableCardNext').parentElement.after(copyToggle);
}
enlarge.onclick=()=>openTableCard(state.selected,{origin:enlarge});
const inspectionButton=document.createElement('button');
inspectionButton.id='inspectCards';inspectionButton.type='button';
inspectionButton.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg><span>カードを見る</span>';
inspectionButton.setAttribute('aria-pressed','false');
inspectionButton.title='閲覧モードを切り替えます。表向きのカードをクリックすると完成形と説明を表示します。';
document.querySelector('.table-utility-actions').prepend(inspectionButton);

/* Comparison selection belongs to inspection mode; never alters the physical table. */
const inspectionTray=document.createElement('div');
inspectionTray.id='inspectionTray';inspectionTray.className='inspection-tray';inspectionTray.hidden=true;
inspectionTray.setAttribute('role','group');inspectionTray.setAttribute('aria-label','閲覧モードの操作');
const inspectSingle=document.createElement('button'),inspectMulti=document.createElement('button');
inspectSingle.type=inspectMulti.type='button';
inspectSingle.textContent='一枚を見る';inspectMulti.textContent='複数選択';
const inspectCount=document.createElement('span');inspectCount.className='inspection-count';inspectCount.setAttribute('aria-live','polite');
const inspectAll=document.createElement('button');inspectAll.type='button';inspectAll.textContent='全てを選択';
 const inspectCompare=document.createElement('button');inspectCompare.type='button';inspectCompare.textContent='比較表示';
const inspectClear=document.createElement('button');inspectClear.type='button';inspectClear.textContent='選択解除';
inspectionTray.append(inspectSingle,inspectMulti,inspectCount,inspectAll,inspectCompare,inspectClear);
document.body.append(inspectionTray);
function refreshInspectionTray(){
 const lot=window.TabulaLotWorkspace?.isActive()?window.TabulaLotWorkspace.inspectionState():null;
 const enabled=lot?lot.active:inspectMode,mode=lot?lot.mode:inspectSelectionMode,count=lot?lot.count:inspectSelection.length;
 inspectionTray.hidden=!enabled;
 inspectSingle.setAttribute('aria-pressed',String(mode==='single'));
 inspectMulti.setAttribute('aria-pressed',String(mode==='multi'));
 const multi=mode==='multi';
 inspectCount.hidden=!multi;
 inspectAll.hidden=!multi;
 inspectCompare.hidden=!multi;
 inspectClear.hidden=!multi;
 inspectCount.textContent=count+'枚選択';
 inspectAll.disabled=lot?!lot.available:!state.placed.some(p=>p.faceUp&&physicalCardDetail(p));
 inspectCompare.disabled=count<2;
 inspectClear.disabled=!count;
}
function chooseInspectionSelectionMode(mode){
 if(TabulaToolInspection.run('choose',mode))return;
 inspectSelectionMode=mode==='multi'?'multi':'single';
 inspectSelection=[];
 refreshInspectionTray();render();
 setStatus(inspectSelectionMode==='multi'?'比較する表向きのカードを順に選んでください（もう一度タップすると解除）。':'一枚閲覧：表向きのカードをクリックしてください。');
}
inspectSingle.onclick=()=>chooseInspectionSelectionMode('single');
inspectMulti.onclick=()=>chooseInspectionSelectionMode('multi');
inspectClear.onclick=()=>{if(TabulaToolInspection.run('clear'))return;inspectSelection=[];refreshInspectionTray();render()};
 inspectAll.onclick=()=>{
  if(TabulaToolInspection.run('all'))return;
  // Select only visible, inspectable cards without revealing or moving them.
  inspectSelection=state.placed.map((card,index)=>({card,index}))
   .filter(({card})=>card.faceUp&&physicalCardDetail(card))
   // Bulk selection follows the spread's reading positions, not the order
   // in which cards were physically dealt (Significators may be placed first).
   // Free-position cards follow numbered positions in their existing order.
   .sort((a,b)=>{
    const as=Number.isInteger(a.card.slot)?a.card.slot:Infinity;
    const bs=Number.isInteger(b.card.slot)?b.card.slot:Infinity;
    return as-bs||a.index-b.index;
   }).map(({index})=>index);
  refreshInspectionTray();render();
  setStatus(inspectSelection.length+'枚の表向きカードを選択しました。「比較表示」で一覧を確認できます。');
 };
function openInspectionComparison(){
 const entries=inspectSelection.map(i=>({index:i,card:state.placed[i]})).filter(x=>x.card?.faceUp&&physicalCardDetail(x.card));
 if(entries.length<2){setStatus('比較する表向きのカードを2枚以上選んでください。');return}
 const originalFocus=document.activeElement,V=TabulaObjectView;
 const panel=V.element('div','inspection-comparison'),lead=V.element('p','inspection-comparison-lead','選択順に表示しています。カードを押すと一枚の詳細を確認できます。');
 const grid=V.resultGrid(entries.map(({card:p,index},n)=>{
  const detail=physicalCardDetail(p);const position=Number.isInteger(p.slot)?getSlots()[p.slot]:null;
  const visual=V.element('div','inspection-comparison-face');
  const presentation=liveCardPresentation();visual.innerHTML=presentation.mark(detail.c,presentation.appearance(p),p);
  if(p.reversed)visual.style.transform='rotate(180deg)';
  return {ordinal:n+1,label:position?(p.slot+1)+'. '+position.name:'自由配置 '+(index+1),name:detail.display.name+(p.reversed?'〈逆〉':''),face:visual,onSelect:()=>{detailTextVisible=true;openTableCard(index,{returnToComparison:true,origin:originalFocus})}};
 }));
 grid.id='inspectionComparisonGrid';
 V.mountViewer(panel,{title:'カード比較',context:lead,body:grid,mode:'comparison'});
 showCardViewer(panel,originalFocus);
}
inspectCompare.onclick=()=>{if(TabulaToolInspection.run('compare'))return;openInspectionComparison()};
function inspectionEnabled(){return inspectMode&&!spreadWorkbench;}
function setInspectionMode(enabled){
 if(enabled&&spreadWorkbench){setStatus('スプレッド編集を終了してください。');return;}
 cancelCardLongPress();
 if(enabled){$('stage').classList.remove('camera-moving');drag?.untrack?.();clearStackIntent(drag);drag=null;clearDeckPreview();}
 inspectMode=!!enabled;
 if(!inspectMode){inspectSelectionMode='single';inspectSelection=[];}
 refreshInspectionTray();
 inspectionButton.setAttribute('aria-pressed',String(inspectMode));
 inspectionButton.querySelector('span').textContent=inspectMode?'カードを見る：ON':'カードを見る';
 $('surface').classList.toggle('card-inspection-mode',inspectMode);
 render();
 setStatus(inspectMode?'閲覧モード：表向きのカードをクリック（Escで終了）。':'通常操作に戻りました。');
}
TabulaToolInspection.register('card',{toggle:()=>setInspectionMode(!inspectMode),notebook:()=>$('spreadArchive').hidden?openSpreadArchive():closeSpreadArchive()});
TabulaToolInspection.register('dice',{toggle:()=>{const dice=window.TabulaDiceTable;dice?.setInspection(!dice.inspectionActive())},notebook:()=>openCastingArchive()});
TabulaToolInspection.register('lot',{toggle:()=>window.TabulaLotWorkspace?.inspect(),notebook:()=>window.TabulaLotWorkspace?.guide(),choose:mode=>window.TabulaLotWorkspace?.chooseInspectionMode(mode),clear:()=>window.TabulaLotWorkspace?.clearInspection(),all:()=>window.TabulaLotWorkspace?.selectAllInspection(),compare:()=>window.TabulaLotWorkspace?.compareInspection(inspectCompare)});
TabulaToolInspection.setContext(()=>window.TabulaLotWorkspace?.isActive()?'lot':document.body.classList.contains('tabula-dice-mode')?'dice':'card');
inspectionButton.onclick=()=>TabulaToolInspection.run('toggle');
window.addEventListener('tabula:tool-context',event=>{
 if(typeof event.detail?.id==='string'&&!event.detail.id.startsWith('card:')&&inspectMode)setInspectionMode(false);
});
function openDiceDetail(content, origin){
 tableDetailFocus=origin;
 modal('');
 $('modalContent').append(content);
 $('modalBg').querySelector('.modal').scrollTop=0;
 $('modalClose').focus({preventScroll:true});
}
function inspectTableCard(index,origin){
 if(!inspectionEnabled())return;
 const item=state.placed[index];if(!item)return;
 if(!item.faceUp){setStatus('伏せ札です。閲覧モードを終了して開いてください。');return;}
 if(inspectSelectionMode==='multi'){
  const at=inspectSelection.indexOf(index);
  if(at>=0)inspectSelection.splice(at,1);else inspectSelection.push(index);
  refreshInspectionTray();render();
  setStatus(inspectSelection.length+'枚選択中。2枚以上で「比較表示」ができます。');
  return;
 }
 // Every new inspection starts with the finished card and its available text.
 // Navigation within that reading keeps any subsequent display choices.
 detailTextVisible=true;
 openTableCard(index,{origin:origin||inspectionButton});
}
document.addEventListener('keydown',e=>{
 if(GALLERY.visible||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable)return;
 if(TabulaObjectView.windowHost().any()||TabulaObjectView.revealActive())return;
 if(e.key==='Escape'){
  if($('modalContent').querySelector('.dice-detail')&&$('modalBg').classList.contains('open')){e.preventDefault();closeModal();}
  else if(window.TabulaLotWorkspace?.isActive()&&window.TabulaLotWorkspace.inspectionActive()){e.preventDefault();window.TabulaLotWorkspace.setInspection(false);inspectionButton.focus();}
  else if(document.body.classList.contains('tabula-dice-mode')&&window.TabulaDiceTable?.inspectionActive()&&!$('modalBg').classList.contains('open')){e.preventDefault();window.TabulaDiceTable.setInspection(false);inspectionButton.focus();}
  else if(inspectMode&&!$('modalBg').classList.contains('open')){e.preventDefault();setInspectionMode(false);inspectionButton.focus();}
 }
});

// A presentation-only overlay: retain the original DOM, canvas and camera.
function installTablePresentation(){
 const shell=document.querySelector('.stage-shell'),stage=$('stage'),surface=$('surface'),entry=$('tablePresentation');
 const exit=document.createElement('button');exit.type='button';exit.id='tablePresentationExit';exit.textContent='鑑賞を終了';exit.hidden=true;
 document.body.append(exit);
 let active=false,oldInert=false,blocked=[];
 const fit=()=>{
  if(!active)return;
  const w=surface.offsetWidth,h=surface.offsetHeight;
  if(!w||!h)return;
  // Fit the existing camera view into the viewport without changing its
  // stored zoom, card size or physical coordinates.
  const factor=Math.min(1,stage.clientWidth/w,stage.clientHeight/h);
  stage.style.setProperty('--presentation-fit',String(factor));
 };
 const leave=()=>{
  if(!active)return;
  active=false;document.body.classList.remove('table-presentation');
  stage.inert=oldInert;
  blocked.forEach(([node,value])=>{node.inert=value});blocked=[];
  for(const key of ['--presentation-width','--presentation-height','--presentation-fit'])stage.style.removeProperty(key);
  exit.hidden=true;entry.setAttribute('aria-pressed','false');entry.focus({preventScroll:true});
 };
 const enter=()=>{
  if(active||storageOperationBusy()||spreadWorkbench||$('modalBg').classList.contains('open')||document.querySelector('dialog[open]')||document.body.classList.contains('spread-archive-open')){setStatus('卓の操作を終えてから鑑賞モードを開いてください。');return}
  const w=surface.offsetWidth,h=surface.offsetHeight;
  if(!w||!h)return;
  stage.style.setProperty('--presentation-width',w+'px');stage.style.setProperty('--presentation-height',h+'px');
  oldInert=stage.inert;stage.inert=true;
  blocked=[...document.querySelectorAll('.shell>aside,.main>*:not(.stage-shell)')].map(node=>[node,node.inert]);
  blocked.forEach(([node])=>{node.inert=true});
  active=true;document.body.classList.add('table-presentation');exit.hidden=false;entry.setAttribute('aria-pressed','true');fit();exit.focus({preventScroll:true});
 };
 entry.onclick=enter;exit.onclick=leave;
 window.addEventListener('resize',()=>{if(active)leave()});
 document.addEventListener('keydown',e=>{if(!active)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();return}if(e.key!=='Tab'&&e.target!==exit){e.preventDefault();e.stopImmediatePropagation()}},true);
}
function installTableToolLayout(){
 const toolbar=document.querySelector('.toolbar'),utility=document.querySelector('.table-utility-actions');
 const inspect=$('inspectCards'),notebook=$('spreadNotebook');
 inspect.classList.add('toolbar-icon');inspect.querySelector('svg').outerHTML='<svg viewBox="0 0 28 28" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="2" width="15" height="23" rx="2"/><path d="m10.5 6 3 4-3 4-3-4z" stroke-width="1.1"/><path d="M6 20h4"/><circle cx="18" cy="17" r="5.5" fill="#25352f"/><path d="m22 21 4 4" stroke-width="2" stroke-linecap="round"/></svg>';inspect.querySelector('span').classList.add('tool-sr-only');inspect.setAttribute('aria-label','カードを見る');inspect.dataset.toolLabel='カードを見る';
 notebook.classList.add('toolbar-icon');notebook.querySelector('span:last-child').classList.add('tool-sr-only');notebook.dataset.toolLabel='手帖';notebook.title='手帖を開く';
 const fit=document.createElement('button');fit.type='button';fit.id='mobileTableFit';fit.textContent='全景';fit.title='卓全体を表示';fit.setAttribute('aria-label','卓全体を表示');fit.onclick=resetTableCamera;
 $('newSessionStandalone').textContent='新しい占い';
 const quickDeck=installToolbarDeckPicker();
 const quickSpread=document.createElement('div');quickSpread.className='toolbar-spread-shortcut';quickSpread.title='展開法を選択';quickSpread.innerHTML='<span>展開法</span><select id="spreadQuickSelect" aria-label="展開法を選択"></select>';toolbar.append($('desktopTableViews'),fit,$('tableZoomLabel'),quickSpread,inspect,notebook,$('newSessionStandalone'));syncSpreadShortcut();$('spreadQuickSelect').addEventListener('change',e=>{const source=$('spread');source.value=e.target.value;source.dispatchEvent(new Event('change',{bubbles:true}));syncSpreadShortcut();});
 // A compact information control beside the active spread; the atlas is its second entrance.
 const spreadInfo=document.createElement('button');spreadInfo.id='spreadInfoButton';spreadInfo.type='button';
 spreadInfo.textContent='ⓘ';spreadInfo.title='このスプレッドの解説を見る';spreadInfo.setAttribute('aria-label','現在のスプレッドの解説');
 quickSpread.append(spreadInfo);spreadInfo.onclick=e=>{e.preventDefault();openSpreadGuide(settings.spread)};
 const soundButton=document.createElement('button');soundButton.type='button';soundButton.id='toolbarSoundToggle';soundButton.className='toolbar-icon';soundButton.dataset.toolLabel='効果音';soundButton.onclick=()=>{settings.sound=!settings.sound;prepareOpeningSound();syncToolbarSoundButton();saveLocal();};syncToolbarSoundButton();
 const atlasMenu=document.createElement('button');atlasMenu.id='spreadAtlasMenu';atlasMenu.type='button';atlasMenu.className='spread-atlas-menu';
 atlasMenu.innerHTML='<svg viewBox="0 0 24 24" width="19" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="9" y="2" width="6" height="9" rx="1"/><rect x="2" y="13" width="6" height="9" rx="1"/><rect x="9" y="13" width="6" height="9" rx="1"/><rect x="16" y="13" width="6" height="9" rx="1"/></svg><span>スプレッド図鑑</span>';atlasMenu.onclick=()=>openSpreadAtlas();
 const gallery=$('cardGalleryOpen');gallery.innerHTML='<svg viewBox="0 0 24 24" width="19" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="3" y="3" width="13" height="18" rx="2" transform="rotate(-9 10 12)"/><rect x="7" y="2" width="13" height="18" rx="2"/><path d="m13.5 6 3 4-3 4-3-4z"/></svg><span>カード図鑑</span>';gallery.setAttribute('aria-label','カード図鑑を開く');$('instrumentReferenceButtons').append(gallery,atlasMenu);
 const slider=$('cardSizeScale');const field=slider.closest('label');field.hidden=true;field.style.display='none';const sizeControls=document.createElement('div');sizeControls.className='toolbar-card-size';sizeControls.title='カードそのものの大きさを調整';const buttons={};for(const [id,label,title] of [['zoomOut','−','カードサイズを小さくする'],['zoomReset','標準','この展開法の標準サイズに戻す'],['zoomIn','＋','カードサイズを大きくする']]){const b=$(id);b.textContent=label;b.title=title;b.setAttribute('aria-label',title);buttons[id]=b;}const sizeValue=document.createElement('output');sizeValue.id='cardSizeQuickValue';sizeValue.title='カードサイズ倍率';sizeValue.setAttribute('aria-label','カードサイズ倍率');const sizeLabel=document.createElement('span');sizeLabel.className='toolbar-size-label';sizeLabel.textContent='札';const labelToggle=document.createElement('button');labelToggle.type='button';labelToggle.id='toolbarLabelToggle';
 labelToggle.onclick=()=>{const cycle=activeLabelCycle(),index=cycle.indexOf(effectiveLabelMode());setTableLabelMode(cycle[(index+1)%cycle.length]);};
 sizeControls.append(sizeLabel,labelToggle,buttons.zoomOut,sizeValue,buttons.zoomIn,buttons.zoomReset);quickSpread.before(sizeControls);window.TabulaToolSize.caption('札',null);bindCardSizeControls();syncToolbarLabelCycle();const mobileActions=document.createElement('div');mobileActions.className='mobile-cockpit-actions';mobileActions.append(quickDeck,quickSpread,soundButton,inspect,notebook,$('newSessionStandalone'));toolbar.append(mobileActions);
 // Keep the desktop toolbar in two indivisible groups. When a second line is
 // required, it always begins at the spread selector, not at an arbitrary icon.
 // On mobile these wrappers become display:contents, preserving its grid.
 const leading=document.createElement('div');leading.className='toolbar-leading';
 const trailing=document.createElement('div');trailing.className='toolbar-trailing';
 for(const id of ['status','workspaceSwitcher','desktopTableViews','mobileTableFit','tableZoomLabel']){
  const node=$(id);if(node)leading.append(node);
 }
 leading.append(sizeControls);
 trailing.append(mobileActions);
 toolbar.append(leading,trailing);
 // Move status feedback out of the header, directly between the table and the action row.
 const message=$('status');message.classList.add('table-status');message.setAttribute('role','status');message.setAttribute('aria-live','polite');
 document.querySelector('.stage-shell').append(message);
 updateCardSizeQuickValue();
 const onResize=()=>{
   fit.hidden=!mobileCameraEnabled();
   const undo=$('tableUndo');
   // Keep undo in the mobile action grid without changing its desktop home.
   // Moving the existing button preserves its click handler and disabled state.
   if(window.innerWidth<=780)mobileActions.insertBefore(undo,$('newSessionStandalone'));
   else sizeControls.before(undo);
  };window.addEventListener('resize',onResize);onResize();
 applyTableCamera();
}

let selectedCandle=null;
const candlePalette=[['蜜蝋','#d8b977'],['白','#eee4ce'],['黒','#343239'],['赤','#a62f30'],['橙','#d07c32'],['黄','#e4c65c'],['緑','#44704b'],['青','#3c6091'],['紫','#785080'],['桃','#ce929a'],['茶','#73503a'],['銀','#a8adb2']];
// Zodiac spectrum: MAJYUTSUDO COLORS / Golden Dawn-inspired digital palette.
const candleZodiacPalette=[['牡羊座','#c62828','♈︎'],['牡牛座','#e65100','♉︎'],['双子座','#ff9800','♊︎'],['蟹座','#ffb300','♋︎'],['獅子座','#fdd835','♌︎'],['乙女座','#c0ca33','♍︎'],['天秤座','#43a047','♎︎'],['蠍座','#009688','♏︎'],['射手座','#1565c0','♐︎'],['山羊座','#283593','♑︎'],['水瓶座','#7b1fa2','♒︎'],['魚座','#ad1457','♓︎']];
const candleColorEntries=[...candlePalette,...candleZodiacPalette];
function altarCandles(){if(!Array.isArray(settings.candles))settings.candles=[{id:'left',x:5,y:25,color:'#d8b977',lit:true},{id:'right',x:95,y:25,color:'#d8b977',lit:true}];return settings.candles;}
function candleArtwork(c,i){const id='altar-candle-'+(++artworkSerial),top=c.length==='short'?80:47,shift=top-47;return `<svg viewBox="0 0 120 210" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>
<linearGradient id="${id}-brass"><stop stop-color="#38271c"/><stop offset=".18" stop-color="#8e6735"/><stop offset=".39" stop-color="#dbc28a"/><stop offset=".49" stop-color="#9d783e"/><stop offset=".68" stop-color="#5e4227"/><stop offset=".85" stop-color="#bd9a57"/><stop offset="1" stop-color="#473021"/></linearGradient>
<linearGradient id="${id}-wax"><stop stop-color="#000" stop-opacity=".42"/><stop offset=".24" stop-color="#000" stop-opacity="0"/><stop offset=".43" stop-color="#fff4d6" stop-opacity=".38"/><stop offset=".7" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".36"/></linearGradient>
<radialGradient id="${id}-light"><stop stop-color="#ffd994" stop-opacity=".28"/><stop offset="1" stop-color="#e9b05c" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}-shadow"><stop stop-opacity=".65"/><stop offset="1" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}-flame" x2="0" y2="1"><stop stop-color="#d88635"/><stop offset=".4" stop-color="#ffc863"/><stop offset=".78" stop-color="#fff6d6"/><stop offset="1" stop-color="#9bb5d9"/></linearGradient></defs>
<ellipse cx="62" cy="196" rx="57" ry="12" fill="url(#${id}-shadow)"/>
${c.lit?`<ellipse cx="60" cy="186" rx="59" ry="22" fill="url(#${id}-light)"/><ellipse cx="60" cy="${top-11}" rx="38" ry="35" fill="url(#${id}-light)"/>`:''}
<g fill="url(#${id}-brass)" stroke="#4c3824" stroke-width=".7">
<ellipse cx="60" cy="190" rx="37" ry="9"/>
<path d="M23 187L24 183Q36 180 48 171Q56 161 55 151L54 145H66L65 151Q64 161 72 171Q84 180 96 183L97 187Q60 199 23 187Z"/>
<ellipse cx="60" cy="184" rx="35" ry="8"/>
<path d="M29 182Q45 177 51 164Q56 154 54 145H66Q64 154 69 164Q75 177 91 182Q60 193 29 182Z"/>
<path d="M54 150Q51 147 54 144Q59 141 53 138Q47 135 47 128L44 118Q60 112 76 118L73 128Q73 135 67 138Q61 141 66 144Q69 147 66 150Z"/>
<ellipse cx="60" cy="118" rx="16" ry="4"/>
</g>
<path d="M29 187Q60 197 92 187M36 182Q60 189 84 182M49 121Q60 124 71 121M57 151Q60 168 45 178" fill="none" stroke="#e9ce93" stroke-opacity=".46" stroke-width=".7"/>
<path d="M48 ${top}Q60 ${top-3} 72 ${top}L72 118Q60 122 48 118Z" fill="${escapeHTML(c.color)}"/><path d="M48 ${top}Q60 ${top-3} 72 ${top}L72 118Q60 122 48 118Z" fill="url(#${id}-wax)"/>
<g transform="translate(0 ${shift})"><path d="M48 48Q51 52 51 63Q51 70 54 68L55 53Q57 49 59 54L61 75Q65 80 66 72L66 52Q69 54 72 49" fill="none" stroke="#fff1c8" stroke-opacity=".3" stroke-width="2"/>
<ellipse cx="60" cy="47" rx="12" ry="4" fill="${escapeHTML(c.color)}" stroke="#e7cf99" stroke-opacity=".5"/><ellipse cx="60" cy="47" rx="4" ry="1.6" fill="#725537"/><path d="M60 47Q58 43 60 39" stroke="#35271f" stroke-width="1.5" fill="none"/>
${c.lit?`<g class="candle-flame" style="animation-delay:-${i*.73}s"><path d="M60 43C45 40 54 23 61 13C59 27 73 37 60 43Z" fill="url(#${id}-flame)"/><path d="M60 42Q55 37 61 29Q65 38 60 42" fill="#fff7d9"/></g>`:''}</g><path d="M44 118Q60 124 76 118" fill="none" stroke="#b89b5d" stroke-width="1.4"/></svg>`;}
function renderCandles(){const host=$('altar');host.replaceChildren();syncAltarShortcut();host.hidden=!settings.altar;host.style.display=settings.altar?'':'none';if(!settings.altar)return;const list=altarCandles();list.forEach((c,i)=>{const node=document.createElement('button');node.type='button';node.className='altar-object';node.title='キャンドルを選択・ドラッグで移動';node.setAttribute('aria-label','キャンドル '+(i+1));node.setAttribute('aria-pressed',String(c.id===selectedCandle));node.style.left=c.x+'%';node.style.top=c.y+'%';node.style.setProperty('--candle-scale',String(Math.max(.6,Math.min(1.8,(Number(c.size)||100)/100))));node.innerHTML=candleArtwork(c,i);host.append(node);
 let gesture=null;
 node.onpointerdown=e=>{if(e.button!==0)return;e.stopPropagation();selectedCandle=c.id;syncCandleControls();host.querySelectorAll('.altar-object').forEach(n=>n.setAttribute('aria-pressed',String(n===node)));const r=host.getBoundingClientRect();gesture={id:e.pointerId,x:e.clientX,y:e.clientY,ox:c.x,oy:c.y,w:r.width,h:r.height};node.setPointerCapture(e.pointerId);};
 node.onpointermove=e=>{if(!gesture||gesture.id!==e.pointerId)return;e.stopPropagation();const pc=window.innerWidth>780;c.x=Math.max(pc?0:5,Math.min(pc?100:95,gesture.ox+(e.clientX-gesture.x)/gesture.w*100));c.y=Math.max(pc?5:23,Math.min(pc?100:96,gesture.oy+(e.clientY-gesture.y)/gesture.h*100));node.style.left=c.x+'%';node.style.top=c.y+'%';};
 const finish=()=>{if(gesture){gesture=null;syncAltarShortcut();saveLocal();}};node.onpointerup=finish;node.onpointercancel=finish;node.onclick=e=>{e.stopPropagation();selectedCandle=c.id;syncCandleControls();};node.onkeydown=e=>{const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(v){e.preventDefault();const pc=window.innerWidth>780;c.x=Math.max(pc?0:5,Math.min(pc?100:95,c.x+v[0]));c.y=Math.max(pc?5:23,Math.min(pc?100:96,c.y+v[1]));node.style.left=c.x+'%';node.style.top=c.y+'%';syncAltarShortcut();saveLocal();}};
 });syncCandleControls();}
function syncCandleControls(){const list=altarCandles(),c=list.find(c=>c.id===selectedCandle);$('candleSelection').textContent=c?'選択中：キャンドル '+(list.indexOf(c)+1):'キャンドルをクリックして選択';for(const id of ['candleLength','candleSize','candleLit','candleRemove','candleDeselect','candleColor'])$(id).disabled=!c;document.querySelectorAll('#candleSwatches button,#candleZodiacSwatches button').forEach(b=>{b.disabled=!c;const active=!!c&&b.dataset.color===c.color.toLowerCase();b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});$('candleColorName').textContent=c?(candleColorEntries.find(p=>p[1]===c.color.toLowerCase())?.[0]||c.color.toUpperCase()):'色を変更するキャンドルを選択';if(c){$('candleLength').value=c.length==='short'?'short':'long';$('candleSize').value=String([60,80,100,120,140,160,180].includes(Number(c.size))?Number(c.size):100);$('candleColor').value=c.color;$('candleLit').checked=c.lit;} }
function installCandles(){const section=$('altarToggle').closest('section');section.querySelector('h2 .section-title').textContent='Ⅳ. アルター設定';const panel=document.createElement('div');panel.className='candle-settings stack';panel.innerHTML='<div class="row"><button type="button" id="candleAdd">キャンドルを追加</button></div><div class="mini" id="candleSelection"></div><label class="field">蝋燭の長さ<select id="candleLength"><option value="long">長</option><option value="short">短</option></select></label><label class="field">表示サイズ<select id="candleSize"><option value="60">60%（小）</option><option value="80">80%</option><option value="100">100%（標準）</option><option value="120">120%</option><option value="140">140%</option><option value="160">160%</option><option value="180">180%（最大）</option></select></label><span class="field" id="candleColorHeading">キャンドルの色を選ぶ</span><div class="swatches" id="candleSwatches" role="group" aria-labelledby="candleColorHeading"></div><span class="field" id="candleZodiacHeading">十二宮（G.D.）</span><div class="swatches" id="candleZodiacSwatches" role="group" aria-labelledby="candleZodiacHeading"></div><label class="candle-custom-color">任意の色<input type="color" id="candleColor" value="#d8b977" aria-label="キャンドルの任意色"></label><div class="mini" id="candleColorName"></div><label class="choice"><input type="checkbox" id="candleLit">火を灯す</label><button type="button" id="candleRemove">選択したキャンドルを取り除く</button><button type="button" id="candleDeselect">選択を解除</button><p class="mini">ドラッグで配置。テーブルの余白を押すと選択を解除できます。</p>';$('altarToggle').closest('label').after(panel);
 const clothHeading=document.createElement('div');clothHeading.className='field';clothHeading.id='clothColorHeading';clothHeading.textContent='クロスの色を選ぶ';$('swatches').before(clothHeading);$('swatches').setAttribute('role','group');$('swatches').setAttribute('aria-labelledby','clothColorHeading');
 const deselect=()=>{selectedCandle=null;$('altar').querySelectorAll('.altar-object').forEach(n=>n.setAttribute('aria-pressed','false'));syncCandleControls();};$('candleDeselect').onclick=deselect;
 $('stage').addEventListener('pointerdown',e=>{if(!e.target.closest('.altar-object'))deselect();},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')deselect();});
 const addColorSwatches=(entries,host)=>entries.forEach(([name,color,glyph],i)=>{const b=document.createElement('button');b.type='button';b.className='swatch';b.dataset.color=color;b.style.background=color;b.title=name;b.setAttribute('aria-label',name);if(glyph){b.classList.add('candle-zodiac-swatch');b.style.color=i>=2&&i<=5?'#30291e':'#fff5df';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 30 26');svg.setAttribute('aria-hidden','true');const t=document.createElementNS(svg.namespaceURI,'text');t.setAttribute('x','15');t.setAttribute('y','20');t.setAttribute('text-anchor','middle');t.setAttribute('fill','currentColor');t.textContent=glyph;svg.append(t);b.append(svg);}b.onclick=()=>{$('candleColor').value=color;$('candleColor').dispatchEvent(new Event('change'));};host.append(b);});
 addColorSwatches(candlePalette,$('candleSwatches'));addColorSwatches(candleZodiacPalette,$('candleZodiacSwatches'));
 $('candleAdd').onclick=()=>{const list=altarCandles(),c={id:'c'+Date.now()+Math.random().toString(36).slice(2,6),x:25+(list.length*17)%50,y:30+(list.length*11)%55,color:$('candleColor').value||'#d8b977',length:$('candleLength').value||'long',size:100,lit:true};list.push(c);selectedCandle=c.id;settings.altar=true;$('altarToggle').checked=true;render();saveLocal();};
 const change=()=>{const c=altarCandles().find(c=>c.id===selectedCandle);if(!c)return;c.color=$('candleColor').value;c.length=$('candleLength').value;c.size=Number($('candleSize').value)||100;c.lit=$('candleLit').checked;renderCandles();saveLocal();};$('candleLength').onchange=change;$('candleSize').onchange=change;$('candleColor').onchange=change;$('candleLit').onchange=change;$('candleRemove').onclick=()=>{settings.candles=altarCandles().filter(c=>c.id!==selectedCandle);selectedCandle=null;renderCandles();saveLocal();};}
installCandles();
const renderBeforeCandles=render;render=function(){renderBeforeCandles();renderCandles();};

const dealWorkbenchController=TabulaDealWorkbench.install({
 getDefaultFaceUp:()=>settings.dealFaceUp===true,
 setDefaultFaceUp:value=>{settings.dealFaceUp=value===true;saveLocal();setStatus(settings.dealFaceUp?'表向きで配札します。':'裏向きで配札します。')},
 deck:()=>state.deck.map(c=>({...c})),
 editorDeck:()=>[...state.deck,...state.placed,...(state.removed||[])].map(c=>({...c})),
 spreadCount:()=>settings.spread==='free'?0:getSlots().length,
 defaultOrder:()=>getDealOrder(),
 shuffleRecipes:()=>recipes.map(r=>({id:r.id,name:r.name,steps:r.steps.map(st=>({...st}))})),
 canStart:()=>!dualSession&&!state.placed.length&&!(state.removed||[]).length,
 commit:(cards,dealt=[],removed=[],positionOptions={})=>{
  const slots=getSlots();let order=settings.spread==='free'?[]:getDealOrder();
  if(positionOptions.mode==='random'){order=order.slice();for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}}
  if(positionOptions.mode==='custom'&&settings.spread!=='free')order=parseDealOrderInput(positionOptions.order);
  const placed=dealt.map((card,i)=>{
    const slot=i<order.length?order[i]:null;
    const pos=slot!==null&&slots[slot]?slots[slot]:{x:20+(i%7)*10,y:22+(Math.floor(i/7)%5)*13,angle:0};
    return {...card,slot,x:pos.x,y:pos.y,angle:pos.angle,origin:{...pos},faceUp:card.dealFaceUp===true,dragOrder:i+1};
  });
  const tableIds=new Set(positionOptions.tableRemovedIds||[]);
  const tableCards=removed.filter(c=>tableIds.has(c.id));
  const zoneRect=$('zone').getBoundingClientRect(),surfaceRect=$('surface').getBoundingClientRect(),size=metrics();
  const pileX=(surfaceRect.left+surfaceRect.width*.057+size.w/2-zoneRect.left)/zoneRect.width*100;
  const pileY=(surfaceRect.top+surfaceRect.height*.058+size.h/2-zoneRect.top)/zoneRect.height*100;
  const placeRemoved=(list)=>list.map((c,i)=>{const pos={x:pileX+i*.12,y:pileY+i*.12,angle:0};return {...c,slot:null,...pos,origin:{...pos},faceUp:false,auxiliaryPile:true,dragOrder:i+1}});

  let pileOverlay=null;
  function clearPileOverlay(){pileOverlay?.remove();pileOverlay=null}
  function pilePosition(index,count){
   // Match the physical cut: a centered horizontal row, with extra rows
   // only when full-size decks cannot fit side by side.
   const surface=$('surface').getBoundingClientRect(),stock=$('deck').getBoundingClientRect();
   const width=Math.max(1,surface.width),height=Math.max(1,surface.height);
   const cardW=stock.width||metrics().w,cardH=stock.height||metrics().h;
   const gap=Math.max(12,cardW*.2),step=cardW+gap;
   const available=Math.max(cardW,width-30);
   const columns=Math.max(1,Math.min(count,Math.floor((available+gap)/step)));
   const rows=Math.ceil(count/columns),row=Math.floor(index/columns),col=index%columns;
   const inRow=Math.min(columns,count-row*columns);
   const centerY=height*.40;
   const rowStep=cardH+Math.max(28,cardH*.24);
   const x=width/2+(col-(inRow-1)/2)*step;
   const y=centerY+(row-(rows-1)/2)*rowStep;
   return {x:x/width*100,y:y/height*100};
  }
  function makePileCard(index,count,amount){
   // Reuse the actual stock element so every selected back design,
   // physical card size and appearance (Standard/Pocket/Worn) is identical.
   const card=$('deck').cloneNode(false);
   card.removeAttribute('id');
   card.classList.remove('empty');
   card.classList.add('deal-pile-card');
   // The stock is hidden while split; cloned piles must remain visible.
   card.style.visibility='visible';
   card.removeAttribute('title');
   card.dataset.pileIndex=String(index);
   const label=document.createElement('span');label.className='deal-pile-caption';
   label.textContent='束'+String.fromCharCode(65+index)+' · '+amount+'枚';card.append(label);
   const point=pilePosition(index,count);
   card.style.left=point.x+'%';card.style.top=point.y+'%';
   card.style.transform='translate(-50%,-50%)';
   return card;
  }
  async function displayPileFrame(frame,prior){
   const surface=$('surface');
   if(frame.type==='split'){
    clearPileOverlay();
    const layer=document.createElement('div');layer.className='deal-pile-layer';layer.setAttribute('aria-hidden','true');surface.append(layer);pileOverlay=layer;
    const start=$('deck').getBoundingClientRect(),bounds=surface.getBoundingClientRect();
    const dx=start.left+start.width/2-bounds.left,dy=start.top+start.height/2-bounds.top;
    const nodes=frame.piles.map((cards,i)=>makePileCard(i,frame.piles.length,cards.length));
    nodes.forEach(node=>layer.append(node));
    await Promise.all(nodes.map(async(node,i)=>{
     const end=node.getBoundingClientRect();
     const x=dx-(end.left+end.width/2-bounds.left),y=dy-(end.top+end.height/2-bounds.top);
     const animation=node.animate([{transform:'translate(calc(-50% + '+x+'px),calc(-50% + '+y+'px)) scale(.8)',opacity:.75},{transform:'translate(-50%,-50%) scale(1)',opacity:1}],{duration:520+i*65,easing:'cubic-bezier(.2,.8,.2,1)'});
     try{await animation.finished}catch{}
    }));
    return;
   }
   if(!pileOverlay)return;
   if(frame.type==='collect'){
    const nodes=Array.from(pileOverlay.querySelectorAll('.deal-pile-card'));
    const order=Array.isArray(frame.collectOrder)?frame.collectOrder:nodes.map((_,i)=>i);
    const start=$('deck').getBoundingClientRect(),bounds=surface.getBoundingClientRect();
    for(let k=0;k<order.length;k++){
     const node=nodes.find(n=>Number(n.dataset.pileIndex)===order[k]);if(!node)continue;
     const end=node.getBoundingClientRect(),x=start.left+start.width/2-(end.left+end.width/2),y=start.top+start.height/2-(end.top+end.height/2);
     const animation=node.animate([{transform:'translate(-50%,-50%)',opacity:1},{transform:'translate(calc(-50% + '+x+'px),calc(-50% + '+y+'px)) scale(.82)',opacity:.28}],{duration:360,easing:'ease-in-out',fill:'forwards'});
     try{await animation.finished}catch{}
     node.style.visibility='hidden';
    }
    clearPileOverlay();return;
   }
   const labels=pileOverlay.querySelectorAll('.deal-pile-card');
   labels.forEach(node=>{
    const idx=Number(node.dataset.pileIndex),count=frame.piles[idx]?.length;
    if(count===undefined)return;
    node.style.opacity=count?1:.45;
    node.querySelector('.deal-pile-caption').textContent='束'+String.fromCharCode(65+idx)+' · '+count+'枚';
   });
  }

  const placeDealt=(list)=>placed.slice(0,list.length).map((card,i)=>({...card,dragOrder:i+tableCards.length+1}));
  state.selected=null;state.completionShown=false;state.dealCheckpoint=null;
  const timeline=Array.isArray(positionOptions.timeline)?positionOptions.timeline:null;
  if(timeline&&timeline.length){
    const finalIds=dealt.map(c=>c.id).join('|')+';'+removed.map(c=>c.id).join('|');
    const last=timeline[timeline.length-1];
    if(last.dealt.map(c=>c.id).join('|')+';'+last.removed.map(c=>c.id).join('|')!==finalIds)throw Error('ディール工程の最終結果が一致しません');
    const monteDeal=beginMonteCarloDeal();
    const sequence=[{type:'start',label:'開始',stock:[...state.deck],piles:[],selected:[],dealt:[],removed:[]},...timeline];
    let cursor=0;
    // PETAL allows brief overlap between adjacent cards of the same operation.
    // Pending flights must finish before switching from removal to ordinary deal.
    const petalFlightOverlap=.85;
    const activeFlights=new Map();
    const zoneCardsForWorkflow=()=>[...$('zone').children].filter(el=>el.classList.contains('card'));
    const settleFlight=(index,promise)=>{
      activeFlights.set(index,promise);
      promise.finally(()=>{
        if(activeFlights.get(index)!==promise)return;
        activeFlights.delete(index);
        // The table may have re-rendered during the final 15% of flight.
        const current=[...$('zone').children].filter(el=>el.classList.contains('card'))[index];
        if(current)current.style.visibility='';
      });
    };
    async function nextStage(){
      const frame=sequence[cursor],prior=sequence[cursor-1]||null;
      const previousPlaced=state.placed.filter(c=>!c.auxiliaryPile).length,previousRemoved=state.placed.filter(c=>c.auxiliaryPile).length;
      const stock=[...frame.stock,...frame.piles.flat(),...frame.selected];
      state.deck=stock.map(c=>({...c}));
      state.placed=[...placeRemoved(frame.removed),...placeDealt(frame.dealt)];
      state.removed=[];
      render();saveLocal();
      // Piles are the visible stock during a split; the aggregated deck is only a state carrier.
      const stockNode=$('deck');
      if(stockNode)stockNode.style.visibility=(frame.piles.length||prior?.piles?.length)?'hidden':'';
      // Re-rendering replaces card nodes. Keep older flights concealed until
      // their corresponding ghost lands, so no card flashes beneath the flight.
      for(const index of activeFlights.keys()){
        const current=[...zoneCardsForWorkflow()].find(el=>Number(el.dataset.index)===index);
        if(current)current.style.visibility='hidden';
      }
      await displayPileFrame(frame,prior);
      if(stockNode&&!frame.piles.length)stockNode.style.visibility='';
      // Resolve the physical origin from the card's previous location, not the aggregate deck.
      let sourceNode=$('deck');
      if(prior&&prior.piles?.length&&(frame.dealt.length>prior.dealt.length||frame.removed.length>prior.removed.length)){
        const newCard=frame.dealt.length>prior.dealt.length?frame.dealt[frame.dealt.length-1]:frame.removed[frame.removed.length-1];
        const sourceIndex=prior.piles.findIndex(p=>p.some(c=>c.id===newCard?.id));
        if(sourceIndex>=0)sourceNode=pileOverlay?.querySelector('.deal-pile-card[data-pile-index="'+sourceIndex+'"]')||sourceNode;
      }
      const sourceRect=sourceNode.getBoundingClientRect();
      let startedNextBeforeLanding=false;
      const flightIndex=frame.dealt.length>previousPlaced?state.placed.length-1
        :frame.removed.length>previousRemoved?frame.removed.length-1:null;
      if(flightIndex!==null){
        const flight=animateCardFromDeck(flightIndex,sourceRect);
        const next=sequence[cursor+1];
        const sameOperation=next&&next.type===frame.type
          &&(frame.type==='removed'||frame.type==='dealt');
        const overlap=settings.dealAnimation==='serpent'
          &&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          &&sameOperation&&Number.isFinite(flight.duration);
        if(overlap){
          startedNextBeforeLanding=true;
          settleFlight(flightIndex,flight);
          // The next card starts as the previous one nears its destination.
          await Promise.race([flight,new Promise(resolve=>setTimeout(resolve,Math.round(flight.duration*petalFlightOverlap)))]);
        }else{
          // A phase boundary is a barrier: finish every remaining removal
          // before beginning the first normal deal.
          await Promise.all([...activeFlights.values(),flight]);
        }
      }else if(activeFlights.size){
        await Promise.all(activeFlights.values());
      }
      setStatus('配札 '+cursor+' / '+timeline.length+'：'+frame.label+'（配札 '+frame.dealt.length+'枚・除外 '+frame.removed.length+'枚）');
      if(frame.type==='dealt'||frame.type==='removed'||frame.type==='take')play('deal');
      cursor++;
      if(cursor<sequence.length){
        if(frame.type==='shuffle-recipe'){
          const recipe=recipes.find(r=>r.id===frame.recipeId);
          const rounds=(recipe?.steps||[]).flatMap(raw=>{const step=normStep(raw);return Array.from({length:step.reps},(_,i)=>({step,i}))});
          let round=0;
          function animateRound(){
            if(round>=rounds.length){play('shuffle');setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(nextStage)),300);return}
            const {step,i}=rounds[round++];
            const direction=step.washDirection==='alternate'?(i%2===0?'cw':'ccw'):step.washDirection;
            setStatus('配札手順・シャッフル：'+methods[step.method]+' '+round+'/'+rounds.length);
            animateShuffle(step.method,animateRound,false,{direction,piles:step.groups});
          }
          if(rounds.length)animateRound();else setTimeout(nextStage,300);
        }else setTimeout(()=>requestAnimationFrame(nextStage),startedNextBeforeLanding?0:frame.type==='split'||frame.type==='collect'?430:380);
      }
      else{
        clearPileOverlay();
        $('deck').style.visibility='';
        state.deck=cards.map(c=>({...c}));
        state.placed=[...placeRemoved(tableCards),...placed];
        state.removed=removed.filter(c=>!tableIds.has(c.id)).map(c=>({...c}));
        render();
        finishMonteCarloDeal(monteDeal);
        if(settings.spread!=='fourSeasons'&&settings.spread!=='monteCarlo')maybeTriggerCompletionEffect();
        saveLocal();
        setStatus('指定の配札を完了しました。'+dealt.length+'枚を配札、'+removed.length+'枚を除外しました。');
      }
    }
    // Give the browser a paint before beginning a potentially long animated procedure.
    requestAnimationFrame(()=>requestAnimationFrame(nextStage));return;
  }
  const monteDeal=beginMonteCarloDeal();
  state.deck=cards.map(c=>({...c}));
  state.placed=[...placeRemoved(tableCards),...placed];
  state.removed=removed.filter(c=>!tableIds.has(c.id)).map(c=>({...c}));
  render();
  finishMonteCarloDeal(monteDeal);
  if(settings.spread!=='fourSeasons'&&settings.spread!=='monteCarlo')maybeTriggerCompletionEffect();
  saveLocal();setStatus('指定の配札を完了しました。');

 },
 status:setStatus
});
function installTableActionSettings(){
 const shuffleChoice=$('quickShuffleChoice'),dealChoice=$('quickDealChoice');
 if(shuffleChoice)$('tableShuffleChoiceSlot').append(shuffleChoice);
 if(dealChoice)$('tableDealChoiceSlot').append(dealChoice);
 const animationChoice=$('dealAnimation'),dealFace=$('tableDealFace');
 const procedurePrefix='__deal_procedure__:';
 const procedureEdit='__deal_edit__';
 // Match Shuffle's native menu: methods, registered procedures, editor last.
 // A procedure selection is a command, not an animation preset. Restore the
 // selected animation immediately so both choices stay independent.
 const syncDealMenu=()=>{
  animationChoice.querySelectorAll('[data-deal-procedure-menu]').forEach(el=>el.remove());
  if(dealChoice){
   // Native select has no portable separator element on iOS: a disabled
   // rule works across both desktop and mobile selection menus.
   const divider=document.createElement('option');
   divider.disabled=true;
   divider.textContent='──────';
   divider.dataset.dealProcedureMenu='true';
   animationChoice.append(divider);
   const standard=document.createElement('option');
   standard.value=procedurePrefix;
   standard.textContent='番号順';
   standard.dataset.dealProcedureMenu='true';
   animationChoice.append(standard);
   for(const option of dealChoice.options){
    if(!option.value||option.value==='__edit__')continue;
    const entry=document.createElement('option');
    entry.value=procedurePrefix+option.value;
    entry.textContent=option.textContent;
    entry.dataset.dealProcedureMenu='true';
    animationChoice.append(entry);
   }
  }
  const edit=document.createElement('option');
  edit.value=procedureEdit;
  edit.textContent='手順を編集・登録…';
  edit.dataset.dealProcedureMenu='true';
  animationChoice.append(edit);
  animationChoice.value=TabulaDealAnimation.normalize(settings.dealAnimation);
  const name=dealChoice?.selectedOptions?.[0]?.textContent?.trim()||'番号順';
  animationChoice.title='ディール演出（配札手順：'+name+'）';
  dealFace.value=settings.dealFaceUp===true?'up':'down';
 };
 const previousAnimationChange=animationChoice.onchange;
 animationChoice.onchange=event=>{
  const choice=animationChoice.value;
  if(choice===procedureEdit||choice.startsWith(procedurePrefix)){
   animationChoice.value=TabulaDealAnimation.normalize(settings.dealAnimation);
   if(dealChoice){
    dealChoice.value=choice===procedureEdit?'__edit__':choice.slice(procedurePrefix.length);
    dealChoice.dispatchEvent(new Event('change',{bubbles:true}));
    if(choice!==procedureEdit){
     const name=dealChoice.selectedOptions?.[0]?.textContent?.trim()||'番号順';
     setStatus('ディール手順を「'+name+'」に変更しました。');
    }
   }
   syncDealMenu();
   return;
  }
  previousAnimationChange?.call(animationChoice,event);
 };
 dealChoice?.addEventListener('change',syncDealMenu);
 dealChoice?.addEventListener('tabula:deal-choice-updated',syncDealMenu);
 dealFace.onchange=()=>{
  settings.dealFaceUp=dealFace.value==='up';
  saveLocal();
  setStatus('以降のカードを'+(settings.dealFaceUp?'表':'裏')+'向きで配札します。');
 };
 const openMode=$('tableOpenMode');
 openMode.onchange=()=>{if(TabulaSpreadStore.OPEN_MODES.includes(spreadOpenMode())){syncOpenMode();return}settings.openMode=TabulaSpreadStore.OPEN_MODES.includes(openMode.value)?openMode.value:'auto';syncOpenMode();saveLocal();setStatus('オープン方式を変更しました。')};
 const washDirection=$('tableWashDirection'),washRounds=$('tableWashRounds'),cutCount=$('tableCutCount');
 const update=()=>{washDirection.value=settings.quickWashDirection||'random';washRounds.value=String(settings.quickWashRounds||1);cutCount.value=String(settings.cutCount??3);syncOpenMode();syncDealMenu()};
 washDirection.onchange=()=>{settings.quickWashDirection=washDirection.value;$('quickWashDirection').value=washDirection.value;updateStandaloneAvailability();saveLocal()};
 washRounds.onchange=()=>{settings.quickWashRounds=Number(washRounds.value);$('quickWashRounds').value=washRounds.value;updateStandaloneAvailability();saveLocal()};
 cutCount.onchange=()=>{settings.cutCount=Number(cutCount.value);$('cutCountSetting').value=cutCount.value;updateStandaloneAvailability();saveLocal()};
 for(const id of ['quickWashDirection','quickWashRounds','cutCountSetting'])$(id).addEventListener('change',update);
 const previousSync=sync;sync=function(){previousSync();update()};
 update();
}

/* Two-deck working session: physically distinct card instances, separate tables.
   One-deck work remains stored under the existing key without migration. */
function dualClone(v){return JSON.parse(JSON.stringify(v))}
const DUAL_BACK_DEFAULTS={A:'sepia',B:'navy'};
const APPEARANCES=['standard','pocket','worn'];
const APPEARANCE_LABELS={standard:'Standard（標準）',pocket:'Pocket（小型）',worn:'Worn（使い古し）'};
function validAppearance(value){return APPEARANCES.includes(value)?value:'standard'}
// All deck-specific UI support is decided here. New registered decks inherit
// defaults from faceStyle and may override individual capabilities in their
// definition without adding deck-name checks throughout the application.
const DECK_CAPABILITY_DEFAULTS=Object.freeze({
 standard:{appearances:['standard','pocket','worn'],pipBackground:true,backColor:true},
 simple:{appearances:['standard','pocket'],pipBackground:false,backColor:false},
 blueprint:{appearances:['standard','pocket'],pipBackground:false,backColor:false}
});

/* v0.727: the active TABLE owns one tool and its reading. */
const TOOL_STORAGE_KEY='tabula_sortium_main_tool_v1';
const DICE_TOOL_IDS=['dice:normal','dice:astro','dice:iching','dice:calendar','dice:platonic'];
const isDiceTool=id=>DICE_TOOL_IDS.includes(id);
let mainToolState=(()=>{const fallback={id:'card:'+settings.deckId,dice:null};try{const v=JSON.parse(localStorage.getItem(TOOL_STORAGE_KEY));return v&&typeof v.id==='string'&&(isDiceTool(v.id)||v.id.startsWith('card:')||v.id==='empty:')?{id:v.id,dice:v.dice?.schema===1&&DICE_TOOL_IDS.includes('dice:'+v.dice.mode)?v.dice:null}:fallback}catch(e){return fallback}})();
const activeToolTable=()=>dualSession?.tables?.[dualSession.activeTable]||null;
let transientLotTool=false;
const activeToolId=()=>activeToolTable()?.toolId||(transientLotTool?'lot:draw':null)||(!dualSession&&isDiceTool(mainToolState.id)?mainToolState.id:!dualSession&&!liveCardPresent?'empty:':'card:'+settings.deckId);
const activeDiceSnapshot=()=>activeToolTable()?.diceSnapshot||(!dualSession?mainToolState.dice:null);
// The normal table shares one surface across instruments; additional-table modes remain separate.
const sharedSurfaceEnabled=()=>!dualSession;
// The live workspace is authoritative; persist only parked snapshots alongside it.
let parkedCardTools=TabulaSharedTable.create();
let liveCardInstanceId='main-card';
let liveCardPresent=true;
let sharedObjectOrder=[];
let sharedCardMenuOrder=[];
function syncCardMenuOrder(){
 const present=[...parkedCardTools.tools.map(t=>t.id),...(liveCardPresent?[liveCardInstanceId]:[])];
 const known=new Set(present);
 sharedCardMenuOrder=[...new Set([...sharedCardMenuOrder,...present])].filter(id=>known.has(id));
 return sharedCardMenuOrder.slice();
}
function readSharedObjectOrder(value){
 if(value===undefined)return [];
 TabulaSharedTable.validateObjectOrder(value);
 if(value.length>10000||value.some(key=>{try{const p=JSON.parse(key);return !Array.isArray(p)||p.length!==3||TabulaSharedTable.objectKey(...p)!==key}catch{return true}}))throw Error('Invalid shared object order');
 return value.slice();
}
// Reconcile authoritative card and lot states, not temporary DOM layers.
function reconcileSharedObjectOrder(){
 if(!sharedSurfaceEnabled()||spreadWorkbench)return sharedObjectOrder.slice();
 const model=TabulaSharedTable,keys=[];
 function collect(id,reading){
  for(const card of reading?.placed||[])keys.push(model.objectKey(id,'card',card.instanceId||card.id));
  for(const pile of reading?.tablePiles||[])if(pile.cards.length)keys.push(model.objectKey(id,'pile',pile.id));
 }
 for(const tool of parkedCardTools.tools)if(tool.id!==liveCardInstanceId)collect(tool.id,tool.state.state);
 if(liveCardPresent)collect(liveCardInstanceId,state);
 // Until the lot adapter is loaded, retain its saved identities.
 keys.push(...(window.TabulaLotWorkspace?.tableObjectKeys?.()||sharedObjectOrder.filter(key=>JSON.parse(key)[0]==='main-lot')));
 sharedObjectOrder=model.reconcileObjectOrder(sharedObjectOrder,keys);
 return sharedObjectOrder.slice();
}
function refreshSharedObjectOrder(){
 const order=reconcileSharedObjectOrder();
 applySharedObjectLayers();
 return order;
}
function persistSharedObjectOrder(order=reconcileSharedObjectOrder()){
 if(!sharedSurfaceEnabled()||workspaceRestoreFailed||spreadWorkbench)return;
 try{const raw=localStorage.getItem(KEY);if(!raw)return;const saved=JSON.parse(raw);if(JSON.stringify(saved.sharedObjectOrder)!==JSON.stringify(order)){saved.sharedObjectOrder=order;localStorage.setItem(KEY,JSON.stringify(saved))}}catch(e){console.warn('Table order save:',e)}
}
function raiseSharedObject(key){
 if(!key||!sharedSurfaceEnabled()||spreadWorkbench)return;
 reconcileSharedObjectOrder();
 if(sharedObjectOrder.includes(key)){
  if(sharedObjectOrder.at(-1)!==key)sharedObjectOrder=TabulaSharedTable.raiseObject(sharedObjectOrder,key);
  applySharedObjectLayers();persistSharedObjectOrder(sharedObjectOrder);
 }
}
function applySharedObjectLayers(){
 if(!sharedSurfaceEnabled()||spreadWorkbench){document.body.classList.remove('tabula-shared-flat-order');return}
 const owners=new Set(sharedObjectOrder.map(key=>JSON.parse(key)[0]));
 // Preserve the established single-instrument stacking and animation rules.
 const mixed=owners.size>1||((transientLotTool||window.TabulaLotWorkspace?.isPresent?.())&&(!!mainToolState.dice||isDiceTool(activeToolId())));
 document.body.classList.toggle('tabula-shared-flat-order',mixed);
 if(!mixed)return;
 const rank=new Map(sharedObjectOrder.map((key,i)=>[key,100+Math.floor(i*1700/Math.max(1700,sharedObjectOrder.length))]));
 for(const el of $('surface').querySelectorAll('[data-table-object-key]')){
  const z=rank.get(el.dataset.tableObjectKey);
  if(z!==undefined)el.style.setProperty('--shared-object-z',String(z));
 }
 $('surface').style.setProperty('--shared-lot-vessel-limit',Math.round($('surface').clientHeight*.42)+'px');
}
function serializeRetainedCards(){
 const tools=parkedCardTools.tools.filter(t=>t.id!==liveCardInstanceId);
 const liveCombined=liveCombinedRegistry();
 const cardOrder=syncCardMenuOrder();
 return tools.length||liveCardInstanceId!=='main-card'||!liveCardPresent||liveCombined?{schema:1,liveId:liveCardInstanceId,livePresent:liveCardPresent,tools,cardOrder,...(liveCombined?{liveCombined}: {})}:null;
}
function validateCardWorkspaceCatalogue(w,blueprints,instruments){
 if(w.combined){
  for(const source of w.combined.sources){
   const definitionId=source.original?.definitionId;
   if(!definitionId||source.original.settings?.deckId!==definitionId||source.presentation?.definitionId!==definitionId)throw Error('Invalid combined source definition');
   const catalogue=catalogueFor(definitionId,blueprints,instruments);
   const ids=new Set((catalogue||[]).map(c=>c.id));
   if(!catalogue||source.instances.some(c=>!ids.has(c.id)))throw Error('Unknown combined source card');
  }
 }else{
  const catalogue=catalogueFor(w.settings.deckId,blueprints,instruments);
  if(!catalogue||!TabulaStorage.validateReading(w.state,catalogue))throw Error('Invalid retained card reading');
 }
 return w;
}
function parseRetainedCards(saved,blueprints,instruments,live=null){
 const model=TabulaSharedTable;
 let next=model.create();
 if(saved!=null){
  if(saved.schema!==1||typeof saved.liveId!=='string'||!saved.liveId.trim()||!Array.isArray(saved.tools))throw Error('Invalid retained cards');
  for(const tool of saved.tools){
   if(tool.kind!=='card'||tool.id===saved.liveId||tool.definitionId!==tool.state?.settings?.deckId)throw Error('Invalid retained card instance');
   const w=validateCardWorkspaceCatalogue(model.cardWorkspace(tool.state),blueprints,instruments);
   next=model.add(next,{...tool,state:w},{activate:false});
  }
 }
 if(saved?.liveCombined){
  if(!live||saved.livePresent===false)throw Error('Missing live combined reading');
  const w=validateCardWorkspaceCatalogue(model.cardWorkspace({...live,combined:saved.liveCombined}),blueprints,instruments);
  next=model.add(next,{id:saved.liveId,kind:'card',definitionId:w.settings.deckId,state:w});
 }else if(live?.settings?.deckId?.startsWith('combined:'))throw Error('Missing combined registry');
 return {inventory:next,liveId:saved?.liveId||'main-card',livePresent:saved?.livePresent!==false};
}
function restoreRetainedCards(saved,live){
 const parsed=parseRetainedCards(saved,undefined,undefined,live);
 retainedCardUndo.clear();tableUndo.clear();
 parkedCardTools=parsed.inventory;liveCardInstanceId=parsed.liveId;liveCardPresent=parsed.livePresent;
 sharedCardMenuOrder=Array.isArray(saved?.cardOrder)?[...new Set(saved.cardOrder.filter(id=>typeof id==='string'))]:[];
 syncCardMenuOrder();
}
function sharedCardSnapshot(){return TabulaSharedTable.cardWorkspace({settings,state,customIds,zoom,combined:liveCombinedRegistry()})}
function newSharedStockPosition(cardZoom){
 const surface=$('surface'),base=metrics(),width=surface.offsetWidth||1,height=surface.offsetHeight||1;
 const occupied=[...surface.querySelectorAll('#deck,#removedPile,#retainedStockLayer .retained-stock')]
  .filter(el=>el.getClientRects().length&&el.offsetWidth>0&&el.offsetHeight>0&&getComputedStyle(el).visibility!=='hidden')
  .map(el=>({x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight}));
 return TabulaSharedTable.stockPosition({width,height,cardWidth:Math.max(1,base.w*cardZoom/zoom),cardHeight:Math.max(1,base.h*cardZoom/zoom),occupied});
}
function collectedCardWorkspace(w){return w.state.deck.length>0&&!w.state.placed.length&&!(w.state.removed||[]).length&&!(w.state.tablePiles||[]).some(p=>p.cards.length)}
function currentCardInventory(){
 const M=TabulaSharedTable,w=sharedCardSnapshot(),tool={id:liveCardInstanceId,kind:'card',definitionId:settings.deckId,state:w};
 let inventory=parkedCardTools;
 if(inventory.tools.some(t=>t.id===tool.id))inventory={...inventory,tools:inventory.tools.map(t=>t.id===tool.id?tool:t)};
 else inventory=M.add(inventory,tool);
 return M.select(inventory,tool.id);
}
function cardCompositionAvailable(){return sharedSurfaceEnabled()&&liveCardPresent&&!isDiceTool(activeToolId())&&!transientLotTool&&!spreadWorkbench&&!storageOperationBusy()&&!drag&&!openingBusy&&!shuffleBusy&&!workspaceRestoreFailed&&!TabulaObjectView.windowHost().any()}
function applyCardComposition(next){
 const M=TabulaSharedTable,target=M.active(next),w=validateCardWorkspaceCatalogue(M.cardWorkspace(target.state));
 const before={inventory:parkedCardTools,id:liveCardInstanceId,settings,state,customIds,zoom,main:mainToolState,spread:lastRenderedSpread,order:sharedObjectOrder.slice(),menuOrder:sharedCardMenuOrder.slice()};
 const previousIds=new Set(before.menuOrder),nextIds=new Set(next.tools.map(t=>t.id));
 const removed=before.menuOrder.filter(id=>!nextIds.has(id)),added=next.tools.map(t=>t.id).filter(id=>!previousIds.has(id));
 const insertion=before.menuOrder.findIndex(id=>removed.includes(id));
 const menuOrder=before.menuOrder.filter(id=>nextIds.has(id));
 menuOrder.splice(insertion<0?menuOrder.length:insertion,0,...added);
 try{
  const restored=M.restoreCardWorkspace(w,settings);
  parkedCardTools=next;liveCardInstanceId=target.id;sharedCardMenuOrder=menuOrder;settings=restored.settings;state=restored.state;customIds=restored.customIds;
  settings.cardSize=zoom;lastRenderedSpread=settings.spread;mainToolState={...mainToolState,id:'card:'+settings.deckId};
  initializePresetFrames(state,settings.spread);finishedCache.clear();sync();render();notifyTool();
  if(!saveLocal())throw Error('保存できませんでした');
  storeMainTool();
  clearTableUndo();retainedCardUndo.clear();return true;
 }catch(e){
  parkedCardTools=before.inventory;liveCardInstanceId=before.id;settings=before.settings;state=before.state;customIds=before.customIds;mainToolState=before.main;lastRenderedSpread=before.spread;sharedObjectOrder=before.order;sharedCardMenuOrder=before.menuOrder;setCardSize(before.zoom,false);sync();render();notifyTool();setStatus('占具の構成を変更できませんでした：'+e.message);return false;
 }
}
function combineSharedCards(ids){
 if(!cardCompositionAvailable())return false;
 try{
  const inventory=currentCardInventory(),M=TabulaSharedTable;
  if(inventory.tools.filter(t=>ids.includes(t.id)).reduce((n,t)=>n+t.state.state.deck.length,0)>TabulaStorage.cardListLimit){setStatus('結合できる山札は現在'+TabulaStorage.cardListLimit+'枚までです。');return false}
  if(!ids.includes(liveCardInstanceId))throw Error('操作中のデッキを含めて選択してください。');
  const presentations=Object.fromEntries(inventory.tools.filter(t=>ids.includes(t.id)).map(t=>[t.id,{definitionId:t.definitionId,backTone:validBackTone(t.state.settings.cardBackColor,'sepia'),appearance:validAppearance(t.state.settings.deckAppearance)}]));
  const next=M.combineCardTools(inventory,{toolIds:[liveCardInstanceId,...ids.filter(id=>id!==liveCardInstanceId)],id:'mix-'+TabulaContentIdentity.uuid(),presentations});
  // Combining is stacking existing stocks, never an implicit shuffle.
  const mixed=next.tools.find(t=>t.id===next.activeId).state;
  mixed.settings.initialOrder=ids.every(id=>inventory.tools.find(t=>t.id===id).state.settings.initialOrder==='ordered')?'ordered':settings.initialOrder==='ordered'?'ordered':'random';
  if(!applyCardComposition(next))return false;
  setStatus(ids.length+'組のカードを結合しました。山札 '+state.deck.length+'枚。');return true;
 }catch(e){setStatus('結合できませんでした：'+e.message);return false}
}
function separateSharedCards(){
 if(!cardCompositionAvailable()||!liveCombinedRegistry())return false;
 try{
  const next=TabulaSharedTable.separateCardTool(currentCardInventory(),liveCardInstanceId);
  if(!applyCardComposition(next))return false;
  setStatus('結合デッキを元の組に分離しました。');return true;
 }catch(e){setStatus('分離できませんでした：'+e.message);return false}
}
function openCardComposition(){
 if(!cardCompositionAvailable())return;
 const inventory=currentCardInventory(),live=inventory.tools.find(t=>t.id===liveCardInstanceId);
 if(live.state.combined){
  if(!collectedCardWorkspace(live.state)){setStatus('分離する前にカードをすべて回収してください。');return}
  if(confirm('結合デッキを元の'+live.state.combined.sources.length+'組に分離しますか？'))separateSharedCards();
  return;
 }
 const candidates=inventory.tools.filter(t=>!t.state.combined&&collectedCardWorkspace(t.state));
 if(!candidates.some(t=>t.id===live.id)||candidates.length<2){setStatus('結合するカードデッキを2組以上用意し、カードをすべて回収してください。');return}
 modal('<h2>カードデッキを結合</h2><p class="note">操作中のデッキと結合する山札を選択してください。各カードの図柄・裏面は維持されます。</p><div id="combineCardChoices" class="stack"></div><div class="row"><button id="combineCancel" type="button">キャンセル</button><button id="combineConfirm" class="primary" type="button">結合する</button></div>');
 const inputs=[];
 for(const [i,t] of candidates.entries()){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=t.id;input.checked=t.id===live.id;input.disabled=t.id===live.id;
  const name=[...$('deckLibrarySelect').options].find(o=>o.value===t.definitionId)?.text||t.definitionId;
  label.append(input,document.createTextNode(' '+(i+1)+'. '+name+' / '+t.state.state.deck.length+'枚'+(input.disabled?'（操作中）':'')));$('combineCardChoices').append(label);inputs.push(input);
 }
 const button=$('combineConfirm'),summary=document.createElement('p');summary.className='note';$('combineCardChoices').after(summary);
 const refresh=()=>{const chosen=inputs.filter(i=>i.checked),total=chosen.reduce((n,i)=>n+candidates.find(t=>t.id===i.value).state.state.deck.length,0),limit=TabulaStorage.cardListLimit;button.disabled=chosen.length<2||total>limit;summary.textContent='結合後：'+total+'枚'+(total>limit?'（保存上限 '+limit+'枚を超えています）':'');};
 inputs.forEach(i=>i.onchange=refresh);refresh();
 $('combineCancel').onclick=closeModal;
 button.onclick=()=>{const ids=inputs.filter(i=>i.checked).map(i=>i.value);closeModal();combineSharedCards(ids)};
}
function activateRetainedCard(instanceId,definitionId=null){
 if(transientLotTool&&!window.TabulaTableTools.switchTool('card:'+settings.deckId))return false;
 if(!sharedSurfaceEnabled()||storageOperationBusy()||drag||TabulaObjectView.windowHost().any())return false;
 if(workspaceRestoreFailed)return false;
 if(instanceId===liveCardInstanceId)return window.TabulaTableTools.switchTool('card:'+settings.deckId);
 // Keep the settled dice snapshot before changing the active card instance.
 const previousTool=activeToolId();
 const previousMainTool={...mainToolState,dice:isDiceTool(previousTool)&&window.TabulaDiceWorkspace?.isContextReady?.()?(window.TabulaDiceTable.parkForSwitch?.()||window.TabulaDiceTable.snapshot()):mainToolState.dice};
 syncCardMenuOrder();
 const previous=sharedCardSnapshot(),previousId=liveCardInstanceId,previousInventory=parkedCardTools;
 const model=TabulaSharedTable;
 let inventory=parkedCardTools;
 const live={id:previousId,kind:'card',definitionId:settings.deckId,state:previous};
 if(inventory.tools.some(t=>t.id===previousId)){
  // Ordinary deck replacement keeps the current slot identity.
  inventory={...inventory,tools:inventory.tools.map(t=>t.id===previousId?live:t)};
 }else inventory=model.add(inventory,live);
 let prepared=null;
 try{
  if(!inventory.tools.some(t=>t.id===instanceId)){
   if(!definitionId||!($('deckLibrarySelect')&&[...$('deckLibrarySelect').options].some(o=>o.value===definitionId)))return false;
   const defaults=initialDeckSettings(definitionId),bp=blueprintFor(definitionId),deck=deckLibrary.find(d=>d.id===definitionId);
   const ids=(bp?TabulaDeckBlueprint.generate(bp):cards).map(c=>c.id);
   const config={...createDefaultSettings(),...defaults,deckId:definitionId,spread:'free',cardDesign:bp?'simple':deck?.faceStyle||'standard',cardBackColor:deck?.backColor||defaults.cardBackColor,deckPosition:newSharedStockPosition(zoom)};
   const selected=cardsForPool(definitionId,config.pool,ids,bp);
   const stock=config.initialOrder==='random'?randomize(TabulaPhysicalIdentity.nextReading(null,selected,{reversals:config.reversals})):sortPhysicalCards(TabulaPhysicalIdentity.nextReading(null,selected),config.initialOrder,definitionId);
   prepared={settings:config,state:{deck:stock,placed:[],removed:[],tablePiles:[],cutStage:null,selected:null,completionShown:false,dealCheckpoint:null},customIds:ids,zoom};
  }
  const result=model.switchCard(inventory,previousId,previous,instanceId,settings,prepared);
  const w=result.workspace;
  validateCardWorkspaceCatalogue(w);
  parkedCardTools=result.table;liveCardInstanceId=instanceId;
  syncCardMenuOrder();
  settings=w.settings;state=w.state;customIds=w.customIds;settings.cardSize=zoom;setCardSize(zoom,false);
  lastRenderedSpread=settings.spread;selectCardUndo(previousId,instanceId);finishedCache.clear();
  mainToolState={id:'card:'+settings.deckId,dice:previousMainTool.dice};
  sync();render();notifyTool();
  // Save live and parked card readings in one workspace record.
  if(!saveLocal())throw Error('保存できませんでした');
  storeMainTool();setStatus('操作するカードデッキを切り替えました。');return true;
 }catch(e){
  if(liveCardInstanceId!==previousId)selectCardUndo(liveCardInstanceId,previousId);
  parkedCardTools=previousInventory;liveCardInstanceId=previousId;
  const w=model.restoreCardWorkspace(previous,settings);
  settings=w.settings;state=w.state;customIds=w.customIds;settings.cardSize=zoom;setCardSize(zoom,false);
  mainToolState=previousMainTool;lastRenderedSpread=settings.spread;
  sync();render();notifyTool();setStatus('デッキを切り替えられませんでした：'+e.message);return false;
 }
}
// Read-only picking for passive card objects, using actual transformed DOM geometry.
function pickPassiveObject(layers,objects,x,y){
 const candidates=objects.filter(n=>{const r=n.getBoundingClientRect();return r.width&&r.height&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom});
 if(!candidates.length)return null;
 const previous=candidates.map(n=>[n,n.style.getPropertyValue('pointer-events'),n.style.getPropertyPriority('pointer-events')]);
 const inert=layers.map(n=>[n,n.inert]);
 try{
  for(const [n] of inert)n.inert=false;
  for(const [n] of previous)n.style.setProperty('pointer-events','auto','important');
  return document.elementsFromPoint(x,y).find(n=>candidates.includes(n))||null;
 }finally{
  for(const [n,value,priority] of previous){if(value)n.style.setProperty('pointer-events',value,priority);else n.style.removeProperty('pointer-events')}
  for(const [n,value] of inert)n.inert=value;
 }
}
function passiveCardAtPoint(x,y,includeLive=false){
 const layers=['retainedCardLayer','retainedStockLayer',...(includeLive?['zone','deck','removedPile']:[])].map($).filter(n=>n&&!n.hidden);
 const objects=layers.flatMap(n=>n.id==='zone'?[...n.querySelectorAll('.card,.table-pile.pile-is-occupied')]:n.id==='deck'||n.id==='removedPile'?[n]:[...n.querySelectorAll('[data-retained-tool-id]')]);
 const hit=pickPassiveObject(layers,objects,x,y);
 return hit?(hit.dataset.retainedToolId||liveCardInstanceId):null;
}
function passiveLotAtPoint(x,y){
 const layer=$('lotTableLayer');
 if(!layer||layer.hidden||!layer.classList.contains('lot-passive'))return false;
 // Use the visible stick, not the transparent full-sized sealed-paper box.
 const objects=[...layer.querySelectorAll('.lot-vessel,.instrument-lot-paper:not(.sealed),.instrument-lot-paper.sealed .lot-stick,.lot-bundle')];
 return !!pickPassiveObject([layer],objects,x,y);
}
function sharedToolAtPoint(event){
 if(!sharedSurfaceEnabled()||spreadWorkbench||inspectionEnabled()||pilePlacementArmed||TabulaObjectView.windowHost().any()||TabulaObjectView.revealActive()||window.TabulaDiceTable?.inspectionActive?.()||window.TabulaLotWorkspace?.inspectionActive?.()||event.button!==0)return null;
 if(event.target.closest('.altar-object,input,select,textarea,a,#placementTools')||event.target.closest('button')&&!event.target.closest('#lotTableLayer'))return null;
 const diceActive=isDiceTool(activeToolId()),lotActive=transientLotTool;
 const engine=window.TabulaDiceTable;
 // Holding dice reserves the tabletop for the throw gesture.
 if(diceActive&&engine?.snapshot?.()?.held)return null;
 if(mainToolState.dice?.poses?.some(p=>p.visible)&&engine?.hitsTableDie?.(event.clientX,event.clientY))return diceActive?null:'main-dice';
 if(document.body.classList.contains('tabula-shared-flat-order')){
  const layers=['retainedCardLayer','zone','lotTableLayer','retainedStockLayer','deck','removedPile'].map($).filter(n=>n&&!n.hidden);
  const objects=layers.flatMap(n=>n.id==='lotTableLayer'?[...n.querySelectorAll('.lot-vessel,.lot-object-cell>.instrument-lot-paper:not(.sealed),.lot-object-cell>.sealed .lot-stick,.lot-bundle')]:n.id==='deck'||n.id==='removedPile'?[n]:[...n.querySelectorAll('[data-table-object-key],.retained-stock')]);
  const hit=pickPassiveObject(layers,objects,event.clientX,event.clientY);
  if(hit){const owner=hit.closest('#lotTableLayer')?'main-lot':hit.dataset.retainedToolId||liveCardInstanceId;return owner===window.TabulaTableTools.sharedInventory()?.activeId?null:owner;}
 }
 if(lotActive&&event.target.closest('.instrument-lot-paper,.lot-vessel,.lot-bundle'))return null;
 if(!lotActive&&passiveLotAtPoint(event.clientX,event.clientY))return 'main-lot';
 if(!diceActive&&!lotActive&&event.target.closest('.card,.table-pile,#deck,#removedPile,.slot'))return null;
 return passiveCardAtPoint(event.clientX,event.clientY,diceActive||lotActive);
}
// Consume the first tap before active card handlers can move, flip or deal.
// A moved/cancelled pointer never activates a different instrument.
let sharedTap=null;
const sharedTapSurface=$('surface');
sharedTapSurface.addEventListener('pointerdown',event=>{
 if(!event.isPrimary){sharedTap=null;return}
 sharedTap=null;
 if(storageOperationBusy()||drag)return;
 const id=sharedToolAtPoint(event);
 if(!id)return;
 sharedTap={id,pointer:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
 event.preventDefault();event.stopImmediatePropagation();
 try{sharedTapSurface.setPointerCapture(event.pointerId)}catch(e){}
},true);
sharedTapSurface.addEventListener('pointermove',event=>{
 if(sharedTap?.pointer!==event.pointerId)return;
 if(Math.hypot(event.clientX-sharedTap.x,event.clientY-sharedTap.y)>8)sharedTap.moved=true;
 event.stopImmediatePropagation();
},true);
sharedTapSurface.addEventListener('pointerup',event=>{
 if(sharedTap?.pointer!==event.pointerId)return;
 const tap=sharedTap;sharedTap=null;
 event.preventDefault();event.stopImmediatePropagation();
 if(!tap.moved&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<=8&&!storageOperationBusy())window.TabulaTableTools.selectSharedTool(tap.id);
},true);
sharedTapSurface.addEventListener('pointercancel',()=>{sharedTap=null},true);
// A captured pointer's synthetic click targets the surface, not the newly active object.
function syncSharedSurface(){
 const shared=sharedSurfaceEnabled();
 for(const id of ['retainedCardLayer','retainedStockLayer'])if($(id))$(id).hidden=!shared;
 document.body.classList.toggle('tabula-shared-surface',shared);
 const empty=activeToolId()==='empty:';
 document.body.classList.toggle('tabula-shared-no-card',empty||(shared&&!liveCardPresent));
 document.body.classList.toggle('tabula-empty-table',empty);
 for(const selector of ['.toolbar-spread-shortcut','.toolbar-card-size','#inspectCards','#newSessionStandalone','#spreadNotebook']){const control=document.querySelector('.toolbar '+selector);if(control)control.inert=empty;}
 document.body.classList.toggle('tabula-shared-dice-present',shared&&!!mainToolState.dice?.poses?.some(p=>p.visible));
 const passive=shared&&(!liveCardPresent||!activeToolId().startsWith('card:'));
 for(const id of ['zone','deck','deckCount','removedPile','shuffleLayer']){const el=$(id);if(el)el.inert=passive;}
 refreshSharedObjectOrder();
}
function storeMainTool(){try{localStorage.setItem(TOOL_STORAGE_KEY,JSON.stringify(mainToolState));return true}catch(e){setStatus('占具設定を保存できませんでした。');return false}}
function normalizeAltarVisibility(value){return Object.fromEntries(['card','dice','lot'].filter(k=>typeof value?.[k]==='boolean').map(k=>[k,value[k]]))}
function altarToolKind(id){return id?.startsWith('dice:')?'dice':id?.startsWith('lot:')?'lot':'card'}
function rememberAltarVisibility(id,config=settings){config.altarVisibilityByTool={...normalizeAltarVisibility(config.altarVisibilityByTool),[altarToolKind(id)]:!!config.altar};}
function applyToolAltarVisibility(id,config=settings){const kind=altarToolKind(id),map=normalizeAltarVisibility(config.altarVisibilityByTool);config.altar=map[kind]??false;config.altarVisibilityByTool={...map,[kind]:config.altar};}
function switchToolAltarVisibility(previous,target){if(altarToolKind(previous)===altarToolKind(target))return;rememberAltarVisibility(previous);applyToolAltarVisibility(target);selectedCandle=null;$('altarToggle').checked=settings.altar;renderCandles();saveLocal();}
function notifyTool(){syncSharedSurface();renderActiveClothFigure();window.dispatchEvent(new CustomEvent('tabula:tool-context',{detail:{id:activeToolId(),tableId:dualSession?.activeTable||'main',dice:activeDiceSnapshot()}}))}
function replaceIndependentTool(target,snapshot=null){
 const candidate=dualClone(dualSession);
 const source=candidate.activeTable==='table1'?'A':'B',table=candidate.tables[candidate.activeTable];
 const deckId=target.startsWith('card:')?target.slice(5):null;
 const deck=deckId?deckLibrary.find(d=>d.id===deckId):null;
 const blueprint=deckId?blueprintFor(deckId):null;
 const ids=deckId?(blueprint?TabulaDeckBlueprint.generate(blueprint).map(c=>c.id):deck?deck.included.slice():cards.map(c=>c.id)):[];
 const stock=ids.map(id=>({instanceId:source+':'+id,id,sourceDeck:source,reversed:false}));
 candidate.instances=[...candidate.instances.filter(c=>c.sourceDeck!==source),...stock];
 candidate.piles[source]=stock;
 Object.assign(table,{toolId:target,diceSnapshot:snapshot,deckId:deckId||'builtin',pool:'all',placed:[],removed:[],tablePiles:[],cutStage:null,selected:null,dealCheckpoint:null,spreadDealProgress:null});
 table.savedSettings=dualClone(settings);rememberAltarVisibility(activeToolId(),table.savedSettings);applyToolAltarVisibility(target,table.savedSettings);table.altar=table.savedSettings.altar;
 if(deckId)Object.assign(table.savedSettings,{deckId,pool:'all'});
 TabulaMultiWorkspace.validate(candidate);dualSession=candidate;dualRestoreView();dualSave();
}
const CASTING_GUIDES={"none":["自由投擲",""],"circle":["円 — 内界と外界",""],"double-circle":["二重円 — 三つの領域",""],"quarters":["四分円",""],"twelve":["十二分円",""],"horizontal-line":["上下二分",""],"vertical-line":["左右二分",""],"triangle-up":["三角形（上向き）",""],"triangle-down":["三角形（下向き）",""],"square":["正方形",""],"square-quarters":["四分割の正方形",""],"square-grid":["九分割の正方形",""],"pentagram":["五芒星",""],"circle-pentagram":["円と五芒星",""],"hexagram":["六芒星",""],"heptagram-7-2":["七芒星 {7/2}",""],"heptagram-7-3":["七芒星 {7/3}",""],"circle-triangle":["円と外三角",""]};
TabulaContent.track(TabulaContent.read('dice/casting-guides.json').then(data=>{for(const id of Object.keys(CASTING_GUIDES)){const v=data?.[id];if(Array.isArray(v)&&v.length===2&&v.every(s=>typeof s==='string'))CASTING_GUIDES[id]=v}}).catch(e=>console.warn('Casting guides load:',e)));

const CASTING_MENU_KEY='tabula_casting_menu_v1';
const CASTING_LIBRARY_KEY='tabula_sortium_castings_v1',METHOD_PACK_KEY='tabula_sortium_method_packs_v1';
let castingArchiveTab='mine';
function cleanCastingTool(v){return portableDiceSettings(v)}
function cleanCasting(v){
 if(!v||!TabulaContentIdentity.validId(v.id)||typeof v.name!=='string'||!v.name.trim()||v.name.length>100)throw Error('投擲法の名称またはIDが不正です。');
 const fig=TabulaClothFigures.normalize(v.clothFigure,v.clothFigureSize);
 if(fig.clothFigure!==v.clothFigure||fig.clothFigureSize!==v.clothFigureSize)throw Error('図柄設定が不正です。');
 const result={id:v.id,name:v.name.trim(),...fig,identity:TabulaContentIdentity.identity(v.identity)};
 for(const [key,max] of [['overview',4000],['method',4000],['notes',4000],['author',120],['source',500]]){
  if(v[key]!==undefined&&(typeof v[key]!=='string'||v[key].length>max))throw Error('解説情報が不正です。');
  result[key]=v[key]||'';
 }
 if(v.tool)result.tool=cleanCastingTool(v.tool);
 return result;
}
function castingRecord(v){return {...cleanCasting(v),myCasting:v.myCasting!==false,librarySingle:v.librarySingle===true}}
function normalizeCastings(rows){
 if(!Array.isArray(rows)||rows.length>500)throw Error('投擲法の登録数が不正です。');
 const items=rows.map(castingRecord),I=TabulaContentIdentity;
 if(new Set(items.map(v=>v.id)).size!==items.length||new Set(items.map(v=>I.key(v.identity))).size!==items.length)throw Error('投擲法のIDが重複しています。');
 return items;
}
function normalizeMethodPack(v){
 if(v?.format!==EXPORT_FORMAT||v.kind!=='method-pack'||v.version!==1||!Array.isArray(v.spreads)||!Array.isArray(v.castings)||v.spreads.length+v.castings.length<1||v.spreads.length+v.castings.length>500)throw Error('占法パックが不正です。');
 const pack=TabulaSpreadStore.packInfo(v.pack),spreads=v.spreads.map(TabulaSpreadStore.portableSpread),castings=v.castings.map(cleanCasting),I=TabulaContentIdentity;
 const ids=[...spreads,...castings].map(x=>I.key(I.identity(x.identity)));
 if(new Set(ids).size!==ids.length)throw Error('パック内の作品IDが重複しています。');
 return {format:EXPORT_FORMAT,kind:'method-pack',version:1,pack,spreads,castings};
}
function normalizeMethodPacks(rows){
 if(!Array.isArray(rows)||rows.length>500)throw Error('パック登録数が不正です。');
 const packs=rows.map(normalizeMethodPack);
 if(new Set(packs.map(p=>TabulaSpreadStore.packKey(p.pack))).size!==packs.length)throw Error('パックIDが重複しています。');
 return packs;
}
function methodPacks(){try{return normalizeMethodPacks(JSON.parse(localStorage.getItem(METHOD_PACK_KEY)||'[]'))}catch{return []}}
function castingKey(v){return TabulaContentIdentity.key(v.identity)}
function castingContent(v){const {id,...content}=cleanCasting(v);return JSON.stringify(content)}
function castingProtected(v){return v.librarySingle||v.myCasting===false||methodPacks().some(p=>p.castings.some(q=>castingKey(q)===castingKey(v)))}
function castingLibrary(){try{const a=JSON.parse(localStorage.getItem(CASTING_LIBRARY_KEY)||'[]');return Array.isArray(a)?a.slice(0,500).flatMap(v=>{try{return [castingRecord(v)]}catch{return []}}):[]}catch{return []}}
function writeCastings(rows){if(rows.length>500)throw Error('登録上限は500件です。');localStorage.setItem(CASTING_LIBRARY_KEY,JSON.stringify(normalizeCastings(rows)));window.dispatchEvent(new Event('tabula:casting-change'))}
function openMethodPackEditor(){
 const rows=[...myArchiveRows().map(v=>({v,type:'spread'})),...castingLibrary().filter(v=>v.myCasting!==false).map(v=>({v,type:'casting'}))];
 if(!rows.length){alert('書き出す占法がありません。');return}
 modal('<h2>占法パックで書き出し</h2><p class="note">スプレッドと投擲法を同じパックに収録できます。</p><div class="row"><button id="methodPackAll">全選択</button><button id="methodPackNone">選択解除</button></div><div id="methodPackRows" class="stack" style="max-height:35vh;overflow:auto"></div><label class="field">パック名<input id="methodPackName" maxlength="100" value="TABULA 占法集"></label><button id="methodPackExport" class="primary">書き出す</button>');
 const checks=rows.map(({v,type})=>{const l=document.createElement('label'),c=document.createElement('input');l.className='archive-pack-choice';c.type='checkbox';l.append(c,document.createTextNode((type==='spread'?'SPREAD · ':'CASTING · ')+v.name));$('methodPackRows').append(l);return c});
 $('methodPackAll').onclick=()=>checks.forEach(c=>c.checked=true);$('methodPackNone').onclick=()=>checks.forEach(c=>c.checked=false);
 $('methodPackExport').onclick=()=>{try{const selected=rows.filter((_,i)=>checks[i].checked),name=$('methodPackName').value.trim();const data=normalizeMethodPack({format:EXPORT_FORMAT,kind:'method-pack',version:1,pack:{id:TabulaContentIdentity.uuid(),name,creator:currentCreator()},spreads:selected.filter(x=>x.type==='spread').map(x=>x.v),castings:selected.filter(x=>x.type==='casting').map(x=>x.v)});downloadJSON(data,'TABULA_METHOD_PACK_'+fileNamePart(name)+'.json');closeModal()}catch(e){alert(e.message)}};
}
function importMethodDocument(data){
 try{
  const I=TabulaContentIdentity,S=TabulaSpreadStore;
  const pack=data.kind==='method-pack'?normalizeMethodPack(data):null;
  if(!pack&&(data.format!==EXPORT_FORMAT||data.kind!=='casting'||data.version!==1))throw Error('占法ファイルではありません。');
  const incoming=pack?pack.castings:[cleanCasting(data.casting)],packs=methodPacks(),rows=castingLibrary();
  const prior=pack&&packs.find(p=>S.packKey(p.pack)===S.packKey(pack.pack));
  if(prior&&JSON.stringify(prior)!==JSON.stringify(pack))throw Error('同じパックIDで内容が異なります。既存の原本は変更しません。');
  let added=0,duplicates=0,conflicts=0;
  for(const item of incoming){const existing=rows.find(v=>castingKey(v)===castingKey(item));if(existing){if(castingContent(existing)===castingContent(item)){duplicates++;if(!pack)existing.librarySingle=true}else conflicts++;continue}rows.push({...item,id:I.uuid(),myCasting:false,librarySingle:!pack});added++}
  const spreadRows=spreadLibrary.map(v=>({...v,packSources:[...(v.packSources||[])]}));
  const spreadPacks=packLibrary().slice();
  if(pack?.spreads.length){
   const equivalent=S.exportPack(pack.pack,pack.spreads),staged=S.stagePacks(spreadPacks,[equivalent]);
   if(staged.conflicts)throw Error('同じスプレッドパックIDで内容が異なります。');
   for(const item of pack.spreads){const existing=spreadRows.find(v=>I.key(v.identity)===I.key(item.identity));if(existing){if(existing.identity.revisionId!==item.identity.revisionId||!S.sameContent(existing,item)){conflicts++;continue}duplicates++;if(!existing.packSources.some(p=>S.packKey(p)===S.packKey(pack.pack)))existing.packSources.push(pack.pack)}else{spreadRows.push({...item,id:newLocalSpreadId(),mySpread:false,librarySingle:false,groups:[],packSources:[pack.pack]});added++}}
   spreadPacks.splice(0,spreadPacks.length,...staged.packs);
  }
  const nextPacks=pack&&!prior?[...packs,pack]:packs;
  const prepared=S.prepareLibrary(spreadRows,S.read(localStorage,SPREAD_LIBRARY_KEY),currentCreator());
  const nextCastings=normalizeCastings(rows),nextMethodPacks=normalizeMethodPacks(nextPacks),nextSpreadPacks=S.normalizePackLibrary(spreadPacks);
  if(!confirm('新規 '+added+'篇／登録済み '+duplicates+'篇／内容の相違 '+conflicts+'篇。既存作品は上書きしません。LIBRARYへ読み込みますか？'))return false;
  writeRestoredStorage(new Map([[CASTING_LIBRARY_KEY,JSON.stringify(nextCastings)],[METHOD_PACK_KEY,JSON.stringify(nextMethodPacks)],[SPREAD_LIBRARY_KEY,JSON.stringify(prepared)],[S.PACK_LIBRARY_KEY,JSON.stringify(nextSpreadPacks)]]));
  spreadLibrary=prepared;refreshCustomPresets();castingArchiveTab='library';archiveTab='library';window.dispatchEvent(new Event('tabula:casting-change'));if(!$('spreadArchive').hidden)renderSpreadArchive();setStatus('占法をLIBRARYに読み込みました。');return true;
 }catch(e){alert('読み込めません：'+e.message);return false}
}
function removeMethodPack(pack){
 if(!confirm('「'+pack.pack.name+'」をLIBRARYから削除しますか？ MYに追加した作品や他のパックにある作品は残ります。'))return;
 try{
  const S=TabulaSpreadStore,key=S.packKey(pack.pack),remaining=methodPacks().filter(p=>S.packKey(p.pack)!==key),sp=packLibrary().filter(p=>S.packKey(p.pack)!==key),keys=libraryPackKeys(sp),removed=new Set(pack.spreads.map(libraryWorkKey));
  const next=spreadLibrary.flatMap(v=>removed.has(libraryWorkKey(v))&&!isMySpread(v)&&!v.librarySingle&&!keys.has(libraryWorkKey(v))?[]:[{...v,packSources:(v.packSources||[]).filter(p=>S.packKey(p)!==key)}]);
  const castingKeys=new Set(pack.castings.map(castingKey)),remainingKeys=new Set(remaining.flatMap(p=>p.castings.map(castingKey)));
  const castings=castingLibrary().filter(v=>!castingKeys.has(castingKey(v))||v.myCasting||v.librarySingle||remainingKeys.has(castingKey(v)));
  if((spreadLibrary.some(v=>v.id===settings.spread)&&!next.some(v=>v.id===settings.spread))||(activeCasting()&&!castings.some(v=>v.id===settings.castingId))){alert('使用中の占法を含みます。別の占法に切り替えてから削除してください。');return}
  const prepared=S.prepareLibrary(next,S.read(localStorage,SPREAD_LIBRARY_KEY),currentCreator());
  writeRestoredStorage(new Map([[CASTING_LIBRARY_KEY,JSON.stringify(normalizeCastings(castings))],[METHOD_PACK_KEY,JSON.stringify(normalizeMethodPacks(remaining))],[SPREAD_LIBRARY_KEY,JSON.stringify(prepared)],[S.PACK_LIBRARY_KEY,JSON.stringify(S.normalizePackLibrary(sp))]]));
  spreadLibrary=prepared;refreshCustomPresets();window.dispatchEvent(new Event('tabula:casting-change'));if(isDiceTool(activeToolId()))openCastingArchive();else renderSpreadArchive();
 }catch(e){alert('削除できません：'+e.message)}
}
function activeCasting(){return castingLibrary().find(v=>v.id===settings.castingId)||null}
function castingSelection(){return activeCasting()?.id||castingConfig().clothFigure}
function castingToolNow(){const live=window.TabulaDiceTable?.snapshot?.()||activeDiceSnapshot();try{return cleanCastingTool(live)}catch{return null}}
function useCasting(id){
 const item=castingLibrary().find(v=>v.id===id);
 if(!item)return selectCasting(id);
 if(!isDiceTool(activeToolId())||window.TabulaDiceTable?.busy?.())return false;
 if(item.tool){
  const current=castingToolNow();
  if(JSON.stringify(current)!==JSON.stringify(item.tool)&&!window.TabulaTableTools.switchTool('dice:'+item.tool.mode,{replaceDice:true,snapshot:dualClone(item.tool)}))return false;
 }
 settings.castingId=item.id;settings.castingFigure=TabulaClothFigures.normalize(item.clothFigure,item.clothFigureSize);
 renderActiveClothFigure();saveLocal();return true;
}
function castingGuide(item=activeCasting(),includeLiveMethod=false){
 const id=castingConfig().clothFigure,guide=CASTING_GUIDES[id]||CASTING_GUIDES.none;
 const para=v=>escapeHTML(v||'').replace(/\\n/g,'<br>');
 const method=includeLiveMethod?window.TabulaDiceTable?.snapshot()?.definition?.method:item?.tool?.definition?.method;
 const methodHTML=method?'<h3>占具の占法</h3><p>'+para(method)+'</p>':'';
 const tool=item?.tool?'<p class="note">使用する占具：'+escapeHTML(({normal:'通常ダイス',astro:'アストロダイス',iching:'易占ダイス',calendar:'暦占ダイス',platonic:'プラトンダイス'})[item.tool.mode])+' · '+item.tool.settings.length+'個（'+item.tool.settings.map(d=>'D'+d.sides).join('・')+'）</p>':'';
 modal('<h2>'+escapeHTML(item?.name||guide[0])+'</h2>'+tool+methodHTML+(item?['overview','method','notes','author','source'].map((key,i)=>item[key]?'<h3>'+['概要','使用方法','解釈','著者','出典'][i]+'</h3><p>'+para(item[key])+'</p>':'').join(''):(methodHTML?'<h3>投擲図形</h3>':'')+'<p>'+para(guide[1])+'</p><p class="note">TABULAによる汎用的な解釈例です。</p>')+'<div class="row"><button id="castingGuideClose">閉じる</button><button id="castingGuideCopy">この占法をもとに登録</button></div>');
 $('castingGuideClose').onclick=closeModal;$('castingGuideCopy').onclick=()=>editCasting(item?{...item,id:null,identity:null,name:item.name+'（複製）',derivedIdentity:item.identity}:{...castingConfig(),name:guide[0]+'（独自）',overview:guide[1]});
}
function editCasting(source=null){
 const prior=source?.id?castingLibrary().find(v=>v.id===source.id):null;
 if(prior&&castingProtected(prior)){alert('LIBRARYの原本を保持するため、複製してから編集してください。');return}
 const base=source||{...castingConfig(),name:'',overview:'',method:'',notes:''};
 const live=castingToolNow(),tool=base.tool||live;
 modal('<h2>投擲法の'+(prior?'編集':'登録')+'</h2><label class="field">名称<input id="castingEditName" maxlength="100"></label><label class="field">図柄<select id="castingEditFigure"></select></label><label class="field">図柄の大きさ <output id="castingEditSizeValue"></output><input id="castingEditSize" type="range" min="35" max="92"></label><label class="choice"><input type="checkbox" id="castingEditTool">占具の設定を含める</label><p class="note" id="castingEditToolNote"></p><button id="castingEditUseLive" type="button">現在のダイス設定に置き換える</button>'+[['overview','概要'],['method','使用方法'],['notes','解釈'],['author','著者'],['source','出典']].map(([k,l])=>'<label class="field">'+l+'<textarea id="castingEdit_'+k+'" maxlength="'+(k==='author'?120:k==='source'?500:4000)+'" rows="'+(k==='author'||k==='source'?1:3)+'"></textarea></label>').join('')+'<div class="row"><button id="castingEditCancel">キャンセル</button><button id="castingEditSave" class="primary">保存</button></div>');
 $('castingEditName').value=base.name||'';
 for(const row of TabulaClothFigures.entries())$('castingEditFigure').add(new Option(row.label,row.id));
 $('castingEditFigure').value=base.clothFigure||'none';$('castingEditSize').value=base.clothFigureSize||76;
 const size=()=>{$('castingEditSizeValue').textContent=$('castingEditSize').value+'%'};size();$('castingEditSize').oninput=size;
 let chosen=tool;
 function paintTool(){$('castingEditTool').disabled=!chosen;$('castingEditToolNote').textContent=chosen?chosen.mode+' · '+chosen.settings.length+'個（'+chosen.settings.map(d=>'D'+d.sides).join('・')+'）':'ダイス設定を取得できません。';$('castingEditUseLive').disabled=!live}
 $('castingEditTool').checked=!!base.tool;paintTool();$('castingEditUseLive').onclick=()=>{chosen=live;$('castingEditTool').checked=!!live;paintTool()};
 for(const k of ['overview','method','notes','author','source'])$('castingEdit_'+k).value=base[k]||'';
 $('castingEditCancel').onclick=openCastingArchive;
 $('castingEditSave').onclick=()=>{try{
  const I=TabulaContentIdentity,profile=currentCreator(),identity=prior?(prior.identity.creator.id===profile.id?I.revise(prior.identity,profile):I.newIdentity(profile,prior.identity)):I.newIdentity(profile,source?.derivedIdentity);
  const item=cleanCasting({id:prior?.id||I.uuid(),identity,name:$('castingEditName').value,clothFigure:$('castingEditFigure').value,clothFigureSize:Number($('castingEditSize').value),...Object.fromEntries(['overview','method','notes','author','source'].map(k=>[k,$('castingEdit_'+k).value])),...($('castingEditTool').checked&&chosen?{tool:chosen}:{})});
  const rows=castingLibrary().filter(v=>v.id!==item.id);if(rows.some(v=>v.myCasting&&v.name===item.name))throw Error('同名の投擲法があります。');
  writeCastings([...rows,item]);
  if(settings.castingId===item.id){settings.castingFigure=TabulaClothFigures.normalize(item.clothFigure,item.clothFigureSize);renderActiveClothFigure();saveLocal()}
  openCastingArchive();setStatus('投擲法「'+item.name+'」を保存しました。');
 }catch(e){alert(e.message)}};
}
function openCastingArchive(){
 if(!isDiceTool(activeToolId()))return;
 const mine=castingArchiveTab==='mine';
 modal('<h2 class="casting-archive-heading">CASTINGS — 投擲法手帖</h2><div class="row casting-archive-tabs"><button id="castingMine" aria-pressed="'+mine+'">MY CASTINGS</button><button id="castingLibraryTab" aria-pressed="'+(!mine)+'">LIBRARY</button></div><div class="casting-archive-tools" id="castingArchiveTools"></div><div id="castingArchiveRows" class="stack"></div><button id="castingArchiveClose">閉じる</button>');
 $('castingMine').onclick=()=>{castingArchiveTab='mine';openCastingArchive()};$('castingLibraryTab').onclick=()=>{castingArchiveTab='library';openCastingArchive()};$('castingArchiveClose').onclick=closeModal;
 const root=$('castingArchiveRows'),tools=$('castingArchiveTools'),rows=castingLibrary(),packs=methodPacks();
 const update=(id,value)=>{try{writeCastings(castingLibrary().map(v=>v.id===id?{...v,myCasting:value}:v));openCastingArchive()}catch(e){alert(e.message)}};
 const remove=item=>{if(!confirm('「'+item.name+'」を削除しますか？'))return;try{writeCastings(castingLibrary().filter(v=>v.id!==item.id));if(settings.castingId===item.id){delete settings.castingId;saveLocal();renderActiveClothFigure()}openCastingArchive()}catch(e){alert(e.message)}};
 function row(item,local=item){
  const el=document.createElement('article');el.className='archive-entry';
  const info=document.createElement('div');info.className='archive-info';const title=document.createElement('strong');title.textContent=item.name;const desc=document.createElement('small');desc.textContent=(TabulaClothFigures.entries().find(v=>v.id===item.clothFigure)?.label||'なし')+' · '+item.clothFigureSize+'%'+(item.tool?' · '+item.tool.settings.length+'個':'')+(item.identity.creator.name?' · '+item.identity.creator.name:'');info.append(title,desc);
  const actions=document.createElement('div');actions.className='archive-actions';
  if(local)archiveButton(actions,'使う',()=>{if(useCasting(local.id))closeModal()});
  archiveButton(actions,'解説',()=>castingGuide(item));
  archiveButton(actions,'複製',()=>editCasting({...item,id:null,identity:null,derivedIdentity:item.identity,name:item.name+'（複製）'}));
  if(mine&&local){archiveButton(actions,'編集',()=>editCasting(local));if(castingProtected(local))archiveButton(actions,'外す',()=>update(local.id,false));else archiveButton(actions,'削除',()=>remove(local))}
  if(!mine&&local){const b=archiveButton(actions,local.myCasting?'追加済み':'＋ MY CASTINGS',()=>update(local.id,true));b.disabled=local.myCasting;if(local.librarySingle)archiveButton(actions,'単体から削除',()=>{if(!confirm('単体LIBRARYから削除しますか？'))return;const keep=local.myCasting||packs.some(p=>p.castings.some(v=>castingKey(v)===castingKey(local)));if(keep){writeCastings(rows.map(v=>v.id===local.id?{...v,librarySingle:false}:v));openCastingArchive()}else remove(local)})}
  if(!local){const note=document.createElement('small');note.textContent='登録済み作品と内容が異なります。原本を表示しています。';info.append(note)}
  archiveButton(actions,'書き出し',()=>downloadJSON({format:EXPORT_FORMAT,kind:'casting',version:1,casting:cleanCasting(item)},'TABULA_CASTING_'+fileNamePart(item.name)+'.json'));
  el.append(info,actions);return el;
 }
 if(mine){archiveButton(tools,'卓から登録',()=>editCasting());archiveButton(tools,'標準から登録',()=>castingGuide(null));archiveButton(tools,'パックで書き出し',openMethodPackEditor);for(const v of rows.filter(v=>v.myCasting))root.append(row(v))}
 else{
  const imp=document.createElement('input');imp.type='file';imp.accept='.json,application/json';imp.hidden=true;tools.append(imp);
  archiveButton(tools,'占法を読み込む',()=>imp.click());imp.onchange=async()=>{try{const f=imp.files[0];if(!f)return;if(f.size>16*1024*1024)throw Error('ファイルが大きすぎます。');if(importMethodDocument(JSON.parse(await f.text())))openCastingArchive()}catch(e){alert(e.message)}};
  for(const p of packs){
   const folder=document.createElement('details');folder.className='archive-pack-folder';const summary=document.createElement('summary');summary.textContent=p.pack.name+'（投擲法 '+p.castings.length+'篇／スプレッド '+p.spreads.length+'篇）';folder.append(summary);
   archiveButton(folder,'パックを書き出す',()=>downloadJSON(p,'TABULA_METHOD_PACK_'+fileNamePart(p.pack.name)+'.json'));archiveButton(folder,'削除',()=>removeMethodPack(p));
   for(const v of p.castings){const local=rows.find(q=>castingKey(q)===castingKey(v)&&castingContent(q)===castingContent(v));folder.append(row(v,local||null))}root.append(folder);
  }
  for(const v of rows.filter(v=>v.librarySingle||(!v.myCasting&&!packs.some(p=>p.castings.some(q=>castingKey(q)===castingKey(v))))))root.append(row(v));
 }
 if(!root.children.length)root.textContent=mine?'まだ登録された投擲法はありません。':'読み込んだ投擲法はありません。';
 archiveButton(tools,'制作者情報',()=>editCreatorProfile());
}

function castingConfig(){
 const raw=settings.castingFigure;
 return TabulaClothFigures.normalize(raw?.clothFigure??'none',raw?.clothFigureSize??settings.clothFigureSize);
}
function cardFigureConfig(){
 if(spreadWorkbench)return spreadWorkbench.figureDraft||settings;
 const registered=spreadLibrary.find(v=>v.id===settings.spread)?.figure;
 return settings.spreadFigureOverride?.id===settings.spread?settings.spreadFigureOverride.figure:registered||settings;
}
function renderActiveClothFigure(){
 const config=isDiceTool(activeToolId())?castingConfig():cardFigureConfig();
 TabulaClothFigures.render(config.clothFigure,config.clothFigureSize);
 window.dispatchEvent(new Event('tabula:casting-change'));
}
function selectCasting(id,percent){
 if(!isDiceTool(activeToolId()))return false;
 if(activeCasting()&&(percent===undefined||id!==castingConfig().clothFigure))delete settings.castingId;
 settings.castingFigure=TabulaClothFigures.normalize(id,percent??castingConfig().clothFigureSize);
 renderActiveClothFigure();saveLocal();return true;
}
function readCastingMenu(){try{return normalizeSpreadMenu(JSON.parse(localStorage.getItem(CASTING_MENU_KEY)||'{}'),'none')}catch{return normalizeSpreadMenu(null,'none')}}
function castingMenuEntries(includeActive=false){
 const rows=castingLibrary().filter(v=>v.myCasting!==false||(includeActive&&v.id===settings.castingId));
 return [...TabulaClothFigures.entries().map(({id,label})=>({id,name:CASTING_GUIDES[id]?.[0]||label})),...rows.map(v=>({id:v.id,name:rows.some(q=>q.id!==v.id&&q.name===v.name)?v.name+' — '+(v.identity.creator.name||'制作者名なし')+' ['+v.identity.id.slice(-8)+']':v.name,custom:true}))];
}
function castingMenuOptions(){
 const prefs=readCastingMenu(),active=castingSelection(),eligible=new Set(castingMenuEntries().map(v=>v.id));
 return [...orderedSpreadMenu(castingMenuEntries(true),prefs,'none').filter(v=>v.id==='none'||v.id===active||(eligible.has(v.id)&&!prefs.hidden.includes(v.id))).map(v=>({id:v.id,label:v.name})),{id:'__menu_settings',label:'表示する投擲法を設定…'}];
}
function openCastingMenuSettings(){
 openMethodMenuSettings({entries:castingMenuEntries,read:readCastingMenu,key:CASTING_MENU_KEY,pinned:'none',title:'表示する投擲法を設定',note:'卓上とサイドメニューに共通の表示設定です。自由投擲は常に先頭に表示されます。非表示でも投擲法手帖やアルター設定から使用できます。',notify:()=>window.dispatchEvent(new Event('tabula:casting-change')),status:'投擲法の表示設定を保存しました。'});
}
window.TabulaCasting={
 entries:castingMenuOptions,
 current:()=>castingConfig(),selection:castingSelection,
 figure:()=>isDiceTool(activeToolId())?castingConfig():cardFigureConfig(),
 select:id=>{if(id==='__menu_settings'){openCastingMenuSettings();return false}return useCasting(id)},guide:()=>castingGuide(activeCasting(),true),archive:openCastingArchive
};
window.TabulaTableTools={renderCatalogueCard(ref,id,{tabletop=true}={}){const v=catalogueCardContext(ref,id);if(!v)return null;const host=document.createElement('div');host.className='lot-card-art';if(v.blueprint)host.classList.add('lot-card-generated');host.innerHTML=cardPresentation(v.c,{blueprint:v.blueprint,deck:v.deck,tabletop});return host},
 renderCatalogueCardRevelation(ref,id){const v=catalogueCardContext(ref,id);return v?cardRevelationFace(v.c,{blueprint:v.blueprint,deck:v.deck}):null},
 renderCatalogueCardDetail(ref,id){const v=catalogueCardContext(ref,id);if(!v)return null;const V=TabulaObjectView,body=V.element('div','table-card-view detail-body'),frame=V.element('div');frame.id='tableCardArtFrame';const copy=V.element('aside','detail-copy');copy.id='tableCardText';body.append(frame,copy);renderCardDetailFrame(frame,v.c,{blueprint:v.blueprint,deck:v.deck});detailTextVisible=true;renderDetailText(copy,v.c,v.deckId);return {body,toggle:()=>{detailTextVisible=!detailTextVisible;renderDetailText(copy,v.c,v.deckId);return detailTextVisible}}},openDiceDetail,closeDetail:closeModal,lotStatus:setStatus,effectPreset:()=>settings.effectPreset,refreshSelection:updateCardSelection,refreshCardPresentation:render,refreshInspection:refreshInspectionTray,refreshUndo:syncTableUndo,refreshResults:updateLiveResults,refreshToolbar:()=>{syncToolbarLabelCycle();updateCardSizeQuickValue();syncCardSizeButtonState();refreshToolbarDeckPicker();syncTableUndo()},exportLot:data=>downloadJSON(data,'TABULA_LOT_'+new Date().toISOString().slice(0,10)+'.json'),
 prepareDiceSound:prepareOpeningSound,playDiceImpact,
 playLotSound(kind,durationOverride){
  if(!settings.sound)return;
  try{
   prepareOpeningSound();if(audioCtx.state!=='running')return;
   const rate=audioCtx.sampleRate,rand=Math.random;
   const shake=kind==='shake',settle=kind==='settle',draw=kind==='draw',bamboo=shake||settle;
   const duration=bamboo?(settle?.075:.065):draw?.24:Math.max(.12,Math.min(1.2,Number(durationOverride)||.28));
   const buffer=audioCtx.createBuffer(1,Math.ceil(rate*duration),rate),data=buffer.getChannelData(0);
   if(bamboo){
    // Return to the original non-tonal rattle, with a slightly softer decay.
    for(let i=0;i<data.length;i++)data[i]=(rand()*2-1)*Math.pow(1-i/data.length,1.7)*Math.min(1,i/(rate*.002));
   }else if(draw){
    let prev=0;
    const grains=Array.from({length:15},()=>({at:rand()*duration*.75,width:.008+rand()*.024,amp:.25+rand()*.75}));
    for(let i=0;i<data.length;i++){
     const t=i/rate,n=rand()*2-1,high=n-prev;prev=n;
     let env=0;for(const g of grains){const u=(t-g.at)/g.width;if(u>0&&u<1)env+=g.amp*Math.sin(Math.PI*u)**2}
     data[i]=(.65*high+.35*n)*Math.min(1,env*.5)*Math.min(1,t/.012,(duration-t)/.018);
     if(t>.16){const q=t-.16;data[i]+=.08*Math.sin(2*Math.PI*2600*q)*Math.exp(-q/.009)*Math.min(1,q/.001)}
    }
   }else{
    // A single soft rustle, fading in and out rather than striking each fold.
    let smooth=0;
    for(let i=0;i<data.length;i++){
     const t=i/rate,u=t/duration,n=rand()*2-1;
     smooth+=.09*(n-smooth);
     const env=Math.sin(Math.PI*u)**1.7;
     const texture=.72+.16*Math.sin(2*Math.PI*6.1*t)+.12*Math.sin(2*Math.PI*11.7*t);
     data[i]=(.7*n+.3*smooth)*env*texture;
    }
   }
   const source=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain();
   source.buffer=buffer;filter.type=bamboo?'bandpass':draw?'highpass':'bandpass';
   filter.frequency.value=bamboo?320+rand()*480:draw?1300:2600;
   filter.Q.value=bamboo?.95:draw?.55:.55;
   gain.gain.value=shake?.030:settle?.014:draw?.13:.035;
   source.connect(filter);filter.connect(gain);gain.connect(audioCtx.destination);source.start();
   return ()=>{try{const now=audioCtx.currentTime;gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.018);source.stop(now+.09)}catch(e){}};
  }catch(e){}
 },
 // Read-only inventory projection; existing workspace still owns physical state.
 sharedInventory(){
  if(!sharedSurfaceEnabled())return null;
  const inventory=TabulaSharedTable.projectInventory({
   cardOrder:syncCardMenuOrder(),parkedCards:parkedCardTools.tools,liveId:liveCardInstanceId,livePresent:liveCardPresent,
   deckId:settings.deckId,activeToolId:activeToolId(),dice:mainToolState.dice,
   lotPresent:transientLotTool||window.TabulaLotWorkspace?.isPresent?.()
  });
  return inventory;
 },
 replaceSharedTool(target,snapshot=null){
  const inventory=this.sharedInventory();
  if(!inventory)return this.switchTool(target,{replaceDice:target.startsWith('dice:'),snapshot});
  if(storageOperationBusy()||drag||TabulaObjectView.windowHost().any()||workspaceRestoreFailed)return false;
  const previous=inventory.tools.find(t=>t.id===inventory.activeId),kind=target.split(':')[0];
  if(previous&&previous.kind===kind){
   if(kind==='card'&&liveCombinedRegistry()&&target!=='card:'+settings.deckId){setStatus('結合デッキは分離または片付けてから交換してください。');return false}
   if(kind==='lot')return true;
   return this.switchTool(target,{replaceDice:kind==='dice',snapshot});
  }
  // Selecting an already present singleton switches focus rather than destroying it.
  const existing=inventory.tools.find(t=>t.kind===kind&&kind!=='card');
  if(existing)return this.selectSharedTool(existing.id);
  if(previous&&!confirm('現在の占具を交換します。配札・出目・抽出結果は失われます。続けますか？'))return false;
  // Install the target before removing the outgoing instrument.
  if(!(kind==='card'&&previous&&inventory.tools.some(t=>t.kind==='card')
    ?this.addSharedCard(target.slice(5))
    :this.switchTool(target,{replaceDice:kind==='dice',snapshot})))return false;
  if(previous&&!this.removeSharedTool(previous.id,'現在の占具',{confirmed:true}))return false;
  return true;
 },
 addSharedCard(definitionId){if(!liveCardPresent)return this.switchTool('card:'+definitionId);return activateRetainedCard('card-'+TabulaContentIdentity.uuid(),definitionId)},
 removeSharedTool(instanceId,label='占具',{confirmed=false}={}){
  if(!sharedSurfaceEnabled()||storageOperationBusy()||drag||TabulaObjectView.windowHost().any()||workspaceRestoreFailed)return false;
  const inventory=this.sharedInventory(),target=inventory?.tools.find(t=>t.id===instanceId);
  if(!target)return false;
  const cards=inventory.tools.filter(t=>t.kind==='card');
  
  if(!confirmed&&!confirm(label+'を卓から片付けます。現在の配札・出目・抽出結果は失われます。続けますか？'))return false;
  if(target.kind==='lot'){
   if(transientLotTool){
    if(!window.TabulaLotWorkspace?.leave())return false;
    transientLotTool=false;
    mainToolState.id=liveCardPresent?'card:'+settings.deckId:mainToolState.dice?'dice:'+mainToolState.dice.mode:'empty:';
    notifyTool();storeMainTool();
   }
   if(!window.TabulaLotWorkspace?.removeFromTable?.())return false;
   notifyTool();setStatus('籤を片付けました。');return true;
  }
  if(target.kind==='dice'){
   if(!liveCardPresent&&!transientLotTool&&window.TabulaLotWorkspace?.isPresent?.()&&!this.switchTool('lot:draw'))return false;
   const before=mainToolState;
   mainToolState={id:liveCardPresent?'card:'+settings.deckId:'empty:',dice:null};
   if(!storeMainTool()){mainToolState=before;return false}
   notifyTool();setStatus('ダイスを片付けました。');return true;
  }
  if(instanceId===liveCardInstanceId&&cards.length===1){
   const fallback=inventory.tools.find(t=>t.kind==='dice')||inventory.tools.find(t=>t.kind==='lot');
   if(fallback&&inventory.activeId===instanceId&&!this.selectSharedTool(fallback.id))return false;
   const beforeInventory=parkedCardTools,beforeSettings=settings,beforeState=state,beforeCustomIds=customIds;
   const wasCombined=!!liveCombinedRegistry();
   liveCardPresent=false;
   if(parkedCardTools.tools.some(t=>t.id===instanceId))parkedCardTools=TabulaSharedTable.remove(parkedCardTools,instanceId);
   if(wasCombined){settings={...settings,deckId:'builtin',pool:'all',cardDesign:'standard'};customIds=cards.map(c=>c.id);state={deck:TabulaPhysicalIdentity.nextReading(null,cards),placed:[],removed:[],tablePiles:[],selected:null,dealCheckpoint:null,completionShown:false};}
   if(!fallback){mainToolState.id='empty:';storeMainTool()}
   if(!saveLocal()){liveCardPresent=true;parkedCardTools=beforeInventory;settings=beforeSettings;state=beforeState;customIds=beforeCustomIds;notifyTool();return false}
   clearTableUndo();retainedCardUndo.delete(instanceId);notifyTool();setStatus('カードデッキを片付けました。');return true;
  }
  if(instanceId===liveCardInstanceId){
   const next=cards.find(t=>t.id!==instanceId);
   if(!activateRetainedCard(next.id))return false;
  }
  const before=parkedCardTools;
  if(parkedCardTools.tools.some(t=>t.id===instanceId))parkedCardTools=TabulaSharedTable.remove(parkedCardTools,instanceId);
  if(!saveLocal()){parkedCardTools=before;renderRetainedCards();notifyTool();return false}
  retainedCardUndo.delete(instanceId);
  renderRetainedCards();notifyTool();setStatus('カードデッキを片付けました。');return true;
 },
 selectSharedTool(instanceId){
  const inventory=this.sharedInventory();
  if(!inventory||!inventory.tools.some(t=>t.id===instanceId))return false;
  if(inventory.activeId===instanceId)return true;
  const selected=TabulaSharedTable.active(TabulaSharedTable.select(inventory,instanceId));
  if(selected.kind==='card'&&selected.id!==liveCardInstanceId)return activateRetainedCard(selected.id);
  return this.switchTool(selected.kind+':'+selected.definitionId);
 },
 sharedObjectOrder:refreshSharedObjectOrder,
 persistSharedObjectOrder:()=>persistSharedObjectOrder(),
 raiseSharedObject,
 diceTableScale(){return sharedSurfaceEnabled()?zoom:1},
 context(){return{id:activeToolId(),tableId:dualSession?.activeTable||'main',dice:activeDiceSnapshot()}},
 saveDice(snapshot){if(!snapshot||!isDiceTool(activeToolId())||snapshot.mode!==activeToolId().slice(5))return;const t=activeToolTable();if(t){t.diceSnapshot=snapshot;return dualSave()}else{mainToolState.dice=snapshot;syncSharedSurface();if(document.body.classList.contains('tabula-dice-mode')){const label=concreteToolName('dice',snapshot.mode,snapshot);$('toolbarDeckName').textContent=label;$('toolbarDeckButton').title='使用する道具：'+label}return storeMainTool()}},
 updateCard(id){if(transientLotTool||isDiceTool(activeToolId())||activeToolId()==='empty:')return;const t=activeToolTable();if(t)t.toolId='card:'+id;else{mainToolState.id='card:'+id;storeMainTool()}},
 switchTool(target,{replaceDice=false,snapshot=null}={}){
  if(target==='lot:draw'){
   if(transientLotTool)return true;
   if(dualSession||dualBusy()||window.TabulaDiceTable?.busy?.()){setStatus('籤は現在、通常卓で使用できます。');return false}
   const previous=activeToolId();if(TabulaObjectView.windowHost().any()||TabulaObjectView.revealActive())return false;
   if(isDiceTool(previous)&&window.TabulaDiceWorkspace?.isContextReady?.()){mainToolState.dice=(window.TabulaDiceTable.parkForSwitch?.()||window.TabulaDiceTable.snapshot());storeMainTool()}
   window.TabulaLotWorkspace?.rememberPrevious(previous);transientLotTool=true;switchToolAltarVisibility(previous,target);notifyTool();return true;
  }
  if(transientLotTool){if(!window.TabulaLotWorkspace?.leave())return false;if(!(isDiceTool(target)||target.startsWith('card:')))return false;const underlying=window.TabulaLotWorkspace.previous();if(target===underlying&&!replaceDice&&(!target.startsWith('card:')||liveCardPresent)){transientLotTool=false;switchToolAltarVisibility('lot:draw',underlying);notifyTool();return true;}transientLotTool=false;switchToolAltarVisibility('lot:draw',underlying);const ok=this.switchTool(target,{replaceDice,snapshot});if(!ok){transientLotTool=true;switchToolAltarVisibility(underlying,'lot:draw');notifyTool()}return ok;}
  if(!(isDiceTool(target)||target.startsWith('card:')))return false;
  const previous=activeToolId();if(previous===target&&!replaceDice)return true;
  if(dualBusy())return false;
  if(dualSession&&!isIndependentTables()){setStatus('共有山札・ダブルデッキはカード専用です。独立追加卓を利用してください。');return false}
  if(isDiceTool(previous)&&window.TabulaDiceTable?.busy?.()){setStatus('投擲・混合が終了してから切り替えてください。');return false}
  if(sharedSurfaceEnabled()){
   if(TabulaObjectView.revealActive()||TabulaObjectView.windowHost().any()){setStatus('表示中の詳細を閉じてから占具を切り替えてください。');return false;}
   if(isDiceTool(target)){
    const saved=mainToolState.dice;
    const reuse=!replaceDice&&saved?.mode===target.slice(5);
    if(!reuse&&(saved?.held||saved?.results?.some(Number.isInteger)||saved?.poses?.some(p=>p.visible))&&!confirm('現在のダイスを片付けて新しいセットを使用します。カードはそのまま残ります。続けますか？'))return false;
    mainToolState={id:target,dice:reuse?saved:snapshot};
   }else{
    const saved=isDiceTool(previous)&&window.TabulaDiceWorkspace?.isContextReady?.()?(window.TabulaDiceTable.parkForSwitch?.()||window.TabulaDiceTable.snapshot()):mainToolState.dice;
    if(!liveCardPresent){
     if(parkedCardTools.tools.some(t=>t.id===liveCardInstanceId))parkedCardTools=TabulaSharedTable.remove(parkedCardTools,liveCardInstanceId);
     liveCardPresent=true;settings.deckPosition=null;
     if(!activateDeck(target.slice(5),false)){liveCardPresent=false;return false}
    }else if(target.slice(5)!==settings.deckId&&!activateDeck(target.slice(5),true))return false;
    mainToolState={id:'card:'+settings.deckId,dice:saved};
   }
   storeMainTool();saveLocal();notifyTool();setStatus('操作する占具を切り替えました。');return true;
  }
  const occupied=isDiceTool(previous)?!!activeDiceSnapshot()?.results:!!(state.placed.length||(state.removed||[]).length||(state.tablePiles||[]).some(p=>p.cards?.length));
  if(occupied&&!confirm('現在の卓の配札・出目を片付けて道具を変更します。残す場合は追加卓を使用してください。続けますか？'))return false;
  if(previous===target){
   const table=activeToolTable();
   if(table){table.diceSnapshot=snapshot;dualSave()}
   else{mainToolState.dice=snapshot;storeMainTool()}
  }else if(dualSession){try{replaceIndependentTool(target,snapshot)}catch(e){setStatus('占具を変更できませんでした：'+e.message);return false}}
  else{
   if(target.startsWith('card:')){if(!activateDeck(target.slice(5),false))return false}
   else initialize();
   mainToolState={id:target,dice:snapshot};storeMainTool();switchToolAltarVisibility(previous,target);
  }
  notifyTool();return true;
 },refresh:notifyTool
};

function independentTableForSource(source){
 if(!isIndependentTables())return null;
 const table=source==='B'?'table2':source==='A'?'table1':dualSession.activeTable;
 return dualSession.tables[table];
}
function usesPlayingBack(source=null){
 return isPlayingBlueprint(blueprintFor(independentTableForSource(source)?.deckId||settings.deckId));
}
function usesLenormandBack(source=null){
 return isLenormandBlueprint(blueprintFor(independentTableForSource(source)?.deckId||settings.deckId));
}
function deckCapabilities(source=null){
 const table=independentTableForSource(source);
 const deckId=table?.deckId||settings.deckId;
 let faceStyle=table?.savedSettings?.cardDesign||settings.cardDesign;
 const deck=deckLibrary.find(d=>d.id===deckId)||null;
 faceStyle=deck?.faceStyle||(isBlueprintId(deckId)?'blueprint':deckId==='simple'?'simple':faceStyle);
 const defaults=DECK_CAPABILITY_DEFAULTS[faceStyle]||DECK_CAPABILITY_DEFAULTS.standard;
 const overrides=deck?.capabilities||{};
 const appearances=Array.isArray(overrides.appearances)
  ?overrides.appearances.filter(a=>APPEARANCES.includes(a)):defaults.appearances;
 return {
  appearances:appearances.length?appearances:defaults.appearances,
  pipBackground:typeof overrides.pipBackground==='boolean'?overrides.pipBackground:defaults.pipBackground,
  backColor:usesPlayingBack(source)||(typeof overrides.backColor==='boolean'?overrides.backColor:defaults.backColor)
 };
}
function allowedAppearance(value,source){
 const available=deckCapabilities(source).appearances;
 const choice=validAppearance(value);
 return available.includes(choice)?choice:available[0];
}
function appearanceForPile(source){
 if(!dualSession)return allowedAppearance(settings.deckAppearance);
 return allowedAppearance(dualSession.appearances?.[source]||dualSession.appearances?.A,source);
}
function appearanceForCard(card){
 if(card&&liveCombinedRegistry())return liveCardPresentation().appearance(card);
 return appearanceForPile(dualSession?(card?.sourceDeck||dualSession.activePile):null);
}
/* One geometry source for tabletop cards, stocks, secondary stocks and piles. */
function physicalCardDimensions(m,appearance,blueprint=activeBlueprint()){
 const scale=appearance==='pocket'?.82:1;
 return blueprint?.lotStock?{w:m.w*scale*.65,h:m.w*scale*.65*3}:{w:m.w*scale,h:m.h*scale};
}
function applyPhysicalCardDimensions(element,m,appearance,blueprint=activeBlueprint()){
 const size=physicalCardDimensions(m,appearance,blueprint);
 element.style.width=size.w+'px';element.style.height=size.h+'px';
 return size;
}
/* Deterministic per-physical-card wear; never change during reshuffling or inspection. */
function wearVariant(card){
 const value=String(card?.instanceId||((card?.sourceDeck||'single')+':'+(card?.id||'default')));
 let hash=2166136261;
 for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619)>>>0;
 return 'abcd'[hash%4];
}
function updateAppearanceControls(){
 const blueprint=activeBlueprint();
 const nameSetField=$('blueprintNameSetField'),nameSetInput=$('blueprintNameSet');
 if(nameSetField&&nameSetInput){
  const sets=blueprint?TabulaDeckBlueprint.nameSets(blueprint):[];
  nameSetField.hidden=sets.length<2;
  nameSetField.style.display=sets.length<2?'none':'';
  if(sets.length>=2){
   nameSetInput.replaceChildren(...sets.map(s=>new Option(s.label,s.id)));
   nameSetInput.value=activeBlueprintNameSet();
  }
 }
 for(const id of ['cardLanguageField','tableCardLanguageField']){
  const field=$(id);if(!field)continue;
  const visible=!blueprint||(id==='tableCardLanguageField'&&isPlayingBlueprint(blueprint));
  field.hidden=!visible;field.style.display=visible?'':'none';
 }
 const orientationField=$('playingOrientationMarkField');
 const hasOrientationMarks=!!blueprint&&blueprintCards(blueprint).some(c=>TabulaDeckBlueprint.needsOrientationMark(c,c.symbol));
 orientationField.hidden=!hasOrientationMarks;
 orientationField.style.display=hasOrientationMarks?'':'none';
 $('playingOrientationMarks').checked=settings.playingOrientationMarks===true;
 const activeSource=dualSession?dualSession.activePile:null;
 const caps=deckCapabilities(activeSource);
 const pipField=$('pipBackgroundField');
 if(pipField){
  pipField.hidden=!caps.pipBackground;
  pipField.style.display=caps.pipBackground?'':'none';
 }
 const backField=$('cardBackColorField');
 if(backField){
  const canChoose=(caps.backColor||usesLenormandBack(activeSource))&&!(usesPlayingBack()&&dualSession?.mixed);
  backField.hidden=!canChoose;
  backField.style.display=canChoose?'':'none';
 }
 const field=$('deckAppearance');
 if(field){
  const desired=allowedAppearance(settings.deckAppearance,activeSource);
  field.replaceChildren(...caps.appearances.map(a=>new Option(APPEARANCE_LABELS[a],a)));
  field.value=desired;
  field.disabled=!!dualSession||!!liveCombinedRegistry();
 }
 const combined=!!liveCombinedRegistry();
 for(const id of ['cardLanguage','tableCardLanguage','pipBackground','cardBackColor','playingBackColor','playingOrientationMarks','blueprintNameSet']){const input=$(id);if(input){if(combined){if(!input.disabled){input.disabled=true;input.dataset.combinedLocked='true'}}else if(input.dataset.combinedLocked){input.disabled=false;delete input.dataset.combinedLocked}}}
 if(dualSession){
  for(const source of ['A','B']){
   const select=$('dualAppearance'+source);
   const sourceCaps=deckCapabilities(source);
   select.replaceChildren(...sourceCaps.appearances.map(a=>new Option(APPEARANCE_LABELS[a],a)));
   select.value=appearanceForPile(source);
  }
 }
}

function dualBackTone(deck){return validBackTone(dualSession?.backColors?.[deck]||DUAL_BACK_DEFAULTS[deck],'sepia')}

function isIndependentTables(){return !!dualSession&&dualSession.workspaceKind==='independent'}
// Follow the current main deck until the user explicitly chooses an extra deck.
let independentDeckSelectionCustomized=false;
function independentDeckChoices(){
 const p=$('independentDeckSelect');if(!p)return;
 const preferred=independentDeckSelectionCustomized?p.value:(settings.deckId||'builtin');
 p.replaceChildren(new Option('TABULA TAROT（78枚）','builtin'),new Option(BUILTIN_PLAYING.name+'（54枚）',BUILTIN_PLAYING.id),new Option(BUILTIN_LENORMAND.name,BUILTIN_LENORMAND.id),new Option('ダイス','dice:normal'));
 for(const d of deckLibrary)p.add(new Option(d.name+'（'+d.included.length+'枚）',d.id));
 for(const d of TabulaDeckBlueprint.load())p.add(new Option(d.name+'（'+TabulaDeckBlueprint.generate(d).length+'枚）',d.id));
 p.value=Array.from(p.options).some(o=>o.value===preferred)?preferred:'builtin';
 updateIndependentPool();
}
let independentPoolDeck=null,independentPoolChoice='all',independentPoolCustomized=false,independentCustomIds=[];
function updateIndependentPool(){
 const pool=$('independentDeckPool'),choice=$('independentDeckSelect').value,dice=isDiceTool(choice);
 if(independentPoolDeck!==choice){
  independentPoolDeck=choice;
  independentPoolCustomized=false;
  independentCustomIds=[];
 }
 if(!dice){
  const options=cardPoolOptions(choice);
  const defaultPool=initialDeckSettings(choice).pool;
  if(!independentPoolCustomized){
   independentPoolChoice=choice===BUILTIN_PLAYING.id&&settings.deckId===choice?settings.pool:defaultPool;
   independentCustomIds=independentPoolChoice==='custom'?customIds.slice():[];
  }
  if(!options.some(([value])=>value===independentPoolChoice))independentPoolChoice=defaultPool;
  syncCardPoolOptions(pool,options);
  pool.value=independentPoolChoice;
 }
 pool.disabled=dice;
 $('independentDeckPoolField').hidden=dice;
 $('independentCustomPoolEdit').hidden=dice||independentPoolChoice!=='custom';
 $('independentTableAdd').textContent=dice?'ダイス用の卓を追加':'独立したデッキで卓を追加';
}
function editIndependentCustomPool(){
 const deckId=independentPoolDeck;
 const useMainSelection=deckId===settings.deckId&&settings.pool==='custom'&&independentPoolChoice==='all';
 const selected=independentCustomIds.length?independentCustomIds
  :useMainSelection?customIds:cardsForPool(deckId,independentPoolChoice).map(card=>card.id);
 chooseCardSubset(deckId,selected,ids=>{
  independentCustomIds=ids;
  independentPoolCustomized=true;
  independentPoolChoice='custom';
  updateIndependentPool();
 });
}
$('independentDeckSelect').addEventListener('change',()=>{independentDeckSelectionCustomized=true;updateIndependentPool();});
$('independentDeckPool').onchange=e=>{
 if(e.target.value==='custom'){
  e.target.value=independentPoolChoice;
  editIndependentCustomPool();
  return;
 }
 independentPoolCustomized=true;
 independentPoolChoice=e.target.value;
 updateIndependentPool();
};
$('independentCustomPoolEdit').onclick=editIndependentCustomPool;
function independentTableWorkspace(selectedTool=$('independentDeckSelect').value,snapshot=null){
 const isDice=isDiceTool(selectedTool);
 const deckId=isDice?'builtin':selectedTool,pool=isDice?'all':independentPoolChoice;
 const registered=deckLibrary.find(d=>d.id===deckId);
 const idsB=isDice?[]:cardsForPool(deckId,pool,independentCustomIds).map(c=>c.id);
 const mainHasCards=activeToolId().startsWith('card:')&&liveCardPresent;
 const physical=mainHasCards?[...state.deck,...state.placed,...(state.removed||[]),...(state.tablePiles||[]).flatMap(p=>p.cards)]:[],idsA=physical.map(c=>c.id);
 if((!isDice&&!idsB.length)||(mainHasCards&&!idsA.length)||new Set(idsA).size!==idsA.length)throw Error('山札のカード構成を確認してください。');
 const w=TabulaMultiWorkspace.table(TabulaMultiWorkspace.create(idsA,idsB,{spread:settings.spread}),'table2','追加卓Ⅰ');
 const own=c=>({...c,instanceId:'A:'+c.id,sourceDeck:'A'});
 w.workspaceKind='independent';w.piles.A=mainHasCards?state.deck.map(own):[];
 Object.assign(w.tables.table1,{name:'メイン卓',placed:mainHasCards?state.placed.map(own):[],removed:mainHasCards?(state.removed||[]).map(own):[],tablePiles:mainHasCards?(state.tablePiles||[]).map(p=>({...dualClone(p),cards:p.cards.map(own)})):[],spread:mainHasCards?settings.spread:'free',cardSize:zoom,toolId:activeToolId(),diceSnapshot:activeDiceSnapshot(),deckId:settings.deckId||'builtin',pool:settings.pool,color:settings.color,clothFigure:settings.clothFigure,clothFigureSize:settings.clothFigureSize,altar:!!settings.altar,candles:dualClone(altarCandles()),savedSettings:dualClone(settings)});
 const extraSettings=dualClone(settings);
 rememberAltarVisibility(activeToolId(),extraSettings);applyToolAltarVisibility(isDice?selectedTool:'card:'+deckId,extraSettings);
 extraSettings.deckId=deckId;extraSettings.pool=pool;
 extraSettings.reversals=reversalsForDeck(deckId,extraSettings);
 Object.assign(w.tables.table2,{name:'追加卓Ⅰ',spread:'free',cardSize:spreadCardSize('free'),toolId:isDice?selectedTool:'card:'+deckId,diceSnapshot:snapshot,deckId,pool:extraSettings.pool,color:colors.findIndex(([name])=>name==='ダークレッド'),altar:extraSettings.altar,candles:dualClone(altarCandles()),savedSettings:extraSettings});
 w.piles.B=isDice?[]:randomize(w.piles.B.map(c=>({...c,reversed:extraSettings.reversals?Math.random()<.5:false})));
 w.appearances={A:validAppearance(settings.deckAppearance),B:'standard'};
 w.backColors={A:settings.cardBackColor||'sepia',B:deckId===BUILTIN_PLAYING.id?playingBackPreference():registered?.backColor||'navy'};
 TabulaMultiWorkspace.validate(w);return w;
}
function canEnterLegacyTable(){
 if(dualSession)return true;
 if(liveCombinedRegistry()||serializeRetainedCards()?.tools.length||mainToolState.dice||window.TabulaLotWorkspace?.isPresent?.()){setStatus('追加卓・ダブルデッキに対応していない占具を保持しています。必要ならバックアップを保存してから占具を片付けてください。');return false}
 return true;
}
function beginIndependentTable(){
 if(!canEnterLegacyTable())return;
 if(dualBusy()||(isDiceTool(activeToolId())&&window.TabulaDiceTable?.busy?.())){setStatus('ダイスの投擲・混合が終了してから追加卓を作成してください。');return}
 if(dualSession||storedExtraWorkspace()){setStatus('保存済みの追加卓を片付けてから操作してください。');return}
 if(isDiceTool($('independentDeckSelect').value)){
  window.dispatchEvent(new CustomEvent('tabula:choose-dice-set',{detail:createIndependentTable}));
  return;
 }
 createIndependentTable();
}
function createIndependentTable(tool,snapshot){
 if(!canEnterLegacyTable())return false;
 try{
  const w=independentTableWorkspace(tool,snapshot);dualSingleBackup={state:dualClone(state),settings:dualClone(settings),zoom};
  dualSession=w;dualRestoreView();dualSave();dualSwitchTable('table2');
  setStatus('追加卓Ⅰを作成しました（'+(isDiceTool(w.tables.table2.toolId)?'ダイス':'山札'+w.piles.B.length+'枚')+'）。');
  return true;
 }catch(e){setStatus('追加卓を作れませんでした：'+e.message);return false}
}
function isSharedTables(){return !!dualSession&&dualSession.workspaceKind==='single-shared'}
function sharedTableWorkspace(){
 const physical=[...state.deck,...state.placed,...(state.removed||[]),...(state.tablePiles||[]).flatMap(p=>p.cards)];
 const ids=physical.map(c=>c.id);
 if(!ids.length||ids.length!==new Set(ids).size)throw Error('共有できるカード構成ではありません。');
 const w=TabulaMultiWorkspace.table(TabulaMultiWorkspace.create(ids,[],{spread:settings.spread}),'table2','追加卓Ⅰ');
 const own=c=>({...c,instanceId:'A:'+c.id,sourceDeck:'A'});
 w.workspaceKind='single-shared';
 w.instances=ids.map(id=>({id,instanceId:'A:'+id,sourceDeck:'A',reversed:false}));
 w.piles.A=state.deck.map(own);
 w.tables.table1.name='メイン卓';w.tables.table1.placed=state.placed.map(own);
 w.tables.table1.removed=(state.removed||[]).map(own);
 w.tables.table1.tablePiles=(state.tablePiles||[]).map(p=>({...dualClone(p),cards:p.cards.map(own)}));
 w.tables.table1.spread=settings.spread;w.tables.table1.cardSize=zoom;
 w.tables.table1.spreadDealProgress=dualClone(state.spreadDealProgress||null);
 w.tables.table1.waiteFacing=state.waiteFacing||null;
 w.tables.table1.color=settings.color;
 w.tables.table1.clothFigure=settings.clothFigure;w.tables.table1.clothFigureSize=settings.clothFigureSize;w.tables.table1.altar=!!settings.altar;
 w.tables.table1.candles=dualClone(altarCandles());
 w.tables.table2.name='追加卓Ⅰ';w.tables.table2.spread='free';
 w.tables.table2.cardSize=spreadCardSize('free');
 w.tables.table2.color=colors.findIndex(([name])=>name==='ダークレッド');
 w.tables.table2.altar=!!settings.altar;w.tables.table2.candles=dualClone(altarCandles());
 w.appearances={A:validAppearance(settings.deckAppearance),B:'standard'};
 w.backColors={A:settings.cardBackColor||'sepia',B:'navy'};
 TabulaMultiWorkspace.validate(w);
 return w;
}
function beginSharedTable(){
 if(!activeToolId().startsWith('card:')){setStatus('共有する山札を先に選択してください。');return}
 if(!canEnterLegacyTable()||dualBusy())return;
 if(dualSession){if(isSharedTables())dualSwitchTable('table2');else setStatus('二組のデッキを保管してから、共有卓を利用してください。');return}
 if(storedExtraWorkspace()){setStatus('追加卓を再開するか、片付けてください。');return}
 try{
  const next=sharedTableWorkspace();
  dualSingleBackup={state:dualClone(state),settings:dualClone(settings),zoom};
  dualSession=next;
  dualRestoreView();dualSave();dualSwitchTable('table2');
  setStatus('共有の追加卓Ⅰを作成しました。');
 }catch(e){setStatus('追加卓を作れませんでした：'+e.message)}
}
function dualCapture(){
 if(!dualSession)return;
 dualSession.piles[dualSession.activePile]=dualClone(state.deck);
 const t=dualSession.tables[dualSession.activeTable];
 t.placed=dualClone(state.placed);
 t.tablePiles=dualClone(state.tablePiles||[]);
 t.spread=settings.spread;t.cardSize=zoom;
 if(isIndependentTables()){rememberAltarVisibility(activeToolId());t.deckId=settings.deckId;t.pool=settings.pool;t.savedSettings=dualClone(settings);}
 t.color=settings.color;t.altar=!!settings.altar;
 t.clothFigure=settings.clothFigure;t.clothFigureSize=settings.clothFigureSize;
 t.candles=dualClone(altarCandles());
 t.selected=state.selected;t.completionShown=state.completionShown;
 t.dealCheckpoint=dualClone(state.dealCheckpoint);
 t.spreadDealProgress=dualClone(state.spreadDealProgress||null);
 t.waiteFacing=state.waiteFacing||null;
 t.removed=dualClone(state.removed||[]);
 t.cutStage=dualClone(state.cutStage);
}
function dualRestoreView(){
 if(isIndependentTables())dualSession.activePile=dualSession.activeTable==='table2'?'B':'A';
 const t=dualSession.tables[dualSession.activeTable];
 if(isIndependentTables()&&t.savedSettings)settings={...settings,...dualClone(t.savedSettings)};
 state={deck:dualClone(dualSession.piles[dualSession.activePile]),placed:dualClone(t.placed||[]),cutStage:dualClone(t.cutStage||null),
 selected:t.selected??null,completionShown:!!t.completionShown,dealCheckpoint:dualClone(t.dealCheckpoint||null),
 spreadDealProgress:dualClone(t.spreadDealProgress||null),waiteFacing:t.waiteFacing||null,
 removed:dualClone(t.removed||[]),tablePiles:dualClone(t.tablePiles||[])};
 settings.spread=t.spread||'free';
 settings.spreadFigureOverride=t.savedSettings?.spreadFigureOverride;
 settings.castingFigure=t.savedSettings?.castingFigure?dualClone(t.savedSettings.castingFigure):undefined;
 settings.castingId=t.savedSettings?.castingId;
 if(isIndependentTables()){
  settings.deckId=t.deckId||'builtin';settings.pool=t.pool||'all';
  // Legacy additional tables may have no savedSettings. Re-resolve the
  // selected deck policy instead of inheriting the previous table's toggle.
  syncDeckReversals();
  // Repair old independent workspaces that inherited the other deck's
  // reversed stock. Already dealt/table cards keep their physical state.
  if(!settings.reversals)state.deck=state.deck.map(c=>c.reversed?{...c,reversed:false}:c);
  const d=deckLibrary.find(x=>x.id===settings.deckId);
  settings.cardDesign=d?.faceStyle||(settings.deckId==='simple'?'simple':'standard');
  settings.cardBackColor=d?.backColor||(dualSession.backColors?.[dualSession.activePile]||'sepia');
 }
 settings.color=Number.isInteger(t.color)&&t.color>=0&&t.color<colors.length?t.color:0;
 Object.assign(settings,TabulaClothFigures.normalize(t.clothFigure,t.clothFigureSize));
 settings.altar=typeof t.altar==='boolean'?t.altar:!!settings.altar;
 settings.candles=Array.isArray(t.candles)?dualClone(t.candles):dualClone(altarCandles());
 selectedCandle=null;
 settings.dealSkipFirst=0;settings.dealSkipSchedule='';
 setCardSize(validCardSize(t.cardSize)?t.cardSize:spreadCardSize(settings.spread),false);
 initializePresetFrames(state,settings.spread);
 alignRegisteredSpreadPositions();
 sync();render();dualRefreshControls();
}

function positionSecondDeck(cardMetrics){
 if(!deckB)return;
 deckB.hidden=!dualSession||dualSession.mixed||isSharedTables()||isIndependentTables();
 deck.classList.toggle('dual-primary-deck',!!dualSession&&!isIndependentTables());
 if(!dualSession){return}
 const m=cardMetrics||metrics();deckB.style.setProperty('--cw',m.w+'px');deckB.style.setProperty('--ch',m.h+'px');
 deck.dataset.dualSource=dualSession.mixed?'mixed':isIndependentTables()?dualSession.activePile:'A';
 applyPlayingBack(deckB,'B');
 deckB.dataset.backTone=dualBackTone('B');deckB.dataset.appearance=appearanceForPile('B');applyPhysicalCardDimensions(deckB,m,deckB.dataset.appearance);if(deckB.dataset.appearance==='worn')deckB.dataset.wearVariant=wearVariant(dualSession.piles.B[0]);else delete deckB.dataset.wearVariant;
 const move=dualSession.deckPositions?.B;
 for(const prop of ['left','top','right','bottom'])deckB.style.removeProperty(prop);
 if(move&&Number.isFinite(move.x)&&Number.isFinite(move.y)){
   const surface=$('surface'),sw=surface.offsetWidth||1,sh=surface.offsetHeight||1;
   const px=Math.max(12,Math.min(move.x*sw/100,sw-deckB.offsetWidth-12));
   const py=Math.max(12,Math.min(move.y*sh/100,sh-deckB.offsetHeight-12));
   deckB.style.left=px+'px';deckB.style.top=py+'px';
 }
 labelA.textContent=isSharedTables()?'共有 '+dualSession.piles.A.length+'枚':dualSession.mixed?'混合 '+dualSession.piles.mixed.length+'枚':isIndependentTables()?(dualSession.activePile==='B'?'B ':'A ')+state.deck.length+'枚':'A '+dualSession.piles.A.length+'枚';
 deck.classList.toggle('dual-selected',isIndependentTables()||dualSession.activePile!=='B');
 deckB.classList.toggle('dual-selected',dualSession.activePile==='B');
 deckB.classList.toggle('empty',!dualSession.piles.B.length);
 labelB.textContent='B '+dualSession.piles.B.length+'枚';
}
const deckMoveHandleB=document.createElement('button');deckMoveHandleB.type='button';
deckMoveHandleB.className='deck-move-handle';deckMoveHandleB.textContent='✥';
deckMoveHandleB.title='デッキBを移動';deckMoveHandleB.setAttribute('aria-label','デッキBを移動');
deckB.append(deckMoveHandleB);
let secondDeckMove=null;
deckMoveHandleB.addEventListener('pointerdown',e=>{
 if(!dualSession||dualSession.mixed||e.button!==0)return;
 e.preventDefault();e.stopPropagation();
 const surface=$('surface'),r=surface.getBoundingClientRect();
 secondDeckMove={pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,x:deckB.offsetLeft,y:deckB.offsetTop,
 scaleX:r.width/(surface.offsetWidth||1),scaleY:r.height/(surface.offsetHeight||1)};
 deckMoveHandleB.setPointerCapture(e.pointerId);
});
deckMoveHandleB.addEventListener('pointermove',e=>{
 if(!secondDeckMove||secondDeckMove.pointerId!==e.pointerId)return;
 e.preventDefault();e.stopPropagation();
 const surface=$('surface'),sw=surface.offsetWidth||1,sh=surface.offsetHeight||1;
 const x=Math.max(0,Math.min(sw-deckB.offsetWidth,secondDeckMove.x+(e.clientX-secondDeckMove.startX)/(secondDeckMove.scaleX||1)));
 const y=Math.max(0,Math.min(sh-deckB.offsetHeight,secondDeckMove.y+(e.clientY-secondDeckMove.startY)/(secondDeckMove.scaleY||1)));
 dualSession.deckPositions??={};dualSession.deckPositions.B={x:100*x/sw,y:100*y/sh};
 positionSecondDeck();
});
function endSecondDeckMove(e){if(!secondDeckMove||e.pointerId!==secondDeckMove.pointerId)return;e.stopPropagation();secondDeckMove=null;dualSave()}
deckMoveHandleB.addEventListener('pointerup',endSecondDeckMove);
deckMoveHandleB.addEventListener('pointercancel',endSecondDeckMove);
deckMoveHandleB.addEventListener('lostpointercapture',()=>{if(secondDeckMove){secondDeckMove=null;dualSave()}});
deckMoveHandleB.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});

/* A table is a workspace; selecting A or B changes the active stock only.
   Existing dual-session data is retained until the user explicitly clears it. */
function storedExtraWorkspace(){
 try{return !!localStorage.getItem(DUAL_SESSION_KEY)}catch(e){return false}
}
function toolLabelForTable(table){
 const id=table?.toolId||'card:'+(table?.deckId||settings.deckId);
 if(id==='empty:')return '占具なし';
 const diceNames={'dice:normal':'ダイス','dice:astro':'アストロダイス','dice:iching':'易占ダイス','dice:calendar':'暦占ダイス','dice:platonic':'プラトンダイス'};
 if(diceNames[id])return diceNames[id];
 const deckId=id.startsWith('card:')?id.slice(5):'builtin';
 if(deckId==='builtin')return 'TABULA TAROT';
 if(deckId==='simple')return 'シンプル・タロット';
 if(deckId===BUILTIN_PLAYING.id)return 'プレイングカード';
 if(deckId===BUILTIN_LENORMAND.id)return 'ルノルマン';
 return deckLibrary.find(d=>d.id===deckId)?.name||TabulaDeckBlueprint.load().find(d=>d.id===deckId)?.name||'カード';
}
function refreshWorkspaceSwitcher(){
 const hasWorkspace=!!dualSession||storedExtraWorkspace();
 const switcher=$('workspaceSwitcher'),selector=$('workspaceTable');
 if(switcher)switcher.hidden=!hasWorkspace;
 if(!selector||!hasWorkspace)return;
 let w=dualSession;
 if(!w){try{w=JSON.parse(localStorage.getItem(DUAL_SESSION_KEY))}catch(e){}}
 const sharedOrIndependent=w?.workspaceKind==='single-shared'||w?.workspaceKind==='independent';
 const choices=[new Option('メイン卓 · '+toolLabelForTable(w?.tables?.table1),'main')];
 // For ordinary additional tables, table1 *is* the main table:
 // never expose an indistinguishable duplicate native select option.
 if(!sharedOrIndependent)choices.push(new Option((w?.tables?.table1?.name||'卓Ⅰ')+' · '+toolLabelForTable(w?.tables?.table1),'table1'));
 choices.push(new Option((w?.tables?.table2?.name||'追加卓Ⅰ')+' · '+toolLabelForTable(w?.tables?.table2),'table2'));
 const current=dualSession?(sharedOrIndependent&&dualSession.activeTable==='table1'?'main':dualSession.activeTable):'main';
 const signature=choices.map(o=>o.value+':'+o.textContent).join('|');
 if(selector.dataset.choices!==signature){
  selector.replaceChildren(...choices);
  selector.dataset.choices=signature;
 }
 selector.value=current;
}
let tableAddExpanded=false;
function updateTableAddPanel(){
 const active=!!dualSession,stored=!active&&storedExtraWorkspace(),available=!active&&!stored;
 const noCards=!activeToolId().startsWith('card:'),modeSelect=$('tableAddMode');
 for(const option of modeSelect.options)option.disabled=noCards&&option.value!=='independent';
 if(noCards&&modeSelect.value!=='independent')modeSelect.value='independent';
 const mode=modeSelect.value;
 $('tableAddOpen').hidden=!available;
 $('tableAddOpen').setAttribute('aria-expanded',String(available&&tableAddExpanded));
 $('tableAddPanel').hidden=!available||!tableAddExpanded;
 document.querySelector('.table-shared-setup').hidden=mode!=='shared';
 document.querySelector('.independent-deck-setup').hidden=mode!=='independent';
 updateIndependentPool();
}
$('tableAddOpen').onclick=()=>{tableAddExpanded=!tableAddExpanded;updateTableAddPanel();};
$('tableAddMode').onchange=updateTableAddPanel;
function refreshClothIndicators(){
 const current=dualSession?.tables?.[dualSession.activeTable];
 const currentName=current?.name||(dualSession?'現在の卓':'メイン卓');
 const tone=colors[settings.color]?.[1]||'#b69a65';
 $('tableMenuCurrent').textContent=currentName+' · '+toolLabelForTable(current||{toolId:activeToolId(),deckId:settings.deckId});
 for(const id of ['tableMenuSwatch','dualClothSwatch','workspaceClothSwatch']){
  const el=$(id);if(el){el.style.backgroundColor=tone;el.title='クロス色：'+(colors[settings.color]?.[0]||'現在の色');}
 }
}
let mobileWorkspaceSettingsExpanded=false;
$('mobileWorkspaceSettingsToggle').onclick=()=>{
 mobileWorkspaceSettingsExpanded=!mobileWorkspaceSettingsExpanded;
 dualRefreshControls();
};
function dualRefreshControls(){
 const controls=$('dualControls'),bar=$('dualModeBar');
 if(!controls||!bar)return;
 const active=!!dualSession,stored=!active&&storedExtraWorkspace(),shared=isSharedTables(),independent=isIndependentTables();
 const activeDice=isDiceTool(activeToolId());
 const diceA=isDiceTool(dualSession?.tables?.table1?.toolId);
 const diceB=isDiceTool(dualSession?.tables?.table2?.toolId);
 const emptyA=dualSession?.tables?.table1?.toolId==='empty:',emptyB=dualSession?.tables?.table2?.toolId==='empty:';
 updateTableAddPanel();
 refreshClothIndicators();
 controls.hidden=!active;
 bar.hidden=!active&&!stored;
 const mobileToggle=$('mobileWorkspaceSettingsToggle');
 mobileToggle.hidden=!active;
 mobileToggle.setAttribute('aria-expanded',String(mobileWorkspaceSettingsExpanded));
 mobileToggle.firstChild.textContent=mobileWorkspaceSettingsExpanded?'卓の設定を閉じる ':'卓の設定を開く ';
 controls.classList.toggle('mobile-expanded',mobileWorkspaceSettingsExpanded);
 const compact=$('dualStoredControls');
 if(compact)compact.hidden=!stored;
 $('sharedTableClear').hidden=!shared&&!independent;
 $('dualReturnMain').hidden=!active||shared||independent;
 const add=$('sharedTableAdd');
 if(add){add.hidden=(active&&!shared)||stored;add.textContent=shared?'追加卓Ⅰに切り替える':'卓を追加（1組の山札を共有）'}
 document.body.classList.toggle('dual-enabled',active);
 if(!active){
  $('dualTableIdentity').hidden=true;
  refreshWorkspaceSwitcher();
  return;
 }
 for(const id of ['dualPile','dualAppearanceB','dualBackB']){
  const field=$(id)?.closest('label');if(field)field.hidden=shared||(independent&&id==='dualPile');
 }
 const appearanceALabel=$('dualAppearanceA').closest('label');
 const backALabel=$('dualBackA').closest('label');
 appearanceALabel.hidden=activeDice||diceA||emptyA;
 // Simple decks have a fixed back: don't offer a color picker that cannot
 // change their appearance. Keep full choices for TABULA TAROT decks.
 backALabel.hidden=activeDice||diceA||emptyA||!deckCapabilities('A').backColor;
 const backBLabel=$('dualBackB').closest('label');
 if(backBLabel&&!shared)backBLabel.hidden=activeDice||diceB||!deckCapabilities('B').backColor;
 $('dualDeckHeadingA').textContent=shared?'共有デッキ':independent?'メインデッキ':'デッキA';
 $('dualDeckHeadingB').textContent=independent?'追加デッキ':'デッキB';
 $('dualDeckFieldsA').hidden=activeDice||diceA||emptyA;
 $('dualDeckFieldsB').hidden=shared||activeDice||diceB||emptyB;
 $('dualDeckSettings').hidden=activeDice||(diceA&&(shared||diceB));
 const selected=$('dualPile');
 selected.value=dualSession.activePile;
 $('dualBackA').value=dualBackTone('A');$('dualBackB').value=dualBackTone('B');updateAppearanceControls();
 for(const option of selected.options)option.hidden=dualSession.mixed?option.value!=='mixed':option.value==='mixed';
 const tableSelect=$('dualTable');
 for(const option of tableSelect.options){
  const t=dualSession.tables[option.value];
  if(t)option.textContent=(t.name||t.id)+' · '+toolLabelForTable(t);
 }
 tableSelect.value=dualSession.activeTable;
 const current=dualSession.tables[dualSession.activeTable];
 const identity=$('dualTableIdentity');
 identity.hidden=true;
 identity.textContent=current?.name||'現在の卓';
 identity.style.borderLeftColor=colors[settings.color]?.[1]||'#b69a65';
 const nameField=$('dualTableName');
 if(nameField)nameField.value=current?.name||'';
 $('dualMix').hidden=shared||independent||dualSession.mixed;
 $('dualSeparate').hidden=shared||independent||!dualSession.mixed;
 $('dualSummary').textContent=activeDice
  ?(dualSession.tables[dualSession.activeTable]?.name||'現在の卓')+' · '+toolLabelForTable(dualSession.tables[dualSession.activeTable])+' / ダイスの設定は「Ⅱ. 使用する道具」で変更'
  :shared
 ?'共有山札 '+dualSession.piles.A.length+'枚 / メイン卓 '+dualSession.tables.table1.placed.length+'枚 / 追加卓Ⅰ '+dualSession.tables.table2.placed.length+'枚'
 :independent?'メイン卓 '+toolLabelForTable(dualSession.tables.table1)+' / 追加卓Ⅰ '+(diceB?toolLabelForTable(dualSession.tables.table2):'山札 '+dualSession.piles.B.length+'枚')
 :'山札A '+dualSession.piles.A.length+'枚 / 山札B '+dualSession.piles.B.length+'枚 / 混合 '+dualSession.piles.mixed.length+'枚 / 卓Ⅰ '+dualSession.tables.table1.placed.length+'枚 / 卓Ⅱ '+dualSession.tables.table2.placed.length+'枚';
 refreshWorkspaceSwitcher();
}
function dualSave(){
 if(!dualSession||state.cutStage)return false; // Never persist a temporarily split stock during a cut.
 try{
  dualCapture();
  if(!state.cutStage){
   TabulaMultiWorkspace.validate(dualSession);
  }
  localStorage.setItem(DUAL_SESSION_KEY,JSON.stringify(dualSession));
  dualRefreshControls();
  return true;
 }catch(e){setStatus('ダブルデッキの保存に失敗しました：'+e.message);return false}
}
// Leave the tabletop only once its active physical state is safely saved.
function installEntranceNavigation(){
 const link=$('tabulaEntranceLink');if(!link)return;
 link.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(shuffleBusy||openingBusy||dualDealBusy||spreadDealPreparing||autoDealBusy||spreadWorkbench||state.cutStage||document.getElementById('physicalCutOverlay')){
   setStatus('操作が完了してから入口へ戻ってください。');return;
  }
  if(!saveLocal()){setStatus('卓の状態を保存できなかったため、入口への移動を中止しました。');return}
  window.location.assign(link.href);
 });
}
installEntranceNavigation();
function dualBusy(){
 if(shuffleBusy||openingBusy||dualDealBusy||spreadDealPreparing||autoDealBusy||spreadWorkbench||state.cutStage){setStatus('操作完了後に卓・山札を切り替えてください。');return true}
 return false;
}
function dualSwitchPile(id){
 if(!dualSession||dualBusy()||id===dualSession.activePile)return;
 if(isIndependentTables()){setStatus('独立デッキは卓の切り替えで選択してください。');dualRefreshControls();return;}
 dualSave();
 try{const next=TabulaMultiWorkspace.selectPile(dualSession,id);dualSession=next;}
 catch(e){setStatus(e.message);dualRefreshControls();return}
 dualRestoreView();dualSave();setStatus('操作する山札を '+(id==='mixed'?'混合':'デッキ'+id)+' に変更しました。');
}
function dualSwitchTable(id){
 if(!dualSession||dualBusy()||id===dualSession.activeTable)return;
 if(isDiceTool(activeToolId())&&window.TabulaDiceTable?.busy?.()){setStatus('ダイスの投擲・混合が終わってから卓を切り替えてください。');return}
 if(isDiceTool(activeToolId())){
  const engine=window.TabulaDiceTable;
  // During asynchronous initialization the saved table is authoritative.
  if(engine?.isReady()&&engine.getMode()===activeToolId().slice(5)&&window.TabulaDiceWorkspace?.isContextReady?.()){
   if(window.TabulaTableTools.saveDice(engine.snapshot())!==true){dualRefreshControls();return}
  }
 }
 if(!dualSave()){dualRefreshControls();return}
 const previous=dualClone(dualSession);
 try{dualSession=TabulaMultiWorkspace.selectTable(dualSession,id);
  if(isIndependentTables())dualSession.activePile=id==='table2'?'B':'A';}
 catch(e){setStatus(e.message);dualRefreshControls();return}
 dualRestoreView();
 if(!dualSave()){dualSession=previous;dualRestoreView();notifyTool();setStatus('卓の切り替えを保存できなかったため、元の卓に戻しました。');return}
 notifyTool();setStatus((id==='table1'?'メイン卓':'追加卓Ⅰ')+'へ切り替えました。');
}
function dualMixOrSeparate(separate){
 if(!dualSession||dualBusy())return;
 dualSave();
 if(Object.values(dualSession.tables).some(t=>(t.removed||[]).length)){setStatus('除外カードを回収してから混合・分離してください。');return}
 try{dualSession=separate?TabulaMultiWorkspace.separate(dualSession):TabulaMultiWorkspace.mix(dualSession);if(!separate)dualSession.piles.mixed=randomize(dualSession.piles.mixed)}
 catch(e){setStatus(e.message);return}
 for(const t of Object.values(dualSession.tables))t.dealCheckpoint=null;
 dualRestoreView();dualSave();
 setStatus(separate?'山札を元のA・Bに分離しました。卓上のカードは残ります。':'AとBを混ぜて一組の山札にしました。');
}
function dualCollect(){
 if(!dualSession||dualBusy())return false;
 dualSave();
 const candidate=dualClone(dualSession);
 const t=candidate.tables[candidate.activeTable];
 for(const c of [...t.placed,...(t.removed||[]),...(t.tablePiles||[]).flatMap(p=>p.cards)]){
  const destination=candidate.mixed?'mixed':c.sourceDeck;
  if(!['A','B','mixed'].includes(destination)||!Array.isArray(candidate.piles[destination])){
   setStatus('所属不明のカードがあるため回収できません。');return false;
  }
  candidate.piles[destination].unshift({instanceId:c.instanceId,id:c.id,sourceDeck:c.sourceDeck,reversed:!!c.reversed});
 }
 t.placed=[];t.removed=[];t.tablePiles=[];t.dealCheckpoint=null;t.spreadDealProgress=null;t.waiteFacing=null;t.selected=null;t.completionShown=false;
 try{TabulaMultiWorkspace.validate(candidate)}
 catch(e){setStatus('カードの整合性を確認できず、回収を中止しました：'+e.message);return false}
 dualSession=candidate;
 dualRestoreView();dualSave();
 setStatus('カードを各山札へ回収しました。');return true;
}
function dualToggle(){
 if(!canEnterLegacyTable()||dualBusy())return;
 if(dualSession){
  if(isSharedTables()||isIndependentTables()){
   dualSwitchTable('table1');
   setStatus(isIndependentTables()?'メイン卓に戻りました。':'メイン卓に戻りました。');
   return;
  }
  dualSave();dualSession=null;
  const old=dualSingleBackup;dualSingleBackup=null;
  if(old){state=old.state;settings=old.settings;setCardSize(old.zoom,false)}
  sync();render();dualRefreshControls();notifyTool();
  setStatus('一組モードに戻りました（二組の状態は保存済み）。');
  return;
 }
 dualSingleBackup={state:dualClone(state),settings:dualClone(settings),zoom};
 try{
  const raw=localStorage.getItem(DUAL_SESSION_KEY);
  if(!raw)throw Error('保存済みの追加卓がありません。');
  dualSession=JSON.parse(raw);
  dualSession.backColors={...DUAL_BACK_DEFAULTS,...(dualSession.backColors||{})};
  dualSession.appearances={A:'standard',B:'standard',...(dualSession.appearances||{})};
  TabulaMultiWorkspace.validate(dualSession);
  dualRestoreView();dualSave();notifyTool();
  setStatus('ダブルデッキモードを開始しました。');
 }catch(e){dualSession=null;dualSingleBackup=null;setStatus('ダブルデッキの開始に失敗しました：'+e.message)}
}
$('deckAppearance').onchange=e=>{
 if(dualSession)return;
 settings.deckAppearance=allowedAppearance(e.target.value);
 render();saveLocal();setStatus('カード外観を「'+APPEARANCE_LABELS[settings.deckAppearance]+'」に変更しました。');
};
for(const [id,source] of Object.entries({dualAppearanceA:'A',dualAppearanceB:'B'})){
 const select=$(id);select.replaceChildren(...APPEARANCES.map(a=>new Option(APPEARANCE_LABELS[a],a)));
 select.onchange=e=>{
  if(!dualSession)return;
  dualSession.appearances??={A:'standard',B:'standard'};
  dualSession.appearances[source]=allowedAppearance(e.target.value,source);
  render();dualSave();setStatus('デッキ'+source+'の外観を「'+APPEARANCE_LABELS[dualSession.appearances[source]]+'」に変更しました。');
 };
}
for(const [id,tone] of Object.entries({dualBackA:'A',dualBackB:'B'})){
 const select=$(id);
 select.replaceChildren(...Object.keys(TABULA_BACK_PALETTE).map(key=>new Option(BACK_COLOR_LABELS[key],key)));
 select.onchange=e=>{if(!dualSession)return;dualSession.backColors[tone]=e.target.value;render();dualSave();setStatus('デッキ'+tone+'の裏面色を変更しました。')};
}
$('sharedTableAdd').onclick=beginSharedTable;
$('independentTableAdd').onclick=beginIndependentTable;
independentDeckChoices();
$('dualReturnMain').onclick=()=>{if(dualSession&&!isSharedTables()&&!isIndependentTables())dualToggle();};
$('dualResume').onclick=()=>{if(!dualSession)dualToggle()};
$('sharedTableClear').onclick=()=>$('dualClear').click();
$('dualClear').onclick=()=>{
 if(dualBusy())return;
 if(isDiceTool(activeToolId())&&window.TabulaDiceTable?.busy?.()){setStatus('ダイスの投擲・混合が終了してから追加卓を片付けてください。');return}
 if(!dualSession&&!storedExtraWorkspace()){dualRefreshControls();return}
 if(!confirm(isSharedTables()?'追加卓を片付け、追加卓にあるカードを共有山札に戻しますか？ メイン卓の配札と保存済みの占い記録は残ります。':isIndependentTables()?'追加卓の独立デッキと配札を片付けますか？ メイン卓の山札・配札と占い記録は残ります。':'追加卓Ⅰ・Ⅱの配札とデッキA・Bの保存状態をすべて片付けますか？ メイン卓と保存済みの占い記録は維持します。'))return;
 if(dualSession&&!dualSave())return;
 const returnToMain=isSharedTables()||isIndependentTables();
 let nextState=state,nextSettings=settings,nextZoom=zoom;
 if(returnToMain){
  const main=dualSession.tables.table1,extra=dualSession.tables.table2;
  const strip=c=>{const {instanceId,sourceDeck,...rest}=c;return rest};
  const returned=isSharedTables()
   ?[...extra.placed,...(extra.removed||[]),...(extra.tablePiles||[]).flatMap(pile=>pile.cards)]
   :[];
  nextState={
   deck:[...dualSession.piles.A.map(strip),...returned.map(c=>strip(TabulaPhysicalIdentity.preserveCard(c)))],
   placed:main.placed.map(strip),removed:(main.removed||[]).map(strip),
   tablePiles:(main.tablePiles||[]).map(pile=>({...pile,cards:pile.cards.map(strip)})),
   cutStage:null,selected:main.selected??null,completionShown:!!main.completionShown,dealCheckpoint:null,
   spreadDealProgress:dualClone(main.spreadDealProgress||null),waiteFacing:main.waiteFacing||null
  };
  nextSettings=dualClone(main.savedSettings||dualSingleBackup?.settings||settings);
  nextSettings.spread=main.spread||nextSettings.spread;
  if(isIndependentTables()){nextSettings.deckId=main.deckId||'builtin';nextSettings.pool=main.pool||'all';}
  if(nextSettings.deckId===BUILTIN_PLAYING.id)nextSettings.playingBackColor=dualBackTone('A');
  nextSettings.color=main.color??nextSettings.color;
  Object.assign(nextSettings,TabulaClothFigures.normalize(main.clothFigure,main.clothFigureSize));
  nextSettings.altar=typeof main.altar==='boolean'?main.altar:nextSettings.altar;
  if(Array.isArray(main.candles))nextSettings.candles=dualClone(main.candles);
  nextZoom=validCardSize(main.cardSize)?main.cardSize:spreadCardSize(nextSettings.spread);
 }else if(dualSession&&dualSingleBackup){
  nextState=dualSingleBackup.state;nextSettings=dualSingleBackup.settings;nextZoom=dualSingleBackup.zoom;
 }
 // Persist the main reading before dropping the saved additional workspace.
 const previousLivePresent=liveCardPresent;
 if(returnToMain&&isIndependentTables())liveCardPresent=(dualSession.tables.table1.toolId||'card:').startsWith('card:');
 try{
  saveStandaloneWorkspace({...nextSettings,cardSize:nextZoom},nextState);
  localStorage.removeItem(DUAL_SESSION_KEY);
 }catch(e){liveCardPresent=previousLivePresent;setStatus('追加卓を片付けられませんでした：'+e.message);return}
 state=nextState;settings=nextSettings;setCardSize(nextZoom,false);
 if(returnToMain){
  const main=dualSession.tables.table1;
  mainToolState={id:main.toolId||'card:'+settings.deckId,dice:main.diceSnapshot||null};storeMainTool();
 }
 dualSession=null;dualSingleBackup=null;
 sync();render();dualRefreshControls();notifyTool();
 setStatus('追加卓を片付けました。');
};
$('workspaceTable').onchange=e=>{
 const target=e.target.value;
 if(target==='main'){
  if(isSharedTables()||isIndependentTables())dualSwitchTable('table1');
  else if(dualSession)dualToggle();
  else dualRefreshControls();
 }else if(target==='table1'||target==='table2'){
  if(!dualSession)dualToggle();
  if(dualSession)dualSwitchTable(target);
 }
 dualRefreshControls();
};
$('dualPile').onchange=e=>dualSwitchPile(e.target.value);
$('dualTable').onchange=e=>dualSwitchTable(e.target.value);
$('dualTableName').onchange=e=>{
 if(!dualSession)return;
 const t=dualSession.tables[dualSession.activeTable];
 const name=e.target.value.trim().slice(0,30);
 t.name=name||(t.id==='table1'?'卓Ⅰ':'卓Ⅱ');
 dualSave();
};
$('dualMix').onclick=()=>dualMixOrSeparate(false);
$('dualSeparate').onclick=()=>dualMixOrSeparate(true);
dualRefreshControls();

// Read-only bridge for print exports: use the current workspace and the same
// label resolution as TABULA's visible tabletop, without parsing card artwork.
globalThis.TabulaPlacementPrintData=()=>({
 cards:state.placed.map(item=>({
  ...item,
  label:physicalCardName(item,{table:true})
 }))
});
installTableActionSettings();
function positionDualDock(){
 const bar=$('dualModeBar'),toolbar=document.querySelector('.main>.toolbar'),stageShell=document.querySelector('.main>.stage-shell');
 if(!bar||!toolbar||!stageShell)return;
 if(!mobileCameraEnabled()&&window.innerWidth>780){
  if(bar.parentNode!==toolbar)toolbar.append(bar);
 }else{
  if(bar.parentNode!==stageShell.parentNode||bar.nextElementSibling!==stageShell)stageShell.before(bar);
 }
}
positionDualDock();
window.addEventListener('resize',positionDualDock);
installPhysicalCardPicker();
loadSnapshots();syncRecipes();applyVisuals();loadSpreadLibrary();installTableCamera();installDesktopTableViews();installTableToolLayout();installTablePresentation();
TabulaClothFigures.bind((id,percent)=>{
 if(isDiceTool(activeToolId())){selectCasting(id,percent);return;}
 const figure=TabulaClothFigures.normalize(id,percent);
 if(spreadWorkbench){spreadWorkbench.figureDraft=figure;$('spreadIncludeFigure').checked=true;renderActiveClothFigure();return;}
 if(spreadLibrary.find(v=>v.id===settings.spread)?.figure)settings.spreadFigureOverride={id:settings.spread,figure};
 else Object.assign(settings,figure);
 renderActiveClothFigure();
 saveLocal();
});
let initial=null;try{initial=localStorage.getItem(KEY)}catch(e){workspaceRestoreFailed=true;setStatus('保存領域を読み込めませんでした。')}
if(initial){restoreLocal()}else if(workspaceRestoreFailed){sync();render()}else{applyToolAltarVisibility(activeToolId());if(new URLSearchParams(location.search).get('cloth')==='velour')settings.clothFigure='circle';resetFramesForSpread();setCardSize(spreadCardSize(settings.spread));sync();initialize()}
try{
 const raw=localStorage.getItem(DUAL_SESSION_KEY);
 if(raw){
  const saved=JSON.parse(raw);
  const restoreDouble=localStorage.getItem(DUAL_RESTORE_ONCE_KEY)==='1';
  if(saved.workspaceKind==='single-shared'||saved.workspaceKind==='independent'||restoreDouble){
   if(!validBackupMultiWorkspace(saved,settings,TabulaDeckBlueprint.load()))throw Error('追加卓のデッキまたは札構成を確認してください。');
   if(restoreDouble&&saved.workspaceKind===undefined)dualSingleBackup={state:dualClone(state),settings:dualClone(settings),zoom};
   dualSingleBackup??={state:dualClone(state),settings:dualClone(settings),zoom};
   dualSession=saved;
   dualSession.appearances={A:'standard',B:'standard',...(saved.appearances||{})};
   dualSession.backColors={...DUAL_BACK_DEFAULTS,...(saved.backColors||{})};
   dualRestoreView();
   if(restoreDouble){try{localStorage.removeItem(DUAL_RESTORE_ONCE_KEY)}catch(e){console.warn('復元マーカーを解除できませんでした',e)}}
  }
 }
}catch(e){
 const previous=dualSingleBackup;
 dualSession=null;dualSingleBackup=null;
 if(previous){state=previous.state;settings=previous.settings;setCardSize(previous.zoom,false);sync();render()}
 setStatus('共有卓の復元に失敗しました：'+e.message)
}
if(initial&&!workspaceRestoreFailed&&!storedExtraWorkspace())restoreEmptyStandaloneStock();
dualRefreshControls();
// Restore passive layer visibility before the presentation adapters start.
syncSharedSurface();
document.documentElement.setAttribute('data-table-core-ready','');
})();
