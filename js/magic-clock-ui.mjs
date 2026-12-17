import {planetaryClock,ORDER} from './planetary-clock.mjs';
const names=['土星','木星','火星','太陽','金星','水星','月'],symbols=['♄','♃','♂','☉','♀','☿','☽'];
const key='tabula.magicClock.location';
let locationData=null;
try{locationData=JSON.parse(localStorage.getItem(key));}catch{}
const root=document.querySelector('[data-magic-clock]');
if(root){
 root.innerHTML='<button type="button" class="magic-clock-face" aria-label="魔術時計の詳細"><span class="mc-day"></span><span class="mc-hour"></span><span class="mc-moon"></span><span class="mc-track"><i></i></span></button><dialog class="mc-dialog"><form method="dialog"><button class="mc-close">閉じる</button></form><h2>HOROLOGIUM MAGICUM</h2><p>魔術時計・観測地点</p><form class="mc-location"><label>緯度 <input name="lat" type="number" min="-90" max="90" step="any" required></label><label>経度（東経＋） <input name="lon" type="number" min="-180" max="180" step="any" required></label><button>設定</button><button type="button" class="mc-geo">現在地を使用</button></form><p class="mc-message"></p><div class="mc-details"></div></dialog>';
 const q=s=>root.querySelector(s),dialog=q('dialog'),form=q('.mc-location');
 function save(lat,lon){locationData={lat,lon};try{localStorage.setItem(key,JSON.stringify(locationData));}catch{}tick();}
 q('.magic-clock-face').onclick=()=>{if(locationData){form.elements.lat.value=locationData.lat;form.elements.lon.value=locationData.lon;}dialog.showModal();tick();};
 form.onsubmit=e=>{e.preventDefault();save(Number(form.elements.lat.value),Number(form.elements.lon.value));q('.mc-message').textContent='設定しました。';};
 q('.mc-geo').onclick=()=>{if(!navigator.geolocation){q('.mc-message').textContent='位置情報を利用できません。';return;}navigator.geolocation.getCurrentPosition(p=>{save(p.coords.latitude,p.coords.longitude);form.elements.lat.value=locationData.lat;form.elements.lon.value=locationData.lon;q('.mc-message').textContent='現在地を設定しました。';},()=>{q('.mc-message').textContent='位置情報を取得できません。緯度経度を入力してください。';});};
 const planet=(p,suffix)=>{const i=ORDER.indexOf(p);return '<b>'+symbols[i]+'</b><span>'+names[i]+suffix+'</span>';};
 const fmt=t=>new Date(t).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});
 let lastDetail='';
 function tick(){
 const now=Date.now();let c=null;
 try{if(locationData)c=planetaryClock(now,locationData.lat,locationData.lon);}catch{}
 q('.mc-moon').innerHTML='<b>☽</b><span>月齢 準備中</span>';
 if(!c){q('.mc-day').textContent='魔術時計';q('.mc-hour').textContent=locationData?'惑星時間 算出不可':'観測地点を設定';q('.mc-track i').style.width='0%';q('.mc-details').textContent='観測地点を設定してください。極昼・極夜では算出できない場合があります。';lastDetail='';return;}
 const sec=Math.ceil(c.remainingMs/1000);
 q('.mc-day').innerHTML=planet(c.dayRuler,'の日');
 q('.mc-hour').innerHTML=planet(c.current.planet,'の時間')+'<span>残り'+Math.floor(sec/60)+'分'+sec%60+'秒</span>';
 q('.mc-track i').style.width=(100*(now-c.current.start)/(c.current.end-c.current.start))+'%';
 const detailKey=String(c.current.start);
 if(dialog.open&&lastDetail!==detailKey){lastDetail=detailKey;q('.mc-details').innerHTML='<p>日の出 '+fmt(c.sunrise)+' / 日の入り '+fmt(c.sunset)+'（端末時刻）</p><ol>'+c.hours.map(h=>'<li'+(h.number===c.current.number?' class="mc-active"':'')+'>'+fmt(h.start)+'–'+fmt(h.end)+' '+symbols[ORDER.indexOf(h.planet)]+' '+names[ORDER.indexOf(h.planet)]+'</li>').join('')+'</ol>';}
 }
 tick();setInterval(tick,1000);
}
