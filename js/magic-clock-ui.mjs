import {lunarPhase,moonSVG,lunarEvents,lunarIngresses,mansionIngresses,sunLongitude} from './lunar-phase.mjs?v=7';
import {sphereState,renderCelestialSphere,SPHERE_BODIES,sphereAspects,DIGNITY_REFERENCE,oppositeSign,EGYPTIAN_TERMS,CHALDEAN_FACES,TRIPLICITY_SYSTEMS,solarSect} from './celestial-sphere.mjs?v=8';
import {MANSIONS,MANSION_DETAILS} from './lunar-mansions.mjs?v=2';
import {planetaryClock,ORDER} from './planetary-clock.mjs';
import {PRIVATE_KEY,PRIVATE_COLORS,REPEAT_LABEL,normalizePrivateDay,encodePrivateDays,decodePrivateDays,mergePrivateDays,privateDaysForYear} from './private-days.mjs?v=1';
import {specialDaysForYear} from './special-days.mjs?v=12';
const names=['土星','木星','火星','太陽','金星','水星','月'];
// Seven traditional planetary glyphs: same optical box, stroke, and center.
const glyphs=[
 '<path d="M9 3v19M4 10h11M9 18c3-7 14-9 14-1 0 4-5 7-5 10 0 2 2 3 5 2"/>',
 '<path d="M5 7c9-8 15 2 8 8l-8 8h22M22 5v24"/>',
 '<circle cx="12" cy="20" r="8"/><path d="m18 14 10-10M20 4h8v8"/>',
 '<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="1.7" fill="currentColor" stroke="none"/>',
 '<circle cx="16" cy="11" r="8"/><path d="M16 19v11M11 25h10"/>',
 '<circle cx="16" cy="14" r="7"/><path d="M8 2c0 7 16 7 16 0M16 21v9M11 26h10"/>',
 '<path d="M9 4C20 1 28 9 28 16S20 31 9 28C20 22 20 10 9 4Z"/>'
];
const symbol=i=>'<svg class="mc-planet-symbol" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">'+glyphs[i]+'</svg>';
// Twelve traditional zodiac glyphs use the same optical box as the seven planets.
const zodiacNames=['白羊宮','金牛宮','双児宮','巨蟹宮','獅子宮','処女宮','天秤宮','天蠍宮','人馬宮','磨羯宮','宝瓶宮','双魚宮'];
const zodiacGlyphs=[
 '<path d="M16 29V12C16 1 3 1 3 10c0 4 3 6 7 7M16 12C16 1 29 1 29 10c0 4-3 6-7 7"/>',
 '<circle cx="16" cy="20" r="9"/><path d="M5 3c0 11 22 11 22 0"/>',
 '<path d="M5 4c6 4 16 4 22 0M5 28c6-4 16-4 22 0M11 6v20M21 6v20"/>',
 '<circle cx="9" cy="12" r="5"/><circle cx="23" cy="20" r="5"/><path d="M4 12C4 4 17 3 26 7M28 20c0 8-13 9-22 5"/>',
 '<circle cx="9" cy="19" r="5"/><path d="M13 16C8 2 25 0 25 11c0 7-7 12-4 17 2 3 6 0 8-3"/>',
 '<path d="M4 5v23M4 10c3-8 10-8 10 0v18M14 10c3-8 10-8 10 0v8c0 7-4 12-9 12M24 16c10-7 11 7-8 13"/>',
 '<path d="M3 21h9a7 7 0 1 1 8 0h9M3 28h26"/>',
 '<path d="M4 5v23M4 10c3-8 10-8 10 0v18M14 10c3-8 10-8 10 0v13c0 4 1 5 6 5M26 24l4 4-4 3"/>',
 '<path d="M5 27 27 5M17 5h10v10M9 14l9 9"/>',
 '<path d="M3 5c5 0 7 4 7 9v14M10 11c5-10 13-9 13-1 0 5-9 11-6 16 3 6 13 3 13-3 0-5-6-7-10-4"/>',
 '<path d="m3 13 5-5 5 5 5-5 5 5 6-5M3 25l5-5 5 5 5-5 5 5 6-5"/>',
 '<path d="M5 3c12 8 12 18 0 26M27 3c-12 8-12 18 0 26M5 16h22"/>'
];
const zodiacSymbol=i=>'<svg class="mc-zodiac-symbol" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">'+zodiacGlyphs[i]+'</svg>';
function zodiacLine(z){
 const degree=Math.min(29.9,Math.round(z.degree*10)/10).toFixed(1);
 return '<div class="mc-zodiac-line" title="地心黄経・春分点を起点とする十二宮（トロピカル）">'+zodiacSymbol(z.index)+'<span>'+zodiacNames[z.index]+' '+degree+'°</span></div>';
}
const key='tabula.magicClock.location';
let locationData=null;
try{locationData=JSON.parse(localStorage.getItem(key));}catch{}
const root=document.querySelector('[data-magic-clock]');
if(root){
 root.innerHTML='<button type="button" class="magic-clock-face" aria-label="魔術時計の詳細"><span class="mc-day"></span><span class="mc-hour"></span><span class="mc-moon"></span><span class="mc-track"><i></i></span><span class="mc-today-special" hidden></span></button><dialog class="mc-dialog"><form method="dialog"><button class="mc-close">閉じる</button></form><header class="mc-heading"><small>TABULA SORTIUM</small><h2>HOROLOGIUM MAGICUM</h2><p>魔術時計</p></header><nav class="mc-tabs" aria-label="時間の機能"><button type="button" data-tab="clock" aria-pressed="true">魔術時計</button><button type="button" data-tab="calendar" aria-pressed="false">魔術暦</button><button type="button" data-tab="sphere" aria-pressed="false">天球図</button></nav><div class="mc-live"><div class="mc-date-controls mc-clock-controls"><label>日付 <input type="date" class="mc-clock-date"></label><button type="button" class="mc-clock-now" aria-pressed="true">現在</button></div><button type="button" class="mc-clock-special" hidden></button><section class="mc-now"></section><div class="mc-details"></div></div><section class="mc-calendar" hidden><div class="mc-month-nav"><button type="button" data-month="-1" aria-label="前月">‹</button><strong class="mc-month-title"></strong><button type="button" data-month="1" aria-label="翌月">›</button></div><div class="mc-month-grid"></div><div class="mc-special-legend" role="group" aria-label="特別日の表示分類"></div><p class="mc-lunar-note mc-calendar-grid-note">月の図は正午の近似表示。十二宮記号は月がその宮に入る日を示します。<br>時刻は端末の時間帯で表示。</p><div class="mc-date-controls mc-calendar-date-controls"><label>日付 <input type="date" class="mc-date"></label><button type="button" class="mc-today">今日</button><button type="button" class="mc-calendar-hours" aria-label="選択日の惑星時間を見る">惑星時間を見る</button></div><section class="mc-special-section"><h3>DIES INSIGNES <span>特別日</span></h3><details class="mc-sabbat-wheel"><summary>一年の車輪 — WHEEL OF THE YEAR</summary><div class="mc-sabbat-controls"><label>サバトの日付 <select class="mc-sabbat-mode"><option value="customary">慣用日方式</option><option value="solar">太陽黄経方式</option></select></label></div><div class="mc-sabbat-chart"></div><div class="mc-sabbat-next"></div><p class="mc-special-note">北半球の現代魔女宗の八つのサバト。慣用日には伝統による差があり、黄経方式は45°ごとの太陽黄経通過を基準とします。</p></details><details class="mc-esbat"><summary>ESBATS — 月の祭儀</summary><div class="mc-sabbat-controls"><label>エスバトの表示 <select class="mc-esbat-mode"><option value="both">新月・満月</option><option value="full">満月のみ</option><option value="new">新月のみ</option><option value="off">非表示</option></select></label></div><div class="mc-esbat-next"></div><dl class="mc-esbat-phases"><div><dt>新月</dt><dd>静思・新たな周期</dd></div><div><dt>満ちゆく月</dt><dd>成長・増大</dd></div><div><dt>満月</dt><dd>充足・月の女神を讃える祭儀</dd></div><div><dt>欠けゆく月</dt><dd>減少・追放・解放</dd></div></dl><p class="mc-special-note">エスバトは満月を中心とする月の祭儀で、新月などにも行う伝統があります。表示は月相が成立する暦日・近似時刻であり、儀式の日時や月相の象徴は伝統によって異なります。</p></details><details class="mc-private-days"><summary>DIES PRIVATI — 独自の特別日</summary><div class="mc-private-toolbar"><button type="button" class="mc-private-new">＋ 新規登録</button><button type="button" class="mc-private-export">書き出し</button><button type="button" class="mc-private-import">読み込み</button><input type="file" class="mc-private-file" accept=".json,application/json" hidden></div><form class="mc-private-form" hidden><label>名称 <input name="name" maxlength="100" required></label><label>日付 <input name="date" type="date" min="1900-01-01" max="2100-12-31" required></label><label>繰り返し <select name="repeat"><option value="once">一度限り</option><option value="yearly">毎年</option><option value="monthly">毎月</option></select></label><label>分類（任意） <input name="kind" maxlength="60"></label><label>表示色 <select name="color"><option value="blue">青</option><option value="gold">金</option><option value="green">緑</option><option value="red">赤</option><option value="violet">紫</option><option value="white">白</option></select></label><label>解説 <textarea name="description" maxlength="2000" rows="3"></textarea></label><label>備考 <textarea name="notes" maxlength="2000" rows="2"></textarea></label><div class="mc-private-toolbar"><button type="submit" class="mc-private-save">保存</button><button type="button" class="mc-private-cancel">キャンセル</button></div></form><div class="mc-private-list"></div><p class="mc-private-message" role="status"></p><p class="mc-special-note">繰り返しは暦日に基づき、該当日が存在しない月・年は表示しません。登録内容はこのブラウザ内に保存されます。専用の書き出しで保管できます。</p></details><div class="mc-special-selected"></div><div class="mc-special-list"></div><details class="mc-special-year"><summary>年間の特別日一覧</summary><div class="mc-special-year-list"></div></details><details class="mc-special-sources"><summary>計算について・出典</summary><p class="mc-special-note">太陽黄経・惑星の留は近似計算。日食・月食は2026～2030年（世界時）の公表値を収録。日付の境界付近では公式暦と異なる場合があります。日本の暦行事は日本の暦日。宗教的祝祭は西方教会のグレゴリオ暦の通例の日付を採用し、教派・地域・年ごとの振替は反映しません。民間伝承の記述は地域を限定した資料に基づきます。<br><a href="https://eco.mtk.nao.ac.jp/koyomi/faq/24sekki.html" target="_blank" rel="noopener noreferrer">二十四節気・雑節：国立天文台</a> ／ <a href="https://www.jinjahoncho.or.jp/omatsuri/ooharae/" target="_blank" rel="noopener noreferrer">大祓：神社本庁</a></p></details></section><div class="mc-lunar-date"></div></section><section class="mc-sphere" hidden><div class="mc-aspect-controls"><button type="button" class="mc-aspect-toggle" aria-pressed="true">アスペクト線：表示</button><label>オーブ <select class="mc-aspect-orb"><option value="3">3°</option><option value="5" selected>5°</option><option value="8">8°</option></select></label></div><div class="mc-sphere-chart"></div><p class="mc-sphere-mansion-caption"></p><div class="mc-sphere-controls"><label>日時 <input type="datetime-local" class="mc-sphere-time" min="1900-01-01T00:00" max="2100-12-31T23:59"></label><button type="button" class="mc-sphere-now" aria-pressed="true">現在</button></div><div class="mc-sphere-steps"><button type="button" data-sphere-step="-1440">−1日</button><button type="button" data-sphere-step="-60">−1時間</button><button type="button" data-sphere-step="60">＋1時間</button><button type="button" data-sphere-step="1440">＋1日</button></div><section class="mc-aspect-section"><h3>ASPECTUS <span>惑星間のアスペクト</span></h3><div class="mc-aspect-list"></div><p class="mc-aspect-note">黄経差による五種の角度（合 0°・六分 60°・四分 90°・三分 120°・衝 180°）。オーブは完全な角度からの許容差（TABULAの表示設定）。弦は同じ半径へ投影しています。接近・分離は完全角度への差が縮むか広がるかで判定。差0.01°以内は「ほぼ完全」、相対速度の絶対値0.01°/日以下は判定保留。</p></section><section class="mc-planet-section"><h3>DIGNITATES <span>惑星の位置と品位</span></h3><div class="mc-triplicity-controls"><label>トリプリシティ <select class="mc-triplicity-system"><option value="lilly">リリー式</option><option value="dorotheus">ドロテウス式</option></select></label><p class="mc-sect-status"></p><button type="button" class="mc-sect-location">観測地点の設定</button></div><div class="mc-sphere-readout"></div><p class="mc-dignity-note">金の外輪：本来の座・高揚／赤の破線：障害・転落。外輪は基本4区分のみ。トリプリシティ・ターム・フェイスを含む品位は一覧に併記します。</p><details class="mc-dignity-reference"><summary>惑星の品位 対応表</summary><p class="mc-dignity-note">伝統的な七惑星の黄道十二宮における基本的な品位と減力。この表は基本4区分です。度数による品位は下の対応表を参照してください。</p><div class="mc-dignity-reference-list"></div><p class="mc-dignity-note"><a href="https://lib.wildla.in/books/Christian%20Astrology%201-2%20by%20William%20Lilly.pdf#page=126" target="_blank" rel="noopener noreferrer">出典：William Lilly, Christian Astrology, Book I（品位表）</a></p></details><details class="mc-dignity-reference"><summary>ターム・フェイス 対応表</summary><p class="mc-dignity-note">タームはエジプト式、フェイスはカルデア順。範囲は開始度数を含み、終了度数を含みません。</p><div class="mc-degree-reference-list"></div><p class="mc-dignity-note"><a href="https://penelope.uchicago.edu/thayer/e/roman/texts/ptolemy/tetrabiblos/1b%2A.html" target="_blank" rel="noopener noreferrer">ターム出典：Ptolemy, Tetrabiblos I（Robbins訳 p.97）</a><br><a href="https://lib.wildla.in/books/Christian%20Astrology%201-2%20by%20William%20Lilly.pdf#page=128" target="_blank" rel="noopener noreferrer">フェイス出典：Lilly, Christian Astrology I</a></p></details><details class="mc-dignity-reference"><summary>トリプリシティ 対応表</summary><div class="mc-triplicity-reference-list"></div><p class="mc-dignity-note">昼夜は魔術時計と同じ日の出・日の入りで近似判定します。ドロテウス式では昼夜の主・第二支配星が交替し、参与支配星は共通です。主支配星だけを品位欄に加え、第二・参与は別記します（基本の四元素表。処女宮の水星への付記等は未実装）。<br><a href="https://www.skyscript.co.uk/triplicities.html" target="_blank" rel="noopener noreferrer">出典・比較：Dorotheus, Carmen Astrologicum I.1／William Lilly, Christian Astrology I</a></p></details></section><p class="mc-sphere-note">地心黄経・トロピカル方式・近似計算<br>外環：十二宮／内環：二十八宿／右端：春分点（0°）<br>内側から月・水星・金星・太陽・火星・木星・土星。半径は模式的な配置です。<br>R：逆行、S：留付近（黄経の日変化が±0.01°/日以内）。速度・接近分離は近似値。<br>日時選択範囲：1900〜2100年（端末時間）</p></section><details class="mc-mansion-reference"><summary>月の二十八宿 一覧</summary><p class="mc-mansion-source">アグリッパ『隠秘哲学』1533年ラテン語版、第2巻第33章（宿の効能）・第46章（護符の図像）。1651年英訳との主な異読を併記しています。春分点起点の等分方式で、恒星基準の宿や東アジアの二十八宿とは異なります。</p><ol class="mc-mansion-list"></ol><details class="mc-mansion-sources"><summary>資料について・出典</summary><p>両章の記述は必ずしも同じ目的を示しません。素材・薫香は歴史資料として掲載し、有毒な物質や同定に諸説あるものも含みます。本文の異読は網羅的な校訂ではありません。</p><p>開始位置は正確な28等分から秒単位に丸めた値です。1533年本文の第2宿開始位置は12°51′22″と記されますが、等分値は12°51′26″です。</p><p class="mc-mansion-source"><a href="https://theemeraldtablet.com/books/agrippa-de-occulta-philosophia-1533/book-2-chapter-33/" target="_blank" rel="noopener noreferrer">1533年版 II.33</a> · <a href="https://theemeraldtablet.com/books/agrippa-de-occulta-philosophia-1533/book-2-chapter-46/" target="_blank" rel="noopener noreferrer">1533年版 II.46</a><br><a href="https://theemeraldtablet.com/books/agrippa-occult-philosophy-1651/book-2-chapter-33/" target="_blank" rel="noopener noreferrer">1651年英訳 II.33</a> · <a href="https://theemeraldtablet.com/books/agrippa-occult-philosophy-1651/book-2-chapter-46/" target="_blank" rel="noopener noreferrer">1651年英訳 II.46</a></p></details></details><details class="mc-settings"><summary>観測地点の設定</summary><form class="mc-location"><label>緯度 <input name="lat" type="number" min="-90" max="90" step="any" required></label><label>経度（東経＋） <input name="lon" type="number" min="-180" max="180" step="any" required></label><button>設定</button><button type="button" class="mc-geo">現在地を使用</button></form><p class="mc-message"></p></details></dialog>';
 const q=s=>root.querySelector(s),dialog=q('dialog'),form=q('.mc-location');
 const phaseName={0:'新月',90:'上弦',180:'満月',270:'下弦'};
 const civilDate=t=>new Date(t).toLocaleDateString('sv-SE');
 const phaseTime=t=>new Date(t).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const eventLabel=e=>phaseName[e.angle]+' '+phaseTime(e.time);
 let monthEvents=[],monthIngresses=[],monthKey='';
 let specialYear=null,specialRows=[],sabbatMode='customary',esbatMode='both';
 try{if(localStorage.getItem('tabula.magicClock.sabbatMode')==='solar')sabbatMode='solar';}catch{}
 try{const saved=localStorage.getItem('tabula.magicClock.esbatMode');if(['both','full','new','off'].includes(saved))esbatMode=saved;}catch{}
 q('.mc-esbat-mode').value=esbatMode;
 q('.mc-esbat-mode').onchange=()=>{esbatMode=q('.mc-esbat-mode').value;try{localStorage.setItem('tabula.magicClock.esbatMode',esbatMode);}catch{}renderCalendar();};
 q('.mc-sabbat-mode').value=sabbatMode;
 q('.mc-sabbat-mode').onchange=()=>{sabbatMode=q('.mc-sabbat-mode').value;try{localStorage.setItem('tabula.magicClock.sabbatMode',sabbatMode);}catch{}specialYear=null;renderCalendar();};
 function specialForYear(y){if(specialYear!==y){specialYear=y;specialRows=specialDaysForYear(y,undefined,sabbatMode);}return specialRows;}
 const categories={astronomy:'天文',calendar:'暦',religion:'宗教',deity:'神々',sabbat:'魔女',folklore:'民俗',private:'独自'};
 const activeCategories=new Set(Object.keys(categories));
 const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const categoryLabel=e=>e.category==='esbat'?'エスバト':e.category==='sabbat'?'サバト':categories[e.category]||e.category;
 const specialMark=(category,color)=>'<span class="mc-special-mark" data-category="'+category+'"'+(category==='private'&&PRIVATE_COLORS.includes(color)?' data-color="'+color+'"':'')+' aria-hidden="true"></span>';
 q('.mc-special-legend').innerHTML=Object.entries(categories).map(([key,label])=>'<button type="button" data-special-category="'+key+'" aria-pressed="true">'+specialMark(key)+(key==='sabbat'?specialMark('esbat'):'')+label+'</button>').join('');
 q('.mc-special-legend').addEventListener('click',e=>{const b=e.target.closest('[data-special-category]');if(!b)return;const key=b.dataset.specialCategory;if(activeCategories.has(key))activeCategories.delete(key);else activeCategories.add(key);b.setAttribute('aria-pressed',String(activeCategories.has(key)));renderCalendar();});
 const esbatAllowed=e=>e.category!=='esbat'||esbatMode==='both'||(esbatMode==='full'&&e.angle===180)||(esbatMode==='new'&&e.angle===0);
 let privateRows=[],privateYear=null,privateOccurrences=[],privateEditId=null,privateReadError=false;
 const privateForm=q('.mc-private-form'),privateMessage=q('.mc-private-message');
 try{const raw=localStorage.getItem(PRIVATE_KEY);if(raw)privateRows=decodePrivateDays(raw);}catch{privateReadError=true;privateMessage.textContent='保存済みデータを読み込めません。上書き防止のため変更できません。';}
 function privateOccurrencesFor(y){if(privateYear!==y){privateYear=y;privateOccurrences=privateDaysForYear(privateRows,y);}return privateOccurrences;}
 function renderPrivateLibrary(){
  q('.mc-private-list').innerHTML=privateRows.length?privateRows.map(e=>'<div class="mc-private-entry">'+specialMark('private',e.color)+'<div><strong>'+safe(e.name)+'</strong><small>'+e.date+' · '+REPEAT_LABEL[e.repeat]+(e.kind?' · '+safe(e.kind):'')+'</small></div><button type="button" data-private-edit="'+safe(e.id)+'">編集</button><button type="button" data-private-remove="'+safe(e.id)+'">削除</button></div>').join(''):'<p class="mc-special-empty">登録された特別日はありません。</p>';
 }
 function savePrivateRows(rows){
  if(privateReadError)throw Error('保存データを読み込めないため変更できません。');
  localStorage.setItem(PRIVATE_KEY,encodePrivateDays(rows));privateRows=rows;privateYear=null;renderPrivateLibrary();renderCalendar();
 }
 function editPrivate(row=null){
  privateEditId=row?.id??null;const el=privateForm.elements;
  el.name.value=row?.name??'';el.date.value=row?.date??q('.mc-date').value??todayDate();el.repeat.value=row?.repeat??'once';el.kind.value=row?.kind??'';el.color.value=row?.color??'blue';el.description.value=row?.description??'';el.notes.value=row?.notes??'';
  q('.mc-private-days').open=true;privateForm.hidden=false;el.name.focus();
 }
 q('.mc-private-new').onclick=()=>editPrivate();
 q('.mc-private-cancel').onclick=()=>{privateForm.hidden=true;privateEditId=null;};
 privateForm.onsubmit=e=>{
  e.preventDefault();const el=privateForm.elements;
  try{
   const id=privateEditId??('pd-'+(globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)));
   const row=normalizePrivateDay({id,name:el.name.value,date:el.date.value,repeat:el.repeat.value,kind:el.kind.value,color:el.color.value,description:el.description.value,notes:el.notes.value});
   const rows=privateRows.some(e=>e.id===id)?privateRows.map(e=>e.id===id?row:e):[...privateRows,row];
   activeCategories.add('private');q('[data-special-category="private"]').setAttribute('aria-pressed','true');
   q('.mc-date').value=row.date;savePrivateRows(rows);privateForm.hidden=true;privateEditId=null;privateMessage.textContent='保存しました。';
  }catch(err){privateMessage.textContent=err.message||'保存できませんでした。';}
 };
 q('.mc-private-days').addEventListener('click',e=>{
  const edit=e.target.closest('[data-private-edit]'),remove=e.target.closest('[data-private-remove]');
  if(edit){const row=privateRows.find(r=>r.id===edit.dataset.privateEdit);if(row)editPrivate(row);}
  if(remove){const id=remove.dataset.privateRemove,row=privateRows.find(r=>r.id===id);if(!row||!confirm('「'+row.name+'」を削除しますか？'))return;try{savePrivateRows(privateRows.filter(r=>r.id!==id));if(privateEditId===id){privateEditId=null;privateForm.hidden=true;}privateMessage.textContent='削除しました。';}catch(err){privateMessage.textContent=err.message;}}
 });
 q('.mc-private-export').onclick=()=>{
  try{if(privateReadError)throw Error('保存データを読み込めません。');const blob=new Blob([encodePrivateDays(privateRows)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TABULA-PRIVATE-DAYS-'+todayDate()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);privateMessage.textContent='書き出しました。';}catch(err){privateMessage.textContent=err.message;}
 };
 const privateFile=q('.mc-private-file');q('.mc-private-import').onclick=()=>privateFile.click();
 privateFile.onchange=async()=>{const file=privateFile.files?.[0];if(!file)return;try{if(file.size>5*1024*1024)throw Error('ファイルが大きすぎます。');const incoming=decodePrivateDays(await file.text()),merged=mergePrivateDays(privateRows,incoming),added=merged.length-privateRows.length;savePrivateRows(merged);privateMessage.textContent=added+'件を追加しました（同一の登録は重複しません）。';}catch(err){privateMessage.textContent='読み込みできません：'+err.message;}finally{privateFile.value='';}};
 renderPrivateLibrary();
 const visibleSpecialDays=y=>[...specialForYear(y),...privateOccurrencesFor(y)].filter(e=>activeCategories.has(e.category==='esbat'?'sabbat':e.category)&&esbatAllowed(e)).sort((a,b)=>a.date.localeCompare(b.date)||(a.time??0)-(b.time??0)||a.name.localeCompare(b.name,'ja'));
 // Calendar date is civil midnight, independent of the planetary day's sunrise.
 let clockNoticeRevision=0;
 const clockNoticePriority=['deity','sabbat','private','astronomy','religion','folklore','calendar','esbat'];
 function renderClockNotice(node,date,compact){
  const key=date+'|'+clockNoticeRevision;
  if(node.dataset.noticeKey===key)return;
  node.dataset.noticeKey=key;node.dataset.noticeDate=date;
  const rows=visibleSpecialDays(Number(date.slice(0,4))).filter(e=>e.date===date).sort((a,b)=>clockNoticePriority.indexOf(a.category)-clockNoticePriority.indexOf(b.category));
  const names=rows.map(e=>e.name),full=names.join(' ／ ');
  node.hidden=!names.length;node.title=full;
  node.textContent=compact&&names.length>1?names[0]+' ＋'+(names.length-1):full;
  if(compact)q('.magic-clock-face').setAttribute('aria-label','魔術時計の詳細'+(full?' — '+full:''));
 }
 function renderClockNotices(now){
  const date=civilDate(now);
  renderClockNotice(q('.mc-today-special'),date,true);
  if(dialog.open&&!q('.mc-live').hidden)renderClockNotice(q('.mc-clock-special'),clockDate||date,false);
 }
 const specialTime=e=>e.time?'約'+new Date(e.time).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}):'日付のみ';
 const specialDescription=e=>e.description||'太陽黄経 '+e.angle+'°（'+e.kind+'）';
 function specialList(rows){return rows.map(e=>'<button type="button" class="mc-special-row" data-special-date="'+e.date+'" data-special-kind="'+e.category+'" title="'+categoryLabel(e)+'"><time>'+Number(e.date.slice(5,7))+'/'+Number(e.date.slice(8))+'</time>'+specialMark(e.category,e.color)+'<span>'+safe(e.name)+'</span><small>'+specialTime(e)+'</small></button>').join('');}
 function renderSabbatWheel(date,y){
  const rows=specialForYear(y).filter(e=>e.category==='sabbat');
  const chart=q('.mc-sabbat-chart'),next=q('.mc-sabbat-next');
  if(rows.length!==8){chart.textContent='1900〜2100年の範囲で表示できます。';next.textContent='';return;}
  const today=date===todayDate(),instant=today?Date.now():dateInstant(...date.split('-').map(Number));
  const longitude=sunLongitude(instant),a=(longitude-270)*Math.PI/180;
  const point=(angle,r)=>[150+r*Math.sin(angle),150-r*Math.cos(angle)];
  const [x,yPos]=point(a,91),[x0,y0]=point(a,54);
  const candidate=rows.find(e=>e.date>=date)||(y<2100?specialDaysForYear(y+1,undefined,sabbatMode).find(e=>e.category==='sabbat'):null);
  const dateLabel=e=>Number(e.date.slice(5,7))+'/'+Number(e.date.slice(8));
  const daysTo=e=>Math.round((Date.parse(e.date+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000);
  const spokes=Array.from({length:8},(_,i)=>{const angle=i*Math.PI/4,[ax,ay]=point(angle,66),[bx,by]=point(angle,91);return '<line x1="'+ax+'" y1="'+ay+'" x2="'+bx+'" y2="'+by+'" stroke="#9b815a" stroke-width="1"/><circle cx="'+bx+'" cy="'+by+'" r="2.5" fill="'+(i%2===0?'#e5c78b':'#d7a17a')+'"/>';}).join('');
  chart.innerHTML='<svg viewBox="0 0 300 300" aria-hidden="true" class="mc-sabbat-svg"><circle cx="150" cy="150" r="91" fill="none" stroke="#9b815a"/><circle cx="150" cy="150" r="66" fill="none" stroke="#9b815a" stroke-opacity=".6"/>'+spokes+'<line x1="'+x0+'" y1="'+y0+'" x2="'+x+'" y2="'+yPos+'" stroke="#f2d897" stroke-width="2"/><circle cx="'+x+'" cy="'+yPos+'" r="4.5" fill="#f4dc9a" stroke="#15251e" stroke-width="1"/><circle cx="150" cy="124" r="10" fill="none" stroke="#d9bc80"/><circle cx="150" cy="124" r="2" fill="#d9bc80"/><text x="150" y="146" fill="#e2c89a" text-anchor="middle" font-family="Georgia,serif" font-size="12">WHEEL OF</text><text x="150" y="159" fill="#e2c89a" text-anchor="middle" font-family="Georgia,serif" font-size="12">THE YEAR</text><text x="150" y="175" fill="#d4c39e" text-anchor="middle" font-size="10">'+(today?'現在':'選択日')+'の太陽</text><text x="150" y="189" fill="#d4c39e" text-anchor="middle" font-size="10">'+longitude.toFixed(1)+'°</text></svg>'+rows.map(e=>{
   const angle=(e.angle-270)*Math.PI/180;
   const px=50+38*Math.sin(angle),py=50-42*Math.cos(angle);
   return '<button type="button" class="mc-sabbat-point" data-special-date="'+e.date+'" style="left:'+px+'%;top:'+py+'%" aria-label="'+e.name+' '+e.date+'"'+(e.date===date?' aria-current="date"':'')+'><strong>'+e.latin+'</strong><span>'+e.name+'</span><small>'+dateLabel(e)+'</small></button>';
  }).join('');
  next.innerHTML=candidate?'<span>次のサバト：</span><button type="button" data-special-date="'+candidate.date+'">'+candidate.name+' '+dateLabel(candidate)+'</button><span>'+(daysTo(candidate)===0?'本日':'あと '+daysTo(candidate)+'日')+'</span>':'';
 }
 function renderEsbat(date,y){
  const upcoming=specialForYear(y).filter(e=>e.category==='esbat'&&esbatAllowed(e));
  const next=upcoming.find(e=>e.date>=date)||(y<2100?specialDaysForYear(y+1,undefined,sabbatMode).find(e=>e.category==='esbat'&&esbatAllowed(e)):null);
  const n=q('.mc-esbat-next');
  if(!next){n.textContent=esbatMode==='off'?'エスバトは非表示です。':'次のエスバトは表示範囲外です。';return;}
  const days=Math.round((Date.parse(next.date+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000);
  n.innerHTML='<span>次のエスバト：</span><button type="button" data-special-date="'+next.date+'">'+next.name+' '+Number(next.date.slice(5,7))+'/'+Number(next.date.slice(8))+'</button><span>'+(days===0?'本日':'あと '+days+'日')+'</span>';
 }
 function renderSpecialDays(date,y,m){
  renderEsbat(date,y);
  renderSabbatWheel(date,y);
  const all=visibleSpecialDays(y),day=all.filter(e=>e.date===date),month=all.filter(e=>Number(e.date.slice(5,7))===m);
  q('.mc-special-selected').innerHTML=day.length?day.map(e=>'<div class="mc-special-detail">'+specialMark(e.category,e.color)+'<strong>'+safe(e.name)+'</strong><small>'+categoryLabel(e)+'・'+safe(e.kind)+' · '+(e.category==='private'?REPEAT_LABEL[e.repeat]:specialTime(e))+'</small><p>'+safe(e.category==='private'?e.description:specialDescription(e))+'</p>'+(e.category==='private'&&e.notes?'<p class="mc-private-notes">'+safe(e.notes)+'</p>':'')+(e.category==='private'?'<button type="button" class="mc-private-detail-edit" data-private-detail-id="'+safe(e.id)+'">編集</button>':'')+(e.source?'<details class="mc-special-event-source"><summary>出典</summary><a href="'+e.source+'" target="_blank" rel="noopener noreferrer">'+e.sourceLabel+'</a></details>':'')+'</div>').join(''):'<p class="mc-special-empty">選択日に該当する特別日はありません。</p>';
  q('.mc-special-list').innerHTML='<h4>'+m+'月の特別日</h4>'+(month.length?specialList(month):'<p class="mc-special-empty">該当する特別日なし</p>');
  q('.mc-special-year-list').innerHTML=specialList(all);
 }
 q('.mc-special-section').addEventListener('click',e=>{const p=e.target.closest('[data-private-detail-id]');if(p){const row=privateRows.find(r=>r.id===p.dataset.privateDetailId);if(row)editPrivate(row);return;}const item=e.target.closest('[data-special-date]');if(!item)return;if(item.closest('.mc-sabbat-wheel,.mc-esbat')&&!activeCategories.has('sabbat')){activeCategories.add('sabbat');q('[data-special-category="sabbat"]').setAttribute('aria-pressed','true');}q('.mc-date').value=item.dataset.specialDate;renderCalendar();q('.mc-special-selected').scrollIntoView({block:'nearest'});});

 const ingressLabel=e=>'<span class="mc-ingress-sign">'+zodiacSymbol(e.index)+'</span>'+zodiacNames[e.index]+' '+phaseTime(e.time);
 const ingressText=e=>zodiacNames[e.index]+'入り '+phaseTime(e.time);
 const mansionBoundary=i=>{const arc=Math.round(i*360*3600/28)%(360*3600),sign=Math.floor(arc/(30*3600)),d=Math.floor(arc/3600)%30,m=Math.floor(arc/60)%60,sec=arc%60;return zodiacNames[sign]+' '+d+'°'+String(m).padStart(2,'0')+'′'+String(sec).padStart(2,'0')+'″';};
 function mansionDetails(index){const d=MANSION_DETAILS[index];const row=(label,value)=>'<div><dt>'+label+'</dt><dd>'+safe(value)+'</dd></div>';return '<div class="mc-mansion-detail-body"><p class="mc-mansion-range">'+mansionBoundary(index)+' – '+mansionBoundary(index+1)+'</p>'+(d.aliases?'<p class="mc-mansion-aliases">別名：'+safe(d.aliases)+'</p>':'')+'<section class="mc-mansion-chapter" data-chapter="33"><h4>宿の効能 <small>II.33</small></h4><p>'+safe(d.virtues)+'</p></section><section class="mc-mansion-chapter" data-chapter="46"><h4>護符の図像 <small>II.46</small></h4><dl>'+row('目的',d.purpose)+row('図像',d.image)+row('素材',d.material)+row('薫香・関連物',d.incense)+'</dl></section>'+(d.variant?'<p class="mc-mansion-variant"><strong>異読・注記</strong> '+safe(d.variant)+'</p>':'')+'</div>';}
 q('.mc-mansion-list').innerHTML=MANSIONS.map(([name,gloss,notes],i)=>'<li><details class="mc-mansion-entry" data-mansion="'+(i+1)+'"><summary><b>'+safe(name)+'</b>'+(gloss?' <small>（'+safe(gloss)+'）</small>':'')+'<span class="mc-mansion-summary-note">'+safe(notes)+'</span></summary>'+mansionDetails(i)+'</details></li>').join('');
 function mansionCard(p,events=[],next=null){const m=MANSIONS[p.mansion.index];return '<section class="mc-mansion-card"><h3>MANSIONES LUNAE <span>月の二十八宿</span></h3><div class="mc-mansion-name">第'+p.mansion.number+'宿 <strong>'+m[0]+'</strong></div>'+(m[1]?'<div class="mc-mansion-gloss">'+m[1]+'</div>':'')+'<div class="mc-mansion-tradition">伝承：'+m[2]+'</div>'+events.map(e=>'<div class="mc-mansion-event">移行：第'+(e.index+1)+'宿 '+MANSIONS[e.index][0]+' '+phaseTime(e.time)+'</div>').join('')+(next&&!events.length?'<div class="mc-mansion-event">次の宿：第'+(next.index+1)+'宿 '+MANSIONS[next.index][0]+' '+phaseTime(next.time)+'</div>':'')+'<details class="mc-mansion-current-detail"><summary>この宿の詳しい資料</summary>'+mansionDetails(p.mansion.index)+'</details><small>春分点起点・等分方式／アグリッパ II.33・46</small></section>';}
 function lunarCard(p,events=[],next=null,ingresses=[],upcomingIngress=null){return '<div class="mc-lunar-card">'+moonSVG(p)+'<div><strong>LUNA</strong><div>月齢 '+p.age.toFixed(1)+' · 照明率 約'+Math.round(p.illumination*100)+'%</div><small>'+(p.waxing?'満ちゆく月':'欠けゆく月')+' · 近似計算</small>'+zodiacLine(p.zodiac)+events.map(e=>'<div class="mc-phase-event">'+eventLabel(e)+'</div>').join('')+(next?'<div class="mc-phase-event">次の月相：'+eventLabel(next)+'</div>':'')+ingresses.map(e=>'<div class="mc-ingress-event">入宮：'+ingressLabel(e)+'</div>').join('')+(upcomingIngress&&!ingresses.length?'<div class="mc-ingress-event">次の入宮：'+ingressLabel(upcomingIngress)+'</div>':'')+'<div class="mc-lunar-credit">月面：NASA SVS · 北半球向き（模式）<br>十二宮：トロピカル（地心黄経）</div></div></div>';}
 function dateInstant(y,m,d){return new Date(y,m-1,d,12).getTime();}
 function todayDate(){return civilDate(Date.now());}
 function eventsForMonth(y,m){
  const key=y+'-'+m;
  if(key!==monthKey){const start=new Date(y,m-1,1).getTime(),end=new Date(y,m,1).getTime();monthEvents=lunarEvents(start,end);monthIngresses=lunarIngresses(start,end);monthKey=key;}
  return monthEvents;
 }
 function renderMonth(){const date=q('.mc-date').value;if(!date)return;const [y,m,d]=date.split('-').map(Number);const first=new Date(Date.UTC(y,m-1,1));const count=new Date(Date.UTC(y,m,0)).getUTCDate(),events=eventsForMonth(y,m);q('.mc-month-title').textContent=y+'年 '+m+'月';const grid=q('.mc-month-grid');grid.replaceChildren();for(const i of [3,6,2,5,1,4,0]){const h=document.createElement('span');h.className='mc-weekday';h.innerHTML=symbol(i);h.title=names[i]+'の日';h.setAttribute('aria-label',h.title);grid.append(h);}for(let i=0;i<first.getUTCDay();i++)grid.append(document.createElement('span'));for(let n=1;n<=count;n++){const b=document.createElement('button');b.type='button';b.innerHTML='<span>'+n+'</span>'+moonSVG(lunarPhase(dateInstant(y,m,n)));b.dataset.date=String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(n).padStart(2,'0');const event=events.find(e=>civilDate(e.time)===b.dataset.date);const ingress=monthIngresses.find(e=>civilDate(e.time)===b.dataset.date);const special=visibleSpecialDays(y).filter(e=>e.date===b.dataset.date);if(special.length){b.classList.add('mc-special-day');b.innerHTML+='<span class="mc-special-marks">'+[...new Set(special.map(e=>e.category))].map(c=>specialMark(c,special.find(e=>e.category===c)?.color)).join('')+'</span>';}if(event)b.classList.add('mc-principal');if(ingress)b.classList.add('mc-ingress-day');if(event||ingress){b.innerHTML+='<span class="mc-cell-events">'+(event?'<small class="mc-phase-label">'+phaseName[event.angle]+'</small>':'')+(ingress?'<span class="mc-cell-ingress">'+zodiacSymbol(ingress.index)+'</span>':'')+'</span>';b.title=[event?eventLabel(event):'',ingress?ingressText(ingress):''].filter(Boolean).join(' · ');b.setAttribute('aria-label',b.dataset.date+' '+b.title);}if(special.length){b.title=[b.title,...special.map(e=>e.name)].filter(Boolean).join(' · ');b.setAttribute('aria-label',b.dataset.date+' '+b.title);}b.setAttribute('aria-pressed',String(n===d));if(b.dataset.date===todayDate())b.classList.add('mc-is-today');b.onclick=()=>{q('.mc-date').value=b.dataset.date;renderCalendar();q('.mc-month-grid button[aria-pressed=true]')?.focus();};grid.append(b);}}
 root.querySelectorAll('[data-month]').forEach(b=>b.onclick=()=>{const [y,m]=q('.mc-date').value.split('-').map(Number);const next=new Date(Date.UTC(y,m-1+Number(b.dataset.month),1));q('.mc-date').value=next.toISOString().slice(0,10);renderCalendar();});q('.mc-today').onclick=()=>{q('.mc-date').value=todayDate();renderCalendar();};
 function renderCalendar(){
  clockNoticeRevision++;
  renderMonth();
  const date=q('.mc-date').value,parts=date.split('-').map(Number);
  q('.mc-calendar-hours').disabled=parts.length!==3;
  if(parts.length!==3){q('.mc-lunar-date').textContent='';q('.mc-special-section').hidden=true;return;}
  const [y,m,d]=parts,isToday=date===todayDate(),instant=isToday?Date.now():dateInstant(...parts);
  q('.mc-special-section').hidden=false;renderSpecialDays(date,y,m);
  const events=eventsForMonth(y,m).filter(e=>civilDate(e.time)===date),ingresses=monthIngresses.filter(e=>civilDate(e.time)===date);
  const p=lunarPhase(instant),mansions=mansionIngresses(new Date(y,m-1,d).getTime(),new Date(y,m-1,d+1).getTime());
  const upcomingPhase=isToday?lunarEvents(instant,instant+10*86400000)[0]??null:null;
  q('.mc-lunar-date').innerHTML='<p class="mc-lunar-note mc-date-caption">'+(isToday?'現在の月（表示時点）':'選択日の月（正午）')+'</p>'+lunarCard(p,events,upcomingPhase,ingresses,lunarIngresses(instant,instant+4*86400000)[0]??null)+mansionCard(p,mansions,mansionIngresses(instant,instant+2*86400000)[0]??null);
 }
 let clockDate=null;
 function hoursMarkup(c,live){
  const rows=hours=>hours.map(h=>'<li'+(live&&h.number===c.current.number?' class="mc-active" aria-current="true" tabindex="-1"':'')+'><span class="mc-number">'+((h.number-1)%12+1)+'</span><b>'+symbol(ORDER.indexOf(h.planet))+'</b><span>'+names[ORDER.indexOf(h.planet)]+'</span><time>'+fmt(h.start)+'–'+fmt(h.end)+'</time></li>').join('');
  return '<div class="mc-solar"><span>'+symbol(3)+' 日の出 <b>'+fmt(c.sunrise)+'</b></span><span>'+symbol(3)+' 日の入り <b>'+fmt(c.sunset)+'</b></span></div><div class="mc-hours"><section><h3>'+symbol(3)+' 昼の時間</h3><ol>'+rows(c.hours.slice(0,12))+'</ol></section><section><h3>'+symbol(6)+' 夜の時間</h3><ol>'+rows(c.hours.slice(12))+'</ol></section></div><p class="mc-zone">観測地点の日の出から翌日の日の出まで／表示時刻は端末の時間帯・近似計算</p>';
 }
 function renderClockDate(){
  lastDetail='';
  q('.mc-clock-now').setAttribute('aria-pressed',String(!clockDate));
  renderClockNotices(Date.now());
  if(!clockDate){tick();return;}
  q('.mc-clock-date').value=clockDate;
  let c=null;
  if(locationData){const [y,m,d]=clockDate.split('-').map(Number);try{c=planetaryClock(Date.UTC(y,m-1,d,12)-locationData.lon/360*86400000,locationData.lat,locationData.lon);}catch{}}
  q('.mc-live .mc-now').innerHTML=c?'<div class="mc-ruler">'+planet(c.dayRuler,'の日')+'</div>':'';
  q('.mc-details').innerHTML=c?hoursMarkup(c,false):'観測地点を設定してください。設定済みの場合、この日の惑星時間は算出できません。';
 }
 q('.mc-clock-date').onchange=()=>{clockDate=q('.mc-clock-date').value||null;renderClockDate();};
 q('.mc-clock-now').onclick=()=>{clockDate=null;renderClockDate();};
 q('.mc-calendar-hours').onclick=()=>{clockDate=q('.mc-date').value||null;selectTab('clock');};
 q('.mc-live').addEventListener('click',e=>{if(e.target.closest('.mc-hour-jump')){const row=q('.mc-hours .mc-active');row?.scrollIntoView({block:'center',behavior:'instant'});row?.focus({preventScroll:true});}});
 let sphereLive=true,sphereTime=Date.now(),sphereRendered=null,aspectVisible=true,aspectOrb=5,triplicitySystem='lilly';
 const toLocalInput=t=>{const d=new Date(t);return civilDate(t)+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
 const withinSphereRange=t=>Number.isFinite(t)&&new Date(t).getFullYear()>=1900&&new Date(t).getFullYear()<=2100;
 const dignityNames={domicile:'本来の座',exaltation:'高揚',detriment:'障害',fall:'転落',term:'ターム',face:'フェイス',triplicity:'トリプリシティ'};
 const signNames=indices=>indices.map(i=>zodiacNames[i]).join('・');
 q('.mc-dignity-reference-list').innerHTML=SPHERE_BODIES.map(([name,index])=>{
  const d=DIGNITY_REFERENCE[name],rows=[['domicile',d.domicile],['exaltation',[d.exaltation]],['detriment',d.domicile.map(oppositeSign)],['fall',[oppositeSign(d.exaltation)]]];
  return '<div class="mc-dignity-ref-row"><strong>'+symbol(index)+names[index]+'</strong><dl>'+rows.map(([key,indices])=>'<div><dt data-dignity="'+key+'">'+dignityNames[key]+'</dt><dd>'+signNames(indices)+'</dd></div>').join('')+'</dl></div>';
 }).join('');
 const rulerName=name=>names[SPHERE_BODIES.find(row=>row[0]===name)[1]];
 const degreeRanges=rows=>rows.map(({ruler,start,end})=>'<span>'+start+'–'+end+'° '+rulerName(ruler)+'</span>').join('');
 q('.mc-degree-reference-list').innerHTML=zodiacNames.map((name,i)=>'<div class="mc-dignity-ref-row"><strong>'+zodiacSymbol(i)+name+'</strong><div class="mc-degree-ref-line"><span>ターム</span><div>'+degreeRanges(EGYPTIAN_TERMS[i])+'</div></div><div class="mc-degree-ref-line"><span>フェイス</span><div>'+degreeRanges(CHALDEAN_FACES[i])+'</div></div></div>').join('');
 const triplicityElements=['火','地','風','水'];
 function renderTriplicityReference(){
  q('.mc-triplicity-reference-list').innerHTML=TRIPLICITY_SYSTEMS[triplicitySystem].map((row,i)=>'<div class="mc-dignity-ref-row"><strong>'+triplicityElements[i]+'：'+signNames([i,i+4,i+8])+'</strong><dl><div><dt>昼の主支配星</dt><dd>'+rulerName(row.day)+'</dd></div><div><dt>夜の主支配星</dt><dd>'+rulerName(row.night)+'</dd></div>'+(row.participating?'<div><dt>参与支配星</dt><dd>'+rulerName(row.participating)+'</dd></div>':'')+'</dl></div>').join('');
 }
 renderTriplicityReference();
 const sphereDegree=z=>Math.min(29.9,Math.round(z.degree*10)/10).toFixed(1);
 function renderSphere(t){
  if(!withinSphereRange(t))return;
  sphereTime=Math.floor(t/60000)*60000;
  if(sphereRendered!==sphereTime){
   const sect=solarSect(sphereTime,locationData);
   const state=sphereState(sphereTime,sect,triplicitySystem);
   q('.mc-sect-status').textContent=sect?(sect==='day'?'昼の図':'夜の図')+' · 観測地点の日出没による近似判定':locationData?'昼夜：判定不可（極昼・極夜等）':'昼夜：観測地点未設定';
   const aspects=sphereAspects(state,aspectOrb);
   q('.mc-sphere-chart').innerHTML=renderCelestialSphere(state,zodiacGlyphs,glyphs,aspectVisible?aspects:[]);
   const mansion=state.moon.mansion;
   q('.mc-sphere-mansion-caption').innerHTML=symbol(6)+'<span>月の宿：第'+mansion.number+'宿 '+MANSIONS[mansion.index][0]+'</span>';
   const bodyIndex=name=>SPHERE_BODIES.find(row=>row[0]===name)[1];
   const aspectPlanet=name=>{const i=bodyIndex(name);return '<span class="mc-aspect-planet">'+symbol(i)+names[i]+'</span>';};
   q('.mc-aspect-list').innerHTML=aspects.length?aspects.map(a=>'<div class="mc-aspect-row"><div class="mc-aspect-pair">'+aspectPlanet(a.a)+'<span aria-hidden="true">–</span>'+aspectPlanet(a.b)+'</div><strong style="color:'+a.color+'">'+a.name+' '+a.angle+'°</strong><span class="mc-aspect-values">黄経差 '+a.separation.toFixed(2)+'° · 差 '+a.deviation.toFixed(2)+'° <span class="mc-aspect-motion" data-motion="'+a.motion+'">'+({applying:'接近',separating:'分離',exact:'ほぼ完全',indeterminate:'判定保留'}[a.motion]||'')+'</span></span></div>').join(''):'<p class="mc-aspect-empty">このオーブ内に該当するアスペクトはありません。</p>';
   const bodyRow=(name,index,r,color)=>{const b=state[name],motion=({direct:'順行',retrograde:'逆行 R',stationary:'留付近 S'})[b.motion],rate=(b.rate<0?'−':'+')+Math.abs(b.rate).toFixed(2);return '<div class="mc-sphere-body" style="color:'+color+'">'+symbol(index)+'<span>'+names[index]+'</span>'+zodiacSymbol(b.zodiac.index)+'<strong>'+zodiacNames[b.zodiac.index]+' '+sphereDegree(b.zodiac)+'°<small class="mc-body-motion" data-motion="'+b.motion+'">'+motion+' · '+rate+'°/日</small><span class="mc-body-dignities">'+(b.dignities.length?b.dignities.map(key=>'<span data-dignity="'+key+'">'+dignityNames[key]+'</span>').join(''):'<span class="mc-dignity-none">'+(sect?'該当品位なし':'他の6区分：該当なし')+'</span>')+'</span><small class="mc-body-degree-rulers">トリプリシティ：'+(sect?rulerName(b.triplicity.primary):'昼 '+rulerName(b.triplicity.day)+'／夜 '+rulerName(b.triplicity.night))+(sect&&b.triplicityRank==='secondary'?'（自身は第二支配星）':sect&&b.triplicityRank==='participating'?'（自身は参与支配星）':'')+'<br>ターム：'+rulerName(b.term.ruler)+'<br>フェイス：'+rulerName(b.face.ruler)+'</small></strong></div>';};
   q('.mc-sphere-readout').innerHTML=SPHERE_BODIES.map(row=>bodyRow(...row)).join('');
   sphereRendered=sphereTime;
  }
  q('.mc-sphere-time').value=toLocalInput(sphereTime);
  q('.mc-sphere-now').setAttribute('aria-pressed',String(sphereLive));
 }
 q('.mc-triplicity-system').onchange=()=>{triplicitySystem=q('.mc-triplicity-system').value;renderTriplicityReference();sphereRendered=null;renderSphere(sphereLive?Date.now():sphereTime);};
 q('.mc-sect-location').onclick=()=>{selectTab('clock');const settings=q('.mc-settings');settings.open=true;settings.scrollIntoView?.({block:'start'});};
 q('.mc-aspect-toggle').onclick=()=>{aspectVisible=!aspectVisible;q('.mc-aspect-toggle').setAttribute('aria-pressed',String(aspectVisible));q('.mc-aspect-toggle').textContent='アスペクト線：'+(aspectVisible?'表示':'非表示');sphereRendered=null;renderSphere(sphereLive?Date.now():sphereTime);};
 q('.mc-aspect-orb').onchange=()=>{aspectOrb=Number(q('.mc-aspect-orb').value);sphereRendered=null;renderSphere(sphereLive?Date.now():sphereTime);};
 q('.mc-sphere-time').onfocus=()=>{if(sphereLive){sphereLive=false;q('.mc-sphere-now').setAttribute('aria-pressed','false');}};
 q('.mc-sphere-time').onchange=()=>{const input=q('.mc-sphere-time'),t=new Date(input.value).getTime();if(withinSphereRange(t)){sphereLive=false;renderSphere(t);}else input.value=toLocalInput(sphereTime);};
 q('.mc-sphere-now').onclick=()=>{sphereLive=true;renderSphere(Date.now());};
 root.querySelectorAll('[data-sphere-step]').forEach(b=>b.onclick=()=>{const t=new Date(sphereLive?Date.now():sphereTime),step=Number(b.dataset.sphereStep);if(Math.abs(step)===1440)t.setDate(t.getDate()+step/1440);else t.setMinutes(t.getMinutes()+step);if(withinSphereRange(t.getTime())){sphereLive=false;renderSphere(t.getTime());}});
 function selectTab(tab){
  const fromCalendar=!q('.mc-calendar').hidden;
  q('.mc-live').hidden=tab!=='clock';q('.mc-calendar').hidden=tab!=='calendar';q('.mc-sphere').hidden=tab!=='sphere';q('.mc-settings').hidden=tab!=='clock';q('.mc-mansion-reference').hidden=tab!=='calendar';
  const titles={clock:['HOROLOGIUM MAGICUM','魔術時計'],calendar:['CALENDARIUM MAGICUM','魔術暦'],sphere:['SPHAERA CAELESTIS','天球図']};
  q('.mc-heading h2').textContent=titles[tab][0];q('.mc-heading p').textContent=titles[tab][1];
  dialog.scrollTop=0;
  root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));
  if(tab==='clock')renderClockDate();
  if(tab==='calendar')renderCalendar();
  if(tab==='sphere'){if(fromCalendar){const parts=q('.mc-date').value.split('-').map(Number),t=dateInstant(...parts);if(withinSphereRange(t)){sphereLive=false;sphereTime=t;}}renderSphere(sphereLive?Date.now():sphereTime);}
 }
 root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));q('.mc-date').onchange=renderCalendar;
 function save(lat,lon){locationData={lat,lon};try{localStorage.setItem(key,JSON.stringify(locationData));}catch{}sphereRendered=null;renderClockDate();if(!q('.mc-sphere').hidden)renderSphere(sphereLive?Date.now():sphereTime);}
 const openClock=()=>{if(locationData){form.elements.lat.value=locationData.lat;form.elements.lon.value=locationData.lon;}q('.mc-settings').open=!locationData;q('.mc-date').value=todayDate();clockDate=null;if(!dialog.open)dialog.showModal();selectTab('clock');};
 q('.magic-clock-face').onclick=e=>{const notice=e.target.closest('.mc-today-special');openClock();if(notice&&!notice.hidden){q('.mc-date').value=notice.dataset.noticeDate;selectTab('calendar');q('.mc-special-selected').scrollIntoView({block:'nearest'});}};
 q('.mc-clock-special').onclick=()=>{q('.mc-date').value=q('.mc-clock-special').dataset.noticeDate;selectTab('calendar');q('.mc-special-selected').scrollIntoView({block:'nearest'});};
 const shortcut=document.querySelector('.hourglass-secret');
 shortcut?.addEventListener('click',e=>{e.preventDefault();openClock();});
 shortcut?.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();openClock();}});
 form.onsubmit=e=>{e.preventDefault();save(Number(form.elements.lat.value),Number(form.elements.lon.value));q('.mc-message').textContent='設定しました。';};
 q('.mc-geo').onclick=()=>{const msg=q('.mc-message'),button=q('.mc-geo');if(!window.isSecureContext){msg.textContent='位置情報にはHTTPS接続が必要です。';return;}if(!navigator.geolocation){msg.textContent='このブラウザでは位置情報を利用できません。Safariなどで開いてください。';return;}button.disabled=true;msg.textContent='現在地を取得中…';navigator.geolocation.getCurrentPosition(p=>{button.disabled=false;save(p.coords.latitude,p.coords.longitude);form.elements.lat.value=locationData.lat;form.elements.lon.value=locationData.lon;msg.textContent='現在地を設定しました。';},e=>{button.disabled=false;msg.textContent=e.code===1?'位置情報の許可がありません。ブラウザと端末の位置情報設定を確認してください。':e.code===2?'現在地を特定できません。通信状態を確認するか、緯度経度を入力してください。':e.code===3?'位置情報の取得がタイムアウトしました。もう一度お試しください。':'位置情報を取得できません。緯度経度を入力してください。';},{enableHighAccuracy:false,timeout:20000,maximumAge:300000});};
 const planet=(p,suffix)=>{const i=ORDER.indexOf(p);return '<b>'+symbol(i)+'</b><span>'+names[i]+suffix+'</span>';};
 const fmt=t=>new Date(t).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});
 let lastDetail='';
 function tick(){
 const now=Date.now();renderClockNotices(now);if(dialog.open&&!q('.mc-sphere').hidden&&sphereLive&&Math.floor(now/60000)*60000!==sphereRendered)renderSphere(now);let c=null;
 try{if(locationData)c=planetaryClock(now,locationData.lat,locationData.lon);}catch{}
 const moon=lunarPhase(now);q('.mc-moon').innerHTML=moonSVG(moon)+'<span>月齢 '+moon.age.toFixed(1)+'</span>';
 if(!c){q('.mc-day').textContent='魔術時計';q('.mc-hour').textContent=locationData?'惑星時間 算出不可':'観測地点を設定';q('.mc-track i').style.width='0%';if(dialog.open&&!q('.mc-live').hidden&&!clockDate){if(document.activeElement!==q('.mc-clock-date'))q('.mc-clock-date').value=todayDate();q('.mc-live .mc-now').textContent='';q('.mc-details').textContent='観測地点を設定してください。極昼・極夜では算出できない場合があります。';lastDetail='';}return;}
 const sec=Math.ceil(c.remainingMs/1000);
 q('.mc-day').innerHTML=planet(c.dayRuler,'の日');
 q('.mc-hour').innerHTML=planet(c.current.planet,'の時間')+'<span>残り'+Math.floor(sec/60)+'分'+sec%60+'秒</span>';
 q('.mc-track i').style.width=(100*(now-c.current.start)/(c.current.end-c.current.start))+'%';
 if(!dialog.open||q('.mc-live').hidden||clockDate)return;
 const dateInput=q('.mc-clock-date');
 if(document.activeElement!==dateInput)dateInput.value=new Date(c.sunrise+locationData.lon/360*86400000).toISOString().slice(0,10);
 const detailKey=String(c.current.start);
 if(lastDetail!==detailKey){
  lastDetail=detailKey;
  q('.mc-live .mc-now').innerHTML='<div class="mc-ruler">'+planet(c.dayRuler,'の日')+'</div><div class="mc-dominant">'+planet(c.current.planet,'の時間')+'</div><div class="mc-countdown"></div><div class="mc-progress"><i></i></div><div class="mc-next"><small>次：'+names[(ORDER.indexOf(c.current.planet)+1)%7]+'の時間</small><button type="button" class="mc-hour-jump">現在の時間へ</button></div>';
  q('.mc-details').innerHTML=hoursMarkup(c,true);
 }
 q('.mc-countdown').textContent='残り'+Math.floor(sec/60)+'分'+sec%60+'秒';
 q('.mc-progress i').style.width=(100*(now-c.current.start)/(c.current.end-c.current.start))+'%';
 }
 tick();setInterval(tick,1000);
}

