import {lunarPhase,moonSVG,lunarEvents} from './lunar-phase.mjs?v=3';
import {planetaryClock,ORDER} from './planetary-clock.mjs';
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
const key='tabula.magicClock.location';
let locationData=null;
try{locationData=JSON.parse(localStorage.getItem(key));}catch{}
const root=document.querySelector('[data-magic-clock]');
if(root){
 root.innerHTML='<button type="button" class="magic-clock-face" aria-label="魔術時計の詳細"><span class="mc-day"></span><span class="mc-hour"></span><span class="mc-moon"></span><span class="mc-track"><i></i></span></button><dialog class="mc-dialog"><form method="dialog"><button class="mc-close">閉じる</button></form><header class="mc-heading"><small>TABULA SORTIUM</small><h2>HOROLOGIUM MAGICUM</h2><p>魔術時計</p></header><nav class="mc-tabs" aria-label="時間の機能"><button type="button" data-tab="clock" aria-pressed="true">魔術時計</button><button type="button" data-tab="calendar" aria-pressed="false">魔術暦</button></nav><div class="mc-live"><section class="mc-now"></section><div class="mc-lunar-live"></div><div class="mc-details"></div></div><section class="mc-calendar" hidden><h3>CALENDARIUM MAGICUM</h3><div class="mc-month-nav"><button type="button" data-month="-1" aria-label="前月">‹</button><strong class="mc-month-title"></strong><button type="button" data-month="1" aria-label="翌月">›</button></div><div class="mc-month-grid"></div><p class="mc-lunar-note">月相は端末の時間帯・月の図は正午の近似表示</p><div class="mc-date-controls"><label>日付 <input type="date" class="mc-date"></label><button type="button" class="mc-today">今日</button></div><div class="mc-lunar-date"></div><div class="mc-calendar-result"></div></section><details class="mc-settings"><summary>観測地点の設定</summary><form class="mc-location"><label>緯度 <input name="lat" type="number" min="-90" max="90" step="any" required></label><label>経度（東経＋） <input name="lon" type="number" min="-180" max="180" step="any" required></label><button>設定</button><button type="button" class="mc-geo">現在地を使用</button></form><p class="mc-message"></p></details></dialog>';
 const q=s=>root.querySelector(s),dialog=q('dialog'),form=q('.mc-location');
 const phaseName={0:'新月',90:'上弦',180:'満月',270:'下弦'};
 const civilDate=t=>new Date(t).toLocaleDateString('sv-SE');
 const phaseTime=t=>new Date(t).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const eventLabel=e=>phaseName[e.angle]+' '+phaseTime(e.time);
 let nextPhase=null,monthEvents=[],monthKey='';
 function lunarCard(p,events=[],next=null){return '<div class="mc-lunar-card">'+moonSVG(p)+'<div><strong>LUNA</strong><div>月齢 '+p.age.toFixed(1)+' · 照明率 約'+Math.round(p.illumination*100)+'%</div><small>'+(p.waxing?'満ちゆく月':'欠けゆく月')+' · 近似計算</small>'+events.map(e=>'<div class="mc-phase-event">'+eventLabel(e)+'</div>').join('')+(next?'<div class="mc-phase-event">次の月相：'+eventLabel(next)+'</div>':'')+'<div class="mc-lunar-credit">月面：NASA SVS · 北半球向き（模式）</div></div></div>';}
 function dateInstant(y,m,d){return new Date(y,m-1,d,12).getTime();}
 function todayDate(){return civilDate(Date.now());}
 function eventsForMonth(y,m){
  const key=y+'-'+m;
  if(key!==monthKey){monthEvents=lunarEvents(new Date(y,m-1,1).getTime(),new Date(y,m,1).getTime());monthKey=key;}
  return monthEvents;
 }
 function renderMonth(){const date=q('.mc-date').value;if(!date)return;const [y,m,d]=date.split('-').map(Number);const first=new Date(Date.UTC(y,m-1,1));const count=new Date(Date.UTC(y,m,0)).getUTCDate(),events=eventsForMonth(y,m);q('.mc-month-title').textContent=y+'年 '+m+'月';const grid=q('.mc-month-grid');grid.replaceChildren();for(const i of [3,6,2,5,1,4,0]){const h=document.createElement('span');h.className='mc-weekday';h.innerHTML=symbol(i);h.title=names[i]+'の日';h.setAttribute('aria-label',h.title);grid.append(h);}for(let i=0;i<first.getUTCDay();i++)grid.append(document.createElement('span'));for(let n=1;n<=count;n++){const b=document.createElement('button');b.type='button';b.innerHTML='<span>'+n+'</span>'+moonSVG(lunarPhase(dateInstant(y,m,n)));b.dataset.date=String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(n).padStart(2,'0');const event=events.find(e=>civilDate(e.time)===b.dataset.date);if(event){b.classList.add('mc-principal');b.innerHTML+='<small class="mc-phase-label">'+phaseName[event.angle]+'</small>';b.title=eventLabel(event);}b.setAttribute('aria-pressed',String(n===d));if(b.dataset.date===todayDate())b.classList.add('mc-is-today');b.onclick=()=>{q('.mc-date').value=b.dataset.date;renderCalendar();q('.mc-month-grid button[aria-pressed=true]')?.focus();};grid.append(b);}}
 root.querySelectorAll('[data-month]').forEach(b=>b.onclick=()=>{const [y,m]=q('.mc-date').value.split('-').map(Number);const next=new Date(Date.UTC(y,m-1+Number(b.dataset.month),1));q('.mc-date').value=next.toISOString().slice(0,10);renderCalendar();});q('.mc-today').onclick=()=>{q('.mc-date').value=todayDate();renderCalendar();};
 function renderCalendar(){renderMonth();const parts=q('.mc-date').value.split('-').map(Number);if(parts.length===3)q('.mc-lunar-date').innerHTML=lunarCard(lunarPhase(dateInstant(...parts)),eventsForMonth(parts[0],parts[1]).filter(e=>civilDate(e.time)===q('.mc-date').value));const out=q('.mc-calendar-result');if(!locationData){out.textContent='観測地点を設定してください。';return;}const date=q('.mc-date').value;if(!date)return;const [y,m,d]=date.split('-').map(Number);const instant=Date.UTC(y,m-1,d,12)-locationData.lon/360*86400000;let c;try{c=planetaryClock(instant,locationData.lat,locationData.lon);}catch{}if(!c){out.textContent='この日の惑星時間は算出できません。';return;}const rows=hours=>hours.map(h=>'<li><span class="mc-number">'+((h.number-1)%12+1)+'</span><b>'+symbol(ORDER.indexOf(h.planet))+'</b><span>'+names[ORDER.indexOf(h.planet)]+'</span><time>'+fmt(h.start)+'–'+fmt(h.end)+'</time></li>').join('');out.innerHTML='<div class="mc-now">'+planet(c.dayRuler,'の日')+'</div><div class="mc-solar"><span>日の出 <b>'+fmt(c.sunrise)+'</b></span><span>日の入り <b>'+fmt(c.sunset)+'</b></span></div><p class="mc-zone">観測地点の太陽日・表示時刻は端末の時間帯・近似計算</p><div class="mc-hours"><section><h3>'+symbol(3)+' 昼の時間</h3><ol>'+rows(c.hours.slice(0,12))+'</ol></section><section><h3>'+symbol(6)+' 夜の時間</h3><ol>'+rows(c.hours.slice(12))+'</ol></section></div>';}
 function selectTab(tab){q('.mc-live').hidden=tab!=='clock';q('.mc-calendar').hidden=tab!=='calendar';root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));if(tab==='calendar')renderCalendar();}
 root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));q('.mc-date').onchange=renderCalendar;
 function save(lat,lon){locationData={lat,lon};try{localStorage.setItem(key,JSON.stringify(locationData));}catch{}tick();renderCalendar();}
 const openClock=()=>{if(locationData){form.elements.lat.value=locationData.lat;form.elements.lon.value=locationData.lon;}q('.mc-settings').open=!locationData;q('.mc-date').value=todayDate();selectTab('clock');lastDetail='';if(!dialog.open)dialog.showModal();tick();};
 q('.magic-clock-face').onclick=openClock;
 const shortcut=document.querySelector('.hourglass-secret');
 shortcut?.addEventListener('click',e=>{e.preventDefault();openClock();});
 shortcut?.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();openClock();}});
 form.onsubmit=e=>{e.preventDefault();save(Number(form.elements.lat.value),Number(form.elements.lon.value));q('.mc-message').textContent='設定しました。';};
 q('.mc-geo').onclick=()=>{const msg=q('.mc-message'),button=q('.mc-geo');if(!window.isSecureContext){msg.textContent='位置情報にはHTTPS接続が必要です。';return;}if(!navigator.geolocation){msg.textContent='このブラウザでは位置情報を利用できません。Safariなどで開いてください。';return;}button.disabled=true;msg.textContent='現在地を取得中…';navigator.geolocation.getCurrentPosition(p=>{button.disabled=false;save(p.coords.latitude,p.coords.longitude);form.elements.lat.value=locationData.lat;form.elements.lon.value=locationData.lon;msg.textContent='現在地を設定しました。';},e=>{button.disabled=false;msg.textContent=e.code===1?'位置情報の許可がありません。ブラウザと端末の位置情報設定を確認してください。':e.code===2?'現在地を特定できません。通信状態を確認するか、緯度経度を入力してください。':e.code===3?'位置情報の取得がタイムアウトしました。もう一度お試しください。':'位置情報を取得できません。緯度経度を入力してください。';},{enableHighAccuracy:false,timeout:20000,maximumAge:300000});};
 const planet=(p,suffix)=>{const i=ORDER.indexOf(p);return '<b>'+symbol(i)+'</b><span>'+names[i]+suffix+'</span>';};
 const fmt=t=>new Date(t).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});
 let lastDetail='';
 function tick(){
 const now=Date.now();let c=null;
 try{if(locationData)c=planetaryClock(now,locationData.lat,locationData.lon);}catch{}
 const moon=lunarPhase(now);q('.mc-moon').innerHTML=moonSVG(moon)+'<span>月齢 '+moon.age.toFixed(1)+'</span>';if(dialog.open&&!q('.mc-live').hidden){if(!nextPhase||nextPhase.time<=now)nextPhase=lunarEvents(now,now+10*86400000)[0]??null;q('.mc-lunar-live').innerHTML=lunarCard(moon,[],nextPhase);}
 if(!c){q('.mc-day').textContent='魔術時計';q('.mc-hour').textContent=locationData?'惑星時間 算出不可':'観測地点を設定';q('.mc-track i').style.width='0%';q('.mc-now').textContent='';q('.mc-details').textContent='観測地点を設定してください。極昼・極夜では算出できない場合があります。';lastDetail='';return;}
 const sec=Math.ceil(c.remainingMs/1000);
 q('.mc-day').innerHTML=planet(c.dayRuler,'の日');
 q('.mc-hour').innerHTML=planet(c.current.planet,'の時間')+'<span>残り'+Math.floor(sec/60)+'分'+sec%60+'秒</span>';
 q('.mc-track i').style.width=(100*(now-c.current.start)/(c.current.end-c.current.start))+'%';
 if(dialog.open)q('.mc-now').innerHTML='<div class="mc-ruler">'+planet(c.dayRuler,'の日')+'</div><div class="mc-dominant">'+planet(c.current.planet,'の時間')+'</div><div class="mc-countdown">残り'+Math.floor(sec/60)+'分'+sec%60+'秒</div><div class="mc-progress"><i style="width:'+(100*(now-c.current.start)/(c.current.end-c.current.start))+'%"></i></div><small>次：'+names[ORDER.indexOf(ORDER[(ORDER.indexOf(c.current.planet)+1)%7])]+'の時間</small>';
 const detailKey=String(c.current.start);
 if(dialog.open&&lastDetail!==detailKey){lastDetail=detailKey;const rows=hours=>hours.map(h=>'<li'+(h.number===c.current.number?' class="mc-active" aria-current="true"':'')+'><span class="mc-number">'+(h.number>12?h.number-12:h.number)+'</span><b>'+symbol(ORDER.indexOf(h.planet))+'</b><span>'+names[ORDER.indexOf(h.planet)]+'</span><time>'+fmt(h.start)+'–'+fmt(h.end)+'</time></li>').join('');
 q('.mc-details').innerHTML='<div class="mc-solar"><span>'+symbol(3)+' 日の出 <b>'+fmt(c.sunrise)+'</b></span><span>'+symbol(3)+' 日の入り <b>'+fmt(c.sunset)+'</b></span></div><p class="mc-zone">端末時刻・太陽位置の近似計算</p><div class="mc-hours"><section><h3>'+symbol(3)+' 昼の時間</h3><ol>'+rows(c.hours.slice(0,12))+'</ol></section><section><h3>'+symbol(6)+' 夜の時間</h3><ol>'+rows(c.hours.slice(12))+'</ol></section></div>';}
 }
 tick();setInterval(tick,1000);
}

