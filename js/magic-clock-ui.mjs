import {planetaryClock,ORDER} from './planetary-clock.mjs';
const names=['土星','木星','火星','太陽','金星','水星','月'],symbols=['♄','♃','♂','☉','♀','☿','☽'];
const key='tabula.magicClock.location';
let locationData=null;
try{locationData=JSON.parse(localStorage.getItem(key));}catch{}
const root=document.querySelector('[data-magic-clock]');
if(root){
 root.innerHTML='<button type="button" class="magic-clock-face" aria-label="魔術時計の詳細"><span class="mc-day"></span><span class="mc-hour"></span><span class="mc-moon"></span><span class="mc-track"><i></i></span></button><dialog class="mc-dialog"><form method="dialog"><button class="mc-close">閉じる</button></form><header class="mc-heading"><small>TABULA SORTIUM</small><h2>HOROLOGIUM MAGICUM</h2><p>魔術時計</p></header><nav class="mc-tabs" aria-label="時間の機能"><button type="button" data-tab="clock" aria-pressed="true">魔術時計</button><button type="button" data-tab="calendar" aria-pressed="false">魔術暦</button></nav><div class="mc-live"><section class="mc-now"></section><div class="mc-details"></div></div><section class="mc-calendar" hidden><h3>CALENDARIUM MAGICUM</h3><label>日付 <input type="date" class="mc-date"></label><div class="mc-calendar-result"></div></section><details class="mc-settings"><summary>観測地点の設定</summary><form class="mc-location"><label>緯度 <input name="lat" type="number" min="-90" max="90" step="any" required></label><label>経度（東経＋） <input name="lon" type="number" min="-180" max="180" step="any" required></label><button>設定</button><button type="button" class="mc-geo">現在地を使用</button></form><p class="mc-message"></p></details></dialog>';
 const q=s=>root.querySelector(s),dialog=q('dialog'),form=q('.mc-location');
 function renderCalendar(){const out=q('.mc-calendar-result');if(!locationData){out.textContent='観測地点を設定してください。';return;}const date=q('.mc-date').value;if(!date)return;const [y,m,d]=date.split('-').map(Number);const instant=Date.UTC(y,m-1,d,12)-locationData.lon/360*86400000;let c;try{c=planetaryClock(instant,locationData.lat,locationData.lon);}catch{}if(!c){out.textContent='この日の惑星時間は算出できません。';return;}const rows=hours=>hours.map(h=>'<li><span class="mc-number">'+((h.number-1)%12+1)+'</span><b>'+symbols[ORDER.indexOf(h.planet)]+'</b><span>'+names[ORDER.indexOf(h.planet)]+'</span><time>'+fmt(h.start)+'–'+fmt(h.end)+'</time></li>').join('');out.innerHTML='<div class="mc-now">'+planet(c.dayRuler,'の日')+'</div><div class="mc-solar"><span>日の出 <b>'+fmt(c.sunrise)+'</b></span><span>日の入り <b>'+fmt(c.sunset)+'</b></span></div><p class="mc-zone">観測地点の太陽日・表示時刻は端末の時間帯・近似計算</p><div class="mc-hours"><section><h3>☉ 昼の時間</h3><ol>'+rows(c.hours.slice(0,12))+'</ol></section><section><h3>☽ 夜の時間</h3><ol>'+rows(c.hours.slice(12))+'</ol></section></div>';}
 function selectTab(tab){q('.mc-live').hidden=tab!=='clock';q('.mc-calendar').hidden=tab!=='calendar';root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));if(tab==='calendar')renderCalendar();}
 root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));q('.mc-date').onchange=renderCalendar;
 function save(lat,lon){locationData={lat,lon};try{localStorage.setItem(key,JSON.stringify(locationData));}catch{}tick();renderCalendar();}
 const openClock=()=>{if(locationData){form.elements.lat.value=locationData.lat;form.elements.lon.value=locationData.lon;}q('.mc-settings').open=!locationData;const today=new Date(Date.now()+(locationData?locationData.lon/360*86400000:0));q('.mc-date').value=locationData?today.toISOString().slice(0,10):new Date().toLocaleDateString('sv-SE');selectTab('clock');lastDetail='';if(!dialog.open)dialog.showModal();tick();};
 q('.magic-clock-face').onclick=openClock;
 const shortcut=document.querySelector('.hourglass-secret');
 shortcut?.addEventListener('click',e=>{e.preventDefault();openClock();});
 shortcut?.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();openClock();}});
 form.onsubmit=e=>{e.preventDefault();save(Number(form.elements.lat.value),Number(form.elements.lon.value));q('.mc-message').textContent='設定しました。';};
 q('.mc-geo').onclick=()=>{if(!navigator.geolocation){q('.mc-message').textContent='位置情報を利用できません。';return;}navigator.geolocation.getCurrentPosition(p=>{save(p.coords.latitude,p.coords.longitude);form.elements.lat.value=locationData.lat;form.elements.lon.value=locationData.lon;q('.mc-message').textContent='現在地を設定しました。';},()=>{q('.mc-message').textContent='位置情報を取得できません。緯度経度を入力してください。';});};
 const planet=(p,suffix)=>{const i=ORDER.indexOf(p);return '<b>'+symbols[i]+'</b><span>'+names[i]+suffix+'</span>';};
 const fmt=t=>new Date(t).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});
 let lastDetail='';
 function tick(){
 const now=Date.now();let c=null;
 try{if(locationData)c=planetaryClock(now,locationData.lat,locationData.lon);}catch{}
 q('.mc-moon').innerHTML='<b>☽</b><span>月齢 準備中</span>';
 if(!c){q('.mc-day').textContent='魔術時計';q('.mc-hour').textContent=locationData?'惑星時間 算出不可':'観測地点を設定';q('.mc-track i').style.width='0%';q('.mc-now').textContent='';q('.mc-details').textContent='観測地点を設定してください。極昼・極夜では算出できない場合があります。';lastDetail='';return;}
 const sec=Math.ceil(c.remainingMs/1000);
 q('.mc-day').innerHTML=planet(c.dayRuler,'の日');
 q('.mc-hour').innerHTML=planet(c.current.planet,'の時間')+'<span>残り'+Math.floor(sec/60)+'分'+sec%60+'秒</span>';
 q('.mc-track i').style.width=(100*(now-c.current.start)/(c.current.end-c.current.start))+'%';
 if(dialog.open)q('.mc-now').innerHTML='<div class="mc-ruler">'+planet(c.dayRuler,'の日')+'</div><div class="mc-dominant">'+planet(c.current.planet,'の時間')+'</div><div class="mc-countdown">残り'+Math.floor(sec/60)+'分'+sec%60+'秒</div><div class="mc-progress"><i style="width:'+(100*(now-c.current.start)/(c.current.end-c.current.start))+'%"></i></div><small>次：'+names[ORDER.indexOf(ORDER[(ORDER.indexOf(c.current.planet)+1)%7])]+'の時間</small>';
 const detailKey=String(c.current.start);
 if(dialog.open&&lastDetail!==detailKey){lastDetail=detailKey;const rows=hours=>hours.map(h=>'<li'+(h.number===c.current.number?' class="mc-active" aria-current="true"':'')+'><span class="mc-number">'+(h.number>12?h.number-12:h.number)+'</span><b>'+symbols[ORDER.indexOf(h.planet)]+'</b><span>'+names[ORDER.indexOf(h.planet)]+'</span><time>'+fmt(h.start)+'–'+fmt(h.end)+'</time></li>').join('');
 q('.mc-details').innerHTML='<div class="mc-solar"><span>☉ 日の出 <b>'+fmt(c.sunrise)+'</b></span><span>☉ 日の入り <b>'+fmt(c.sunset)+'</b></span></div><p class="mc-zone">端末時刻・太陽位置の近似計算</p><div class="mc-hours"><section><h3>☉ 昼の時間</h3><ol>'+rows(c.hours.slice(0,12))+'</ol></section><section><h3>☽ 夜の時間</h3><ol>'+rows(c.hours.slice(12))+'</ol></section></div>';}
 }
 tick();setInterval(tick,1000);
}
